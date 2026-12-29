"""Run a browser test against the static game on a private ephemeral port."""
from contextlib import ExitStack
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import subprocess
import sys
from threading import Thread

root = Path(__file__).resolve().parents[1]
csp = ("default-src 'self'; img-src 'self' data: blob:; "
       "style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; "
       "base-uri 'none'; form-action 'none'")


class Site(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def do_GET(self):
        if self.path != '/api/me':
            return super().do_GET()
        data = b'{"enabled":false}'
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header('Content-Security-Policy', csp)
        self.send_header('X-Content-Type-Options', 'nosniff')
        super().end_headers()


class Loopback(ThreadingHTTPServer):
    # Two dozen scripts and textures can be requested at once during startup.
    request_queue_size = 64
    daemon_threads = True


def serve(stack, directory):
    server = stack.enter_context(Loopback(('127.0.0.1', 0), partial(Site, directory=str(directory))))
    Thread(target=server.serve_forever, daemon=True).start()
    stack.callback(server.shutdown)
    return f'http://127.0.0.1:{server.server_port}/'


if __name__ == '__main__':
    test = sys.argv[1] if len(sys.argv) > 1 else 'tests/webverify.cjs'
    with ExitStack() as stack:
        urls = [serve(stack, root / 'web')]
        # Use an independent origin and identical CSP for the optional
        # reference build. Never share cookies or an album across runs.
        if os.environ.get('XY_REFERENCE_WEB'):
            reference = Path(os.environ['XY_REFERENCE_WEB']).resolve()
            if not (reference / 'world.js').is_file() or not (reference / 'index.html').is_file():
                raise SystemExit('XY_REFERENCE_WEB must point to a game web directory')
            urls.append(serve(stack, reference))
        env = os.environ.copy()
        env["XY_REQUIRE_CSP"] = "1"
        command = ['node', 'tests/isolated.cjs', test, *urls]
        timeout = int(env.get('XY_TEST_TIMEOUT', 180))
        with subprocess.Popen(command, cwd=root, env=env) as child:
            try:
                code = child.wait(timeout=timeout)
            except (subprocess.TimeoutExpired, KeyboardInterrupt):
                # Let Playwright close its private context before ending Node.
                if child.poll() is None:
                    child.terminate()
                try:
                    child.wait(timeout=15)
                except subprocess.TimeoutExpired:
                    child.kill()
                    child.wait()
                raise
    sys.exit(code)
