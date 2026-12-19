'use strict';
// Explicit opt-in guest client. Never uploads photographs, stored progress or credentials.
module.exports=function room(wx,url,notify,arrive,change=()=>{}){
  let players=[],leader=0,intel={},opening=null,initialized=false;
  const cloud=typeof url==='object'&&url?.service;
  const equipment=g=>({skin:g.skin||'pine',rig:g.rig||0,white:!!g.white,long:!!g.long});
  let task=null,self=null,others=[],race,departures={},offset=null,deadline,last=0,prev='';
  function leave(message){
    const old=task,was=!!task||!!opening;
    opening=null;players=[];intel={};leader=0;
    task=self=race=offset=null;others=[];departures={};last=0;prev='';
    clearTimeout(deadline);
    try{old?.close({})}catch{}
    if(was)change(null);
    if(message&&!was)change(false);
    if(message)notify(message);
  }
  function send(data){
    if(!task)return false;
    const conn=task;
    try{conn.send({data:JSON.stringify(data),fail:()=>{if(task===conn)leave('房间已断线，请重新加入')}})}
    catch{leave('房间已断线，请重新加入');return false}
    return true;
  }
  async function join(gear,options={}){
    if(!url||task||opening)return;
    const name=Array.from(String(options.name||'').trim()).slice(0,10).join('')||'观鸟者'+(1000+Math.floor(Math.random()*9000));
    const team=[0,1].includes(options.team)?options.team:-1;
    const attempt=opening={};
    let conn;
    const failed=e=>{
      if(opening!==attempt&&(!conn||task!==conn))return;
      const code=Number(e?.errCode??e?.code);
      leave('真人房暂时无法连接，请稍后重试'+(Number.isFinite(code)?' ('+code+')':''));
    };
    deadline=setTimeout(failed,15000);
    try{
      if(cloud){
        if(!wx.cloud?.connectContainer)return leave('微信云托管连接不可用，请检查微信版本');
        if(!initialized){
          await wx.cloud.init(url.env?{env:url.env}:{});
          initialized=true;
        }
        if(opening!==attempt)return;
        const result=await wx.cloud.connectContainer({service:cloud,path:'/live',...(url.env?{config:{env:url.env}}:{})});
        conn=result.socketTask;
      }else conn=wx.connectSocket({url,complete:()=>{}});
      if(opening!==attempt){conn?.close({});return}
      if(!conn)return failed();
      task=conn;opening=null;
      conn.onError(failed);conn.onClose(failed);
      let sent=false;
      const identify=()=>{if(task===conn&&!sent){sent=true;send({type:'join',uid:0,name,team,...equipment(gear)})}};
      conn.onOpen(identify);
      conn.onMessage(({data})=>{
        if(task!==conn)return;
        let m;
        try{m=JSON.parse(data)}catch{return}
        if(m.type==='error')return leave(m.message);
        if(m.type==='notice')return notify(m.message);
        if(Number.isFinite(m.roomTicks))offset=m.roomTicks-Date.now();
        if(m.type==='welcome'&&!self){
          clearTimeout(deadline);self=m;
          arrive(m);
        }
        if(m.type==='state'&&self&&Array.isArray(m.players)){
          departures=m.departures||{};race=m.race;intel=m.intel||{};
          players=m.players;leader=m.leader;
          others=m.players.filter(p=>p.id!==self.id).slice(0,7).map(p=>{
            const old=others.find(q=>q.id===p.id);
            return {...p,live:true,pose:p.id-1,lod:0,step:old?.step||0,
              x:old?.x??p.x,z:old?.z??p.z,toX:p.x,toZ:p.z,gait:0,strafe:0,forward:1,stance:p.crouched?1:0};
          });
          change(players.find(p=>p.id===self.id));
        }
      });
      if(conn.readyState===1)identify();
    }catch(e){failed(e)}
  }
  function step(cam,raised,gear,dt){
    if(!self)return;
    for(const p of others){
      const k=Math.min(1,dt*10),dx=(p.toX-p.x)*k,dz=(p.toZ-p.z)*k;
      p.x+=dx;p.z+=dz;p.step+=Math.hypot(dx,dz)*4.6;
      p.gait=Math.min(1,Math.hypot(dx,dz)/Math.max(dt,.001));
    }
    if(Date.now()-last<100)return;
    last=Date.now();
    const r=v=>Math.round(v*1000)/1000;
    const pose={type:'pose',x:r(cam.x),z:r(cam.z),yaw:r(Math.atan2(Math.sin(cam.yaw),Math.cos(cam.yaw))),
      pitch:r(cam.pitch),crouched:!!cam.crouched,lift:+raised,...equipment(gear)};
    const json=JSON.stringify(pose);
    if(prev!==json&&send(pose))prev=json;
  }
  return {join,leave,step,get active(){return !!task||!!opening},
    get players(){return players},get leader(){return leader},get race(){return race},get intel(){return intel},
    start:seconds=>!!self&&leader===self.id&&send({type:'start',seconds}),
    transport:(type,data={})=>!!self&&send({type,kind:data.kind,driver:data.driver}),
    report:b=>!!self&&race?.phase==='running'&&send({type:'report',match:race.match,bird:b.id,x:b.x,z:b.z}),
    claim:bird=>!!self&&race?.phase==='running'&&send({type:'claim',match:race.match,bird}),get peers(){return others},get self(){return self},
    get clock(){return self&&offset!=null?(Date.now()+offset)/1000:null},get departures(){return departures},
    launch:bird=>!!self&&bird<30&&send({type:'launch',bird}),
    shot:bird=>{if(self&&race?.phase==='running')send({type:'shot',bird,match:race.match})}};
};
