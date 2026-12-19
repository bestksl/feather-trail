'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const sync=require('../sync.cjs');
test('shared source and generated package match the build receipt',()=>sync.verify());
test('a stale source, changed package, partial or previous test receipt stops release',()=>{
  const baseline={version:'test',web:'a',adapter:'b',bundle:'c',tests:'d'};
  for(const k of Object.keys(baseline)){
    assert.throws(()=>sync.assertSame(baseline,{...baseline,[k]:'new'}),new RegExp(k));
    const incomplete={...baseline};delete incomplete[k];
    assert.throws(()=>sync.assertSame(incomplete,baseline),new RegExp(k));
  }
});
test('mobile controls and loaded scripts are inventoried separately',()=>{
  const old=sync.hooks('<button id="map"><script defer src="chart.js?v=1">');
  assert.deepEqual(old,{buttons:['map'],scripts:['chart.js']});
  const next=sync.hooks("<button id='map'><button class='button' id='follow'><script src='chart.js'>");
  assert.throws(()=>sync.assertSame(old,next),/buttons/);
});
