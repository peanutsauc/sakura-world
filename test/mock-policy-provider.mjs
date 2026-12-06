globalThis.fetch=async(url,options)=>{
  if(url!=='https://api.deepseek.com/chat/completions')throw Error('Unexpected URL');
  const body=JSON.parse(options.body),content=body.messages[1].content,state=JSON.parse(Array.isArray(content)?content[0].text:content);
  if(state.characters.some(c=>c.id==='mizuki'))throw Error('Hidden actor leaked to model');
  if(state.task==='reject')return {ok:false,status:400};
  if(state.task==='slow')await new Promise(resolve=>setTimeout(resolve,300));
  return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({say:'我过来啦',action:'approach',follow:state.speaker.id,duration:30})}}]})};
};
