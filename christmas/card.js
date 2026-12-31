
(function(){
"use strict";
const $=id=>document.getElementById(id), clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), tau=Math.PI*2;
const scene=$('scene'), sky=$('sky'), star=$('star'), controls=$('controls'), footer=document.querySelector('footer');
const mobile=/iPad|iPhone|iPod|Android|Mobile/i.test(navigator.userAgent)||navigator.maxTouchPoints>1;
const wechat=/MicroMessenger/i.test(navigator.userAgent);
$('name').textContent=themeName;$('holiday').textContent=holidayTitle;$('blessing').textContent=blessing;
let toastTimer,lightTimer;
function toast(s,ms=3000){
  clearTimeout(toastTimer);const el=$('toast');el.textContent=s;el.hidden=false;toastTimer=setTimeout(()=>el.hidden=true,ms);
}
function flash(id){
  clearTimeout(lightTimer);document.querySelectorAll('.row').forEach(el=>el.classList.toggle('active',el.id===id));
  lightTimer=setTimeout(()=>$(id).classList.remove('active'),900);
}
const state={spread:0,goal:0,angle:0,spin:0,followX:0,followY:0,x:0,y:0,time:0};
function shape(scatter){
  state.goal=+scatter;state.followX=state.followY=0;
  $('touchHelp').textContent=scatter?'拖动星尘 · 双击聚拢':'拖动旋转 · 双击散开';
  flash(scatter?'palm':'fist');
}
function rotate(dir=1){state.spin=dir*3.65;flash('wave')}
let W=0,H=0,h=0,topY=0,dpr=1,cy=0,mobileLayout=false;
let seed=1729;
function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const around=()=>rand()+rand()+rand()-1.5;
const total=clamp(Math.round(Number(particleCount)||24500),100,150000);
const dots=new Float32Array(total*3), tone=new Float32Array(total*3), traits=new Float32Array(total*4), flow=new Float32Array(total*3);
const palette=[[1,.50,.106],[1,.64,.19],[1,.73,.32],[1,.825,.51],[1,.93,.73],[1,.985,.9]];
// 0 细碎金粉，1 环绕灯带，2 装饰灯，3 树下光环，4 浮尘，5 星芒
for(let i=0;i<total;i++){
  let a=rand()*tau,u=Math.pow(rand(),.64),radius,brightness,size,kind=0,tint=Math.floor(rand()*4.5);
  const group=rand();
  const rim=t=>.008+.335*Math.pow(Math.max(.001,t),.91);
  if(group<.212){
    kind=1;u=Math.pow(rand(),.69)*.944+.023;
    a=(.94-u)*tau*4.8+.026*Math.sin(u*14);
    let jitter=rand()<.81?.0055:.022;
    radius=rim(u)*1.03+around()*jitter;u+=around()*jitter;
    size=1.45+rand()*2.4;brightness=.48+rand()*.78;tint=1+Math.floor(rand()*4);
  }else if(group<.226){
    kind=rand()<.14?5:2;u=u*.931+.041;radius=rim(u)*(.52+.5*rand());
    size=15+rand()**1.55*34;brightness=.62+rand()*1.28;tint=[0,1,1,2,3,4,5][Math.floor(rand()*7)];
  }else if(group<.308){
    kind=3;u=1.002+.009*around();let band=rand();
    radius=band<.29?.425+around()*.006:band<.57?.52+around()*.013:.16+rand()*.4;
    u+=.008*Math.sin(5*a+radius*32)+around()*.015;
    size=1+rand()*2;brightness=.07+.44*rand()**3;
  }else if(group<.394){
    kind=4;
    radius=(.06+rim(u))*(.8+rand()**2*.63)+around()*.045;
    u+=around()*.108;size=1.3+rand()**3*4.6;brightness=.09+rand()**2*.6;
  }else{
    const fold=(u*7.35+.17*Math.sin(a*4+u*12)+.07*Math.cos(a*8))%1;
    radius=rim(u)*(.19+.81*Math.sqrt(rand()))*(.77+.24*fold)+around()*.012;
    u=u*.954+.023+around()*.02;
    size=1.20+rand()**2.08*2.94;brightness=(.165+rand()**2*1.01)*(.67+.58*fold);
    if(rand()<.072){size*=1.8;brightness*=.65}
  }
  dots.set([Math.sin(a)*radius,.5-u,Math.cos(a)*radius],3*i);
  tone.set(palette[tint],3*i);
  traits.set([size,brightness,kind,rand()*tau],4*i);
  const r=.052+.685*rand()**.69;
  flow.set([r,rand()*tau,around()*.46],3*i);
}
const vertex=`
  attribute vec3 tone;
  attribute vec4 traits;
  attribute vec3 flow;
  uniform float clock,scatter,angle,scalePx,aspectScale;
  uniform vec2 follow;
  varying vec3 vTone;
  varying float vPower,vKind;
  void main(){
    float s=traits.w, kind=traits.z;
    float t=clock*.61+s;
    vec3 p=position;
    if(kind==4.0){p.y+=.025*sin(t);p.x+=.017*cos(t*.76+s);}
    float a=angle;
    float cs=cos(a),sn=sin(a);
    p.xz=mat2(cs,-sn,sn,cs)*p.xz;
    float face=p.z/(.022+length(p.xz));
    float f=flow.y+flow.x*5.4+clock*(.19+.1*sin(s))+.52*sin(clock*.4+flow.z*7.)+angle;
    float r=flow.x+.036*cos(t+clock*.45);
    vec3 cloud=vec3(r*cos(f)*aspectScale,flow.z*.91+.146*sin(f*1.9+clock*.32+s*.2)+.07*cos(f*3.5-clock*.14),r*sin(f));
    cloud.xy+=follow;
    float m=smoothstep(.0,.87,scatter-.125*fract(s*4.));
    p=mix(p,cloud,m);p.xy+=sin(m*3.14159)*.055*vec2(sin(f+clock),cos(f*.7+clock));
    vec4 view=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*view;
    float shimmer=.68+.32*sin(2.*s+clock*(1.5+fract(s*29.)*2.1));
    float br=traits.y*shimmer;
    if(kind==1.)br*=.09+1.3*smoothstep(-.48,.24,face);
    if(kind==0.)br*=.42+.68*smoothstep(-.83,.45,face);
    if(kind==2.||kind==5.)br*=.33+1.18*smoothstep(-.4,.47,face);
    if(kind==3.)br*=.52+.48*smoothstep(-.8,.05,face);
    float sparkle=pow(max(0.,sin(clock*(.99+fract(s*19.))+s*9.)),15.);
    float sz=traits.x;
    if(kind==2.||kind==5.) {sz*=.85+.31*shimmer; br*=.90+sparkle*.52;}
    else {br+=sparkle*.28*traits.y;sz*=.87+.26*shimmer;}
    br=mix(br,traits.y*(.46+.64*shimmer),m);
    gl_PointSize=clamp(sz*scalePx*4.4/(-view.z),1.,120.);
    vPower=br;vKind=kind;vTone=tone;
  }`;
const fragment=`
  varying vec3 vTone;
  varying float vPower,vKind;
  void main(){
    vec2 uv=abs(gl_PointCoord-.5)*2.;
    float r2=dot(uv,uv);
    if(r2>1.)discard;
    vec3 c;
    float styleId=floor(vKind+.5);
    if(styleId==2.||styleId==5.){
      float r=sqrt(r2);
      float halo=.295*exp(-5.2*r)+.06*exp(-3.15*r);
      float core=exp(-r2*220.)*1.33;
      float rays=0.;
      if(styleId==5.)rays=exp(-min(uv.x,uv.y)*53.-r*3.2)*.76;
      c=vTone*(halo+rays)+mix(vTone,vec3(1.,.99,.87),.57)*core;
    }else{
      c=vTone*(exp(-r2*4.5)*1.2+.07*(1.-r2));
    }
    gl_FragColor=vec4(c*vPower,min(1.,c.r*vPower));
  }`;
// 粒子使用加法混合。背景和雪花独立绘制，避免雪花随树一起转动。
let world=$('world'),renderer=null,camera,threeScene,tree,uniforms,soft=null,webglOK=false;
function make3D(){
  const T=window.THREE;
  if(!T)throw Error("THREE");
  renderer=new T.WebGLRenderer({canvas:world,alpha:true,antialias:false,premultipliedAlpha:true,powerPreference:'low-power'});
  renderer.setClearColor(0x000000,0);
  threeScene=new T.Scene();camera=new T.PerspectiveCamera(24,1,.1,15);camera.position.z=4.4;
  let geometry=new T.BufferGeometry();
  for(const [k,v,n] of [['position',dots,3],['tone',tone,3],['traits',traits,4],['flow',flow,3]])geometry.setAttribute(k,new T.BufferAttribute(v,n));
  uniforms={clock:{value:0},scatter:{value:0},angle:{value:0},scalePx:{value:1},aspectScale:{value:1},follow:{value:new T.Vector2()}};
  const material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms,transparent:true,depthTest:false,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor});
  tree=new T.Points(geometry,material);tree.frustumCulled=false;threeScene.add(tree);
  renderer.debug.onShaderError=()=>{setTimeout(use2D,0)};
  webglOK=true;
  world.addEventListener('webglcontextlost',e=>{e.preventDefault();use2D()});
}
function draw3D(t){
  uniforms.clock.value=t;uniforms.scatter.value=state.spread;uniforms.angle.value=state.angle;
  uniforms.follow.value.set(state.x,state.y);
  renderer.render(threeScene,camera);
}
const snow=sky.getContext('2d'), flakes=[];
function setSnow(){
  flakes.length=0;
  for(let i=0,n=Math.min(1400,Math.max(210,W*H/1610));i<n;i++){
    const a=rand(),sz=.32+1.67*a**3;
    flakes.push([rand()*W,rand()*(H+10),sz,rand()*tau,(1.8+11*a**2)*(rand()<.34?.18:1),rand()*.46+.13,rand()<.16]);
  }
}
function drawSky(t){
  snow.clearRect(0,0,W,H);
  for(let i=0;i<flakes.length;i++){
    let f=flakes[i],x=f[0]+Math.sin(t*.29+f[3])*f[2]*6,y=(f[1]+t*f[4])%(H+10)-5;
    snow.fillStyle=f[6]?'#ffdc99':'#f8f6ed';snow.globalAlpha=f[5]*(.75+.22*Math.sin(t*.9+f[3]));
    snow.beginPath();snow.arc(x,y,f[2],0,tau);snow.fill();
  }
  snow.globalAlpha=1;
}
function use2D(){
  if(soft)return;
  webglOK=false;renderer=null;
  const replacement=document.createElement('canvas');replacement.id='world';
  world.parentNode.replaceChild(replacement,world);world=replacement;soft=world.getContext('2d');
  resize();
}
const cache=new Map();
function sprite(red,green,blue,lamp){
  let key=green+'-'+lamp;
  if(!cache.has(key)){
    let a=document.createElement('canvas');a.width=a.height=64;let ctx=a.getContext('2d');
    const g=ctx.createRadialGradient(32,32,0,32,32,32);
    const rgb=[red,green,blue].map(v=>Math.floor(v*255)).join(',');
    g.addColorStop(0,lamp?'#fff9e6':'rgb('+rgb+')');g.addColorStop(lamp?.11:.42,'rgba('+rgb+','+(lamp?.45:.56)+')');g.addColorStop(1,'rgba('+rgb+',0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,64,64);cache.set(key,a);
  }
  return cache.get(key);
}
function draw2D(t){
  soft.clearRect(0,0,W,H);soft.globalCompositeOperation='lighter';
  const m=state.spread, sn=Math.sin(state.angle),cs=Math.cos(state.angle),step=Math.max(1,Math.ceil(total/6300)),scale=clamp(h/500,.74,1.38);
  for(let i=0;i<total;i+=step){
    let j=i*3,k=i*4,phase=traits[k+3],x=dots[j]*cs+dots[j+2]*sn,y=dots[j+1],z=dots[j+2]*cs-dots[j]*sn;
    let kind=traits[k+2],lamp=kind===2||kind===5;
    let front=kind===1&&z<0?.11:1;
    if(m>.001){
      const a=flow[j+1]+flow[j]*5.4+t*(.19+.1*Math.sin(phase))+state.angle;
      x+=(flow[j]*Math.cos(a)*Math.min(1.43,.72*W/h)+state.x-x)*m;
      y+=(flow[j+2]+.15*Math.sin(a*2+t*.5)+state.y-y)*m;
    }
    let d=4.4/(4.4-z),size=traits[k]*scale*d*(lamp?1.08:1.4);
    soft.globalAlpha=clamp(traits[k+1]*(.99+.39*Math.sin(phase*2+t*2))*front,0,1);
    soft.drawImage(sprite(tone[j],tone[j+1],tone[j+2],lamp),W*.5+x*h*d-size/2,cy-y*h*d-size/2,size,size);
  }
}
function resize(){
  W=scene.clientWidth||innerWidth;H=scene.clientHeight||innerHeight;
  mobileLayout=matchMedia('(max-aspect-ratio:10/11),(max-width:670px) and (orientation:portrait)').matches;
  const head=document.querySelector('header').getBoundingClientRect();
  const foot=footer.getBoundingClientRect();
  const end=foot.top-Math.max(21,.068*H);
  const start=mobileLayout?Math.max(head.bottom+.071*H,.145*H):Math.max((W<960&&W>670?head.bottom+19:0),H*.133);
  h=Math.max(96,Math.min(end-start,W*(mobileLayout?1.073:.79)));
  cy=(start+end)*.5;topY=cy-h*.5;
  dpr=Math.min(window.devicePixelRatio||1,mobile?2:1.75,Math.sqrt(4400000/(W*H)));
  const starSize=clamp(.132*h,29,108);
  star.style.width=star.style.height=starSize+'px';star.style.left=W/2+'px';star.style.top=topY+'px';
  sky.width=Math.round(W*dpr);sky.height=Math.round(H*dpr);snow.setTransform(dpr,0,0,dpr,0,0);setSnow();
  if(soft){world.width=sky.width;world.height=sky.height;soft.setTransform(dpr,0,0,dpr,0,0)}
  else if(renderer){
    renderer.setPixelRatio(dpr);renderer.setSize(W,H,false);
    camera.fov=2*Math.atan(H/(2*4.4*h))*180/Math.PI;camera.aspect=W/H;camera.updateProjectionMatrix();
    camera.position.y=(cy-H*.5)/h;
    uniforms.scalePx.value=dpr*clamp(h/576,.62,1.54);
    uniforms.aspectScale.value=Math.min(1.58,.74*W/h);
  }
}
let prev=0,prevSnow=-1000;
function tick(ms){
  requestAnimationFrame(tick);
  if(document.hidden||document.body.classList.contains('memoriesOpen')||ms-prev<(mobile||soft?30:13))return;
  const dt=Math.min(.06,(ms-prev)/1000||.016);prev=ms;
  state.time+=dt;let t=state.time;
  state.spread+=(state.goal-state.spread)*(1-Math.exp(-dt*3.2));
  state.angle+=dt*(.086+state.spin);state.spin*=Math.exp(-dt*2.04);
  state.x+=(state.followX-state.x)*(1-Math.exp(-dt*5.8));state.y+=(state.followY-state.y)*(1-Math.exp(-dt*5.8));
  const vis=Math.max(0,1-state.spread*1.4);
  star.style.opacity=vis;star.style.transform='translate(-50%,-50%) scale('+(vis*(1+.017*Math.sin(t*2)))+')';
  if(ms-prevSnow>42){drawSky(t);prevSnow=ms}
  if(soft)draw2D(t);else try{draw3D(t)}catch(e){console.warn(e);use2D()}
}
// 本地相册。使用对象 URL，只有当前大图和封面需要解码。
const photos=[],viewer=$('viewer'),photo=$('photo'),album=$('album'),cover=$('cover');
const coverStorageKey='wmsir.christmas.album.cover.v2';
let photoIndex=0,returnFocus=null,swipeStart=null;
function persistCover(){
  try{if(photos[photoIndex]&&/^(\.\/|\/)/.test(photos[photoIndex]))localStorage.setItem(coverStorageKey,photos[photoIndex])}catch(_){}
}
function chooseInitialCover(){
  let previous=null;
  try{previous=localStorage.getItem(coverStorageKey)}catch(_){}
  let choices=photos.map((_,index)=>index);
  if(choices.length>1)choices=choices.filter(index=>photos[index]!==previous);
  if(!choices.length)return;
  let pick=0;
  try{const n=new Uint32Array(1);crypto.getRandomValues(n);pick=n[0]%choices.length}catch(_){pick=Math.floor(Math.random()*choices.length)}
  photoIndex=choices[pick];
  persistCover();
}
function syncAlbum(){
  album.hidden=!photos.length;
  if(!photos.length)return;
  // 缩略图始终跟随当前照片；初始化时选择随机位置，之后保留最后浏览位置。
  if(cover.getAttribute('src')!==photos[photoIndex])cover.src=photos[photoIndex];
  cover.alt='当前相册封面，第 '+(photoIndex+1)+' 张';
  album.querySelector('span').textContent='相册 · '+photos.length+' 张';
}
function openPhoto(index=photoIndex){
  if(!photos.length){toast('点右上角「…」可添加本机照片');return}
  photoIndex=(index+photos.length)%photos.length;
  syncAlbum();persistCover();
  if(viewer.hidden)returnFocus=document.activeElement;
  const frame=$('frame');frame.style.animation='none';viewer.hidden=false;
  photo.setAttribute('aria-busy','true');frame.classList.add('loading');
  photo.src=photos[photoIndex];
  if(photo.complete&&photo.naturalWidth)finishPhoto();
  photo.alt='第 '+(photoIndex+1)+' 张圣诞照片';
  $('fraction').textContent=(photoIndex+1)+' / '+photos.length;
  $('prev').hidden=$('next').hidden=photos.length<2;
  void frame.offsetWidth;frame.style.animation='reveal .5s cubic-bezier(.19,.83,.27,1) both';
  $('close').focus();
}
function closePhoto(){
  if(viewer.hidden)return;
  swipeStart=null;viewer.hidden=true;photo.removeAttribute('src');if(returnFocus&&returnFocus.focus)returnFocus.focus();
}
function showNext(){openPhoto(photoIndex+1)}
function showPrev(){openPhoto(photoIndex-1)}
function showErrorPhoto(){toast('这张照片暂时没加载好，请重试或切换下一张')}
function finishPhoto(){
  photo.setAttribute('aria-busy','false');$('frame').classList.toggle('loading',false);
}
photo.onload=finishPhoto;
photo.onerror=()=>{finishPhoto();if(!viewer.hidden)showErrorPhoto()};
const options=$('localOptions'), extraKey=$('extraKey');
function toggleOptions(on){
  options.hidden=!on;extraKey.setAttribute('aria-expanded',String(on));
  document.body.classList.toggle('localOpen',on);
}
extraKey.onclick=()=>toggleOptions(options.hidden);
document.addEventListener('pointerdown',e=>{if(!options.hidden&&!$('extra').contains(e.target))toggleOptions(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!options.hidden){toggleOptions(false);extraKey.focus()}});
$('selectPhotos').onclick=()=>{toggleOptions(false);if(photos.length)openPhoto();else $('pictures').click()};
$('addPhotos').onclick=()=>{toggleOptions(false);$('pictures').click()};
$('pictures').onchange=e=>{
  const files=Array.from(e.target.files||[]);e.target.value='';if(!files.length)return;
  let before=photos.length;
  for(let f of files)if(/^image\/(png|jpeg|jpg|heic|heif|webp)$/i.test(f.type)||/\.(jpe?g|png|heic|heif|webp)$/i.test(f.name))photos.push(URL.createObjectURL(f));
  const n=photos.length-before;
  if(n){syncAlbum();toast('已添加 '+n+' 张照片，排在相册末尾')}
  else showErrorPhoto();
};
album.onclick=()=>openPhoto();$('close').onclick=closePhoto;$('prev').onclick=showPrev;$('next').onclick=showNext;
viewer.addEventListener('click',e=>{if(e.target===viewer)closePhoto()});
viewer.addEventListener('touchstart',e=>{swipeStart=e.touches.length===1?e.touches[0].clientX:null},{passive:true});
viewer.addEventListener('touchend',e=>{
  if(swipeStart===null||!e.changedTouches[0])return;
  const dx=e.changedTouches[0].clientX-swipeStart;swipeStart=null;
  if(Math.abs(dx)>42&&photos.length>1){if(e.cancelable)e.preventDefault();dx<0?showNext():showPrev()}
},{passive:false});
function localMedia(s){
  if(typeof s!=='string'||!s.trim())return false;
  return /^(data:(image|audio)\/|blob:)/i.test(s)||!/^([a-z]+:|[\\/]{2})/i.test(s.trim());
}
photos.push(...defaultPhotos.filter(localMedia));chooseInitialCover();syncAlbum();
const audio=$('bgm');let musicUrl='';
let entryMusicPending=false;
function icon(id,symbol,label){
  $(id).querySelector('use').setAttribute('href','#i-'+symbol);$(id).setAttribute('aria-label',label);$(id).title=label;
}
function playback(){
  const on=!audio.paused;$('playText').textContent=on?'暂停':'播放';icon('play',on?'pause':'play',on?'暂停音乐':'播放音乐');$('musicBox').classList.toggle('on',on);
}
function tryPlay(){
  let p=audio.play();if(p&&p.catch)p.catch(e=>{
    if(e.name==='NotAllowedError')toast('音乐已选好，请轻点播放');
    else if(e.name!=='AbortError')toast('无法播放这首音乐，请换一首 MP3');
    playback();
  });
}
function mute(on){audio.muted=on;icon('mute',on?'silent':'sound',on?'取消静音':'静音')}
function playPendingEntryMusic(){
  if(!entryMusicPending)return;
  entryMusicPending=false;
  if(audio.paused&&!audio.error)tryPlay();
}
audio.addEventListener('play',()=>{entryMusicPending=false;playback()});audio.addEventListener('pause',playback);
audio.addEventListener('error',()=>{playback();toast('音乐暂时没加载好，请再点一次播放')});
$('selectMusic').onclick=()=>{toggleOptions(false);$('sound').click()};
$('sound').onchange=e=>{
  const f=e.target.files&&e.target.files[0];e.target.value='';if(!f)return;
  if(!/\.mp3$/i.test(f.name)&&!/^audio\/(mpeg|mp3)$/i.test(f.type)){toast('请选择 MP3 音乐文件');return}
  audio.pause();if(musicUrl)URL.revokeObjectURL(musicUrl);
  musicUrl=URL.createObjectURL(f);audio.src=musicUrl;mute(false);$('selectMusic').title=f.name;tryPlay();
};
$('play').onclick=()=>{toggleOptions(false);if(!audio.getAttribute('src'))$('sound').click();else if(audio.paused){if(audio.error){audio.load()}tryPlay()}else audio.pause()};
$('mute').onclick=()=>mute(!audio.muted);
if(localMedia(defaultBgm))audio.src=defaultBgm;
// 进入圣诞树页面即尝试播放；若浏览器限制，首次点击圣诞树时会再次启动。
if(audio.getAttribute('src')){entryMusicPending=true;tryPlay()}

// 不依赖摄像头的鼠标和触控操作
$('fist').onclick=()=>shape(false);$('palm').onclick=()=>shape(true);
$('pinch').onclick=()=>{flash('pinch');openPhoto()};$('wave').onclick=()=>rotate();
let pointer=null,lastTap=null;
function startDrag(x,y){
  pointer={x,y,originX:x,originY:y,start:performance.now(),drag:false};
}
function moveDrag(x,y){
  if(!pointer)return;
  if(Math.hypot(x-pointer.originX,y-pointer.originY)>5)pointer.drag=true;
  if(pointer.drag){
    let dx=x-pointer.x;
    state.angle+=dx*5.5/W;state.spin=clamp(dx*.13,-2.6,2.6);
    if(state.goal){state.followX=clamp((x-W*.5)/h,-.72,.72);state.followY=clamp((cy-y)/h,-.49,.49)}
  }
  pointer.x=x;pointer.y=y;
}
function endDrag(){
  if(!pointer)return;const p=pointer;pointer=null;const now=performance.now();
  if(p.drag||now-p.start>380){lastTap=null;return}
  if(lastTap&&now-lastTap.time<340&&Math.hypot(p.x-lastTap.x,p.y-lastTap.y)<36){
    shape(!state.goal);lastTap=null;
  }else lastTap={time:now,x:p.x,y:p.y};
}
if(window.PointerEvent){
  scene.onpointerdown=e=>{if(!e.isPrimary||e.button!==0||document.body.classList.contains('memoriesOpen'))return;playPendingEntryMusic();startDrag(e.clientX,e.clientY);if(scene.setPointerCapture){try{scene.setPointerCapture(e.pointerId)}catch(_){}}};
  scene.onpointermove=e=>{if(e.isPrimary)moveDrag(e.clientX,e.clientY)};
  scene.onpointerup=e=>{if(e.isPrimary)endDrag()};
  scene.onpointercancel=()=>{pointer=null;lastTap=null};
}else{
  scene.ontouchstart=e=>{playPendingEntryMusic();startDrag(e.touches[0].clientX,e.touches[0].clientY)};
  scene.ontouchmove=e=>{e.preventDefault();moveDrag(e.touches[0].clientX,e.touches[0].clientY)};
  scene.ontouchend=endDrag;scene.ontouchcancel=()=>pointer=null;
  scene.onmousedown=e=>{playPendingEntryMusic();startDrag(e.clientX,e.clientY)};window.onmousemove=e=>moveDrag(e.clientX,e.clientY);window.onmouseup=endDrag;
}
$('dismiss').onclick=()=>{$('alertBox').hidden=true;$('camera').focus()};
document.addEventListener('keydown',e=>{
  if(document.body.classList.contains('memoriesOpen'))return;
  if(!$('alertBox').hidden){if(e.key==='Escape')$('dismiss').click();return}
  if(!viewer.hidden){if(e.key==='Escape')closePhoto();else if(e.key==='ArrowLeft')showPrev();else if(e.key==='ArrowRight')showNext();return}
  if(e.key==='ArrowLeft')rotate(-1);
  if(e.key==='ArrowRight')rotate(1);
  if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();shape(!state.goal)}
  if(e.key==='Escape'&&camState!=='off')stopCam();
});
// 手势判断按手掌大小归一化，横竖屏均用视频的实际宽高；只镜像交互坐标。
function recognize(points,width,height){
  const p=points.map(q=>[q.x*width,q.y*height,(q.z||0)*width]);
  function dist(i,j,z=.28){
    const a=p[i],b=p[j];return Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])*z);
  }
  const unit=Math.max(1,dist(0,9,.6),dist(5,17,.6)*1.05);
  let straight=0,curled=0;
  for(let base of [5,9,13,17]){
    const tip=base+3,joint=base+1;
    const len=dist(base,joint,.65)+dist(joint,base+2,.65)+dist(base+2,tip,.65);
    const reach=dist(tip,0,.4)/Math.max(1,dist(joint,0,.4));
    const line=dist(base,tip,.65)/Math.max(1,len);
    if(line>.78&&reach>1.11)straight++;
    if(reach<1.02||line<.68)curled++;
  }
  const gap=dist(4,8,.22)/unit;
  let pose='hand';
  if(curled>=3&&straight===0)pose='fist';
  else if(gap<.30&&(straight>=1||dist(8,0)>unit*1.22))pose='pinch';
  else if(straight>=3&&gap>.38)pose='palm';
  const center=k=>(points[0][k]+points[5][k]+points[9][k]+points[13][k]+points[17][k])*.2;
  return {pose,x:1-center('x'),y:center('y')};
}
const label=$('handLabel'),feed=$('feed'),camView=$('camView'),camButton=$('camera');
let camState='off',stream=null,engine=null,loading=null,processing=false,sequence=0;
let poseName='',pendingPose='',pendingSince=0,history=[],lastSeen=-1000,swipeUntil=0,lastPhotoSwipe=-1200,lastPinch=-1000;
let currentFrame=null,rafCam=0,inferTime=0,firstCamFrame=false;
function setStatus(s){if(label.textContent!==s)label.textContent=s}
function resetTracking(){
  poseName=pendingPose='';pendingSince=0;history=[];lastSeen=-1000;swipeUntil=0;
}
function track(points,now,w,hgt){
  if(!points||points.length!==21){
    if(now-lastSeen>420){resetTracking();setStatus('请举手')}
    return;
  }
  let {pose,x,y}=recognize(points,w,hgt);
  if(now-lastSeen>500)resetTracking();lastSeen=now;
  if(pendingPose!==pose){pendingPose=pose;pendingSince=now}
  history=history.filter(a=>now-a.t<330);
  const anchor=history[0];history.push({x,y,t:now});
  if(anchor&&pose!=='pinch'){
    let dx=x-anchor.x,dy=y-anchor.y,dt=now-anchor.t;
    if(dt>45&&Math.abs(dx)>.138&&Math.abs(dx)>1.5*Math.abs(dy)&&Math.abs(dx)*1000/dt>.52){
      history=[{x,y,t:now}];swipeUntil=now+430;
      if(!viewer.hidden){
        if(photos.length>1&&now-lastPhotoSwipe>620){
          dx>0?showPrev():showNext();lastPhotoSwipe=now;
        }
      }else{
        if(state.goal&&Math.abs(dx)*1000/dt>.83)shape(false);
        rotate(Math.sign(dx));
      }
      setStatus(dx>0?'向右挥':'向左挥');
    }
  }
  if(now<swipeUntil&&pose!=='pinch'){pendingSince=now;return}
  if(now-pendingSince>=(pose==='palm'?220:pose==='pinch'?80:115)&&pose!==poseName){
    poseName=pose;
    if(pose==='fist'){closePhoto();shape(false)}
    else if(pose==='palm'&&viewer.hidden){shape(true)}
    else if(pose==='pinch'&&now-lastPinch>500){
      lastPinch=now;flash('pinch');
      if(viewer.hidden)openPhoto();else if(photos.length>1)showNext();
    }
  }
  if(pose==='palm'&&state.goal&&viewer.hidden&&!pointer){
    state.followX=clamp((x-.5)*Math.min(1.67,W/h*1.23),-.72,.72);
    state.followY=clamp((.5-y)*1.15,-.48,.48);
  }
  const labels={hand:'已识别',palm:'张掌',fist:'握拳',pinch:'捏合'};
  setStatus(!viewer.hidden?'握拳收起':labels[poseName]||'已识别');
}
function cameraUI(mode){
  camState=mode;camButton.setAttribute('aria-pressed',String(mode!=='off'));
  camButton.querySelector('span').textContent=({off:'开启手势',ask:'取消授权',init:'取消启动',active:'关闭手势'})[mode];
  camView.hidden=!(mode==='active'||mode==='init');
}
function stopCam(){
  ++sequence;cancelAnimationFrame(rafCam);if(cancelDownload)cancelDownload();
  if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}
  feed.pause();feed.srcObject=null;cameraUI('off');resetTracking();currentFrame=null;
}
function explain(title,reason){
  stopCam();$('alertTitle').textContent=title;$('reason').textContent=reason;$('alertBox').hidden=false;$('dismiss').focus();
}
function camError(e,phase){
  const name=e&&e.name||'';
  const hint=wechat?'请点微信右上角「…」选择「在浏览器打开」，或复制链接到 Safari。':'请用新版 Chrome、Edge 或 Safari 打开，并允许网页使用摄像头。';
  if(name==='NotAllowedError'||name==='PermissionDeniedError'||name==='SecurityError'){
    explain('摄像头未获授权','请在系统设置里允许'+(wechat?'微信':'浏览器')+'使用摄像头，再检查网页的相机权限。'+hint);
  }else if(name==='NotFoundError'||name==='DevicesNotFoundError'){
    explain('没有检测到摄像头','请确认设备已连接摄像头，且浏览器可以使用它。');
  }else if(name==='NotReadableError'||name==='TrackStartError'){
    explain('摄像头正忙','请退出占用摄像头的应用或视频通话，然后重新开启。');
  }else if(phase==='download'){
    explain('手势资源没加载完','请检查网络后再点「开启手势」。如果从微信打开，也可以把网页链接复制到 Safari。');
  }else if(phase==='model'){
    explain('手势识别未能启动','请关闭其他占用内存的页面，重新打开链接。'+hint);
  }else{
    explain('当前页面无法使用摄像头',hint+' 如果本地文件仍受限，请改用 HTTPS 网页。');
  }
}
// Only the gesture button loads the runtime and its compressed model.
// All URLs stay relative to this page so Hexo deployments can use a subdirectory.
let scriptPromise=null, modelLoaded=false;
function loadHandsCode(){
  if(window.Hands&&window.localMP)return Promise.resolve();
  if(!scriptPromise){
    scriptPromise=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='./hands.js';
      script.onload=()=>window.Hands&&window.localMP?resolve():reject(Error('MP_CODE'));
      script.onerror=()=>{script.remove();reject(Error('MP_CODE'))};
      document.head.appendChild(script);
    }).catch(err=>{scriptPromise=null;throw err});
  }
  return scriptPromise;
}
async function loadModel(token){
  if(modelLoaded)return;
  const controller=typeof AbortController==='function'?new AbortController():null;
  const abort=()=>{if(controller)controller.abort()};
  cancelDownload=abort;
  const timer=setTimeout(abort,60000);
  try{
    const options=controller?{signal:controller.signal}:{};
    const [,data]=await Promise.all([loadHandsCode(),fetch('./hands.bin',options).then(r=>{
      if(!r.ok)throw Error('MP_DOWNLOAD');
      return r.arrayBuffer();
    })]);
    if(token!==sequence)return;
    window.localMP.load(data);modelLoaded=true;
  }finally{
    clearTimeout(timer);if(cancelDownload===abort)cancelDownload=null;
  }
}
let cancelDownload=null;
async function getEngine(){
  if(engine)return engine;
  if(!loading){
    loading=(async()=>{
      const mp=new window.Hands({locateFile:name=>name});
      mp.setOptions({maxNumHands:1,modelComplexity:0,selfieMode:false,useCpuInference:true,minDetectionConfidence:.5,minTrackingConfidence:.52});
      mp.onResults(result=>{currentFrame=result.multiHandLandmarks&&result.multiHandLandmarks[0]});
      try{await mp.initialize();engine=mp;return mp}
      catch(e){try{await mp.close()}catch(_){}throw e}
    })().finally(()=>{loading=null});
  }
  return loading;
}
function limit(p,ms){
  let id;
  return Promise.race([p,new Promise((_,reject)=>id=setTimeout(()=>reject(Error('timeout')),ms))]).finally(()=>clearTimeout(id));
}
async function startCam(){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||window.isSecureContext===false){
    explain('这个打开方式不支持摄像头',(wechat?'请在微信右上角「…」选择「在浏览器打开」。':'请将链接粘贴到 Safari 或其他新版浏览器。')+'手势需要通过 HTTPS 打开网页，并允许使用摄像头。');return;
  }
  if(!window.fetch||!window.WebAssembly||!webglOK||!renderer.capabilities.isWebGL2){
    explain('当前浏览器缺少手势所需能力','手势需要 WebGL 2 和 WebAssembly。'+(wechat?'请点微信右上角「…」选择「在浏览器打开」，或复制链接到 Safari。':'请用新版 Safari、Chrome 或 Edge 打开。'));return;
  }
  let token=++sequence,phase='camera';
  cameraUI('ask');
  try{
    let s;
    try{
      s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'user'},width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}},audio:false});
    }catch(e){
      if(e.name!=='OverconstrainedError'&&e.name!=='TypeError')throw e;
      if(sequence!==token)return;
      s=await navigator.mediaDevices.getUserMedia({video:true,audio:false});
    }
    if(sequence!==token){s.getTracks().forEach(t=>t.stop());return}
    stream=s;cameraUI('init');setStatus('相机启动中');
    const track=s.getVideoTracks()[0];
    if(track)track.onended=()=>{if(token===sequence){stopCam();toast('摄像头已断开，可重新开启')}};
    feed.muted=true;feed.playsInline=true;feed.srcObject=s;await limit(Promise.resolve(feed.play()),10000);
    if(sequence!==token)return;
    if(!modelLoaded){
      phase='download';setStatus('加载手势中');
      await limit(loadModel(token),65000);
      if(sequence!==token)return;
    }
    setStatus('准备识别');phase='model';
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    if(sequence!==token)return;
    await limit(getEngine(),25000);
    if(sequence!==token)return;
    resetTracking();cameraUI('active');firstCamFrame=true;inferTime=0;setStatus('请举手');readCamera(token);
  }catch(e){if(token===sequence){console.warn(e);camError(e,phase)}}
}
async function readCamera(token){
  if(token!==sequence||camState!=='active')return;
  const now=performance.now();
  if(!processing&&feed.readyState>=2&&feed.videoWidth&&now-inferTime>(mobile?84:60)){
    processing=true;inferTime=now;currentFrame=null;
    try{
      await limit(engine.send({image:feed}),firstCamFrame?16000:5500);
      if(token!==sequence)return;
      firstCamFrame=false;track(currentFrame,performance.now(),feed.videoWidth,feed.videoHeight);
    }catch(e){
      if(token===sequence){console.warn(e);engine=null;camError(e,'model')}
      return;
    }finally{processing=false}
  }
  if(token===sequence)rafCam=requestAnimationFrame(()=>readCamera(token));
}
camButton.onclick=()=>{if(camState==='off')startCam();else stopCam()};
window.addEventListener('wmsir:memories-open',()=>{
  toggleOptions(false);if(camState!=='off')stopCam();pointer=null;lastTap=null;
});
window.addEventListener('pagehide',()=>{if(camState!=='off')stopCam();audio.pause()});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&(camState==='active'||camState==='init')){stopCam();toast('相机已关闭，点「开启手势」可恢复')}
});
document.body.classList.add('ready');
try{make3D()}catch(e){console.warn(e);use2D()}
resize();requestAnimationFrame(tick);
window.addEventListener('resize',resize);
if(window.visualViewport)window.visualViewport.addEventListener('resize',resize);
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(resize);
})();

