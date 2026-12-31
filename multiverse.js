import { createFilm, ease } from './cosmos.js?v=orbit';
import { timeline } from './film-timeline.js?v=readable';
import { createScore } from './film-audio.js?v=readable';
import { drawRose } from './afterglow.js';

const smooth = (a, b, x) => {
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
};
const messages = [
  'Infinite realities. Infinite possibilities.',
  'I would rewrite and fuck up the entire multiverse for you.',
  'Happy Birthday, Ayaa.',
];

export function connect() {
  const flowers=document.querySelector('.experience');
  const stage=flowers.querySelector('.stage');
  const dedication=flowers.querySelector('.dedication');
  const next=flowers.querySelector('.chapter-next');
  const film=document.querySelector('.multiverse');
  const cosmos=film.querySelector('.cosmos');
  const status=film.querySelector('.film-status');
  const reveal=film.querySelector('.reveal');
  const afterglow=film.querySelector('.afterglow');
  const afterglowMessage=afterglow.querySelector('p');
  const afterglowCanvas=afterglow.querySelector('canvas');
  const again=film.querySelector('.experience-replay');
  const audio=film.querySelector('#experience-audio');
  const score=createScore(audio,film.querySelector('.experience-mute'));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const compact=matchMedia('(pointer: coarse)').matches||innerWidth<720;
  let world, active=false, frame=0, message=-1, pauseAt=null, lastFrame=0, slow=0;
  let nameButton, stopRose;
  let loading;
  const lowMotionShots=[[timeline.takeoff,10.3],[13,15.05],[timeline.approach,22.1],
    [timeline.interaction,25.2],[timeline.contact,26.3],[timeline.impact,28.1],[timeline.aftermath,30.6]];

  function chapterButton() { next.hidden=dedication.hidden||active; }
  new MutationObserver(chapterButton).observe(dedication,{attributes:true,attributeFilter:['hidden']});
  chapterButton();

  function loadWorld() {
    loading??=createFilm(cosmos,compact).catch(()=>null);
    return loading;
  }
  if (score.enabled) void loadWorld();

  function hideRose() {
    stopRose?.();
    stopRose=undefined;
    afterglow.hidden=true;
    afterglowMessage.textContent='';
    film.classList.remove('has-afterglow');
    nameButton?.setAttribute('aria-expanded','false');
  }

  function showRose() {
    if(!afterglow.hidden){hideRose();return;}
    afterglow.hidden=false;
    film.classList.add('has-afterglow');
    nameButton.setAttribute('aria-expanded','true');
    stopRose=drawRose(afterglowCanvas,reduced);
    afterglowMessage.textContent='Even after the universe ends, something beautiful can begin.';
  }

  function putMessage(index) {
    if(index===message)return;
    message=index;
    const line=document.createElement('span');
    if(index===2){
      const title=document.createElement('span'),name=document.createElement('span');
      title.className='greeting-line';title.textContent='Happy Birthday,';
      name.className='greeting-line greeting-name';
      nameButton=document.createElement('button');
      nameButton.type='button';
      nameButton.className='greeting-trigger';
      nameButton.textContent='Ayaa.';
      nameButton.disabled=true;
      nameButton.setAttribute('aria-controls','afterglow');
      nameButton.setAttribute('aria-expanded','false');
      nameButton.addEventListener('click',showRose);
      name.append(nameButton);
      line.append(title,' ',name);
    }else line.textContent=messages[index];
    reveal.replaceChildren(line);
    reveal.hidden=false;
    reveal.classList.toggle('is-final',index===2);
  }

  function resize() {
    if(film.hidden)return;
    world?.size();
  }

  function setCaption(index, time, start, end) {
    putMessage(index);
    const narrow=reduced.matches;
    const enter=smooth(start,start+.58,time);
    const leave=smooth(end-.56,end,time);
    reveal.style.opacity=enter*(1-leave);
    reveal.style.setProperty('--caption-shift',narrow?'0px':`${(1-enter)*5-leave*3}px`);
    reveal.style.setProperty('--caption-blur','0px');
  }

  async function start() {
    if(active)return;
    if(score.enabled)score.start(performance.now());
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
    world=await loadWorld();
    world?.reset();
    world?.size();
    if(world===null){
      status.textContent='This device cannot render the 3D journey.';
      status.hidden=false;
    }
    lastFrame=performance.now();
    if(!score.enabled)score.start(lastFrame);
    film.dataset.ready='true';
    if(document.hidden){
      pauseAt=lastFrame;
      score.suspend();
    }else frame=requestAnimationFrame(tick);
  }

  function replay() {
    cancelAnimationFrame(frame);
    active=false; film.hidden=true;
    film.classList.remove('is-transforming');
    flowers.classList.remove('is-transforming');
    flowers.style.removeProperty('--chapter');
    flowers.hidden=false;flowers.inert=false;
    reveal.hidden=again.hidden=status.hidden=true;
    hideRose();
    message=-1;slow=0;
    score.reset();
    pauseAt=null;
    delete film.dataset.ready;
    stage.dispatchEvent(new Event('replay-bouquet'));
    chapterButton();
    stage.setAttribute('tabindex','-1');
    stage.focus({preventScroll:true});
  }

  function render(time, now, energy) {
    const gentle=reduced.matches;
    if(time<timeline.takeoff){
      flowers.style.setProperty('--chapter',smooth(.04,1.00,time));
      cosmos.style.opacity=gentle?smooth(3.32,4.18,time):smooth(2.76,4.30,time);
      if(time>(gentle?3.30:2.62))world?.draw(gentle?4.46:time,!gentle,energy);
      if(!gentle)stage.dispatchEvent(new CustomEvent('transform-bouquet',{detail:{time,energy,gateway:world?.gateway}}));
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
        world.draw(shot,!gentle,energy);
        if(compact && time>9 && time<32 && !gentle){
          slow=now-lastFrame>36 ? slow+1 : Math.max(0,slow-1);
          if(slow>=18){world.lowerQuality();slow=0;}
        }
      }
      return;
    }
    status.hidden=true;
    cosmos.hidden=true;
    if(time<timeline.realities)return;
    if(time<timeline.promise){
      setCaption(0,time,timeline.realities,timeline.promise);
    }else if(time<timeline.greeting){
      setCaption(1,time,timeline.promise,timeline.greeting);
    }else{
      const final=score.since(time,timeline.greeting);
      reveal.style.setProperty('--caption-shift','0px');
      reveal.style.setProperty('--caption-blur','0px');
      putMessage(2);
      const settle=smooth(0,gentle?.74:1.74,final);
      reveal.style.opacity=settle;
      nameButton.disabled=settle<1;
      reveal.style.setProperty('--caption-blur','0px');
    }
  }

  function tick(now) {
    const sample=score.sample(now,!reduced.matches);
    const time=sample.time+(!world&&!score.enabled?31:0);
    render(time,now,sample.energy);
    lastFrame=now;
    if(time>=timeline.finish&&again.hidden){
      again.hidden=false;
      if(afterglow.hidden&&document.activeElement!==nameButton)again.focus({preventScroll:true});
    }
    if(time>=timeline.finish){frame=0;return;}
    frame=requestAnimationFrame(tick);
  }

  next.addEventListener('click',start);
  again.addEventListener('click',replay);
  addEventListener('resize',resize);
  document.addEventListener('visibilitychange',()=>{
    if(!active||!again.hidden||film.dataset.ready!=='true')return;
    if(document.hidden){
      pauseAt=performance.now();
      score.suspend();
      cancelAnimationFrame(frame);
    }else if(pauseAt!==null){
      const now=performance.now();
      score.resume(now,now-pauseAt);
      lastFrame=now;
      pauseAt=null;
      frame=requestAnimationFrame(tick);
    }
  });
}
