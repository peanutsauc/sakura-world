import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {Client} from './transport-client.mjs';

test('visibility synchronizes, failed or stale models never get local movement, successful decisions still move',async t=>{
  const server=spawn(process.execPath,['--import','./test/mock-policy-provider.mjs','server.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:'0',HOST:'127.0.0.1',HOST_TOKEN:'policy-test-only',NO_RUNTIME:'1',DEEPSEEK_API_KEY:'fake-test-key'},stdio:['ignore','pipe','pipe']});
  t.after(()=>server.kill());let stderr='';server.stderr.on('data',d=>stderr+=d);
  const port=await new Promise((resolve,reject)=>{let out='';const timer=setTimeout(()=>reject(Error(stderr||'Startup timeout')),5000);server.stdout.on('data',d=>{out+=d;const m=out.match(/localhost:(\d+)/);if(m){clearTimeout(timer);resolve(Number(m[1]));}});server.on('exit',()=>{clearTimeout(timer);reject(Error(stderr||'Server exited'));});});
  const first=await Client.connect(port);t.after(()=>first.close());first.send({type:'join',name:'Host',token:'policy-test-only'});const welcome=await first.wait('welcome');
  const second=await Client.connect(port);t.after(()=>second.close());second.send({type:'join',name:'Guest',room:welcome.room});const guest=await second.wait('welcome');
  first.send({type:'settings',npcs:{yuzu:{provider:'deepseek',wander:true},mizuki:{visible:false},[guest.actor]:{wander:false},[welcome.actor]:{visible:false}}});
  const settings=await first.wait('settings');assert.equal(settings.settings.npcs.mizuki.visible,false);assert.equal(settings.settings.npcs[welcome.actor].visible,true);assert.equal(settings.settings.npcs[guest.actor].wander,false);
  assert.equal((await second.wait('settings')).settings.npcs.mizuki.visible,false);
  let state=await first.wait(v=>v.type==='state'&&v.actors.find(a=>a.id==='mizuki').visible===false);const start=state.actors.find(a=>a.id==='yuzu');
  second.send({type:'chat',actor:'mizuki',text:'hidden'});assert.match((await second.wait(v=>v.type==='notice'&&v.text.includes('这个角色'))).text,/这个角色/);
  first.send({type:'chat',actor:'yuzu',text:'reject'});await first.wait(v=>v.type==='thinking'&&v.actor==='yuzu'&&!v.busy);
  state=await first.wait(v=>v.type==='state'&&v.actors.find(a=>a.id==='yuzu').action==='idle');let yuzu=state.actors.find(a=>a.id==='yuzu');assert.equal(yuzu.x,start.x);assert.equal(yuzu.z,start.z);assert.ok(!first.queue.some(v=>v.type==='speech'&&v.source==='fallback'));
  await new Promise(resolve=>setTimeout(resolve,1900));
  first.send({type:'chat',actor:'yuzu',text:'slow'});await first.wait(v=>v.type==='thinking'&&v.actor==='yuzu'&&v.busy);
  first.send({type:'settings',npcs:{yuzu:{visible:false}}});await first.wait('settings');first.send({type:'settings',npcs:{yuzu:{visible:true}}});await first.wait('settings');
  await first.wait(v=>v.type==='thinking'&&v.actor==='yuzu'&&!v.busy);state=await first.wait(v=>v.type==='state'&&v.actors.find(a=>a.id==='yuzu').visible);yuzu=state.actors.find(a=>a.id==='yuzu');assert.equal(yuzu.action,'idle');assert.equal(yuzu.x,start.x);assert.equal(yuzu.z,start.z);
  assert.ok(!first.queue.some(v=>v.type==='speech'&&v.source==='deepseek'));
  await new Promise(resolve=>setTimeout(resolve,1900));first.send({type:'chat',actor:'yuzu',text:'come here'});
  const reply=await first.wait(v=>v.type==='speech'&&v.actor==='yuzu'&&v.source==='deepseek');assert.equal(reply.text,'我过来啦');
  state=await first.wait(v=>v.type==='state'&&v.actors.find(a=>a.id==='yuzu').actionSource==='model'&&Math.hypot(v.actors.find(a=>a.id==='yuzu').x-start.x,v.actors.find(a=>a.id==='yuzu').z-start.z)>.05);assert.equal(state.actors.find(a=>a.id==='yuzu').visible,true);
  // A guest cannot change appearance or roaming settings.
  second.send({type:'settings',npcs:{mizuki:{visible:true}}});assert.match((await second.wait(v=>v.type==='notice'&&v.text.includes('本机房主'))).text,/本机房主/);
  first.queue=[];second.close();await first.wait(v=>v.type==='state'&&v.players.length===1);
  first.send({type:'settings',npcs:Object.fromEntries(state.actors.filter(a=>a.id!==welcome.actor).map(a=>[a.id,{visible:false}]))});await first.wait('settings');
  const newcomer=await Client.connect(port);t.after(()=>newcomer.close());newcomer.send({type:'join',name:'New',room:welcome.room});assert.match((await newcomer.wait('notice')).text,/没有可接管/);
  first.send({type:'settings',npcs:{mizuki:{visible:true}}});await first.wait('settings');newcomer.send({type:'join',name:'New',room:welcome.room});assert.equal((await newcomer.wait('welcome')).actor,'mizuki');
});
