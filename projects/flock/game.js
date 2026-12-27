(() => {
  'use strict';
  const E = window.FlockEngine, art = window.FlockArt, O = window.Ornaments;
  const $ = id => document.getElementById(id);
  const levels = ['风车草坡','心形花圃','榆树小径','溪上木桥','星光草原','蜿蜒山路','时光沙丘','双峰草甸','花冠山谷'];
  const ranks = ['悠闲','进阶','挑战'];
  const startSeed = [85,37,128,33,64,95,201,132,333];
  const max = {undo:3,shuffle:2,hint:3};
  const jsonCopy = obj => JSON.parse(JSON.stringify(obj));
  const board = $('board'), slots = $('slots'), dialog = $('dialog');
  const stones = art.names.map((_,k) => '<span class="stone">'+art.icon(k)+'</span>');
  const saveKey = 'mie-pasture.v1';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fresh = (level, seed=startSeed[level]) => ({s:E.create(level,seed),past:[],left:{...max}});
  const isKind = k => Number.isInteger(k) && k>=0 && k<12;
  const validLevel = l => Number.isInteger(l) && l>=0 && l<9;
  function validBoard(s,level) {
    if(!s || s.level!==level || !Number.isSafeInteger(s.seed) || s.seed<0 ||
       !Array.isArray(s.tiles) || !Array.isArray(s.tray) || !Array.isArray(s._route) ||
       !Number.isInteger(s.matched) || s.matched<0 || s.tray.length>7 || !s.tray.every(isKind)) return false;
    const initial = E.create(level,s.seed);
    if(initial.total!==s.total || s.tiles.length+s.tray.length!==(s.total-s.matched)*3 ||
      s.status!==(s.tray.length===7?'lost':s.tiles.length?'playing':'won')) return false;
    const ids = new Set(s.tiles.map(t=>t.id));
    if(ids.size!==s.tiles.length || s._route.length!==ids.size || !s._route.every(id=>ids.has(id))) return false;
    const all = [...s.tray,...s.tiles.map(t=>t.kind)];
    if(art.names.some((_,i)=>all.filter(k=>k===i).length%3!==0 || s.tray.filter(k=>k===i).length>2))return false;
    return s.tiles.every(t=>{
      const a=initial.tiles[t.id];
      return Number.isInteger(t.id) && a && isKind(t.kind) && a.x===t.x && a.y===t.y && a.z===t.z;
    });
  }
  function restore(){
    const d={level:0,sound:true,motion:true,best:Array(9).fill(0),games:{},learned:false};
    try{
      const raw=JSON.parse(localStorage.getItem(saveKey));
      if(!raw) return d;
      d.sound=raw.sound!==false; d.motion=raw.motion!==false; d.learned=raw.learned===true;
      if(validLevel(raw.level)) d.level=raw.level;
      levels.forEach((_,i)=>{
        const n=raw.best?.[i];
        if(Number.isInteger(n)&&n>=1&&n<=3)d.best[i]=n;
        const g=raw.games?.[i];
        if(g && validBoard(g.s,i) && Object.keys(max).every(k=>Number.isInteger(g.left[k]) && g.left[k]>=0 && g.left[k]<=max[k]) &&
          Array.isArray(g.past) && g.past.length<=3 && g.past.every(s=>validBoard(s,i) && s.status==='playing')) d.games[i]=g;
      });
    }catch{ /* Private windows and restricted file origins can disable storage. */ }
    return d;
  }
  const data=restore();
  let game=data.games[data.level]??fresh(data.level), s=game.s;
  let storage=true, page='', pending=null, endTimer, noteTimer, highlighted=[], audioContext;
  const moving = () => data.motion && !reduced.matches;
  function save(){
    game.points=highlighted;data.games[s.level]=game;
    try{localStorage.setItem(saveKey,JSON.stringify(data));storage=true}catch{storage=false}
  }
  function resumeHints(){
    const free=E.available(s).map(t=>t.id);
    return Array.isArray(game.points)?game.points.filter(id=>free.includes(id)).slice(0,3):[];
  }
  function prefs(){
    $('volume').innerHTML=data.sound?O.volume:O.muted;
    $('volume').setAttribute('aria-pressed',String(data.sound));
    $('volume').title=data.sound?'关闭音效 (M)':'开启音效 (M)';
    document.body.classList.toggle('quiet',!moving());
  }
  // Very short, non-musical clicks, pops and bell overtones made locally.
  function sfx(which){
    if(!data.sound)return;
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      audioContext??=new Audio();
      const ctx=audioContext;
      if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{});
      const wave=(a,b,d,g,t=0,shape='sine')=>{
        const tone=ctx.createOscillator(), amp=ctx.createGain(), now=ctx.currentTime+t;
        tone.type=shape;tone.frequency.setValueAtTime(a,now);tone.frequency.exponentialRampToValueAtTime(b,now+d);
        amp.gain.setValueAtTime(.0001,now);amp.gain.exponentialRampToValueAtTime(g,now+.009);
        amp.gain.exponentialRampToValueAtTime(.0001,now+d);
        tone.connect(amp).connect(ctx.destination);tone.start(now);tone.stop(now+d+.01);
      };
      if(which==='match'||which==='won'){
        const f=which==='won'?988:785;
        [1,2.03,3.36].forEach((r,i)=>wave(f*r,f*r,which==='won'?.96:.52,.084/(i+1),.08));
        wave(360,920,.14,.071);
      }else if(which==='shuffle'){for(let i=0;i<5;i++)wave(345+i*60,205,.11,.047,i*.048,'triangle')}
      else if(which==='lost')wave(320,85,.41,.095,0,'triangle');
      else if(which==='undo')wave(610,225,.16,.07);
      else if(which==='hint')wave(480,1010,.19,.066);
      else wave(305,which==='pick'?650:440,.105,.082);
    }catch{ /* A blocked audio device should never interrupt a move. */ }
  }
  function toast(text){
    clearTimeout(noteTimer);
    $('toast').textContent=text;$('toast').classList.toggle('show',!!text);
    if(text)noteTimer=setTimeout(()=>$('toast').classList.remove('show'),2100);
  }
  function say(){
    const n=s.tray.length;
    const line=!data.learned && !s.matched && !s.level ? '凑齐三张，送我回家！':
      n===6?'最后一格，要凑成三张哦！':s.total-s.matched===1?'只剩最后一只啦！':'';
    $('speech').hidden=!line || s.status!=='playing';$('speech').textContent=line;
  }
  function animate(el,frames,ms,delay=0,remove=false){
    if(!moving() || !el.animate){if(remove)el.remove();return}
    const a=el.animate(frames,{duration:ms,delay,easing:'cubic-bezier(.2,.68,.25,1)',fill:'backwards'});
    if(remove)a.onfinish=()=>el.remove();
  }
  function floatElement(x,y,size,html,cls){
    const e=document.createElement('span');e.className=cls;
    Object.assign(e.style,{left:(x-size/2)+'px',top:(y-size/2)+'px',width:size+'px',height:size+'px'});
    e.innerHTML=html;$('fx').append(e);return e;
  }
  const center=el=>{const r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,r.width]};
  function spark(x,y,w){
    for(let j=0;j<9;j++){
      const a=j*Math.PI*2/9, d=(.6+Math.random()*.84)*w;
      const e=floatElement(x,y,w*(.13+.13*Math.random()),'','spark');
      if(j%2)e.style.background='#fff';
      animate(e,[{transform:'scale(.2)'},{opacity:1,offset:.25},{transform:'translate('+Math.cos(a)*d+'px,'+Math.sin(a)*d+'px) scale(1.2) rotate(75deg)',opacity:0}],510,30*j%70,true);
    }
  }
  function fly(source,index,kind,match){
    if(!moving()) return;
    const [x,y,w]=source,[tx,ty,tw]=center(slots.children[index]);
    const e=floatElement(x,y,w,stones[kind],'flight');
    animate(e,[{transform:'scale(1)'},{transform:'translate('+(tx-x)+'px,'+(ty-y)+'px) scale('+tw/w+')',opacity:.85}],165,0,true);
    if(match){
      spark(tx,ty,tw);
      const [lx,ly,lw]=center($('lamb'));
      const lamb=floatElement(tx,ty,tw,art.sheep(),'returning');
      animate(lamb,[{opacity:0,transform:'scale(.3)'},{opacity:1,transform:'translateY(-45%) scale(1.16)',offset:.28},
        {transform:'translate('+(lx-tx)+'px,'+(ly-ty)+'px) scale('+lw/tw+')',opacity:.1}],700,65,true);
      animate($('lamb'),[{transform:'rotate(-9deg)'},{transform:'scale(1.35) rotate(10deg)'},{transform:'rotate(-9deg)'}],340,370);
    }else if(slots.children[index].firstChild){
      animate(slots.children[index].firstChild,[{opacity:0},{opacity:0,offset:.56},{opacity:1}],180);
    }
  }
  function render(action){
    const open=new Set(E.available(s).map(t=>t.id)), previous=new Map([...board.children].map(el=>[+el.dataset.id,el]));
    board.dataset.level=s.level;board.dataset.seed=s.seed;
    for(const t of s.tiles){
      let el=previous.get(t.id);
      if(!el){
        el=document.createElement('button');el.dataset.id=t.id;
        el.style.left=(100*t.x/7)+'%';el.style.top=(100*t.y/5)+'%';el.style.zIndex=t.z;
        board.append(el);
      }
      previous.delete(t.id);
      if(+el.dataset.kind!==t.kind){
        el.innerHTML=stones[t.kind];el.dataset.kind=t.kind;
      }
      const free=open.has(t.id);
      const wasLocked=el.classList.contains('blocked');
      el.className='tile '+(free?'free':'blocked')+(highlighted.includes(t.id)?' point':'');
      el.disabled=!free;el.setAttribute('aria-label',art.names[t.kind]+(free?'':'，被盖住'));
      if(action==='start'||action==='shuffle'){
        animate(el.firstChild,[{opacity:0,transform:action==='start'?'translateY(-14%) scale(.82)':'scaleX(.05)'},{opacity:1,transform:'none'}],action==='start'?275:225,Math.round((t.x+t.y)*17));
      }else if(free&&wasLocked&&action==='pick')animate(el.firstChild,[{filter:'brightness(1.28)',transform:'scale(.97)'},{filter:'none',transform:'none'}],220);
    }
    previous.forEach(el=>el.remove());
    [...slots.children].forEach((el,i)=>{
      const k=s.tray[i];el.innerHTML=stones[k]||'';
      el.setAttribute('aria-label',i+1+' 号格，'+(art.names[k]||'空'));
    });
    slots.parentNode.classList.toggle('warn',s.tray.length>=6);
    $('levelNo').textContent='第 '+(s.level+1)+' 关';$('levelName').textContent=levels[s.level];
    $('level').setAttribute('aria-label','选关，当前第 '+(s.level+1)+' 关，'+levels[s.level]);
    $('count').textContent='已归队  '+s.matched+' / '+s.total;
    $('fill').style.width=(s.matched*100/s.total)+'%';
    const progress=$('fill').parentNode;
    progress.setAttribute('aria-valuemax',s.total);progress.setAttribute('aria-valuenow',s.matched);
    for(const key in max){
      const btn=$(key);
      btn.querySelector('b').textContent=game.left[key];
      btn.disabled=!game.left[key] || (key!=='undo'&&s.status!=='playing');
      btn.setAttribute('aria-label',btn.childNodes[1].textContent+'，剩余 '+game.left[key]+' 次');
    }
    say();
  }
  function keep(snapshot){
    game.past.push(snapshot);
    if(game.past.length>3)game.past.shift();
  }
  function newGame(level,seed,resume=false){
    clearTimeout(endTimer);close();toast('');$('fx').replaceChildren();board.replaceChildren();
    const old=data.games[level];
    game=resume&&old&&old.s.status!=='won'?old:fresh(level,seed);
    s=game.s;data.level=level;highlighted=resumeHints();save();render('start');
    if(s.status!=='playing')finish();
  }
  function starsWon(){
    const spent=Object.keys(max).reduce((n,k)=>n+max[k]-game.left[k],0);
    return spent===0?3:spent<=3?2:1;
  }
  function finish(){
    clearTimeout(endTimer);
    if(s.status==='won')data.best[s.level]=Math.max(data.best[s.level],starsWon());
    save();
    endTimer=setTimeout(()=>{if(s.status!=='playing')popup(s.status)},moving()?550:5);
  }
  function select(el){
    if(dialog.open||s.status!=='playing'||el.disabled)return;
    const id=+el.dataset.id, kind=+el.dataset.kind;
    const source=center(el), snapshot=jsonCopy(s), keyActive=document.activeElement===el&&el.matches(':focus-visible');
    const at=s.tray.lastIndexOf(kind),end=at<0?s.tray.length:at+1;
    if(!E.pick(s,id))return;
    keep(snapshot);
    const matched=s.matched>snapshot.matched;
    if(matched)data.learned=true;
    highlighted=highlighted.includes(id)&&!matched?highlighted.filter(n=>n!==id):[];
    toast('');render('pick');fly(source,end,kind,matched);
    if(keyActive)board.querySelector('.free')?.focus({preventScroll:true});
    sfx(s.status!=='playing'?s.status:matched?'match':'pick');
    if(s.status!=='playing')finish();
    else{
      if(s.tray.length===6 && !E.available(s).some(t=>s.tray.filter(k=>k===t.kind).length===2)){
        toast(new Set(s.tray).size===6?'没有对子，试试撤回':'暂时凑不齐，试试洗牌或撤回');
      }
      save();
    }
  }
  function use(which){
    if(!game.left[which] || (s.status!=='playing' && !(s.status==='lost'&&which==='undo')))return;
    toast('');
    if(which==='undo'){
      if(!game.past.length)return toast('还没有可以撤回的操作');
      clearTimeout(endTimer);close();$('fx').replaceChildren();
      game.s=s=game.past.pop();highlighted=[];
    }else if(which==='shuffle'){
      const before=jsonCopy(s);
      if(!E.shuffle(s))return toast(new Set(s.tray).size===6?'六张都不同，先撤回一步':'剩下的牌无需洗牌');
      keep(before);highlighted=[];
    }else{
      if(highlighted.length)return toast('点选金色边框的牌');
      const counts=Array(12).fill(0);
      s.tray.forEach(k=>counts[k]++);
      const free=E.available(s);
      // Show a whole playable triple when possible, counting tiles already held.
      const options=counts.map((n,k)=>({n,cards:free.filter(t=>t.kind===k)}))
        .filter(o=>o.n+o.cards.length>=3 && s.tray.length+2-o.n<7)
        .sort((a,b)=>b.n-a.n||b.cards.length-a.cards.length);
      if(options.length){
        const {n,cards}=options[0];highlighted=cards.slice(0,3-n).map(t=>t.id);
      }else{
        if(s.tray.length===6)return toast(new Set(s.tray).size===6?'没有对子，先撤回一步':'没有能消除的牌，试试洗牌');
        const id=E.hint(s);if(id==null)return;highlighted=[id];
      }
    }
    game.left[which]--;sfx(which);render(which);save();
  }
  function close(){
    dialog.close();page='';pending=null;
  }
  function button(action,text,cls=''){
    return '<button class="choice '+cls+'" data-action="'+action+'">'+text+'</button>';
  }
  function stars(n){
    return '<span class="stars">'+[1,2,3].map(i=>'<i class="'+(i>n?'dim':'')+'">'+O.star+'</i>').join('')+'</span>';
  }
  function popup(type){
    if(s.status!=='playing' && !['won','lost','levels','confirm'].includes(type))return;
    page=type;
    let title,html,exit=true;
    if(type==='pause'){
      title='休息一下';
      html='<p>第 '+(s.level+1)+' 关 · '+levels[s.level]+'　已归队 '+s.matched+' / '+s.total+'</p>'+
        '<div class="options">'+button('sound',(data.sound?O.volume:O.muted)+'音效'+(data.sound?'开':'关'))+
        button('motion',O.sprout+'动效'+(moving()?'开':'关'))+'</div>'+
        button('close','继续游戏','primary')+'<div class="options">'+button('retry','重玩本局')+button('random','换个牌局')+'</div>'+
        button('levels','选择关卡','text')+
        (storage?'':'<small>当前环境不支持本地存档</small>');
    }else if(type==='help'){
      title='小羊怎么归队？';
      html='<div class="sample">'+stones[0].repeat(3)+'<span>→</span>'+art.sheep()+'</div>'+
        '<ol><li>点亮色牌放入下方的七格槽。先拿走上面的牌，底下的牌就会亮起。</li>'+
        '<li>凑齐三张相同图案，就能送一只羊回家。所有羊归队即可过关。</li>'+
        '<li>第七格放满后仍没凑齐三张，本局结束。可以用撤回救场。</li></ol>'+
        '<div class="guide">'+['undo','shuffle','hint'].map((k,i)=>'<span>'+O[k]+['撤回一步','重排余牌','指引选牌'][i]+'</span>').join('')+'</div>'+
        '<small>不用道具得三星，用 1～3 次得两星，其余得一星。</small>'+button('close','知道了','primary');
    }else if(type==='levels'){
      title='选择关卡';
      html=ranks.map((rank,g)=>'<div class="rank"><span>'+rank+'</span></div><div class="paths">'+levels.slice(g*3,g*3+3).map((v,j)=>{
        const i=g*3+j, here=s.level===i, last=data.games[i]?.s;
        const tag=last?.status==='playing'&&last.tiles.length<last.total*3?'继续':last?.status==='lost'?'满槽':'';
        return '<button class="path '+(here?'here':'')+'" data-level="'+i+'"><b>'+(i+1)+'</b>'+v+(tag?'<small>'+tag+'</small>':stars(data.best[i]))+'</button>';
      }).join('')+'</div>').join('')+'<small>各关单独保存进度，可随时切换。</small>';
    }else if(type==='confirm'){
      title=pending==='random'?'换个牌局？':'重玩本局？';
      html='<p>本关当前进度将重新开始，已获得的星星会保留。</p><div class="options">'+button('pause','返回')+button('confirm','确定','primary')+'</div>';
    }else if(type==='won'){
      exit=false;title='小羊全部归队！';
      const last=s.level===8;
      html='<div class="trophy">'+stars(starsWon())+'</div><p>'+levels[s.level]+'的 '+s.total+' 只小羊都回家啦！</p>'+
        '<small>已通过 '+data.best.filter(Boolean).length+' / 9 关　·　累计 '+data.best.reduce((n,i)=>n+i,0)+' / 27 星</small>'+
        button(last?'levels':'next',last?'回到牧场':'下一关 · '+levels[s.level+1],'primary')+
        '<div class="options">'+button('retry','再玩一次')+button(last?'random':'levels',last?'换个牌局':'选择关卡')+'</div>';
    }else if(type==='lost'){
      exit=false;title='收集槽满啦';
      const can=game.left.undo&&game.past.length;
      html='<div class="result-sheep">'+art.sheep()+'</div><p>还有 '+(s.total-s.matched)+' 只小羊等你来接。</p><small>尽量先凑三张，给下一组留出空位。</small>'+
        (can?button('undo','撤回一步  ·  还剩 '+game.left.undo+' 次','primary'):button('random','换个牌局','primary'))+
        '<div class="options">'+button('retry','重新挑战')+button('levels','选择关卡')+'</div>';
    }else return;
    $('paper').innerHTML=(exit?'<button aria-label="关闭" data-action="close" class="round close">'+O.close+'</button>':'')+
      '<h2 id="dialogTitle">'+title+'</h2>'+html;
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
    const focus=$('paper').querySelector('.primary,.here')||$('paper').querySelector('button');
    focus?.focus({preventScroll:true});
  }
  function back(){
    if(page==='lost'||page==='won')return;
    if(page==='confirm')return popup('pause');
    if(s.status!=='playing')return popup(s.status);
    close();
  }
  function toggleSound(){
    data.sound=!data.sound;prefs();save();sfx('button');
    if(page==='pause')popup('pause');
  }
  function act(key){
    if(key==='sound')return toggleSound();
    if(key==='undo')return use('undo');
    sfx('button');
    switch(key){
      case 'close':back();break;
      case 'levels':case 'pause':popup(key);break;
      case 'motion':data.motion=!data.motion;prefs();save();popup('pause');break;
      case 'next':newGame(s.level+1,undefined,true);break;
      case 'retry':case 'random':
        if(s.status==='playing' && (s.tiles.length!==s.total*3 || game.past.length)){
          pending=key;popup('confirm');break;
        }
        pending=key;
        // fall through
      case 'confirm':newGame(s.level,pending==='random'?(Math.random()*4294967296)>>>0:s.seed);break;
    }
  }
  $('brand').innerHTML=O.logo;document.querySelector('.sprout').innerHTML=O.sprout;
  document.querySelector('.flowers').innerHTML=O.flowers;$('lamb').innerHTML=art.sheep();
  $('help').innerHTML=O.help;$('pause').innerHTML=O.pause;
  for(let i=0;i<7;i++){const cell=document.createElement('div');cell.className='slot';cell.setAttribute('role','img');slots.append(cell)}
  for(let i=0;i<22;i++){
    const p=document.createElement('i'),w=(.25+Math.random()*.48)+'rem';
    Object.assign(p.style,{width:w,height:w,left:Math.random()*99+'%',top:30+Math.random()*70+'%',animationDelay:(-Math.random()*13)+'s',animationDuration:(7+Math.random()*8)+'s'});
    $('drift').append(p);
  }
  Object.keys(max).forEach(k=>{
    $(k).querySelector('span').innerHTML=O[k];$(k).onclick=()=>use(k);
  });
  $('help').onclick=()=>{sfx('button');popup('help')};
  $('pause').onclick=()=>{sfx('button');popup('pause')};
  $('level').onclick=()=>{sfx('button');popup('levels')};
  $('volume').onclick=toggleSound;
  board.addEventListener('click',ev=>{
    const el=ev.target.closest('.tile');if(el)select(el);
  });
  board.addEventListener('pointerdown',ev=>{
    if(ev.target.closest('.blocked'))toast('先移开盖在上面的牌');
  });
  dialog.addEventListener('click',ev=>{
    if(ev.target===dialog){
      const r=dialog.getBoundingClientRect();
      if(ev.clientX<r.left || ev.clientX>r.right || ev.clientY<r.top || ev.clientY>r.bottom)back();
      return;
    }
    const btn=ev.target.closest('button');
    if(!btn)return;
    if(btn.hasAttribute('data-level')){
      sfx('button');newGame(+btn.dataset.level,undefined,true);
    }else act(btn.dataset.action);
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();back()});
  document.addEventListener('keydown',ev=>{
    if(dialog.open||ev.repeat||ev.ctrlKey||ev.metaKey||ev.altKey||s.status!=='playing')return;
    const k=ev.key.toLowerCase();
    const actions={z:'undo',h:'hint',s:'shuffle',m:'volume',p:'pause',escape:'pause','?':'help'};
    if(Object.hasOwn(actions,k)){ev.preventDefault();$(actions[k]).click()}
  });
  reduced.addEventListener?.('change',prefs);
  highlighted=resumeHints();prefs();render('start');save();
  if(s.status!=='playing')finish();
})();
