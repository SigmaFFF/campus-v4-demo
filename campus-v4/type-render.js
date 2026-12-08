'use strict';
const svgNS='http://www.w3.org/2000/svg';
const typeFamily='"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
const typeMeasure=document.createElement('canvas').getContext('2d');
const glyphCache=new Map();

function fittedType(spec) {
  if(glyphCache.has(spec))return glyphCache.get(spec);
  const [x,y,w,h]=spec.box,weight=spec.style==='bold'?750:560;
  const font=weight+' 100px '+typeFamily;
  typeMeasure.font=font;
  const m=typeMeasure.measureText(spec.text);
  const sx=w/Math.max(1,m.actualBoundingBoxRight+m.actualBoundingBoxLeft);
  const sy=h/Math.max(1,m.actualBoundingBoxAscent+m.actualBoundingBoxDescent);
  const result={font,weight,sx,sy,tx:x+sx*m.actualBoundingBoxLeft,ty:y+sy*m.actualBoundingBoxAscent};
  glyphCache.set(spec,result);return result;
}
function svgArt(width,height,specs) {
  const art=document.createElementNS(svgNS,'svg');
  art.setAttribute('viewBox','0 0 '+width+' '+height);art.setAttribute('aria-hidden','true');
  art.setAttribute('preserveAspectRatio','none');art.classList.add('live-ink');
  for(const s of specs){
    const mark=document.createElementNS(svgNS,s.path?'path':'text');
    if(s.path){mark.setAttribute('d',s.path);mark.setAttribute('fill-rule','evenodd');}
    else {
      const f=fittedType(s);
      mark.setAttribute('transform','matrix('+[f.sx,0,0,f.sy,f.tx,f.ty].join(' ')+')');
      mark.setAttribute('font-family',typeFamily);mark.setAttribute('font-size','100');
      mark.setAttribute('font-weight',f.weight);mark.textContent=s.text;
    }
    mark.setAttribute('fill',s.color||'#25252d');art.append(mark);
  }
  return art;
}
function paintSigns(ctx,p){
  for(const s of inkLayout[p.id].hud){
    ctx.save();ctx.fillStyle=s.color;
    if(s.path){ctx.fill(new Path2D(s.path),'evenodd');}
    else{const f=fittedType(s);ctx.transform(f.sx,0,0,f.sy,f.tx,f.ty);ctx.font=f.font;ctx.fillText(s.text,0,0);}
    ctx.restore();
  }
}
for(const p of Object.values(inkLayout)){
  p.cards=p.cards.map(lines=>lines.map(([text,...box])=>({text,box})));
}

