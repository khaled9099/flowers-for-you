import { createCosmos } from './cosmos.js';

const smooth = (a, b, x) => {
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
};
const messages = [
  'Infinite realities. Infinite possibilities.',
  'I would rewrite and fuck up the entire multiverse for you.',
  'Happy Birthday, Ayaa.',
];

function filmParticles(canvas, compact) {
  const ctx=canvas.getContext('2d');
  let width=0,height=0;
  let pieces=[];
  const colors=Array.from({length:12},(_,i)=>`rgb(${94+i*8},${225+i*2},${158+i*6})`);
  const roses=['#ed6caa','#f695c2','#ffbddc','#ffd6e6','#f6e0e9','#ffffff'];
  function fit() {
    const bounds=canvas.getBoundingClientRect();
    width=bounds.width; height=bounds.height;
    const pixelRatio=Math.min(devicePixelRatio||1,compact?1.25:1.5);
    canvas.width=Math.round(width*pixelRatio); canvas.height=Math.round(height*pixelRatio);
    ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
  }
  function capture(image, bounds) {
    const sample=document.createElement('canvas');
    const sampleHeight=compact?145:204;
    sample.height=sampleHeight;
    sample.width=Math.max(1,Math.round(bounds.width/bounds.height*sampleHeight));
    const brush=sample.getContext('2d',{willReadFrequently:true});
    brush.drawImage(image,0,0,sample.width,sample.height);
    const pixels=brush.getImageData(0,0,sample.width,sample.height).data;
    for(let y=0;y<sample.height;y++){
      for(let x=0;x<sample.width;x++){
        const i=(y*sample.width+x)*4;
        if(pixels[i+3]<47 || Math.random()>.64)continue;
        const [r,g,b]=pixels.subarray(i,i+3);
        pieces.push({
          x:bounds.x+bounds.width*x/sample.width,y:bounds.y+bounds.height*y/sample.height,
          a:Math.random()*Math.PI*2, fly:.24+Math.random()*.76,size:1+Math.random()*1.9,
          color:`rgb(${r},${g},${b})`,
        });
      }
    }
  }
  function dissolve(t) {
    ctx.clearRect(0,0,width,height);
    ctx.globalCompositeOperation='lighter';
    const swirl=smooth(.29,1.43,t);
    const burst=smooth(.12,.74,t);
    for(const p of pieces){
      const spin=p.a+swirl*(1.7+p.fly);
      const dx=Math.cos(spin)*p.fly*burst*width*.48;
      const dy=Math.sin(spin)*p.fly*burst*height*.33;
      const x=p.x+(width*.50-p.x)*swirl*.81+dx*(1-swirl*.84);
      const y=p.y+(height*.50-p.y)*swirl*.81+dy*(1-swirl*.84);
      ctx.fillStyle=swirl>p.fly*.48 ? colors[Math.round(p.fly*11)] : p.color;
      ctx.globalAlpha=smooth(0,.24,t)*(1-smooth(1.01,1.57,t));
      ctx.fillRect(x,y,p.size,p.size);
    }
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='source-over';
  }
  function prepareGreeting(reveal) {
    pieces=[];
    const text=reveal.firstElementChild;
    const style=getComputedStyle(text);
    const lines=text.textContent.split('\n');
    const bounds=text.getBoundingClientRect();
    const font=parseFloat(style.fontSize);
    const lineHeight=parseFloat(style.lineHeight);
    const s=document.createElement('canvas');
    s.width=Math.ceil(bounds.width);s.height=Math.ceil(bounds.height);
    const b=s.getContext('2d',{willReadFrequently:true});
    b.font=`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    if('letterSpacing' in b) b.letterSpacing=style.letterSpacing;
    b.textBaseline='middle';b.textAlign='center';b.fillStyle='white';
    lines.forEach((line,i)=>b.fillText(line,s.width/2,(i+.50)*lineHeight+font*.015));
    const pix=b.getImageData(0,0,s.width,s.height).data;
    const step=compact?2:3;
    for(let y=0;y<s.height;y+=step)for(let x=0;x<s.width;x+=step){
      if(pix[(y*s.width+x)*4+3]<130 || Math.random()>.86)continue;
      pieces.push({
        x:x+bounds.x,y:y+bounds.y,
        a:Math.random()*Math.PI*2, fly:.19+Math.random()*.81,
        size:.75+Math.random()*1.9,color:roses[(Math.random()*roses.length)|0],
      });
    }
  }
  function greeting(t,ambient) {
    ctx.clearRect(0,0,width,height);
    ctx.globalCompositeOperation='lighter';
    for(const p of pieces){
      const flight=smooth(p.fly*.44,1.34+p.fly*.32,t);
      const distance=(1-flight)**1.65*p.fly*Math.min(width,height)*.71;
      const shimmer=ambient ? .60+.40*Math.sin(p.a*7+t*2.7) : .77;
      const a=smooth(0,.39,t)*(1-smooth(1.55,3.3,t))*shimmer;
      const x=p.x+Math.cos(p.a+distance*.009)*distance;
      const y=p.y+Math.sin(p.a+distance*.009)*distance*.77;
      ctx.fillStyle=p.color;ctx.globalAlpha=a;
      ctx.fillRect(x,y,p.size,p.size);
    }
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='source-over';
  }
  function burst(t) {
    if(t<.78 || t>1.30)return;
    ctx.clearRect(0,0,width,height);
    const sprite=ctx.createRadialGradient(width/2,height/2,0,width/2,height/2,height*.42);
    sprite.addColorStop(0,'#b9ffe8');sprite.addColorStop(.18,'#4794788c');sprite.addColorStop(1,'#0f392600');
    ctx.fillStyle=sprite;
    ctx.globalAlpha=smooth(.78,1.14,t)*(1-smooth(1.16,1.3,t))*.45;
    ctx.fillRect(0,0,width,height);ctx.globalAlpha=1;
  }
  return {fit,capture,dissolve,prepareGreeting,greeting,burst,clear(){pieces=[];ctx.clearRect(0,0,width,height);}};
}

export function connect() {
  const flowers=document.querySelector('.experience');
  const stage=flowers.querySelector('.stage');
  const dedication=flowers.querySelector('.dedication');
  const next=flowers.querySelector('.chapter-next');
  const film=document.querySelector('.multiverse');
  const cosmos=film.querySelector('.cosmos');
  const title=film.querySelector('.world-title');
  const door=film.querySelector('.portal-door');
  const reveal=film.querySelector('.reveal');
  const again=film.querySelector('.experience-replay');
  const audio=film.querySelector('#experience-audio');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const compact=matchMedia('(pointer: coarse)').matches||innerWidth<720;
  const particles=filmParticles(film.querySelector('.film-particles'),compact);
  let world;
  let phase='flowers', phaseStart=0, frame=0, message=-1, entered=0;
  let pointer=null;

  function chapterButton() {
    next.hidden=dedication.hidden||phase!=='flowers';
  }
  new MutationObserver(chapterButton).observe(dedication,{attributes:true,attributeFilter:['hidden']});
  chapterButton();

  function resize() {
    if(film.hidden)return;
    particles.fit();
    world?.resize();
    if(message===2) {
      putMessage(2,true);
    }
  }

  function putMessage(index,force=false) {
    if(index===message&&!force)return;
    message=index;
    const line=document.createElement('span');
    line.textContent=index===2&&innerWidth<680 ? 'Happy Birthday,\nAyaa.' : messages[index];
    reveal.replaceChildren(line);
    reveal.hidden=false;
    reveal.classList.toggle('is-final',index===2);
    if(index===2&&!reduced.matches)particles.prepareGreeting(reveal);
  }

  function moveTo(nextPhase, now) {
    phase=nextPhase;
    phaseStart=now;
  }

  function start() {
    if(phase!=='flowers')return;
    moveTo('dissolve',performance.now());
    chapterButton();
    film.hidden=false;
    film.style.opacity=1;
    cosmos.hidden=false;
    cosmos.style.opacity=0;
    film.style.background='transparent';
    resize();
    if(!reduced.matches){
      let captured=false;
      stage.dispatchEvent(new CustomEvent('capture-bouquet',{detail:surface=>{
        particles.capture(surface,surface.getBoundingClientRect());
        captured=true;
      }}));
      const poster=stage.querySelector('.portrait');
      if(!captured && !poster.hidden && poster.complete && poster.naturalWidth){
        const bounds=poster.getBoundingClientRect();
        const scale=Math.min(bounds.width/poster.naturalWidth,bounds.height/poster.naturalHeight);
        const width=poster.naturalWidth*scale,height=poster.naturalHeight*scale;
        particles.capture(poster,{x:bounds.x+(bounds.width-width)/2,y:bounds.y+(bounds.height-height)/2,width,height});
      }
    }
    stage.dispatchEvent(new Event('pause-bouquet'));
    if(world===undefined){
      try{ world=createCosmos(cosmos,compact); }
      catch { world=null; film.classList.add('is-fallback'); }
    }
    world?.reset();
    world?.resize();
    // A future local audio file may be set on the audio element. Playback begins inside this gesture.
    if(audio.getAttribute('src'))audio.play().catch(()=>{});
    phaseStart=performance.now();
    frame=requestAnimationFrame(tick);
  }

  function activate() {
    if(phase!=='explore')return;
    moveTo('collapse',performance.now());
    title.hidden=door.hidden=true;
  }

  function replay() {
    cancelAnimationFrame(frame);
    moveTo('flowers',performance.now());
    film.hidden=true;film.style.opacity=0;
    flowers.hidden=false;flowers.style.opacity='';
    title.hidden=door.hidden=reveal.hidden=again.hidden=true;
    message=-1;particles.clear();
    if(audio.getAttribute('src')) { audio.pause();audio.currentTime=0; }
    stage.dispatchEvent(new Event('replay-bouquet'));
    chapterButton();
    stage.setAttribute('tabindex','-1');
    stage.focus({preventScroll:true});
  }

  function tick(now) {
    const time=(now-phaseStart)/1000;
    const gentle=reduced.matches;
    if(phase==='dissolve'){
      const d=gentle?.32:2.04;
      cosmos.style.opacity=smooth(gentle?0:.38,d,time);
      flowers.style.opacity=1-smooth(0,d*.62,time);
      if(gentle||time>.38)world?.draw(time,0,!gentle);
      if(!gentle)particles.dissolve(time*1.57/d);
      if(time>=d){
        particles.clear();
        flowers.hidden=true;
        film.style.background='';
        title.hidden=door.hidden=false;
        door.focus({preventScroll:true});
        entered=now;
        moveTo('explore',now);
      }
    }else if(phase==='explore'){
      world?.draw(gentle?2:(now-entered)/1000+1.57,0,!gentle);
    }else if(phase==='collapse'){
      const d=gentle?.65:3.45;
      const collapse=smooth(0,d*.91,time);
      world?.draw((now-entered)/1000+1.57,collapse,!gentle);
      cosmos.style.opacity=1-smooth(d*.66,d*.97,time);
      if(!gentle){
        particles.clear();
        particles.burst(time/d*1.3);
      }
      if(time>=d+.28){
        cosmos.hidden=true;
        particles.clear();
        moveTo('reveal',now);
      }
    }else if(phase==='reveal'){
      const firstEnd=2.85, secondEnd=6.90;
      if(time<firstEnd) {
        putMessage(0);
        reveal.style.opacity=smooth(0,.62,time)*(1-smooth(2.16,firstEnd,time));
      } else if(time<secondEnd) {
        putMessage(1);
        reveal.style.opacity=smooth(firstEnd,firstEnd+.61,time)*(1-smooth(6.17,secondEnd,time));
      } else {
        const final=time-secondEnd;
        putMessage(2);
        reveal.style.opacity=smooth(gentle?0:.67,gentle?.68:1.92,final);
        if(!gentle)particles.greeting(final,true);
        if(final>= (gentle?1.2:3.4)){
          particles.clear();
          again.hidden=false;
          again.focus({preventScroll:true});
          moveTo('done',now);
          return;
        }
      }
    }
    frame=requestAnimationFrame(tick);
  }

  next.addEventListener('click',start);
  door.addEventListener('click',activate);
  again.addEventListener('click',replay);
  addEventListener('resize',resize);
  cosmos.addEventListener('pointerdown',e=>{pointer={id:e.pointerId,x:e.clientX,y:e.clientY};});
  cosmos.addEventListener('pointerup',e=>{
    if(pointer?.id!==e.pointerId)return;
    const distance=Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y);
    const center=Math.hypot((e.clientX/innerWidth-.5)*1.7,e.clientY/innerHeight-.5);
    pointer=null;
    if(distance<8&&center<.22)activate();
  });
  cosmos.addEventListener('pointercancel',()=>{pointer=null;});
}
