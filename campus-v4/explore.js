'use strict';

const $ = id => document.getElementById(id);
const stage = $('stage'), back = $('back'), lane = $('lane'), lion = $('lion'), wipe = $('wipe');
const panel = $('panel'), imageCache = new Map();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const base = 'campus-v4/';
const artBase = base+'hd/';
const liveBase = base+'live/';
const campusGate = campus.find(place => place.id === 28727);
const photoCards = {
  28727: {slot:1, file:'photo-gate.webp', alt:'校门纪念照'},
  28736: {slot:3, file:'photo-track.webp', alt:'校园操场照片'},
  28737: {slot:0, file:'photo-autumn.webp', alt:'秋日银杏照片'}
};
const reactions = {
  28727:'snap', 28723:'read', 28722:'print', 28733:'clap',
  28736:'jump', 28735:'clap', 28737:'read'
};
let index = 0, busy = false, runners = [], distance = 0, holdUntil = 0, lastTime = 0;
let rolling = !reduced.matches, lionPlaying = null, toastTimer = 0, frameId = 0;
let stageScale=1, screenSpan=0, stageInset=0, wrapMargin=0, topLength=0, topEpoch=0;
const page = () => campus[index];
function load(file) {
  if (!imageCache.has(file)) {
    const promise = new Promise((resolve,reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(Error(file));
      im.src = file;
    });
    imageCache.set(file,promise);
    promise.catch(() => imageCache.delete(file));
  }
  return imageCache.get(file);
}
function prepare(p) {
  const files = [liveBase+p.id+'-back.webp',artBase+p.lion.file,...p.cards.map(c=>liveBase+c.file)];
  if (photoCards[p.id]) files.push(base+photoCards[p.id].file);
  return Promise.all(files.map(load));
}
function rect(el,x,y,w,h,p) {
  el.style.left = x/p.w*100+'%'; el.style.top = y/p.h*100+'%';
  el.style.width = w/p.w*100+'%'; el.style.height = h/p.h*100+'%';
}
function controls(p) {
  const gate = p.id===28727;
  const bar = gate ? 375 : (p.id===28722 || p.id===28733 || p.id===28735 ? 355 : 359);
  const boxes = {
    next:[741,bar,177,54], sign:[10,177,166,89],
    memory:[174,bar+5,303,41], photo:[493,bar+4,112,43], send:[621,bar+4,112,43],
    help:[783,19,42,44], settings:[833,19,43,44], share:[885,19,44,44]
  };
  for (const el of $('actions').children) rect(el,...boxes[el.dataset.control],p);
}
function measureLanes() {
  const p=page(),stageWidth=stage.getBoundingClientRect().width;
  if(!stageWidth)return;
  stageScale=stageWidth/p.w;
  screenSpan=lane.getBoundingClientRect().width/stageScale;
  stageInset=(screenSpan-p.w)/2;
  // Keep one shared loop length. It includes room for the rotated photo and its shadow.
  wrapMargin=Math.max(...runners.map(r=>r.span),...p.cards.map(c=>c.w))+8;
  for(const r of runners)pos(r);
}
function pos(r) {
  const period=Math.max(screenSpan+wrapMargin,r.upper?topLength:0);
  const offset=r.start+stageInset-distance+(r.upper?topEpoch:0)+wrapMargin;
  const x=(((offset%period)+period)%period-wrapMargin)*stageScale;
  const dpr=window.devicePixelRatio||1;
  r.node.style.transform='translate3d('+Math.round(x*dpr)/dpr+'px,0,0)';
}
new ResizeObserver(measureLanes).observe(stage);
window.addEventListener('resize',measureLanes);
function animateLanes(now) {
  frameId = 0;
  if (!lane.children.length || !rolling || document.hidden || panel.open || stage.dataset.phase==='leaving') { lastTime=0; return; }
  if (lastTime && now>holdUntil) distance += Math.min(70, now-Math.max(lastTime,holdUntil))*.022;
  lastTime=now;
  for (const r of runners) pos(r);
  frameId=requestAnimationFrame(animateLanes);
}
function playLanes() {
  cancelAnimationFrame(frameId); lastTime=0; frameId=requestAnimationFrame(animateLanes);
}
document.addEventListener('visibilitychange',playLanes);
function pop(el,delay=0) {
  if (reduced.matches) return;
  el.animate([
    {opacity:0,transform:'translateY(.8cqw) scale(.87)'},
    {opacity:1,transform:'translateY(-.14cqw) scale(1.035)',offset:.72},
    {opacity:1,transform:'none'}
  ],{duration:295,delay,fill:'backwards',easing:'cubic-bezier(.2,.76,.28,1)'});
}
function openMemory(text,photo,title){
  if(busy)return;
  campusSound.play('paper');
  const items=[];
  if(photo){const img=new Image();img.className='post-detail';img.src=photo;img.alt='校园照片';items.push(img);}
  if(text){const copy=el('p',text);copy.className='detail-text';items.push(copy);}
  openPanel(title,items);
}
function originalCard(p,card,j){
  const node=document.createElement('button'),sticker=document.createElement('span'),im=new Image();
  node.type='button';node.className='runner';node.style.top=card.y/p.h*100+'%';node.style.width=card.w/p.w*100+'cqw';
  sticker.className='sticker';im.className='original';im.alt='';im.src=liveBase+card.file;
  const lines=inkLayout[p.id].cards[j],copy=lines.map(line=>line.text).join('');
  sticker.append(im,svgArt(card.w,card.h,lines));
  const photo=photoCards[p.id],url=photo?.slot===j?base+photo.file:'';
  if(url){
    const print=new Image(); print.className='print';print.src=url;print.alt=photo.alt;
    print.style.setProperty('--angle',j%2?'5deg':'-6deg');sticker.append(print);
  }
  node.setAttribute('aria-label','查看校园记忆：'+copy);
  node.onclick=()=>openMemory(copy,url,p.name+'的校园记忆');
  node.append(sticker);
  return {node,start:card.x,span:card.w+(url?67:0),upper:j<2};
}
function ownCard(p,post){
  const node=document.createElement('button'),sticker=document.createElement('span');
  node.type='button';node.className='runner own-card';node.dataset.post=post.id;
  const avatar=new Image();avatar.src=liveBase+'avatar.png';avatar.alt='';avatar.className='student';
  sticker.className='sticker own-sticker';sticker.append(avatar);
  const bodyWidth=Math.min(232,Math.max(98,Array.from(post.text).length*12+22));
  let width=51;
  if(post.text){
    const bubble=el('span',post.text);bubble.className='message-paper';bubble.style.width=bodyWidth/p.w*100+'cqw';
    sticker.append(bubble);width+=bodyWidth;
  }
  const url=memoryStore.photoUrl(post);
  if(url){const print=new Image();print.className='own-print';print.src=url;print.alt='我的校园照片';sticker.append(print);width+=68;}
  node.style.width=width/p.w*100+'cqw';
  node.style.top=(p.cards[1].y+p.cards[1].h*.18)/p.h*100+'%';
  node.setAttribute('aria-label','查看我的校园记忆：'+(post.text||'校园照片'));
  node.onclick=()=>openMemory(post.text,url,p.name+' · 我的校园记忆');node.append(sticker);
  return {node,span:width,upper:true,start:0};
}
function arrangeCards(p,arrival=false,posted=false) {
  const originals=p.cards.map((c,j)=>originalCard(p,c,j));
  const mine=memoryStore.list(p.id).map(post=>ownCard(p,post));
  const upper=[originals[0]],gap=p.w*.13;
  topEpoch=distance; topLength=0;
  if(mine.length){
    mine[0].start=Math.min(originals[1].start,p.w-mine[0].span-18);
    upper.push(mine[0]);
    for(const item of [originals[1],...mine.slice(1)]){
      const prev=upper[upper.length-1];
      item.start=Math.max(p.w+10,prev.start+prev.span+gap);
      upper.push(item);
    }
    const last=upper[upper.length-1];
    topLength=last.start+last.span+gap-upper[0].start;
  }else upper.push(originals[1]);
  runners=[...upper,originals[2],originals[3]];
  lane.replaceChildren(...runners.map(r=>r.node));measureLanes();
  if(arrival)runners.forEach((r,i)=>pop(r.node.firstChild,120+Math.min(i,3)*74));
  else if(posted&&mine[0])pop(mine[0].node.firstChild);
}
function render(p,arrival=true) {
  index=campus.indexOf(p);
  back.src=liveBase+p.id+'-back.webp'; back.alt=p.name+'校园场景';
  $('lettering').replaceChildren(svgArt(p.w,p.h,inkLayout[p.id].hud));
  stage.style.setProperty('--ratio',p.w/p.h);
  stage.dataset.place=p.name;
  lionPlaying?.cancel(); lionPlaying=null; $('sparkles').replaceChildren();
  rect(lion,p.lion.x,p.lion.y,p.lion.w,p.lion.h,p);
  lion.firstElementChild.src=artBase+p.lion.file;
  lion.style.opacity='1';
  controls(p);
  lane.style.opacity='1';distance=0;arrangeCards(p,arrival);
  if(arrival) pop(lion,25);
  holdUntil=performance.now()+1450;
  stage.dataset.phase='ready';
  $('status').textContent='已到达'+p.name;
  playLanes();
  if(index===campus.length-1)endingFlow.preload();
  else prepare(campus[index+1]).catch(()=>{});
}
function sleep(ms){return new Promise(resolve=>setTimeout(resolve,ms));}
function tween(duration,draw) {
  return new Promise((resolve,reject)=>{
    const start=performance.now();
    function frame(now) {
      try {
        const t=Math.min(1,(now-start)/duration);draw(t);
        if(t===1)resolve();else requestAnimationFrame(frame);
      } catch(error){reject(error);}
    }
    requestAnimationFrame(frame);
  });
}
async function showLandscape(newImage,p,first=false) {
  const w=p.w,h=p.h,unit=5,ctx=wipe.getContext('2d');
  if(!ctx || reduced.matches)return;
  const screenWidth=stage.getBoundingClientRect().width*devicePixelRatio;
  const density=Math.min(Math.sqrt(8400000/(w*h)),Math.max(1,screenWidth/w));
  wipe.width=Math.round(w*density);wipe.height=Math.round(h*density);
  ctx.setTransform(wipe.width/w,0,0,wipe.height/h,0,0);
  function landscape(image,scene){
    const layer=document.createElement('canvas');
    layer.width=wipe.width;layer.height=wipe.height;
    const paint=layer.getContext('2d');
    paint.scale(layer.width/scene.w,layer.height/scene.h);
    paint.drawImage(image,0,0,scene.w,scene.h);
    paintSigns(paint,scene);
    return layer;
  }
  const outgoing=first?null:landscape(back,page()),incoming=landscape(newImage,p);
  const paper=ctx.createLinearGradient(0,0,0,h);
  paper.addColorStop(0,'#dbe9f7');paper.addColorStop(.63,'#f5f1e4');paper.addColorStop(1,'#eee2ce');
  wipe.hidden=false;
  ctx.fillStyle=paper;ctx.fillRect(0,0,w,h);
  if(outgoing)await tween(175,t=>{
    ctx.fillStyle=paper;ctx.fillRect(0,0,w,h);
    ctx.globalAlpha=1-t*t*(3-2*t);
    ctx.drawImage(outgoing,0,0,w,h);ctx.globalAlpha=1;
  });
  // Each fixed piece of artwork arrives in one pass. Only scenery is tiled.
  const fixed=[
    [8,14,336,105,.70],[380,16,707,61,.65],[780,13,934,65,.74],
    [6,151,185,306,.70],[158,350,743,h,.68],[740,330,w,h,.77]
  ];
  const mask=[[0,2],[3,1]],tiles=[];
  for (let y=0,row=0;y<h;y+=unit,row++) {
    for (let x=0,col=0;x<w;x+=unit,col++) {
      let t=Math.abs((x-w*.53)/w)*.85+Math.abs((y-h*.60)/h)*.64+
              mask[row%2][col%2]*.006;
      for(const [l,top,r,b,at] of fixed){
        if(x<r && x+unit>l && y<b && y+unit>top){t=at;break;}
      }
      tiles.push({x,y,t});
    }
  }
  tiles.sort((a,b)=>a.t-b.t);
  const max=tiles[tiles.length-1].t;let done=0;
  await tween(760,t=>{
    const front=(t*t*(3-2*t))*max+.000001;
    ctx.save();ctx.beginPath();
    while(done<tiles.length && tiles[done].t<=front){
      const tile=tiles[done++];ctx.rect(tile.x,tile.y,unit,unit);
    }
    ctx.clip();ctx.drawImage(incoming,0,0,w,h);ctx.restore();
  });
}
async function next() {
  if(busy || stage.dataset.phase==='loading')return;
  busy=true; clearTimeout(toastTimer); $('toast').hidden=true;
  if(index===campus.length-1){
    try{await endingFlow.show('montage');}finally{busy=false;}
    return;
  }
  const incoming=campus[index+1];
  try {
    const [newImage]=await prepare(incoming);
    campusSound.play('portal');
    stage.dataset.phase='leaving'; playLanes();
    if(!reduced.matches){
      const frames=[{opacity:1},{opacity:0}];
      lane.animate(frames,{duration:145});lion.animate(frames,{duration:145});
      await sleep(145);
    }
    lane.style.opacity='0';lion.style.opacity='0';
    await showLandscape(newImage,incoming);
    render(incoming);
  } catch {
    lane.style.opacity='1';lion.style.opacity='1';stage.dataset.phase='ready';playLanes();
    toast('场景载入失败，请再点一次');
  } finally {
    wipe.hidden=true;busy=false;
  }
}
const stamps={
  heart:['0110110','1222221','1222221','0122210','0012100','0001000'],
  spark:['0001000','0002000','0012100','1222221','0012100','0002000','0001000'],
  note:['0011110','0022210','0020010','0120120','1221220','0110110']
};
function charm(type,i) {
  const shape=stamps[type], art=document.createElement('canvas');art.className='charm';
  art.width=shape[0].length;art.height=shape.length;
  const pen=art.getContext('2d'), colours=type==='heart'?['','#803a4c','#ff93a5']:['','#9c6036','#ffdc64'];
  shape.forEach((row,y)=>[...row].forEach((n,x)=>{if(n!=='0'){pen.fillStyle=colours[+n];pen.fillRect(x,y,1,1);}}));
  art.style.left=[18,69,46][i]+'%';art.style.top=[25,16,9][i]+'%';
  $('sparkles').append(art);
  const dx=[-.95,.85,.23][i];
  const a=art.animate([
    {opacity:0,transform:'scale(.4)'},
    {opacity:1,transform:'translate('+dx*.56+'cqw,-.8cqw) scale(1.12)',offset:.30},
    {opacity:0,transform:'translate('+dx+'cqw,-2.4cqw) scale(.68)'}
  ],{duration:620,delay:i*65,fill:'both',easing:'ease-out'});
  a.onfinish=()=>art.remove();
}
const poses={
  snap:['scale(1.07,.92)','translateY(-6%) rotate(-5deg)','translateY(-3%) rotate(3deg)'],
  read:['rotate(-5deg) scale(1.02,.98)','rotate(6deg) translateY(-3%)','rotate(-2deg)'],
  print:['rotate(4deg) scale(1.07,.93)','translateY(-9%) rotate(-7deg)','rotate(3deg)'],
  clap:['scale(1.06,.93) rotate(-3deg)','translateY(-6%) rotate(5deg)','rotate(-4deg)'],
  jump:['scale(1.12,.86)','translateY(-19%) scale(.96,1.05)','translateY(-4%) rotate(4deg)']
};
function pet(){
  if(busy || lionPlaying?.playState==='running')return;
  const kind=reactions[page().id],pose=poses[kind];
  const motion=reduced.matches?[{opacity:1},{opacity:.8},{opacity:1}]:
    ['none',...pose,'none'].map(transform=>({transform}));
  lionPlaying=lion.firstElementChild.animate(motion,{duration:reduced.matches?180:600,easing:'ease-in-out'});
  if(!reduced.matches)for(let i=0;i<3;i++)charm(kind==='read'?'heart':kind==='clap'&&i===1?'note':'spark',i);
  campusSound.play(kind);
}
lion.addEventListener('click',pet);
function toast(txt){
  const el=$('toast');el.textContent=txt;el.hidden=false;clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>el.hidden=true,2150);
}
function el(tag,text){const node=document.createElement(tag);node.textContent=text;return node;}
function openPanel(title,nodes,actions=[['知道了',()=>panel.close()]]) {
  if(panel.open)panel.close();
  $('panelTitle').textContent=title;$('panelBody').replaceChildren(...nodes);
  const buttons=actions.map(([name,fn],i)=>{
    const b=el('button',name);b.type='button';if(actions.length>1 && i===0)b.className='secondary';b.onclick=fn;return b;
  });
  $('panelActions').replaceChildren(...buttons);panel.showModal();playLanes();
}
panel.addEventListener('close',playLanes);
panel.addEventListener('click',e=>{if(e.target===panel){const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close();}});
function compose(wantPhoto=false){
  campusSound.play('paper');
  const p=page(),area=document.createElement('textarea'),picker=document.createElement('input');
  area.maxLength=80;area.placeholder='写下你在'+p.name+'的校园记忆…';area.setAttribute('aria-label','校园记忆');
  picker.type='file';picker.accept='image/*';picker.hidden=true;picker.id='picker';
  const tools=el('div',''),attach=el('button','添加照片'),remove=el('button','移除照片');
  tools.className='attachment-tools';attach.type=remove.type='button';remove.hidden=true;
  tools.append(attach,remove);
  const preview=new Image(),msg=el('p','');
  preview.className='draft-photo';preview.alt='待发送的校园照片';preview.hidden=true;
  msg.className='draft-status';msg.setAttribute('role','status');
  let photo=null,previewURL='',revision=0,decoding=false,sending=false;
  function update(){
    submit.disabled=sending||decoding||(!area.value.trim()&&!photo);
    attach.disabled=remove.disabled=area.disabled=sending;
    attach.textContent=photo?'更换照片':'添加照片';remove.hidden=!photo;
  }
  function clearPreview(){
    if(previewURL)URL.revokeObjectURL(previewURL);
    previewURL='';photo=null;preview.removeAttribute('src');preview.hidden=true;
  }
  attach.onclick=()=>{picker.value='';picker.click();};
  remove.onclick=()=>{revision++;decoding=false;clearPreview();msg.textContent='';update();};
  picker.onchange=async()=>{
    const file=picker.files[0];if(!file)return;
    const token=++revision,url=URL.createObjectURL(file),test=new Image();
    decoding=true;msg.textContent='';update();
    try{
      test.src=url;await test.decode();
      if(token!==revision||!panel.open){URL.revokeObjectURL(url);return;}
      clearPreview();photo=file;previewURL=url;preview.src=url;preview.hidden=false;
      campusSound.play('snap');
    }catch{
      URL.revokeObjectURL(url);
      if(token===revision)msg.textContent='这张照片无法打开，请重新选择。';
    }finally{if(token===revision){decoding=false;update();}}
  };
  area.oninput=update;
  async function send(){
    const text=area.value.trim();
    if(sending||decoding||(!text&&!photo))return;
    sending=true;update();
    try{
      const {persisted}=await memoryStore.publish(p.id,text,photo);
      if(panel.open&&area.isConnected)panel.close();
      if(page().id===p.id){arrangeCards(p,false,true);playLanes();}
      campusSound.play('sent');
      toast('已加入'+p.name+'弹幕'+(persisted?'':'，本次浏览可见'));
    }catch{
      msg.textContent='发送未完成，请再试一次。';sending=false;update();
    }
  }
  const saved=memoryStore.list(p.id)[0],nodes=[area,picker,tools,preview,msg];
  if(saved?.text){const last=el('p','上次留下的记忆 · '+saved.text);last.className='saved';nodes.push(last);}
  openPanel(p.name+'的校园记忆',nodes,[['取消',()=>panel.close()],['发送留言',send]]);
  const submit=$('panelActions').lastElementChild;update();
  panel.addEventListener('close',()=>{revision++;clearPreview();},{once:true});
  area.focus();if(wantPhoto)attach.click();
}
function settings(){
  const toggle=(name,value)=>{const l=el('label',''),c=document.createElement('input');c.type='checkbox';c.checked=value;l.append(c,document.createTextNode(name));return [l,c];};
  const [a,run]=toggle('弹幕循环滚动',rolling);
  const [b,music]=toggle('背景音乐',campusSound.preferences.music);
  const [c,effects]=toggle('互动音效',campusSound.preferences.effects);
  openPanel('设置',[a,b,c],[['保存',()=>{
    rolling=run.checked;campusSound.set(music.checked,effects.checked);panel.close();playLanes();
  }]]);
}
async function share(){
  const entryUrl = location.protocol === 'file:' || ['localhost','127.0.0.1'].includes(location.hostname)
    ? 'https://campus-memory-door-ecnu-26.knowingbeak8.chatgpt.site/'
    : location.origin + location.pathname;
  try{if(navigator.share){await navigator.share({title:document.title,url:entryUrl});return;}
    await navigator.clipboard.writeText(entryUrl);
    if($('ending').hidden)toast('链接已复制');else openPanel('分享校园探索',[el('p','体验链接已复制。')]);
  }catch(e){if(e.name!=='AbortError')openPanel('分享校园探索',[el('p',entryUrl)]);}
}
const commands={next,sign:next,memory:compose,send:compose,photo:()=>compose(true),settings,share,
  help:()=>openPanel('校园探索玩法',[
    el('p','点击右下角「下一地点」穿过任意门。走完七站后进入校园蒙太奇。选择照片授权后，可以查看线下快闪活动。'),
    el('p','点点小花狮，看看它的动作。你也可以沿途写下留言，或把自己的照片挂到弹幕旁。')
  ])};
$('actions').addEventListener('click',e=>{const key=e.target.dataset.control;if(key&&!busy)commands[key]?.();});
const welcome=$('welcome'),exploration=$('exploration');
let entering=false,swipeStart=null;
async function enterCampus(){
  if(entering||welcome.hidden)return;
  entering=true;$('coverError').hidden=true;
  campusSound.activate();
  try{
    const [images]=await Promise.all([prepare(campusGate),memoryStore.ready]);
    campusSound.play('portal');
    exploration.hidden=false;welcome.hidden=true;
    await showLandscape(images[0],campusGate,true);
    render(campusGate);
    exploration.inert=false;
    stage.setAttribute('tabindex','-1');stage.focus({preventScroll:true});
  }catch{
    exploration.hidden=true;exploration.inert=true;welcome.hidden=false;
    $('coverError').textContent='校园场景暂时未载入，请再次点击「开始探索」。';
    $('coverError').hidden=false;
  }finally{wipe.hidden=true;entering=false;}
}
$('begin').onclick=enterCampus;$('swipeBegin').onclick=enterCampus;
welcome.addEventListener('pointerdown',e=>{
  if(e.isPrimary&&e.button===0)swipeStart={id:e.pointerId,x:e.clientX,y:e.clientY};
});
welcome.addEventListener('pointercancel',()=>{swipeStart=null;});
welcome.addEventListener('pointerup',e=>{
  if(!swipeStart||e.pointerId!==swipeStart.id)return;
  const dx=swipeStart.x-e.clientX,dy=Math.abs(e.clientY-swipeStart.y);swipeStart=null;
  if(dx>=46&&dx>dy*1.4)enterCampus();
});
document.addEventListener('keydown',e=>{
  if(!welcome.hidden&&e.key==='ArrowLeft'){e.preventDefault();enterCampus();}
});
prepare(campusGate).catch(()=>{});

