import {scoreFor, soundtrack} from './film-timeline.js?v=readable';

export function createScore(audio, button) {
  const edit=scoreFor(soundtrack.edit);
  let context, analyser, gain, bins;
  let playing=false, hidden=false, muted=false, generation=0;
  let elapsed=0, baseline=0, lastProgress=null, energy=0, level=0;

  if (edit) audio.src=soundtrack.src;

  button.addEventListener('click',()=>{
    muted=!muted;
    audio.muted=muted;
    if (gain) gain.gain.setTargetAtTime(muted?0:level,context.currentTime,.018);
    button.textContent=muted?'Unmute':'Mute';
    if (muted) energy=0;
  });

  async function enableAnalysis() {
    const AudioContext=window.AudioContext||window.webkitAudioContext;
    if (!AudioContext) return;
    try {
      context??=new AudioContext();
      await context.resume();
      if (analyser || context.state!=='running') return;
      const output=context.createGain();
      output.gain.value=muted?0:level;
      const meter=context.createAnalyser();
      meter.fftSize=512;
      meter.smoothingTimeConstant=.88;
      output.connect(meter).connect(context.destination);
      context.createMediaElementSource(audio).connect(output);
      gain=output;
      analyser=meter;
      bins=new Uint8Array(meter.frequencyBinCount);
      audio.volume=1;
    } catch {
      // Native playback is available when Web Audio is blocked or unsupported.
    }
  }

  function fallback(now) {
    if (!playing) return;
    playing=false;
    energy=0;
    baseline=now;
    audio.pause();
    button.hidden=true;
  }

  function play() {
    const attempt=++generation;
    audio.play().catch(()=>{
      if (attempt===generation && !hidden) fallback(performance.now());
    });
  }

  function start(now) {
    elapsed=energy=0;
    baseline=now;
    lastProgress=null;
    hidden=false;
    playing=Boolean(edit);
    if (!edit) return;

    audio.currentTime=edit.start;
    level=edit.fadeIn ? 0 : edit.volume;
    audio.volume=gain ? 1 : level;
    if (gain) gain.gain.value=muted?0:level;
    button.hidden=false;
    void enableAnalysis();
    play();
  }

  function sample(now, reactive) {
    if (!playing) return {time:edit ? edit.toVisual(elapsed+(now-baseline)/1000) : elapsed+(now-baseline)/1000, energy:0};

    lastProgress??=now;
    const position=Math.min(edit.duration,Math.max(0,audio.currentTime-edit.start));
    if (!audio.seeking && position>elapsed) {
      elapsed=position;
      lastProgress=now;
    }
    const invalidDuration=Number.isFinite(audio.duration) && audio.duration<edit.end-.025;
    const stallLimit=audio.seeking || audio.readyState<2 ? 8000 : 3000;
    if (audio.error || invalidDuration || (audio.ended && edit.duration-elapsed>.075)
        || now-lastProgress>stallLimit) {
      fallback(now);
      return {time:edit.toVisual(elapsed),energy:0};
    }
    if (audio.ended || elapsed>=edit.duration) {
      elapsed=edit.duration;
      fallback(now);
      return {time:edit.toVisual(elapsed),energy:0};
    }

    const ramp=value=>Math.sin(Math.PI*.5*Math.max(0,Math.min(1,value)));
    level=edit.volume*ramp(edit.fadeIn ? elapsed/edit.fadeIn : 1)
      *ramp((edit.duration-elapsed)/edit.fadeOut);
    if (gain) gain.gain.setTargetAtTime(muted?0:level,context.currentTime,.018);
    else audio.volume=level;
    if (analyser && reactive && !muted) {
      analyser.getByteFrequencyData(bins);
      let sum=0;
      for (let i=1;i<=18;i++) sum+=bins[i];
      energy+=(sum/(18*255)-energy)*.12;
    } else energy=0;
    return {time:edit.toVisual(elapsed),energy};
  }

  function suspend() {
    hidden=true;
    if (playing) {
      ++generation;
      audio.pause();
    }
  }

  function resume(now, gap) {
    hidden=false;
    if (playing) {
      lastProgress=now;
      play();
    } else baseline+=gap;
  }

  function reset() {
    ++generation;
    playing=false;
    hidden=false;
    button.hidden=true;
    if (!edit) return;
    audio.pause();
    audio.currentTime=edit.start;
  }

  const since=(time,pose)=>edit ? edit.toElapsed(time)-edit.toElapsed(pose) : time-pose;
  return {enabled:Boolean(edit),start,sample,suspend,resume,reset,since};
}
