"""Build short, unpitched, mono field-recording excerpts on macOS.
Usage: python3 scripts/soundclips.py one-source.json [more-sources.json ...]
Inputs are arrays of {id, latin, taxon, author, url, license, licenseUrl,
fileUrl, path, ...}. Skip uncertain matches, duplicates and ND material.
Only metadata and the excerpt are included in the distributed game.
"""
import concurrent.futures, hashlib, json, subprocess, sys, tempfile, wave
from pathlib import Path
from urllib.parse import urlparse
import numpy as np

catalog=json.loads(Path('web/catalog.js').read_text().split('const Catalog=')[1].strip().rstrip(';'))
assert len(catalog)==360
sources=[]
for p in sys.argv[1:]:sources+=json.loads(Path(p).read_text())
assert sources
out=Path('web/assets')
cache=Path('work/clips');cache.mkdir(parents=True,exist_ok=True)
allowed={'by','by-sa','by-nc','by-nc-sa','zero'}
hz=32000
# Only these exact combinations of catalog name and recorded taxon are equivalent.
# Never infer species identity from a genus, family or common-name substring.
aliases={
    ('Parus minor','Parus cinereus minor'):'https://www.birds.cornell.edu/clementschecklist/updates-and-corrections-october-2024/',
    ('Phylloscopus occisinensis','Phylloscopus affinis occisinensis'):'https://www.birds.cornell.edu/clementschecklist/introduction/updateindex/october-2022/updates-corrections-october-2022/',
    ('Botaurus cinnamomeus','Ixobrychus cinnamomeus'):'https://avibase.bsc-eoc.org/species.jsp?avibaseid=CBDC8AA362969C5F&lang=EN',
    ('Thinornis placidus','Charadrius placidus'):'https://avibase.bsc-eoc.org/species.jsp?avibaseid=8294655EB86B37C1&lang=EN',
    ('Anarhynchus veredus','Charadrius veredus'):'https://avibase.bsc-eoc.org/species.jsp?avibaseid=02091964A47E998B&lang=EN',
}

def sha(b):return hashlib.sha256(b).hexdigest()
def excerpt(samples):
    # Find a continuous vocal phrase using local tonal prominence and energy.
    # Suppress very low-frequency wind, preserve the original speed and pitch.
    x=samples.astype('float64')/32768.
    x-=np.mean(x)
    size=1024
    if len(x)<hz*.5:raise ValueError('short')
    x=x[:len(x)//size*size]
    stride=x.reshape(-1,size)
    spectrum=np.abs(np.fft.rfft(stride*np.hanning(size),axis=1))
    band=spectrum[:,6:362]
    rms=np.sqrt((band**2).mean(axis=1))
    strength=np.maximum(band-np.percentile(band,18,axis=0)*1.4,0)
    tonal=np.max(strength,axis=1)/(np.mean(band,axis=1)+.01)
    activity=(np.minimum(tonal,45)**.72)*(np.minimum(rms,np.percentile(rms,96))**.65)
    if np.max(rms)<.001:raise ValueError('silent')
    n=min(135,len(stride))
    weight=np.ones(n)
    if n>40:
        weight[:12]=np.linspace(.1,1,12);weight[-12:]=weight[:12][::-1]
    score=np.convolve(activity,weight,mode='valid')
    start=np.argmax(score)
    y=x[start*size:(start+n)*size]
    f=np.fft.rfftfreq(len(y),1/hz)
    y=np.fft.irfft(np.fft.rfft(y)*np.clip((f-70)/110,0,1),n=len(y))
    peak=np.percentile(abs(y),99.94)
    if peak<.00003:raise ValueError('quiet')
    # Soft limit isolated transients. Fade cut boundaries to prevent clicks.
    y=.95*np.tanh(y*(.82/peak))
    fade=np.linspace(0,1,int(hz*.06))
    y[:len(fade)]*=fade;y[-len(fade):]*=fade[::-1]
    return (y*32760).astype('<i2'),round(start*size/hz,3)

def transcode(row):
    i=row['id']
    try:
        latin=catalog[i]['latin']
        if row['latin']!=latin:raise ValueError('catalog')
        if row['taxon'].split()[:2]!=latin.split():
            proof=aliases.get((latin,row['taxon']))
            if not proof:raise ValueError('name')
            row['taxonomyUrl']=proof
        lic=urlparse(row['licenseUrl'])
        if lic.hostname!='creativecommons.org' or lic.path.split('/')[2] not in allowed or 'ND' in row['license']:raise ValueError('license')
        if not row['author'] or not row['url'].startswith('https://'):raise ValueError('source')
        path=Path(row['path'])
        raw=sha(path.read_bytes())
        file=out/f'call{i}.m4a'
        info=cache/f'{i}.json'
        result={k:row[k] for k in ['id','latin','taxon','author','license','licenseUrl','url','fileUrl','soundId','behavior','gbif','taxonomyUrl'] if k in row}
        if file.is_file() and info.exists():
            old=json.loads(info.read_text())
            if raw==old['originalSha256'] and sha(file.read_bytes())==old['sha256']:
                result.update({key:old[key] for key in ['originalSha256','sha256','offset','duration']})
                return result
        with tempfile.TemporaryDirectory(dir=cache) as temp:
            temp=Path(temp)
            wav=temp/'decoded.wav'; clip=temp/'clip.wav';aac=temp/'call.m4a'
            subprocess.run(['afconvert','-f','WAVE','-d','LEI16@32000','-c','1',str(path),str(wav)],check=True,timeout=30,stderr=subprocess.PIPE)
            with wave.open(str(wav),'rb') as src:
                assert src.getnchannels()==1 and src.getframerate()==hz
                data=np.frombuffer(src.readframes(hz*60),dtype='<i2')
            pcm,offset=excerpt(data)
            with wave.open(str(clip),'wb') as audio:
                audio.setparams((1,2,hz,0,'NONE','NONE'));audio.writeframes(pcm.tobytes())
            subprocess.run(['afconvert','-f','m4af','-d','aac ','-b','64000',str(clip),str(aac)],check=True,timeout=20,stderr=subprocess.PIPE)
            assert aac.stat().st_size>1400
            aac.replace(file)
        result.update(originalSha256=raw,sha256=sha(file.read_bytes()),offset=offset,duration=round(len(pcm)/hz,3))
        info.write_text(json.dumps(result,ensure_ascii=False))
        return result
    except Exception as ex:
        print('SKIP',i,str(ex)[:110],flush=True)
        return None

def priority(row):
    return ('NC' in row['license'], 'SA' in row['license'],row['license']!='CC0 1.0')
order={}
for row in sorted(sources,key=priority):
    if row.get('path') and Path(row['path']).is_file():order.setdefault(row['id'],row)
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
    rows=[r for r in pool.map(transcode,order.values()) if r]
rows.sort(key=lambda r:r['id'])
assert len(set(r['originalSha256'] for r in rows))==len(rows)
assert len(set(r['sha256'] for r in rows))==len(rows)
Path('art/recordings.json').write_text(json.dumps(rows,ensure_ascii=False,indent=1)+'\n')
meta=[None]*len(catalog)
for r in rows:meta[r['id']]={k:r[k] for k in ['latin','license','licenseUrl','author','url','duration','behavior'] if k in r}
Path('web/recordings.js').write_text('// Generated by scripts/soundclips.py\nconst Recordings='+json.dumps(meta,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')+';\n')
print('Clips',len(rows),'missing',','.join(str(i) for i,r in enumerate(meta) if not r))
