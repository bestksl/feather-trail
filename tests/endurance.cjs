// Deterministic exercise of both clocks without changing any production match.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=['equipment','rig','endurance'].map(n=>fs.readFileSync(path.join(__dirname,'../web/'+n+'.js'),'utf8')).join('\n')+
  '\n({Shelf,Endurance})';
function session(hz=60,saved=new Map()){
  const nodes={};
  const $=key=>nodes[key]??={classList:{toggle(){}},style:{setProperty(){}},get parentNode(){return this}};
  let elapsed=0;
  const app={$,FieldAccount:{key:k=>'profile:'+k},camera:{insertAdjacentHTML(){},style:{setProperty(){},removeProperty(){}}},
    sessionStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},
    ready:true,dialog:{open:false},toast(){},acquire:null,hold:null,lower(){app.hold=null},
    cam:{stance:0,swayFactor:1},tele:600,reduced:{matches:true},Pursuit:{flying:false},
    BirdRace:{tacticalId:0},LiveRoom:{self:null}};
  const {Shelf,Endurance:E}=vm.runInNewContext(source,app);
  const equip=(id,optic)=>app.CameraKit={...Shelf.choose(id,optic),mode:'evf'};
  equip('nikon','640');
  const tick=(seconds,speed=0)=>{
    for(let i=0;i<Math.round(hz*seconds);i++){
      elapsed+=1000/hz;E.tick(1/hz,elapsed,speed);
    }
  };
  function live(match,seconds=600){
    app.LiveRoom={self:{},race:{match,seconds,phase:'running'}};
  }
  return {E,app,Shelf,tick,equip,live,get energy(){return parseInt($('strength').textContent)}};
}
{
  const {Shelf,E}=session();
  for(const b of Shelf.bodies)for(const l of Shelf.lenses(b))for(const m of ['evf','dot']){
    const profile=E.profile(b,l,m);
    assert.ok(Object.values(profile).every(Number.isFinite),b.id+' '+l.id);
    assert.ok(profile.kg>.5&&profile.hold>13);
    assert.ok(profile.fps>=5&&profile.fps<=8);
    assert.equal(profile.interval,1000/profile.fps);
    assert.ok(profile.af>.75&&profile.af<1.3);
    if(b.fixed&&m==='evf')assert.equal(profile.kg,(l.weight+110)/1000);
  }
}
{
  const {Shelf,E}=session();
  const drive=(id,lens='zoom')=>{
    const {body,optic}=Shelf.choose(id,lens);
    return E.drive(body,optic);
  };
  assert.equal(drive('nikon').fps,drive('z8').fps);
  assert.equal(drive('canon').fps,6);
  assert.ok(drive('z8').fps>drive('z70').fps);
  assert.equal(drive('p1000').fps,5);
  assert.ok(drive('a9iii').fps>drive('a7v').fps);
  assert.ok(drive('nikon','640').af>drive('nikon','663').af&&drive('nikon','663').af>drive('nikon').af);
  assert.equal(drive('nikon','640').interval,drive('nikon').interval);
  const b=Shelf.choose('r10','zoom').body;
  const [short,normal,long]=Shelf.macroLenses(b).map(l=>E.drive(b,l));
  assert.ok(short.af>normal.af&&normal.af>long.af&&short.fps===drive('r10').fps);
}
for(const hz of [15,60,120]){
  const s=session(hz);
  s.tick(2);
  assert.ok(!s.E.locked&&s.E.focus===1&&s.E.blur===0);
  s.app.BirdRace.tacticalId=1;s.app.hold=true;s.tick(18);
  const heavy=s.energy;
  assert.ok(heavy<35&&s.E.blur>0&&s.E.focus<1);
  s.tick(7);
  assert.ok(!s.app.hold&&!s.E.canAim());
  s.tick(6);
  assert.ok(s.E.canAim()&&s.energy>=22);
  s.app.BirdRace.tacticalId=2;s.app.hold=true;s.app.cam.stance=1;s.tick(18);
  assert.ok(s.energy>heavy,'crouched support');
  s.app.BirdRace.tacticalId=3;s.equip('nikon','663');s.app.cam.stance=0;s.tick(18);
  assert.ok(s.energy>heavy,'lighter outfit lasts longer');
  s.app.hold=null;s.tick(8);
  const rested=s.energy;s.tick(6,2.7);
  assert.ok(s.energy<rested,'walking consumes stamina');
  s.app.BirdRace.tacticalId=0;s.tick(1);assert.equal(s.E.blur,0);
}
const pack=new Map();
const original=session(20,pack);
original.live('first',60);original.tick(2);assert.ok(!original.E.locked);
original.live('first',180);original.tick(2);assert.ok(!original.E.locked);
original.live('first');original.tick(2);assert.ok(original.E.locked);
original.app.hold=true;original.tick(8);
const resumed=session(60,pack);
resumed.live('first');resumed.tick(.1);
assert.ok(resumed.energy<90,'same round keeps stamina');
resumed.live('second');resumed.tick(1);assert.equal(resumed.energy,100);
console.log('PASS rig weights, AF, rest, crouch, 15/60/120 Hz, short rounds, reconnect and reset');
