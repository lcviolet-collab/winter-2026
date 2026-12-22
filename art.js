const palette={gold:'#b48a36',silver:'#a3a6a2',bronze:'#8e5b3e'};
function ellipse(c,x,y,rx,ry,fill,stroke,width=2){c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}}
function stroke(c,color,w){c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.stroke()}
function flower(c,x,y,r,col){for(let i=0;i<6;i++){let a=i*Math.PI/3;ellipse(c,x+Math.cos(a)*r*.7,y+Math.sin(a)*r*.7,r*.48,r*.48,col)}ellipse(c,x,y,r*.35,r*.35,'#eecb79','#a9754b',1)}
export function draw(p={},options={}){
 const cv=document.createElement('canvas');cv.width=200;cv.height=140;const c=cv.getContext('2d');c.scale(2,2);const k=p.kind;
 if(k==='button'){
  const rx=p.shape==='oval'?38:33,ry=p.shape==='oval'?29:32,rim=palette[p.rim]||'#a9895b';
  if(p.shape==='square'){
   const l=50-rx,r=50+rx,t=35-ry,b=35+ry,k=7;c.beginPath();c.moveTo(l+k,t);c.lineTo(r-k,t);c.quadraticCurveTo(r,t,r,t+k);c.lineTo(r,b-k);c.quadraticCurveTo(r,b,r-k,b);c.lineTo(l+k,b);c.quadraticCurveTo(l,b,l,b-k);c.lineTo(l,t+k);c.quadraticCurveTo(l,t,l+k,t);c.closePath();c.fillStyle=p.baseColor||'#e8c8a6';c.fill();stroke(c,rim,5);
  }else{ellipse(c,50,35,rx,ry,p.baseColor||'#e8c8a6',rim,5);ellipse(c,50,35,rx-5,ry-5,null,'#fff9ea',.9)}
  // Motif gets its own top area, well clear of the central hole pattern.
  if(p.motif==='flower')flower(c,50,15,6.1,'#94647a');
  if(p.motif==='stripe'){c.beginPath();c.moveTo(33,18);c.lineTo(66,13);c.moveTo(33,23);c.lineTo(66,18);stroke(c,'#758ca2',2)}
  if(p.motif==='heart'){c.beginPath();c.moveTo(50,23);c.bezierCurveTo(34,12,44,7,50,13);c.bezierCurveTo(56,7,66,12,50,23);c.fillStyle='#a56c77';c.fill()}
  const holes=p.holes===2?[[40,40],[60,40]]:[[40,33],[60,33],[40,49],[60,49]];
  for(const [x,y] of holes)ellipse(c,x,y,4.7,4.7,'#352e28','#fffdf1',1);
 }
 else if(k==='knot'||k==='knotHalf'){const half=k==='knotHalf'&&!options.full, col=p.color||'#a67976';const n=p.loopsPerSide||3;for(const side of half?[-1]:[-1,1]){for(let i=0;i<n;i++){const angle=(i-(n-1)/2)*.63;const x=50+side*(14+i%2*2);const y=33+(i-(n-1)/2)*14;c.save();c.translate(x,y);c.rotate(side*angle);ellipse(c,0,0,16,6,null,col,3.1);c.restore()}c.beginPath();c.moveTo(50,34);c.quadraticCurveTo(50+side*18,46,50+side*28,54);if(p.tail==='curved')c.quadraticCurveTo(50+side*40,43,50+side*34,38);stroke(c,col,3.1)}ellipse(c,50,34,4,5,col);if(half){c.beginPath();c.setLineDash([3,3]);c.moveTo(51,6);c.lineTo(51,65);stroke(c,'#af9d80',1);c.setLineDash([])}}
 else if(k==='hatBase'||k==='hat'||k==='hatAccessory'){let v=p.variant;let chosen=options.variants||[];if(k==='hatAccessory'){switch(v){case 'wideBrim':ellipse(c,50,43,39,10,'#d7b989','#98744e');break;case 'narrowBrim':ellipse(c,50,43,24,9,'#d7b989','#98744e');break;case 'ribbon':c.fillStyle='#a55f68';c.fillRect(21,30,58,9);c.beginPath();c.moveTo(48,34);c.lineTo(31,15);c.lineTo(29,42);c.closePath();c.fill();c.beginPath();c.moveTo(52,34);c.lineTo(68,15);c.lineTo(70,42);c.closePath();c.fill();break;case 'belt':c.fillStyle='#6c4936';c.fillRect(20,28,60,12);c.strokeStyle='#d9b56b';c.lineWidth=3;c.strokeRect(45,27,12,14);break;case 'flower':flower(c,50,35,16,'#bc778a');break;case 'feather':c.save();c.translate(50,33);c.rotate(.5);ellipse(c,0,0,9,24,'#839d90','#547367');c.beginPath();c.moveTo(0,-19);c.lineTo(0,29);stroke(c,'#547367',1.5);c.restore();break}}else {ellipse(c,50,51,chosen.includes('wideBrim')||k==='hat'?44:chosen.includes('narrowBrim')?25:30,9,'#d5b283','#9b7549');c.beginPath();c.moveTo(27,48);c.lineTo(30,25);c.quadraticCurveTo(50,12,70,25);c.lineTo(73,48);c.quadraticCurveTo(50,55,27,48);c.fillStyle='#edd3aa';c.fill();stroke(c,'#9b7549',2);if(chosen.includes('ribbon')||chosen.includes('belt')||k==='hat'){c.beginPath();c.moveTo(28,43);c.quadraticCurveTo(50,50,72,43);stroke(c,chosen.includes('belt')?'#795543':'#a76673',6)}if(chosen.includes('flower')||k==='hat')flower(c,69,43,6,'#cb8191');if(chosen.includes('feather'))ellipse(c,75,30,4,15,'#86a299','#546b5e',1)}}
 else if(k==='swatch'){c.save();c.translate(50,35);c.rotate(-.15);c.fillStyle='#74988e';c.fillRect(-30,-24,60,48);for(let i=-19;i<24;i+=13)for(let j=-22;j<30;j+=17)flower(c,j,i,4,'#e8d9b9');c.restore()}
 else if(k==='umbrella'){c.beginPath();c.moveTo(12,32);c.quadraticCurveTo(50,-12,88,32);for(let i=0;i<4;i++)c.quadraticCurveTo(78-i*19,23,69-i*19,32);c.closePath();c.fillStyle='#768b9c';c.fill();stroke(c,'#496c78',1.7);c.beginPath();c.moveTo(50,10);c.lineTo(50,57);c.quadraticCurveTo(50,69,60,63);stroke(c,'#88694c',2.5)}
 else if(k==='collection'){for(let x=10;x<100;x+=20)ellipse(c,x,35,7,7,'#9a7b58');}
 else if(k==='creamJar'){
  c.fillStyle='#e1d2b7';c.fillRect(20,27,60,31);ellipse(c,50,58,30,7,'#e1d2b7','#92775e',1.4);ellipse(c,50,27,30,9,'#d3ba93','#92775e',1.4);flower(c,50,24,5,'#9c6b72');c.fillStyle='#f9f1db';c.fillRect(22,34,56,15);c.fillStyle='#473a30';c.textAlign='center';c.font='bold 7px sans-serif';c.fillText(p.label||'',50,44);
 }
 else if(k==='hairOil'){
  c.fillStyle='#a59d6e';c.fillRect(37,10,26,11);c.fillStyle='#c7a06d';c.fillRect(30,21,40,42);ellipse(c,50,23,20,5,'#c7a06d','#96754f');c.fillStyle='#fff3d9';c.fillRect(31,36,38,16);c.fillStyle='#473a30';c.textAlign='center';c.font='bold 7px sans-serif';c.fillText('HAIR OIL',50,46);
 }
 else if(k==='penBox'){
  c.fillStyle='#9c7b64';c.fillRect(8,22,84,28);c.strokeStyle='#594639';c.strokeRect(8,22,84,28);c.fillStyle='#fff3d9';c.textAlign='center';c.font='bold 8px sans-serif';c.fillText('FOUNTAIN PEN',50,39);
 }
 else if(k==='bowl'){
  ellipse(c,50,27,41,14,'#eee1c8','#9a8068',1.5);c.beginPath();c.moveTo(9,27);c.quadraticCurveTo(14,58,50,60);c.quadraticCurveTo(86,58,91,27);c.fillStyle='#dfc7a3';c.fill();stroke(c,'#9a8068',1.5);for(let i=0;i<(p.marks||0);i++)ellipse(c,50+(i-(p.marks-1)/2)*12,44,4,4,null,'#74534a',1.5);
 }
 else if(k==='ingredient'){
  const v=p.variant;
  if(['redwhite','sesame','white'].includes(v)){const r=v==='sesame'?16:9;const pts=v==='sesame'?[[31,36],[68,36]]:[[26,25],[49,24],[73,28],[38,46],[63,48]];pts.forEach(([x,y],i)=>ellipse(c,x,y,r,r,v==='redwhite'&&i%2===0?'#d48782':'#f6ead5','#ad967a',1.2));if(v==='sesame')ellipse(c,68,36,7,6,'#51453a');}
  else if(['redbean','ginger','sugarwater'].includes(v)){ellipse(c,50,34,38,24,v==='redbean'?'#a8584b':v==='ginger'?'#9f6a46':'#e9d9b0','#a68b6e',2);if(v==='redbean')for(let i=0;i<6;i++)ellipse(c,24+(i%3)*24,26+Math.floor(i/3)*18,4,3,'#6a302c');if(v==='ginger')for(let i=0;i<2;i++)ellipse(c,38+i*22,32+i*5,12,5,'#dcb46e');}
  else if(v==='spoonSugar'){ellipse(c,38,32,20,13,'#fff4d6','#9a856d');c.beginPath();c.moveTo(55,35);c.lineTo(87,49);stroke(c,'#a78e70',6)}
  else {for(let i=0;i<5;i++)ellipse(c,24+i%3*26,26+Math.floor(i/3)*23,9,v==='peanut'?5:8,v==='peanut'?'#d6af80':'#a66c46','#937356',1.2)}
 }
 else if(k==='sealedCard'){c.fillStyle='#c7a872';c.fillRect(18,12,64,47);c.strokeStyle='#8b6745';c.strokeRect(22,16,56,39);ellipse(c,50,36,10,10,'#a15543','#874330')}
 else {ellipse(c,50,35,22,22,'#d1ba92','#997448')}
 cv.setAttribute('aria-hidden','true');return cv;
}
export function visual(asset,options={}){
 const frame=document.createElement('span');frame.className='art-frame';
 frame.append(draw(asset?.placeholder||{},options));
 if(asset?.path&&!options.forcePlaceholder){
  const img=new Image();img.alt=options.useAlt?(asset.alt||''):'';img.draggable=false;img.onload=()=>frame.replaceChildren(img);img.onerror=()=>{};img.src=asset.path;
 }
 return frame;
}
export function buttonLabel(o){if(o.image?.verifiedPhoto)return '查看圖片';let p=o.image?.placeholder||{};if(p.kind==='button'){return `${p.holes}個洞、${({gold:'金色',silver:'銀色',bronze:'銅色'})[p.rim]||p.rim}邊、${({flower:'有花',none:'無花',stripe:'條紋',heart:'愛心'})[p.motif]||p.motif}`;}if(p.kind==='knot')return `每邊${p.loopsPerSide}圈${typeof p.topPetal==='boolean'?(p.topPetal?'、頂端有花瓣':'、頂端沒有花瓣'):''}、${p.tail==='curved'?'彎尾':'直尾'}`;return o.label||'選項';}
