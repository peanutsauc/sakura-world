// Isolated process fixture; never calls a paid API or reads a real API key.
globalThis.fetch=async(url,options)=>{
  if(url!=='https://api.deepseek.com/chat/completions')throw Error('Unexpected provider URL');
  const body=JSON.parse(options.body),content=body.messages[1].content;
  const state=JSON.parse(Array.isArray(content)?content[0].text:content);
  if(state.speaker.id!=='yuzu'||state.speaker.name!=='柚子'||state.self.id!=='koharu')throw Error('Wrong speaker identity');
  const images=Array.isArray(content)?content.filter(p=>p.type==='image_url'):[];
  if(images.length!==(state.perception.mode==='single-frame'?1:0))throw Error('Wrong frame count');
  const decision={say:`柚子，收到！frames=${images.length}`,action:state.task==='stop'?'idle':'approach',follow:state.speaker.id,duration:30};
  return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(decision)}}]})};
};
