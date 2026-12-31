export const timeline = Object.freeze({
  gateBuild: 2.85, gateOpen: 3.75, gateCross: 6.65, takeoff: 6.8,
  approach: 19, interaction: 24, contact: 26, impact: 27, aftermath: 29, collapse: 31.6,
  dark: 34, realities: 35.13, promise: 37.13, greeting: 40.95, finish: 43.6,
});

// Absolute seconds in the supplied SIENNA SPIRO recording. First contact
// follows the final vocal pickup; the main incursion hits the next downbeat.
// 'end' includes the greeting hold and the decay of the final chord.
export const soundtrack = Object.freeze({
  src: './assets/audio/soundtrack.mp3',
  edit: Object.freeze({
    start:119.13, end:168.70, volume:.82, fadeIn:.78, fadeOut:5.2,
    cues:Object.freeze({
      gateBuild:121.810, gateOpen:122.668, gateCross:125.302, takeoff:125.491,
      approach:142.014, interaction:147.611, contact:149.776, impact:150.664,
      aftermath:153.288, collapse:156.102, dark:157.628,
      realities:158.347, promise:160.023, greeting:163.924,
    }),
  }),
});

export function scoreFor(edit) {
  if (!edit) return null;
  const {start, end, volume, fadeIn, fadeOut, cues} = edit;
  if (![start,end,volume,fadeIn,fadeOut].every(Number.isFinite)
      || start<0 || end<=start || volume<0 || volume>1
      || fadeIn<0 || fadeOut<=0 || fadeIn+fadeOut>end-start) return null;

  const anchors = [[start,0]];
  for (const [name, pose] of Object.entries(timeline)) {
    const time = name==='finish' ? end : cues?.[name];
    if (!Number.isFinite(time) || time<=anchors.at(-1)[0] || time>end) return null;
    anchors.push([time,pose]);
  }
  function interpolate(value, source, target) {
    const right = anchors.findIndex(anchor=>anchor[source]>=value);
    if (right===-1) return anchors.at(-1)[target];
    if (right===0) return anchors[0][target];
    const a=anchors[right-1], b=anchors[right];
    return a[target]+(b[target]-a[target])*(value-a[source])/(b[source]-a[source]);
  }
  return Object.freeze({
    ...edit,
    duration: end-start,
    toVisual: elapsed=>interpolate(start+elapsed,0,1),
    toElapsed: pose=>interpolate(pose,1,0)-start,
  });
}
