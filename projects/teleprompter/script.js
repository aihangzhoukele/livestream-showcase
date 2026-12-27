'use strict';
const $=id=>document.getElementById(id);
function icon(el,k) {
  el.textContent = ({down:'⌄',plus:'＋',minus:'−',close:'×',speed:'速',mirror:'↔',focus:'□',exit:'↙',edit:'✎',play:'▶',pause:'Ⅱ',next:'↓',back:'↺',chapter:'≡'})[k] || '';
}
document.querySelectorAll('[data-icon]').forEach(el=>icon(el,el.dataset.icon));
const page=$('page'),words=$('words'),jump=$('jump'),go=$('go'),editor=$('editor');
// 仅在当前页面临时存放稿件，刷新即清空。
let sessionDraft = '';
const bridge = {async postMessage({action, value}) {
  if (action === 'save') sessionDraft = value;
  if (action === 'load') return sessionDraft;
}};
const send=(action,value)=>bridge.postMessage({action,value:value??''});
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
let drafts=[],size=clamp(Math.round(innerWidth*.038),36,62),active=samples[0];
let playing=false,pos=0,last=0,limit=0,line=0,offsets=[],index=-1,newDraft=false,baseline='',resizing=false;
let toastTimer,stageReady=false;
function toast(text){
  $('toast').textContent=text;$('toast').hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2200);
}
function store(){
  return send('save',JSON.stringify({drafts,active:active.id,size,speed:$('speed').value})).catch(()=>toast('无法暂存'));
}
function render(item){
  stop();active=item;
  const lib=$('library');lib.replaceChildren();
  for(const [name,items] of [['示例稿',samples],['我的稿件',drafts]]) {
    if(!items.length)continue;
    const group=document.createElement('optgroup');group.label=name;
    for(const d of items)group.append(new Option(d.title,d.id));
    lib.append(group);
  }
  lib.value=active.id;$('scriptTitle').textContent=item.title;
  words.replaceChildren();jump.replaceChildren();
  item.rows.forEach((r,i)=>{
    const p=document.createElement('p');p.textContent=r.text||'\u200b';p.className=r.kind||'';
    p.onclick=()=>seek(i);
    words.append(p);
    if(r.cue||!item.original)jump.add(new Option(r.cue||'第 '+(i+1)+' 段',i));
  });
  index=-1;resize(0);stageReady=true;
}
function position(){
  if(index<0)return 0;
  const start=offsets[index],end=offsets[index+1]??limit;
  return index+clamp((page.scrollTop-start)/Math.max(1,end-start),0,.9999);
}
function resize(at=position()){
  words.style.fontSize=size+'px';$('size').value=size;
  $('minus').disabled=size<=22;$('plus').disabled=size>=96;
  line=parseFloat(getComputedStyle(words).lineHeight);
  document.documentElement.style.setProperty('--line',line+'px');
  words.style.paddingTop=Math.max(0,page.clientHeight*.31-line/2)+'px';
  words.style.paddingBottom=Math.max(0,page.clientHeight*.69-line/2)+'px';
  const first=words.firstElementChild.offsetTop;
  offsets=Array.from(words.children,p=>p.offsetTop-first);
  limit=Math.max(0,page.scrollHeight-page.clientHeight);
  const i=clamp(Math.floor(at),0,offsets.length-1);
  page.scrollTop=pos=offsets[i]+(at-i)*((offsets[i+1]??limit)-offsets[i]);
  $('points').replaceChildren();
  if(active.original)for(const o of jump.options){
    if(+o.value===0)continue;
    const dot=document.createElement('i');
    dot.style.left=offsets[+o.value]/Math.max(1,limit)*100+'%';$('points').append(dot);
  }
  mark();
}
function velocity(){return line*(.08+.065*Number($('speed').value))}
function mark(){
  const y=page.scrollTop,pct=clamp(y/Math.max(1,limit),0,1);
  $('seek').value=Math.round(pct*1000);$('seek').style.setProperty('--fill',pct*100+'%');
  $('num').textContent=Math.round(pct*100)+'%';
  const seconds=Math.ceil(Math.max(0,limit-y)/velocity());
  $('time').textContent=[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
  let i=0;
  while(i+1<offsets.length&&offsets[i+1]<=y+1)i++;
  if(i===index)return;
  index=i;
  Array.from(words.children).forEach((p,k)=>{p.classList.toggle('past',k<i);p.classList.toggle('current',k===i)});
  jump.selectedIndex=Array.from(jump.options).findLastIndex(o=>Number(o.value)<=i);
  $('jumpTitle').textContent=jump.selectedOptions[0].text;
}
function state(run){
  playing=run;
  $('playLabel').textContent=run?'暂停':'开始';
  go.setAttribute('aria-label',$('playLabel').textContent);
  icon($('playIcon'),run?'pause':'play');
}
function stop(){if(playing)state(false)}
function toggle(){
  if(playing){stop();return}
  if(limit<=1){toast('全文已显示');return}
  if(page.scrollTop>=limit-1)page.scrollTop=0;
  pos=page.scrollTop;last=performance.now();state(true);
}
function tick(t){
  if(playing){
    pos+=clamp(t-last,0,80)*.001*velocity();
    page.scrollTop=pos;
    if(pos>=limit)stop();
  }
  last=t;requestAnimationFrame(tick);
}
function seek(i){
  stop();page.scrollTop=pos=offsets[clamp(i,0,offsets.length-1)];mark();
}
function setSize(n){
  const at=position();
  size=clamp(size+n,22,96);resize(at);store();
}
function speed(){
  const value=Number($('speed').value);$('rate').value=value;
  $('speed').style.setProperty('--fill',100*(value-1)/9+'%');
  if(stageReady)mark();
}
function mode(name){
  const at=position(),enabled=document.body.classList.toggle(name);
  $(name).setAttribute('aria-pressed',String(enabled));
  if(name==='focus')resize(at);
  page.focus({preventScroll:true});
}
function raw(){return $('name').value+'\n'+$('copy').value}
function updateStats(){
  const s=$('copy').value;
  $('stats').textContent=s.replace(/\s/g,'').length+' 字　'+s.split('\n').filter(t=>t.trim()).length+' 段';
  $('save').disabled=!s.trim();
  send('dirty',raw()!==baseline);
}
function edit(fresh){
  stop();
  newDraft=fresh;
  $('editorTitle').textContent=fresh?'新建稿件':'编辑稿件';
  $('name').value=fresh?'':active.title;
  $('copy').value=fresh?'':active.rows.map(r=>r.text).join('\n');
  $('saveHint').textContent=!fresh&&active.original?'仅本页暂存副本，刷新即清空':'仅本页暂存，刷新即清空';
  baseline=raw();updateStats();editor.showModal();
  $('copy').focus();$('copy').setSelectionRange(0,0);$('copy').scrollTop=0;
}
function cancel(){
  if(raw()!==baseline&&!confirm('放弃本次未保存的修改？'))return;
  send('dirty',false);editor.close();
}
async function save(){
  const text=$('copy').value;
  if(!text.trim())return;
  const copy=!newDraft&&active.original;
  const id=newDraft||copy?crypto.randomUUID():active.id;
  let title=$('name').value.trim()||text.trim().split('\n')[0].slice(0,18);
  if(copy&&title===active.title)title+=' · 副本';
  const old=new Map(active.rows.map(r=>[r.text,r]));
  const rows=text.split('\n').map(t=>!newDraft&&old.has(t)?old.get(t):{text:t});
  const item={id,title,rows},fresh=[item,...drafts.filter(x=>x.id!==id)];
  try{
    await send('save',JSON.stringify({drafts:fresh,active:id,size,speed:$('speed').value}));
  }catch{
    $('saveHint').textContent='暂存失败。';return;
  }
  drafts=fresh;send('dirty',false);editor.close();render(item);toast('已暂存，刷新后清空');
}
$('draft').onsubmit=e=>{e.preventDefault();save()};
editor.oncancel=e=>{e.preventDefault();cancel()};
$('cancel').onclick=$('discard').onclick=cancel;
$('copy').oninput=$('name').oninput=updateStats;
$('library').onchange=e=>{
  render([...samples,...drafts].find(d=>d.id===e.target.value));e.target.blur();store();
};
jump.onchange=()=>{seek(Number(jump.value));jump.blur()};
go.onclick=toggle;$('back').onclick=()=>seek(0);$('next').onclick=()=>seek(index+1);
$('edit').onclick=()=>edit(false);$('new').onclick=()=>edit(true);
$('plus').onclick=()=>setSize(2);$('minus').onclick=()=>setSize(-2);
$('speed').oninput=speed;$('speed').onchange=store;
$('seek').oninput=e=>{stop();page.scrollTop=pos=limit*Number(e.target.value)/1000;mark()};
$('mirror').onclick=()=>mode('mirror');
$('focus').onclick=$('exit').onclick=()=>mode('focus');
function command(id){
  if(editor.open){if(id==='save'&&!$('save').disabled)save();return}
  if(id==='save')return;
  $(id)?.click();
}
page.addEventListener('scroll',mark);
page.addEventListener('wheel',stop,{passive:true});
document.addEventListener('keydown',e=>{
  if(editor.open||e.isComposing||e.metaKey||e.ctrlKey||e.altKey||!stageReady)return;
  const keys={' ':toggle,ArrowUp:()=>seek(index-1),ArrowDown:()=>seek(index+1),Home:()=>seek(0),r:()=>seek(0),'+':()=>setSize(2),'=':()=>setSize(2),'-':()=>setSize(-2),f:()=>mode('focus'),m:()=>mode('mirror'),Escape:()=>{stop();if(document.body.classList.contains('focus'))mode('focus')}};
  const fn=keys[e.key];
  if(!fn)return;e.preventDefault();
  if(!e.repeat||['ArrowUp','ArrowDown','+','=','-'].includes(e.key))fn();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
window.addEventListener('resize',()=>{if(stageReady)resize()});
(async()=>{
  try{
    const data=JSON.parse(await send('load')||'{}');
    drafts=data.drafts||[];size=data.size||size;$('speed').value=data.speed||4;
    active=[...samples,...drafts].find(d=>d.id===data.active)||active;
  }catch{toast('暂时无法读取暂存稿件')}
  render(active);speed();requestAnimationFrame(tick);
})();
