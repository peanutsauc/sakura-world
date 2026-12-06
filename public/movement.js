import {moveActor,clamp} from './world.js';
export function stepPlayer(a,input,dt){
  let x=clamp(input.x||0,-1,1),z=clamp(input.z||0,-1,1);const length=Math.hypot(x,z);if(length>1){x/=length;z/=length;}
  if(input.jump&&a.y<=0)a.vy=6.5;
  a.moving=Math.hypot(x,z)>.05;
  if(a.moving){const speed=input.run?5.6:3.3;moveActor(a,x*speed*dt,z*speed*dt);a.angle=Math.atan2(x,z);}
  if(a.y>0||a.vy>0){a.vy-=18*dt;a.y=Math.max(0,a.y+a.vy*dt);if(a.y===0)a.vy=0;}
}
export class MovementPrediction{
  constructor(){this.reset();}
  reset(){this.seq=0;this.pending=[];this.sent=0;this.remote=new Map();}
  advance(actor,input,dt){if(this.pending.length>=180)return false;const command={...input,dt:Math.min(dt,.05),seq:++this.seq};this.pending.push(command);stepPlayer(actor,command,command.dt);return true;}
  packet(){const commands=this.pending.filter(c=>c.seq>this.sent).slice(0,8);if(commands.length)this.sent=commands.at(-1).seq;return commands;}
  reconcile(actor,state,ack){this.pending=this.pending.filter(c=>c.seq>ack);Object.assign(actor,state);for(const c of this.pending)stepPlayer(actor,c,c.dt);}
  observe(state,now){let frames=this.remote.get(state.id)||[];frames.push({...state,at:now});frames=frames.slice(-12);this.remote.set(state.id,frames);}
  sample(id,now){const frames=this.remote.get(id);if(!frames?.length)return null;const at=now-100;while(frames.length>2&&frames[1].at<at)frames.shift();const a=frames[0],b=frames[1]||a,t=b.at===a.at?1:clamp((at-a.at)/(b.at-a.at),0,1);return {...b,x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,angle:a.angle+Math.atan2(Math.sin(b.angle-a.angle),Math.cos(b.angle-a.angle))*t};}
}
