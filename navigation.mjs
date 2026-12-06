import {blocked,moveActor,LANDMARKS} from './public/world.js';

export function clearSegment(a,b) {
  const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.2));
  for(let i=0;i<=n;i++)if(blocked(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false;
  return true;
}
const key=p=>`${p.x},${p.z}`;
function gridAnchor(p) {
  const candidates=[];
  for(let x=Math.round(p.x)-2;x<=Math.round(p.x)+2;x++)for(let z=Math.round(p.z)-2;z<=Math.round(p.z)+2;z++)if(clearSegment(p,{x,z}))candidates.push({x,z});
  return candidates.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
}
export function findPath(start,end) {
  if(clearSegment(start,end))return [{x:end.x,z:end.z}];
  const a=gridAnchor(start),b=gridAnchor(end);if(!a||!b)return [];
  const estimate=p=>Math.hypot(p.x-b.x,p.z-b.z),open=[{...a,g:0,f:estimate(a)}],scores=new Map([[key(a),0]]),parent=new Map(),closed=new Set();
  while(open.length&&closed.size<8000){
    let best=0;for(let i=1;i<open.length;i++)if(open[i].f<open[best].f)best=i;
    const current=open.splice(best,1)[0],id=key(current);if(closed.has(id))continue;
    if(id===key(b)){
      const path=[{x:end.x,z:end.z}];let step=current;
      while(step){path.unshift({x:step.x,z:step.z});step=parent.get(key(step));}
      // Remove unnecessary grid turns while keeping every segment collision-free.
      const smooth=[];let point=start,index=0;
      while(index<path.length){let far=index;for(let j=index+1;j<path.length;j++)if(clearSegment(point,path[j]))far=j;else break;smooth.push(path[far]);point=path[far];index=far+1;}
      return smooth;
    }
    closed.add(id);
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
      if(!dx&&!dz)continue;const next={x:current.x+dx,z:current.z+dz},nid=key(next),g=current.g+Math.hypot(dx,dz);
      if(closed.has(nid)||g>=(scores.get(nid)??Infinity)||!clearSegment(current,next))continue;
      scores.set(nid,g);parent.set(nid,current);open.push({...next,g,f:g+estimate(next)});
    }
  }
  return [];
}
function resetNavigation(a){a.navPath=[];a.navTarget=null;a.navReplanAt=0;}
function stop(a,now,hold=30000){a.follow=null;a.goal=null;a.target=null;a.action='idle';a.actionUntil=now+hold;a.wanderAt=now+hold;resetNavigation(a);}
export function startNpcAction(a,d,actors,now=Date.now()) {
  resetNavigation(a);a.follow=null;a.goal=null;a.target=null;a.action=d.action;
  if(d.action==='approach'||d.action==='follow'){
    const target=actors.find(v=>v.id===d.follow&&v.id!==a.id);
    if(!target){stop(a,now);return;}
    a.follow=target.id;
    const travel=Math.hypot(target.x-a.x,target.z-a.z)/1.45*1.8+10;
    a.actionUntil=now+Math.min(300,Math.max(d.duration,travel,d.action==='follow'?180:0))*1000;
  }else if(d.action==='walk'&&LANDMARKS[d.target]){
    a.target=d.target;a.goal={...LANDMARKS[d.target]};a.actionUntil=now+Math.min(300,Math.max(d.duration,Math.hypot(a.goal.x-a.x,a.goal.z-a.z)/1.45*1.8+10))*1000;
  }else a.actionUntil=now+d.duration*1000;
  a.pauseUntil=0;a.wanderAt=a.actionUntil+30000;
  if(d.action==='jump'&&a.y===0)a.vy=6;
  if(d.action==='wave')a.waveUntil=now+2400;
}
export function stepNpcMotion(a,actors,dt,now=Date.now()) {
  if(a.owner)return false;
  if(now>(a.actionUntil||0)){if(a.follow||a.goal)stop(a,now);return false;}
  const target=a.follow?actors.find(v=>v.id===a.follow&&v.visible!==false):a.goal;
  if(a.follow&&!target){stop(a,now);return false;}
  if(!target||now<(a.pauseUntil||0))return false;
  const distance=Math.hypot(target.x-a.x,target.z-a.z),spacing=a.follow?1.7:.5;
  if(distance<=spacing){
    if(a.action==='follow'){a.angle=Math.atan2(target.x-a.x,target.z-a.z);return false;}
    a.angle=Math.atan2(target.x-a.x,target.z-a.z);stop(a,now);return false;
  }
  if(!a.navTarget||now>(a.navReplanAt||0)&&(!a.navPath?.length||Math.hypot(target.x-a.navTarget.x,target.z-a.navTarget.z)>1)){
    a.navPath=findPath(a,target);a.navTarget={x:target.x,z:target.z};a.navReplanAt=now+1000;
  }
  while(a.navPath?.length>1&&Math.hypot(a.navPath[0].x-a.x,a.navPath[0].z-a.z)<.25)a.navPath.shift();
  const waypoint=a.navPath?.[0];if(!waypoint)return false;
  const dx=waypoint.x-a.x,dz=waypoint.z-a.z,length=Math.hypot(dx,dz);if(length<.001){a.navPath.shift();return false;}
  const step=Math.min(1.45*dt,length,Math.max(0,distance-spacing)),ox=a.x,oz=a.z;
  moveActor(a,dx/length*step,dz/length*step);a.angle=Math.atan2(dx,dz);
  if(Math.hypot(a.x-ox,a.z-oz)<.001){resetNavigation(a);a.navReplanAt=now+1000;return false;}
  return true;
}
