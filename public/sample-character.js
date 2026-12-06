import {THREE} from './scene.js';
// Optional compatibility sample; the production anime characters remain the default.
export async function toggleSample(character,enabled){
 if(!character)return;
 if(enabled&&!character.sample){
  const {GLTFLoader}=await import('https://cdn.jsdelivr.net/npm/three@0.182.0/examples/jsm/loaders/GLTFLoader.js/+esm');
  const manager=new THREE.LoadingManager();manager.setURLModifier(url=>url.startsWith('blob:')?'/assets/CesiumMan-texture.jpg':url);
  const gltf=await new GLTFLoader(manager).loadAsync('/assets/CesiumMan.glb');
  const bounds=new THREE.Box3().setFromObject(gltf.scene),size=bounds.getSize(new THREE.Vector3()),scale=1.9/size.y;
  const group=new THREE.Group();gltf.scene.scale.setScalar(scale);gltf.scene.position.y=-bounds.min.y*scale;group.add(gltf.scene);character.root.add(group);character.sample=group;character.sampleMixer=new THREE.AnimationMixer(gltf.scene);if(gltf.animations[0])character.sampleMixer.clipAction(gltf.animations[0]).play();
  group.traverse(m=>{if(m.isMesh){m.castShadow=false;m.receiveShadow=false;}});
 }
 character.sampleActive=enabled;if(character.sample)character.sample.visible=enabled;
 character.body.visible=!enabled;
}
