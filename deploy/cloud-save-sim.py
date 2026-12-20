#!/usr/bin/env python3
"""Run the real room and relay against a new, private, synthetic SQLite database."""
import argparse
import contextlib
import json
import os
from pathlib import Path
import re
import secrets
import signal
import subprocess
import tempfile
import time
from urllib.error import HTTPError
from urllib.request import Request, build_opener, ProxyHandler


ROOT = Path(__file__).resolve().parent.parent
HTTP = build_opener(ProxyHandler({}))
APP_ID = "fixture-local"
ORIGIN = re.compile(r"http://127\.0\.0\.1:\d+")
CLIENT_REVISION = "2e012d4adb03684c60e0fa5c33aea5dc22724ed7"


def request(base, path, payload=None, headers=None, discard=False):
    headers = dict(headers or {})
    data = None
    if payload is not None:
        data = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = Request(base + path, data=data, headers=headers)
    try:
        response = HTTP.open(req, timeout=10)
    except HTTPError as error:
        response = error
    with response:
        return response.code, response.headers, b"" if discard else response.read()


def expect(base, path, expected, payload=None, headers=None, code=None):
    status, response_headers, raw = request(base, path, payload, headers)
    if status != expected:
        raise AssertionError("{} returned {}, expected {}".format(path.split("?")[0], status, expected))
    data = json.loads(raw) if raw else {}
    if code is not None and data.get("code") != code:
        raise AssertionError("{} expected error code {}".format(path.split("?")[0], code))
    return data, response_headers


@contextlib.contextmanager
def server(binary, args, env, log):
    with log.open("ab") as output:
        start = output.tell()
        process = subprocess.Popen([str(binary)] + args, env=env, stdout=output, stderr=output)
        try:
            deadline = time.monotonic() + 15
            while time.monotonic() < deadline:
                with log.open(encoding="utf-8", errors="replace") as reader:
                    reader.seek(start)
                    match = ORIGIN.search(reader.read())
                if match and process.poll() is None:
                    yield match.group()
                    return
                if process.poll() is not None:
                    break
                time.sleep(0.05)
            raise RuntimeError("local server failed to start, see {}".format(log))
        finally:
            if process.poll() is None:
                process.terminate()
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()


def seed(room, output):
    profiles = {}
    samples = {
        "a": [{"bird": 3, "score": 72, "site": 1}, {"bird": 7, "score": 55, "site": 2}],
        "b": [{"bird": 3, "score": 60, "site": 4}, {"bird": 42, "score": 88, "site": 1}],
    }
    for name in ("a", "b"):
        login, password = "fixture_" + secrets.token_hex(6), secrets.token_urlsafe(24)
        profile, headers = expect(room, "/api/register", 200,
                                  {"name": "本地模拟" + name.upper(), "login": login, "password": password},
                                  {"Origin": room})
        cookie = headers["Set-Cookie"].split(";", 1)[0]
        uid = profile["user"]["id"]
        expect(room, "/api/journal", 200, {"uid": uid, "generation": 1, "birds": samples[name]},
               {"Origin": room, "Cookie": cookie})
        profiles[name] = {"uid": uid, "password": password, "login": login,
                          "recovery": profile["code"], "cookie": cookie}
    with output.open("x", encoding="utf-8") as creds:
        json.dump(profiles, creds)
    return profiles


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    scenario_mode = parser.add_mutually_exclusive_group()
    scenario_mode.add_argument("--health-only", action="store_true", help="check both services and relay logs, then stop")
    scenario_mode.add_argument("--verify", action="store_true", help="run the HTTP scenario against the integrated room")
    scenario_mode.add_argument("--verify-client", action="store_true", help="run the frozen Web and WeChat clients against a fresh fixture pair")
    parser.add_argument("--web-dir", type=Path, help="optionally serve a local Web build")
    args = parser.parse_args()
    os.umask(0o077)
    with tempfile.TemporaryDirectory(prefix="feather-cloud-sim-") as directory:
        root = Path(directory).resolve()
        room_bin, relay_bin = root / "room", root / "relay"
        empty_web = root / "web"
        empty_web.mkdir()
        web = args.web_dir.resolve() if args.web_dir else empty_web
        # Give the test processes only fixture configuration. No real WeChat
        # settings, proxy variables or caller's room configuration are inherited.
        env = {"PATH": os.defpath, "CLOUD_SAVE_ENABLED": "true", "CLOUD_IDENTITY_MODE": "gateway",
               "CLOUD_LINK_PEPPER": secrets.token_hex(32), "CLOUD_RELAY_SECRET": secrets.token_hex(32),
               "WX_APPID": APP_ID}
        subprocess.run(["go", "build", "-o", str(room_bin), "."], cwd=str(ROOT / "room"), check=True)
        subprocess.run(["go", "build", "-o", str(relay_bin), "."], cwd=str(ROOT / "minigame/cloudrun"), check=True)
        room_args = ["-listen", "127.0.0.1:0", "-db", str(root / "room.sqlite3"), "-static", str(web)]
        with server(room_bin, room_args, env, root / "room.log") as room:
            profiles = seed(room, root / "fixtures.json")
            relay_env = dict(env, PORT="0", CLOUD_SIMULATE="1", CLOUD_ROOM_URL=room)
            with server(relay_bin, [], relay_env, root / "relay.log") as relay:
                expect(relay, "/healthz", 200)
                expect(relay, "/api/cloud/v1/web/album", 404, headers=fixture_headers("a"))
                logs = (root / "relay.log").read_text()
                if "cloud relay health status=200" not in logs or "code=not_found" not in logs:
                    raise AssertionError("expected health and route denial logs")
                print("Web {}".format(room), flush=True)
                print("WeChat relay {}".format(relay), flush=True)
                print("Private fixtures {} and relay log {}".format(root / "fixtures.json", root / "relay.log"), flush=True)
                print("PASS health 200, relay Web route 404, redacted status log", flush=True)
                if args.verify_client:
                    # The HTTP and client scenarios must not share a linked identity.
                    # Supply only the loopback endpoints and private synthetic fixture.
                    subprocess.run(["node", "tests/cloud-save-local.cjs", CLIENT_REVISION,
                                    room, relay, str(root / "fixtures.json")],
                                   cwd=str(ROOT), check=True, timeout=90,
                                   env={"PATH": os.environ.get("PATH", os.defpath),
                                        "GIT_NO_LAZY_FETCH": "1", "GIT_TERMINAL_PROMPT": "0"})
                elif args.verify:
                    restart = scenario(relay, room, profiles)
                    logs = (root / "room.log").read_text() + (root / "relay.log").read_text()
                    secrets_to_check = [env["CLOUD_LINK_PEPPER"], env["CLOUD_RELAY_SECRET"],
                                        "wx_fixture_a", "wx_fixture_b"] + restart["secrets"]
                    for profile in profiles.values():
                        secrets_to_check.extend((profile["password"], profile["recovery"], profile["cookie"]))
                    verify(all(secret not in logs for secret in secrets_to_check), "redacted combined logs")
                elif not args.health_only:
                    try:
                        while True:
                            time.sleep(1)
                    except KeyboardInterrupt:
                        pass
        if args.verify:
            with server(room_bin, room_args, env, root / "room.log") as room:
                relay_env = dict(env, PORT="0", CLOUD_SIMULATE="1", CLOUD_ROOM_URL=room)
                with server(relay_bin, [], relay_env, root / "relay.log") as relay:
                    verify_restart(relay, room, profiles, restart)


def fixture_headers(name, token=None):
    headers = {"X-WX-APPID": APP_ID, "X-Cloud-Fixture": name}
    if token:
        headers["Authorization"] = "Bearer " + token
    return headers


CLOUD = "/api/cloud/v1/"


def verify(condition, label):
    if not condition:
        raise AssertionError(label)
    print("PASS " + label, flush=True)


def web_headers(room, profile):
    return {"Origin": room, "Cookie": profile["cookie"]}


def cloud(base, name, path, token=None, payload=None, status=200, code=None):
    return expect(base, CLOUD + path, status, payload, fixture_headers(name, token), code)[0]


def web_album(room, profile, payload=None, status=200, code=None):
    return expect(room, CLOUD + "web/album", status, payload, web_headers(room, profile), code)[0]


def save_payload(op, generation=1, **fields):
    return dict(fields, opId=op, generation=generation, schemaVersion=1)


def photos(snapshot):
    return {photo["id"] for photo in snapshot["album"]["photos"]}


def bind(relay, room, name, profile):
    session = cloud(relay, name, "session", payload={"schemaVersion": 1})
    old = session["session"]["token"]
    link = cloud(relay, name, "link/start", old, {"schemaVersion": 1})
    body = {"schemaVersion": 1, "code": link["code"]}
    preview = expect(room, CLOUD + "link/preview", 200, body, web_headers(room, profile))[0]
    verify(preview["canLink"] and preview["target"]["id"] == profile["uid"], "synthetic binding preview " + name)
    expect(room, CLOUD + "link/confirm", 200, body, web_headers(room, profile))
    confirm = cloud(relay, name, "link/state?challengeId=" + link["challengeId"], old)
    verify(confirm["state"] == "web_confirmed", "binding state " + name)
    linked = cloud(relay, name, "link/final", old, {"schemaVersion": 1, "challengeId": link["challengeId"]})
    cloud(relay, name, "save", old, status=401, code="session_revoked")
    verify(linked["user"]["id"] == profile["uid"], "linked Web UID and revoked source session " + name)
    return linked["session"]["token"], [old, link["code"]]


def legacy_request(name):
    suffix = "" if name == "a" else "-b"
    path = ROOT / "room" / "testdata" / "cloud" / ("legacy-storage-sample" + suffix + ".json")
    data = json.loads(path.read_text(encoding="utf-8"))
    prefs = data.pop("settings")
    scored = [{"bird": int(p["key"][1:]), "score": p["score"], "site": 0}
              for p in data["photos"] if p["key"].startswith("b") and "score" in p]
    return save_payload("legacy-op-0001", baseRevision=0, sourceId="synthetic:legacy-storage",
                        migrationId="migration-0001", album=data, journal=scored,
                        preferences={"skin": prefs["skin"], "body": prefs["body"],
                                     "optic": prefs["lens"], "sight": prefs["sight"]})


def scenario(relay, room, profiles):
    tokens, redactions = {}, []
    for name in ("a", "b"):
        tokens[name], old = bind(relay, room, name, profiles[name])
        redactions.extend(old)
    a, b = tokens["a"], tokens["b"]
    web_a, web_b = profiles["a"], profiles["b"]
    get_a = lambda: cloud(relay, "a", "save", a)
    get_b = lambda: cloud(relay, "b", "save", b)
    verify(get_a()["journal"] == [{"bird": 3, "score": 72, "site": 1}, {"bird": 7, "score": 55, "site": 2}]
           and get_b()["journal"] == [{"bird": 3, "score": 60, "site": 4}, {"bird": 42, "score": 88, "site": 1}],
           "Web journal writes visible on paired WeChat accounts")
    extra = cloud(relay, "a", "session", payload={"schemaVersion": 1, "code": "ignored-local-code"})
    device = extra["session"]["token"]
    verify(extra["user"] == get_a()["user"], "same WeChat account on second device")
    expect(room, "/api/preferences", 200, {"uid": web_a["uid"], "skin": "lake"}, web_headers(room, web_a))
    imports = {name: legacy_request(name) for name in ("a", "b")}
    replies = {name: cloud(relay, name, "save", tokens[name], imports[name]) for name in imports}
    repeat = cloud(relay, "a", "save", device, imports["a"])
    cloud(relay, "a", "save", device, dict(imports["a"], opId="legacy-op-0002", migrationId="migration-0002"),
          409, "import_conflict")
    verify(repeat["duplicate"] and repeat["revision"] == replies["a"]["revision"] and repeat["applied"] == replies["a"]["applied"],
           "old save duplicate receipt and source conflict")
    after_import_a, after_import_b = get_a(), get_b()
    verify(len(photos(after_import_a)) == len(photos(after_import_b)) == 3 and not photos(after_import_a) & photos(after_import_b)
           and after_import_a["preferences"]["skin"] == "lake" and after_import_a["preferences"]["optic"] == "640"
           and after_import_b["preferences"]["optic"] == "428", "two imported accounts and Web preference precedence")
    me = expect(room, "/api/me", 200, headers=web_headers(room, web_a))[0]
    verify({"bird": 18, "score": 92, "site": 2} in me["birds"], "WeChat journal and album records visible through legacy Web API")

    web_photo, wx_photo = "web-added-fixture", "wx-added-fixture"
    add_web = save_payload("web-album-add", uid=web_a["uid"], album={"photos": [{"id": web_photo}]})
    web_album(room, web_a, add_web)
    verify(web_photo in photos(get_a()) and web_photo not in photos(get_b()), "Web album addition visible only on paired WeChat account")
    add_wx = save_payload("wx-album-add", album={"photos": [{"id": wx_photo}]})
    status, _, _ = request(relay, CLOUD + "save", add_wx, fixture_headers("a", device), discard=True)
    verify(status == 200, "weak-network simulation discarded a committed HTTP response")
    retry = cloud(relay, "a", "save", a, add_wx)
    verify(retry["duplicate"] and wx_photo in photos(web_album(room, web_a)) and wx_photo not in photos(web_album(room, web_b)),
           "cross-device retry replays receipt and WeChat addition reaches Web")
    before_delete = get_a()["revision"]
    web_album(room, web_a, save_payload("web-album-delete", uid=web_a["uid"], album={"deletedPhotos": [web_photo]}))
    pending = save_payload("wx-album-stale", baseRevision=before_delete,
                           album={"photos": [{"id": web_photo}], "deletedPhotos": [wx_photo]})
    stale = cloud(relay, "a", "save", device, pending, 409, "revision_stale")
    pulled = get_a()
    verify(stale["revision"] == pulled["revision"] == before_delete + 1 and wx_photo in photos(pulled),
           "stale revision rejects all writes before retry")
    pending["baseRevision"] = pulled["revision"]
    cloud(relay, "a", "save", device, pending)
    web_album(room, web_a, save_payload("web-album-readd", uid=web_a["uid"], album={"photos": [{"id": wx_photo}]}))
    snapshot = web_album(room, web_a)
    verify(not {web_photo, wx_photo} & photos(snapshot) and {web_photo, wx_photo} <= set(snapshot["album"]["deletedPhotos"])
           and snapshot["album"] == get_a()["album"], "bidirectional deletion and tombstones block both stale photo replays")
    web_album(room, web_b, add_web, 409, "account_changed")
    cloud(relay, "a", "save", a, save_payload("web-album-add", album={"photos": [{"id": web_photo}]}), 409, "op_conflict")
    expect(room, CLOUD + "web/album", 403, add_web, {"Origin": "http://127.0.0.1:1", "Cookie": web_a["cookie"]}, "forbidden")
    verify(after_import_b == get_b(), "cross-account write, operation kind and origin conflicts leave account B unchanged")

    expect(room, "/api/reset", 200, {"uid": web_a["uid"], "generation": 1}, web_headers(room, web_a))
    reset = get_a()
    cloud(relay, "a", "save", a, add_wx, 409, "generation_stale")
    cloud(relay, "a", "save", a, save_payload("stale-generation", journal=[{"bird": 20, "score": 90, "site": 1}]),
          409, "generation_stale")
    verify(reset == get_a() and reset["generation"] == 2 and reset["journal"] == [], "old generation cannot replay or change reset journal")
    expect(room, "/api/undo", 200, {"uid": web_a["uid"], "generation": 2}, web_headers(room, web_a))
    verify(get_a()["generation"] == 2 and get_a()["journal"] == after_import_a["journal"], "legacy undo restores journal without rewinding generation")
    final_op = save_payload("post-reset-op", generation=2, preferences={"skin": "mist"})
    cloud(relay, "a", "save", a, final_op)
    cloud(relay, "a", "logout", device, {"schemaVersion": 1})
    return {"tokens": tokens, "revoked": device, "final_op": final_op, "a": get_a(), "b": get_b(),
            "secrets": redactions + [a, b, device, "ignored-local-code"]}


def verify_restart(relay, room, profiles, state):
    token = state["tokens"]["a"]
    a = cloud(relay, "a", "save", token)
    b = cloud(relay, "b", "save", state["tokens"]["b"])
    cloud(relay, "a", "save", state["revoked"], status=401, code="session_revoked")
    duplicate = cloud(relay, "a", "save", token, state["final_op"])
    verify(a == state["a"] and b == state["b"] and duplicate["duplicate"] and duplicate["revision"] == a["revision"]
           and web_album(room, profiles["a"])["album"] == a["album"], "restart preserves SQLite data, both session types, revocations and receipts")


if __name__ == "__main__":
    def stop(_signal, _frame):
        raise KeyboardInterrupt

    signal.signal(signal.SIGTERM, stop)
    try:
        main()
    except KeyboardInterrupt:
        pass
