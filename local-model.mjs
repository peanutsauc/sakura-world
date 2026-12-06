export const LOCAL_BASE_URL='http://127.0.0.1:8081/v1';
// Only the game server contacts this endpoint; friends never contact their own localhost.
export function localBaseUrl(value=LOCAL_BASE_URL) {
  let url;try{url=new URL(value);}catch{throw Error('本地模型地址无效');}
  if(!['http:','https:'].includes(url.protocol)||!['127.0.0.1','localhost','[::1]'].includes(url.hostname)||url.username||url.password||url.search||url.hash)throw Error('本地模型地址必须使用本机 localhost、127.0.0.1 或 [::1]，例如 http://127.0.0.1:8081/v1');
  // Pin localhost to a loopback IP, including on machines with custom DNS settings.
  if(url.hostname==='localhost')url.hostname='127.0.0.1';
  url.pathname=url.pathname.replace(/\/+$/,'');
  return url.href.replace(/\/$/,'');
}
export async function probeLocalModel(config,fetcher=fetch) {
  let res;try{res=await fetcher(localBaseUrl(config.baseUrl)+'/models',{headers:config.key?{Authorization:`Bearer ${config.key}`}:{},redirect:'error',signal:AbortSignal.timeout(8000)});}catch{throw Error('无法连接本地模型，请先运行 Launch-Local.cmd，或检查地址和端口');}
  if(!res.ok)throw Error(`本地模型返回 HTTP ${res.status}，请检查服务是否加载完成及访问密钥`);
  const data=await res.json(),models=data.data?.map(m=>m.id).filter(id=>typeof id==='string')||[];
  if(!models.includes(config.model))throw Error('服务可访问，但没有找到所填的模型 ID。可用模型：'+models.slice(0,5).join('、').slice(0,300));
  return models;
}
