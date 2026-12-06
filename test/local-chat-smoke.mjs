// Opt-in conversation regression using a real local model and game server.
// No cloud keys, private room history, or production server restarts.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {Client} from './transport-client.mjs';
import {PROFILES} from '../public/world.js';
const child=spawn(process.execPath,['server.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:'0',HOST:'127.0.0.1',HOST_TOKEN:'local-chat-smoke',NO_RUNTIME:'1'},stdio:['ignore','pipe','pipe']});
let client;
try {
  const port=await new Promise((resolve,reject)=>{
    let out='',err='';const timer=setTimeout(()=>reject(Error(err||'Startup timeout')),5000);
    child.stderr.on('data',v=>err+=v);child.stdout.on('data',v=>{out+=v;const match=out.match(/localhost:(\d+)/);if(match){clearTimeout(timer);resolve(+match[1]);}});
    child.on('exit',()=>{clearTimeout(timer);reject(Error(err||'Server exited'));});
  });
  client=await Client.connect(port);client.send({type:'join',name:'Justin',token:'local-chat-smoke'});
  const welcome=await client.wait('welcome');assert.equal(welcome.actor,'koharu');
  client.send({type:'settings',vision:false,npcs:Object.fromEntries(PROFILES.map(p=>[p.id,{visible:['koharu','rin'].includes(p.id),wander:false,...(p.id==='rin'?{provider:'local'}:{})}]))});await client.wait('settings');
  const replies=[];
  for(const text of ['过来，走到我身边停下。','你能和我聊天吗？','你今天心情怎么样？']){
    await new Promise(resolve=>setTimeout(resolve,1900));client.queue=[];
    const started=Date.now();client.send({type:'chat',actor:'rin',text});
    const reply=await client.wait(v=>v.type==='speech'&&v.kind==='npc'&&v.actor==='rin',100000);
    assert.equal(reply.source,'local');assert.equal(reply.recipient,'koharu');assert.ok(reply.text.trim());
    console.log(JSON.stringify({text,speech:reply.text,seconds:(Date.now()-started)/1000}));
    if(replies.length){
      assert.notEqual(reply.text,replies.at(-1));assert.doesNotMatch(reply.text,/^过来[？?。.!！]*$/);
      const state=await client.wait('state');assert.equal(state.actors.find(a=>a.id==='rin').action,'idle');
    }else{
      await client.wait(v=>v.type==='state'&&v.actors.find(a=>a.id==='rin').action==='idle'&&Math.hypot(v.actors.find(a=>a.id==='rin').x-v.actors.find(a=>a.id==='koharu').x,v.actors.find(a=>a.id==='rin').z-v.actors.find(a=>a.id==='koharu').z)<1.72,15000);
    }
    replies.push(reply.text);
  }
  console.log('Local multi-turn chat smoke passed; semantic quality still needs human review.');
}finally{client?.close();child.kill();}
