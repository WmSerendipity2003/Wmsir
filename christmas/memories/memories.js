(function(){
'use strict';

const script=document.currentScript;
const base=new URL('./',script&&script.src?script.src:location.href);
const entry=document.getElementById('memoriesEntry');
if(!entry)return;

const state={ready:false,pending:false,open:false,closing:false,historyPushed:false,lastFocus:null,lightbox:null,touchX:null,closeTimer:0,lightboxTimer:0};
const reduceMotion=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const carouselUpdaters=[];
let config=null;

const root=document.createElement('section');
root.id='memoriesView';
root.hidden=true;
root.setAttribute('role','dialog');
root.setAttribute('aria-modal','true');
root.setAttribute('aria-labelledby','wmMemoriesTitle');
root.innerHTML=`
  <div class="wm-atmosphere" aria-hidden="true">
    <div class="wm-stars"></div>
    <div class="wm-snow" id="wmSnow"></div>
    <div class="wm-grain"></div>
  </div>
  <div class="wm-toolbar">
    <button class="wm-back" id="wmBack" type="button" aria-label="返回圣诞树">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6.5 9 12l5.5 5.5M9.3 12H20"/><path d="M8 4H5.5A2.5 2.5 0 0 0 3 6.5v11A2.5 2.5 0 0 0 5.5 20H8"/></svg>
      <span id="wmBackText">返回</span>
    </button>
  </div>
  <div class="wm-scroll" id="wmScroll" tabindex="-1">
    <div class="wm-story" id="wmStory">
      <div class="wm-hero">
        <p class="wm-eyebrow wm-reveal" id="wmEyebrow"></p>
        <h1 class="wm-reveal" id="wmMemoriesTitle"></h1>
        <div class="wm-ornament wm-reveal" aria-hidden="true"><span>✦</span></div>
      </div>
      <div id="wmChapters"></div>
    </div>
    <div class="wm-ending" id="wmEnding">
      <div class="wm-ending-inner" id="wmEndingInner"></div>
    </div>
  </div>
  <div class="wm-lightbox" id="wmLightbox" role="dialog" aria-modal="true" aria-label="查看照片" hidden>
    <button class="wm-lightbox-round wm-lightbox-close" id="wmLightboxClose" type="button" aria-label="关闭大图"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
    <button class="wm-lightbox-round wm-lightbox-prev" id="wmLightboxPrev" type="button" aria-label="上一张"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6.5-5.5 5.5 5.5 5.5"/></svg></button>
    <img id="wmLightboxImage" alt="" draggable="false">
    <button class="wm-lightbox-round wm-lightbox-next" id="wmLightboxNext" type="button" aria-label="下一张"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6.5 5.5 5.5-5.5 5.5"/></svg></button>
    <div class="wm-lightbox-count" id="wmLightboxCount" aria-live="polite"></div>
  </div>`;
document.body.appendChild(root);

const ui={
  back:document.getElementById('wmBack'),backText:document.getElementById('wmBackText'),
  scroll:document.getElementById('wmScroll'),story:document.getElementById('wmStory'),
  eyebrow:document.getElementById('wmEyebrow'),title:document.getElementById('wmMemoriesTitle'),
  chapters:document.getElementById('wmChapters'),ending:document.getElementById('wmEnding'),endingInner:document.getElementById('wmEndingInner'),
  snow:document.getElementById('wmSnow'),lightbox:document.getElementById('wmLightbox'),lightboxImage:document.getElementById('wmLightboxImage'),
  lightboxClose:document.getElementById('wmLightboxClose'),lightboxPrev:document.getElementById('wmLightboxPrev'),lightboxNext:document.getElementById('wmLightboxNext'),
  lightboxCount:document.getElementById('wmLightboxCount')
};

function pad(n){return String(n).padStart(2,'0')}
function element(tag,className,text){const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node}
function absolute(path){return new URL(path,base).href}

function makeSnow(){
  let seed=20261224;
  const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const count=window.innerWidth<600?17:24;
  for(let i=0;i<count;i++){
    const flake=document.createElement('i');
    flake.style.setProperty('--wm-x',(rnd()*100).toFixed(2)+'%');
    flake.style.setProperty('--wm-size',(1.2+rnd()*2.5).toFixed(2)+'px');
    flake.style.setProperty('--wm-alpha',(.14+rnd()*.31).toFixed(2));
    flake.style.setProperty('--wm-duration',(19+rnd()*23).toFixed(2)+'s');
    flake.style.setProperty('--wm-delay',(-rnd()*38).toFixed(2)+'s');
    flake.style.setProperty('--wm-drift',(-34+rnd()*68).toFixed(1)+'px');
    ui.snow.appendChild(flake);
  }
}

function makePhoto(chapter,image,index){
  const figure=element('figure','wm-photo');
  const button=element('button','wm-photo-button');
  button.type='button';
  button.setAttribute('aria-label','放大照片：'+chapter.title+'，第 '+(index+1)+' 张');
  const img=document.createElement('img');
  img.alt=image.alt||chapter.title;
  img.loading='lazy';
  img.decoding='async';
  img.draggable=false;
  img.addEventListener('load',()=>img.classList.add('wm-loaded'),{once:true});
  img.addEventListener('error',()=>img.classList.add('wm-loaded'),{once:true});
  img.src=absolute(image.src);
  if(img.complete)img.classList.add('wm-loaded');
  button.appendChild(img);
  button.addEventListener('click',()=>openLightbox(chapter,index,button));
  figure.appendChild(button);
  return figure;
}

function arrowIcon(direction){
  return direction==='prev'
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6.5-5.5 5.5 5.5 5.5"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6.5 5.5 5.5-5.5 5.5"/></svg>';
}

function makeCarousel(chapter){
  const carousel=element('div','wm-carousel');
  const track=element('div','wm-track wm-reveal');
  track.tabIndex=0;
  track.setAttribute('role','region');
  track.setAttribute('aria-label',chapter.title+'，可左右滑动');
  const dots=element('div','wm-dots');
  const prev=element('button','wm-carousel-button');
  const next=element('button','wm-carousel-button');
  prev.type=next.type='button';
  prev.setAttribute('aria-label','上一张照片');
  next.setAttribute('aria-label','下一张照片');
  prev.innerHTML=arrowIcon('prev');
  next.innerHTML=arrowIcon('next');
  const counter=element('span','wm-counter');
  counter.setAttribute('aria-live','polite');
  const bar=element('div','wm-carousel-bar');
  bar.append(prev,dots,counter,next);
  carousel.append(track,bar);

  const slides=[];
  const dotButtons=[];
  chapter.images.forEach((image,index)=>{
    const slide=makePhoto(chapter,image,index);
    slide.classList.add('wm-slide');
    track.appendChild(slide);
    slides.push(slide);
    const dot=element('button','wm-dot');
    dot.type='button';
    dot.setAttribute('aria-label','查看第 '+(index+1)+' 张照片');
    dot.addEventListener('click',()=>goTo(index,true));
    dots.appendChild(dot);
    dotButtons.push(dot);
  });

  let current=0,scrollRaf=0;
  function goTo(index,smooth){
    const bounded=Math.max(0,Math.min(slides.length-1,index));
    const left=slides[bounded].offsetLeft-track.offsetLeft;
    track.scrollTo({left,behavior:smooth&&!reduceMotion?'smooth':'auto'});
  }
  function update(){
    scrollRaf=0;
    let best=0,distance=Infinity;
    slides.forEach((slide,index)=>{
      const d=Math.abs(slide.offsetLeft-track.offsetLeft-track.scrollLeft);
      if(d<distance){distance=d;best=index}
    });
    current=best;
    dotButtons.forEach((dot,index)=>dot.setAttribute('aria-current',String(index===current)));
    counter.textContent=pad(current+1)+' / '+pad(slides.length);
    prev.disabled=current===0;
    next.disabled=current===slides.length-1;
  }
  track.addEventListener('scroll',()=>{if(!scrollRaf)scrollRaf=requestAnimationFrame(update)},{passive:true});
  prev.addEventListener('click',()=>goTo(current-1,true));
  next.addEventListener('click',()=>goTo(current+1,true));
  track.addEventListener('keydown',event=>{
    if(event.key==='ArrowLeft'){event.preventDefault();goTo(current-1,true)}
    if(event.key==='ArrowRight'){event.preventDefault();goTo(current+1,true)}
  });
  const refresh=()=>{goTo(current,false);update()};
  carouselUpdaters.push(refresh);
  requestAnimationFrame(update);
  return carousel;
}

function render(configData){
  config=configData;
  ui.eyebrow.textContent=config.eyebrow;
  ui.title.textContent=config.title;
  ui.backText.textContent=config.backLabel||'返回';
  ui.eyebrow.style.setProperty('--wm-delay','80ms');
  ui.title.style.setProperty('--wm-delay','190ms');
  root.querySelector('.wm-ornament').style.setProperty('--wm-delay','330ms');

  config.chapters.forEach(chapter=>{
    const section=element('article','wm-chapter wm-chapter--'+chapter.id);
    section.dataset.chapter=chapter.id;
    const head=element('div','wm-chapter-head wm-reveal');
    head.append(element('span','wm-number',chapter.number),element('h2','',chapter.title),element('p','',chapter.text));
    section.appendChild(head);
    if(chapter.layout==='carousel'){
      section.appendChild(makeCarousel(chapter));
    }else{
      const gallery=element('div','wm-gallery wm-gallery--'+chapter.layout+' wm-reveal');
      gallery.style.setProperty('--wm-delay','130ms');
      chapter.images.forEach((image,index)=>gallery.appendChild(makePhoto(chapter,image,index)));
      section.appendChild(gallery);
    }
    ui.chapters.appendChild(section);
  });

  config.ending.forEach((line,index)=>{
    const p=element('p','wm-ending-line wm-reveal'+(index===config.ending.length-1?' wm-ending-last':''),line);
    p.style.setProperty('--wm-delay',reduceMotion?'0ms':Math.min(index*260,1050)+'ms');
    ui.endingInner.appendChild(p);
  });
  revealAll();
}

function revealAll(){
  const nodes=Array.from(root.querySelectorAll('.wm-reveal'));
  if(reduceMotion||!('IntersectionObserver'in window)){nodes.forEach(node=>node.classList.add('wm-inview'));return}
  const observer=new IntersectionObserver(entries=>{
    entries.forEach(item=>{
      if(item.isIntersecting){item.target.classList.add('wm-inview');observer.unobserve(item.target)}
    });
  },{root:ui.scroll,rootMargin:'0px 0px -8% 0px',threshold:.08});
  nodes.forEach(node=>observer.observe(node));
}

function updateEndingFade(){
  if(!state.open)return;
  const height=root.clientHeight||window.innerHeight;
  const distance=(height-ui.ending.getBoundingClientRect().top)/(height*.68);
  const progress=Math.max(0,Math.min(1,distance));
  ui.story.style.opacity=String(1-progress*.91);
}
let endingRaf=0;
ui.scroll.addEventListener('scroll',()=>{
  if(!endingRaf)endingRaf=requestAnimationFrame(()=>{endingRaf=0;updateEndingFade()});
},{passive:true});

function showLightboxImage(){
  const box=state.lightbox;
  if(!box)return;
  const image=box.images[box.index];
  ui.lightboxImage.src=absolute(image.src);
  ui.lightboxImage.alt=image.alt||box.chapter.title;
  ui.lightboxCount.textContent=(box.index+1)+' / '+box.images.length;
  const multiple=box.images.length>1;
  ui.lightboxPrev.hidden=!multiple;
  ui.lightboxNext.hidden=!multiple;
}

function openLightbox(chapter,index,trigger){
  if(!state.open)return;
  state.lightbox={chapter,images:chapter.images,index,returnFocus:trigger};
  clearTimeout(state.lightboxTimer);
  showLightboxImage();
  ui.lightbox.hidden=false;
  root.classList.add('wm-lightbox-open');
  requestAnimationFrame(()=>ui.lightbox.classList.add('wm-visible'));
  requestAnimationFrame(()=>ui.lightboxClose.focus({preventScroll:true}));
}

function changeLightbox(delta){
  const box=state.lightbox;
  if(!box||box.images.length<2)return;
  box.index=(box.index+delta+box.images.length)%box.images.length;
  showLightboxImage();
}

function closeLightbox(restoreFocus=true){
  const box=state.lightbox;
  if(!box)return;
  state.lightbox=null;
  ui.lightbox.classList.remove('wm-visible');
  root.classList.remove('wm-lightbox-open');
  clearTimeout(state.lightboxTimer);
  state.lightboxTimer=setTimeout(()=>{
    if(state.lightbox)return;
    ui.lightbox.hidden=true;
    ui.lightboxImage.removeAttribute('src');
  },reduceMotion?0:300);
  if(restoreFocus&&box.returnFocus&&box.returnFocus.focus)box.returnFocus.focus({preventScroll:true});
}

ui.lightboxClose.addEventListener('click',()=>closeLightbox());
ui.lightboxPrev.addEventListener('click',()=>changeLightbox(-1));
ui.lightboxNext.addEventListener('click',()=>changeLightbox(1));
ui.lightbox.addEventListener('click',event=>{if(event.target===ui.lightbox)closeLightbox()});
ui.lightbox.addEventListener('touchstart',event=>{state.touchX=event.touches.length===1?event.touches[0].clientX:null},{passive:true});
ui.lightbox.addEventListener('touchend',event=>{
  if(state.touchX===null||!event.changedTouches[0])return;
  const dx=event.changedTouches[0].clientX-state.touchX;
  state.touchX=null;
  if(Math.abs(dx)>46){if(event.cancelable)event.preventDefault();changeLightbox(dx<0?1:-1)}
},{passive:false});

function openView(){
  if(!state.ready||state.open)return;
  clearTimeout(state.closeTimer);
  state.open=true;
  state.closing=false;
  state.lastFocus=document.activeElement;
  ui.story.style.opacity='1';
  root.hidden=false;
  document.body.classList.add('memoriesOpen');
  try{
    const previous=history.state&&typeof history.state==='object'?history.state:{};
    history.pushState(Object.assign({},previous,{wmsirMemories:true}),'',location.href);
    state.historyPushed=true;
  }catch(error){state.historyPushed=false}
  window.dispatchEvent(new CustomEvent('wmsir:memories-open'));
  requestAnimationFrame(()=>{
    ui.scroll.scrollTop=0;
    root.classList.add('wm-visible');
    carouselUpdaters.forEach(update=>update());
    updateEndingFade();
    ui.back.focus({preventScroll:true});
  });
}

function finishClose(){
  if(!state.open)return;
  state.open=false;
  state.closing=false;
  if(state.lightbox)closeLightbox(false);
  root.classList.remove('wm-visible');
  document.body.classList.remove('memoriesOpen');
  window.dispatchEvent(new CustomEvent('wmsir:memories-close'));
  state.closeTimer=setTimeout(()=>{
    if(state.open)return;
    root.hidden=true;
    ui.scroll.scrollTop=0;
    ui.story.style.opacity='1';
  },reduceMotion?0:720);
  if(state.lastFocus&&state.lastFocus.focus)state.lastFocus.focus({preventScroll:true});
}

function requestClose(){
  if(!state.open||state.closing)return;
  state.closing=true;
  if(state.historyPushed){history.back();return}
  finishClose();
}

entry.addEventListener('click',()=>{
  if(state.ready)openView();
  else state.pending=true;
});
ui.back.addEventListener('click',requestClose);
window.addEventListener('popstate',()=>{
  if(!state.open)return;
  if(state.historyPushed){state.historyPushed=false;finishClose()}
  else if(state.closing)finishClose();
});
document.addEventListener('keydown',event=>{
  if(!state.open)return;
  if(state.lightbox){
    if(event.key==='Escape'){event.preventDefault();closeLightbox();return}
    if(event.key==='ArrowLeft'){event.preventDefault();changeLightbox(-1);return}
    if(event.key==='ArrowRight'){event.preventDefault();changeLightbox(1);return}
    if(event.key==='Tab'){
      const controls=[ui.lightboxClose,ui.lightboxPrev,ui.lightboxNext].filter(node=>!node.hidden);
      const index=controls.indexOf(document.activeElement);
      event.preventDefault();
      controls[(index+(event.shiftKey?-1:1)+controls.length)%controls.length].focus();
    }
    return;
  }
  if(event.key==='Escape'){event.preventDefault();requestClose();return}
  if(event.key==='Tab'&&event.target===ui.back){
    const photos=Array.from(root.querySelectorAll('.wm-photo-button:not([disabled]),.wm-carousel-button:not([disabled])'));
    if(photos.length&&!event.shiftKey){event.preventDefault();photos[0].focus()}
  }
});
window.addEventListener('resize',()=>{carouselUpdaters.forEach(update=>update());updateEndingFade()});

makeSnow();
try{
  if(history.state&&typeof history.state==='object'&&history.state.wmsirMemories){
    const clean=Object.assign({},history.state);delete clean.wmsirMemories;
    history.replaceState(clean,'',location.href);
  }
}catch(error){}

fetch(absolute('memories.json'),{cache:'no-cache'})
  .then(response=>{if(!response.ok)throw new Error('memories.json '+response.status);return response.json()})
  .then(data=>{
    if(!data||!Array.isArray(data.chapters)||!Array.isArray(data.ending))throw new Error('回忆配置格式不正确');
    render(data);
    state.ready=true;
    entry.removeAttribute('aria-disabled');
    if(state.pending){state.pending=false;openView()}
  })
  .catch(error=>{
    console.warn('[memories]',error);
    entry.setAttribute('aria-disabled','true');
  });
})();
