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
    dialog.addEventListener('close',stopProbe);
    document.addEventListener('visibilitychange',()=>{
      stopProbe();pause();
      if(!document.hidden)FramePace.resume();
    });
  }
  function stopProbe(){
    if(FramePace.cancelProbe())World.tune();
  }
  function pause(){frames=first=0;value='—';FramePace.resetRate()}
  function refreshLabel(){
    const el=$('refreshHint');
    if(!el)return;
    const {rate,hz,peak,scale,menuRate,probing,result,atMinimum}=FramePace;
    const current=rate||hz;
    const label=current?'浏览器回调约 '+current+' Hz':'正在测量刷新频率';
    const best=peak>current+6?' · 峰值 '+peak+' Hz':menuRate?' · 启动时 '+menuRate+' Hz':'';
    el.textContent=label+best+(!Macro.active&&scale<1?' · 预览 '+Math.round(scale*100)+'%':'');
    const button=$('probeFps');
    if(!button)return;
    button.disabled=probing;
    button.textContent=probing?'检测中…':'检测高刷';
    const summary=$('probeResult');
    if(probing)summary.textContent=FramePace.sampling?'正在测量轻载回调，预览会短暂停住。':'正在对比预览负载，请保持当前画面。';
    else if(result){
      const {before,after,improved,light}=result;
      const reference=light?'轻载 '+light+' Hz · ':'';
      const preview=after===null?'预览 '+before:'降低预览分辨率 '+before+' → '+after;
      const near60=n=>Math.abs(n-60)<=2;
      const note=improved?'已调整预览。':
        near60(light)&&near60(before)&&(after===null||near60(after))?'轻载也约 60，可检查系统和应用刷新率。':
        light>=85&&before<light*.8?'预览低于轻载帧率，可尝试流畅画质。':
        after===null?'已是最低预览分辨率。':'已恢复原预览。';
      summary.textContent=reference+preview+' FPS。'+note;
    }else summary.textContent=atMinimum?'已是最低预览分辨率，可测轻载帧率。':'对比轻载和游戏预览，不影响照片。';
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
    const light=$('fieldLight');
    if(light){
      light.checked=FieldLight.enabled&&SceneQuality.level==='high';
      light.disabled=SceneQuality.level!=='high';
    }
    $('fpsValue').textContent=value;
    for(const b of dialog.querySelectorAll('[data-level]'))b.setAttribute('aria-pressed',String(b.dataset.level===SceneQuality.level));
    $('prefsHint').textContent=SceneQuality.level==='high'?
      '羽毛和植被更清晰。跟拍时如果卡顿，可以切换到流畅。':
      '降低预览分辨率，跟拍更顺畅。拍照仍保留原片分辨率。';
  }
  function open(){
    if((!ready&&!Macro.active)||dialog.open||KitSwap.busy)return;
    preferences();
  }
  function preferences(){
    const rally=!Macro.active&&!LiveRoom.self&&!BirdRace.running;
    const lightOption=!Macro.active&&typeof FieldLight!=='undefined'&&FieldLight.supported(cam.place)&&World.field.renderer.capabilities.isWebGL2;
    // Sample the preview separately from the field and the loading interval.
    first=frames=0;value='—';
    panel('游戏设置','',`
      <div class="prefsRow"><strong>画面质量</strong>
        <div role="group" aria-label="画面质量" aria-describedby="prefsHint">
          <button data-level="low">流畅</button><button data-level="high">高清</button>
        </div>
      </div>
      <p id="prefsHint"></p>
      ${rally||lightOption?`<div class="prefsExtras">
        ${lightOption?'<label class="prefsRow lightPref"><input id="fieldLight" type="checkbox">实时光影<span>高清漫游时生效</span></label>':''}
        ${rally?`<button type="button" id="evilMode" role="switch" aria-checked="${RoadPatrol.evil}" aria-label="WRC 邪恶模式">
          <small>WRC</small>邪恶模式<i aria-hidden="true"></i></button>`:''}
      </div>`:''}
      <div class="prefsRow"><strong>预览帧率</strong><span class="prefsMeter"><b id="fpsValue">—</b> FPS</span>
        <button id="fpsSwitch" role="switch" aria-label="游戏中显示帧率"><span>常显</span><i></i></button>
      </div>
      ${!Macro.active&&matchMedia('(pointer:coarse)').matches?
        '<div class="probeRow"><div><div id="refreshHint"></div><span id="probeResult" role="status"></span></div><button id="probeFps" type="button">检测高刷</button></div>':
        '<p id="refreshHint"></p>'}
      ${FieldAccount.user?'<div class="prefsRow prefsSave"><span role="status" id="syncStatus">玩家编号 '+FieldAccount.user.id+'</span><button id="syncSave">同步存档</button></div>':'<p>游客进度仅存本机，清除网站数据会丢失。'+(FieldAccount.enabled?'回首页登录可同步鸟类图鉴。':'')+'</p>'}
      <div class="prefsActions"><button id="exitGame">退出游戏</button><button id="resumeGame">继续游戏</button></div>
      ${window.WebRelease?'<details class="activityPrefs" id="releaseNotes"><summary>近期更新</summary></details>':''}
      ${window.PlayerActivity?`<details class="activityPrefs">
        <summary>活跃统计与隐私</summary>
        <label class="prefsRow"><input type="checkbox" id="activityOpt" ${window.PlayerActivity.enabled?'checked':''}>允许加载、活跃和游客鸟种统计</label>
        <p>统计打开、首页就绪、选图、进图、首次操作和首次拍摄。进图并操作才计为活跃。游客使用浏览器随机编号，另汇总图鉴鸟种编号。统计记录最多保留 90 天，不含照片、位置和操作内容。可在此关闭本浏览器后续上报。</p>
      </details>`:''}`,'fieldPrefs');
    if(rally)$('evilMode').onclick=()=>{
      if(!RoadPatrol.evil){confirmEvil();return}
      const mounted=!!FieldDrive.rally;
      RoadPatrol.setEvil(false);
      $('evilMode').setAttribute('aria-checked','false');
      $('panelMeta').textContent=mounted?'已停车 · 恢复巡护':'已恢复巡护';
    };
    const activity=$('activityOpt');
    const light=$('fieldLight');
    if(light)light.onchange=()=>FieldLight.set(light.checked);
    const records=window.FieldLoad?.history;
    const film=window.FieldLoad?.film;
    if(film&&$('releaseNotes'))$('releaseNotes').append(film.cloneNode(true));
    const notes=records?.length?records.map(r=>r.date+' · '+r.version+'　'+r.note):window.WebRelease?.notes;
    for(const note of window.WebRelease?notes:[]){
      const line=document.createElement('p');
      line.textContent=note;
      $('releaseNotes').append(line);
    }
    if(activity)activity.onchange=()=>window.PlayerActivity.set(activity.checked);
    sync();
    for(const b of dialog.querySelectorAll('[data-level]'))b.onclick=()=>SceneQuality.set(b.dataset.level);
    if($('probeFps'))$('probeFps').onclick=()=>{
      if(FramePace.probe(true)){pause();sync()}
    };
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
  function confirmEvil(){
    stopProbe();
    const back=()=>{preferences();$('evilMode')?.focus({preventScroll:true})};
    panel('开启邪恶模式？','单人 · WRC',`
      <div class="pledgeSheet"><div class="passSeal"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M9 21Q4 15 6 5l10 9a22 22 0 0 1 16 0l10-9q2 10-3 16a16 16 0 1 1-30 0Z"/>
        <path d="m15 23 5 3m13-3-5 3M18 33q7 5 13-2"/></svg></div>
        <div><small>护林员将暂停巡查</small><h3>这回，要当个坏人吗？</h3>
        <p>赛车可以驶离道路，超速也不会被拦停。</p></div></div>
      <p class="permitLine">驶入林地会碾压植被、惊扰鸟类。仅当前标签页生效，关闭模式会停车并恢复巡护。原扣车计时继续，文明驾驶里程暂停累计。</p>
      <label class="passAgree"><input type="checkbox" id="evilAgree"><span>我知道越野会破坏环境，仍要开启</span></label>
      <div class="passSignature"><button id="evilCancel" class="secondary">保持原样</button>
      <button id="evilConfirm" class="primary" disabled>确认开启</button></div>`,'permitPanel evilPanel',back);
    const agree=$('evilAgree'),yes=$('evilConfirm');
    $('evilCancel').onclick=back;
    agree.onchange=()=>yes.disabled=!agree.checked;
    yes.onclick=()=>{
      if(!agree.checked||yes.disabled||!yes.isConnected||!dialog.open)return;
      RoadPatrol.setEvil(true);
      back();
      if(RoadPatrol.evil)$('panelMeta').textContent='自由驾驶已开启';
    };
  }
  function confirmExit(){
    stopProbe();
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
    if(cam.bio)BioCam.recall(true);
    FieldDrive.reset();if(typeof Ferry!=='undefined')Ferry.visit(cam.place);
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
