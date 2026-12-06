import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {Client} from './transport-client.mjs';
test('host configures a keyless local model; single-frame decisions move NPCs and connection tests are host-only',async t=>{
  const requests=[];
  const model=http.createServer(async(req,res)=>{
    res.setHeader('Content-Type','application/json');
    if(req.url==='/v1/models'){res.end(JSON.stringify({data:[{id:'qwen3-vl-4b'}]}));return;}
    let body='';for await(const chunk of req)body+=chunk;
    const data=JSON.parse(body);requests.push(data);
    res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(requests.length===1?{say:'我过来啦',action:'approach:yuzu'}:{say:'当然可以聊',action:'idle'})}}]}));
  });
  await new Promise(resolve=>model.listen(0,'127.0.0.1',resolve));t.after(()=>model.close());
  const server=spawn(process.execPath,['server.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:'0',HOST:'127.0.0.1',HOST_TOKEN:'local-test',NO_RUNTIME:'1',LOCAL_BASE_URL:`http://127.0.0.1:${model.address().port}/v1`,LOCAL_API_KEY:''},stdio:['ignore','pipe','pipe']});t.after(()=>server.kill());
  const port=await new Promise((resolve,reject)=>{let out='',err='';const timer=setTimeout(()=>reject(Error(err||'Startup timeout')),5000);server.stderr.on('data',v=>err+=v);server.stdout.on('data',v=>{out+=v;const m=out.match(/localhost:(\d+)/);if(m){clearTimeout(timer);resolve(+m[1]);}});server.on('exit',()=>{clearTimeout(timer);reject(Error(err||'Server exited'));});});
  const host=await Client.connect(port);t.after(()=>host.close());host.send({type:'join',name:'Host',token:'local-test'});const welcome=await host.wait('welcome');
  const guest=await Client.connect(port);t.after(()=>guest.close());guest.send({type:'join',name:'Guest',room:welcome.room});await guest.wait('welcome');
  guest.send({type:'testLocal'});assert.match((await guest.wait(v=>v.type==='notice'&&v.text.includes('只有房主'))).text,/只有房主/);
  host.send({type:'testLocal'});assert.equal((await host.wait('localTest')).ok,true);
  host.send({type:'settings',providers:{local:{baseUrl:'http://example.com/v1'}},npcs:{koharu:{provider:'local'}}});assert.match((await host.wait(v=>v.type==='notice'&&v.text.includes('本地模型地址'))).text,/本机/);
  host.send({type:'possess'});assert.equal((await host.wait('possessed')).actor,'yuzu');
  host.send({type:'settings',npcs:{koharu:{provider:'local'}},vision:true});const settings=await host.wait('settings');assert.equal(settings.settings.providers.local.configured,true);assert.equal(settings.settings.providers.local.visionCapable,true);
  const image='data:image/jpeg;base64,'+Buffer.from([255,216,0,255,217]).toString('base64');host.send({type:'chat',actor:'koharu',text:'过来',observation:{image,capturedAt:Date.now()}});
  const speech=await host.wait(v=>v.type==='speech'&&v.kind==='npc');assert.equal(speech.source,'local');assert.equal(speech.vision,true);assert.equal(requests.length,1);
  const content=requests[0].messages[1].content;assert.equal(content.filter(v=>v.type==='image_url').length,1);assert.equal(content[0].text,'过来');assert.equal(JSON.parse(requests[0].messages[0].content.split('\n当前场景：')[1]).speaker.id,'yuzu');
  await host.wait(v=>v.type==='state'&&v.actors.find(a=>a.id==='koharu').action==='idle'&&Math.hypot(v.actors.find(a=>a.id==='koharu').x-v.actors.find(a=>a.id==='yuzu').x,v.actors.find(a=>a.id==='koharu').z-v.actors.find(a=>a.id==='yuzu').z)<1.72,6000);
  assert.equal(speech.recipient,'yuzu');
  await new Promise(resolve=>setTimeout(resolve,1900));
  host.send({type:'chat',actor:'koharu',text:'你能和我聊天吗'});
  const reply=await host.wait(v=>v.type==='speech'&&v.kind==='npc');assert.equal(reply.text,'当然可以聊');
  assert.equal(requests.length,2);
  const turns=requests[1].messages;
  assert.deepEqual(turns.slice(1,-1),[{role:'user',content:'过来'},{role:'assistant',content:'我过来啦'}]);
  assert.equal(turns.at(-1).content,'你能和我聊天吗');
});
