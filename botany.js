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
    [5, 1.00, .02, .32, .22],
    [5, .76, .17, .34, .14],
    [4, .54, .31, .34, .10],
  ];
  const color = new T.Color();
  const twist = random() * tau;
  rings.forEach(([count, radius, base, height, root], ring) => {
    for (let i = 0; i < count; i++) {
      const turn = twist + i * tau / count + ring * .58;
      const reach = radius * (.94 + random() * .10);
      const phase = random() * tau;
      petals.patch(detail, detail + 5, (u, s) => {
        const shoulder = s * s;
        const curl = u ** 5;
        const scallop = .045 * Math.cos(s * 3.7) + .023 * Math.cos(s * 6 + phase);
        const arc = turn + s * (.26 + .62 * Math.sin(u * 1.75) ** .88) + .13 * u;
        const r = root + (reach - root) * u * (1 - .20 * shoulder) + scallop * curl;
        const z = base + height * (u ** .78 + .21 * Math.sin(u * Math.PI) - .26 * curl)
          + radius * (.19 * shoulder * (u * .85 + .15) + curl * (scallop + .046 * s));
        const lip = u ** 8;
        const light = Math.min(.91, .21 + .29 * u + .39 * lip - .065 * shoulder);
        color.setHSL(hue - .015 * lip, .62 - .32 * lip, light, T.SRGBColorSpace);
        return [r * Math.cos(arc), r * Math.sin(arc) * .98, z, color];
      });
    }
  });

  // A continuous coil fills the heart of the cup and hides the base of the inner tiers.
  petals.patch(detail, detail * 4, (u, s) => {
    const spiral = (s + 1) / 2;
    const angle = twist + spiral * tau * 2.4 + .22 * u;
    const r = .008 + .32 * spiral ** 1.32 + .074 * u ** 1.6;
    const z = .47 + .06 * spiral + (.081 + .17 * spiral) * Math.sin(u * 1.39)
      + .022 * Math.sin(angle * 3) * spiral * u ** 4;
    color.setHSL(hue, .77 - .41 * u ** 8, .34 + .18 * u + .28 * u ** 7, T.SRGBColorSpace);
    return [r * Math.cos(angle), r * Math.sin(angle), z, color];
  });
  petals.patch(12, 38, (u, s) => {
    const r = .27 * u;
    color.setHSL(hue, .69, .48 - .10 * u + .028 * Math.cos(s * 9), T.SRGBColorSpace);
    return [r * Math.cos(s * Math.PI), r * Math.sin(s * Math.PI), .568 - .027 * u + .041 * u ** 2, color];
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
    [-.79,.54,.24,-1.21,-.47,.30], [.81,.61,.28,1.18,-.51,.29],
    [-1.08,.87,.21,-1.18,.08,-.08], [1.01,.89,.18,1.17,.13,-.12],
    [-.73,.49,.47,-.66,-.86,.31], [.72,.49,.43,.67,-.8,.30],
    [-.22,.44,.62,-.29,-.97,.30], [.22,.44,.62,.34,-.86,.30],
    [-1.29,1.23,-.23,-1.09,.19,-.13], [1.29,1.29,-.23,1.04,.27,-.13],
    [-.93,1.45,-.65,-.99,.68,-.17], [.92,1.49,-.72,1.05,.63,-.17],
    [-.57,.53,-.4,-1.03,-.22,-.21], [.55,.61,-.43,1.07,-.29,-.19],
  ];
  leaves.forEach(([x, y, z, dx, dy, dz], i) => {
    const length = Math.hypot(dx, dy);
    const width = length * (.15 + random() * .04);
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
        z + dz * u + taper * (.19 - .24 * Math.abs(s) ** 1.4) - .15 * u ** 3, color];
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
      return [side * (1.16 * Math.sin(a / 2) + s * width * .32 * Math.sin(a)),
        .47 * Math.sin(a / 2) + .20 * Math.sin(a) + s * width * Math.cos(a * .48),
        -.022 + .22 * Math.sin(a) + s * width * Math.sin(a * .48) + .055 * (1 - s * s), white];
    });

    cloth.patch(31, 10, (u, s) => {
      const offset = u - Math.abs(1 - Math.abs(s)) * .13 * u ** 10;
      const width = .15 + .04 * u;
      white.setHSL(.81, .09, .65 + .19 * Math.sin(u * 10 + s * .65), T.SRGBColorSpace);
      return [side * (.025 + .81 * offset + .045 * Math.sin(u * 3.8) + s * width * Math.cos(u * 3.1)),
        -.015 - (1.56 + .08 * side) * offset + s * width * .26,
        .08 + .16 * Math.sin(u * 4.7) + s * width * Math.sin(u * 1.5), white];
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
      const flare = .18 + 2.03 * u ** 1.15;
      const bend = Math.cos(s * 2.8) * u * .46;
      color.setHSL(.88, .1, .39 + .24 * Math.abs(s) ** 3 + .09 * Math.sin(s * 13), T.SRGBColorSpace);
      return [side * flare * (.6 + s * .39), -1.36 + u * (1.96 + .28 * s),
        -.03 - bend + .36 * s, color];
    });
    wrap.patch(21, 16, (u, s) => {
      const flare = .15 + .67 * u ** 1.18;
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
