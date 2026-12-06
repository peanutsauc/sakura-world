import {LANDMARKS} from './public/world.js';
import {startNpcAction} from './navigation.mjs';

export const defaultNpcConfig=()=>({provider:'demo',prompt:'',visible:true,wander:true});
export const isPresent=a=>!!a&&a.visible!==false;
export function resetNpcMotion(a,now=Date.now()){
  a.decisionEpoch=(a.decisionEpoch||0)+1;
  Object.assign(a,{action:'idle',actionSource:null,goal:null,follow:null,target:null,moving:false,actionUntil:0,pauseUntil:0,wanderAt:now+12000,navPath:[],navTarget:null,navReplanAt:0,waveUntil:0,vy:0,y:0});
}
export function updateNpcSettings(room,a,patch,providers,now=Date.now()){
  const cfg=room.npcConfig[a.id],before={...cfg};let hideBlocked=false;
  if(patch.provider==='demo'||Object.hasOwn(providers,patch.provider))cfg.provider=patch.provider;
  if(typeof patch.prompt==='string')cfg.prompt=patch.prompt.slice(0,1200);
  if(typeof patch.wander==='boolean')cfg.wander=patch.wander;
  if(typeof patch.visible==='boolean'){
    if(!patch.visible&&a.owner)hideBlocked=true;
    else cfg.visible=patch.visible;
  }
  a.visible=cfg.visible!==false;
  if(before.provider!==cfg.provider||before.visible!==cfg.visible||(before.wander!==cfg.wander&&cfg.provider==='demo'))resetNpcMotion(a,now);
  else if(before.prompt!==cfg.prompt)a.decisionEpoch=(a.decisionEpoch||0)+1;
  if(!a.visible)for(const follower of room.actors)if(follower.follow===a.id&&!follower.owner)resetNpcMotion(follower,now);
  return {hideBlocked};
}
export function scheduleLocalWander(room,a,now=Date.now(),random=Math.random){
  const cfg=room.npcConfig[a.id];
  if(!isPresent(a)||a.owner||cfg.provider!=='demo'||cfg.wander===false||room.busy.has(a.id)||a.goal||a.follow||now<=(a.wanderAt||0)||now<=(a.actionUntil||0))return false;
  const keys=Object.keys(LANDMARKS),target=keys[Math.floor(random()*keys.length)];
  startNpcAction(a,{action:'walk',target,follow:null,duration:30},room.actors.filter(isPresent),now);a.actionSource='wander';
  return true;
}
