import * as T from 'three';
import { workshop, sides } from './geometry.js';
import { levelAt } from './terrain.js';
import { clamp } from './height.js';

const x0 = -1516,
  z0 = 1021,
  run = 2448,
  dz = -908;
const span = Math.hypot(run, dz),
  a = run / span,
  b = dz / span,
  heading = Math.atan2(a, b);
export function cableDistance(x, z) {
  return Math.abs((x - x0) * b - (z - z0) * a);
}

// A staged catenary with independent sags and known sheave elevations.
// Tower positions are schematic and the two terminals share a local frame.
export function lift(scene, g, m, height, obstacles) {
  const { at, box, tube, pillar, turn, panel, oval, flush } = g;
  const stations = [-1516, -1465, -1335, -690, -412, 95, 331, 620, 842, 932].map((x, i, src) => {
    const t = (x - x0) / run,
      z = z0 + t * dz;
    const ground = levelAt(x, z, height);
    const terminal = i === 0 || i === src.length - 1;
    const h = terminal ? (i === 0 ? 1518 : 363) : ground + [0, 19, 27, 36, 34, 40, 40, 39, 24, 0][i];
    return { x, z, t, ground, h, terminal };
  });
  let margin = Infinity;
  function cable(t, side) {
    const x = x0 + run * t,
      z = z0 + dz * t;
    let j = 1;
    while (stations[j].t < t && j < stations.length - 1) j++;
    const left = stations[j - 1],
      right = stations[j];
    const q = clamp((t - left.t) / (right.t - left.t));
    const sag = 4 * (1 - q) * q * Math.min(43, (right.x - left.x) ** 2 * 0.000085);
    return [x + b * side * 3.2, left.h + q * (right.h - left.h) - sag, z - a * side * 3.2];
  }
  // Fit the profile above the rendered surface rather than the lower-resolution source.
  for (let k = 0; k < 8; k++) {
    margin = Infinity;
    for (let j = 1; j < stations.length; j++) {
      const l = stations[j - 1],
        r = stations[j];
      let extra = 0;
      for (let i = 0; i <= 380; i++)
        for (const s of sides) {
          const [x, y, z] = cable(l.t + ((r.t - l.t) * i) / 380, s);
          margin = Math.min(margin, y - levelAt(x, z, height));
          extra = Math.max(extra, 9.2 - y + levelAt(x, z, height));
        }
      if (!l.terminal) l.h += extra;
      if (!r.terminal) r.h += extra;
    }
  }
  for (const [i, p] of stations.entries()) {
    if (p.terminal) continue;
    const { x, z, h, ground } = p,
      H = h - ground;
    at(x, h, z, heading, () => {
      box(m.base, 0, -H - 1, 0, 3.97, 4.36, 4.05);
      pillar(m.steel, 0, -H * 0.5 - 0.462, 0, 1.07, 0.57, H - 1.03, 12);
      for (let j = 0; j < H - 3; j += 3.7) {
        const y = -H + j + 1.32,
          r = 0.623 + 0.54 * (-y / H);
        pillar(m.charcoal, 0, y, 0, r, r, 0.093, 12);
      }
      box(m.steel, 0, -0.96, 0, 8.39, 0.59, 1.38);
      for (const s of sides) {
        tube(
          m.steel,
          [
            [0, -4.1, 0],
            [s * 3.69, -1.06, 0],
          ],
          0.187,
          6,
        );
        box(m.charcoal, s * 3.2, -0.43, 0, 0.267, 0.28, 3.22);
        for (let j = -2; j < 3; j++) {
          const wheel = new T.CylinderGeometry(0.21, 0.21, 0.166, 10).rotateZ(Math.PI / 2);
          g.add(m.iron, wheel, s * 3.2, -0.206, j * 0.557);
          g.add(m.steel, wheel, s * 3.2, -0.206, j * 0.557, 0.89, 0.48, 0.48);
        }
        box(m.iron, s * 3.94, 0.163, 0, 0.136, 0.93, 0.153);
        tube(
          m.steel,
          [
            [s * 3.89, 0.615, 0],
            [s * 3.47, 0.619, 0],
            [s * 3.39, 0.474, 0],
          ],
          0.055,
        );
      }
      for (const s of sides) box(m.steel, s * 0.236, -H * 0.5, 1.174, 0.071, H, 0.09);
      for (let y = -1; y > -H; y -= 0.438) box(m.steel, 0, y, 1.174, 0.524, 0.047, 0.049);
      box(m.charcoal, 0, -2.2, 1.236, 1.3, 0.88, 0.07);
      panel(m.lettering(String(i).padStart(2, '0'), 'gold'), 0, -2.197, 1.283, 0.892, 0.7);
    });
    obstacles.push([x - 1.27, z - 1.27, x + 1.27, z + 1.27, h + 0.71]);
  }
  for (const s of sides) {
    for (let j = 1; j < stations.length; j++) {
      const l = stations[j - 1],
        r = stations[j],
        n = Math.ceil((r.x - l.x) / 6.8);
      tube(
        m.iron,
        Array.from({ length: n + 1 }, (_, i) => cable(l.t + ((r.t - l.t) * i) / n, s)),
        0.076,
        6,
      );
    }
  }
  flush('冰川公园索道 · 承载索与支架');
  function terminal(top) {
    const p = stations[top ? 0 : stations.length - 1];
    const y = top ? 1506 : 352;
    const w = top ? 32 : 35;
    at(p.x, y, p.z, heading + (top ? 0 : Math.PI), () => {
      box(m.weathered, 0, -2.85, 0, w + 2, 6, 34);
      box(m.edge, 0, 0.128, 0, w + 2.3, 0.391, 34.7);
      box(m.dark, 0, 7.62, -5, w - 0.9, 14.72, 21.26);
      box(m.iron, 0, 3.77, 10.73, w - 0.34, 7.18, 10.58);
      box(m.iron, 0, 13.976, 10.7, w - 0.41, 1.6, 10.84);
      for (const s of sides) {
        box(m.stoneRail, s * (w * 0.5 - 0.153), 7.73, 0.11, 0.61, 15.12, 32.14);
        box(m.blackGlass, s * (w * 0.5 + 0.18), 9.13, 0, 0.098, 7.4, 29.86);
        for (let i = -7; i <= 7; i++) box(m.white, s * (w * 0.5 + 0.25), 9.13, i * 2.12, 0.137, 8.24, 0.116);
        box(m.iron, s * (w * 0.5 + 0.25), 8.49, 0, 0.142, 0.17, 31);
        box(m.weathered, s * (w * 0.5 + 0.16), 2.74, 0, 0.26, 4.84, 31.83);
        box(m.blackGlass, s * (w * 0.33), 10.91, 16.04, w * 0.326, 6.65, 0.14);
        for (let i = 0; i <= 6; i++) {
          const u = 5.94 + (i * (w * 0.5 - 5.94)) / 6;
          box(m.steel, s * u, 11.08, 16.18, 0.115, 6.76, 0.137);
        }
        box(m.steel, s * (w * 0.33), 11.079, 16.16, w * 0.32, 0.14, 0.144);
        for (let j = 0; j < 3; j++) {
          box(m.white, s * (6.01 + 4.68 * j), 7.06, 16.46, 0.54, 14.28, 0.67);
          box(m.charcoal, s * (6.01 + 4.68 * j), 0.614, 16.46, 0.97, 1.619, 0.98);
        }
        for (let j = 0; j < 8; j++)
          box(m.tile, s * (0.96 + j * 2.34), 17.26 - j * 0.278, 0.12, 2.56, 0.346, 36.44, -s * 0.118);
        for (let j = 0; j < 7; j++)
          box(m.steel, s * (1.18 + j * 2.64), 17.37 - j * 0.314, 0.036, 0.102, 0.212, 36.51, -s * 0.118);
        box(m.plaster, s * w * 0.256, 16.33, 15.925, w * 0.51, 1.7, 0.56, -s * 0.113);
        if (top) box(m.snow, s * w * 0.256, 16.736, 0, w * 0.566, 0.181, 36.36, -s * 0.116);
      }
      box(m.blackGlass, 0, 4.246, 16.127, w - 1.04, 6.36, 0.147);
      for (let j = -8; j <= 8; j++) box(m.steel, (j * (w - 0.91)) / 16, 4.692, 16.246, 0.146, 7.49, 0.185);
      for (const k of [1.68, 4.43, 6.29, 8.304]) box(m.steel, 0, k, 16.27, w - 0.86, 0.183, 0.169);
      box(m.tile, 0, 6.11, 17.81, w + 0.13, 0.364, 4.12);
      box(m.paintBlue, 0, 14.44, 16.558, 18.4, 1.918, 0.262);
      panel(m.lettering('冰川公园索道', 'gold'), 0, 14.46, 16.708, 12, 1.57);
      for (const i of [-9, -5, 0, 5, 9]) box(m.light, i, 4.38, 16.437, 1.93, 0.396, 0.16);
      box(m.white, 0, 3.47, -16.064, w + 0.095, 6.5, 1.03);
      box(m.blackGlass, 0, 10.41, -15.71, w - 0.24, 7.89, 0.295);
      for (let i = -7; i <= 7; i++) box(m.steel, (i * w) / 15, 10.56, -15.92, 0.165, 8.086, 0.167);
    });
    // Close fit to the rotated envelope avoids broad exclusion strips at the plazas.
    for (let j = -15; j <= 15; j += 3)
      for (let k = -15; k <= 15; k += 3) {
        const x = p.x + j * b + k * a,
          z = p.z - j * a + k * b;
        obstacles.push([x - 2.18, z - 2.13, x + 2.18, z + 2.13, y + 17.92]);
      }
    flush(top ? '冰川公园 · 索道上站' : '云杉林 · 索道下站');
  }
  terminal(true);
  terminal(false);
  // Rounded eight-window cabins. Share geometry between all moving cars.
  const body = new T.Group(),
    kit = workshop(body);
  const profile = [
    [0.03, -4.52],
    [0.823, -4.506],
    [0.989, -4.43],
    [1.06, -4.31],
    [1.124, -3.843],
    [1.14, -3.668],
    [1.177, -3.233],
    [1.142, -2.7],
    [1.039, -2.26],
    [0.934, -2.13],
    [0.125, -2.073],
  ];
  function shape(u, r, h) {
    const sq = (v) => Math.sign(v) * Math.abs(v) ** 0.579;
    return [sq(Math.sin(u * Math.PI * 2)) * r, h, sq(Math.cos(u * Math.PI * 2)) * r * 1.059];
  }
  for (let j = 0; j < profile.length - 1; j++) {
    const mat = [
      m.iron,
      m.charcoal,
      m.paintBlue,
      m.paintBlue,
      m.white,
      m.blackGlass,
      m.blackGlass,
      m.blackGlass,
      m.white,
      m.paintBlue,
    ][j];
    kit.sheet(mat, 28, 1, (u, v) => shape(u, ...profile[j + v]));
  }
  for (let j = 0; j < 10; j++) {
    const u = j / 10;
    kit.tube(
      m.iron,
      profile.slice(3, 9).map(([r, h]) => shape(u, r + 0.008, h)),
      0.042,
      5,
    );
  }
  kit.box(m.charcoal, 0, -2.01, 0, 1.22, 0.172, 1.14);
  kit.tube(
    m.steel,
    [
      [0.02, -2.01, 0.03],
      [0.17, -1.77, 0.032],
      [1.1, -1.56, 0.043],
      [1.17, -1.34, 0.035],
      [1.2, -0.768, 0.018],
      [1.09, -0.565, 0.01],
      [0.05, -0.17, 0.002],
      [0, -0.04, 0],
    ],
    0.084,
    7,
  );
  kit.box(m.iron, 0, -0.04, 0, 0.281, 0.187, 0.65);
  kit.flush('冰川公园大索道 · 吊厢');
  const cars = [];
  for (let i = 0; i < 25; i++)
    for (const s of sides) {
      const unit = body.clone();
      unit.name = '冰川公园大索道 · 吊厢 ' + (cars.length + 1);
      unit.rotation.y = heading + (s === 1 ? Math.PI : 0);
      scene.add(unit);
      cars.push({ unit, s, t: (i + (s === 1 ? 0.55 : 0.105)) / 25 });
    }
  function update(t) {
    for (const { unit, s, t: start } of cars) {
      const f = (start + (((s * t * 4.23) / span) % 1) + 1) % 1;
      unit.position.fromArray(cable(f, s));
    }
  }
  update(0);
  return { update, margin, stations, cable };
}
