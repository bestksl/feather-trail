// Register exactly once. WeChat owns downloads. Only onUpdateReady permits
// applyUpdate, including when a download completes in the background.
function watchVersion(wx,version,hidden,announce){
  const key='feather-trail:build',seen=()=>{try{return wx.getStorageSync(key)}catch{}};
  let manager,phase='idle',timer=null,alerted=false;
  const message=text=>{try{wx.showToast({title:text,icon:'none',duration:2100})}catch{announce(text)}};
  function failed(){
    clearTimeout(timer);timer=null;phase='failed';
    if(hidden()||alerted)return;
    alerted=true;
    wx.showModal({title:'新版本未能加载',content:'当前版本 '+version+'。请检查网络，退出后重新打开旷野之翼。照片和图鉴仍保留在本机。',
      showCancel:false,confirmText:'退出游戏',fail:()=>{alerted=false;phase='idle'},success:r=>{
        if(r.confirm)wx.exitMiniProgram?.({fail:()=>{alerted=false;phase='idle'}});
      }});
  }
  function apply(){
    timer=null;
    if(hidden()||phase!=='ready')return;
    phase='applying';
    try{
      manager.applyUpdate();
      timer=setTimeout(()=>{if(phase==='applying')failed()},12000);
    }catch{failed()}
  }
  function foreground(){
    if(hidden())return;
    if(phase==='failed')return failed();
    if(phase==='ready'&&!timer){
      message('新版已就绪，即将自动重启');
      timer=setTimeout(apply,1500);
    }
  }
  try{
    manager=wx.getUpdateManager?.();
    manager?.onCheckForUpdate?.(info=>{
      if(info.hasUpdate&&phase==='idle'){
        phase='downloading';
        if(!hidden())message('发现新版，正在下载');
      }
    });
    manager?.onUpdateReady?.(()=>{
      if(phase==='applying'||phase==='ready')return;
      phase='ready';foreground();
    });
    manager?.onUpdateFailed?.(()=>{if(phase!=='ready'&&phase!=='applying')failed()});
  }catch{/* Unsupported base library. Keep the local version visible. */}
  try{
    const previous=seen();
    if(previous!==version){
      if(previous||wx.getStorageSync('feather-trail:wx:1'))message('已切换到微信版 '+version);
      wx.setStorageSync(key,version);
    }
  }catch{/* Keep the game playable when local storage is full. */}
  return {foreground,get locked(){return phase==='ready'||phase==='applying'||phase==='failed'}};
}
const updates=watchVersion(wx,config.version,()=>document.hidden,toast);
