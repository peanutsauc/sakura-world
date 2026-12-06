import test from 'node:test';
import assert from 'node:assert/strict';
import {createActors} from '../public/world.js';
import {PROVIDERS,worldState} from '../ai.mjs';
import {defaultNpcConfig,isPresent,updateNpcSettings,scheduleLocalWander} from '../npc-policy.mjs';
import {startNpcAction,stepNpcMotion} from '../navigation.mjs';

function makeRoom(){const actors=createActors();return {actors,clients:new Map(),history:[],busy:new Set(),npcConfig:Object.fromEntries(actors.map(a=>[a.id,defaultNpcConfig()]))};}
test('assigning a model cancels local wandering and never schedules it again',()=>{
  const room=makeRoom(),a=room.actors[0],now=100000;
  assert.ok(scheduleLocalWander(room,a,now,()=>0));assert.equal(a.actionSource,'wander');
  updateNpcSettings(room,a,{provider:'deepseek'},PROVIDERS,now+1);const origin={x:a.x,z:a.z};
  assert.equal(a.goal,null);assert.equal(a.action,'idle');
  for(let i=1;i<=400;i++){scheduleLocalWander(room,a,now+i*1000,()=>0);stepNpcMotion(a,room.actors,1,now+i*1000);}
  assert.equal(a.x,origin.x);assert.equal(a.z,origin.z);
  startNpcAction(a,{action:'walk',target:'shrine',duration:30},room.actors,now+500000);
  assert.ok(stepNpcMotion(a,room.actors,1,now+500100));
});
test('local wandering can be stopped immediately and re-enabled independently per NPC',()=>{
  const room=makeRoom(),a=room.actors[0],b=room.actors[1],now=100000;
  scheduleLocalWander(room,a,now,()=>0);stepNpcMotion(a,room.actors,.5,now+500);
  updateNpcSettings(room,a,{wander:false},PROVIDERS,now+501);const x=a.x,z=a.z;
  assert.equal(scheduleLocalWander(room,a,now+60000,()=>0),false);stepNpcMotion(a,room.actors,1,now+60000);assert.equal(a.x,x);assert.equal(a.z,z);
  assert.equal(scheduleLocalWander(room,b,now+60000,()=>0),true);
  updateNpcSettings(room,a,{wander:true},PROVIDERS,now+60000);assert.equal(scheduleLocalWander(room,a,now+80000,()=>0),true);
});
test('hidden actors stop, disappear from model context and cannot remain a follow target',()=>{
  const room=makeRoom(),a=room.actors[0],b=room.actors[1];
  startNpcAction(b,{action:'follow',follow:a.id,duration:30},room.actors,100000);
  updateNpcSettings(room,a,{visible:false},PROVIDERS,100001);
  assert.equal(isPresent(a),false);assert.equal(b.follow,null);assert.equal(a.moving,false);
  assert.ok(!worldState(room,b,'hi').characters.some(c=>c.id===a.id));
  assert.equal(scheduleLocalWander(room,a,200000),false);
  updateNpcSettings(room,a,{visible:true,wander:false},PROVIDERS,200000);assert.equal(isPresent(a),true);assert.equal(a.action,'idle');
});
test('player-controlled characters cannot be hidden, invalid policy values are ignored',()=>{
  const room=makeRoom(),a=room.actors[0];a.owner='player';
  const result=updateNpcSettings(room,a,{visible:false,wander:'false',provider:'made-up'},PROVIDERS);
  assert.equal(result.hideBlocked,true);assert.equal(isPresent(a),true);assert.equal(room.npcConfig[a.id].visible,true);assert.equal(room.npcConfig[a.id].wander,true);assert.equal(room.npcConfig[a.id].provider,'demo');
});
