// Small, local ledger. A stamp is a receipt for a completed request, not a
// reference-count on the album. Removing an original never undoes a letter.
const Correspondence=(()=>{
  'use strict';
  const {chapters,chapter,sets,jobs,byId}=Letters;
  const final=chapters.length;
  const location=v=>Number.isInteger(v)&&v>=0&&v<9;
  const index=v=>Number.isInteger(v)&&v>=0&&v<10000;
  const token=v=>typeof v==='string'&&/^(?:micro-)?\d{1,16}(?:~\d+)?$/.test(v);
  const key=v=>v==='main'||byId.has(v);
  const proof=e=>({kind:e.kind,id:token(e.id)?e.id:null,place:e.place,bird:index(e.bird)?e.bird:null,
    insect:index(e.insect)?e.insect:null,yaw:index(e.yaw)&&e.yaw<360?e.yaw:0,low:!!e.low,
    season:Number.isInteger(e.season)&&e.season>=0&&e.season<4?e.season:null});
  const valid=e=>e&&location(e.place)&&['photo','hear','macro'].includes(e.kind);
  const empty=()=>({version:1,pin:'',last:'main',page:0,pages:[],first:null,trail:'',ticket:'',ending:null,ends:0,print37:false,
    receipts:{},tallies:{}});
  function restore(raw){
    if(!raw||raw.length>196608)return empty();
    try{
      const data=JSON.parse(raw);
      if(data.version!==1)return empty();
      const s=empty();
      for(const route of chapters.filter(c=>c.choice))
        if(route.options.some(([k])=>k===data[route.choice]))s[route.choice]=data[route.choice];
      if(index(data.ends))s.ends=data.ends&3;
      if(Array.isArray(data.pages)){
        for(const p of data.pages.slice(0,final)){
          const row=chapters[s.pages.length];
          if(!valid(p)||row.choice&&!s[row.choice])break;
          s.pages.push(proof(p));
        }
      }
      if(s.pages.length===final&&(data.ending===0||data.ending===1)){
        s.ending=data.ending;s.page=final;s.ends|=1<<s.ending;
      }else s.page=Math.min(final-1,s.pages.length,Math.max(s.pages.length-1,index(data.page)?data.page:0));
      s.print37=!!s.ends&&data.print37===true;
      if(s.page>=5&&valid(data.first))s.first=proof(data.first);
      for(const j of jobs){
        const p=data.receipts?.[j.id],n=data.tallies?.[j.id];
        if(valid(p))s.receipts[j.id]=proof(p);
        if(j.distinct&&Array.isArray(n)){
          const allowed=v=>j.distinct==='place'?location(v):j.distinct==='season'?index(v)&&v<4:index(v);
          s.tallies[j.id]=[...new Set(n.filter(allowed))].slice(0,j.need);
        }else if(j.burst&&index(n))s.tallies[j.id]=Math.min(n,2);
        else if((j.compare||j.pairKind)&&Array.isArray(n)){
          const ok=([k,v])=>index(k)&&(j.pairKind?location(k)&&(v==='photo'||v==='macro'):
            j.compare==='moment'?typeof v==='string'&&/^[一-鿿]{1,16}$/.test(v):location(v));
          s.tallies[j.id]=n.filter(pair=>Array.isArray(pair)&&pair.length===2&&ok(pair)).slice(0,1024);
        }
      }
      if(key(data.last))s.last=data.last;
      if(key(data.pin)&&!(data.pin==='main'&&s.ending!=null))s.pin=data.pin;
      return s;
    }catch{return empty()}
  }
  function open(raw,save){
    let state=restore(raw),dirty=false,run=0,sequence=null;
    // Build a short list on the first observation at a site. A long burst
    // reuses it until a request is completed, including cross-map requests.
    const atSite=[];
    const active=place=>atSite[place]??=jobs.filter(j=>!state.receipts[j.id]&&(!j.sites||j.sites.includes(place)));
    const counts=set=>set.jobs.reduce((n,j)=>n+Number(!!state.receipts[j.id]),0);
    const seals=()=>sets.filter(set=>counts(set)>=2);
    const pending=()=>!!state.pages[state.page];
    function persist(){
      try{dirty=save(JSON.stringify(state))!==true}catch{dirty=true}
      return !dirty;
    }
    function pin(id){
      if(id!==''&&!key(id)||id==='main'&&state.ending!=null)return false;
      if(id===state.pin)return true;
      if(id)state.last=id;
      state.pin=id;sequence=null;
      persist();return true;
    }
    function choose(value){
      const c=chapters[state.page];
      if(!c?.choice||pending()||!c.options.some(([k])=>k===value))return false;
      state[c.choice]=value;
      state.last=state.pin='main';run++;persist();return true;
    }
    function advance(){
      if(!pending()||state.page>=final-1)return false;
      state.page++;state.last=state.pin='main';run++;persist();return true;
    }
    function finish(ending){
      if(state.page!==final-1||!pending()||![0,1].includes(ending))return false;
      state.ending=ending;state.ends|=1<<ending;state.page=final;state.pin='';
      run++;persist();return true;
    }
    function develop(){
      if(!state.ends||state.print37)return false;
      state.print37=true;persist();return true;
    }
    function replay(){
      if(state.ending==null)return false;
      state={...empty(),ends:state.ends,print37:state.print37,receipts:state.receipts,tallies:state.tallies,pin:'main'};
      sequence=null;run++;persist();return true;
    }
    function value(j){
      const rows=state.tallies[j.id];
      if(state.receipts[j.id])return j.need||((j.pairKind||j.compare)?2:1);
      if(j.pairKind||j.compare)return rows?.length?1:0;
      return j.burst?rows||0:rows?.length||0;
    }
    // Capture the eligible chapter at shutter-down. A delayed encoder can
    // finish the old page but can never start the next page of the story.
    function ticket(){
      if(!state.pin)return null;
      const current=state.pin==='main'&&!pending()&&chapter(state)?.test;
      return {run,main:current?state.page:null};
    }
    function record(tag,e){
      if(!tag||!valid(e))return false;
      let changed=false;
      if(tag.main===state.page&&tag.run===run&&!pending()){
        const c=chapter(state);
        if(c?.test&&(!c.sites||c.sites.includes(e.place))&&c.test(e,state)){
          if(c.pair&&!state.first)state.first=proof(e);
          else state.pages.push(proof(e));
          changed=true;
        }
      }
      let closed=false;
      for(const job of active(e.place)){
        const {id,need}=job;
        if(!job.test(e))continue;
        if(job.distinct){
          const v=e[job.distinct];
          if(!index(v))continue;
          const list=state.tallies[id]??=[];
          if(list.includes(v))continue;
          list.push(v);changed=true;
          if(list.length<need)continue;
        }else if(job.burst){
          // One physical press. Never combine two short groups, or the last
          // frame of an old outing with the first of a new one.
          if(sequence?.id!==e.series)sequence={id:e.series,shots:new Set(),byBird:new Map()};
          if(sequence.shots.has(e.id))continue;
          sequence.shots.add(e.id);
          const n=1+(sequence.byBird.get(e.bird)||0);
          sequence.byBird.set(e.bird,n);
          if(n>(state.tallies[id]||0)){state.tallies[id]=n;changed=true}
          if(n<need)continue;
          sequence=null;
        }else if(job.pairKind||job.compare){
          const k=job.pairKind?e.place:e.bird,v=job.pairKind?e.kind:e[job.compare];
          const list=state.tallies[id]??=[];
          const pair=list.find(row=>row[0]===k);
          if(!pair){list.push([k,v]);changed=true;continue}
          if(pair[1]===v)continue;
        }
        state.receipts[id]=proof(e);changed=closed=true;
        if(!job.distinct)delete state.tallies[id];
      }
      if(closed)atSite.length=0;
      if(changed)persist();
      return changed;
    }
    return {pin,choose,advance,finish,develop,replay,counts,seals,pending,ticket,record,value,
      retry(){if(dirty)persist()},get dirty(){return dirty},get state(){return state}};
  }
  return {open};
})();
