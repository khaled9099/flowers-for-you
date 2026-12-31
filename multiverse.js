import { createFilm, ease } from './cosmos.js?v=film';
import { timeline } from './film-timeline.js';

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
  const roses=['#ed6caa','#f695c2','#ffbddc','#ffd6e6','#f6e0e9','#ffffff'];
  function fit() {
    const bounds=canvas.getBoundingClientRect();
    width=bounds.width; height=bounds.height;
    const pixelRatio=Math.min(devicePixelRatio||1,compact?1.25:1.5);
    canvas.width=Math.round(width*pixelRatio); canvas.height=Math.round(height*pixelRatio);
    ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
  }
  function prepareGreeting(reveal) {
    pieces=[];
    const s=document.createElement('canvas');
    s.width=Math.ceil(width);s.height=Math.ceil(height);
    const b=s.getContext('2d',{willReadFrequently:true});
    b.textBaseline='middle';b.textAlign='center';b.fillStyle='white';
    for(const text of reveal.querySelectorAll('.greeting-line')){
      const style=getComputedStyle(text),bounds=text.getBoundingClientRect();
      b.font=`${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      if('letterSpacing' in b)b.letterSpacing=style.letterSpacing;
      b.fillText(text.textContent,bounds.left+bounds.width/2,bounds.top+bounds.height/2+parseFloat(style.fontSize)*.014);
      const x0=Math.max(0,Math.floor(bounds.left)),y0=Math.max(0,Math.floor(bounds.top));
      const w=Math.min(s.width-x0,Math.ceil(bounds.width)),h=Math.min(s.height-y0,Math.ceil(bounds.height));
      if(w<=0||h<=0)continue;
      const pix=b.getImageData(x0,y0,w,h).data;
      const step=compact?2:3;
      for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){
        if(pix[(y*w+x)*4+3]<121||Math.random()>.91)continue;
        pieces.push({x:x+x0,y:y+y0,a:Math.random()*Math.PI*2,fly:.19+Math.random()*.81,
          size:.82+Math.random()*1.8,color:roses[(Math.random()*roses.length)|0]});
      }
    }
  }
  function greeting(t,ambient) {
    ctx.clearRect(0,0,width,height);
    ctx.globalCompositeOperation='lighter';
    for(const p of pieces){
      const flight=smooth(p.fly*.35,1.82+p.fly*.27,t);
      const distance=Math.sin(flight*Math.PI)*p.fly*Math.min(width,height)*.51;
      const shimmer=ambient ? .60+.40*Math.sin(p.a*7+t*2.7) : .77;
      const a=smooth(0,.43,t)*shimmer*(1-.73*smooth(1.61,3.6,t));
      const x=width*.5+(p.x-width*.5)*flight+Math.cos(p.a+flight*6.7)*distance;
      const y=height*.51+(p.y-height*.51)*flight+Math.sin(p.a+flight*6.7)*distance*.69;
      ctx.fillStyle=p.color;ctx.globalAlpha=a;
      ctx.fillRect(x,y,p.size,p.size);
    }
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='source-over';
  }
  return {fit,prepareGreeting,greeting,clear(){pieces=[];ctx.clearRect(0,0,width,height);}};
}

export function connect() {
  const flowers=document.querySelector('.experience');
  const stage=flowers.querySelector('.stage');
  const dedication=flowers.querySelector('.dedication');
  const next=flowers.querySelector('.chapter-next');
  const film=document.querySelector('.multiverse');
  const cosmos=film.querySelector('.cosmos');
  const status=film.querySelector('.film-status');
  const reveal=film.querySelector('.reveal');
  const again=film.querySelector('.experience-replay');
  const audio=film.querySelector('#experience-audio');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const compact=matchMedia('(pointer: coarse)').matches||innerWidth<720;
  const particles=filmParticles(film.querySelector('.film-particles'),compact);
  let world, active=false, origin=0, frame=0, message=-1, pauseAt=0, lastFrame=0, slow=0;
  const lowMotionShots=[[5,6.39],[9,11.2],[13,15.05],[17,17.8],[19,20.1],
    [21,22.72],[23,23.6],[26,26.9],[29,29.7],[31,31.25]];

  function chapterButton() { next.hidden=dedication.hidden||active; }
  new MutationObserver(chapterButton).observe(dedication,{attributes:true,attributeFilter:['hidden']});
  chapterButton();

  function putMessage(index, force=false) {
    if(index===message&&!force)return;
    message=index;
    const line=document.createElement('span');
    if(index===2){
      const title=document.createElement('span'),name=document.createElement('span');
      title.className='greeting-line';title.textContent='Happy Birthday,';
      name.className='greeting-line greeting-name';name.textContent='Ayaa.';
      line.append(title,' ',name);
    }else line.textContent=messages[index];
    reveal.replaceChildren(line);
    reveal.hidden=false;
    reveal.classList.toggle('is-final',index===2);
    if(index===2&&!reduced.matches)particles.prepareGreeting(reveal);
  }

  function resize() {
    if(film.hidden)return;
    particles.fit();
    world?.size();
    if(message===2)putMessage(2,true);
  }

  function setCaption(index, time, start, end) {
    putMessage(index);
    const narrow=reduced.matches;
    const enter=smooth(start,start+.58,time);
    const leave=smooth(end-.56,end,time);
    reveal.style.opacity=enter*(1-leave);
    reveal.style.setProperty('--caption-shift',narrow?'0px':`${(1-enter)*10-leave*7}px`);
    reveal.style.setProperty('--caption-blur',narrow?'0px':`${(1-enter)*4.6+leave*3.5}px`);
  }

  async function start() {
    if(active)return;
    active=true;chapterButton();
    film.hidden=false;
    film.style.opacity=1;
    film.classList.add('is-transforming');
    flowers.classList.add('is-transforming');
    flowers.inert=true;
    cosmos.hidden=false;
    cosmos.style.opacity=0;
    status.hidden=true;
    resize();
    stage.dispatchEvent(new Event('pause-bouquet'));
    if(world===undefined){
      try { world=await createFilm(cosmos,compact); }
      catch { world=null; }
    }
    world?.reset();
    world?.size();
    if(world===null){
      status.textContent='This device cannot render the 3D journey.';
      status.hidden=false;
    }
    if(audio.getAttribute('src'))audio.play().catch(()=>{});
    lastFrame=origin=performance.now();
    if(!world)origin-=31000;
    film.dataset.ready='true';
    frame=requestAnimationFrame(tick);
  }

  function replay() {
    cancelAnimationFrame(frame);
    active=false; film.hidden=true;
    film.classList.remove('is-transforming');
    flowers.classList.remove('is-transforming');
    flowers.style.removeProperty('--chapter');
    flowers.hidden=false;flowers.inert=false;
    reveal.hidden=again.hidden=status.hidden=true;
    message=-1;slow=0;particles.clear();
    if(audio.getAttribute('src')){audio.pause();audio.currentTime=0;}
    stage.dispatchEvent(new Event('replay-bouquet'));
    chapterButton();
    stage.setAttribute('tabindex','-1');
    stage.focus({preventScroll:true});
  }

  function render(time, now) {
    const gentle=reduced.matches;
    if(time<timeline.takeoff){
      flowers.style.setProperty('--chapter',smooth(.04,1.00,time));
      if(!gentle)stage.dispatchEvent(new CustomEvent('transform-bouquet',{detail:time}));
      cosmos.style.opacity=gentle?smooth(3.42,4.27,time):smooth(2.91,4.35,time);
      if(time>(gentle?3.40:2.87))world?.draw(gentle?3.76:time,!gentle);
      return;
    }
    if(!flowers.hidden){
      film.classList.remove('is-transforming');
      flowers.hidden=true;
      cosmos.style.opacity=1;
    }
    if(time<timeline.dark){
      if(world){
        let shot=time;
        if(gentle){
          for(const [stamp,pose] of lowMotionShots){
            if(time<stamp)break;
            shot=pose;
          }
        }
        cosmos.style.opacity=gentle ? 1-ease(32.6,34,time) : 1;
        world.draw(shot,!gentle);
        if(compact && time>9 && time<32 && !gentle){
          slow=now-lastFrame>36 ? slow+1 : Math.max(0,slow-1);
          if(slow>=18){world.lowerQuality();slow=0;}
        }
      }
      return;
    }
    status.hidden=true;
    world?.draw(time,!gentle);
    if(time<timeline.realities)return;
    if(time<timeline.promise){
      setCaption(0,time,timeline.realities,timeline.promise);
    }else if(time<timeline.greeting){
      setCaption(1,time,timeline.promise,timeline.greeting);
    }else{
      const final=time-timeline.greeting;
      reveal.style.setProperty('--caption-shift','0px');
      reveal.style.setProperty('--caption-blur','0px');
      putMessage(2);
      const settle=smooth(gentle||!world?0:.72,gentle?.72:2.30,final);
      reveal.style.opacity=settle*.94;
      reveal.style.setProperty('--caption-blur',gentle?'0px':`${(1-settle)*3}px`);
      if(!gentle)particles.greeting(final,true);
    }
  }

  function tick(now) {
    const time=Math.max(0,(now-origin)/1000);
    render(time,now);
    lastFrame=now;
    if(time>=timeline.finish&&again.hidden){
      again.hidden=false;again.focus({preventScroll:true});
    }
    if(reduced.matches&&time>=timeline.finish){frame=0;return;}
    frame=requestAnimationFrame(tick);
  }

  next.addEventListener('click',start);
  again.addEventListener('click',replay);
  addEventListener('resize',resize);
  document.addEventListener('visibilitychange',()=>{
    if(!active||!again.hidden)return;
    if(document.hidden){
      pauseAt=performance.now();cancelAnimationFrame(frame);
    }else if(pauseAt){
      const now=performance.now();
      origin+=now-pauseAt;lastFrame=now;pauseAt=0;
      frame=requestAnimationFrame(tick);
    }
  });
}
