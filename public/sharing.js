export function inviteAddress(location,info,publicLink,roomCode){
  const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  let base=location.origin;
  if(local){
    base=`${location.protocol}//${info?.addresses?.[0]||location.hostname}:${info?.port||location.port||4173}`;
    try{const tunnel=new URL(publicLink?.url);if(tunnel.protocol==='https:'&&/^[a-z0-9]+(?:-[a-z0-9]+)+\.trycloudflare\.com$/.test(tunnel.hostname)&&publicLink.port===info?.port)base=tunnel.origin;}catch{}
  }
  const invite=new URL(base);invite.pathname='/';invite.search='';invite.hash='';invite.searchParams.set('room',roomCode);
  return invite.href;
}
