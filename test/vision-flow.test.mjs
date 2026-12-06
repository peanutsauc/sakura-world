import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {Client} from './transport-client.mjs';

test('one frame goes through websocket, model decision makes Koharu approach Yuzu, vision can be disabled',async t=>{
  const child=spawn(process.execPath,['--import','./test/mock-provider.mjs','server.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:'0',HOST:'127.0.0.1',HOST_TOKEN:'vision-test-only',NO_RUNTIME:'1',DEEPSEEK_API_KEY:'fake-test-key'},stdio:['ignore','pipe','pipe']});
  t.after(()=>child.kill());let stderr='';child.stderr.on('data',d=>stderr+=d);
  const port=await new Promise((resolve,reject)=>{let out='';const timer=setTimeout(()=>reject(Error(stderr||'Startup timeout')),5000);child.stdout.on('data',d=>{out+=d;const m=out.match(/localhost:(\d+)/);if(m){clearTimeout(timer);resolve(Number(m[1]));}});child.on('exit',()=>{clearTimeout(timer);reject(Error(stderr||'Server exited'));});});
  const client=await Client.connect(port);t.after(()=>client.close());
  client.send({type:'join',name:'Justin',token:'vision-test-only'});const welcome=await client.wait('welcome');assert.equal(welcome.actor,'koharu');
  const second=await Client.connect(port);t.after(()=>second.close());second.send({type:'join',name:'Friend',room:welcome.room});assert.equal((await second.wait('welcome')).actor,'rin');
  client.send({type:'possess'});assert.equal((await client.wait('possessed')).actor,'yuzu');
  client.send({type:'settings',npcs:{koharu:{provider:'deepseek'}},vision:true});await client.wait('settings');
  // Exercise the 64-bit websocket length path, as actual JPEG chat frames can exceed 64 KiB.
  const bytes=Buffer.alloc(60*1024,40);bytes[0]=255;bytes[1]=216;bytes[bytes.length-2]=255;bytes[bytes.length-1]=217;
  const image='data:image/jpeg;base64,'+bytes.toString('base64');
  client.send({type:'chat',actor:'koharu',text:'我是柚子，可以过来我这吗？',observation:{image,capturedAt:Date.now()}});
  const speech=await client.wait(v=>v.type==='speech'&&v.kind==='npc');assert.equal(speech.source,'deepseek');assert.equal(speech.vision,true);assert.match(speech.text,/frames=1/);
  assert.ok(!JSON.stringify(speech).includes('base64'));
  const arrived=await client.wait(v=>v.type==='state'&&v.actors.find(a=>a.id==='koharu').action==='idle'&&Math.hypot(v.actors.find(a=>a.id==='koharu').x-v.actors.find(a=>a.id==='yuzu').x,v.actors.find(a=>a.id==='koharu').z-v.actors.find(a=>a.id==='yuzu').z)<1.72,6000);
  assert.equal(arrived.actors.find(a=>a.id==='yuzu').owner,welcome.id);
  client.send({type:'settings',vision:false});await client.wait('settings');
  await new Promise(resolve=>setTimeout(resolve,1900));
  client.send({type:'chat',actor:'koharu',text:'stop',observation:{image,capturedAt:Date.now()}});
  const stopped=await client.wait(v=>v.type==='speech'&&v.kind==='npc');assert.equal(stopped.vision,false);assert.equal(stopped.source,'deepseek');assert.match(stopped.text,/frames=0/);
});
