#!/usr/bin/env python3
"""Private counts for the web game. No public read endpoint or event log."""
import argparse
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
        self.next_purge = 0

    def key(self, value):
        return hmac.new(self.seed, value.encode('ascii'), hashlib.sha256).digest()[:16]

    def purge(self, now):
        if now >= self.next_purge:
            with self.db:
                self.db.execute('DELETE FROM activity WHERE day<=?', (day(now)-HISTORY,))
            self.next_purge = (day(now)+1)*DAY - 8*3600

    def record(self, now, mode, guest, cookie):
        if guest and not re.fullmatch('[0-9a-f]{32}', guest):
            return
        d = day(now)
        device = self.key('guest:' + guest) if guest else None
        if cookie:
            if not re.fullmatch('[0-9a-f]{64}', cookie):
                return
            # Use the same opaque session lookup as the game. Neither
            # credentials nor account IDs are retained in the daily rows.
            digest = hashlib.sha256(cookie.encode('ascii')).digest()
            row = self.accounts.execute('SELECT uid FROM sessions WHERE token=? AND expires>?',
                                        (digest, now)).fetchone()
            if not row or mode != 'account':
                return
            uid = row[0]
            actor = self.key('account:' + str(uid))
        elif mode == 'guest' and device:
            uid, actor = None, device
        else:
            return
        with self.db:
            if uid is not None and device:
                # Suppress a guest who signed in on this browser today.
                # No cross-reference to the account is stored.
                self.db.execute("INSERT OR REPLACE INTO activity VALUES(?,?,'merged',0)", (d, device))
            if uid == self.owner:
                return
            prev = self.db.execute('SELECT kind,last_at FROM activity WHERE day=? AND actor=?',
                                   (d, actor)).fetchone()
            if prev and (prev[0] == 'merged' or now-prev[1] < 30):
                return
            self.db.execute('INSERT OR REPLACE INTO activity VALUES(?,?,?,?)', (d, actor, mode, now))


def report(db, now, days):
    started = db.execute('SELECT started FROM config').fetchone()[0]
    out = {'as_of': dt.datetime.fromtimestamp(now, TZ).isoformat(),
           'started': dt.datetime.fromtimestamp(started, TZ).isoformat(), 'days': []}
    today = day(now)
    for seconds in (300, 1800):
        rows = db.execute("""SELECT kind,count(DISTINCT actor) FROM activity
          WHERE day>=? AND last_at>? AND kind!='merged' GROUP BY kind""", (day(now-seconds), now-seconds))
        out['last_%dm' % (seconds//60)] = dict({'account': 0, 'guest': 0}, **dict(rows))
    for d in range(today, max(today-days, day(started)-1), -1):
        item = {'date': str(dt.date(1970, 1, 1) + dt.timedelta(days=d)),
                'partial': d == today or started > d*DAY-8*3600}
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
                                           self.headers.get('X-Guest', ''), self.headers.get('X-Session', ''))
        except sqlite3.Error:
            print('Activity write unavailable', file=sys.stderr)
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
    parser.add_argument('action', choices=['init','serve','report'])
    parser.add_argument('--exclude')
    parser.add_argument('--days', type=int, default=7)
    parser.add_argument('--accounts', type=Path, default=Path('/var/lib/xunyu/players.sqlite3'))
    parser.add_argument('--db', type=Path, default=Path('/var/lib/xunyu/activity/daily.sqlite3'))
    args = parser.parse_args()
    if args.action == 'report':
        db = readonly(args.db)
        db.execute('BEGIN')
        print(json.dumps(report(db, int(time.time()), min(60, max(1, args.days))), indent=2))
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
