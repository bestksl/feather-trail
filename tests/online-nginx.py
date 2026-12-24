"""Run after build:online. Exercise the release includes via a private Unix socket."""
import http.client, re, socket, subprocess, sys, tempfile, time
from pathlib import Path

def probe(http_rules, routes):
    version = re.search(r'default ([0-9a-f]{16});',http_rules).group(1)
    with tempfile.TemporaryDirectory() as tmp:
        folder=Path(tmp)
        folder.chmod(0o755)
        for file in ['index.html','files.js','game.js','web-update.js','web-reload.js','touch.css','boot-ui.css','version.json']:
            (folder/file).write_text(file)
        conf=folder/'nginx.conf'
        sock=str(folder/'nginx.sock')
        conf.write_text('''worker_processes 1;
error_log stderr warn;
pid nginx.pid;
events { worker_connections 32; }
http {
    root '''+tmp+''';
    access_log off;
    etag off;
    if_modified_since off;
    types { text/html html; application/javascript js; text/css css; }
'''+http_rules+'''
    server {
        listen unix:'''+sock+''';
        access_log boot.log ft_boot if=$ft_boot_slow;
        absolute_redirect off;
'''+routes+'''
        location = /api/me { return 200 "me"; }
        location = /live/status { return 200 "room"; }
    }
}
''')
        cmd=['nginx','-e','stderr','-p',tmp+'/','-c',str(conf)]
        subprocess.run(cmd+['-t','-q'],check=True)
        process=subprocess.Popen(cmd+['-g','daemon off;'])
        def get(path,ref=''):
            client=http.client.HTTPConnection('localhost',timeout=4)
            client.sock=socket.socket(socket.AF_UNIX,socket.SOCK_STREAM)
            client.sock.settimeout(4)
            client.sock.connect(sock)
            try:
                client.request('GET',path,headers={'Referer':ref})
                resp=client.getresponse()
                body=resp.read().decode()
                assert resp.getheader('X-Game-Build')==version,path
                policy=resp.getheader('Cache-Control')
                assert 'immutable' not in policy,path
                assert ('max-age=86400' in policy)==(path=='/boot-ui.css?v='+version),path
                return resp.status,resp.getheader('Location'),body,resp.getheader('X-Game-Client')
            finally:
                client.close()
        try:
            for _ in range(100):
                if Path(sock).exists():break
                time.sleep(.03)
            for url,expected in [
                ('/', '/?v='+version),
                ('/index.html?map=woods','/?v='+version+'&map=woods'),
                ('/ai/?v=abc1234&map=woods','/?v='+version+'&map=woods'),
                ('/ai/index.html?season=summer&v=111111111111','/?season=summer&v='+version),
                ('/?map=woods&v=old&season=summer','/?map=woods&v='+version+'&season=summer'),
                ('/?v=&q=a%26b','/?v='+version+'&q=a%26b')]:
                r=get(url)
                assert r[:2]==(302,expected),(url,r,expected)
                nxt=get(expected)
                assert nxt==(200,None,'index.html','current'),(url,nxt)
            for script in ['/files.js','/game.js','/web-update.js']:
                assert get(script+'?v='+version)[2]==script[1:]
                assert get(script+'?v=abc1234')[2:] == ('web-reload.js','stale')
                assert get(script)[2:] == ('web-reload.js','unversioned')
            assert get('/boot-ui.css?v='+version)[0]==200
            assert get('/boot-ui.css?v=old')[0]==302
            assert get('/missing.js?v='+version)[0]==404
            assert get('/touch.css?v=old')[:2]==(302,'/touch.css?v='+version)
            assert get('/api/me','https://localhost/?map=woods&v=old')[2:]==('me','stale')
            assert get('/live/status','https://localhost/?v='+version)[2:]==('room','current')
            assert get('/version.json','https://localhost/')[2:]==('version.json','unversioned')
            print('PASS server gate',version,'bookmarks, legacy scripts, query preservation, room and account')
        finally:
            process.terminate()
            process.wait(timeout=5)
        lines=(folder/'boot.log').read_text().splitlines()
        assert len(lines)==1 and ' /missing.js 404 ' in lines[0] and '?v=' not in lines[0],lines

if __name__=='__main__':
    base=Path(__file__).resolve().parents[1]/'dist'
    probe((base/'online-version.conf').read_text(),(base/'online-routes.conf').read_text())
