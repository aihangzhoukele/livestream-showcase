import type {Asset,Project,Template} from './types.ts'
const item=(id:string,name:string,description:string,tags:string[],duration=0):Asset=>({
 id,name,kind:duration?'video':'image',url:'/demo/'+id+(duration?'.mp4':'.jpg'),thumb:'/demo/'+id+'.jpg',width:1280,height:720,hasAudio:false,duration,tags,description,transcript:''
})
const assets:Asset[]=[
 item('dawn','破晓 · 雪峰','蓝色晨雾掠过黎明的山峦，天光微亮',['雪山','黎明','远景','空镜'],8),
 item('summit','向山而行','穿橙色冲锋衣的登山者在山巅远眺金色雪峰，日照金山',['登山者','背影','日出','雪山','中景'],10),
 item('boots','跋涉','登山鞋落在积雪的小路上，脚步踏过山石',['脚步','山路','特写','徒步'],6),
 item('valley','穿越河谷','俯瞰山间蜿蜒的蓝绿色河流，穿过峡谷和草甸',['河谷','航拍','大远景'],8),
 item('face','山风拂面','登山者身穿橙色冲锋衣，抬头望向山峰',['人物','侧脸','近景','登山者'],7),
 item('sunset','云海之上','橙色的光照亮云海，登山者在山脊上远望',['日落','山顶','剪影','云海','逆光'],9),
 item('lake','山湖余晖','夕阳洒在平静的湖面，映出雪山倒影',['湖面','日落','雪山','远景','空镜'],8),
 {...item('wind','山间的风','山间风声 · 环境音',['自然','环境声']),width:0,height:0,kind:'audio',url:'/demo/wind.m4a',duration:30,thumb:'',hasAudio:true}]
const templates:Template[]=[
 {id:'travel',name:'旅行电影',description:'用开阔的远景定调，穿插人物与细节，最后回到风景。',cover:'/demo/travel.jpg',durations:[4,5,3,4,4,5,5],transition:'cut',style:'电影感，舒缓铺陈，结尾留白'},
 {id:'beat',name:'节奏卡点',description:'短镜头切换，强弱交替，用连续动作推向高潮。',cover:'/demo/beat.jpg',durations:[2,1,1,2,1,1,2,1,1,3],transition:'cut',style:'快节奏，紧凑，有冲击力'},
 {id:'story',name:'故事短片',description:'用情绪特写带出悬念，段落间淡入淡出，收束到人物。',cover:'/demo/story.jpg',durations:[4,5,5,3,3,4,6],transition:'fade',style:'叙事，细腻，人物情绪'}
]
export const seed=(name='向山而行',demo=true):Project=>({
 name,ratio:'16:9',assets:demo?assets:[],assetIds:demo?assets.slice(0,-1).map(a=>a.id):[],templates,templateId:'travel',
 brief:demo?'剪一支有电影感的雪山旅行短片，从清晨出发到登顶，穿插人物特写和壮阔远景，结尾留白。':'',
 docs:demo?[{id:'style',title:'旅行短片 · 叙事风格',enabled:true,body:'让脚步、风声和环境带着观众进入现场。远景与人物特写交替出现，文案简短，每个镜头只表达一个意思。\n片头文案：天还没亮，我们就出发了\n片尾文案：下一座山，见'}]:[],
 clips:demo?['天还没亮，我们就出发了','风从山的那边吹来','一步，又一步','沿着河流的方向','听见自己的呼吸','终于，站在云海之上','下一座山，见'].map((caption,i)=>({id:'clip'+i,assetId:assets[i].id,duration:templates[0].durations[i],start:0,caption})):[],
 audioId:demo?'wind':'',audioVolume:0.65,muted:false,showCaptions:true,transition:'cut',plans:{},boards:[],
 scene:{brief:demo?'雪山脚下的木屋营地，木屋靠北，门朝南，东侧有一棵高大的松树，西侧是石头围起的篝火。清晨，光从东侧照进营地。':'',style:'电影写实',images:[]},
 directorBrief:demo?'一名登山者清晨出发，沿河谷攀上雪山，在日落前第一次看到云海。':'',
 dramaBrief:demo?'山顶的无人小屋里，登山者收到一封来自十年后的信。':''
})
