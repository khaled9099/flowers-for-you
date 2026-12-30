import * as T from './vendor/three.module.min.js';

const tau = Math.PI * 2;
const v = (x, y, z) => new T.Vector3(x, y, z);

export function randomGenerator(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function surfaces() {
  const positions = [], indices = [];
  const patches = [];
  return {
    patch(rows, columns, point) {
      patches.push(point);
      const offset = positions.length / 3;
      for (let i = 0; i <= rows; i++) {
        for (let j = 0; j <= columns; j++) {
          const [x, y, z] = point(i / rows, j / columns * 2 - 1);
          positions.push(x, y, z);
          if (i < rows && j < columns) {
            const a = offset + i * (columns + 1) + j;
            const b = a + columns + 1;
            indices.push(a, b, a + 1, b, b + 1, a + 1);
          }
        }
      }
    },
    geometry() {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geometry.setIndex(indices);
      geometry.userData.patches = patches;
      return geometry;
    },
  };
}

export function roseGeometry(hue, random, detail) {
  const petals = surfaces();
  const rings = [
    [7, 1, .05, .43], [7, .83, .13, .42], [6, .68, .21, .36],
    [5, .51, .29, .30], [5, .37, .37, .24], [4, .245, .43, .20],
  ];
  const color = new T.Color();
  rings.forEach(([count, radius, base, height], ring) => {
    for (let i = 0; i < count; i++) {
      const turn = i * tau / count + ring * 1.16 + (random() - .5) * .16;
      const reach = radius * (.94 + random() * .12);
      const phase = random() * tau;
      const tone = (random() - .5) * .13;
      petals.patch(detail, detail, (u, s) => {
        const side = s * s;
        const lobe = Math.cos(s * 3.6 + phase) * .027 + Math.cos(s * 5.3 - phase) * .011;
        const arc = turn + s * (.38 + .32 * Math.sin(u * 1.95)) + .28 * u;
        const roll = u ** 7;
        const r = reach * (.135 + .88 * u ** 1.15 - .14 * side * u ** 3 + lobe * roll);
        const z = base + height * (Math.sin(u * 1.78) * .98 - roll * (.35 - ring * .043))
          + reach * (.18 * side * u ** .75 + lobe * roll + .038 * s * u);
        const lip = u ** 7 * (.52 - .034 * ring);
        const light = .25 + .23 * u + lip + tone - .085 * side;
        color.setHSL(hue - .014 * lip + .009 * s, .82 - lip * 1.13, Math.min(light, .91), T.SRGBColorSpace);
        return [r * Math.cos(arc), r * Math.sin(arc) * .97, z, color];
      });
    }
  });
  const turn = random() * tau;
  petals.patch(detail, detail * 3, (u, s) => {
    const t = (s + 1) / 2;
    const angle = turn + t * tau * 1.6 + u * .23;
    const r = .009 + .178 * t + .033 * u;
    const z = .40 + u * (.188 + .07 * t) + .022 * Math.sin(t * tau * 2);
    color.setHSL(hue + .009, .76 - .36 * u ** 4, .32 + .50 * u ** 2, T.SRGBColorSpace);
    return [r * Math.cos(angle), r * Math.sin(angle), z, color];
  });
  petals.patch(9, 24, (u, s) => {
    color.setHSL(hue + .009, .74, .54 - .11 * u, T.SRGBColorSpace);
    return [.08 * u * Math.cos(s * Math.PI), .08 * u * Math.sin(s * Math.PI), .55 - .078 * u ** 2, color];
  });
  return petals.geometry();
}

export function foliageGeometry(flowers, random) {
  const green = surfaces();
  const color = new T.Color();
  const stem = (i, x, y, z) => new T.CubicBezierCurve3(
    v((i - 3.5) * .089, -2.95 + (i % 3) * .075, (i % 3 - 1) * .13),
    v(-.13, -1.25, -.13), v(x * .47, .31, z * .38), v(x, y, z - .22),
  );
  const stems = flowers.map(([x, y, z], i) => stem(i, x, y, z));
  stems.forEach(curve => {
    green.patch(32, 9, (u, s) => {
      const p = curve.getPoint(u);
      const tangent = curve.getTangent(u);
      const perpendicular = v(0, 0, 1).cross(tangent).normalize();
      const radius = (.049 - u * .021) * (1 + .12 * Math.cos(s * Math.PI * 5));
      p.addScaledVector(perpendicular, Math.cos(s * Math.PI) * radius);
      p.z += Math.sin(s * Math.PI) * radius;
      color.setHSL(.426, .62, .36 + .11 * Math.cos(s * Math.PI), T.SRGBColorSpace);
      return [p.x, p.y, p.z, color];
    });
  });

  // Leaf origins follow the stem fan. Forward-facing blades alternate with deeper leaves.
  const leaves = [
    [-.54,.03,.11,-1.58,.33,.29], [.43,.18,.1,1.5,.42,.25],
    [-.64,.66,.01,-1.65,.38,-.18], [.61,.57,-.05,1.67,.45,-.16],
    [-.92,1.24,-.39,-1.54,.48,-.55], [.92,1.19,-.46,1.47,.53,-.6],
    [-.9,1.82,-.61,-1.04,1,-.29], [.91,1.83,-.69,1.06,.93,-.29],
    [.04,2.15,-.77,.77,1.07,-.16], [-.1,2.12,-.68,-.72,1,-.23],
    [-.31,-.68,.13,-1.18,-.04,.08], [.31,-.59,.19,1.21,.07,.20],
    [-.15,-.22,.28,-.61,.49,.5], [.19,-.16,.34,.71,.48,.38],
    [-.88,.28,-.37,-.8,.77,-.23], [.81,.35,-.43,.86,.65,-.34],
  ];
  leaves.forEach(([x, y, z, dx, dy, dz], i) => {
    const length = Math.hypot(dx, dy);
    const width = length * (.17 + random() * .065);
    const tip = v(x, y, z);
    let anchor = null;
    let nearest = Infinity;
    for (const curve of stems) {
      for (let step = 0; step <= 36; step++) {
        const candidate = curve.getPoint(step / 36);
        const separation = candidate.distanceToSquared(tip);
        if (separation < nearest) {
          anchor = candidate;
          nearest = separation;
        }
      }
    }
    green.patch(4, 7, (u, s) => {
      const p = anchor.clone().lerp(tip, u);
      color.setHSL(.42, .58, .39, T.SRGBColorSpace);
      return [p.x + .022 * Math.cos(s * Math.PI), p.y, p.z + .022 * Math.sin(s * Math.PI), color];
    });
    green.patch(20, 12, (u, s) => {
      const taper = Math.sin(Math.PI * u) ** .86;
      const tooth = 1 - .08 * (1 + Math.cos(u * tau * 9)) * Math.abs(s) ** 4;
      const lateral = s * width * taper * tooth;
      const vein = Math.exp(-s * s * 180) * .083 + Math.max(0, Math.cos(u * 55 - Math.abs(s) * 6)) ** 9 * .033;
      const light = .27 + .18 * taper + vein + .06 * s + .03 * (i % 3);
      color.setHSL(.435 + .021 * s, .65, light, T.SRGBColorSpace);
      return [x + dx * u - dy / length * lateral, y + dy * u + dx / length * lateral,
        z + dz * u + taper * (.16 - .21 * Math.abs(s) ** 1.4), color];
    });
  });

  return green.geometry();
}

export function silverBow() {
  const cloth = surfaces();
  const white = new T.Color();
  for (const side of [-1, 1]) {
    cloth.patch(32, 9, (u, s) => {
      const a = u * tau;
      const width = (.12 + .115 * Math.sin(Math.PI * u));
      white.setHSL(.82, .09, .60 + .17 * Math.cos(a * 1.5 + s) + .16 * s ** 6, T.SRGBColorSpace);
      return [side * (1.05 * Math.sin(a / 2) + s * width * .32 * Math.sin(a)),
        .36 * Math.sin(a / 2) + .19 * Math.sin(a) + s * width * Math.cos(a * .48),
        -.022 + .22 * Math.sin(a) + s * width * Math.sin(a * .48) + .055 * (1 - s * s), white];
    });

    cloth.patch(31, 10, (u, s) => {
      const offset = u - Math.abs(1 - Math.abs(s)) * .13 * u ** 10;
      const width = .15 + .04 * u;
      white.setHSL(.81, .09, .65 + .19 * Math.sin(u * 10 + s * .65), T.SRGBColorSpace);
      return [side * (.025 + .59 * offset + .115 * Math.sin(u * 4.1) + s * width * Math.cos(u * 3.1)),
        -.015 - (1.05 + .13 * side) * offset + s * width * .36,
        .08 + .22 * Math.sin(u * 5.1) + s * width * Math.sin(u * 3.1), white];
    });
  }

  cloth.patch(16, 28, (u, s) => {
    const latitude = (u - .5) * Math.PI;
    const longitude = s * Math.PI;
    white.setHSL(.88, .11, .72 + .17 * Math.cos(s * 5), T.SRGBColorSpace);
    return [.19 * Math.cos(latitude) * Math.sin(longitude), .145 * Math.sin(latitude),
      .1 + .14 * Math.cos(latitude) * Math.cos(longitude), white];
  });
  return cloth.geometry();
}

export function paperWrap() {
  const wrap = surfaces();
  const color = new T.Color();
  for (const side of [-1, 1]) {
    wrap.patch(35, 20, (u, s) => {
      const flare = .20 + 1.58 * u ** 1.45;
      const bend = Math.cos(s * 2.8) * u * .46;
      color.setHSL(.88, .1, .39 + .24 * Math.abs(s) ** 3 + .09 * Math.sin(s * 13), T.SRGBColorSpace);
      return [side * flare * (.6 + s * .39), -1.36 + u * (1.96 + .28 * s),
        -.22 - bend + .12 * s, color];
    });
    wrap.patch(21, 16, (u, s) => {
      const flare = .13 + .49 * u ** 1.26;
      color.setHSL(.85, .10, .28 + .15 * Math.abs(s) ** 3 + .05 * Math.cos(s * 11), T.SRGBColorSpace);
      return [side * flare * (.64 + .43 * s), -1.36 - (1.47 + s * .12) * u,
        -.18 - u * .13 + .085 * Math.cos(s * 3), color];
    });
  }
  return wrap.geometry();
}

export function loosePetal() {
  const petal = surfaces();
  const color = new T.Color();
  petal.patch(14, 12, (u, s) => {
    color.setHSL(.954, .66, .38 + .27 * u, T.SRGBColorSpace);
    return [s * Math.sin(u * 2.7) * .18 + .055 * u * u, (u - .5) * .41,
      .055 * s * s + .13 * u * u, color];
  });
  return petal.geometry();
}
