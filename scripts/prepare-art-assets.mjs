// Offline asset preparation. Inputs are independently downloaded CC0 source files.
// Usage: node scripts/prepare-art-assets.mjs /path/Sendagaya_Shibu.vrm /path/hanamori-village-kit
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const [avatar,village]=process.argv.slice(2);if(!avatar||!village)throw Error('Provide the VRoid VRM file and extracted Hanamori directory');
const root=path.resolve('public/assets/art');mkdirSync(root,{recursive:true});mkdirSync(path.join(root,'textures'),{recursive:true});
const manifest={version:1,character:null,environment:{},textureLimit:512};
function convert(file,name,character=false){
 const bytes=readFileSync(file);if(bytes.toString('ascii',0,4)!=='glTF')throw Error('Not a GLB: '+file);
 const jsonLength=bytes.readUInt32LE(12),j=JSON.parse(bytes.subarray(20,20+jsonLength).toString()),bin=bytes.subarray(28+jsonLength);
 const meta=j.extensions?.VRM?.meta;if(character&&meta?.licenseName!=='CC0')throw Error('Expected CC0 VRoid metadata');
 const bones=character?Object.fromEntries(j.extensions.VRM.humanoid.humanBones.map(b=>[b.bone,j.nodes[b.node].name])):null;
 const usedTextures=new Set();function visit(v){if(!v||typeof v!=='object')return;for(const [k,x]of Object.entries(v)){if(k.endsWith('Texture')&&x&&Number.isInteger(x.index))usedTextures.add(x.index);else visit(x);}}
 visit(j.materials);const texIndices=[...usedTextures].sort((a,b)=>a-b),texMap=new Map(texIndices.map((v,i)=>[v,i])),imageIndices=[...new Set(texIndices.map(i=>j.textures[i].source))],imageMap=new Map(imageIndices.map((v,i)=>[v,i]));
 function rewrite(v){if(!v||typeof v!=='object')return;for(const [k,x]of Object.entries(v)){if(k.endsWith('Texture')&&x&&Number.isInteger(x.index))x.index=texMap.get(x.index);else rewrite(x);}}rewrite(j.materials);
 const imageViews=new Set((j.images||[]).filter(im=>im.bufferView!==undefined).map(im=>im.bufferView));
 const images=imageIndices.map(i=>{const im=j.images[i],v=j.bufferViews[im.bufferView],data=bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength),hash=createHash('sha256').update(data).digest('hex').slice(0,16),filename=hash+(im.mimeType==='image/jpeg'?'.jpg':'.png');writeFileSync(path.join(root,'textures',filename),data);return {uri:'textures/'+filename};});
 j.textures=texIndices.map(i=>({...j.textures[i],source:imageMap.get(j.textures[i].source)}));j.images=images;
 const map=new Map(),views=[],chunks=[];let offset=0;
 j.bufferViews.forEach((v,i)=>{if(imageViews.has(i))return;const data=bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength),pad=Buffer.alloc((4-data.length%4)%4);map.set(i,views.length);views.push({...v,buffer:0,byteOffset:offset});chunks.push(data,pad);offset+=data.length+pad.length;});
 for(const a of j.accessors){if(a.bufferView!==undefined)a.bufferView=map.get(a.bufferView);if(a.sparse){a.sparse.indices.bufferView=map.get(a.sparse.indices.bufferView);a.sparse.values.bufferView=map.get(a.sparse.values.bufferView);}}
 j.bufferViews=views;j.buffers=[{byteLength:offset}];if(j.extensions){delete j.extensions.VRM;if(!Object.keys(j.extensions).length)delete j.extensions;}
 j.extensionsUsed=(j.extensionsUsed||[]).filter(x=>x!=='VRM');j.extensionsRequired=(j.extensionsRequired||[]).filter(x=>x!=='VRM');
 for(const m of j.materials){m.extensions={...m.extensions,KHR_materials_unlit:{}};if(m.pbrMetallicRoughness)m.pbrMetallicRoughness.metallicFactor=0;}
 if(!j.extensionsUsed.includes('KHR_materials_unlit'))j.extensionsUsed.push('KHR_materials_unlit');
 const triangles=j.meshes.reduce((n,m)=>n+m.primitives.reduce((a,p)=>a+(j.accessors[p.indices]?.count||j.accessors[p.attributes.POSITION].count)/3,0),0);
 j.extras={...j.extras,sakura:{sourceLicense:'CC0-1.0',bones,triangles}};
 const raw=Buffer.from(JSON.stringify(j)),json=Buffer.concat([raw,Buffer.alloc((4-raw.length%4)%4,32)]),binary=Buffer.concat(chunks),header=Buffer.alloc(20),bh=Buffer.alloc(8);
 header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+binary.length,8);header.writeUInt32LE(json.length,12);header.writeUInt32LE(0x4e4f534a,16);bh.writeUInt32LE(binary.length);bh.writeUInt32LE(0x004e4942,4);
 writeFileSync(path.join(root,name+'.glb'),Buffer.concat([header,json,bh,binary]));return {url:'/assets/art/'+name+'.glb',triangles,bones};
}
manifest.character=convert(avatar,'shibu',true);
for(const name of ['shrine','tea_house','machiya','torii_large','torii_small','stone_lantern','fox_statue','sake_barrel','notice_board','bamboo_fence','wisteria','sakura'])manifest.environment[name]=convert(path.join(village,'Godot/assets/hana_'+name+'.glb'),name);
writeFileSync(path.join(root,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({characterTriangles:manifest.character.triangles,environmentAssets:Object.keys(manifest.environment).length,environmentTriangles:Object.values(manifest.environment).reduce((n,a)=>n+a.triangles,0)}));
