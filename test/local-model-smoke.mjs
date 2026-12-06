// Explicit, opt-in: uses a real local model; never calls a cloud provider.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {Client} from './transport-client.mjs';
import {probeLocalModel,LOCAL_BASE_URL} from '../local-model.mjs';
import {PROFILES} from '../public/world.js';
const config={baseUrl:process.env.LOCAL_BASE_URL||LOCAL_BASE_URL,model:process.env.LOCAL_MODEL||'qwen3-vl-4b',key:process.env.LOCAL_API_KEY||'',vision:true};
await probeLocalModel(config);
const child=spawn(process.execPath,['server.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:'0',HOST:'127.0.0.1',HOST_TOKEN:'local-smoke-only',NO_RUNTIME:'1',LOCAL_BASE_URL:config.baseUrl,LOCAL_MODEL:config.model,LOCAL_VISION:'true'},stdio:['ignore','pipe','pipe']});
let client;
try{
  const port=await new Promise((resolve,reject)=>{let out='',err='';const timer=setTimeout(()=>reject(Error(err||'Startup timeout')),5000);child.stderr.on('data',v=>err+=v);child.stdout.on('data',v=>{out+=v;const m=out.match(/localhost:(\d+)/);if(m){clearTimeout(timer);resolve(+m[1]);}});child.on('exit',()=>{clearTimeout(timer);reject(Error(err||'Server exited'));});});
  client=await Client.connect(port);client.on('message',v=>{if(v.type==='notice'&&/未执行|请稍等/.test(v.text))console.error(v.text);});client.send({type:'join',name:'Local test',token:'local-smoke-only'});await client.wait('welcome');
  client.send({type:'settings',npcs:Object.fromEntries(PROFILES.filter(p=>!['koharu','yuzu'].includes(p.id)).map(p=>[p.id,{visible:false}]))});await client.wait('settings');
  client.send({type:'possess'});assert.equal((await client.wait('possessed')).actor,'yuzu');
  client.send({type:'settings',npcs:{koharu:{provider:'local'},yuzu:{wander:false}},vision:true});await client.wait('settings');
  const start=Date.now();client.send({type:'chat',actor:'koharu',text:'我是柚子，可以过来我这里吗？请走到我附近停下。'});
  const speech=await client.wait(v=>v.type==='speech'&&v.kind==='npc',100000);assert.equal(speech.source,'local');
  console.log(JSON.stringify({test:'text over game websocket',seconds:(Date.now()-start)/1000,speech:speech.text}));
  client.queue=client.queue.filter(v=>v.type!=='state');
  const decided=await client.wait('state');const npc=decided.actors.find(a=>a.id==='koharu');
  console.log(JSON.stringify({test:'local navigation decision',action:npc.action,follow:npc.follow,target:npc.target}));
  const arrived=await client.wait(v=>v.type==='state'&&v.actors.find(a=>a.id==='koharu').action==='idle'&&v.actors.find(a=>a.id==='koharu').actionSource==='model'&&Math.hypot(v.actors.find(a=>a.id==='koharu').x-v.actors.find(a=>a.id==='yuzu').x,v.actors.find(a=>a.id==='koharu').z-v.actors.find(a=>a.id==='yuzu').z)<1.72,15000);
  console.log(JSON.stringify({test:'NPC physically approached and stopped',distance:Math.hypot(arrived.actors.find(a=>a.id==='koharu').x-arrived.actors.find(a=>a.id==='yuzu').x,arrived.actors.find(a=>a.id==='koharu').z-arrived.actors.find(a=>a.id==='yuzu').z)}));
  client.send({type:'chat',actor:'koharu',text:'停下，原地等我。'});const stop=await client.wait(v=>v.type==='speech'&&v.kind==='npc',100000);assert.equal(stop.source,'local');
  await client.wait(v=>v.type==='state'&&v.actors.find(a=>a.id==='koharu').action==='idle');
  if(process.env.LOCAL_TEST_IMAGE){
    await new Promise(resolve=>setTimeout(resolve,1900));
    const image='data:image/jpeg;base64,'+(await readFile(process.env.LOCAL_TEST_IMAGE)).toString('base64'),started=Date.now();
    client.send({type:'chat',actor:'koharu',text:'这是一次视觉测试图，不是真实世界截图。图片左边是什么颜色、什么形状？右边是什么颜色、什么形状？看图回答，不要根据角色衣服猜；保持原地不动。',observation:{image,capturedAt:Date.now()}});
    const visual=await client.wait(v=>v.type==='speech'&&v.kind==='npc',100000);assert.equal(visual.source,'local');assert.equal(visual.vision,true);assert.match(visual.text,/红/);assert.match(visual.text,/蓝/);assert.match(visual.text,/圆/);
    console.log(JSON.stringify({test:'real JPEG vision over game websocket',seconds:(Date.now()-started)/1000,speech:visual.text,vision:visual.vision}));
    client.queue=[];client.send({type:'settings',providers:{local:{vision:false}}});await client.wait('settings');
    await new Promise(resolve=>setTimeout(resolve,1900));
    client.send({type:'chat',actor:'koharu',text:'这次有收到图片吗？没有就说没有，原地不动。',observation:{image,capturedAt:Date.now()}});
    const blind=await client.wait(v=>v.type==='speech'&&v.kind==='npc',100000);assert.equal(blind.vision,false);console.log(JSON.stringify({test:'vision opt-out',speech:blind.text,vision:blind.vision}));
  }
  console.log('Local model smoke tests passed.');
}finally{client?.close();child.kill();}
