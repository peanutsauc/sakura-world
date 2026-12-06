import test from 'node:test';
import assert from 'node:assert/strict';
import {MovementPrediction,stepPlayer} from '../public/movement.js';
test('own movement responds before a 300ms network reply and replay preserves unacknowledged input',()=>{
  const p=new MovementPrediction(),a={id:'rin',x:0,z:5,y:0,vy:0,angle:0};const server={...a};
  for(let i=0;i<18;i++)p.advance(a,{x:1,z:0,run:false},1/60);
  assert.ok(a.x>.98);assert.equal(server.x,0);
  const commands=[...p.pending];for(const c of commands.slice(0,8))stepPlayer(server,c,c.dt);
  p.reconcile(a,server,8);assert.ok(Math.abs(a.x-.99)<1e-8);assert.equal(p.pending.length,10);
  for(const c of commands.slice(8))stepPlayer(server,c,c.dt);p.reconcile(a,server,18);assert.equal(p.pending.length,0);assert.equal(a.x,server.x);
});
test('shared prediction respects buildings and bounds its memory during disconnection',()=>{
 const p=new MovementPrediction(),a={x:0,z:-19,y:0,vy:0};for(let i=0;i<1000;i++)p.advance(a,{x:0,z:-1},1/60);assert.equal(p.pending.length,180);assert.ok(a.z> -20);
});
test('remote snapshots interpolate with a short buffer rather than extrapolating indefinitely',()=>{
 const p=new MovementPrediction();p.observe({id:'r',x:0,y:0,z:0,angle:0},0);p.observe({id:'r',x:1,y:0,z:0,angle:0},100);assert.equal(p.sample('r',150).x,.5);assert.equal(p.sample('r',5000).x,1);
});
