// Count presented game frames after the pacing gate, never RAF callbacks,
// thumbnail renders or the extra high resolution pass for a photograph.
const FieldSettings=(()=>{
  const gear='<svg viewBox="0 0 24 24" width="23" height="23" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="M10 2h4l.55 2.48 2.12 1.23 2.47-.76 2 3.46-1.9 1.77v3.64l1.9 1.77-2 3.46-2.47-.76-2.12 1.23L14 22h-4l-.55-2.48-2.12-1.23-2.47.76-2-3.46 1.9-1.77v-3.64l-1.9-1.77 2-3.46 2.47.76 2.12-1.23Z"/><circle cx="12" cy="12" r="3.5"/></svg>';
  let badge,shown=false,first=0,frames=0,value='—';
  const active=()=>dialog.open&&dialog.classList.contains('fieldPrefs');
  function init(){
    for(const [parent,id] of [['header nav','settingsBtn'],['#camera','finderSettings'],['.miTop','microSettings']]){
      const button=document.createElement('button');
      button.id=id;button.className='tool';button.type='button';
      button.title='设置 · 画质、帧率与退出游戏';
      button.setAttribute('aria-label','游戏设置');
      button.setAttribute('aria-haspopup','dialog');
      button.innerHTML=gear;button.onclick=open;
      document.querySelector(parent).append(button);
    }
    badge=document.createElement('span');badge.id='frameRate';
    badge.setAttribute('aria-hidden','true');
    camera.append(badge);
    try{shown=localStorage.getItem('xy:showFps')==='1'}catch{}
    sync();
    window.addEventListener('scenequalitychange',()=>{pause();sync()});
    window.addEventListener('visibilitychange',pause);
  }
  function pause(){frames=first=0;value='—';FramePace.resetRate()}
  function refreshLabel(){
    const el=$('refreshHint');
    if(!el)return;
    const {rate,hz,peak,scale}=FramePace;
    const current=rate||hz;
    const label=current?'浏览器近期约 '+current+' Hz':'正在测量浏览器刷新率';
    const best=peak&&peak>current+6?' · 峰值 '+peak+' Hz':'';
    el.textContent='自动高刷 · '+label+best+(scale<1?' · 预览 '+Math.round(scale*100)+'%':'');
  }
  function frame(now){
    FramePace.measure(now);
    if(!first){first=now;return}
    frames++;
    if(now-first<750)return;
    value=String(Math.round(frames*1000/(now-first)));
    first=now;frames=0;
    if(shown)badge.textContent=value+' FPS';
    if(active()&&$('fpsValue')){$('fpsValue').textContent=value;refreshLabel()}
  }
  function sync(){
    badge.hidden=!shown;badge.textContent=value+' FPS';
    if(!$('fpsSwitch'))return;
    refreshLabel();
    $('fpsSwitch').setAttribute('aria-checked',String(shown));
    $('fpsValue').textContent=value;
    for(const b of dialog.querySelectorAll('[data-level]'))b.setAttribute('aria-pressed',String(b.dataset.level===SceneQuality.level));
    $('prefsHint').textContent=SceneQuality.level==='high'?
      '羽毛和植被更清晰。跟拍时如果卡顿，可以切换到流畅。':
      '降低预览分辨率，跟拍更顺畅。拍照仍保留原片分辨率。';
  }
  function open(){
    if((!ready&&!Macro.active)||dialog.open||KitSwap.busy)return;
    // Sample the preview separately from the field and the loading interval.
    first=frames=0;value='—';
    panel('游戏设置','',`
      <div class="prefsRow"><strong>画面质量</strong>
        <div role="group" aria-label="画面质量" aria-describedby="prefsHint">
          <button data-level="low">流畅</button><button data-level="high">高清</button>
        </div>
      </div>
      <p id="prefsHint"></p>
      <div class="prefsRow"><strong>设置预览帧率</strong><span class="prefsMeter"><b id="fpsValue">—</b> FPS</span>
        <button id="fpsSwitch" role="switch" aria-label="游戏中显示帧率"><span>常显</span><i></i></button>
      </div>
      <p id="refreshHint"></p>
      ${FieldAccount.user?'<div class="prefsRow prefsSave"><span role="status" id="syncStatus">玩家编号 '+FieldAccount.user.id+'</span><button id="syncSave">同步存档</button></div>':'<p>游客进度仅存本机，清除网站数据会丢失。'+(FieldAccount.enabled?'回首页登录可同步鸟类图鉴。':'')+'</p>'}
      <div class="prefsActions"><button id="exitGame">退出游戏</button><button id="resumeGame">继续游戏</button></div>
      ${window.WebRelease?'<details class="activityPrefs" id="releaseNotes"><summary>近期更新</summary></details>':''}
      ${window.PlayerActivity?`<details class="activityPrefs">
        <summary>活跃统计与隐私</summary>
        <label class="prefsRow"><input type="checkbox" id="activityOpt" ${window.PlayerActivity.enabled?'checked':''}>允许统计游戏活跃情况</label>
        <p>进入地图并操作后才统计。登录玩家按账号去重，游客使用本浏览器的随机编号。统计记录保留 90 天，不含照片、位置和操作内容。可在此关闭本浏览器后续上报。</p>
      </details>`:''}`,'fieldPrefs');
    const activity=$('activityOpt');
    const records=window.FieldLoad?.history;
    const notes=records?.length?records.map(r=>r.date+' · '+r.version+'　'+r.note):window.WebRelease?.notes;
    for(const note of window.WebRelease?notes:[]){
      const line=document.createElement('p');
      line.textContent=note;
      $('releaseNotes').append(line);
    }
    if(activity)activity.onchange=()=>window.PlayerActivity.set(activity.checked);
    sync();
    for(const b of dialog.querySelectorAll('[data-level]'))b.onclick=()=>SceneQuality.set(b.dataset.level);
    $('fpsSwitch').onclick=()=>{
      shown=!shown;
      try{localStorage.setItem('xy:showFps',shown?'1':'0')}catch{}
      sync();
    };
    const save=$('syncSave'),status=$('syncStatus');
    if(save)save.onclick=async()=>{
      save.disabled=true;status.textContent='同步中…';
      try{status.textContent=await FieldAccount.syncSave()}
      catch(e){status.textContent=e.message}
      finally{save.disabled=false}
    };
    $('resumeGame').onclick=()=>dialog.close();
    $('exitGame').onclick=confirmExit;
  }
  function confirmExit(){
    const warning=LiveRoom.self?'将离开当前真人房。':BirdRace.running?'本场鸟赛将结束。':'';
    $('panelTitle').textContent='退出游戏？';
    $('panel').innerHTML='<p>'+warning+'退出将结束本轮，重新出发时两块电池和存储卡补满。照片和图鉴保留。刷新或切换地图会沿用当前余量。</p>'+
      '<div class="prefsActions"><button id="cancelExit">取消</button><button id="goHome">退出到首页</button></div>';
    $('cancelExit').onclick=()=>{dialog.close();open()};
    $('goHome').onclick=leave;
    $('cancelExit').focus();
  }
  function leave(){
    FieldMedia.stop();
    if(shooting||Macro.saving){$('panel').querySelector('p').textContent='照片正在保存，请稍后再退出。';return}
    dialog.close();
    if(Macro.active)Macro.close();
    if(LiveRoom.self)LiveRoom.leave();
    AutoShot.endOuting();
    BirdRace.prepare(false);
    FieldDrive.reset();Ferry.visit(cam.place);
    FieldInsects.search(false);
    leaveFieldInput();dismissReceipt();hideTips();Atlas.hideNote();
    ready=false;queuedGoal=undefined;pause();
    $('toast').hidden=true;
    Atlas.open(null,i=>{
      const goal=queuedGoal;queuedGoal=undefined;
      locationChange(i,goal);
    });
    showProgress();$('enterSite').focus({preventScroll:true});
  }
  return {init,frame,pause,active};
})();
