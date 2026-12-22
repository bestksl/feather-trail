"""Run after build:online on a host with nginx. Real HTTP, synthetic sessions only."""
import hashlib
import http.client
import os
from pathlib import Path
import socket
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root/'deploy/activity'))
from players import Counter, Ping, Server, initialize, readonly, report

with tempfile.TemporaryDirectory() as tmp:
    folder = Path(tmp)
    profile = folder/'accounts'
    count = folder/'daily'
    db = sqlite3.connect(str(profile))
    db.executescript("""PRAGMA journal_mode=WAL;
       CREATE TABLE sessions(token BLOB PRIMARY KEY,uid INTEGER,expires INTEGER);
       CREATE TABLE accounts(uid INTEGER PRIMARY KEY,nickname TEXT);
       INSERT INTO accounts VALUES(1,'owner'), (2,'player');""")
    now = int(time.time())
    for i in (1,2):
        db.execute("INSERT INTO sessions VALUES(?,?,?)",
                   (hashlib.sha256((str(i)*64).encode()).digest(), i, now+120))
    db.commit()
    db.close()
    initialize(count, readonly(profile), 'owner')
    srv = Server(('127.0.0.1',0),Ping)
    def serve():
        srv.counter = Counter(count, readonly(profile))
        srv.serve_forever(poll_interval=.1)
        srv.counter.db.close()
        srv.counter.accounts.close()
    thread=threading.Thread(target=serve, daemon=True)
    thread.start()
    rules=(root/'dist/online-version.conf').read_text()
    routes=(root/'dist/online-routes.conf').read_text().replace(':18772;',':%d;'%srv.server_port)
    sock=str(folder/'nginx.sock')
    cfg=folder/'nginx.conf'
    cfg.write_text('daemon off; worker_processes 1; error_log stderr warn; pid nginx.pid; events {} http { access_log off;\n'+rules+
                   '\nserver { listen unix:'+sock+';\n'+routes+'\n} }')
    process=subprocess.Popen(['nginx','-e','stderr','-p',tmp+'/', '-c',str(cfg)])
    def ping(mode='guest',cookie='',ua='Mozilla/5.0',method='POST',origin='https://site.local:8443',**extra):
        c=http.client.HTTPConnection('localhost',timeout=3)
        c.sock=socket.socket(socket.AF_UNIX,socket.SOCK_STREAM)
        c.sock.settimeout(3)
        c.sock.connect(sock)
        headers={'User-Agent':ua,'Host':'site.local:8443','Origin':origin,'X-Activity-Mode':mode,'X-Guest-Key':'a'*32}
        if cookie:headers['Cookie']='theme=test; __Host-xunyu-session='+cookie*64+'; abc=other'
        c.request(method,'/api/activity',headers=dict(headers,**extra))
        res=c.getresponse()
        res.read()
        c.close()
        return res.status
    def counts():
        db=readonly(count)
        item=report(db,int(time.time()),1)['days'][0]
        db.close()
        return item['account']['active'],item['guest']['active']
    try:
        for _ in range(100):
            if Path(sock).exists():break
            assert process.poll() is None
            time.sleep(.03)
        assert ping(method='GET')==404
        assert ping(origin='https://different.local')==403
        assert ping(ua='Mozilla/5.0 HeadlessChrome')==204
        assert ping(**{'X-XY-Test':'1'})==204
        assert ping(**{'DNT':'1'})==204
        assert ping(**{'Sec-GPC':'1'})==204
        assert ping('account','3')==204
        assert counts()==(0,0),counts()
        assert ping()==204 and counts()==(0,1),counts()
        assert ping('account','1')==204 and counts()==(0,0),counts()
        assert ping('account','2')==204 and counts()==(1,0),counts()
        assert ping('account','2')==204 and counts()==(1,0)
        print('PASS nginx, no public read, automation, owner exclusion, account dedup and guest merge')
    finally:
        process.terminate()
        process.wait(timeout=4)
        srv.shutdown()
        srv.server_close()
        thread.join(timeout=2)
