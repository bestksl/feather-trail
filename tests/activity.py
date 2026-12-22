"""Run with python3 -B tests/activity.py. Uses only a temporary synthetic account DB."""
import hashlib
import os
from pathlib import Path
import sqlite3
import sys
import tempfile
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'deploy/activity'))
from players import Counter, initialize, readonly, report, day, DAY

with tempfile.TemporaryDirectory() as directory:
    accounts = Path(directory)/'accounts.sqlite3'
    counts = Path(directory)/'daily.sqlite3'
    db = sqlite3.connect(str(accounts))
    db.executescript('''PRAGMA journal_mode=WAL;
    CREATE TABLE accounts(uid INTEGER PRIMARY KEY,nickname TEXT);
    INSERT INTO accounts VALUES(1,'owner'),(2,'player'),(3,'player');
    CREATE TABLE sessions(token BLOB PRIMARY KEY,uid INTEGER,expires INTEGER);''')
    start = int(time.time())
    end = (day(start)+1)*DAY - 8*3600
    for token,uid in [('1',1),('2',2),('3',2),('4',3)]:
        db.execute('INSERT INTO sessions VALUES(?,?,?)',
                   (hashlib.sha256((token*64).encode()).digest(),uid,end+5000))
    db.commit()
    reader=readonly(accounts)
    try:
        initialize(counts, reader, 'player')
        raise AssertionError('accepted duplicate nickname')
    except ValueError:
        pass
    initialize(counts, reader, 'owner')
    db.execute("UPDATE accounts SET nickname='renamed' WHERE uid=1")
    db.commit()
    c=Counter(counts,reader)
    record=c.record
    # Invalid, expired or mislabelled sessions cannot become guests.
    for cookie in ('','no','f'*64):
        record(end-30,'account','a'*32,cookie)
    record(end-30,'guest','a'*32,'1'*64)
    record(end-30,'guest','bad','')
    record(end+5001,'account','b'*32,'4'*64)
    assert not c.db.execute('SELECT * FROM activity').fetchall()
    record(end-60,'account','','1'*64)
    record(end-60,'guest','c'*32,'')
    record(end-48,'account','c'*32,'1'*64)
    record(end-60,'guest','a'*32,'')
    record(end-20,'account','a'*32,'2'*64)
    record(end-15,'guest','a'*32,'')
    record(end-12,'account','b'*32,'3'*64)
    record(end-25,'guest','d'*32,'')
    record(end-23,'guest','d'*32,'')
    record(end-15,'guest','e'*32,'')
    record(end+10,'guest','d'*32,'')
    record(end+10,'account','','2'*64)
    record(end+10,'account','','4'*64)
    result=report(c.db,end+60,2)
    today,prior=result['days']
    assert today['account']['active']==2 and today['account']['first_seen']==1
    assert today['guest']['active']==1 and today['guest']['first_seen']==0
    assert prior['account']['active']==1 and prior['account']['retention_pct']==100
    assert prior['guest']['active']==2 and prior['guest']['retention_pct']==50
    assert today['account']['retention_pct'] is None and not prior['d1_final']
    assert result['last_5m']==dict(account=2,guest=2)
    assert report(c.db,end+400,2)['last_5m']==dict(account=0,guest=0)
    assert report(c.db,end+DAY+10,3)['days'][-1]['d1_final']
    c.purge(end+DAY*90)
    assert not c.db.execute('SELECT * FROM activity').fetchall()
    print('PASS owner rename, duplicate name, session validation, dedup, sign-in, midnight, D1, rolling windows, expiry')
    for conn in (c.db,reader,db):
        conn.close()
