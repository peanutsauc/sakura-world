import test from 'node:test';
import assert from 'node:assert/strict';
import {inviteAddress} from '../public/sharing.js';
const local=new URL('http://localhost:4173/#host=secret');
const info={addresses:['192.168.1.2'],port:4173};
test('a local host shares the active public tunnel without internal port or host token',()=>{
  assert.equal(inviteAddress(local,info,{url:'https://four-random-words-here.trycloudflare.com',port:4173},'ABC123'),'https://four-random-words-here.trycloudflare.com/?room=ABC123');
});
test('a public visitor shares the public origin, not the internal server port',()=>{
  const location=new URL('https://four-random-words-here.trycloudflare.com/?room=OLD');
  assert.equal(inviteAddress(location,info,null,'ABC123'),'https://four-random-words-here.trycloudflare.com/?room=ABC123');
});
test('missing, stale or invalid tunnel metadata falls back to the LAN address',()=>{
  for(const link of [null,{url:'https://four-random-words-here.trycloudflare.com',port:9999},{url:'https://api.trycloudflare.com',port:4173},{url:'javascript:alert(1)',port:4173}])assert.equal(inviteAddress(local,info,link,'ABC123'),'http://192.168.1.2:4173/?room=ABC123');
});
