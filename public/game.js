import {MovementPrediction} from './movement.js';
import {THREE,buildWorld,makeCharacter} from './scene.js';
import {PROFILES,LANDMARKS,clamp} from './world.js';
import {inviteAddress} from './sharing.js';
const $=id=>document.getElementById(id);
const PROVIDERS={openai:'OpenAI / GPT',anthropic:'Anthropic / Claude',deepseek:'DeepSeek',gemini:'Google / Gemini',local:'本地模型 / Qwen · LM Studio · Ollama'};
const DEFAULT_MODELS={openai:'gpt-4.1-mini',anthropic:'claude-sonnet-4-6',deepseek:'deepseek-flash',gemini:'gemini-2.5-flash',local:'qwen3-vl-4b'};
const useImportedArt=localStorage.getItem('sakura-imported-art')!=='off';const prediction=new MovementPrediction();let predictionEnabled=false;
let ws=null,myId=null,controlled='koharu',roomCode='',players=[],joined=false,host=false,settings=null,targetNpc=null,toastTimer,pendingJump=false,chatOpen=false,orbitalDrag=null,serverCompatible=false;
const actors=new Map(PROFILES.map(p=>[p.id,{...p,visible:PROFILES.indexOf(p)<5,y:0,vy:0,angle:Math.PI,moving:false,owner:null,wave:false}]));
const params=new URLSearchParams(location.hash.slice(1));
if(params.get('host')){sessionStorage.setItem('sakura-host',params.get('host'));history.replaceState(null,'',location.pathname+location.search);}
if(new URLSearchParams(location.search).get('room')){$('joinCode').value=new URLSearchParams(location.search).get('room').slice(0,6);$('joinFields').classList.remove('hidden');}
function toast(text){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),5000);}
function send(v){if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(v));}
function syncNpcVisibility(){
  for(const a of actors.values()){
    a.visible=a.id===controlled&&joined||settings?.npcs?.[a.id]?.visible!==false;
    if(a.visible&&!models.has(a.id))models.set(a.id,makeCharacter(PROFILES.find(p=>p.id===a.id),scene));const model=models.get(a.id),label=labels.get(a.id);if(model)model.root.visible=a.visible;
    if(!a.visible){label.el.style.display='none';label.busy=false;label.bubble.classList.add('hidden');}
  }
  if(targetNpc&&actors.get(targetNpc)?.visible===false){closeChat();toast('对话对象已被隐藏。');}
}
function chatObservation(id){
  if(!id||settings?.vision!==true||!settings?.providers?.[settings?.npcs[id]?.provider]?.visionCapable)return undefined;
  try{
    // Read just this game's canvas, synchronously after rendering, not the desktop.
    renderer.render(scene,camera);
    const canvas=document.createElement('canvas'),aspect=renderer.domElement.width/renderer.domElement.height;
    canvas.width=Math.min(640,Math.round(480*aspect));canvas.height=Math.round(canvas.width/aspect);
    const ctx=canvas.getContext('2d');ctx.drawImage(renderer.domElement,0,0,canvas.width,canvas.height);
    ctx.font='12px "Microsoft YaHei", sans-serif';ctx.textAlign='center';
    for(const a of actors.values()){
      if(a.visible===false)continue;
      const point=new THREE.Vector3().copy(models.get(a.id).root.position);point.y+=2.1;point.project(camera);
      if(point.z< -1||point.z>1||Math.abs(point.x)>.96||Math.abs(point.y)>.96)continue;
      const x=(point.x*.5+.5)*canvas.width,y=(-point.y*.5+.5)*canvas.height,p=PROFILES.find(p=>p.id===a.id);
      const text=p.name+(a.id===controlled?'（玩家）':a.id===id?'（你）':''),width=ctx.measureText(text).width+10;
      ctx.fillStyle=a.id===controlled?'#725521':a.id===id?'#7a3452':'#282336';ctx.fillRect(x-width/2,y-14,width,19);ctx.fillStyle='#fff5f0';ctx.fillText(text,x,y);
    }
    let image=canvas.toDataURL('image/jpeg',.55);
    if(image.length>109240)image=canvas.toDataURL('image/jpeg',.3);
    if(image.length>109240)throw Error('Frame too large');
    return {image,capturedAt:Date.now()};
  }catch{toast('本次画面未能发送，角色仍可根据身份和位置行动。');return undefined;}
}
function make(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;}
const scene=new THREE.Scene();
const renderer=new THREE.WebGLRenderer({canvas:$('world'),antialias:true,alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=false;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.outputColorSpace=THREE.SRGBColorSpace;
const camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,350);const world=buildWorld(scene,useImportedArt);const models=new Map(PROFILES.slice(0,5).map(p=>[p.id,makeCharacter(p,scene)]));
let artState=useImportedArt?'加载中':'轻量备用';
if(useImportedArt)import('./art-assets.js').then(async art=>{const results=await Promise.allSettled([art.loadScenery(scene,world),art.loadAvatar(models.get('koharu'))]);artState=results.every(r=>r.status==='fulfilled')?'已导入':results.some(r=>r.status==='fulfilled')?'部分载入':'备用模型';if(results.some(r=>r.status==='rejected'))toast('部分精细素材加载失败，已保留对应备用模型。');}).catch(()=>{artState='备用模型';});
const labels=new Map();for(const p of PROFILES){const el=make('div','nameplate'),bubble=make('div','bubble hidden'),tag=make('div','name-tag');tag.textContent=p.name;el.append(bubble,tag);$('labels').append(el);labels.set(p.id,{el,bubble,tag,expires:0,busy:false});}
let yaw=.13,tilt=.43,distance=16,desiredDistance=16;const focus=new THREE.Vector3(0,.7,-3),cameraGoal=new THREE.Vector3();
const keys=new Set();
function busyInput(){return ['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)||$('settingsDialog').open||!joined;}
function stopMoving(){keys.clear();pendingJump=false;send({type:'input',x:0,z:0,run:false});}
function nearest(limit=9){const a=actors.get(controlled);return [...actors.values()].filter(b=>b.visible!==false&&b.id!==controlled&&!b.owner).map(b=>({a:b,d:Math.hypot(b.x-a.x,b.z-a.z)})).filter(b=>b.d<limit).sort((u,v)=>u.d-v.d)[0];}
window.addEventListener('keydown',e=>{
  if(e.code==='Escape'){closeChat();$('settingsDialog').close();stopMoving();return;}
  if(busyInput())return;
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code))e.preventDefault();
  keys.add(e.code);if(e.repeat)return;
  if(e.code==='Space')pendingJump=true;
  if(e.code==='KeyE'){send({type:'possess'});closeChat();}
  if(e.code==='KeyF'){e.preventDefault();const n=nearest(9);openChat(n?.a.id||null);}
  if(e.code==='KeyQ')send({type:'wave'});
  if(e.code==='Enter'){e.preventDefault();openChat(null);}
});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',stopMoving);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMoving();});
$('world').addEventListener('pointerdown',e=>{if(!joined)return;orbitalDrag={x:e.clientX,y:e.clientY};$('world').setPointerCapture(e.pointerId);document.activeElement?.blur();});
$('world').addEventListener('pointermove',e=>{if(!orbitalDrag)return;yaw-=(e.clientX-orbitalDrag.x)*.006;tilt=clamp(tilt+(e.clientY-orbitalDrag.y)*.004,.18,1.05);orbitalDrag={x:e.clientX,y:e.clientY};});
$('world').addEventListener('pointerup',()=>orbitalDrag=null);$('world').addEventListener('pointercancel',()=>orbitalDrag=null);
$('world').addEventListener('wheel',e=>{e.preventDefault();desiredDistance=clamp(desiredDistance+e.deltaY*.012,3.2,22);},{passive:false});
window.addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();});
function movementInput(){let forward=0,side=0;if(!busyInput()){forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);side=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);}return {x:side*Math.cos(yaw)-forward*Math.sin(yaw),z:-forward*Math.cos(yaw)-side*Math.sin(yaw),run:keys.has('ShiftLeft')||keys.has('ShiftRight'),jump:pendingJump};}
setInterval(()=>{if(joined){if(!predictionEnabled){send({type:'input',...movementInput()});pendingJump=false;return;}const inputs=prediction.packet();if(inputs.length)send({type:'inputs',inputs});}},50);
function connect(room=''){
  $('lobbyError').textContent='正在连接……';$('createBtn').disabled=true;$('joinBtn').disabled=true;
  if(ws){ws.onclose=null;ws.close();}
  ws=new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/ws`);
  ws.onopen=()=>send({type:'join',room,name:$('playerName').value.trim()||'旅人',token:sessionStorage.getItem('sakura-host')||''});
  ws.onerror=()=>{$('lobbyError').textContent='无法连接世界服务器，请先运行 Launch.cmd。';$('createBtn').disabled=false;$('joinBtn').disabled=false;};
  ws.onclose=()=>{joined=false;stopMoving();$('status').textContent='连接已断开';$('statusDot').classList.remove('online');$('lobby').classList.remove('hidden');$('lobbyError').textContent='连接已断开，可输入原房间码重新加入。';$('joinCode').value=roomCode;$('joinFields').classList.remove('hidden');$('createBtn').disabled=false;$('joinBtn').disabled=false;};
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data);}catch{return;}
    if(m.type==='welcome'){
      prediction.reset();predictionEnabled=m.settings?.movementProtocol===1;myId=m.id;controlled=m.actor;roomCode=m.room;host=m.host;joined=true;settings=m.settings;desiredDistance=8.5;distance=8.5;const spawnPoint=actors.get(controlled);focus.set(spawnPoint.x,.95,spawnPoint.z);
      serverCompatible=predictionEnabled&&!!settings?.providers?.local&&Object.values(settings?.npcs||{}).length===PROFILES.length&&Object.values(settings.npcs).every(cfg=>typeof cfg.visible==='boolean'&&typeof cfg.wander==='boolean');
      $('lobby').classList.add('hidden');$('roomCode').textContent=roomCode;$('status').textContent='世界已连接';$('statusDot').classList.add('online');$('createBtn').disabled=false;$('joinBtn').disabled=false;
      $('messages').replaceChildren();messageCount=0;for(const event of m.history)addMessage(event,false);$('logCount').textContent=m.history.length;updateIdentity();syncNpcVisibility();renderSettings();toast('欢迎来到樱隐乡。靠近同伴，按 E 接管 · F 交谈');
      history.replaceState(null,'',location.pathname+'?room='+roomCode);
    }else if(m.type==='state'){
      for(const a of m.actors){const old=actors.get(a.id);if(predictionEnabled&&a.id===controlled&&a.owner===myId)prediction.reconcile(old,a,m.players.find(p=>p.id===myId)?.ack||0);else{Object.assign(old,a);prediction.observe(a,performance.now());}}players=m.players;renderRoster();
    }else if(m.type==='possessed'){
      prediction.pending=[];prediction.remote.clear();controlled=m.actor;updateIdentity();for(const v of labels.values())v.tag.classList.remove('you');const p=PROFILES.find(p=>p.id===controlled);toast(`你现在是${p.name}。原来的角色将恢复自主生活。`);stopMoving();
    }else if(m.type==='speech')addMessage(m,true);
    else if(m.type==='thinking'){const v=labels.get(m.actor);v.busy=m.busy;if(m.busy){v.bubble.textContent='正在想事情 · · ·';v.bubble.className='bubble thinking';v.expires=Date.now()+28000;}else if(v.bubble.classList.contains('thinking'))v.bubble.classList.add('hidden');}
    else if(m.type==='notice'){toast(m.text);if(!joined){$('lobbyError').textContent=m.text;$('createBtn').disabled=false;$('joinBtn').disabled=false;}}
    else if(m.type==='settings'){settings=m.settings;syncNpcVisibility();renderSettings();renderRoster();$('saveStatus').textContent='已应用。Key 保留在服务器内存，重启后需重新填写。';}
    else if(m.type==='localTest'){if($('localTestStatus'))$('localTestStatus').textContent=m.text;if($('test-local'))$('test-local').disabled=!host;}
  };
}
$('createBtn').onclick=()=>connect();$('showJoin').onclick=()=>$('joinFields').classList.toggle('hidden');$('joinBtn').onclick=()=>{if(!$('joinCode').value.trim()){$('lobbyError').textContent='请输入房间码';return;}connect($('joinCode').value.trim());};
$('joinCode').addEventListener('keydown',e=>{if(e.key==='Enter')$('joinBtn').click();});
function updateIdentity(){const p=PROFILES.find(p=>p.id===controlled);$('identityName').textContent=p.name;$('identityRole').textContent=p.role;$('avatarIcon').style.color=p.color;}
let rosterSignature='';
function renderRoster(){const sig=JSON.stringify({players,controlled,provider:settings?.npcs});if(sig===rosterSignature)return;rosterSignature=sig;$('population').textContent=`${players.length} / 2 旅人`;$('rosterList').replaceChildren();for(const p of PROFILES){if(settings?.npcs[p.id]?.visible===false&&!players.some(v=>v.actorId===p.id))continue;const player=players.find(v=>v.actorId===p.id),row=make('div','roster-row'),dot=make('div','roster-dot',p.name[0]),main=make('div','roster-main');dot.style.setProperty('--c',p.color);main.append(make('b','',p.name+' · '+p.age),make('small','',player?player.name+' 正在操控':p.role));const provider=settings?.npcs[p.id]?.provider||'demo';const badge=make('span','roster-state',player?(player.id===myId?'你':'同伴'):provider==='demo'?(settings?.npcs[p.id]?.wander===false?'预设 · 待命':'预设 NPC'):provider==='anthropic'?'CLAUDE':provider.toUpperCase());row.append(dot,main,badge);if(!player){row.classList.add('can-chat');row.tabIndex=0;row.setAttribute('role','button');row.setAttribute('aria-label','与'+p.name+'交谈');row.title='点击交谈，也可以从远处叫她过来';row.onclick=()=>openChat(p.id);row.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();openChat(p.id);}};}$('rosterList').append(row);}}
let messageCount=0;
function addMessage(m,live){
  const row=make('div','message '+(m.kind==='player'?'player':'')),header=make('div');header.append(make('b','',m.speaker));const source=m.kind==='player'?'旅人':m.source==='demo'?'本地预设':m.source==='fallback'?'离线回退':(m.source==='local'?'本地模型':m.source)+(m.vision?' · 单帧视觉':'');header.append(make('small','',source));row.append(header,make('p','',m.text));$('messages').append(row);while($('messages').children.length>60)$('messages').firstElementChild.remove();$('messages').scrollTop=$('messages').scrollHeight;messageCount++;$('logCount').textContent=messageCount;
  if(live){const label=labels.get(m.actor);if(label){label.bubble.replaceChildren(document.createTextNode(m.text));if(m.source==='demo'||m.source==='fallback')label.bubble.append(make('small','',m.source==='demo'?'本地预设':'本地回退'));label.bubble.className='bubble';label.expires=Date.now()+Math.min(15000,4500+m.text.length*100);}}
}
function openChat(id){targetNpc=id;chatOpen=true;stopMoving();$('chatPanel').classList.remove('hidden');$('logBtn').classList.add('hidden');const p=PROFILES.find(p=>p.id===id);$('chatTitle').textContent=p?'与'+p.name+'交谈':'世界絮语';$('chatMeta').replaceChildren();if(p){$('chatMeta').append(document.createTextNode(p.role+' · '+p.age+'岁　'));const b=make('button','', '听她想什么');b.style.cssText='border:0;padding:2px 0;color:#efb7c9;background:none;font-size:10px';b.type='button';b.onclick=()=>send({type:'nudge',actor:id,observation:chatObservation(id)});$('chatMeta').append(b);if(settings?.vision===true&&settings?.providers?.[settings?.npcs[id]?.provider]?.visionCapable)$('chatMeta').append(make('small','vision-hint','每条消息附一张游戏画面'));}else $('chatMeta').textContent='世界聊天：另一位玩家也能看到。按 F 或点击右侧角色交谈。';$('chatInput').placeholder=p?'试着说：我是柚子，可以过来我这里吗？':'对世界说点什么……';$('chatInput').focus();}
function closeChat(){chatOpen=false;targetNpc=null;$('chatPanel').classList.add('hidden');$('logBtn').classList.remove('hidden');$('chatInput').blur();}
$('closeChat').onclick=closeChat;$('logBtn').onclick=()=>openChat(null);$('chatForm').onsubmit=e=>{e.preventDefault();const text=$('chatInput').value.trim();if(!text)return;send({type:'chat',actor:targetNpc,text,observation:chatObservation(targetNpc)});$('chatInput').value='';};
$('inviteBtn').onclick=async()=>{if(!roomCode){toast('请先进入世界');return;}const [data,publicLink]=await Promise.all([fetch('/api/info').then(r=>r.json()).catch(()=>null),fetch('/public-link.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null)]);const invite=inviteAddress(location,data,publicLink,roomCode);try{await navigator.clipboard.writeText(invite);toast('邀请链接已复制。朋友打开后加入房间：'+roomCode);}catch{toast('邀请地址：'+invite);} };
function labeled(text,control){const label=make('label','',text);label.append(control);return label;}
function renderSettings(){
  $('hostHint').textContent=!serverCompatible?'后台仍是旧版本，尚不支持本地模型或当前角色设置。请重新运行 Launch.cmd 更新后台，再刷新页面。':host?'你是本机房主。可以为每位角色选择不同的模型与性格。':'以只读方式查看。使用 Launch.cmd 打开的本机房主窗口，可修改模型配置。';
  $('modelsTab').replaceChildren();for(const [key,label]of Object.entries(PROVIDERS)){
    const cfg=settings?.providers[key]||{model:DEFAULT_MODELS[key],configured:false},card=make('div','provider-card'),title=make('h4','',label);title.append(make('small','',key==='local'?'○ 地址已设置 · 请测试连接':cfg.configured?'● Key 已配置':'○ 尚未连接'));card.append(title);const fields=make('div','provider-fields'),model=make('input'),api=make('input');model.id='model-'+key;model.value=cfg.model;model.maxLength=100;model.placeholder='填写你账户可用的模型 ID';api.id='key-'+key;api.type='password';api.autocomplete='new-password';api.placeholder=cfg.configured?'已配置；留空保留当前 Key':'粘贴 API Key';api.maxLength=500;fields.append(labeled('模型 ID（可修改）',model),labeled(key==='local'?'访问密钥（可选，无需云端 Key）':'API Key',api));card.append(fields);const clear=make('input');clear.type='checkbox';clear.id='clear-'+key;const clearLabel=labeled('',clear);clearLabel.className='clear-key';clearLabel.append(document.createTextNode('清除当前服务的 Key'));card.append(clearLabel);
    if(key==='local'){
      api.placeholder='未开启鉴权时留空';
      const address=make('input');address.id='base-local';address.value=cfg.baseUrl||'http://127.0.0.1:8081/v1';address.maxLength=300;address.placeholder='http://127.0.0.1:8081/v1';
      const vision=make('input');vision.type='checkbox';vision.id='vision-local';vision.checked=cfg.vision!==false;
      const visionLabel=labeled('',vision);visionLabel.className='toggle-row';visionLabel.append(document.createTextNode('此本地模型支持图片（Qwen3-VL 开启）'));
      const test=make('button','','测试本地连接');test.type='button';test.id='test-local';test.disabled=!host||!serverCompatible;
      const status=make('p','muted');status.id='localTestStatus';status.setAttribute('role','status');
      test.onclick=()=>{test.disabled=true;status.textContent='正在测试……';send({type:'testLocal',baseUrl:address.value,model:model.value,key:api.value,clearKey:clear.checked});};
      card.append(labeled('本机服务地址（含 /v1）',address),visionLabel,make('p','muted','先双击 Launch-Local.cmd。可接 llama.cpp、LM Studio 或 Ollama 的 OpenAI 兼容接口；模型 ID 须与服务一致。这里只连接房主电脑。'),test,status);
    }
    $('modelsTab').append(card);
  }
  $('charactersTab').replaceChildren();for(const p of PROFILES){
    const cfg=settings?.npcs[p.id]||{provider:'demo',prompt:'',visible:true,wander:true},card=make('div','character-card'),h=make('h4','',p.name);
    h.style.color=p.color;h.append(make('span','',p.role+' · '+p.age+' 岁'));card.append(h,make('p','muted',p.persona));
    const occupied=players.some(v=>v.actorId===p.id)||(joined&&controlled===p.id),visible=make('input'),wander=make('input');
    visible.type='checkbox';visible.id='visible-'+p.id;visible.checked=cfg.visible!==false;visible.dataset.locked=String(occupied);
    wander.type='checkbox';wander.id='wander-'+p.id;wander.checked=cfg.wander!==false;
    const toggles=make('div','npc-toggles'),visibleLabel=labeled('',visible),wanderLabel=labeled('',wander);
    visibleLabel.append(document.createTextNode('在世界中出现'));visibleLabel.title=occupied?'玩家正在控制，暂时不能隐藏':'取消后从场景、名单和小地图中隐藏';
    wanderLabel.append(document.createTextNode('未接模型时允许随机散步'));toggles.append(visibleLabel,wanderLabel);card.append(toggles);
    if(occupied)card.append(make('small','npc-owner-note','玩家正在控制，暂时不能隐藏。'));
    const select=make('select');select.id='npc-'+p.id;
    for(const [k,label]of Object.entries({demo:'预设 NPC · 无需模型',...PROVIDERS})){const op=make('option','',label);op.value=k;select.append(op);}select.value=cfg.provider;
    const behavior=make('p','muted npc-behavior');
    const updateBehavior=()=>{const model=select.value!=='demo';wander.dataset.locked=String(model);wander.disabled=!host||!serverCompatible||model;behavior.textContent=model?'行动完全由模型决定；不会随机散步，连接失败也不会用本地动作代替。':wander.checked?'空闲时随机散步，也会回应你的行动指令。':'原地待命，不会随机散步；仍可回应你明确的行动指令。';};
    select.onchange=updateBehavior;wander.onchange=updateBehavior;updateBehavior();
    const prompt=make('textarea');prompt.id='prompt-'+p.id;prompt.value=cfg.prompt;prompt.maxLength=1200;prompt.placeholder='额外的人设提示，例如：傲娇、爱吐槽，会主动邀请玩家看月亮。';
    card.append(labeled('操控她的模型',select),behavior,prompt);$('charactersTab').append(card);
  }
  $('intervalInput').value=settings?.interval||180;$('intervalLabel').textContent=(settings?.interval||180)+' 秒';$('autonomyInput').checked=!!settings?.autonomy;$('visionInput').checked=settings?.vision!==false;$('toneInput').value=settings?.tone||'cute';
  for(const input of $('settingsForm').querySelectorAll('input,select,textarea'))input.disabled=input.dataset.localGraphics==='true'?false:!host||!serverCompatible||input.dataset.locked==='true';$('saveSettings').disabled=!host||!serverCompatible;
}
$('settingsBtn').onclick=()=>{if(!joined){toast('先进入世界，再配置角色和模型');return;}stopMoving();renderSettings();$('settingsDialog').showModal();fetch('/api/info').then(r=>r.json()).then(info=>{$('networkInfo').textContent=`局域网地址：${info.addresses.map(ip=>`http://${ip}:${info.port}`).join('、')||'未找到'}。朋友打开地址，输入房间码 ${roomCode}。`}).catch(()=>{});};
$('closeSettings').onclick=()=>$('settingsDialog').close();$('settingsDialog').addEventListener('click',e=>{if(e.target===$('settingsDialog')){const r=$('settingsDialog').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('settingsDialog').close();}});
for(const button of document.querySelectorAll('.tab'))button.onclick=()=>{document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b===button));for(const name of ['models','characters','world'])$(name+'Tab').classList.toggle('hidden',name!==button.dataset.tab);};
$('intervalInput').oninput=()=>$('intervalLabel').textContent=$('intervalInput').value+' 秒';
$('settingsForm').onsubmit=e=>{e.preventDefault();if(!host||!serverCompatible)return;const providers={},npcs={};for(const key of Object.keys(PROVIDERS)){providers[key]={model:$('model-'+key).value,key:$('key-'+key).value,clearKey:$('clear-'+key).checked};$('key-'+key).value='';}providers.local.baseUrl=$('base-local').value;providers.local.vision=$('vision-local').checked;for(const p of PROFILES)npcs[p.id]={provider:$('npc-'+p.id).value,prompt:$('prompt-'+p.id).value,visible:$('visible-'+p.id).checked,wander:$('wander-'+p.id).checked};if(Object.values(npcs).filter(n=>n.visible).length>8)toast('显示超过8位角色可能增加显存压力，与本地模型同时运行时请留意卡顿或显存不足。');send({type:'settings',providers,npcs,interval:Number($('intervalInput').value),autonomy:$('autonomyInput').checked,vision:$('visionInput').checked,tone:$('toneInput').value});$('saveStatus').textContent='设置正在应用……';};
// Quiet procedural wind and bell tones; opt-in only, no audio downloads.
let audio=null,audioGain=null,soundOn=false,bellTimer=null;
$('soundBtn').onclick=async()=>{if(!audio){audio=new AudioContext();audioGain=audio.createGain();audioGain.gain.value=0;audioGain.connect(audio.destination);const length=audio.sampleRate*3,buffer=audio.createBuffer(1,length,audio.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*.05;const wind=audio.createBufferSource();wind.buffer=buffer;wind.loop=true;const filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=430;wind.connect(filter);filter.connect(audioGain);wind.start();}await audio.resume();soundOn=!soundOn;audioGain.gain.setTargetAtTime(soundOn?.35:0,audio.currentTime,.7);$('soundBtn').textContent=soundOn?'♫ 环境音 · 开':'♫ 环境音';if(bellTimer)clearInterval(bellTimer);if(soundOn)bellTimer=setInterval(()=>{const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=[523.25,659.25,783.99,1046.5][Math.floor(Math.random()*4)];g.gain.setValueAtTime(.025,audio.currentTime);g.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+3);o.connect(g);g.connect(audioGain);o.start();o.stop(audio.currentTime+3.1);},8000);};
const map=$('map').getContext('2d');
function drawMap(){const w=220,h=200,cx=110,cy=100,s=2.65;map.clearRect(0,0,w,h);map.fillStyle='#687f7559';map.beginPath();map.arc(cx,cy,84,0,Math.PI*2);map.fill();map.strokeStyle='#c2baad55';map.lineWidth=9;map.beginPath();map.moveTo(cx,cy-65);map.lineTo(cx,cy+65);map.stroke();map.lineWidth=5;map.beginPath();map.moveTo(cx,cy-20);map.lineTo(cx+53,cy-20);map.stroke();map.fillStyle='#94c5c14a';map.beginPath();map.ellipse(cx-13*s,cy+2*s,15,12,0,0,Math.PI*2);map.fill();map.fillStyle='#e0b7ba';map.fillRect(cx-9,cy-24*s-5,18,10);map.fillStyle='#e0ba94';map.fillRect(cx+19*s-7,cy-8*s-5,14,10);map.strokeStyle='#e8a7a7';map.lineWidth=2;map.beginPath();map.moveTo(cx-9,cy+15*s);map.lineTo(cx+9,cy+15*s);map.stroke();for(const a of actors.values()){if(a.visible===false)continue;const p=PROFILES.find(p=>p.id===a.id),x=cx+a.x*s,y=cy+a.z*s;map.fillStyle=p.color;map.beginPath();map.arc(x,y,a.id===controlled?4.5:3,0,Math.PI*2);map.fill();if(a.id===controlled){map.strokeStyle='#fff0cc';map.lineWidth=1;map.beginPath();map.arc(x,y,7,0,Math.PI*2);map.stroke();map.beginPath();map.moveTo(x,y);map.lineTo(x+Math.sin(a.angle)*11,y+Math.cos(a.angle)*11);map.stroke();}}}
let nextDraw=0;const projected=new THREE.Vector3();let last=performance.now(),elapsed=0,contextTick=0;
function animate(now){requestAnimationFrame(animate);if(now<nextDraw)return;nextDraw=Math.max(nextDraw+1000/45,now);const dt=Math.min((now-last)/1000,.05);last=now;elapsed+=dt;world.update(elapsed,dt);if(joined&&Math.floor(elapsed)!==Math.floor(elapsed-dt)){ $('renderBudget').textContent='轻量 · '+[...actors.values()].filter(a=>a.visible!==false).length+'人 · 素材'+artState+' · '+renderer.info.render.calls+'次绘制';}if(joined&&predictionEnabled){prediction.advance(actors.get(controlled),movementInput(),dt);pendingJump=false;}
  for(const a of actors.values()){const model=models.get(a.id);if(!model)continue;model.root.visible=a.visible!==false;if(!model.root.visible)continue;const view=a.id===controlled&&joined?a:prediction.sample(a.id,now)||a;const lerp=a.id===controlled&&joined?1:1-Math.exp(-24*dt);model.root.position.lerp(new THREE.Vector3(view.x,view.y,view.z),lerp);let delta=Math.atan2(Math.sin(view.angle-model.root.rotation.y),Math.cos(view.angle-model.root.rotation.y));model.root.rotation.y+=delta*lerp;const range=model.root.position.distanceTo(camera.position);model.setDetail?.(range>20);model.animationDebt=(model.animationDebt||0)+dt;if(range<20||model.animationDebt>.16){model.update(a,elapsed,model.animationDebt,joined&&a.id===controlled);model.animationDebt=0;}
  }
  if(joined){const p=models.get(controlled).root.position;focus.lerp(new THREE.Vector3(p.x,p.y+.95,p.z),1-Math.exp(-5*dt));}else{focus.lerp(new THREE.Vector3(0,1,-4),dt);yaw+=dt*.018;}
  distance+=(desiredDistance-distance)*(1-Math.exp(-3*dt));cameraGoal.set(focus.x+Math.sin(yaw)*distance*Math.cos(tilt),focus.y+distance*Math.sin(tilt),focus.z+Math.cos(yaw)*distance*Math.cos(tilt));camera.position.copy(cameraGoal);camera.lookAt(focus);
  for(const [id,v]of labels){if(actors.get(id)?.visible===false){v.el.style.display='none';continue;}const model=models.get(id);projected.copy(model.root.position);projected.y+=2.12;projected.project(camera);v.el.style.display=projected.z<1&&projected.z>-1&&Math.abs(projected.x)<1.2&&Math.abs(projected.y)<1.2?'':'none';v.el.style.left=(projected.x*.5+.5)*innerWidth+'px';v.el.style.top=(-projected.y*.5+.5)*innerHeight+'px';const profile=PROFILES.find(p=>p.id===id),player=players.find(p=>p.actorId===id);v.tag.textContent=profile.name+(player?(player.id===myId?' · 你':' · '+player.name):'');v.tag.classList.toggle('you',joined&&id===controlled);if(Date.now()>v.expires&&!v.busy)v.bubble.classList.add('hidden');}
  if(joined && elapsed>contextTick){contextTick=elapsed+.15;const n=nearest(4.5);if(n&&!chatOpen&&!$('settingsDialog').open){const p=PROFILES.find(p=>p.id===n.a.id);$('context').classList.remove('hidden');$('context').replaceChildren();const line=make('div');line.append(make('kbd','','E'),document.createTextNode(' 接管 '+p.name+'　 '),make('kbd','','F'),document.createTextNode(' 交谈'));$('context').append(line,make('small','',p.role+' · 接管后 AI 会暂时休息'));}else $('context').classList.add('hidden');drawMap();}
  renderer.render(scene,camera);
}
requestAnimationFrame(animate);$('status').textContent='世界已就绪';drawMap();
$('importedArt').checked=useImportedArt;$('importedArt').onchange=e=>{localStorage.setItem('sakura-imported-art',e.target.checked?'on':'off');toast('外观偏好已保存，刷新页面后生效。');};
$('freeCharacterTest').onchange=async e=>{try{const {toggleSample}=await import('./sample-character.js');await toggleSample(models.get('rin'),e.target.checked);toast('免费人物测试外观已更新；角色身份和AI保持原设置。');}catch{e.target.checked=false;toast('测试模型加载失败，保留原人物。');}};
$('reloadBtn').onclick=()=>location.reload();$('world').addEventListener('webglcontextlost',e=>{e.preventDefault();toast('显存或显卡资源可能不足。请减少显示角色或停止本地模型，然后刷新页面。');});
// Read-only development snapshot: no keys, prompts or host credentials.
window.sakuraDebug=()=>({joined,room:roomCode,controlled,players:players.map(v=>({...v})),actors:[...actors.values()].map(({id,x,y,z,owner})=>({id,x,y,z,owner})),drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,pendingInputs:prediction.pending.length,visibleCharacters:[...actors.values()].filter(a=>a.visible!==false).length});
