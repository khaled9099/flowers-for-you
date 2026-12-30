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
  const stems = flowers.map(([x, y, z], i) => {
    const angle = i * tau / flowers.length;
    return new T.CubicBezierCurve3(
      v(.23 * Math.sin(angle), -2.91 + .09 * Math.cos(angle * 3), .23 * Math.cos(angle)),
      v(.08 * Math.sin(angle), -1.25, .08 * Math.cos(angle)),
      v(x * .53, .28, z * .53), v(x * .97, y, z * .97),
    );
  });
  stems.forEach((curve, i) => {
    green.patch(32, 12, (u, s) => {
      const p = curve.getPoint(u);
      const tangent = curve.getTangent(u);
      const east = v(0, 0, 1).cross(tangent).normalize();
      const north = tangent.clone().cross(east);
      const radius = .041 - u * .016;
      p.addScaledVector(east, Math.cos(s * Math.PI) * radius);
      p.addScaledVector(north, Math.sin(s * Math.PI) * radius);
      color.setHSL(.426, .60, .33 + .10 * Math.cos(s * Math.PI + i), T.SRGBColorSpace);
      return [p.x, p.y, p.z, color];
    });

    if (i < 3 || i >= 8) return;
    const tip = curve.getPoint(1);
    const radial = v(tip.x, 0, tip.z).normalize();
    for (const side of [-1, 1]) {
      const anchor = curve.getPoint(side > 0 ? .72 : .80);
      const bearing = radial.clone().applyAxisAngle(v(0, 1, 0), side * (.49 + random() * .27));
      const across = v(bearing.z, 0, -bearing.x);
      const length = .83 + random() * .35;
      const width = .18 + random() * .07;
      const droop = .52 + random() * .28;
      green.patch(19, 14, (u, s) => {
        const taper = Math.sin(Math.PI * u) ** .82;
        const tooth = 1 - .07 * (1 + Math.cos(u * tau * 9)) * Math.abs(s) ** 4;
        const lateral = s * width * taper * tooth;
        const p = anchor.clone().addScaledVector(bearing, length * u).addScaledVector(across, lateral);
        p.y += .34 * Math.sin(u * 2.4) - droop * u ** 2 - .17 * taper * Math.abs(s) ** 1.5;
        const vein = .09 * Math.exp(-s * s * 180) + .03 * Math.max(0, Math.cos(u * 61 - Math.abs(s) * 8)) ** 8;
        color.setHSL(.43 + .025 * s, .60, .27 + .19 * taper + vein + .07 * s, T.SRGBColorSpace);
        return [p.x, p.y, p.z, color];
      });
    }
  });

  return green.geometry();
}

export function whiteSprays(angles, random) {
  const spray = surfaces();
  const color = new T.Color();
  const up = v(0, 1, 0);
  function twig(from, to, width) {
    const tangent = to.clone().sub(from).normalize();
    const right = up.clone().cross(tangent).normalize();
    const side = tangent.clone().cross(right);
    spray.patch(5, 6, (u, s) => {
      const a = s * Math.PI;
      const p = from.clone().lerp(to, u);
      p.addScaledVector(right, width * Math.cos(a)).addScaledVector(side, width * Math.sin(a));
      color.setHSL(.38, .46, .40 + .18 * Math.cos(a), T.SRGBColorSpace);
      return [p.x, p.y, p.z, color];
    });
  }

  angles.forEach((angle, group) => {
    const outward = v(Math.sin(angle), 0, Math.cos(angle));
    const tangent = up.clone().cross(outward);
    const high = group % 2 === 0 ? 1.73 : 1.11;
    const spread = group % 2 === 0 ? 1.83 : 1.99;
    const root = outward.clone().multiplyScalar(spread - .38);
    root.y = high - .43;
    const fork = root.clone().addScaledVector(outward, .23).addScaledVector(up, .25);
    twig(root.clone().multiply(v(.64, 1, .64)).addScaledVector(up, -.34), fork, .013);

    for (let i = 0; i < 4; i++) {
      const center = fork.clone().addScaledVector(tangent, (i - 1.5) * (.145 + random() * .018))
        .addScaledVector(up, .12 + random() * .25).addScaledVector(outward, random() * .27);
      twig(fork, center, .009);
      const face = outward.clone().addScaledVector(tangent, (random() - .5) * 2.05)
        .addScaledVector(up, .08 + random() * .70).normalize();
      const right = up.clone().cross(face).normalize();
      const rise = face.clone().cross(right);
      const size = .107 + random() * .048;
      const offset = random() * tau;
      for (let j = 0; j < 5; j++) {
        spray.patch(5, 7, (u, s) => {
          const a = j * tau / 5 + offset + s * .56;
          const r = size * (.13 + .88 * u) * (1 - .29 * s * s);
          const p = center.clone().addScaledVector(right, r * Math.cos(a))
            .addScaledVector(rise, r * Math.sin(a)).addScaledVector(face, size * (.49 * u * u + .14 * s * s));
          color.setHSL(.115, .15, .75 + .18 * u, T.SRGBColorSpace);
          return [p.x, p.y, p.z, color];
        });
      }
      spray.patch(4, 12, (u, s) => {
        const a = s * Math.PI;
        const r = size * .28 * u;
        const p = center.clone().addScaledVector(right, r * Math.cos(a))
          .addScaledVector(rise, r * Math.sin(a)).addScaledVector(face, size * (.30 - .11 * u));
        color.setHSL(.113, .49, .71 + .15 * (1 - u), T.SRGBColorSpace);
        return [p.x, p.y, p.z, color];
      });
    }
  });
  return spray.geometry();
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
        .29 + .22 * Math.sin(a) + s * width * Math.sin(a * .48) + .055 * (1 - s * s), white];
    });

    cloth.patch(31, 10, (u, s) => {
      const offset = u - Math.abs(1 - Math.abs(s)) * .13 * u ** 10;
      const width = .15 + .04 * u;
      white.setHSL(.81, .09, .65 + .19 * Math.sin(u * 10 + s * .65), T.SRGBColorSpace);
      return [side * (.025 + .81 * offset + .045 * Math.sin(u * 3.8) + s * width * Math.cos(u * 3.1)),
        -.015 - (1.56 + .08 * side) * offset + s * width * .26,
        .37 + .16 * Math.sin(u * 4.7) + s * width * Math.sin(u * 1.5), white];
    });
  }

  cloth.patch(16, 28, (u, s) => {
    const latitude = (u - .5) * Math.PI;
    const longitude = s * Math.PI;
    white.setHSL(.88, .11, .72 + .17 * Math.cos(s * 5), T.SRGBColorSpace);
    return [.19 * Math.cos(latitude) * Math.sin(longitude), .145 * Math.sin(latitude),
      .42 + .14 * Math.cos(latitude) * Math.cos(longitude), white];
  });
  cloth.patch(8, 50, (u, s) => {
    const a = s * Math.PI;
    const r = .285 + .018 * Math.cos((u - .5) * Math.PI);
    white.setHSL(.82, .08, .60 + .20 * Math.cos(a - .64), T.SRGBColorSpace);
    return [r * Math.sin(a), (u - .5) * .19 + .031 * Math.cos(a), r * Math.cos(a), white];
  });
  return cloth.geometry();
}

export function paperWrap() {
  const wrap = surfaces();
  const color = new T.Color();
  const panels = 8;
  for (let i = 0; i < panels; i++) {
    const section = i * tau / panels;
    wrap.patch(29, 15, (u, s) => {
      const angle = section + s * Math.PI / panels;
      const lip = u ** 7;
      const flare = .205 + u ** 1.36 * (1.73 + .13 * Math.cos(section * 3));
      const r = flare + (.038 + .10 * lip) * Math.cos(s * Math.PI);
      const y = -1.39 + u * 1.79 + lip * (.19 + .18 * Math.cos(s * 2.6) + .12 * Math.sin(section * 3));
      const fold = .06 * Math.cos(s * 8) + .115 * Math.abs(s) ** 7;
      color.setHSL(.84, .10, .29 + fold + .11 * lip, T.SRGBColorSpace);
      return [r * Math.sin(angle), y, r * Math.cos(angle), color];
    });
    wrap.patch(23, 12, (u, s) => {
      const angle = section + s * Math.PI / panels + u * .17;
      const r = .206 + .46 * u ** 1.22 + .055 * u * Math.cos(s * Math.PI);
      color.setHSL(.83, .10, .24 + .15 * Math.abs(s) ** 5 + .08 * Math.cos(s * 8), T.SRGBColorSpace);
      return [r * Math.sin(angle), -1.36 - u * (1.39 + .11 * Math.cos(section * 2)), r * Math.cos(angle), color];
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
