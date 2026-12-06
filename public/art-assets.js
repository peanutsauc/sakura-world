import {THREE} from './scene.js';
let loaderPromise,manifestPromise;
export const getArtManifest=()=>manifestPromise??=fetch('/assets/art/manifest.json').then(r=>{if(!r.ok)throw Error('Art manifest unavailable');return r.json();});
async function loader(){return loaderPromise??=import('https://cdn.jsdelivr.net/npm/three@0.182.0/examples/jsm/loaders/GLTFLoader.js/+esm').then(({GLTFLoader})=>new GLTFLoader());}
const cache=new Map();
async function asset(url){if(!cache.has(url))cache.set(url,loader().then(l=>l.loadAsync(url)));return cache.get(url);}
function tune(root){root.traverse(m=>{if(!m.isMesh)return;m.castShadow=false;m.receiveShadow=false;for(const mat of Array.isArray(m.material)?m.material:[m.material]){mat.toneMapped=false;if(mat.transparent)mat.depthWrite=false;if(mat.map){mat.map.anisotropy=1;}}});}
function fit(root,x,z,width,depth,stretch=false){const b=new THREE.Box3().setFromObject(root),size=b.getSize(new THREE.Vector3()),center=b.getCenter(new THREE.Vector3()),scale=Math.min(width/size.x,depth/size.z);const sx=stretch?width/size.x:scale,sz=stretch?depth/size.z:scale;root.scale.multiply(new THREE.Vector3(sx,scale,sz));root.position.set(x-center.x*sx,-b.min.y*scale,z-center.z*sz);return root;}
export async function loadScenery(scene,world){
 const manifest=await getArtManifest();let count=0;
 const add=async(name,x,z,w,d,fallback)=>{const gltf=await asset(manifest.environment[name].url),root=fit(gltf.scene.clone(true),x,z,w,d,['shrine','tea_house','machiya'].includes(name));tune(root);world.root.add(root);if(fallback)fallback.visible=false;count++;return root;};
 // Load and replace one piece at a time; failed pieces retain their original geometry.
 const jobs=[['shrine',0,-24,10.8,6.5,world.fallbackBuildings[0]],['tea_house',19,-8,8,6.4,world.fallbackBuildings[1]],['machiya',-20,-16,6.2,5.4,world.fallbackBuildings[2]],['torii_large',0,15,9.4,2,world.fallbackTorii[0]],['torii_small',0,-10,6.1,1.3,world.fallbackTorii[1]]];
 const results=await Promise.allSettled(jobs.map(args=>add(...args)));
 const props=[['fox_statue',-3.8,-18,1,1],['fox_statue',3.8,-18,1,1],['sake_barrel',15,-3,1.2,1.2],['notice_board',7,11,1.4,.6],['wisteria',22,-2,3,3],['sakura',25,-13,4,4]];
 await Promise.allSettled(props.map(args=>add(...args)));
 await Promise.allSettled(world.fallbackLanterns.map(({root,x,z})=>add('stone_lantern',x,z,.85,.85,root)));
 if(results.every(r=>r.status==='rejected'))throw Error('Scenery assets failed to load');return count;
}
export async function loadAvatar(character){
 if(!character)return;const manifest=await getArtManifest(),gltf=await asset(manifest.character.url),root=gltf.scene;
 if(character.art)return;const bounds=new THREE.Box3().setFromObject(root),size=bounds.getSize(new THREE.Vector3()),scale=1.9/size.y;
 const group=new THREE.Group();group.add(root);root.scale.setScalar(scale);root.position.y=-bounds.min.y*scale;group.rotation.y=Math.PI;tune(group);
 const bones=Object.fromEntries(Object.entries(manifest.character.bones).map(([k,n])=>[k,root.getObjectByName(n)]));
 const rotate=(name,axis,value)=>{if(bones[name])bones[name].rotation[axis]=value;};
 rotate('leftUpperArm','z',1.3);rotate('rightUpperArm','z',-1.3);
 character.root.add(group);character.art=group;character.artActive=true;
 character.artUpdate=(a,t)=>{const s=a.moving?Math.sin(t*9)*.38:0;rotate('leftUpperLeg','x',s);rotate('rightUpperLeg','x',-s);rotate('leftLowerLeg','x',Math.max(0,-s)*.5);rotate('rightLowerLeg','x',Math.max(0,s)*.5);rotate('leftUpperArm','x',-s*.6);rotate('rightUpperArm','x',s*.6);rotate('rightUpperArm','z',a.wave?-.3+Math.sin(t*8)*.18:-1.3);rotate('head','y',Math.sin(t*.7)*.025);group.position.y=a.moving?Math.abs(Math.sin(t*9))*.018:0;};
 return manifest.character.triangles;
}
