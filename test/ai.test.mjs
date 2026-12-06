import test from 'node:test';
import assert from 'node:assert/strict';
import {parseDecision,requestModel,systemPrompt} from '../ai.mjs';
import {PROFILES,blocked,createActors,moveActor} from '../public/world.js';
test('model actions and targets are validated',()=>{
  const a=parseDecision('```json\n{"say":"hi","action":"eval","target":"__proto__","follow":"ghost","duration":1e99}\n```');
  assert.deepEqual(a,{say:'hi',action:'idle',target:null,follow:null,duration:300});
  assert.throws(()=>parseDecision('not json'));assert.throws(()=>parseDecision('null'));
  assert.equal(parseDecision('{"say":"'+('a'.repeat(300))+'"}').say.length,200);
});
test('collision blocks buildings and island edges, allows the path',()=>{
  assert.ok(blocked(0,-24));assert.ok(blocked(40,0));assert.ok(!blocked(0,5));
  const a=createActors()[0];moveActor(a,0,-1);assert.equal(a.z,6);
});
for(const provider of ['openai','deepseek','anthropic','gemini'])test(`${provider} adapter validates request and response`,async()=>{
  const answer='{"say":"一起喝茶吧","action":"walk","target":"tea","duration":12}';let captured;
  const result=await requestModel(provider,{key:'fake-test-only',model:'test-model'},'system','user',async(url,options)=>{
    captured={url,options,body:JSON.parse(options.body)};
    return {ok:true,json:async()=>provider==='anthropic'?{content:[{type:'text',text:answer}]}:provider==='gemini'?{candidates:[{content:{parts:[{thought:true,text:'private reasoning'},{text:answer}]}}]}:{choices:[{message:{content:answer}}]}};
  });
  assert.equal(result.action,'walk');assert.equal(result.target,'tea');assert.equal(result.say,'一起喝茶吧');
  assert.match(captured.url,/^https:\/\/(api\.openai\.com|api\.deepseek\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com)\//);
  assert.ok(!captured.url.includes('fake-test-only'));assert.equal(captured.body.model||captured.body.generationConfig.responseMimeType,provider==='gemini'?'application/json':'test-model');
});
test('provider errors do not echo upstream secrets',async()=>{
  await assert.rejects(requestModel('deepseek',{key:'fake',model:'m'},'s','u',async()=>({ok:false,status:401,text:async()=>'secret-response'})),e=>e.status===401&&!e.message.includes('secret-response'));
});
test('character prompt includes identity and action protocol',()=>{
  const p=systemPrompt(PROFILES[0],'喜欢喝茶','spicy');assert.match(p,/22岁/);assert.match(p,/喜欢喝茶/);assert.match(p,/JSON/);assert.match(p,/轻微粗口/);
});
