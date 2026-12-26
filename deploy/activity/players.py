#!/usr/bin/env python3
"""Private counts for the web game. No public read endpoint or event log."""
import argparse
from collections import Counter as Frequency
import datetime as dt
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import sqlite3
import sys
import time
from http.server import BaseHTTPRequestHandler, HTTPServer

TZ = dt.timezone(dt.timedelta(hours=8))
DAY = 86400
HISTORY = 90
BIRD_BYTES = 128
STAGES = ('open', 'home', 'choose', 'enter', 'operate', 'shot')


def day(t):
    return (int(t) + 8 * 3600) // DAY


def readonly(path):
    db = sqlite3.connect(path.resolve().as_uri() + '?mode=ro', uri=True, timeout=.05)
    db.execute('PRAGMA query_only=ON')
    return db


def initialize(path, accounts, nickname):
    # Pin once to the unique account number. Nicknames are editable and
    # need not be unique. Never infer the owner from a name sent by a client.
    matches = accounts.execute('SELECT uid FROM accounts WHERE nickname=?', (nickname,)).fetchall()
    if len(matches) != 1:
        raise ValueError('expected exactly one excluded account')
    with path.open('xb'):
        pass
    db = sqlite3.connect(str(path))
    try:
        db.executescript("""
        PRAGMA journal_mode=WAL;
        CREATE TABLE config (owner INTEGER NOT NULL, seed BLOB NOT NULL, started INTEGER NOT NULL);
        CREATE TABLE activity (day INTEGER NOT NULL, actor BLOB NOT NULL,
            kind TEXT NOT NULL, last_at INTEGER NOT NULL, PRIMARY KEY(day,actor));
        CREATE INDEX actor_history ON activity(actor, day);
        """)
        with db:
            db.execute('INSERT INTO config VALUES(?,?,?)', (matches[0][0], os.urandom(32), int(time.time())))
    finally:
        db.close()


class Counter:
    def __init__(self, path, accounts):
        self.accounts = accounts
        self.db = sqlite3.connect(path.resolve().as_uri() + '?mode=rw', uri=True, timeout=.08)
        self.db.execute('PRAGMA synchronous=NORMAL')
        self.owner, self.seed = self.db.execute('SELECT owner,seed FROM config').fetchone()
        self.db.execute("""CREATE TABLE IF NOT EXISTS guest_journal (
            actor BLOB PRIMARY KEY NOT NULL, updated_day INTEGER NOT NULL,
            birds BLOB NOT NULL CHECK(length(birds)=128)
        )""")
        self.db.execute("""CREATE TABLE IF NOT EXISTS flow (
            day INTEGER NOT NULL, actor BLOB NOT NULL, mask INTEGER NOT NULL,
            PRIMARY KEY(day,actor)
        )""")
        self.next_purge = 0

    def key(self, value):
        return hmac.new(self.seed, value.encode('ascii'), hashlib.sha256).digest()[:16]

    def purge(self, now):
        if now >= self.next_purge:
            with self.db:
                self.db.execute('DELETE FROM activity WHERE day<=?', (day(now)-HISTORY,))
                self.db.execute('DELETE FROM flow WHERE day<=?', (day(now)-HISTORY,))
                self.db.execute('DELETE FROM guest_journal WHERE updated_day<=?', (day(now)-HISTORY,))
            self.next_purge = (day(now)+1)*DAY - 8*3600

    def record(self, now, mode, guest, cookie, guest_birds='', flow=''):
        if guest and not re.fullmatch('[0-9a-f]{32}', guest):
            return
        if mode not in ('account', 'guest', 'local', 'progress'):
            return
        mask = int(flow) if re.fullmatch('[0-9]{1,2}', flow) else 0
        if mask >= 1 << len(STAGES) or (not mask and mode == 'progress'):
            return
        d = day(now)
        device = self.key('guest:' + guest) if guest else None
        uid = None
        if cookie:
            if not re.fullmatch('[0-9a-f]{64}', cookie):
                return
            digest = hashlib.sha256(cookie.encode('ascii')).digest()
            row = self.accounts.execute('SELECT uid FROM sessions WHERE token=? AND expires>?',
                                        (digest, now)).fetchone()
            if row:
                uid = row[0]
            # Keep strict validation for legacy pings. Only an explicit
            # offline guest choice may outlive an expired session.
            if mode == 'guest':
                return
        if uid is None and (mode == 'account' or not device):
            return
        actor = device if uid is None else self.key('account:' + str(uid))
        with self.db:
            if uid is not None and device:
                # Merge a guest's daily stages and any real activity on
                # sign-in, even if no further in-game action is taken.
                prior = self.db.execute('SELECT mask FROM flow WHERE day=? AND actor=?',
                                        (d, device)).fetchone()
                if prior:
                    mask |= prior[0]
                    self.db.execute('DELETE FROM flow WHERE day=? AND actor=?', (d, device))
                if uid != self.owner:
                    self.db.execute("""INSERT OR IGNORE INTO activity
                        SELECT day,?,'account',last_at FROM activity
                        WHERE day=? AND actor=? AND kind='guest'""", (actor, d, device))
                self.db.execute("INSERT OR REPLACE INTO activity VALUES(?,?,'merged',0)", (d, device))
            if uid == self.owner:
                return
            prev = self.db.execute('SELECT kind,last_at FROM activity WHERE day=? AND actor=?',
                                   (d, actor)).fetchone()
            if prev and prev[0] == 'merged':
                return
            if mask:
                # One bit per stage. Duplicate, batched and reordered pings
                # commute and can never resurrect a previous day's activity.
                self.db.execute("""INSERT OR REPLACE INTO flow VALUES(?,?,? |
                    coalesce((SELECT mask FROM flow WHERE day=? AND actor=?),0))""",
                    (d, actor, mask, d, actor))
            if mode == 'progress':
                return
            mode = 'account' if uid is not None else 'guest'
            if uid is None and re.fullmatch('[0-9a-f]{%d}' % (2 * BIRD_BYTES), guest_birds):
                self.store_guest_journal(actor, d, bytes.fromhex(guest_birds))
            if prev and now-prev[1] < 30:
                return
            self.db.execute('INSERT OR REPLACE INTO activity VALUES(?,?,?,?)', (d, actor, mode, now))

    def store_guest_journal(self, actor, d, birds):
        if not any(birds):
            self.db.execute('DELETE FROM guest_journal WHERE actor=?', (actor,))
            return
        self.db.execute("""INSERT OR REPLACE INTO guest_journal(actor,updated_day,birds)
            SELECT ?,?,? WHERE NOT EXISTS(
                SELECT 1 FROM guest_journal WHERE actor=? AND updated_day=? AND birds=?)""",
            (actor, d, birds, actor, d, birds))


def guest_bird_report(db, now):
    counts = Frequency()
    browsers = 0
    for (birds,) in db.execute('SELECT birds FROM guest_journal WHERE updated_day>?', (day(now)-HISTORY,)):
        browsers += 1
        for byte, value in enumerate(birds):
            if value:
                counts.update(byte * 8 + bit for bit in range(8) if value & (1 << bit))
    return {
        'as_of': dt.datetime.fromtimestamp(now, TZ).isoformat(),
        'guest_browsers_with_birds': browsers,
        'species': [{'id': bird, 'guest_browsers': count}
                    for bird, count in sorted(counts.items(), key=lambda row: (-row[1], row[0]))],
    }


def report(db, now, days):
    started = db.execute('SELECT started FROM config').fetchone()[0]
    out = {'as_of': dt.datetime.fromtimestamp(now, TZ).isoformat(),
           'started': dt.datetime.fromtimestamp(started, TZ).isoformat(), 'days': []}
    today = day(now)
    has_flow = db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='flow'").fetchone()
    for seconds in (300, 1800):
        rows = db.execute("""SELECT kind,count(DISTINCT actor) FROM activity
          WHERE day>=? AND last_at>? AND kind!='merged' GROUP BY kind""", (day(now-seconds), now-seconds))
        out['last_%dm' % (seconds//60)] = dict({'account': 0, 'guest': 0}, **dict(rows))
    for d in range(today, max(today-days, day(started)-1), -1):
        item = {'date': str(dt.date(1970, 1, 1) + dt.timedelta(days=d)),
                'partial': d == today or started > d*DAY-8*3600}
        if has_flow:
            columns = ','.join('count(CASE WHEN mask & %d THEN 1 END)' % (1 << i)
                               for i in range(len(STAGES)))
            values = db.execute('SELECT '+columns+' FROM flow WHERE day=?', (d,)).fetchone()
            item['flow'] = dict(zip(STAGES, values))
        for kind in ('account', 'guest'):
            active, new, returning, kept = db.execute("""
              SELECT count(*),coalesce(sum(fresh),0),coalesce(sum(back),0),coalesce(sum(fresh*back),0)
              FROM (SELECT NOT EXISTS(SELECT 1 FROM activity p WHERE p.actor=a.actor
                            AND p.kind=a.kind AND p.day<a.day) fresh,
                   EXISTS(SELECT 1 FROM activity n WHERE n.day=a.day+1
                            AND n.actor=a.actor AND n.kind=a.kind) back
                   FROM activity a WHERE a.day=? AND a.kind=?)""", (d, kind)).fetchone()
            item[kind] = dict(active=active, first_seen=new,
                              returned_next_day=returning if d<today else None,
                              new_retained_d1=kept if d<today else None,
                              retention_pct=round(100*kept/new, 1) if d<today and new else None)
        item['d1_final'] = d < today-1
        out['days'].append(item)
    return out


class Ping(BaseHTTPRequestHandler):
    timeout = 1

    def log_message(self, *args):
        pass

    def do_POST(self):
        try:
            if self.path == '/api/activity' and self.headers.get('X-Activity') == '1':
                self.server.counter.record(int(time.time()), self.headers.get('X-Mode'),
                                           self.headers.get('X-Guest', ''), self.headers.get('X-Session', ''),
                                           self.headers.get('X-Guest-Birds', ''), self.headers.get('X-Flow', ''))
        except sqlite3.Error:
            print('Activity write unavailable', file=sys.stderr)
            self.send_response(503)
        else:
            self.send_response(204)
        self.end_headers()


class Server(HTTPServer):
    request_queue_size = 64

    def service_actions(self):
        try:
            self.counter.purge(int(time.time()))
        except sqlite3.Error:
            self.counter.next_purge = int(time.time())+300


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['init','serve','report','guest-birds'])
    parser.add_argument('--exclude')
    parser.add_argument('--days', type=int, default=7)
    parser.add_argument('--accounts', type=Path, default=Path('/var/lib/xunyu/players.sqlite3'))
    parser.add_argument('--db', type=Path, default=Path('/var/lib/xunyu/activity/daily.sqlite3'))
    args = parser.parse_args()
    if args.action in ('report', 'guest-birds'):
        db = readonly(args.db)
        db.execute('BEGIN')
        now = int(time.time())
        result = (report(db, now, min(60, max(1, args.days))) if args.action == 'report'
                  else guest_bird_report(db, now))
        print(json.dumps(result, indent=2))
        return
    accounts = readonly(args.accounts)
    if args.action == 'init':
        if not args.exclude:
            parser.error('init requires --exclude')
        initialize(args.db, accounts, args.exclude)
        return
    with Server(('127.0.0.1', 18772), Ping) as server:
        server.counter = Counter(args.db, accounts)
        server.counter.purge(int(time.time()))
        server.serve_forever(poll_interval=60)


if __name__ == '__main__':
    main()
