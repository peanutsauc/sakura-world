import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../public',import.meta.url));
test('imported art manifest resolves local geometry and textures within the public folder',()=>{
 const manifest=JSON.parse(readFileSync(path.join(root,'assets/art/manifest.json'),'utf8'));assert.equal(manifest.character.triangles,34395);assert.equal(Object.keys(manifest.environment).length,12);
 for(const item of [manifest.character,...Object.values(manifest.environment)]){
  const file=path.join(root,item.url),b=readFileSync(file);assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(8),b.length);
  const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());assert.equal(j.extras.sakura.sourceLicense,'CC0-1.0');
  assert.equal(j.extensions?.VRM,undefined);
  for(const im of j.images){assert.ok(!im.uri.includes('..')&&!/^https?:/.test(im.uri));assert.ok(existsSync(path.join(path.dirname(file),im.uri)));}
  for(const v of j.bufferViews)assert.ok(v.byteOffset+v.byteLength<=j.buffers[0].byteLength);
 }
 assert.ok(manifest.character.bones.leftUpperArm);assert.ok(existsSync(path.join(root,'assets/art/Hanamori-LICENSE.txt')));
});
