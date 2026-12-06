import test from 'node:test';
import assert from 'node:assert/strict';
import {validateFrame,MAX_FRAME_BYTES,worldState,requestModel,parseDecision} from '../ai.mjs';
import {findPath,clearSegment,startNpcAction,stepNpcMotion} from '../navigation.mjs';
import {createActors,blocked} from '../public/world.js';

const jpeg='data:image/jpeg;base64,'+Buffer.from([255,216,255,217]).toString('base64');
test('frame input rejects oversized, stale, wrong-type and malformed observations',()=>{
  const now=Date.now(),frame={image:jpeg,capturedAt:now};
  assert.equal(validateFrame(frame,now),jpeg);
  assert.equal(validateFrame({...frame,capturedAt:now-16000},now),null);
  assert.equal(validateFrame({...frame,image:'data:image/png;base64,abcd'},now),null);
  assert.equal(validateFrame({...frame,image:'data:image/jpeg;base64,!!!!'},now),null);
  assert.equal(validateFrame({...frame,image:'data:image/jpeg;base64,'+Buffer.alloc(MAX_FRAME_BYTES+1).toString('base64')},now),null);
});
test('DeepSeek receives one image beside authenticated character identities',async()=>{
  const actors=createActors(),yuzu=actors.find(a=>a.id==='yuzu'),koharu=actors[0];yuzu.owner='player1';
  const room={actors,clients:new Map([['player1',{actorId:'yuzu',name:'Justin'}]]),history:[{speaker:'Justin',actor:'yuzu',text:'我是柚子，你可以过来我这吗',recipient:'koharu'}]};
  const state=worldState(room,koharu,'我是柚子，你可以过来我这吗','chat',{speakerId:'yuzu',image:jpeg,capturedAt:Date.now()});
  assert.equal(state.speaker.id,'yuzu');assert.equal(state.speaker.name,'柚子');assert.equal(state.speaker.playerName,'Justin');assert.equal(state.self.id,'koharu');assert.equal(state.recent[0].characterName,'柚子');
  let body;
  const d=await requestModel('deepseek',{key:'test-only',model:'deepseek-flash'},'system',JSON.stringify(state),async(url,options)=>{body=JSON.parse(options.body);return {ok:true,json:async()=>({choices:[{message:{content:'{"say":"柚子，等我过来！","action":"approach","follow":"yuzu","duration":30}'}}]})};},{image:jpeg,capturedAt:Date.now()});
  assert.equal(body.messages[1].content.length,2);assert.equal(body.messages[1].content[1].image_url.url,jpeg);assert.equal(d.action,'approach');assert.equal(d.follow,'yuzu');
});
test('navigation routes around the tea house without cutting through colliders',()=>{
  const a={x:12,z:-8},b={x:26,z:-8};assert.equal(clearSegment(a,b),false);
  const path=findPath(a,b);assert.ok(path.length>1);let previous=a;
  for(const point of path){assert.equal(blocked(point.x,point.z),false);assert.ok(clearSegment(previous,point));previous=point;}
  assert.deepEqual(path.at(-1),b);
});
test('text-only DeepSeek models keep working without an image attachment',async()=>{
  let body;
  await requestModel('deepseek',{key:'test-only',model:'deepseek-v4-pro'},'s','u',async(url,options)=>{body=JSON.parse(options.body);return {ok:true,json:async()=>({choices:[{message:{content:'{"action":"idle"}'}}]})};},{image:jpeg,capturedAt:Date.now()});
  assert.equal(body.messages[1].content,'u');
});
test('come here approaches the moving speaker, stops nearby, and leaves the player untouched',()=>{
  const actors=createActors(),a=actors[0],yuzu=actors.find(a=>a.id==='yuzu');a.x=0;a.z=10;yuzu.x=0;yuzu.z=0;yuzu.owner='player1';
  let now=100000;startNpcAction(a,parseDecision('{"action":"approach","follow":"yuzu","duration":2}'),actors,now);
  assert.ok(a.actionUntil-now>2000);
  for(let i=0;i<150;i++){now+=100;stepNpcMotion(a,actors,.1,now);if(i===15)yuzu.x=4;}
  assert.ok(Math.hypot(a.x-yuzu.x,a.z-yuzu.z)<=1.71);assert.equal(a.action,'idle');assert.equal(a.follow,null);assert.equal(yuzu.x,4);assert.equal(yuzu.z,0);
  const stopped={x:a.x,z:a.z};yuzu.x=8;for(let i=0;i<20;i++)stepNpcMotion(a,actors,.1,now+=100);assert.equal(a.x,stopped.x);assert.equal(a.z,stopped.z);
});
test('follow resumes locally after the player moves, idle cancels it, possessed NPCs cannot move',()=>{
  const actors=createActors(),a=actors[0],yuzu=actors.find(a=>a.id==='yuzu');a.x=0;a.z=4;yuzu.x=0;yuzu.z=0;let now=100000;
  startNpcAction(a,parseDecision('{"action":"follow","follow":"yuzu"}'),actors,now);
  for(let i=0;i<60;i++)stepNpcMotion(a,actors,.1,now+=100);assert.equal(a.action,'follow');
  yuzu.x=6;for(let i=0;i<60;i++)stepNpcMotion(a,actors,.1,now+=100);assert.ok(Math.hypot(a.x-yuzu.x,a.z-yuzu.z)<1.71);
  startNpcAction(a,parseDecision('{"action":"idle"}'),actors,now);assert.equal(a.follow,null);
  a.owner='player1';const before=a.x;startNpcAction(a,parseDecision('{"action":"follow","follow":"yuzu"}'),actors,now);assert.equal(stepNpcMotion(a,actors,1,now+100),false);assert.equal(a.x,before);
});
