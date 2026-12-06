import http from 'node:http';
import {stepPlayer} from './public/movement.js';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {randomBytes,randomUUID,timingSafeEqual} from 'node:crypto';
import os from 'node:os';
import {WebSocketServer,WebSocket} from './websocket.mjs';
import {PROFILES,LANDMARKS,clamp,createActors,moveActor} from './public/world.js';
import {PROVIDERS,requestModel,systemPrompt,localSystemPrompt,localContext,validateFrame,worldState,supportsVision} from './ai.mjs';
import {startNpcAction,stepNpcMotion} from './navigation.mjs';
import {defaultNpcConfig,isPresent,resetNpcMotion,updateNpcSettings,scheduleLocalWander} from './npc-policy.mjs';
import {LOCAL_BASE_URL,localBaseUrl,probeLocalModel} from './local-model.mjs';

const root=path.dirname(fileURLToPath(import.meta.url));
const {version:appVersion}=JSON.parse(await readFile(path.join(root,'package.json'),'utf8'));
// A small .env loader; no credentials are written by the app.
try {for(const line of (await readFile(path.join(root,'.env'),'utf8')).split(/\r?\n/)) {const m=line.match(/^([A-Z_]+)\s*=\s*(.*)$/);if(m && !process.env[m[1]]) process.env[m[1]]=m[2].replace(/^['"]|['"]$/g,'');}} catch {}
const hostToken=process.env.HOST_TOKEN||randomBytes(24).toString('hex');
const configs=Object.fromEntries(Object.entries(PROVIDERS).map(([k,v])=>[k,{key:process.env[v.env]||'',model:process.env[k.toUpperCase()+'_MODEL']||v.model}]));
configs.local.baseUrl=localBaseUrl(process.env.LOCAL_BASE_URL||LOCAL_BASE_URL);
configs.local.vision=process.env.LOCAL_VISION!=='false';
let localBusy=false;
const rooms=new Map();
const eq=(a,b)=>typeof a==='string' && Buffer.byteLength(a)===Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a),Buffer.from(b));
const send=(ws,v)=>{if(ws.readyState===WebSocket.OPEN && ws.bufferedAmount<500000) ws.send(JSON.stringify(v));};
const broadcast=(r,v)=>r.clients.forEach(c=>send(c.ws,v));
const publicSettings=r=>({version:appVersion,movementProtocol:1,interval:r.interval,autonomy:r.autonomy,vision:r.vision,tone:r.tone,npcs:r.npcConfig,providers:Object.fromEntries(Object.entries(configs).map(([k,v])=>[k,{model:v.model,configured:k==='local'?!!v.baseUrl:!!v.key,visionCapable:supportsVision(k,v.model,v),...(k==='local'?{baseUrl:v.baseUrl,vision:v.vision}:{})}]))});
function makeRoom(code) {
  const r={code,clients:new Map(),actors:createActors(),history:[],memories:{},busy:new Set(),requests:[],interval:180,autonomy:false,vision:true,tone:'cute',npcConfig:Object.fromEntries(PROFILES.map(p=>[p.id,defaultNpcConfig()])),nextThink:{},nextMurmur:{},cooldown:{},lastActive:Date.now()};
  for(const p of PROFILES) {r.nextThink[p.id]=Date.now()+15000+Math.random()*20000;r.nextMurmur[p.id]=Date.now()+45000+Math.random()*90000;}
  for(const a of r.actors){a.visible=PROFILES.findIndex(p=>p.id===a.id)<5;r.npcConfig[a.id].visible=a.visible;}
  for(const a of r.actors) a.wanderAt=Date.now()+12000+Math.random()*16000;
  return r;
}
function say(r,a,text,kind='npc',source='demo',speaker,vision=false,recipient=null) {
  const event={type:'speech',id:randomUUID(),actor:a.id,text:String(text).slice(0,300),kind,source,speaker:speaker||PROFILES.find(p=>p.id===a.id).name,time:Date.now(),vision,recipient};
  r.history.push(event); r.history=r.history.slice(-60); broadcast(r,event);
  return event;
}
const DEMO_LINES={
  koharu:['又有花瓣落在头上了……这是神明的恶作剧吧？','今天的风，好像也想偷懒呢。','要不要一起去鸟居那里走走？'],
  rin:['别误会，我只是在顺路陪你。','这风景……还不赖。','练剑之前，先喝一杯茶。就一杯。'],
  yuzu:['新泡的茶要凉啦！有没有人来陪我？','今天也想把烦恼做成团子，一口吃掉。','可恶，团子怎么又被我吃光了。'],
  mizuki:['如果月亮也会迷路，池水会告诉她方向吗？','这里的风，似乎记得我们说过的话。','我的星盘说，今天适合摸鱼。']};
function demoDecision(r,a,text,kind) {
  let action='wave',target=null,follow=null;
  if(/跳|jump/i.test(text)) action='jump';
  else if(/跟|follow/i.test(text)) {action='follow';follow=[...r.clients.values()].find(c=>c.actorId!==a.id)?.actorId||null;}
  else if(/停|待着|stop/i.test(text)) action='idle';
  else {const place=Object.entries(LANDMARKS).find(([k,v])=>text.includes(v.label)||text.includes(k)||({tea:/茶/,pond:/池/,shrine:/神社/,gate:/鸟居/,garden:/花园|樱庭/,bridge:/桥/}[k]?.test(text)));if(place){action='walk';target=place[0];}}
  const replies=DEMO_LINES[a.id]||DEMO_LINES[PROFILES.find(p=>p.id===a.id)?.style]||DEMO_LINES.koharu;
  const line=kind==='think'?'':kind==='murmur'?replies[Math.floor(Math.random()*replies.length)] :action==='jump'?'好呀，看我跳起来！':action==='follow'?'知道啦，我跟着你。':action==='walk'?`一起去${LANDMARKS[target].label}吧。`:action==='idle'?'好，我在这里等你。':/你好|hello|hi/i.test(text)?'晚上好呀，欢迎来樱隐乡。':`我在听呢。${replies[Math.floor(Math.random()*replies.length)]}`;
  return {say:line,action,target,follow,duration:15};
}
function applyDecision(r,a,d,canSpeak=true,source='demo',vision=false,recipient=null) {
  // A player may have possessed this character while the API was pending.
  if(a.owner||!isPresent(a)) return;
  if(r.npcConfig[a.id].provider!=='demo'&&source!==r.npcConfig[a.id].provider)return;
  startNpcAction(a,d,r.actors.filter(isPresent));a.actionSource=source==='demo'?'demo':'model';
  if(canSpeak && d.say) say(r,a,d.say,'npc',source,undefined,vision,recipient);
}
async function think(r,a,text,kind='chat',context={}) {
  if(a.owner || !isPresent(a) || r.busy.has(a.id)) return;
  r.busy.add(a.id);broadcast(r,{type:'thinking',actor:a.id,busy:true});
  const cfg={...r.npcConfig[a.id]},epoch=a.decisionEpoch||0; const p=PROFILES.find(p=>p.id===a.id);let source=cfg.provider,usedVision=false,ownsLocalSlot=false;
  try {
    let d;
    if(cfg.provider==='demo') d=demoDecision(r,a,text,kind);
    else {
      if(!configs[cfg.provider]||(cfg.provider!=='local'&&!configs[cfg.provider].key)) throw Error('未配置该服务的 API Key');
      if(cfg.provider==='local'){if(localBusy)throw Error('本地模型正在处理其他角色，请稍后再说');localBusy=true;ownsLocalSlot=true;}
      const now=Date.now();r.requests=r.requests.filter(t=>now-t<60000);
      if(r.requests.length>=12) throw Error('每个房间每分钟最多12次模型请求，请稍等');
      if((r.cooldown[cfg.provider]||0)>now) throw Error('模型服务正在冷却');
      r.requests.push(now);
      const modelConfig={...configs[cfg.provider]};
      const image=r.vision&&supportsVision(cfg.provider,modelConfig.model,modelConfig)?validateFrame(context.observation):null;
      usedVision=!!image;
      const perception={...context,image,capturedAt:context.observation?.capturedAt};
      const local=cfg.provider==='local'?localContext(r,a,text,kind,perception):null;
      const state=local?.state||worldState(r,a,text,kind,perception);
      if(local){modelConfig.npcId=a.id;modelConfig.actorIds=state.characters.map(c=>c.id);}
      const presentProfiles=PROFILES.filter(p=>isPresent(r.actors.find(a=>a.id===p.id)));
      const system=local?localSystemPrompt(p,cfg.prompt,r.tone,state.speaker?.id)+'\n当前场景：'+JSON.stringify({...state,task:undefined}):systemPrompt(p,cfg.prompt,r.tone,presentProfiles);
      d=await requestModel(cfg.provider,modelConfig,system,local?state.task:JSON.stringify(state),fetch,image?context.observation:null,local?.history);
    }
    if(r.clients.size&&(a.decisionEpoch||0)===epoch) applyDecision(r,a,d,kind!=='think',source,usedVision,context.speakerId||null);
  } catch(e) {
    if(e.status===401 || e.status===403 || e.status===429) r.cooldown[cfg.provider]=Date.now()+120000;
    if(isPresent(a)&&(a.decisionEpoch||0)===epoch)broadcast(r,{type:'notice',text:`${p.name}：${e.name==='TimeoutError'?'模型超时':e.message}。未执行本地替代动作。`});
  } finally {if(ownsLocalSlot)localBusy=false;r.busy.delete(a.id);broadcast(r,{type:'thinking',actor:a.id,busy:false});}
}
function error(ws,text){send(ws,{type:'notice',text});}
const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'");
  let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400);res.end();return;}
  if(pathname==='/api/shutdown' && req.method==='POST'){if(!eq(req.headers.authorization,'Bearer '+hostToken)){res.writeHead(403);res.end();return;}res.end('Stopping');setTimeout(shutdown,50);return;}
  if(req.method!=='GET') {res.writeHead(405);res.end();return;}
  if(pathname==='/api/info') {res.setHeader('Content-Type','application/json');res.end(JSON.stringify({name:'Sakura World',addresses:addresses(),port:server.address().port}));return;}
  if(pathname==='/health') {res.setHeader('Content-Type','application/json');res.end(JSON.stringify({ok:true,version:appVersion,rooms:rooms.size}));return;}
  const file=pathname==='/'?path.join(root,'public','index.html'):pathname==='/vendor/three.module.js'?path.join(root,'node_modules/three/build/three.module.js'):pathname==='/vendor/three.core.js'?path.join(root,'node_modules/three/build/three.core.js'):path.join(root,'public',pathname);
  if(!file.startsWith(path.join(root,'public')+path.sep) && !['three.module.js','three.core.js'].some(n=>file===path.join(root,'node_modules/three/build',n))) {res.writeHead(403);res.end();return;}
  try {const bytes=await readFile(file);res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');res.end(bytes);}catch{if(pathname==='/vendor/three.module.js'||pathname==='/vendor/three.core.js'){res.writeHead(302,{Location:'https://cdn.jsdelivr.net/npm/three@0.182.0/build/'+path.basename(pathname)});res.end();return;}res.writeHead(404);res.end('Not found');}
});
const wss=new WebSocketServer({noServer:true,maxPayload:128*1024});
server.on('upgrade',(req,socket,head)=>{
  try {if(new URL(req.url,'http://localhost').pathname!=='/ws') throw Error();if(req.headers.origin && new URL(req.headers.origin).host!==req.headers.host) throw Error();wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req));}catch{socket.destroy();}
});
wss.on('connection',ws=>{
  let client=null,room=null,count=0,lastSecond=Date.now();
  const joinTimer=setTimeout(()=>{if(!client) ws.close(4000,'Join timeout');},15000);
  ws.on('error',()=>{});
  ws.on('message',buf=>{
    if(Date.now()-lastSecond>1000){count=0;lastSecond=Date.now();} if(++count>70){ws.close(4008,'Rate limit');return;}
    let m;try{m=JSON.parse(buf.toString());}catch{return;}if(!m || typeof m!=='object')return;
    if(m.type==='join' && !client) {
      let code=String(m.room||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);
      if(!code) {if(rooms.size>=30){error(ws,'服务器房间已满');return;}do{code=randomBytes(3).toString('hex').toUpperCase();}while(rooms.has(code));room=makeRoom(code);rooms.set(code,room);} else {room=rooms.get(code);if(!room){error(ws,'没有找到这个房间，请检查房间码');return;}}
      if(room.clients.size>=2){error(ws,'房间已有两位玩家');room=null;return;}
      const actor=room.actors.find(a=>!a.owner&&isPresent(a));if(!actor){error(ws,'当前没有可接管的角色，请房主先显示一位角色。');return;}
      const id=randomUUID();client={id,ws,name:String(m.name||'旅人').slice(0,20),actorId:actor.id,host:eq(m.token,hostToken),input:{x:0,z:0,run:false},lastInput:0,lastChat:0,lastPossess:0,inputQueue:[],lastInputSeq:0,receivedSeq:0,inputCredit:0};
      resetNpcMotion(actor);actor.owner=id;room.clients.set(id,client);clearTimeout(joinTimer);
      send(ws,{type:'welcome',id,actor:actor.id,room:code,host:client.host,profiles:PROFILES,history:room.history,settings:publicSettings(room)});
      broadcast(room,{type:'notice',text:`${client.name} 来到了樱隐乡。`});return;
    }
    if(!client || !room)return;
    const a=room.actors.find(v=>v.id===client.actorId);
    if(m.type==='inputs') {
      if(!Array.isArray(m.inputs)||m.inputs.length>8)return;
      for(const c of m.inputs){if(!Number.isSafeInteger(c.seq)||c.seq<=client.receivedSeq||!Number.isFinite(c.dt)||c.dt<=0||c.dt>.05||!Number.isFinite(c.x)||!Number.isFinite(c.z)||client.inputQueue.length>=180)continue;client.receivedSeq=c.seq;client.inputQueue.push({seq:c.seq,dt:c.dt,x:clamp(c.x,-1,1),z:clamp(c.z,-1,1),run:!!c.run,jump:!!c.jump});}
      client.predicted=true;client.lastInput=Date.now();
    } else if(m.type==='input') {
      if(typeof m.x!=='number'||typeof m.z!=='number'||!Number.isFinite(m.x)||!Number.isFinite(m.z))return;
      let x=clamp(m.x,-1,1),z=clamp(m.z,-1,1),l=Math.hypot(x,z);if(l>1){x/=l;z/=l;}
      client.input={x,z,run:!!m.run};client.lastInput=Date.now();if(m.jump && a.y===0)a.vy=6.5;
    } else if(m.type==='possess') {
      if(Date.now()-client.lastPossess<600)return;client.lastPossess=Date.now();
      const next=room.actors.filter(v=>!v.owner&&isPresent(v)).sort((u,v)=>Math.hypot(u.x-a.x,u.z-a.z)-Math.hypot(v.x-a.x,v.z-a.z))[0];
      if(!next || Math.hypot(next.x-a.x,next.z-a.z)>4.5){error(ws,'靠近另一位角色（4.5米内）再按 E');return;}
      a.owner=null;resetNpcMotion(a);
      client.inputQueue=[];client.inputCredit=0;client.lastInputSeq=client.receivedSeq;resetNpcMotion(next);next.owner=client.id;client.actorId=next.id;client.input={x:0,z:0,run:false};
      send(ws,{type:'possessed',actor:next.id});broadcast(room,{type:'notice',text:`${client.name} 正在操控${PROFILES.find(p=>p.id===next.id).name}。`});
    } else if(m.type==='chat') {
      const text=typeof m.text==='string'?m.text.trim().slice(0,300):'';if(!text)return;
      if(Date.now()-client.lastChat<1800){error(ws,'请稍等一下再发言');return;}
      client.lastChat=Date.now();const message=say(room,a,text,'player','player',client.name,false,m.actor||null);
      const other=room.actors.find(v=>v.id===m.actor && !v.owner&&isPresent(v));
      if(other){if(room.busy.has(other.id)){error(ws,'她正在想事情，稍等一下');return;}other.waveUntil=Date.now()+1800;other.pauseUntil=Date.now()+5000;void think(room,other,text,'chat',{speakerId:a.id,messageId:message.id,observation:m.observation});}
      else if(m.actor)error(ws,'这个角色正在被玩家控制，或不在当前世界。');
    } else if(m.type==='wave') a.waveUntil=Date.now()+2000;
    else if(m.type==='settings') {
      if(!client.host){error(ws,'只有本机房主可修改模型配置');return;}
      if(m.providers?.local?.baseUrl!==undefined){try{localBaseUrl(m.providers.local.baseUrl);}catch(e){error(ws,e.message);return;}}
      if(m.providers && typeof m.providers==='object') for(const [k,v] of Object.entries(m.providers)) {if(!configs[k]||!v||typeof v!=='object')continue;if(typeof v.key==='string' && v.key.trim())configs[k].key=v.key.trim().slice(0,500);if(v.clearKey)configs[k].key='';if(typeof v.model==='string'&&v.model.trim())configs[k].model=v.model.trim().slice(0,100);}
      if(m.providers?.local){const v=m.providers.local;if(typeof v.baseUrl==='string')configs.local.baseUrl=localBaseUrl(v.baseUrl);if(typeof v.vision==='boolean')configs.local.vision=v.vision;}
      if(m.npcs && typeof m.npcs==='object')for(const p of PROFILES){const v=m.npcs[p.id];if(!v||typeof v!=='object')continue;const result=updateNpcSettings(room,room.actors.find(a=>a.id===p.id),v,PROVIDERS);if(result.hideBlocked)error(ws,`${p.name}正在被玩家控制，暂时不能隐藏。`);}
      if(Number.isFinite(m.interval))room.interval=clamp(m.interval,30,600);
      if(typeof m.autonomy==='boolean')room.autonomy=m.autonomy;
      if(typeof m.vision==='boolean')room.vision=m.vision;
      if(['cute','spicy'].includes(m.tone))room.tone=m.tone;
      for(const p of PROFILES){room.nextMurmur[p.id]=Date.now()+room.interval*1000*(.8+Math.random()*.4);room.nextThink[p.id]=Date.now()+30000+Math.random()*15000;}
      broadcast(room,{type:'settings',settings:publicSettings(room)});send(ws,{type:'notice',text:'设置已应用。API Key 只保留在服务器内存，重启后需重填。'});
    } else if(m.type==='testLocal') {
      if(!client.host){error(ws,'只有房主可测试模型连接');return;}
      if(client.testingLocal)return;client.testingLocal=true;
      void (async()=>{try{const cfg={...configs.local,...(typeof m.baseUrl==='string'?{baseUrl:m.baseUrl}:{}),...(typeof m.model==='string'?{model:m.model.slice(0,100)}:{}),...(typeof m.key==='string'&&m.key.trim()?{key:m.key.trim().slice(0,500)}:{})};if(m.clearKey)cfg.key='';await probeLocalModel(cfg);send(ws,{type:'localTest',ok:true,text:'连接成功：'+cfg.model+'。可保存后在「角色与性格」中分配给 NPC。'});}catch(e){send(ws,{type:'localTest',ok:false,text:e.message});}finally{client.testingLocal=false;}})();
    } else if(m.type==='nudge') {const other=room.actors.find(v=>v.id===m.actor&&!v.owner&&isPresent(v));if(other && Date.now()-client.lastChat>3000){client.lastChat=Date.now();void think(room,other,'', 'murmur',{speakerId:a.id,observation:m.observation});}}
  });
  ws.on('close',()=>{clearTimeout(joinTimer);if(room&&client){room.clients.delete(client.id);const a=room.actors.find(v=>v.owner===client.id);if(a){a.owner=null;resetNpcMotion(a);}room.lastActive=Date.now();broadcast(room,{type:'notice',text:`${client.name} 离开了。`});}});
});

let lastTick=Date.now(),frame=0;
const timer=setInterval(()=>{
  const now=Date.now(),dt=Math.min((now-lastTick)/1000,.1);lastTick=now;frame++;
  for(const [code,r] of rooms){
    if(!r.clients.size){if(now-r.lastActive>600000)rooms.delete(code);continue;}
    for(const a of r.actors){
      if(!isPresent(a)){a.moving=false;continue;}
      let dx=0,dz=0,speed=1.45;
      if(a.owner){const c=r.clients.get(a.owner);if(c?.predicted){c.inputCredit=Math.min(.12,c.inputCredit+dt);while(c.inputQueue.length&&c.inputQueue[0].dt<=c.inputCredit){const input=c.inputQueue.shift();stepPlayer(a,input,input.dt);c.inputCredit-=input.dt;c.lastInputSeq=input.seq;}if(!c.inputQueue.length&&now-c.lastInput>150)a.moving=false;continue;}if(c && now-c.lastInput<500){dx=c.input.x;dz=c.input.z;speed=c.input.run?5.6:3.3;}}
      else {
        const onTask=!!(a.goal||a.follow)||now<(a.actionUntil||0);
        if(!onTask&&now>r.nextMurmur[a.id]){r.nextMurmur[a.id]=now+r.interval*1000*(.8+Math.random()*.4);void think(r,a,'','murmur');}
        if(!onTask&&r.autonomy && now>r.nextThink[a.id]){r.nextThink[a.id]=now+30000+Math.random()*15000;void think(r,a,'','think');}
        scheduleLocalWander(r,a,now);
        a.moving=stepNpcMotion(a,r.actors,dt,now);
      }
      if(a.owner){a.moving=Math.hypot(dx,dz)>.05;if(a.moving){moveActor(a,dx*speed*dt,dz*speed*dt);a.angle=Math.atan2(dx,dz);}}
      if(a.y>0||a.vy>0){a.vy-=18*dt;a.y=Math.max(0,a.y+a.vy*dt);if(a.y===0)a.vy=0;}
    }
    if(frame%2===0)broadcast(r,{type:'state',time:now,actors:r.actors.map(({id,x,y,z,vy,angle,moving,owner,waveUntil,action,target,visible,actionSource})=>({id,x,y,z,vy,angle,moving,owner,wave:waveUntil>now,action,target,visible:visible!==false,actionSource})),players:[...r.clients.values()].map(({id,name,actorId,lastInputSeq})=>({id,name,actorId,ack:lastInputSeq}))});
  }
},1000/30);
function addresses(){return Object.values(os.networkInterfaces()).flat().filter(v=>v&&v.family==='IPv4'&&!v.internal).map(v=>v.address);}
server.listen(Number(process.env.PORT||4173),process.env.HOST||'0.0.0.0',async()=>{
  const port=server.address().port;const info={port,url:`http://localhost:${port}/#host=${hostToken}`,pid:process.pid,addresses:addresses(),launcher:process.env.SAKURA_LAUNCHER==='1'};
  if(!process.env.NO_RUNTIME) await writeFile(path.join(root,'.runtime.json'),JSON.stringify(info));
  console.log(`Sakura World is running: http://localhost:${port}`);
  console.log(`LAN: ${addresses().map(ip=>`http://${ip}:${port}`).join(', ')}`);
});
async function shutdown(){clearInterval(timer);for(const ws of wss.clients)ws.close();wss.close();server.close(()=>process.exit(0));setTimeout(()=>process.exit(0),1000).unref();}
process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
