// Only this entry point ships in the initial field bundle. The offline
// edition and the source tree already have all the journal scripts.
const Rescue=(()=>{
  const slot='wing-rescue-v1',patrolSlot='wing-patrol-v1',src=document.documentElement.dataset.rescue;
  let journal,entry,here=false,loading=false,requested=false,waiting=null;
  // A fast first exposure can arrive before a saved commission downloads.
  // Hold only subject metadata for that outing, never photos or stale tasks.
  function queue(kind,record,id){
    if(!waiting||!available()||waiting.events.length>=12)return;
    if(kind==='photo'&&record.caseBird)return;
    if(!waiting.events.some(([k,b])=>kind===k&&record.id===b.id&&record.flight===b.flight))
      waiting.events.push([kind,{id:record.id,flight:record.flight,place:record.place,insect:record.insect},id]);
  }
  function ferry(port,depart){
    if(journal){journal.ferry(port,depart);return}
    if(waiting&&available()&&waiting.events.length<12)waiting.events.push(['ferry',port,depart]);
  }
  function flush(){
    const pending=waiting;waiting=null;
    if(!pending||!pending.events.length||!available()||pending.key!==FieldAccount.key(slot))return;
    try{if(localStorage.getItem(pending.key)!==pending.raw||localStorage.getItem(pending.other)!==pending.patrol)return}catch{return}
    for(const [kind,b,id] of pending.events)journal[kind](b,id);
  }
  const available=()=>!LiveRoom.self&&!BirdRace.running;
  function failed(){
    loading=requested=false;
    entry.lastChild.textContent='重试';
    if(here&&ready)toast('手记还没载入，点「主线」重试。');
  }
  function mount(){
    loading=false;
    if(typeof RescueJournal==='undefined'){failed();return}
    journal=RescueJournal;
    window.removeEventListener('storage',resume);
    if(here){
      journal.visit();flush();
      if(requested&&ready&&!cam.bio&&!dialog.open&&available()&&!hold&&!travel)journal.home();
    }
    requested=false;
  }
  function load(){
    if(loading)return;
    if(!src||typeof RescueJournal!=='undefined'){mount();return}
    loading=true;
    entry.lastChild.textContent='载入中';
    const script=document.createElement('script');
    script.src=src;script.onload=mount;
    script.onerror=()=>{script.remove();failed()};
    document.head.append(script);
  }
  function resume(event){
    if(!here||journal)return;
    const key=FieldAccount.key(slot),other=FieldAccount.key(patrolSlot);
    if(event&&event.key!==key&&event.key!==other&&event.key!==null)return;
    waiting=null;
    let raw,patrol;
    try{raw=localStorage.getItem(key);patrol=localStorage.getItem(other)}catch{return}
    if(!raw&&!patrol)return;
    try{if(JSON.parse(raw)?.job!=null||JSON.parse(patrol)?.active)waiting={key,raw,other,patrol,events:[]}}catch{}
    load();
  }
  function visit(){
    here=true;
    if(journal){journal.visit();return}
    if(!entry){
      entry=$('rescueOpen');entry.onclick=open;
      window.addEventListener('storage',resume);
    }
    entry.hidden=!available();
    if(!src||typeof RescueJournal!=='undefined')mount();
    else resume();
  }
  function open(){
    if(cam.bio){toast('收回设备后可查看手记');return}
    if(journal){journal.home();return}
    if(!here||!ready||!available()||FieldMap.visible||Macro.active||KitSwap.busy)return;
    requested=true;load();
  }
  function leave(){
    here=requested=false;waiting=null;
    journal?.leave();
  }
  function update(t){
    if(journal)journal.update(t);
    else if(here&&entry.hidden===available())entry.hidden=!entry.hidden;
  }
  return {slot,patrolSlot,visit,leave,open,update,
    motion:(dt,d,elapsed)=>journal?.motion(dt,d,elapsed),
    ferry,
    photo:(b,id)=>journal?journal.photo(b,id):queue('photo',b,id),
    macro:p=>journal?journal.macro(p):queue('macro',p),
    evidence:(dt,frame)=>journal?.evidence(dt,frame),get following(){return !!journal?.following}};
})();
