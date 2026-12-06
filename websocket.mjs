// Minimal RFC 6455 transport for this game's small JSON messages.
// Uses only Node built-ins; validates masking, control frames, sizes, and UTF-8.
import {EventEmitter} from 'node:events';
import {createHash} from 'node:crypto';
const decoder=new TextDecoder('utf-8',{fatal:true});
export class WebSocket extends EventEmitter {
  static OPEN=1;
  constructor(socket,maxPayload=16384){
    super();this.socket=socket;this.readyState=1;this.buffer=Buffer.alloc(0);this.parts=[];this.partBytes=0;this.maxPayload=maxPayload;this.fragmented=false;this.alive=true;
    socket.setNoDelay(true);socket.on('data',data=>this.consume(data));socket.on('error',e=>this.emit('error',e));socket.on('close',()=>{this.readyState=3;this.emit('close');});
  }
  get bufferedAmount(){return this.socket.writableLength;}
  frame(op,data){if(this.socket.destroyed)return;const payload=Buffer.isBuffer(data)?data:Buffer.from(data);let header;if(payload.length<126){header=Buffer.from([0x80|op,payload.length]);}else if(payload.length<65536){header=Buffer.alloc(4);header[0]=0x80|op;header[1]=126;header.writeUInt16BE(payload.length,2);}else{header=Buffer.alloc(10);header[0]=0x80|op;header[1]=127;header.writeBigUInt64BE(BigInt(payload.length),2);}this.socket.write(Buffer.concat([header,payload]));}
  send(data){if(this.readyState===1)this.frame(1,data);}
  ping(){if(this.readyState===1)this.frame(9,Buffer.alloc(0));}
  close(code=1000,reason=''){if(this.readyState!==1)return;const data=Buffer.from(String(reason));const b=Buffer.alloc(2+Math.min(100,data.length));b.writeUInt16BE(code);data.copy(b,2,0,b.length-2);this.frame(8,b);this.readyState=2;this.socket.end();setTimeout(()=>this.socket.destroy(),1000).unref();}
  consume(data){
    this.buffer=Buffer.concat([this.buffer,data]);
    while(this.buffer.length>=2){
      const b=this.buffer,fin=!!(b[0]&128),op=b[0]&15,masked=!!(b[1]&128);let len=b[1]&127,offset=2;
      if((b[0]&112)||!masked||![0,1,8,9,10].includes(op)){this.close(1002,'Invalid frame');return;}
      if(len===126){if(b.length<4)return;len=b.readUInt16BE(2);offset=4;}else if(len===127){if(b.length<10)return;const n=b.readBigUInt64BE(2);if(n>BigInt(this.maxPayload)){this.close(1009,'Too large');return;}len=Number(n);offset=10;}
      if(op>=8&&(!fin||len>125)){this.close(1002,'Invalid control frame');return;}
      if(len>this.maxPayload||(op<8&&this.partBytes+len>this.maxPayload)){this.close(1009,'Too large');return;}
      if(b.length<offset+4+len)return;const mask=b.subarray(offset,offset+4),payload=Buffer.from(b.subarray(offset+4,offset+4+len));for(let i=0;i<len;i++)payload[i]^=mask[i%4];this.buffer=b.subarray(offset+4+len);
      if(op===8){if(len===1){this.close(1002);return;}this.close();return;}if(op===9){this.frame(10,payload);continue;}if(op===10){this.alive=true;continue;}
      if(op===1){if(this.fragmented){this.close(1002);return;}this.fragmented=!fin;}else if(!this.fragmented){this.close(1002);return;}
      this.parts.push(payload);this.partBytes+=len;if(fin){const complete=Buffer.concat(this.parts);try{decoder.decode(complete);}catch{this.close(1007);return;}this.parts=[];this.partBytes=0;this.fragmented=false;this.emit('message',complete);}
    }
  }
}
export class WebSocketServer extends EventEmitter {
  constructor(options={}){super();this.options=options;this.clients=new Set();this.heartbeat=setInterval(()=>{for(const c of this.clients){if(!c.alive){c.socket.destroy();continue;}c.alive=false;c.ping();}},30000);this.heartbeat.unref();}
  handleUpgrade(req,socket,head,done){
    const key=req.headers['sec-websocket-key'];if(req.method!=='GET'||req.headers.upgrade?.toLowerCase()!=='websocket'||req.headers['sec-websocket-version']!=='13'||typeof key!=='string'||Buffer.from(key,'base64').length!==16){socket.destroy();return;}
    const accept=createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n');
    const ws=new WebSocket(socket,this.options.maxPayload);this.clients.add(ws);ws.on('close',()=>this.clients.delete(ws));done(ws);if(head.length)ws.consume(head);
  }
  close(){clearInterval(this.heartbeat);for(const c of this.clients)c.close();}
}
