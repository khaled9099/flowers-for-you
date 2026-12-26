const canvas = document.querySelector('#bouquet');
const ctx = canvas.getContext('2d');
const message = document.querySelector('#message');
const replay = document.querySelector('#replay');
const motion = matchMedia('(prefers-reduced-motion: reduce)');

if (ctx) {
  mountBouquet();
}

function mountBouquet() {
  const scene = { width: 480, height: 510, duration: 4.5 };
  const roses = [
    [235, 105, 61, 348, .10, .36],
    [147, 143, 57, 335, -.12, .59],
    [326, 141, 59, 351, .25, .82],
    [106, 213, 54, 348, .48, 1.00],
    [373, 211, 55, 336, -.41, 1.19],
    [177, 227, 66, 340, .43, 1.45],
    [310, 228, 67, 347, -.23, 1.68],
    [237, 171, 66, 338, .08, 1.89],
  ];
  let seed = 72;
  let frame = 0;
  let started = 0;
  let elapsed = scene.duration;
  let size;

  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function path(painter, build, fill, stroke, width = 1) {
    painter.beginPath();
    build(painter);
    if (fill) {
      painter.fillStyle = fill;
      painter.fill();
    }
    if (stroke) {
      painter.strokeStyle = stroke;
      painter.lineWidth = width;
      painter.stroke();
    }
  }

  function gradient(painter, x1, y1, x2, y2, ...colors) {
    const result = painter.createLinearGradient(x1, y1, x2, y2);
    colors.forEach((color, i) => result.addColorStop(i / (colors.length - 1), color));
    return result;
  }

  function roseSprite(hue, tilt) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 240;
    const brush = tile.getContext('2d');
    const petals = [9, 8, 7, 6, 5, 3];
    const radii = [94, 76, 59, 43, 29, 15];
    brush.translate(120, 120);
    brush.rotate(tilt);
    brush.scale(1, .94);

    const shadow = brush.createRadialGradient(2, 8, 47, 2, 8, 104);
    shadow.addColorStop(0, '#160710ca');
    shadow.addColorStop(1, '#16071000');
    path(brush, p => p.arc(2, 8, 104, 0, Math.PI * 2), shadow);

    for (let ring = 0; ring < petals.length; ring++) {
      const count = petals[ring];
      const radius = radii[ring];
      const base = radius * .24;

      for (let i = 0; i < count; i++) {
        const angle = i * Math.PI * 2 / count + ring * .54;
        const reach = radius * (.9 + random() * .19);
        const width = radius * (ring < 3 ? .61 : .67);
        const light = 55 + 10 * Math.cos(angle - .58) + ring * 1.7 + random() * 7;
        const color = (value, alpha = 1) => `hsl(${hue} 72% ${value}% / ${alpha})`;
        brush.save();
        brush.rotate(angle);

        const fill = gradient(brush, 0, -reach, 0, -base,
          color(light + 11), color(light - 3), color(light - 20), color(light - 37));
        path(brush, p => {
          p.moveTo(-width * .26, -base);
          p.bezierCurveTo(-width * .68, -reach * .48, -width, -reach * .88, -width * .61, -reach * .94);
          p.bezierCurveTo(-width * .30, -reach * 1.03, width * .22, -reach * 1.06, width * .48, -reach * .94);
          p.bezierCurveTo(width * .88, -reach * .82, width * .74, -reach * .55, width * .16, -base);
          p.closePath();
        }, fill);

        path(brush, p => {
          p.moveTo(-width * .63, -reach * .93);
          p.bezierCurveTo(-width * .38, -reach, width * .18, -reach * 1.045, width * .45, -reach * .94);
        }, null, gradient(brush, -width, 0, width, 0, color(86, 0), color(92, .72), color(86, 0)),
        ring < 3 ? 1.25 : .8);
        brush.restore();
      }
    }

    // A fine layer of stippling makes the roses sparkle while keeping the petals legible.
    brush.setTransform(1, 0, 0, 1, 0, 0);
    brush.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 460; i++) {
      brush.fillStyle = i % 3 ? '#ffdfda75' : '#4505227a';
      const size = .45 + random() * 1.1;
      brush.fillRect(24 + random() * 192, 24 + random() * 192, size, size);
    }

    return tile;
  }

  function leaf(p, x, y, angle, length, width, tone) {
    p.save();
    p.translate(x, y);
    p.rotate(angle);

    const fill = gradient(p, -width, -length, width, 0, '#142b25', tone, '#20352d');
    path(p, q => {
      q.moveTo(0, 0);
      q.quadraticCurveTo(-width * .6, -length * .18, -width, -length * .43);
      q.quadraticCurveTo(-width * .72, -length * .78, 0, -length);
      q.quadraticCurveTo(width, -length * .63, width * .73, -length * .38);
      q.quadraticCurveTo(width * .49, -length * .16, 0, 0);
    }, fill, '#a4bd9b6b', .75);
    path(p, q => {
      q.moveTo(0, 0);
      q.quadraticCurveTo(-width * .34, -length * .58, 0, -length);
      for (let i = 1; i <= 4; i++) {
        const y = -length * (.2 + i * .12);
        q.moveTo(-width * .12, y + length * .10);
        q.lineTo(width * (.77 - i * .095), y);
        q.moveTo(-width * .12, y + length * .14);
        q.lineTo(-width * (.83 - i * .12), y);
      }
    }, null, '#c0c8a06b', .7);
    p.restore();
  }

  function paintGreenery(p) {
    const leaves = [
      [149, 204, -1.14, 99, 16], [157, 145, -.82, 85, 16], [172, 125, -.4, 87, 15],
      [201, 123, -.24, 82, 13], [276, 120, .30, 84, 15], [299, 144, .5, 89, 15],
      [338, 174, .92, 91, 16], [352, 209, 1.35, 79, 15], [359, 239, 1.59, 83, 17],
      [330, 260, 1.83, 74, 15], [126, 237, -1.48, 87, 17], [156, 260, -1.80, 91, 15],
      [168, 269, -1.44, 71, 16], [289, 268, 1.27, 74, 12], [188, 290, -1.63, 63, 14],
    ];
    roses.forEach(([x, y], i) => {
      path(p, q => {
        q.moveTo(244 + (i - 3) * 5, 471 - i * 2);
        q.quadraticCurveTo(245 + (x - 240) * .35, 303, x, y);
      }, null, i % 2 ? '#789b74' : '#4c7059', 2 + i % 3);
    });

    leaves.forEach(([x, y, angle, length, width], i) => {
      leaf(p, x, y, angle, length, width, i % 3 ? '#597d60' : '#75956d');
    });

    for (const [x, y, direction] of [[126, 177, -1], [343, 158, 1], [125, 225, -1], [337, 251, 1]]) {
      path(p, q => {
        q.moveTo(x, y);
        q.quadraticCurveTo(x + direction * 37, y - 56, x + direction * 68, y - 58);
      }, null, '#a6a57e93', 1);
      for (let i = 1; i <= 5; i++) {
        const step = i / 5;
        const tipX = x + direction * (74 * step - 6 * step * step);
        const tipY = y - 112 * step + 54 * step * step;
        path(p, q => {
          q.moveTo(tipX, tipY);
          q.lineTo(tipX - direction * 5, tipY - 12);
          q.moveTo(tipX, tipY);
          q.lineTo(tipX + direction * 8, tipY + 5);
        }, null, '#b8b18aa8', .75);
        for (const [dx, dy] of [[-direction * 5, -12], [direction * 8, 5]]) {
          path(p, q => q.ellipse(tipX + dx, tipY + dy, 2.3, 3.1, direction * .54, 0, Math.PI * 2),
            i % 2 ? '#bba994' : '#d8b9a0');
        }
      }
    }
  }

  function paintPaper(p) {
    const left = gradient(p, 90, 255, 253, 421, '#cb9da0b0', '#895363dc', '#381c30f2');
    const right = gradient(p, 352, 263, 218, 447, '#e3bdafc4', '#a76d7dce', '#412238f5');
    const fold = gradient(p, 171, 290, 281, 439, '#971a4265', '#ba788f96', '#34192ce5');

    path(p, q => {
      q.moveTo(79, 252);
      q.quadraticCurveTo(132, 253, 179, 276);
      q.lineTo(239, 314);
      q.lineTo(269, 469);
      q.quadraticCurveTo(228, 488, 191, 467);
      q.quadraticCurveTo(175, 336, 79, 252);
      q.closePath();
    }, left, '#daacaf94');
    path(p, q => {
      q.moveTo(394, 243);
      q.quadraticCurveTo(329, 262, 292, 279);
      q.lineTo(222, 319);
      q.quadraticCurveTo(228, 397, 203, 472);
      q.quadraticCurveTo(232, 482, 266, 471);
      q.quadraticCurveTo(285, 335, 394, 243);
      q.closePath();
    }, right, '#f1c4b984');
    path(p, q => {
      q.moveTo(115, 271);
      q.quadraticCurveTo(181, 276, 258, 321);
      q.quadraticCurveTo(256, 367, 214, 410);
      q.quadraticCurveTo(193, 326, 115, 271);
      q.closePath();
    }, fold, '#eab8b851', .8);

    for (let i = 0; i < 9; i++) {
      path(p, q => {
        q.moveTo(122 + i * 7, 273 + i * 1.7);
        q.quadraticCurveTo(180 + i * 6, 320, 226 + i * 1.5, 429);
        q.moveTo(342 + i * 4.5, 268 - i * 1.8);
        q.quadraticCurveTo(267 + i * 3, 329, 240 + i * 1.8, 457);
      }, null, i % 3 ? '#edc6b41d' : '#f4d0c23d', .65);
    }
  }

  function paintRibbon(p) {
    const satin = gradient(p, 166, 335, 310, 389, '#842646', '#e39aab', '#9d3a5d', '#e9a5b0', '#752842');
    const tails = gradient(p, 201, 359, 282, 458, '#d882a4', '#672641', '#dd8199', '#822a47');
    path(p, q => {
      q.moveTo(236, 364);
      q.bezierCurveTo(185, 375, 215, 415, 180, 440);
      q.lineTo(197, 439);
      q.lineTo(202, 451);
      q.bezierCurveTo(226, 429, 218, 387, 245, 369);
      q.closePath();
      q.moveTo(238, 366);
      q.bezierCurveTo(268, 395, 250, 433, 277, 456);
      q.lineTo(279, 441);
      q.lineTo(294, 440);
      q.bezierCurveTo(265, 418, 289, 393, 245, 360);
      q.closePath();
    }, tails, '#e9a1b179', .8);
    path(p, q => {
      q.moveTo(239, 365);
      q.bezierCurveTo(213, 340, 178, 327, 173, 348);
      q.bezierCurveTo(165, 373, 206, 395, 239, 370);
      q.bezierCurveTo(268, 389, 306, 370, 305, 349);
      q.bezierCurveTo(303, 328, 272, 340, 239, 365);
      q.closePath();
    }, satin, '#f4adba96');
    path(p, q => {
      q.moveTo(234, 366);
      q.bezierCurveTo(213, 362, 194, 350, 180, 354);
      q.moveTo(245, 367);
      q.bezierCurveTo(268, 364, 285, 349, 299, 353);
    }, null, '#6c244ba8', 1.6);
    path(p, q => q.ellipse(240, 367, 10, 8, -.2, 0, Math.PI * 2), '#c3748c', '#ffd1c28c');
  }

  function sceneLayer(paint) {
    const layer = document.createElement('canvas');
    const density = 2;
    layer.width = scene.width * density;
    layer.height = scene.height * density;
    const painter = layer.getContext('2d');
    painter.scale(density, density);
    paint(painter);
    return layer;
  }

  const blooms = roses.map(([x, y, radius, hue, angle, delay]) => ({
    x, y, radius, delay, tile: roseSprite(hue, angle),
    sparks: Array.from({ length: 34 }, () => ({
      angle: random() * Math.PI * 2,
      distance: .55 + random() * .8,
      size: .5 + random() * 1.5,
    })),
  }));
  const greenery = sceneLayer(paintGreenery);
  const paper = sceneLayer(paintPaper);
  const ribbon = sceneLayer(paintRibbon);
  const dust = Array.from({ length: 88 }, () => ({
    x: 18 + random() * 444,
    y: 10 + random() * 462,
    radius: .35 + random() * 1.2,
    phase: random() * Math.PI * 2,
    opacity: .18 + random() * .52,
  }));

  function ease(value) {
    const t = Math.min(1, Math.max(0, value));
    return t * t * (3 - 2 * t);
  }

  function drawLayer(layer, progress, offset) {
    ctx.globalAlpha = progress;
    ctx.drawImage(layer, 0, (1 - progress) * offset, scene.width, scene.height);
  }

  function draw(time) {
    const { width, height, density } = size;
    const scale = Math.min(width / scene.width, height / scene.height);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.translate((width - scene.width * scale) / 2, (height - scene.height * scale) / 2);
    ctx.scale(scale, scale);

    for (const mote of dust) {
      ctx.globalAlpha = mote.opacity * ease(time / 1.6) * (.83 + .17 * Math.cos(time * 2 + mote.phase));
      const y = mote.y - 16 * (1 - ease(time / 4));
      path(ctx, p => p.arc(mote.x, y, mote.radius, 0, Math.PI * 2), '#ffe2ce');
    }

    drawLayer(greenery, ease(time / 1.35), 18);
    drawLayer(paper, ease((time - .07) / 1.28), 15);

    for (const rose of blooms) {
      const unfurl = ease((time - rose.delay) / 1.55);
      if (!unfurl) continue;

      const spread = rose.radius * (.24 + unfurl * .76);
      const halfTile = spread * (120 / 94);
      ctx.globalAlpha = unfurl;
      ctx.drawImage(rose.tile, rose.x - halfTile, rose.y - halfTile, halfTile * 2, halfTile * 2);

      const sparkle = Math.sin(unfurl * Math.PI);
      if (sparkle > .01) {
        for (const spark of rose.sparks) {
          ctx.globalAlpha = sparkle * .7;
          const x = rose.x + Math.cos(spark.angle) * spark.distance * spread;
          const y = rose.y + Math.sin(spark.angle) * spark.distance * spread * .9;
          path(ctx, p => p.arc(x, y, spark.size, 0, Math.PI * 2), '#ffe0d6');
        }
      }
    }

    drawLayer(ribbon, ease((time - 1.18) / 1.3), 10);
    ctx.globalAlpha = 1;
  }

  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const density = Math.min(window.devicePixelRatio || 1, 2);
    size = { width, height, density };
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    draw(elapsed);
  }

  function tick(now) {
    elapsed = Math.min((now - started) / 1000, scene.duration);
    draw(elapsed);
    if (elapsed >= 3.7) message.classList.remove('is-blooming');
    frame = elapsed < scene.duration ? requestAnimationFrame(tick) : 0;
  }

  function showBouquet() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (motion.matches) {
      elapsed = scene.duration;
      message.classList.remove('is-blooming');
      draw(elapsed);
      return;
    }

    elapsed = 0;
    started = performance.now();
    message.classList.add('is-blooming');
    draw(elapsed);
    frame = requestAnimationFrame(tick);
  }

  new ResizeObserver(resize).observe(canvas);
  window.addEventListener('resize', resize);
  motion.addEventListener('change', showBouquet);
  replay.addEventListener('click', showBouquet);
  replay.hidden = false;
  resize();
  showBouquet();
}
