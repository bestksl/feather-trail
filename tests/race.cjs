// node tests/race.cjs — exercise the real game module with a small DOM and a local game clock.
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const element=(dataset={})=>({
  dataset,hidden:false,setAttribute(k,v){this[k]=v},click(){this.onclick()}
});
const nodes={raceBadge:element()},$=id=>nodes[id];
const dialog={
  open:false,close(){this.open=false},
  querySelectorAll(selector){assert.equal(selector,'[data-seconds]');return this.options}
};
function panel(title,meta,html){
  dialog.open=true;dialog.html=html;dialog.meta=meta;
  for(const [,id] of html.matchAll(/id="(\w+)"/g))nodes[id]=element();
  dialog.options=[...html.matchAll(/data-seconds="(\d+)"/g)].map(([,seconds])=>element({seconds}));
}
const person=(id,team,name)=>({id,team,name,x:0,z:6,yaw:0,pitch:0,lift:1,activity:'跟拍',focus:18});
const a=person(0,0,'松风'),b=person(1,0,'小满'),red=person(3,1,'赤羽');
const people=[a,b,red],blocked=new Set(),rays=[];
const flock=[18,19,21].map(id=>({id,x:0,y:1.6,z:0}));
const game={
  window:{},document:{getElementById:$},$,dialog,panel,hideTips(){},toast(){},
  ready:true,hold:false,clock:0,cam:{place:4,season:1},Atlas:{caption:['春','夏','秋','冬']},
  birds:Array.from({length:360},(_,id)=>({name:'鸟'+id})),file:id=>id+'.webp',
  PeerDemo:{poses:()=>people,addOpponents:()=>people.push(red)},Trail:{floor:()=>0},habitats:[[],[],[],[],['大蜀山'],['夜观']],
  World:{
    angle:x=>Math.atan2(Math.sin(x),Math.cos(x)),
    peerSight(p,bird){rays.push([p.id,bird.id]);return !blocked.has(p.id)}
  }
};
const filename=__dirname+'/../web/birdrace.js';
vm.runInNewContext(fs.readFileSync(filename,'utf8'),game,{filename});
const race=game.window.BirdRace;
const stats=()=>structuredClone(race.stats());
const counts=(blue=[],opponents=[])=>assert.deepEqual(stats().teams,[blue,opponents]);
function visit(place,season){
  game.clock=0;Object.assign(game.cam,{place,season});race.visit(place,season);
}
function start(seconds){
  if(stats().phase==='idle'){
    assert.ok($('raceBadge').hidden);
    race.prepare(true,seconds);race.arrive();
  }else{
    if(!dialog.open)$('raceBadge').click();
    if(stats().phase==='finished')$('raceOther').click();
    const option=dialog.options.find(o=>+o.dataset.seconds===seconds);
    assert.ok(option);
    option.click();
    $('raceStart').click();
  }
  assert.equal(dialog.open,false);
  assert.ok(race.running);
  assert.equal(stats().remaining,seconds);
  assert.equal(stats().winner,null);
  counts();
  return game.clock;
}
function see(t,...observers){
  game.clock=t;race.tick(t);
  race.observe(observers,flock,t);
}
function finished(winner){
  assert.equal(race.running,false);
  assert.equal(stats().phase,'finished');
  assert.equal(stats().remaining,0);
  assert.equal(stats().winner,winner);
  assert.equal(dialog.open,false,'The result dialog should only open on demand');
  $('raceBadge').click();
  assert.ok(dialog.html.includes(winner===null?'平局':winner?'红队胜出':'蓝队胜出'));
}

visit(4,1);
assert.equal(stats().phase,'idle');
race.shot(18,0);counts();
const t=start(60);
race.shot(18,t+.2);race.shot(18,t+.4);
for(const bad of [-1,360,null,1.5,'18'])race.shot(bad,t+.5);
counts([18]);
assert.ok(race.seen(0,18)&&!race.seen(1,18));
// The human and two allies photograph the same species. Red earns it independently.
see(t+12,a,b,red);see(t+13.5,a,b,red);
counts([18],[18]);
assert.equal(stats().entries[0][0].name,'我');
assert.equal(stats().entries[1][0].name,red.name);
a.focus=b.focus=19;
see(t+14,a,b);see(t+15.5,a,b);
counts([18,19],[18]);
assert.equal(stats().entries[0][1].name,a.name);
red.focus=19;
see(t+40,red);see(t+42,red);
counts([18,19],[18,19]);
race.tick(t+59.999);
assert.equal(stats().remaining,1);
race.shot(21,t+60); // The shutter at the exact cutoff is already late.
finished(null);
game.clock=t+61;race.shot(21,game.clock);
counts([18,19],[18,19]);

// Cancelling the next round must leave the previous result intact.
$('raceOther').click();
dialog.options.find(o=>+o.dataset.seconds===600).click();
dialog.close();
$('raceBadge').click();
assert.equal(dialog.meta,'大蜀山 · 1 分钟');
assert.equal(stats().seconds,60);
assert.equal(stats().winner,null);
counts([18,19],[18,19]);

// Restart through the result panel. An obstacle or a lowered lens blocks a new species.
const next=start(180);
assert.equal(stats().number,2);
rays.length=0;
a.focus=red.focus=21;
a.lift=0;blocked.add(red.id);
see(next+15,a,red);see(next+17,a,red);
assert.deepEqual(rays,[[red.id,21]]);
counts();
blocked.clear();
red.activity='换位';a.lift=1;a.yaw=.8;
see(next+18,a,red);see(next+20,a,red);
counts();
a.yaw=0;
see(next+20.25,a);
counts();
see(next+22,a);
counts([21]);
see(next+179.5,red);
red.activity='跟拍';
race.observe([red],flock,next+181); // Observe before the next tick must not extend play.
race.tick(next+181);
counts([21]);
finished(0);
$('raceContinue').click();

// The opponent scores alone. A final tick with no human shutter must still end the race.
game.clock=300;
const last=start(600);
// A distant bird appears first in the renderer's depth order. Re-aiming
// at a different individual restarts the hold, but still scores one species.
flock.unshift({id:21,key:'ring',x:0,y:1.6,z:-190});
flock.push({id:21,key:'gate-a',x:0,y:1.6,z:0},{id:21,key:'gate-b',x:0,y:1.6,z:-1});
red.focusKey='gate-a';
see(last+20,red);
red.focusKey='gate-b';
see(last+21,red);see(last+21.5,red);
counts();
see(last+23,red);
counts([],[21]);
delete red.focusKey;
flock.shift();flock.splice(-2);
game.clock=last+600;race.tick(game.clock);
finished(1);
$('raceContinue').click();

// Confirming abandonment or changing the session clears both species sets.
people.splice(2); // Starting without a rival uses the game's automatic opponent hook.
start(60);
assert.ok(people.includes(red));
race.shot(18,game.clock);
$('raceBadge').click();$('raceOther').click();
assert.ok(race.running);counts([18]);
$('raceOther').click();
assert.equal(stats().phase,'idle');counts();
start(60);race.shot(18,game.clock);
visit(4,2);
assert.equal(stats().phase,'idle');counts();
start(60);race.shot(19,game.clock);
visit(0,2);
assert.equal(stats().phase,'idle');assert.ok($('raceBadge').hidden);counts();
$('raceBadge').click();assert.equal(dialog.open,false);
console.log('PASS AI species race: 60/180/600s, duplicate suppression, team independence, sight and lift, tie, both winners, cutoff, restart and resets');
