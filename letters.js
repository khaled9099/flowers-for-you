import * as T from './vendor/three.module.min.js';

const phrase = 'For\u00b7you';

export function makeAtlas() {
  const cell = 64;
  const canvas = document.createElement('canvas');
  canvas.width = cell * 8;
  canvas.height = cell;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 52px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'white';
  [...phrase].forEach((char, i) => ctx.fillText(char, (i + .5) * cell, 48));
  const atlas = new T.CanvasTexture(canvas);
  atlas.anisotropy = 4;
  return atlas;
}

function metrics(surface, value, alongRow) {
  const spans = [0];
  let last = null;
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const p = alongRow ? surface(value, t * 2 - 1) : surface(t, value);
    if (last) spans.push(spans.at(-1) + Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]));
    last = p;
  }
  return spans;
}

function parameterAt(spans, fraction) {
  const mark = fraction * spans.at(-1);
  for (let i = 1; i < spans.length; i++) {
    if (mark <= spans[i]) return (i - 1 + (mark - spans[i - 1]) / Math.max(.00001, spans[i] - spans[i - 1])) / 12;
  }
  return 1;
}

export function glyphSurface(surface, atlas, gap, random, { rose = false, climb = false, mask = true } = {}) {
  const position = [], across = [], along = [], color = [], glyph = [];
  const base = new T.Vector3(), east = new T.Vector3(), north = new T.Vector3();

  surface.userData.patches.forEach((patch, patchIndex) => {
    const height = metrics(patch, 0, false);
    const rows = Math.max(1, Math.round(height.at(-1) / (gap * .98)));
    for (let row = 0; row < rows; row++) {
      const u = parameterAt(height, (row + .55) / rows);
      const length = metrics(patch, u, true);
      const columns = Math.max(1, Math.round(length.at(-1) / (gap * .78)));
      for (let col = 0; col < columns; col++) {
        const shift = row % 2 ? .56 : .42;
        const s = 2 * parameterAt(length, (col + shift) / columns) - 1;
        const p = patch(u, s);
        const rgb = [p[3].r, p[3].g, p[3].b];
        const a = patch(u, Math.max(-1, s - .01)), b = patch(u, Math.min(1, s + .01));
        const c = patch(Math.max(0, u - .01), s), d = patch(Math.min(1, u + .01), s);
        base.set(p[0], p[1], p[2]);
        const size = gap * (1.19 + random() * .10);
        east.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize().multiplyScalar(size);
        north.set(d[0] - c[0], d[1] - c[1], d[2] - c[2]).normalize();
        north.addScaledVector(east, -north.dot(east) / (size * size)).normalize().multiplyScalar(size);
        position.push(base.x, base.y, base.z);
        across.push(east.x, east.y, east.z);
        along.push(north.x, north.y, north.z);
        color.push(...rgb);
        glyph.push((col + patchIndex) % phrase.length, random(), u);
      }
    }
  });

  const plane = new T.PlaneGeometry(1, 1);
  const geometry = new T.InstancedBufferGeometry().copy(plane);
  plane.dispose();
  geometry.setAttribute('anchor', new T.InstancedBufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('across', new T.InstancedBufferAttribute(new Float32Array(across), 3));
  geometry.setAttribute('along', new T.InstancedBufferAttribute(new Float32Array(along), 3));
  geometry.setAttribute('ink', new T.InstancedBufferAttribute(new Float32Array(color), 3));
  geometry.setAttribute('letter', new T.InstancedBufferAttribute(new Float32Array(glyph), 3));
  geometry.instanceCount = glyph.length / 3;

  const material = new T.ShaderMaterial({
    uniforms: {
      atlas: { value: atlas }, progress: { value: 0 }, clock: { value: 0 },
      rose: { value: rose ? 1 : 0 }, climb: { value: climb ? 1 : 0 },
    },
    vertexShader: `
      attribute vec3 anchor, across, along, ink, letter;
      uniform float progress, clock, rose, climb;
      #ifdef BOUQUET_DEPARTURE
      uniform float departure;
      uniform float scoreEnergy;
      uniform vec2 gateway[7];
      #endif
      varying vec2 glyphUV;
      varying vec3 litInk;
      varying float cell, strength;
      vec3 bud(vec3 p) {
        return vec3(p.x * .25 - p.y * .13, p.y * .25 + p.x * .13, p.z * .65 + length(p.xy) * .5);
      }
      void main() {
        float radial = length(anchor.xy);
        float delay = mix(letter.y * .32, radial * .40 + letter.y * .085, rose);
        float build = smoothstep(delay, min(.99, delay + .50), progress);
        if (climb > .5) build = smoothstep(anchor.y - .95, anchor.y + .20, mix(-3.6, 4.45, progress));
        float spark = 1.0 - build;
        float a = 6.283 * letter.y + spark * 3.7;
        vec3 drift = vec3(cos(a), sin(a), sin(a * 2.0)) * (0.20 + .88 * letter.y) * spark * spark;
        vec3 p = mix(anchor, bud(anchor), rose * spark) + drift;
        vec3 vx = mix(across, bud(anchor + across) - bud(anchor), rose * spark);
        vec3 vy = mix(along, bud(anchor + along) - bud(anchor), rose * spark);
        p += (vx * position.x + vy * position.y) * mix(.64, 1.0, build);
        vec3 normal = normalize(normalMatrix * normalize(cross(vx, vy)));
        float soft = abs(dot(normal, normalize(vec3(-.32, .57, .75))));
        float grazing = pow(1.0 - abs(normal.z), 2.1);
        float shimmer = pow(max(0.0, sin(clock * 1.35 + letter.y * 31.0)), 9.0);
        litInk = ink * (.65 + .74 * soft + grazing * .27 + shimmer * .17);
        litInk += vec3(.35, .10, .17) * (.10 * spark + .12 * shimmer);
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        view.z += .011;
        #ifdef BOUQUET_DEPARTURE
        float leave = 0.;
        if (departure > 0.) {
          vec3 center = (modelViewMatrix * vec4(anchor, 1.)).xyz;
          float order = .11 * clamp(2.6-center.y,0.,6.) + letter.y*1.5;
          leave = smoothstep(order,order+2.75,departure);
          float pull=smoothstep(.19,1.,leave);
          float rotation=leave*(5.0+letter.y*5.2);
          float sn=sin(rotation),cs=cos(rotation);
          vec2 orbital=mat2(cs,-sn,sn,cs)*vec2(center.x,center.y+.23);
          vec2 eddy=vec2(cos(a+rotation),sin(a+rotation));
          vec2 screenCenter=vec2(projectionMatrix[2][0]/projectionMatrix[0][0],
            projectionMatrix[2][1]/projectionMatrix[1][1])*(-center.z);
          float plume=sin(leave*3.14159);
          view.xy=mix(view.xy,screenCenter*pull+orbital*(1.-pull*.91)+eddy*plume*(5.4+letter.y*9.0),leave);
          view.z=min(-1.8,view.z+plume*pow(letter.y,3.)*12.-leave*leave*(4.0+letter.y*11.));
          litInk=mix(litInk*(1.+leave*.65),vec3(.09,.94,.52)*(1.+letter.y*1.2),smoothstep(.18,.74,leave));
        }
        gl_Position = projectionMatrix * view;
        float assemble=smoothstep(2.42+letter.y*.72,3.78+letter.y*.63,departure);
        int edge=int(mod(letter.x+floor(letter.y*41.),6.));
        vec2 rail=mix(gateway[edge],gateway[edge+1],fract(letter.y*73.1+letter.z*.36));
        rail+=vec2(letter.y-.5,letter.z-.5)*.022+position.xy*.004;
        gl_Position.xy=mix(gl_Position.xy,rail*gl_Position.w,assemble);
        #else
        gl_Position = projectionMatrix * view;
        #endif
        glyphUV = uv;
        cell = letter.x;
        strength = smoothstep(delay * .53, delay * .53 + .20, progress) * (.44 + .56 * build);
        if (climb > .5) strength = smoothstep(.01, .56, build);
        #ifdef BOUQUET_DEPARTURE
        strength *= mix(1.,.58,smoothstep(.65,1.,leave))*(1.-smoothstep(4.25,5.31,departure));
        strength *= 1.+.12*scoreEnergy*leave;
        #endif
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      varying vec2 glyphUV;
      varying vec3 litInk;
      varying float cell, strength;
      void main() {
        float x = gl_FrontFacing ? glyphUV.x : 1.0 - glyphUV.x;
        float text = texture2D(atlas, vec2((cell + clamp(x, .025, .975)) * .125, glyphUV.y)).a;
        float a = pow(text, .61) * strength;
        if (a < .075) discard;
        gl_FragColor = vec4(litInk, a);
        #include <colorspace_fragment>
      }`,
    side: T.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false,
  });
  const letters = new T.Mesh(geometry, material);
  letters.frustumCulled = false;
  letters.renderOrder = 2;
  const group = new T.Group();
  group.add(letters);

  let shell = null;
  if (mask) {
    // The petal mesh writes depth only, so overlapping flowers hide the lettering behind them.
    shell = new T.Mesh(surface, new T.MeshBasicMaterial({
      colorWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2,
    }));
    group.add(shell);
  } else {
    surface.dispose();
  }

  return {
    group,
    update(progress, time) {
      group.visible = progress > .001;
      material.uniforms.progress.value = progress;
      material.uniforms.clock.value = time;
      if (shell) shell.visible = progress >= .995;
    },
  };
}
