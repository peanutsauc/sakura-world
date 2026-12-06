import test from 'node:test';
import assert from 'node:assert/strict';
import {requestModel,supportsVision,localContext,localSystemPrompt} from '../ai.mjs';
import {createActors,PROFILES} from '../public/world.js';
import {localBaseUrl,probeLocalModel} from '../local-model.mjs';
test('local addresses stay on loopback, normalize paths, and reject credentials and redirects',async()=>{
  assert.equal(localBaseUrl('http://localhost:8081/v1/'),'http://127.0.0.1:8081/v1');
  assert.equal(localBaseUrl('http://[::1]:1234/v1'),'http://[::1]:1234/v1');
  for(const url of ['https://example.com/v1','http://192.168.1.5:8080/v1','file:///test','http://user:secret@localhost:8081/v1','http://localhost:8081/v1?key=secret'])assert.throws(()=>localBaseUrl(url));
  await assert.rejects(probeLocalModel({baseUrl:'http://localhost:8081/v1',model:'qwen'},async(url,opts)=>{assert.equal(opts.redirect,'error');return {ok:true,json:async()=>({data:[{id:'different'}]})};}),/没有找到/);
});
test('local dialogue isolates the NPC and speaker, preserving repeated text but excluding the current event',()=>{
  const actors=createActors(),actor=actors[0],speaker=actors[2];
  actors.forEach(a=>a.visible=['koharu','yuzu'].includes(a.id));
  const room={actors,clients:new Map([['p',{actorId:'yuzu',name:'Justin'}]]),history:[
    {id:'old',kind:'player',actor:'yuzu',recipient:'koharu',text:'过来'},
    {id:'reply',kind:'npc',actor:'koharu',recipient:'yuzu',text:'我到了'},
    {id:'other-npc',kind:'npc',actor:'rin',recipient:'yuzu',text:'别人的台词'},
    {id:'other-player',kind:'player',actor:'mizuki',recipient:'koharu',text:'别人的问题'},
    {id:'other-reply',kind:'npc',actor:'koharu',recipient:'mizuki',text:'给别人的回答'},
    {id:'current',kind:'player',actor:'yuzu',recipient:'koharu',text:'过来'}]};
  const {state,history}=localContext(room,actor,'过来','chat',{speakerId:'yuzu',messageId:'current'});
  assert.deepEqual(history,[{role:'user',content:'过来'},{role:'assistant',content:'我到了'}]);
  assert.equal(state.task,'过来');assert.equal(state.speaker.id,'yuzu');assert.equal(state.speaker.playerName,'Justin');
  assert.deepEqual(state.characters.map(c=>c.id),['yuzu']);
  assert.equal(state.obstacles,undefined);assert.equal(state.recent,undefined);
  assert.match(localSystemPrompt(PROFILES[0],'喜欢数学','cute'),/喜欢数学/);
  const automated=localContext(room,actor,'','murmur');assert.deepEqual(automated.history,[]);
});
test('local chat carries role-based history and attaches a fresh image only to the current turn',async()=>{
  const history=[{role:'user',content:'过来'},{role:'assistant',content:'我到了'}];
  const observation={image:'data:image/jpeg;base64,'+Buffer.from([255,216,0,255,217]).toString('base64'),capturedAt:Date.now()};
  await requestModel('local',{baseUrl:'http://localhost:8081/v1',model:'qwen',vision:true},'s','你能和我聊天吗',async(url,opt)=>{
    const body=JSON.parse(opt.body);
    assert.deepEqual(body.messages.slice(1,-1),history);
    assert.deepEqual(body.messages.at(-1).content[0],{type:'text',text:'你能和我聊天吗'});
    assert.equal(body.messages.at(-1).content[1].image_url.url,observation.image);
    return {ok:true,json:async()=>({choices:[{message:{content:'{"say":"当然可以","action":"idle"}'}}]})};
  },observation,history);
});
test('compact local actions resolve visible character targets and fill navigation fields outside the model',async()=>{
  for(const [action,expected] of [
    ['approach:yuzu',{action:'approach',follow:'yuzu',target:null,duration:60}],
    ['follow:yuzu',{action:'follow',follow:'yuzu',target:null,duration:180}],
    ['walk:tea',{action:'walk',follow:null,target:'tea',duration:60}]
  ]){
    const result=await requestModel('local',{baseUrl:'http://localhost:8081/v1',model:'qwen',npcId:'koharu',actorIds:['koharu','yuzu']},'s','u',async(url,opt)=>{
      const schema=JSON.parse(opt.body).response_format.json_schema.schema;
      assert.deepEqual(schema.required,['action','say']);
      assert.ok(schema.properties.action.enum.includes('approach:yuzu'));
      assert.ok(!schema.properties.action.enum.includes('approach:koharu'));
      assert.ok(!schema.properties.action.enum.includes('follow:rin'));
      return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({say:'好呀',action})}}]})};
    });
    assert.deepEqual(result,{say:'好呀',...expected});
  }
});
test('local inference needs no cloud key, sends bounded structured actions and optional images',async()=>{
  const bytes=Buffer.from([255,216,0,255,217]),observation={image:'data:image/jpeg;base64,'+bytes.toString('base64'),capturedAt:Date.now()};
  for(const vision of [true,false]){
    let captured;
    const d=await requestModel('local',{baseUrl:'http://localhost:8081/v1/',model:'qwen3-vl-4b',vision},'system','world',async(url,opts)=>{
      captured=JSON.parse(opts.body);assert.equal(url,'http://127.0.0.1:8081/v1/chat/completions');assert.equal(opts.headers.Authorization,undefined);assert.equal(opts.redirect,'error');
      return {ok:true,json:async()=>({choices:[{message:{content:'{"say":"来啦","action":"approach","follow":"yuzu","target":null,"duration":60}'}}]})};
    },observation);
    assert.equal(d.follow,'yuzu');assert.equal(captured.response_format.type,'json_schema');assert.equal(captured.max_tokens,384);
    assert.equal(Array.isArray(captured.messages[1].content),vision);
  }
  assert.equal(supportsVision('local','text-model',{vision:false}),false);
  assert.equal(supportsVision('local','any-vl',{vision:true}),true);
  await assert.rejects(requestModel('local',{model:'q',baseUrl:'http://public.example/v1'},'s','u',()=>{throw Error('must not fetch');}),/本地模型地址/);
});
