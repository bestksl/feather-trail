'use strict';
module.exports=function createAssets(wx, files, timeout=30000) {
  const loads=new Map(), images=new Map();
  function path(name){
    if(!Object.hasOwnProperty.call(files,name))throw Error('找不到资源 '+name);
    return files[name];
  }
  function load(name){
    if(!loads.has(name)){
      const task=new Promise((resolve,reject)=>{
        let settled=false;
        const finish=err=>{
          if(settled)return;
          settled=true;clearTimeout(timer);
          if(err)reject(err);else resolve();
        };
        const timer=setTimeout(()=>finish(Error('分包下载超时，请重试')),timeout);
        try{
          wx.loadSubpackage({name,success:()=>finish(),fail:()=>finish(Error('分包下载失败 '+name))});
        }catch(e){finish(e)}
      }).catch(e=>{loads.delete(name);throw e});
      loads.set(name,task);
    }
    return loads.get(name);
  }
  function ready(paths) {
    const packs=paths.filter(p=>/^[A-Za-z0-9_-]+\//.test(p)&&!p.startsWith(wx.env?.USER_DATA_PATH+'/')).map(p=>p.split('/')[0]);
    return Promise.all([...new Set(packs)].map(load));
  }
  function image(file){
    if(!images.has(file)){
      const task=ready([file]).then(()=>new Promise((resolve,reject)=>{
        const im=wx.createImage();
        im.onload=()=>resolve(im);
        im.onerror=()=>reject(Error('无法读取 '+file));
        im.src=file;
      })).catch(e=>{images.delete(file);throw e});
      images.set(file,task);
    }
    return images.get(file);
  }
  async function forest(count){
    const parts=['grove.gs','grove2.gs'].map(path);
    await ready(parts);
    const bytes=new Uint8Array(count*16);
    let offset=0;
    for(const file of parts){
      const chunk=new Uint8Array(wx.getFileSystemManager().readFileSync(file));
      bytes.set(chunk,offset);
      offset+=chunk.length;
    }
    if(offset!==bytes.length)throw Error('林地点云不完整');
    return bytes;
  }
  return {path,ready,image,forest,release:file=>images.delete(file)};
};
