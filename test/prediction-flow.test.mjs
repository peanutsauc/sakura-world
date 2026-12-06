import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {Client} from './transport-client.mjs';
import {MovementPrediction} from '../public/movement.js';
test('delayed input packets are acknowledged, stay speed-limited and reconcile with the server',async t=>{
 const server=spawn(process.execPath,['server.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:'0',HOST:'127.0.0.1',NO_RUNTIME:'1'},stdio:['ignore','pipe','pipe']});t.after(()=>server.kill());
 const port=await new Promise((resolve,reject)=>{let out='';server.stdout.on('data',v=>{out+=v;const m=out.match(/localhost:(\d+)/);if(m)resolve(+m[1]);});server.on('exit',()=>reject(Error('Startup failed')));});
 const c=await Client.connect(port);t.after(()=>c.close());c.send({type:'join',name:'Latency test'});const welcome=await c.wait('welcome'),state=await c.wait('state');assert.equal(state.actors.filter(a=>a.visible).length,5);
 const original=state.actors.find(a=>a.id===welcome.actor),predicted={...original},p=new MovementPrediction();
 for(let i=0;i<18;i++)p.advance(predicted,{x:1,z:0},1/60);assert.ok(predicted.x-original.x>.98);
 await new Promise(resolve=>setTimeout(resolve,300));let commands;while((commands=p.packet()).length)c.send({type:'inputs',inputs:commands});
 const acked=await c.wait(v=>v.type==='state'&&v.players.find(v=>v.id===welcome.id).ack===18,3000),authoritative=acked.actors.find(a=>a.id===welcome.actor);p.reconcile(predicted,authoritative,18);
 assert.ok(Math.abs(authoritative.x-original.x-.99)<1e-7);assert.equal(p.pending.length,0);
 // Duplicate commands must not move the actor a second time.
 c.send({type:'inputs',inputs:[{seq:18,dt:.05,x:1,z:0}]});c.queue=[];const unchanged=await c.wait('state');assert.equal(unchanged.actors.find(a=>a.id===welcome.actor).x,authoritative.x);
});
