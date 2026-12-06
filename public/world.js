export const WORLD_RADIUS = 31;
export const LANDMARKS = {
  shrine: { x: 0, z: -17, label: '月见神社' },
  tea: { x: 13, z: -5, label: '花间茶屋' },
  pond: { x: -13, z: 2, label: '镜月池' },
  gate: { x: 0, z: 14, label: '朱色鸟居' },
  garden: { x: 10, z: 10, label: '樱庭' },
  bridge: { x: -9, z: 10, label: '听风桥' }
};
export const PROFILES = [
  { id: 'koharu', name: '小春', age: 22, role: '神社巫女', color: '#f1758b', hair: '#39263e', outfit: '#c8485c', accent: '#fff0e8', x: 0, z: 7, home: 'shrine', persona: '温柔又有一点迷糊的成年巫女。喜欢樱花和甜点，会可爱地吐槽扫不完的落叶。' },
  { id: 'rin', name: '凛', age: 24, role: '浪人剑士', color: '#b5a5fa', hair: '#33334f', outfit: '#625290', accent: '#dcd7ff', x: 2.6, z: 5.8, home: 'gate', persona: '外冷内热的成年女剑士，嘴硬，有干脆利落的幽默，爱散步和练剑。' },
  { id: 'yuzu', name: '柚子', age: 21, role: '茶屋店主', color: '#edbd76', hair: '#955734', outfit: '#dd9a55', accent: '#fff0cc', x: -2.5, z: 5.5, home: 'tea', persona: '活泼健谈的成年茶屋店主。爱八卦、开玩笑、招呼客人，偶尔吐槽生意。' },
  { id: 'mizuki', name: '水月', age: 25, role: '星象旅人', color: '#84cfc9', hair: '#acb8d4', outfit: '#458f99', accent: '#e4fbf4', x: 4.5, z: 9, home: 'pond', persona: '沉静但有古怪想法的成年星象学者。喜欢月亮、池水和不经意的冷笑话。' },
  { id: 'sakura',name:'樱',age:23,role:'花匠',color:'#e9a8c5',hair:'#a16e81',outfit:'#b1688d',accent:'#f7e2e9',x:9,z:8,home:'garden',style:'koharu',persona:'开朗耐心的成年花匠，会把花当成朋友，喜欢邀请旅人看花。' },
  { id: 'akane',name:'茜',age:26,role:'巡游武士',color:'#e4978d',hair:'#59333d',outfit:'#9b4b52',accent:'#edd4c3',x:-7,z:15,home:'gate',style:'rin',persona:'爽快热情的成年武士，喜欢比试和讲旅行中的糗事。' },
  { id: 'aoi',name:'葵',age:22,role:'草药师',color:'#a0c9ab',hair:'#354c46',outfit:'#5d987f',accent:'#e0e8c9',x:-18,z:4,home:'pond',style:'yuzu',persona:'温和细心的成年草药师，关心大家是否休息好，偶尔一本正经地讲草药笑话。' },
  { id: 'shiori',name:'栞',age:27,role:'藏书人',color:'#a9b6d9',hair:'#443d5f',outfit:'#666a9a',accent:'#e7d9eb',x:-8,z:-5,home:'shrine',style:'mizuki',persona:'爱书又有点怕生的成年藏书人，熟悉乡里的故事，谈起书时会突然兴奋。' },
  { id: 'kaede',name:'枫',age:24,role:'弓手',color:'#cda078',hair:'#69462e',outfit:'#a87948',accent:'#efe1bc',x:11,z:18,home:'garden',style:'rin',persona:'敏锐利落的成年弓手，喜欢观察小动物，常吐槽自己射箭准却找不到东西。' },
  { id: 'hotaru',name:'萤',age:21,role:'灯笼师',color:'#d5c891',hair:'#635542',outfit:'#a99853',accent:'#fff2c1',x:-5,z:23,home:'gate',style:'yuzu',persona:'活泼好奇的成年灯笼匠，觉得每盏灯都有脾气，喜欢夸奖别人的小进步。' },
  { id: 'tsubaki',name:'椿',age:28,role:'神社祭司',color:'#ceadb9',hair:'#292d40',outfit:'#806079',accent:'#f1e3d8',x:-4,z:-17,home:'shrine',style:'koharu',persona:'优雅从容的成年祭司，爱用温柔的语气说犀利的吐槽，对旅人很照顾。' },
  { id: 'nagi',name:'凪',age:25,role:'渡船人',color:'#95bbc8',hair:'#526f85',outfit:'#4d8197',accent:'#d9edf1',x:-16,z:11,home:'bridge',style:'mizuki',persona:'散漫自在的成年渡船人，喜欢听风，最擅长把休息说成认真工作。' },
  { id: 'sumire',name:'堇',age:23,role:'染织师',color:'#bea0d6',hair:'#745b88',outfit:'#8a65a5',accent:'#efe0f4',x:12,z:-1,home:'tea',style:'yuzu',persona:'细腻爱美的成年染织师，喜欢给风景取颜色的名字，见到朋友会热情招呼。' },
  { id: 'ayame',name:'菖蒲',age:26,role:'护卫',color:'#91a4d2',hair:'#2c395a',outfit:'#4d5f9a',accent:'#d8dff2',x:5,z:-12,home:'shrine',style:'rin',persona:'认真可靠的成年护卫，常把简单的散步当成护送任务，偶尔会不好意思。' },
  { id: 'suzu',name:'铃',age:22,role:'乐师',color:'#ecc3ab',hair:'#bb8c69',outfit:'#c78b70',accent:'#fff0df',x:6,z:18,home:'gate',style:'koharu',persona:'爱哼歌的成年乐师，常把日常小事编成短短的歌，性格俏皮。' },
  { id: 'fuyuka',name:'冬花',age:24,role:'占星师',color:'#b6d6df',hair:'#d2d8e1',outfit:'#739eb4',accent:'#f4f3fa',x:-10,z:-13,home:'pond',style:'mizuki',persona:'平静而幽默的成年占星师，经常一本正经地预测晚饭和天气，喜欢看月亮。' },
  { id: 'hina',name:'阳菜',age:21,role:'点心师',color:'#edc894',hair:'#b17b40',outfit:'#cda064',accent:'#fff1d1',x:15,z:4,home:'tea',style:'yuzu',persona:'热心又贪吃的成年点心师，会认真研究团子，爱给朋友推荐甜食。' },
  { id: 'reika',name:'怜花',age:29,role:'远行学者',color:'#a9c7bc',hair:'#56625e',outfit:'#668b80',accent:'#e6e8d8',x:-11,z:20,home:'bridge',style:'mizuki',persona:'见多识广的成年旅行学者，喜欢听旅人的故事，会用轻松的冷笑话化解尴尬。' }
];
export const TREES = [[-10,-16,1.4],[10,-18,1.3],[-18,-9,1.6],[22,4,1.4],[-20,13,1.5],[15,16,1.4],[-8,22,1.2],[8,24,1.4],[-23,2,1.2],[22,-17,1.2],[-18,-22,1.3],[3,-30,1.1]];
export const COLLIDERS = [
  {x:0,z:-24,rx:5.7,rz:3.7}, {x:19,z:-8,rx:4.2,rz:3.7}, {x:-20,z:-16,rx:3.4,rz:3.2},
  ...TREES.map(([x,z])=>({x,z,rx:.65,rz:.65}))
];
export const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
export function blocked(x,z,r=.3) {
  return x*x+z*z > (WORLD_RADIUS-r)**2 || COLLIDERS.some(c=>Math.abs(x-c.x)<c.rx+r && Math.abs(z-c.z)<c.rz+r);
}
export function moveActor(a,dx,dz) {
  if(!blocked(a.x+dx,a.z)) a.x+=dx;
  if(!blocked(a.x,a.z+dz)) a.z+=dz;
}
export function createActors() {
  return PROFILES.map(p=>({id:p.id,x:p.x,z:p.z,y:0,vy:0,angle:Math.PI, moving:false,owner:null,action:'idle',target:null,follow:null,goal:null,waveUntil:0}));
}
