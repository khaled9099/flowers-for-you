import * as T from './vendor/three.module.min.js';
import { foliageGeometry, randomGenerator, roseGeometry, silverBow } from './botany.js';

const flowers = [
  [.02, 2.64, -.62, .84, .961, -.22, .09],
  [-1.19, 2.10, -.44, .82, .935, -.22, -.34],
  [1.15, 2.20, -.46, .84, .970, -.21, .32],
  [-1.88, 1.19, -.03, .77, .959, -.04, -.43],
  [1.85, 1.26, -.02, .79, .937, -.12, .43],
  [-.91, .98, .52, .91, .924, .27, -.20],
  [.91, .99, .55, .93, .969, .24, .23],
  [.02, 1.66, .92, .93, .950, .07, .07],
];
const clamp = T.MathUtils.clamp;
const mix = T.MathUtils.lerp;
const smooth = (start, end, time) => T.MathUtils.smoothstep(time, start, end);
const fade = (start, full, out, end, time) => smooth(start, full, time) * (1 - smooth(out, end, time));
const finish = 12.6;

function particleCloud(source, count, random, color, kind) {
  const targets = [], seeds = [];
  for (let i = 0; i < count; i++) {
    if (source) {
      const at = Math.floor(random() * source.count);
      targets.push(source.getX(at), source.getY(at), source.getZ(at));
    } else {
      targets.push((random() - .5) * 9.5, (random() - .5) * 8, (random() - .5) * 4);
    }
    seeds.push(random() * Math.PI * 2, random(), random());
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(targets, 3));
  geometry.setAttribute('seed', new T.Float32BufferAttribute(seeds, 3));
  const material = new T.ShaderMaterial({
    uniforms: {
      clock: { value: 0 }, strength: { value: 0 }, travel: { value: 0 },
      tint: { value: new T.Color(color) }, pixelRatio: { value: 1 }, kind: { value: kind },
    },
    vertexShader: `
      attribute vec3 seed;
      uniform float clock, strength, travel, pixelRatio, kind;
      varying float opacity;
      void main() {
        vec3 p = position;
        float angle = seed.x + (1.0 - travel) * (2.5 + seed.y);
        vec3 drift = vec3(cos(angle), sin(angle), sin(angle * 2.0)) * (0.23 + seed.y * 1.7);
        float local = travel;
        if (kind == 1.0) {
          local = smoothstep(position.y - 0.65, position.y + 0.48, mix(-3.65, 4.25, travel));
        }
        if (kind < 2.0) p += drift * pow(1.0 - local, 1.55);
        else p += vec3(sin(clock * 0.6 + seed.x) * 0.21, cos(clock * 0.48 + seed.x) * 0.32, 0.0);
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp((17.0 + seed.y * 25.0) / -view.z * pixelRatio, 0.9, 7.5);
        opacity = strength * (0.36 + 0.64 * seed.z) * (0.7 + 0.3 * sin(clock * 2.5 + seed.x));
        if (kind == 1.0) opacity *= smoothstep(0.02, 0.62, local);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying float opacity;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float glow = exp(-d * d * 5.5) * (1.0 - smoothstep(0.65, 1.0, d));
        float core = exp(-d * d * 28.0);
        gl_FragColor = vec4(mix(tint, vec3(1.0, 0.94, 0.91), core * 0.7), opacity * (glow * 0.62 + core));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  });
  const cloud = new T.Points(geometry, material);
  cloud.frustumCulled = false;
  return cloud;
}

function studioEnvironment(renderer) {
  const studio = new T.Scene();
  studio.background = new T.Color(0x212029);
  const cards = [
    [-3, 2, 4, 2, 6, 0xfff1ee, 4.2],
    [3, 1, 3, .9, 5, 0xf2f6ff, 3.2],
    [1, 4, -3, 5, 2, 0xffe5ed, 2.3],
    [-.7, -3, 3, 4, 2, 0x9894aa, 1.1],
  ];
  for (const [x, y, z, width, height, color, strength] of cards) {
    const card = new T.Mesh(new T.PlaneGeometry(width, height),
      new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(strength), side: T.DoubleSide }));
    card.position.set(x, y, z);
    card.lookAt(0, 0, 0);
    studio.add(card);
  }
  const generator = new T.PMREMGenerator(renderer);
  const environment = generator.fromScene(studio, .035);
  studio.traverse(object => {
    object.geometry?.dispose();
    object.material?.dispose();
  });
  generator.dispose();
  return environment;
}

function pinkHalo() {
  const material = new T.ShaderMaterial({
    uniforms: { amount: { value: 0 } },
    vertexShader: `
      varying vec2 point;
      void main() {
        point = uv - 0.5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float amount;
      varying vec2 point;
      void main() {
        float r = length(point * 2.);
        float glow = exp(-r * r * 6.5) * (1. - smoothstep(.53, 1., r));
        gl_FragColor = vec4(.36, .035, .15, glow * amount);
      }`,
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  });
  const halo = new T.Mesh(new T.PlaneGeometry(9.8, 9.5), material);
  halo.position.set(0, 1.15, -2.9);
  halo.renderOrder = -2;
  return halo;
}

function floatingPetals(random, count) {
  const geometry = new T.PlaneGeometry(.18, .25, 6, 7);
  const pos = geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const u = (y + .125) / .25;
    pos.setXYZ(i, x * Math.sin(u * 2.98) + u * u * .025, y, .095 * u ** 2 - x * x * 6);
  }
  geometry.computeVertexNormals();
  const material = new T.MeshStandardMaterial({
    color: 0xc84e76, side: T.DoubleSide, roughness: .63, transparent: true, depthWrite: false,
  });
  const mesh = new T.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const seeds = Array.from({ length: count }, () => ({
    x: (random() - .5) * 8, y: random() * 7, z: (random() - .5) * 4.5,
    speed: .17 + random() * .3, phase: random() * 6.28, scale: .45 + random() * .95,
  }));
  const dummy = new T.Object3D();
  return {
    mesh,
    update(time, opacity) {
      mesh.visible = opacity > .003;
      if (!mesh.visible) return;
      mesh.material.opacity = opacity;
      seeds.forEach(({ x, y, z, speed, phase, scale }, i) => {
        dummy.position.set(x + Math.sin(time * .43 + phase) * .43, 4 - (y + time * speed) % 8, z);
        dummy.rotation.set(time * .43 + phase, time * .59 + phase, time * .36 + phase);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export function start() {
  const stage = document.querySelector('.stage');
  const first = document.querySelector('#first');
  const second = document.querySelector('#second');
  const dedication = document.querySelector('.dedication');
  const replay = document.querySelector('.replay');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 720;
  const random = randomGenerator(97);
  const surface = document.createElement('canvas');
  const attributes = { alpha: false, antialias: !mobile, powerPreference: mobile ? 'low-power' : 'high-performance' };
  const context = surface.getContext('webgl2', attributes) || surface.getContext('webgl', attributes);
  if (!context) throw new Error('WebGL is unavailable');
  const renderer = new T.WebGLRenderer({ canvas: surface, context, ...attributes });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(35, 1, .1, 45);
  const bouquet = new T.Group();
  scene.background = new T.Color(0x000000);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  stage.prepend(surface);
  surface.setAttribute('aria-hidden', 'true');

  let environment = studioEnvironment(renderer);
  const hemisphere = new T.HemisphereLight(0xffe6ed, 0x50605d, 1.65);
  const key = new T.DirectionalLight(0xffe4ed, 2.8);
  key.position.set(-3.5, 5, 6);
  key.castShadow = !mobile;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -3.8, right: 3.8, top: 4, bottom: -4, near: .5, far: 15 });
  key.shadow.normalBias = .035;
  const rim = new T.DirectionalLight(0xfa82af, 2.25);
  rim.position.set(2, 2.5, -3.5);
  const fill = new T.DirectionalLight(0xffbfd7, .73);
  fill.position.set(3, .6, 4);
  const halo = pinkHalo();
  scene.add(hemisphere, key, rim, fill, bouquet, halo);

  const roseMaterial = new T.MeshStandardMaterial({
    vertexColors: true, side: T.DoubleSide, roughness: .76, envMap: environment.texture, envMapIntensity: .21,
  });
  const topPlane = new T.Plane(new T.Vector3(0, -1, 0), -3.5);
  const greenGeo = foliageGeometry(flowers, random);
  const stems = new T.Mesh(greenGeo, new T.MeshStandardMaterial({
    vertexColors: true, side: T.DoubleSide, roughness: .74, clippingPlanes: [topPlane], clipShadows: true,
  }));
  stems.receiveShadow = true;
  const greenSparks = particleCloud(greenGeo.getAttribute('position'), mobile ? 1200 : 1900, random, 0xa5d4a0, 1);
  bouquet.add(stems, greenSparks);

  const roses = flowers.map(([x, y, z, size, hue, tiltX, tiltY], index) => {
    const petals = roseGeometry(hue, random, mobile ? 9 : 14);
    const head = new T.Group();
    head.position.set(x, y, z);
    head.rotation.set(tiltX, tiltY, (random() - .5) * 1.3);
    head.scale.setScalar(size);
    const rose = new T.Mesh(petals, roseMaterial);
    rose.castShadow = true;
    rose.receiveShadow = true;
    const sparks = particleCloud(petals.getAttribute('position'), mobile ? 430 : 720, random, 0xff679d, 0);
    head.add(rose, sparks);
    bouquet.add(head);
    return { rose, sparks, delay: 4.18 + index * .64 };
  });

  const ribbonMaterial = new T.MeshStandardMaterial({
    color: 0xf1edf0, metalness: .93, roughness: .24, side: T.DoubleSide,
    envMap: environment.texture, envMapIntensity: 1.43, transparent: true,
  });
  const ribbon = silverBow(ribbonMaterial);
  bouquet.add(ribbon);
  const dust = particleCloud(null, mobile ? 110 : 185, random, 0xf5a3c1, 2);
  scene.add(dust);
  const floaters = floatingPetals(random, mobile ? 11 : 20);
  scene.add(floaters.mesh);

  let distance = 12, density = 1, frame = 0, started = performance.now(), elapsed = 0;
  let previous = 0, spin = 0, pitch = 0, yaw = 0, targetPitch = 0, targetYaw = 0;
  let finger = null, lastX = 0, lastY = 0, contextLost = false;
  let completed = false;
  const clouds = [dust, greenSparks, ...roses.map(rose => rose.sparks)];

  function showEnding(show, opacity) {
    if (show !== completed) {
      completed = show;
      dedication.hidden = !show;
      replay.hidden = !show || motion.matches;
    }
    dedication.style.opacity = opacity;
    replay.style.opacity = opacity;
  }

  function draw(time, delta) {
    const gentle = motion.matches;
    const after = Math.max(0, time - finish);
    const animationTime = gentle ? finish : time;
    const greenProgress = smooth(2.86, 5.4, animationTime);
    const pullBack = smooth(8.9, finish, animationTime);
    const view = smooth(2.85, 4.6, animationTime);
    topPlane.constant = mix(-3.2, 4.2, greenProgress);
    stems.visible = greenProgress > .001;
    halo.material.uniforms.amount.value = .26 * view;
    first.style.opacity = gentle ? 0 : fade(.35, .95, 1.54, 2.09, time);
    second.style.opacity = gentle ? 0 : fade(2.11, 2.62, 3.32, 3.99, time);

    const show = (gentle ? 1 : smooth(11.3, finish, time));
    showEnding(show > .02, show);
    const ribbonReveal = smooth(8.95, 10.65, animationTime);
    ribbon.visible = ribbonReveal > .003;
    ribbonMaterial.opacity = ribbonReveal;
    ribbon.scale.setScalar(mix(.72, 1, ribbonReveal));
    const atmosphere = smooth(4.5, 10.5, animationTime);
    dust.material.uniforms.strength.value = atmosphere * .63;
    greenSparks.material.uniforms.travel.value = greenProgress;
    greenSparks.material.uniforms.strength.value = (1 - smooth(4.95, 6.0, animationTime)) * .91;
    greenSparks.visible = greenProgress > 0 && animationTime < 6.0;

    for (const { rose, sparks, delay } of roses) {
      const opening = smooth(delay + .27, delay + 1.82, animationTime);
      rose.visible = opening > .004;
      rose.morphTargetInfluences[0] = 1 - opening;
      rose.scale.setScalar(mix(.51, 1, opening));
      sparks.material.uniforms.travel.value = smooth(delay - .26, delay + 1.29, animationTime);
      const glow = fade(delay - .24, delay + .41, delay + .96, delay + 1.94, animationTime);
      sparks.visible = glow > .005;
      sparks.material.uniforms.strength.value = glow;
    }

    for (const cloud of clouds) cloud.material.uniforms.clock.value = animationTime;
    floaters.update(animationTime - 4.5, gentle ? 0 : atmosphere * .79);

    const auto = gentle ? 0 : .22 * Math.sin(after * .24) * smooth(0, 5, after);
    const ease = gentle ? 1 : 1 - Math.exp(-12 * delta);
    yaw += (targetYaw - yaw) * ease;
    pitch += (targetPitch - pitch) * ease;
    spin = (1 - pullBack) * -.11 + auto;
    bouquet.rotation.set(pitch, spin + yaw, (1 - pullBack) * .03);
    camera.position.set(mix(.31, 0, pullBack), mix(.83, .30, pullBack), distance * mix(.79, 1, pullBack));
    camera.lookAt(0, mix(.62, .34, pullBack), 0);
    renderer.render(scene, camera);
  }

  function tick(now) {
    frame = 0;
    if (document.hidden || contextLost || motion.matches) return;
    elapsed = (now - started) / 1000;
    draw(elapsed, clamp((now - previous) / 1000, 0, .05));
    previous = now;
    frame = requestAnimationFrame(tick);
  }

  function fit() {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    density = Math.min(devicePixelRatio || 1, mobile ? 1.35 : 1.65, Math.sqrt(1700000 / (width * height)));
    renderer.setPixelRatio(density);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    distance = Math.max(3.55, 2.91 / camera.aspect) / Math.tan(T.MathUtils.degToRad(camera.fov / 2)) + .36;
    for (const cloud of clouds) cloud.material.uniforms.pixelRatio.value = density;
    if (!contextLost) draw(motion.matches ? finish : elapsed, 0);
  }

  function restart() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (contextLost) return;
    targetYaw = targetPitch = yaw = pitch = 0;
    elapsed = motion.matches ? finish : 0;
    started = previous = performance.now();
    replay.hidden = motion.matches || elapsed < finish;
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
    if (finger !== null || elapsed < 4.1 || event.button !== 0) return;
    finger = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
    surface.setPointerCapture(finger);
  });
  surface.addEventListener('pointermove', event => {
    if (finger !== event.pointerId) return;
    targetYaw = clamp(targetYaw + (event.clientX - lastX) * .006, -.9, .9);
    targetPitch = clamp(targetPitch + (event.clientY - lastY) * .004, -.34, .34);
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
    document.querySelector('.portrait').hidden = false;
    document.querySelector('.experience').classList.add('is-still');
    showEnding(true, 1);
    replay.hidden = true;
  });
  surface.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    environment.dispose();
    environment = studioEnvironment(renderer);
    roseMaterial.envMap = environment.texture;
    ribbonMaterial.envMap = environment.texture;
    surface.hidden = false;
    document.querySelector('.portrait').hidden = true;
    document.querySelector('.experience').classList.remove('is-still');
    completed = false;
    restart();
  });
  replay.addEventListener('click', restart);
  motion.addEventListener('change', restart);
  document.addEventListener('visibilitychange', resume);
  new ResizeObserver(fit).observe(stage);
  fit();
  restart();
}
