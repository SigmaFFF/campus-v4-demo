'use strict';
const endingFlow=(()=>{
  const root=document.getElementById('ending'),frame=document.getElementById('endingFrame');
  const folder='campus-v4/ending/', consentKey='campus-montage-consent-v1', place='ending-gallery';
  let scene='', drawing=false,carousel=0, examples=[], booth=[],read=false,grant=false,playCleanup=null;
  try{grant=localStorage.getItem(consentKey)==='yes';}catch{}
  const cache={};
  const config={
    montage:{width:2280,cut:345,split:1341,bottom:909,head:'校园蒙太奇影片'},
    finish:{width:2276,cut:459,split:940,bottom:911,head:'线上探索结束 · 线下快闪活动'}
  };
  function crop(img,x,y,w,h){
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;
    const c=cv.getContext('2d');c.drawImage(img,x,y,w,h,0,0,w,h);
    try{return cv.toDataURL('image/jpeg',.96);}catch{return null;}
  }
  async function prepareScene(name){
    const img=await load(folder+name+'.png');cache[name]=img;
    if(name==='montage'&&!examples.length){
      const boxes=[[882,535,193,115,'秋日红砖楼'],[1101,535,193,115,'银杏树下'],[882,671,193,118,'校园操场']];
      examples=boxes.map(([x,y,w,h,title],i)=>({url:crop(img,x,y,w,h)||base+['photo-gate.webp','photo-autumn.webp','photo-track.webp'][i],title}));
    }
    if(name==='finish'&&!booth.length){
      booth=[[168,615,708,234,'快闪活动展位'],[187,624,404,211,'现场照片展示'],[539,657,326,176,'拍立得相机与纪念相框']].map(([x,y,w,h,title])=>({url:crop(img,x,y,w,h),rect:[x,y,w,h],title}));
    }
  }
  function remember(value){
    grant=value;read=value;
    try{localStorage.setItem(consentKey,value?'yes':'no');}catch{}
  }
  function photos(){
    return [...campus.map(p=>p.id),place].flatMap(id=>memoryStore.list(id)).filter(p=>p.photo)
      .sort((a,b)=>b.created-a.created).map(p=>({url:memoryStore.photoUrl(p),title:p.text||((campus.find(c=>c.id===p.place)?.name||'我的相册')+' · 校园照片')}));
  }
  function region(key,x,y,w,h,cls=''){
    const node=el('section',''),spec=config[scene];node.className='end-region '+cls;
    for(const [k,v] of Object.entries({x:x/spec.width*100+'%',y:y/1048*100+'%',w:w/spec.width*100+'%',h:h/1048*100+'%','region-ratio':w/h}))node.style.setProperty('--'+k,v);
    node.style.backgroundImage='url("'+folder+scene+'.png")';
    node.style.backgroundSize=spec.width/w*100+'% '+1048/h*100+'%';
    node.style.backgroundPosition=(spec.width===w?0:x/(spec.width-w)*100)+'% '+(1048===h?0:y/(1048-h)*100)+'%';
    node.dataset.region=key;node.box={x,y,w,h};frame.append(node);return node;
  }
  function at(parent,node,x,y,w,h){
    const box=parent.box;
    Object.assign(node.style,{position:'absolute',left:(x-box.x)/box.w*100+'%',top:(y-box.y)/box.h*100+'%',width:w/box.w*100+'%',height:h/box.h*100+'%'});
    parent.append(node);return node;
  }
  function button(parent,label,action,x,y,w,h){
    const node=el('button','');node.type='button';node.className='end-spot';node.setAttribute('aria-label',label);node.onclick=action;
    if(parent)return at(parent,node,x,y,w,h);node.textContent=label;return node;
  }
  function value(parent,text,classes,x,y,w,h,size){
    const n=el('span',text);n.className=classes;if(size)n.style.fontSize=size/parent.box.w*100+'cqw';return at(parent,n,x,y,w,h);
  }
  function check(parent,label,state,action,x,y,w,h){
    const b=button(parent,label,action,x,y,w,h);b.dataset.mark='';b.setAttribute('role','checkbox');b.setAttribute('aria-checked',String(state));return b;
  }
  function petal(container,x,y){
    campusSound.play('snap');if(reduced.matches)return;
    for(let j=0;j<3;j++){
      const h=el('span','♥');h.className='end-heart';h.setAttribute('aria-hidden','true');at(container,h,x+j*27,y-Math.sin(j)*18,40,40);
      h.style.animationDelay=j*55+'ms';setTimeout(()=>h.remove(),900);
    }
  }
  function details(){
    openPanel('照片使用授权说明',[el('p','活动设计拟将自愿授权的照片用于毕业季校园蒙太奇的创作、校园回顾展示与纪念留存。'),
      el('p','当前体验将照片和授权选择保存在这台设备的浏览器中。可以暂不授权，继续查看快闪活动，也可以在结束页修改选择。')]);
  }
  function gallery(){
    campusSound.play('paper');
    const mine=photos(),grid=el('div','');grid.className='end-gallery';
    for(const item of mine.length?mine:examples){const img=new Image();img.src=item.url;img.alt=item.title;grid.append(img);}
    openPanel(mine.length?'我的上传内容 · '+mine.length+' 张':'校园示例 · 3 张',[grid,el('p',mine.length?'照片保存在当前浏览器。':'还没有添加照片。可以用「继续上传」加入自己的校园记忆。')]);
  }
  async function upload(){
    const input=el('input','');input.type='file';input.accept='image/*';input.multiple=true;input.setAttribute('aria-label','选择校园照片');
    const msg=el('p','可以一次选多张照片，保存在本机相册。');msg.setAttribute('role','status');
    let saving=false;
    openPanel('继续上传',[input,msg],[['取消',()=>{if(!saving)panel.close();}],['加入相册',async()=>{
      if(saving||!input.files.length)return;saving=true;const files=Array.from(input.files);input.disabled=true;
      const btns=[...$('panelActions').children];btns.forEach(b=>b.disabled=true);
      let success=0,failed=0,persistent=true;
      for(const file of files){
        const url=URL.createObjectURL(file),img=new Image();
        try{img.src=url;await img.decode();const item=await memoryStore.publish(place,'',file);persistent=persistent&&item.persisted;success++;}
        catch{failed++;}finally{URL.revokeObjectURL(url);}
      }
      saving=false;
      if(scene==='montage')paint();if(!input.isConnected||!panel.open)return;
      openPanel('校园相册',[el('p','已加入 '+success+' 张照片。'+(failed?failed+' 张图片无法读取。':'')+(persistent?'':'部分照片仅本次浏览可见。'))]);
      if(success)campusSound.play('sent');
    }]]);
    const submit=$('panelActions').lastElementChild;submit.disabled=true;input.onchange=()=>submit.disabled=!input.files.length;
  }
  function reel(){
    campusSound.play('clap');
    const mine=photos(),slides=mine.length?mine:examples,player=el('div',''),img=new Image(),caption=el('p',''),bar=el('div','');
    player.className='end-player';player.append(img);bar.className='end-player-controls';caption.className='end-caption';
    const toggle=el('button','暂停'),range=el('input',''),clock=el('span','');range.type='range';range.min=0;range.max=slides.length*4;range.step=.1;range.setAttribute('aria-label','预览进度');bar.append(toggle,range,clock);
    let position=0,previous=performance.now(),playing=true,raf=0,old=-1;
    function draw(){const i=Math.min(slides.length-1,Math.floor(position/4));if(i!==old){img.src=slides[i].url;img.alt=slides[i].title;caption.textContent=slides[i].title;old=i;}range.value=position;clock.textContent=Math.floor(position)+' / '+range.max+' 秒';toggle.textContent=playing?'暂停':position>=Number(range.max)?'重播':'播放';}
    function tick(now){if(!panel.open||!player.isConnected)return;if(playing&&!document.hidden){position=Math.min(Number(range.max),position+Math.min((now-previous)/1000,.2));if(position>=Number(range.max))playing=false;}previous=now;draw();raf=requestAnimationFrame(tick);}
    toggle.onclick=()=>{if(position>=Number(range.max))position=0;playing=!playing;previous=performance.now();draw();};range.oninput=()=>{position=Number(range.value);draw();};
    openPanel(mine.length?'我的校园照片预览':'校园蒙太奇 · 示例预览',[player,bar,caption],[['关闭预览',()=>panel.close()]]);
    playCleanup?.();const stop=()=>{cancelAnimationFrame(raf);};playCleanup=stop;panel.addEventListener('close',stop,{once:true});draw();raf=requestAnimationFrame(tick);
  }
  function activity(){
    const link=el('a','在地图中查看活动地点');link.className='end-map';link.href='https://uri.amap.com/search?keyword='+encodeURIComponent('华东师范大学闵行校区大学生活动中心')+'&city='+encodeURIComponent('上海');link.target='_blank';link.rel='noopener noreferrer';
    openPanel('线下快闪活动',[el('p','6 月 16 日至 6 月 20 日，每天 10:00–18:00。'),el('p','华东师范大学闵行校区 · 大学生活动中心广场'),el('p','领取定制拍立得相框，参与现场拍摄与共创留言，参观毕业记忆墙和影片预告。'),link]);
  }
  function toolsFor(header,coords){
    const tools=[['玩法说明',commands.help],['设置',settings],['分享',share]];
    const mobile=el('nav','');mobile.className='end-mobile-tools';
    tools.forEach(([label,fn],i)=>{const [x,y,w,h]=coords[i];button(header,label,fn,x,y,w,h);mobile.append(button(null,label,fn));});frame.append(mobile);
  }
  function montage(header,left,right){
    toolsFor(header,[[1470,68,82,85],[1570,68,82,85],[1666,68,86,85]]);
    value(header,'07','end-value end-number',1023,91,47,38,31);
    const marks=value(header,'','end-value end-progress',1165,92,255,39);for(let i=0;i<8;i++)marks.append(el('i',''));
    button(left,'播放校园蒙太奇照片预览',reel,67,482,780,386);
    const mine=photos(),time=value(left,'照片预览 · '+(mine.length||examples.length)*4+' 秒','end-control-note',613,780,190,46,24);
    time.style.pointerEvents='none';
    value(left,mine.length?'你的上传内容（共 '+mine.length+' 张）':'校园示例（共 3 张）','end-value',943,470,359,55,31);
    const slots=[[880,531],[1100,531],[880,668]];
    for(let i=0;i<3;i++){const [x,y]=slots[i];if(mine.length){const b=button(left,mine[i]?'查看我的照片':'添加校园照片',mine[i]?gallery:upload,x,y,200,125);b.classList.add('end-thumb');if(mine[i]){const im=new Image();im.src=mine[i].url;im.alt=mine[i].title;b.append(im);}else{b.textContent='＋';b.style.fontSize='4cqw';}}else button(left,'查看校园示例照片',gallery,x,y,200,125);}
    button(left,'继续上传',upload,1095,665,203,134);
    button(left,'查看全部照片',gallery,934,805,309,69);
    button(right,'点一点小花狮',()=>petal(right,1452,452),1395,413,210,214);
    let box;const flip=()=>{read=!read;box.setAttribute('aria-checked',String(read));};box=check(right,'已阅读照片使用授权说明',read,flip,1484,667,41,40);
    button(right,'切换已阅读状态',flip,1530,657,446,60);
    button(right,'查看照片使用授权详情',details,1982,650,171,66);
    button(right,'同意授权并继续',()=>{if(!read){openPanel('照片使用授权',[el('p','请先阅读授权说明并勾选，再确认授权。你也可以选择「暂不授权」继续。')]);return;}remember(true);show('finish');},1374,730,553,146);
    button(right,'暂不授权，继续',()=>{remember(false);show('finish');},1943,741,287,116);
  }
  function finish(header,left,right){
    toolsFor(header,[[1737,61,69,78],[1853,61,72,78],[1974,61,70,78]]);
    button(header,'点一点小花狮',()=>petal(header,1030,165),975,148,201,177);
    const photo=value(left,'','end-activity-pic',165,612,717,240);const sheet=el('div','');photo.append(sheet);
    const dots=value(left,'','end-dots',476,863,119,35);
    function select(n){carousel=(n+3)%3;const item=booth[carousel];if(item.url){sheet.style.backgroundImage='url("'+item.url+'")';}else{const [x,y,w,h]=item.rect;sheet.style.backgroundImage='url("'+folder+'finish.png")';sheet.style.backgroundSize=(2276/w*100)+'% '+(1048/h*100)+'%';sheet.style.backgroundPosition=(x/(2276-w)*100)+'% '+(y/(1048-h)*100)+'%';}photo.setAttribute('aria-label',item.title);[...dots.children].forEach((b,i)=>b.setAttribute('aria-current',String(carousel===i)));}
    function turnPhoto(n){if((n+3)%3!==carousel){campusSound.play('paper');select(n);}}
    for(let i=0;i<3;i++){const b=el('button','');b.type='button';b.setAttribute('aria-label',booth[i].title);b.onclick=()=>turnPhoto(i);dots.append(b);}
    select(carousel);
    for(const [label,step,x,y,w,h] of [['上一张活动图',-1,126,691,69,69],['下一张活动图',1,854,691,69,69]]){
      const b=button(left,label,()=>turnPhoto(carousel+step),x,y,w,h);b.classList.add('end-arrow');
      b.style.backgroundSize=(2276/w*100)+'% '+(1048/h*100)+'%';b.style.backgroundPosition=(x/(2276-w)*100)+'% '+(y/(1048-h)*100)+'%';
    }
    button(right,'前往线下快闪参与活动',activity,1045,663,1033,135);
    const edit=()=>show('montage');
    check(right,'修改照片授权选择',grant,edit,1930,827,44,42);button(right,'查看或修改授权选择',edit,1980,813,182,64);
  }
  function paint(){
    frame.replaceChildren();const cfg=config[scene];frame.style.setProperty('--aspect',cfg.width/1048);frame.dataset.ending=scene;frame.setAttribute('aria-label',cfg.head);
    const header=region('top',0,0,cfg.width,cfg.cut,'end-head');
    const left=region('left',0,cfg.cut,cfg.split,cfg.bottom-cfg.cut);
    const right=region('right',cfg.split,cfg.cut,cfg.width-cfg.split,cfg.bottom-cfg.cut);
    const foot=region('footer',0,cfg.bottom,cfg.width,1048-cfg.bottom,'end-foot');
    if(scene==='montage')montage(header,left,right);else finish(header,left,right);
    const replay=button(null,scene==='finish'?'再逛一次校园':'从校门重新探索',backToGate);foot.append(replay);
  }
  async function show(name){
    if(drawing)return;drawing=true;
    try{
      await prepareScene(name);await memoryStore.ready;scene=name;read=grant;
      lane.replaceChildren();runners=[];cancelAnimationFrame(frameId);exploration.inert=true;exploration.hidden=true;root.hidden=false;root.scrollTop=0;
      paint();campusSound.scene(name);campusSound.play(name==='finish'?'finish':'album');
      [...frame.querySelectorAll('.end-region')].forEach((n,i)=>{n.style.animationDelay=i===0?'0ms':(150+i*60)+'ms';n.classList.add('end-fresh');});frame.focus({preventScroll:true});
    }catch{openPanel('页面暂时无法载入',[el('p','请检查网络，再试一次。')],[['关闭',()=>panel.close()],['重新载入',()=>{panel.close();show(name);}]]);
    }finally{drawing=false;}
  }
  async function backToGate(){
    if(drawing)return;drawing=true;
    try{
      await prepare(campusGate);root.hidden=true;scene='';exploration.hidden=false;exploration.inert=false;
      render(campusGate);campusSound.scene('campus');campusSound.play('portal');stage.focus({preventScroll:true});
    }
    catch{openPanel('校园暂时无法载入',[el('p','请稍后再试一次。')]);}finally{drawing=false;}
  }
  return {show,preload:()=>prepareScene('montage').catch(()=>{})};
})();
