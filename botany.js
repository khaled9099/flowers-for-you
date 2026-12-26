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
  const positions = [], colors = [], indices = [];
  return {
    patch(rows, columns, point) {
      const offset = positions.length / 3;
      for (let i = 0; i <= rows; i++) {
        for (let j = 0; j <= columns; j++) {
          const [x, y, z, color] = point(i / rows, j / columns * 2 - 1);
          positions.push(x, y, z);
          colors.push(color.r, color.g, color.b);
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
      geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      return geometry;
    },
  };
}

export function roseGeometry(hue, random, detail) {
  const petals = surfaces();
  const rings = [
    [9, 1, .10], [8, .83, .15], [7, .68, .21],
    [6, .51, .29], [5, .36, .38], [4, .23, .43], [3, .13, .48],
  ];
  const color = new T.Color();
  rings.forEach(([count, radius, lift], ring) => {
    for (let i = 0; i < count; i++) {
      const turn = i * tau / count + ring * .62 + (random() - .5) * .25;
      const reach = radius * (.91 + random() * .16);
      const breadth = reach * (.43 + random() * .12 + ring * .018);
      const phase = random() * tau;
      const tint = (random() - .5) * .025;
      petals.patch(detail, detail, (u, s) => {
        const edge = Math.abs(s);
        const ripple = (Math.sin(s * 6 + phase) + .5 * Math.cos(s * 9 - phase)) * .018;
        const distance = .065 + reach * u * (.95 - .14 * edge ** 2 + ripple * u ** 3);
        const side = s * breadth * Math.sin(u * 2.1) ** .78 + reach * .085 * u ** 2;
        const z = lift * (.26 + u * .94) + reach * (.28 * Math.sin(u * 2.37)
          + .25 * u ** 4 * edge ** 2 - (.16 - ring * .016) * u ** 8 + (ripple + .035 * s) * u ** 3);
        const x = Math.cos(turn) * distance - Math.sin(turn) * side;
        const y = (Math.sin(turn) * distance + Math.cos(turn) * side) * .96;
        const lip = Math.pow(u, 10) * (.09 + ripple);
        const light = .23 + .31 * Math.sin(u * 1.49) + lip + tint - ring * .015
          + Math.sin(s * 28 + phase * 2 + u * 6) * .007;
        color.setHSL(hue + tint * .38 + .015 * u, .67 - .12 * u, light, T.SRGBColorSpace);
        return [x, y, z, color];
      });
    }
  });
  const geometry = petals.geometry();
  const position = geometry.getAttribute('position');
  const closed = new Float32Array(position.array.length);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i);
    const z = position.getZ(i);
    closed.set([x * .32 - y * .13, y * .32 + x * .13, z + Math.hypot(x, y) * .55], i * 3);
  }
  geometry.morphAttributes.position = [new T.BufferAttribute(closed, 3)];
  return geometry;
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
      color.setHSL(.286, .32, .22 + .063 * Math.cos(s * Math.PI), T.SRGBColorSpace);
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
      color.setHSL(.31, .29, .23, T.SRGBColorSpace);
      return [p.x + .022 * Math.cos(s * Math.PI), p.y, p.z + .022 * Math.sin(s * Math.PI), color];
    });
    green.patch(20, 12, (u, s) => {
      const taper = Math.sin(Math.PI * u) ** .86;
      const tooth = 1 - .08 * (1 + Math.cos(u * tau * 9)) * Math.abs(s) ** 4;
      const lateral = s * width * taper * tooth;
      const vein = Math.exp(-s * s * 180) * .083 + Math.max(0, Math.cos(u * 55 - Math.abs(s) * 6)) ** 9 * .033;
      const light = .14 + .14 * taper + vein + .066 * s + .035 * (i % 3);
      color.setHSL(.33 + .021 * s, .30 + .09 * taper, light, T.SRGBColorSpace);
      return [x + dx * u - dy / length * lateral, y + dy * u + dx / length * lateral,
        z + dz * u + taper * (.16 - .21 * Math.abs(s) ** 1.4), color];
    });
  });

  return green.geometry();
}

export function silverBow(material) {
  const group = new T.Group();
  group.position.set(0, -1.36, .30);
  const cloth = surfaces();
  const white = new T.Color(0xffffff);
  for (const side of [-1, 1]) {
    cloth.patch(32, 9, (u, s) => {
      const a = u * tau;
      const width = (.09 + .088 * Math.sin(Math.PI * u));
      return [side * (1.05 * Math.sin(a / 2) + s * width * .32 * Math.sin(a)),
        .36 * Math.sin(a / 2) + .19 * Math.sin(a) + s * width * Math.cos(a * .48),
        -.022 + .22 * Math.sin(a) + s * width * Math.sin(a * .48) + .055 * (1 - s * s), white];
    });

    cloth.patch(31, 10, (u, s) => {
      const offset = u - Math.abs(1 - Math.abs(s)) * .13 * u ** 10;
      const width = .12 + .036 * u;
      return [side * (.025 + .59 * offset + .115 * Math.sin(u * 4.1) + s * width * Math.cos(u * 3.1)),
        -.015 - (1.05 + .13 * side) * offset + s * width * .36,
        .08 + .22 * Math.sin(u * 5.1) + s * width * Math.sin(u * 3.1), white];
    });
  }

  const loops = new T.Mesh(cloth.geometry(), material);
  loops.castShadow = true;
  loops.receiveShadow = true;
  group.add(loops);
  const knot = new T.Mesh(new T.SphereGeometry(.17, 18, 12), material);
  knot.scale.set(.81, .72, .63);
  knot.rotation.z = -.33;
  knot.position.z = .11;
  group.add(knot);
  return group;
}
