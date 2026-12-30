import * as T from './vendor/three.module.min.js';
import { foliageGeometry, loosePetal, paperWrap, randomGenerator, roseGeometry, silverBow } from './botany.js?v=4';
import { glyphSurface, makeAtlas } from './letters.js';

const flowers = [
  [-.04, 2.48, -.19, 1.06, .970, -.86, .05],
  [-.88, 1.84, -.50, .78, .980, -.43, -.28],
  [.91, 1.84, -.52, .78, .976, -.45, .34],
  [-1.54, 1.19, -.30, .76, .952, -.13, -.58],
  [1.56, 1.22, -.30, .78, .985, -.19, .57],
  [-1.17, 1.24, .45, .93, .966, -.37, -.28],
  [1.16, 1.24, .48, .93, .970, -.34, .31],
  [.02, .97, .79, 1.10, .955, -.25, .05],
];
const clamp = T.MathUtils.clamp;
const mix = T.MathUtils.lerp;
const smooth = (start, end, time) => T.MathUtils.smoothstep(time, start, end);
const fade = (start, full, out, end, time) => smooth(start, full, time) * (1 - smooth(out, end, time));
const finish = 12.1;

function driftingPetals(scene, atlas, random, mobile) {
  const petal = glyphSurface(loosePetal(), atlas, .039, random, { mask: false });
  const pieces = Array.from({ length: mobile ? 9 : 16 }, () => {
    const mesh = petal.group.clone();
    const speed = .19 + random() * .22;
    const phase = random() * Math.PI * 2;
    const x = (random() > .5 ? 1 : -1) * (1.25 + random() * 2.95);
    const y = random() * 7;
    const z = (random() - .5) * 4;
    mesh.scale.setScalar(.47 + random() * .70);
    scene.add(mesh);
    return { mesh, speed, phase, x, y, z };
  });
  return (time, amount) => {
    petal.update(amount, time);
    pieces.forEach(({ mesh, speed, phase, x, y, z }) => {
      mesh.visible = amount > .05;
      if (!mesh.visible) return;
      mesh.position.set(x + Math.sin(time * .49 + phase) * .43, 3.8 - (y + time * speed) % 7.6, z);
      mesh.rotation.set(time * .48 + phase, time * .52 + phase, time * .35 + phase);
    });
  };
}

export function start() {
  const stage = document.querySelector('.stage');
  const experience = document.querySelector('.experience');
  const portrait = document.querySelector('.portrait');
  const first = document.querySelector('#first');
  const second = document.querySelector('#second');
  const dedication = document.querySelector('.dedication');
  const replay = document.querySelector('.replay');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 720;
  const lowPower = mobile && ((navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 3);
  const gap = lowPower ? .061 : mobile ? .054 : .048;
  const random = randomGenerator(528);
  const surface = document.createElement('canvas');
  const attributes = { alpha: true, antialias: false, powerPreference: mobile ? 'low-power' : 'high-performance' };
  const context = surface.getContext('webgl2', attributes) || surface.getContext('webgl', attributes);
  if (!context) throw new Error('WebGL is unavailable');
  const renderer = new T.WebGLRenderer({ canvas: surface, context, ...attributes });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(35, 1, .1, 40);
  const bouquet = new T.Group();
  scene.add(bouquet);
  stage.prepend(surface);
  surface.setAttribute('aria-hidden', 'true');

  const atlas = makeAtlas();
  // WebGL 1 devices without instancing still receive the rendered poster.
  if (!renderer.capabilities.isWebGL2 && !renderer.extensions.has('ANGLE_instanced_arrays')) {
    renderer.dispose();
    surface.remove();
    throw new Error('Instanced rendering is unavailable');
  }
  const greens = glyphSurface(foliageGeometry(flowers, random), atlas, gap * .87, random, { climb: true });
  const wrap = glyphSurface(paperWrap(), atlas, gap, random, { mask: false });
  const ribbon = glyphSurface(silverBow(), atlas, gap * .82, random);
  ribbon.group.position.set(0, -1.36, .28);
  bouquet.add(greens.group, wrap.group, ribbon.group);

  const roses = flowers.map(([x, y, z, size, hue, tiltX, tiltY], index) => {
    const bloom = glyphSurface(roseGeometry(hue, random, mobile ? 13 : 18), atlas, gap, random, { rose: true });
    bloom.group.position.set(x, y, z);
    bloom.group.rotation.set(tiltX, tiltY, (random() - .5) * .60);
    bouquet.add(bloom.group);
    return { bloom, size, delay: 4.01 + index * .57 };
  });
  const float = driftingPetals(scene, atlas, random, mobile);

  let distance = 12, frame = 0, started = performance.now(), elapsed = 0;
  let previous = 0, pitch = 0, yaw = 0, targetPitch = 0, targetYaw = 0;
  let finger = null, lastX = 0, lastY = 0, contextLost = false;

  function showEnding(opacity) {
    dedication.hidden = opacity <= .02;
    replay.hidden = dedication.hidden || motion.matches;
    dedication.style.opacity = opacity;
    replay.style.opacity = opacity;
  }

  function draw(time, delta) {
    const gentle = motion.matches;
    const after = Math.max(0, time - finish);
    const at = gentle ? finish : time;
    const pullBack = smooth(8.55, finish, at);

    experience.style.setProperty('--glow', smooth(2.65, 6.9, at));
    first.style.opacity = gentle ? 0 : fade(.35, .95, 1.54, 2.09, time);
    second.style.opacity = gentle ? 0 : fade(2.11, 2.62, 3.32, 3.99, time);
    showEnding(gentle ? 1 : smooth(10.65, finish, at));

    greens.update(smooth(2.96, 5.20, at), at);
    wrap.update(smooth(7.4, 9.9, at), at);
    ribbon.update(smooth(8.1, 10.15, at), at);
    for (const { bloom, size, delay } of roses) {
      const birth = smooth(delay, delay + 1.83, at);
      bloom.group.scale.setScalar(size * mix(.72, 1, birth));
      bloom.update(birth, at);
    }
    float(at, gentle ? 0 : smooth(5.05, 10.1, at));

    const auto = gentle ? 0 : .24 * Math.sin(after * .29) * smooth(0, 4, after);
    const ease = gentle ? 1 : 1 - Math.exp(-12 * delta);
    yaw += (targetYaw - yaw) * ease;
    pitch += (targetPitch - pitch) * ease;
    bouquet.rotation.set(pitch, (1 - pullBack) * -.13 + auto + yaw, (1 - pullBack) * .025);
    camera.position.set(mix(.23, 0, pullBack), mix(.86, .44, pullBack), distance * mix(.85, 1, pullBack));
    camera.lookAt(0, mix(.63, .31, pullBack), 0);
    renderer.render(scene, camera);
  }

  function tick(now) {
    frame = 0;
    if (document.hidden || contextLost || motion.matches) return;
    elapsed = (now - started) / 1000;
    if (!lowPower || now - previous >= 29) {
      draw(elapsed, clamp((now - previous) / 1000, 0, .06));
      previous = now;
    }
    frame = requestAnimationFrame(tick);
  }

  function fit() {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height || contextLost) return;
    const density = Math.min(devicePixelRatio || 1, lowPower ? 1.35 : mobile ? 1.7 : 1.65,
      Math.sqrt(1750000 / (width * height)));
    renderer.setPixelRatio(density);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    distance = Math.max(3.40, 2.57 / camera.aspect) / Math.tan(T.MathUtils.degToRad(camera.fov / 2)) + .26;
    draw(motion.matches ? finish : elapsed, 0);
  }

  function restart() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (contextLost) return;
    targetYaw = targetPitch = yaw = pitch = 0;
    elapsed = motion.matches ? finish : 0;
    started = previous = performance.now();
    draw(elapsed, 0);
    if (!document.hidden && !motion.matches) frame = requestAnimationFrame(tick);
  }

  function resume() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (document.hidden || contextLost || motion.matches) return;
    previous = performance.now();
    started = previous - elapsed * 1000;
    frame = requestAnimationFrame(tick);
  }

  surface.addEventListener('pointerdown', event => {
    if (finger !== null || elapsed < 4 || event.button !== 0) return;
    finger = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
    surface.setPointerCapture(finger);
  });
  surface.addEventListener('pointermove', event => {
    if (finger !== event.pointerId) return;
    targetYaw = clamp(targetYaw + (event.clientX - lastX) * .005, -.70, .70);
    targetPitch = clamp(targetPitch + (event.clientY - lastY) * .003, -.28, .28);
    lastX = event.clientX;
    lastY = event.clientY;
    if (motion.matches) draw(finish, 0);
  });
  surface.addEventListener('lostpointercapture', () => { finger = null; });
  surface.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    contextLost = true;
    cancelAnimationFrame(frame);
    surface.hidden = true;
    portrait.hidden = false;
    experience.classList.add('is-still');
    showEnding(1);
    replay.hidden = true;
  });
  surface.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    surface.hidden = false;
    portrait.hidden = true;
    experience.classList.remove('is-still');
    fit();
    restart();
  });
  replay.addEventListener('click', restart);
  motion.addEventListener('change', restart);
  document.addEventListener('visibilitychange', resume);
  new ResizeObserver(fit).observe(stage);
  fit();
  restart();
}
