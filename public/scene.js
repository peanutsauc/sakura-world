import * as THREE from '/vendor/three.module.js';
import {TREES,PROFILES} from './world.js';
export {THREE};
const materials=new Map();
function mat(color,extra={}){const key=color+JSON.stringify(extra);if(!materials.has(key))materials.set(key,new THREE.MeshLambertMaterial({color,...Object.fromEntries(Object.entries(extra).filter(([k])=>!['roughness','metalness'].includes(k)))}));return materials.get(key);}
function mesh(geo,color,parent,x=0,y=0,z=0,extra={}){const m=new THREE.Mesh(geo,mat(color,extra));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function box(p,c,x,y,z,w,h,d){return mesh(new THREE.BoxGeometry(w,h,d),c,p,x,y,z);}
function sphere(p,c,x,y,z,r,sx=1,sy=1,sz=1){const m=mesh(new THREE.SphereGeometry(r,10,8),c,p,x,y,z);m.scale.set(sx,sy,sz);return m;}
function cylinder(p,c,x,y,z,rt,rb,h,n=10){return mesh(new THREE.CylinderGeometry(rt,rb,h,n),c,p,x,y,z);}
function branch(p,a,b,r,c){const d=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));const m=cylinder(p,c,...new THREE.Vector3(...a).addScaledVector(d,.5).toArray(),r*.65,r,d.length(),7);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return m;}
function seeded(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
function roof(p,x,y,z,w,d,color='#343342') {
  const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
  const xs=[-w,-w*.74,0,w*.74,w],ys=[.3,.36,1.65,.36,.3],verts=[];
  for(let i=0;i<4;i++){const a=[xs[i],ys[i],-d],b=[xs[i+1],ys[i+1],-d],c=[xs[i+1],ys[i+1],d],e=[xs[i],ys[i],d];verts.push(...a,...c,...b,...a,...e,...c);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.computeVertexNormals();mesh(geo,color,g,0,0,0,{side:THREE.DoubleSide});
  for(const zz of [-d,d])for(let i=0;i<4;i++)branch(g,[xs[i],ys[i]+.03,zz],[xs[i+1],ys[i+1]+.03,zz],.08,'#ad8462');
  box(g,'#a47753',0,1.68,0,.16,.18,d*2+.7);
  for(let zz=-d;zz<=d;zz+=.5)for(let side of [-1,1])branch(g,[0,1.7,zz],[side*w,.32,zz],.018,'#565260');
  return g;
}
function lantern(parent,x,z,scale=1){const g=new THREE.Group();g.userData.assetFallback=true;g.position.set(x,0,z);g.scale.setScalar(scale);parent.add(g);box(g,'#858584',0,.15,0,.8,.3,.8);cylinder(g,'#9b9d94',0,.55,0,.21,.28,.7,6);box(g,'#888983',0,1.03,0,.7,.17,.7);box(g,'#f8cb83',0,1.35,0,.47,.52,.47);for(const xx of [-.29,.29])for(const zz of [-.29,.29])box(g,'#797e7b',xx,1.35,zz,.07,.6,.07);const hat=cylinder(g,'#666e70',0,1.73,0,.18,.62,.32,4);hat.rotation.y=Math.PI/4;sphere(g,'#858582',0,1.95,0,.1);return g;}
function torii(parent,z,scale=1){const g=new THREE.Group();g.userData.assetFallback=true;parent.add(g);g.position.set(0,0,z);g.scale.setScalar(scale);for(const x of [-3.2,3.2]){cylinder(g,'#bd4c43',x,2.9,0,.21,.3,5.8);cylinder(g,'#343942',x,.45,0,.31,.34,.9);box(g,'#963f3f',x,4.5,0,.48,.35,.6);}box(g,'#d96250',0,4.6,0,7.8,.4,.5);box(g,'#d26552',0,5.7,0,9,.42,.8);box(g,'#373a44',0,5.98,0,9.4,.18,.95);for(const x of [-4.5,4.5]){const end=box(g,'#373a44',x,6.08,0,1.2,.2,.95);end.rotation.z=x>0?.14:-.14;}box(g,'#b68a62',0,5.16,.3,.72,.96,.15);box(g,'#31434b',0,5.16,.4,.55,.77,.08);const rope=new THREE.CatmullRomCurve3([new THREE.Vector3(-3,4.42,.35),new THREE.Vector3(0,3.95,.35),new THREE.Vector3(3,4.42,.35)]);mesh(new THREE.TubeGeometry(rope,20,.05,5,false),'#dbc69e',g);for(const x of [-1.7,-.6,.6,1.7]){const paper=box(g,'#fff1d6',x,4.02+Math.abs(x)*.1,.36,.12,.52,.025);paper.rotation.z=.2;}return g;}
function building(parent,x,z,w=5,d=3,shrine=false){const g=new THREE.Group();g.userData.assetFallback=true;g.position.set(x,0,z);parent.add(g);box(g,'#8d8c82',0,.16,0,w*2+1,.32,d*2+1);box(g,'#9b7461',0,.44,0,w*2+.4,.25,d*2+.4);box(g,'#ded0b5',0,2.03,0,w*2,3,d*2);for(const xx of [-w,w])for(const zz of [-d,d])box(g,shrine?'#9a4945':'#71584e',xx,2.05,zz,.25,3.3,.25);for(const xx of [-w*.65,0,w*.65]){box(g,'#574a46',xx,1.9,d+.035,w*.47,2.6,.12);box(g,'#ead8b5',xx,1.9,d+.11,w*.42,2.44,.06);for(let yy=.9;yy<3.1;yy+=.33)box(g,'#a18468',xx,yy,d+.17,w*.43,.035,.035);for(let j=-1;j<=1;j++)box(g,'#9a7d66',xx+j*w*.12,1.9,d+.18,.035,2.45,.035);}
  box(g,shrine?'#ad5149':'#766051',0,3.44,0,w*2+.1,.26,d*2+.25);roof(g,0,3.5,0,w+1,d+.9);
  if(shrine){box(g,'#b8a18a',0,.13,d+1.25,3,.26,1.6);box(g,'#c6b49b',0,.07,d+2.1,3.5,.14,.8);box(g,'#8f5944',0,.8,d+1.4,1.75,1,.85);for(let i=-4;i<=4;i++)box(g,'#bd8d60',i*.18,1.32,d+1.4,.08,.06,.8);branch(g,[0,3.5,d+1.2],[0,1.4,d+1.2],.065,'#d0bd93');sphere(g,'#c9ab70',0,1.45,d+1.2,.14);}
  else{const awning=box(g,'#ca9d87',0,2.7,d+1.2,w*2+.6,.13,2);awning.rotation.x=.12;for(const xx of [-w,w])box(g,'#725747',xx,1.4,d+2,.12,2.8,.12);for(let j=-2;j<=2;j++){const curtain=box(g,j%2?'#e1cab0':'#b57379',j*w*.36,2.38,d+.65,w*.35,.65,.06);curtain.rotation.x=.1;}}
  return g;
}

function batchScenery(world){
 world.updateMatrixWorld(true);const groups=new Map(),removed=[];
 world.traverse(m=>{let ancestor=m;while(ancestor&&ancestor!==world){if(ancestor.userData.assetFallback)return;ancestor=ancestor.parent;}if(!m.isMesh||m.isInstancedMesh||Array.isArray(m.material)||m.material.transparent)return;const key=m.material;let list=groups.get(key);if(!list)groups.set(key,list=[]);const geometry=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();geometry.applyMatrix4(new THREE.Matrix4().copy(world.matrixWorld).invert().multiply(m.matrixWorld));list.push(geometry);removed.push(m);});
 for(const [material,list]of groups){const geo=new THREE.BufferGeometry();for(const name of ['position','normal','uv']){const size=name==='uv'?2:3,total=list.reduce((n,g)=>n+g.attributes.position.count*size,0),data=new Float32Array(total);let offset=0;for(const g of list){const count=g.attributes.position.count*size;if(g.attributes[name])data.set(g.attributes[name].array,offset);offset+=count;}geo.setAttribute(name,new THREE.BufferAttribute(data,size));}geo.computeBoundingSphere();const combined=new THREE.Mesh(geo,material);world.add(combined);for(const g of list)g.dispose();}
 for(const m of removed){m.removeFromParent();m.geometry.dispose();}
}

export function buildWorld(scene,importedArt=true){
  const random=seeded(103);const world=new THREE.Group();scene.add(world);
  scene.fog=new THREE.FogExp2('#bab0c6',.0095);
  const sky=new THREE.Mesh(new THREE.SphereGeometry(250,24,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{top:{value:new THREE.Color('#69758e')},bottom:{value:new THREE.Color('#e8b8b2')}},vertexShader:'varying vec3 v; void main(){v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'varying vec3 v; uniform vec3 top; uniform vec3 bottom;void main(){float h=normalize(v).y;gl_FragColor=vec4(mix(bottom,top,smoothstep(-0.08,0.65,h)),1.0);}'}));scene.add(sky);
  scene.add(new THREE.HemisphereLight('#f4dfea','#6d887b',2.4));const sun=new THREE.DirectionalLight('#ffe0bb',3.3);sun.position.set(-18,35,10);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-38;sun.shadow.camera.right=38;sun.shadow.camera.top=38;sun.shadow.camera.bottom=-38;sun.shadow.camera.far=100;sun.shadow.normalBias=.05;sun.shadow.bias=-.00015;scene.add(sun);
  const rim=new THREE.DirectionalLight('#b6b9ff',1.1);rim.position.set(10,8,-15);scene.add(rim);
  cylinder(world,'#738c80',0,-1.1,0,33,31,2.1,80);cylinder(world,'#565f64',0,-3,0,31,25,3,40);
  const ground=cylinder(world,'#8eaa94',0,-.06,0,32.9,32.9,.08,90);ground.receiveShadow=true;
  const ocean=mesh(new THREE.PlaneGeometry(1000,1000),'#8eafb4',world,0,-3.8,0,{roughness:.35,metalness:.15});ocean.rotation.x=-Math.PI/2;
  for(let i=0;i<18;i++){const ang=i/18*Math.PI*2,dist=90+random()*70;const m=mesh(new THREE.ConeGeometry(22+random()*20,25+random()*45,5),'#84909d',world,Math.sin(ang)*dist,1,Math.cos(ang)*dist);m.rotation.y=random()*5;}
  // Warm gravel path, stone edges, and an irregular courtyard.
  box(world,'#cec4b3',0,.008,-.5,6,.025,43);box(world,'#c2bdab',5,.01,-7,22,.026,3.2);
  for(let i=0;i<34;i++)for(const side of [-1,1])box(world,'#a8a99e',side*3.15,.07,-20+i*1.2,.27,.15,.85);
  for(let i=0;i<200;i++){const x=(random()-.5)*5.5,z=(random()-.5)*40;const tile=box(world,i%3?'#bcb7a9':'#d9cdbb',x,.028,z,.3+random()*.6,.022,.25+random()*.5);tile.rotation.y=random();tile.receiveShadow=true;tile.castShadow=false;}
  const fallbackBuildings=[building(world,0,-24,5.4,3.25,true),building(world,19,-8,4,3.2,false),building(world,-20,-16,3.1,2.7,false)],fallbackTorii=[torii(world,15,1),torii(world,-10,.65)],fallbackLanterns=[];
  for(const z of [-16,-7,3,12,22])for(const x of [-4.5,4.5])fallbackLanterns.push({root:lantern(world,x,z,.75),x,z});
  // A shallow reflective pond and footbridge.
  const pond=mesh(new THREE.CircleGeometry(4.6,48),'#75aca9',world,-13,.032,2,{roughness:.22,metalness:.35});pond.rotation.x=-Math.PI/2;pond.scale.set(1.2,1,1);
  for(let i=0;i<20;i++){const t=i/20*Math.PI*2;sphere(world,i%2?'#979b91':'#7b8c83',-13+Math.cos(t)*5.4,.15,2+Math.sin(t)*4.5,.4+random()*.4,1.3,.65,1);}
  const ripples=[];for(let i=0;i<5;i++){const r=mesh(new THREE.RingGeometry(.6+i*.4,.617+i*.4,48),'#c8e4da',world,-13,.045,2,{transparent:true,opacity:.25,side:THREE.DoubleSide});r.rotation.x=-Math.PI/2;r.scale.x=1.2;r.castShadow=false;ripples.push(r);}
  const stream=box(world,'#77aba9',-9,.027,10,2,.025,9);stream.receiveShadow=false;
  for(let i=-5;i<=5;i++){const x=-9+i*.38;const y=.12+Math.sin((i+5)/10*Math.PI)*.25;box(world,'#9d6b58',x,y,10,.34,.16,2.6);}
  for(const z of [8.6,11.4]){for(const x of [-11,-10,-9,-8,-7]){box(world,'#a65148',x,.65,z,.1,1.3,.1);}box(world,'#a65148',-9,1.1,z,4.25,.13,.12);}
  // Tea garden furniture.
  for(const z of [-2,1]){box(world,'#6b5d53',18,.4,z,3,.17,.65);box(world,'#b27678',18,.52,z,3,.08,.67);for(const x of [16.9,19.1])box(world,'#66574e',x,.2,z,.12,.4,.45);}
  const umbrella=new THREE.Group();umbrella.position.set(17,0,1);world.add(umbrella);cylinder(umbrella,'#866653',0,1.8,0,.05,.05,3.6);const u=cylinder(umbrella,'#cc8190',0,3.1,0,.12,2.2,.75,12);u.material=mat('#cc8190',{side:THREE.DoubleSide});for(let i=0;i<12;i++){let t=i*Math.PI/6;branch(umbrella,[0,3.49,0],[Math.sin(t)*2.18,2.72,Math.cos(t)*2.18],.02,'#d8aa9b');}
  // Blossoms share an instanced mesh to keep the village lightweight.
  const blossomColors=['#f4c2cd','#edb0c2','#e7a8bd','#ffd5d6'];const blossoms=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),mat('#f4bdce',{roughness:1}),TREES.length*14);const dummy=new THREE.Object3D();let bi=0;
  for(const [x,z,s]of TREES){const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(s);world.add(g);branch(g,[0,0,0],[.15,3.5,.1],.3,'#6e5756');for(let k=0;k<5;k++){const t=k/5*Math.PI*2,xx=Math.sin(t)*(1.2+random()),zz=Math.cos(t)*(1.2+random());branch(g,[.1,2,0],[xx,4+random()*.7,zz],.14,'#775b59');}for(let j=0;j<14;j++){const t=random()*Math.PI*2,r=Math.sqrt(random())*2.6;dummy.position.set(x+Math.sin(t)*r*s,(3.7+random()*1.3)*s,z+Math.cos(t)*r*s);dummy.scale.set((1.25+random()*.65)*s,(.7+random()*.45)*s,(1.1+random()*.7)*s);dummy.rotation.set(random(),random(),0);dummy.updateMatrix();blossoms.setMatrixAt(bi,dummy.matrix);blossoms.setColorAt(bi,new THREE.Color(blossomColors[j%4]));bi++;}}
  world.add(blossoms);blossoms.castShadow=true;blossoms.receiveShadow=true;
  const grasses=new THREE.InstancedMesh(new THREE.ConeGeometry(.15,.55,3),mat('#73957c',{side:THREE.DoubleSide}),450);
  for(let i=0;i<450;i++){let x,z;do{x=(random()-.5)*62;z=(random()-.5)*62;}while(x*x+z*z>1000||Math.abs(x)<3.6);dummy.position.set(x,.13,z);dummy.scale.setScalar(.5+random());dummy.rotation.set(0,random()*6.28,(random()-.5)*.3);dummy.updateMatrix();grasses.setMatrixAt(i,dummy.matrix);}world.add(grasses);
  for(let i=0;i<32;i++){const t=random()*6.28,r=30+random()*2;sphere(world,'#8d958b',Math.sin(t)*r,-.05,Math.cos(t)*r,.4+random()*.6,1.5,.6,1);}
  // Original free ornament geometry, merged into the scenery batches below.
  for(const [x,z,w]of [[0,-24,5.4],[19,-8,4],[-20,-16,3.1]]){for(const side of [-1,1]){const g=new THREE.Group();g.position.set(x+side*(w+.35),0,z+3.1);world.add(g);for(let k=0;k<5;k++)box(g,'#a78d6a',0,.65+k*.34,0,.12,.15,1.1);box(g,'#725b4b',0,1.2,0,.11,2.3,.12);}for(let k=-4;k<=4;k++)box(world,'#e5c891',x+k*w*.19,3.15,z+3.24,.04,.18,.06);}
  // Wind-carried petals.
  const petals=new THREE.InstancedMesh(new THREE.CircleGeometry(.055,5),mat('#ffd7e2',{side:THREE.DoubleSide,transparent:true,opacity:.8}),180);const pd=Array.from({length:180},()=>({x:(random()-.5)*60,y:random()*10+.5,z:(random()-.5)*60,s:random()*6.28}));world.add(petals);
  const moon=sphere(scene,'#ffe4d4',-60,38,-105,5);moon.material=new THREE.MeshBasicMaterial({color:'#ffe5d3',fog:false});
  for(const root of [...fallbackBuildings,...fallbackTorii,...fallbackLanterns.map(l=>l.root)]){if(root){if(importedArt)batchScenery(root);else root.userData.assetFallback=false;}}
  batchScenery(world);
  return {root:world,fallbackBuildings,fallbackTorii,fallbackLanterns,update(t,dt){for(let i=0;i<pd.length;i++){const p=pd[i];p.x+=dt*.38;p.y-=dt*.25;p.z+=Math.sin(t*.4+p.s)*dt*.2;if(p.y<.1){p.y=9;p.x=(random()-.5)*60;p.z=(random()-.5)*60;}dummy.position.set(p.x+Math.sin(t+p.s)*.25,p.y,p.z);dummy.rotation.set(t+p.s,p.s,t*.5);dummy.scale.setScalar(.7+Math.sin(p.s)**2);dummy.updateMatrix();petals.setMatrixAt(i,dummy.matrix);}petals.instanceMatrix.needsUpdate=true;ripples.forEach((r,i)=>{r.material.opacity=.1+Math.sin(t+i)*.08;});}};
}
function faceTexture(color){const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;const c=canvas.getContext('2d');c.clearRect(0,0,256,256);for(const x of [77,179]){c.fillStyle='#fff7f4';c.beginPath();c.ellipse(x,114,30,21,0,0,Math.PI*2);c.fill();c.fillStyle=color;c.beginPath();c.ellipse(x,115,13,21,0,0,Math.PI*2);c.fill();c.fillStyle='#352936';c.beginPath();c.ellipse(x,116,6,15,0,0,Math.PI*2);c.fill();c.fillStyle='white';c.beginPath();c.arc(x+5,107,5,0,Math.PI*2);c.fill();c.strokeStyle='#42303c';c.lineWidth=5;c.beginPath();c.moveTo(x-29,107);c.quadraticCurveTo(x,85,x+29,107);c.stroke();c.lineWidth=2;c.beginPath();c.moveTo(x-23,80);c.quadraticCurveTo(x,72,x+20,79);c.stroke();}c.fillStyle='#e997a0';c.globalAlpha=.42;for(const x of [55,201]){c.beginPath();c.ellipse(x,153,20,8,0,0,Math.PI*2);c.fill();}c.globalAlpha=1;c.strokeStyle='#b96579';c.lineWidth=3;c.beginPath();c.moveTo(115,176);c.quadraticCurveTo(128,183,141,176);c.stroke();const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;return tex;}
export function makeCharacter(profile,scene){
  const style=profile.style||profile.id;
  const root=new THREE.Group();root.position.set(profile.x,0,profile.z);scene.add(root);const body=new THREE.Group();root.add(body);
  const skin='#f3d8c9',hair=profile.hair,clothes=profile.outfit,accent=profile.accent;
  // Proportioned, articulated original anime figurine: no external character assets.
  cylinder(body,clothes,0,1.14,0,.185,.145,.47,12);const chest=sphere(body,clothes,0,1.24,.005,.2,1,.9,.8);cylinder(body,accent,0,.92,0,.18,.18,.14,12);
  const skirt=cylinder(body,clothes,0,.73,0,.18,.35,.43,16);for(let i=0;i<12;i++){const t=i/12*Math.PI*2;branch(body,[Math.sin(t)*.19,.91,Math.cos(t)*.19],[Math.sin(t)*.34,.53,Math.cos(t)*.34],.008,accent);}
  cylinder(body,skin,0,1.43,0,.065,.07,.14);const collar1=box(body,accent,-.05,1.32,.14,.12,.27,.045);collar1.rotation.z=.42;const collar2=box(body,accent,.05,1.32,.15,.11,.27,.04);collar2.rotation.z=-.42;
  box(body,'#eac19a',0,.93,.19,.25,.12,.07);sphere(body,accent,0,.93,-.21,.12,1.7,.65,.6);
  const head=new THREE.Group();head.position.y=1.64;body.add(head);sphere(head,skin,0,0,0,.23,.86,1.04,.85);
  const face=new THREE.Mesh(new THREE.PlaneGeometry(.365,.36),new THREE.MeshBasicMaterial({map:faceTexture(profile.color),transparent:true,depthWrite:false}));face.position.set(0,-.01,.186);head.add(face);
  const cap=mesh(new THREE.SphereGeometry(.239,16,12,0,Math.PI*2,0,Math.PI*.55),hair,head,0,.025,-.025);cap.scale.set(.92,1,.94);
  for(let i=0;i<7;i++){const lock=cylinder(head,hair,(i-3)*.054,.06,.146,.04,.006,.25+Math.sin(i)*.03,5);lock.rotation.z=(i-3)*-.12;}
  for(const side of [-1,1]){const lock=sphere(head,hair,side*.186,-.12,-.015,.11,.52,2.3,1);lock.rotation.z=-side*.12;sphere(head,skin,side*.197,-.02,0,.045,.5,1,.65);}
  if(style==='koharu'){for(const side of [-1,1]){sphere(head,hair,side*.2,-.25,-.1,.1,.6,2.9,.7);const ribbon=box(head,clothes,side*.21,.14,-.04,.19,.09,.13);ribbon.rotation.z=side*.4;}box(body,accent,0,.68,.23,.22,.38,.04);}
  if(style==='rin'){const pony=sphere(head,hair,0,-.15,-.23,.14,.75,2.8,.6);pony.rotation.x=-.35;cylinder(head,accent,0,.01,-.24,.11,.1,.07);const sword=new THREE.Group();sword.position.set(-.27,.88,0);sword.rotation.z=-.45;body.add(sword);box(sword,'#343445',0,-.36,0,.065,.95,.07);box(sword,'#b8a575',0,.11,0,.2,.035,.13);box(sword,'#574968',0,.25,0,.06,.25,.06);}
  if(style==='yuzu'){for(const side of [-1,1]){sphere(head,hair,side*.21,.07,-.1,.115);box(head,accent,side*.21,.13,.015,.16,.055,.07);}box(body,accent,0,.74,.255,.31,.37,.045);}
  if(style==='mizuki'){sphere(head,hair,0,-.15,-.12,.2,1,2.1,.55);sphere(head,accent,.19,.12,.09,.045);const cape=cylinder(body,clothes,0,1.02,-.08,.18,.32,.52,10);cape.scale.z=.55;box(body,'#d9cbb0',.27,.8,.02,.15,.26,.2);}
  const arms=[],legs=[];
  for(const side of [-1,1]){
    const arm=new THREE.Group();arm.position.set(side*.225,1.29,0);body.add(arm);const sleeve=cylinder(arm,clothes,side*.035,-.18,0,.09,.14,.36,8);sleeve.rotation.z=side*.13;cylinder(arm,skin,side*.07,-.4,.015,.047,.04,.21,8);sphere(arm,skin,side*.075,-.52,.02,.05,.8,1.2,.7);arms.push(arm);
    const leg=new THREE.Group();leg.position.set(side*.115,.65,0);body.add(leg);cylinder(leg,skin,0,-.15,0,.066,.055,.3,8);cylinder(leg,profile.id==='rin'?'#3b344a':'#e4d7db',0,-.4,0,.055,.045,.27,8);box(leg,'#55434b',0,-.59,.045,.115,.13,.23);legs.push(leg);
  }
  const ring=new THREE.Mesh(new THREE.RingGeometry(.37,.41,48),new THREE.MeshBasicMaterial({color:'#ffe0b4',transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.025;root.add(ring);ring.visible=false;
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(.28,24),new THREE.MeshBasicMaterial({color:'#3f3d52',transparent:true,opacity:.17,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.016;root.add(shadow);
  const distant=new THREE.Group();root.add(distant);cylinder(distant,clothes,0,.96,0,.17,.3,.8,5);sphere(distant,hair,0,1.64,0,.23);distant.visible=false;
  let phase=0;
  return {root,ring,body,profile,setDetail(far){body.visible=!far&&!this.sampleActive&&!this.artActive;if(this.art)this.art.visible=!far&&!!this.artActive;distant.visible=far;if(this.sample)this.sample.visible=!far&&!!this.sampleActive;},update(a,t,dt,you){if(this.artActive)this.artUpdate?.(a,t,dt);if(this.sampleMixer&&this.sampleActive){this.sampleMixer.timeScale=a.moving?1:0;this.sampleMixer.update(dt);}phase+=dt*(a.moving?9:1);const swing=a.moving?Math.sin(phase)*.48:Math.sin(t*1.3)*.015;legs[0].rotation.x=swing;legs[1].rotation.x=-swing;arms[0].rotation.x=-swing*.7;arms[1].rotation.x=swing*.7;arms[0].rotation.z=-.08;arms[1].rotation.z=.08;if(a.wave){arms[1].rotation.z=-2.5+Math.sin(t*8)*.22;arms[1].rotation.x=-.2;}body.position.y=a.moving?Math.abs(Math.sin(phase))*.025:Math.sin(t*2)*.008;head.rotation.z=Math.sin(t*.7+profile.age)*.025;ring.visible=you;ring.material.opacity=.6+Math.sin(t*3)*.2;shadow.scale.setScalar(1-Math.min(a.y*.2,.5));}};
}
