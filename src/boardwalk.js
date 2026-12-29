import * as T from 'three';
import { tracks } from './paths.js';
import { sides } from './geometry.js';
import { levelAt } from './terrain.js';
import { seedRandom } from './height.js';

export function boardwalk(g, m, height, obstacles) {
  const { box, at, panel, pillar, tube, quad, flush } = g;
  const random = seedRandom(29374);
  const plank = [m.timber, m.frame, m.timber.clone(), m.timber.clone()];
  plank[2].color.setHex(0xa8754a);
  plank[3].color.setHex(0xcc9661);
  const stone = m.paving;
  const pick = () => plank[[0, 2, 0, 3, 2, 1, 0, 2, 0][Math.floor(random() * 9)]];
  const ground = (x, z) => levelAt(x, z, height);
  function edge(p, s, dy = 0, inset = 0) {
    const r = (p.w - inset) * s;
    return [p.x + r * p.dz, p.y + dy, p.z - r * p.dx];
  }
  function foot(x, z, top, wide = false) {
    const y = ground(x, z) - 0.54;
    if (y > top - 0.12) return;
    const a = wide ? 0.24 : 0.132;
    box(m.frame, x, (top + y) * 0.5, z, a, top - y, a);
    box(m.weathered, x, y + 0.18, z, a * 1.94, 1.16, a * 1.94);
    box(m.steel, x, y + 0.763, z, a * 1.31, 0.084, a * 1.31);
  }
  for (const [id, t] of tracks.entries()) {
    const { stations } = t;
    const name = ['冰川公园 · 雪坡木阶', '大索道 · 林间石径', '蓝月谷 · 滨水栈道'][id];
    const wood = id !== 1;
    for (let j = 0; j < stations.length - 1; j++) {
      const p = stations[j],
        q = stations[j + 1];
      const a = edge(p, -1),
        b = edge(p, 1),
        c = edge(q, -1, p.y - q.y),
        d = edge(q, 1, p.y - q.y);
      const th = wood ? 0.139 : 0.71;
      const low = ([x, y, z]) => [x, y - th, z];
      for (const v of [c, d]) {
        v[0] -= 0.004 * q.dx;
        v[2] -= 0.004 * q.dz;
      }
      const mat = wood ? pick() : stone[Math.floor(random() * 4)];
      quad(mat, a, c, d, b, 1.29, 0.62);
      quad(mat, low(a), a, b, low(b));
      quad(mat, low(a), low(c), c, a);
      quad(mat, b, d, low(d), low(b));
      if (wood) {
        quad(m.frame, low(b), low(d), low(c), low(a));
        quad(m.frame, low(c), low(d), d, c);
      }
    }
    for (const s of sides) {
      let last = null,
        braced = null,
        number = 0;
      for (let i = 0; i < stations.length; i++) {
        const p = stations[i];
        const a = edge(p, s, 0, 0.083);
        const [x, y, z] = a;
        const preserve = !(id === 0 && ((p.x > -1563 && p.z > 1003) || p.x < -2211));
        if (
          last &&
          i < stations.length - 1 &&
          Math.hypot(x - last[0], z - last[2]) < (id === 0 ? 1.46 : 2.04)
        )
          continue;
        number++;
        if (wood && number % 2) {
          const b = edge(p, s, -0.094, 0.25);
          foot(b[0], b[2], b[1]);
          if (braced) {
            const lo = (v) => [v[0], Math.max(ground(v[0], v[2]) + 0.18, v[1] - 2.17), v[2]];
            tube(m.frame, [braced, b], 0.139, 5);
            if (
              id === 0 ||
              Math.min(b[1] - ground(b[0], b[2]), braced[1] - ground(braced[0], braced[2])) > 1.4
            ) {
              tube(m.frame, [lo(braced), b], 0.078, 4);
              tube(m.frame, [braced, lo(b)], 0.078, 4);
            }
          }
          const far = edge(p, -s, -0.16, 0.16);
          if (s === 1) tube(m.frame, [b, far], 0.116, 5);
          braced = b;
        }
        if (!preserve) {
          last = null;
          continue;
        }
        const post = id === 0 ? m.iron : wood ? m.frame : m.pine;

        if (wood) {
          box(post, x, y + 0.418, z, 0.115, 1.43, 0.122);
          box(m.steel, x, y + 0.073, z, 0.139, 0.097, 0.145);
          box(number % 14 === 3 ? m.lamp : m.timber, x, y + 1.152, z, 0.14, 0.05, 0.156);
        } else pillar(post, x, y + 0.38, z, 0.103, 0.09, 1.36, 7);
        obstacles.push([x - 0.11, z - 0.11, x + 0.11, z + 0.11, y + 1.18]);
        if (last) {
          const mid = (t, dy) => [x + (last[0] - x) * t, y + (last[1] - y) * t + dy, z + (last[2] - z) * t];
          for (const h of [1.066, 0.546, 0.214]) {
            tube(
              h > 1 ? m.timber : post,
              [mid(0, h), mid(1, h)],
              h > 1 ? 0.074 : h < 0.3 ? 0.034 : 0.039,
              h > 1 ? 7 : 4,
            );
          }
          if (wood) {
            const n = id === 0 ? 5 : 4;
            for (let u = 1; u < n; u++)
              tube(id === 0 ? m.iron : m.timber, [mid(u / n, 0.211), mid(u / n, 1.061)], 0.024, 4);
          }
        }
        last = a;
      }
    }
    flush(name);
  }
  function deck(x, y, z, w, d, cuts) {
    const n = Math.ceil(w / 0.232);
    for (let i = 0; i < n; i++)
      box(pick(), x + ((i + 0.5 - n * 0.5) * w) / n, y - 0.135, z, w / n - 0.005, 0.214, d);
    for (const s of sides) {
      const count = Math.ceil(w / 1.73);
      for (let j = 0; j <= count; j++) {
        const u = x - w * 0.5 + (j * w) / count,
          q = z + s * (d * 0.5 - 0.094);
        if (cuts(u, q)) continue;
        if (j % 2 === 0) foot(u, q, y - 0.054, true);
        box(m.iron, u, y + 0.396, q, 0.128, 1.48, 0.121);
        if (j > 0 && !cuts(u - w / count, q)) {
          for (const k of [0.26, 0.6, 1.08])
            box(
              k > 1 ? m.timber : m.iron,
              u - (0.5 * w) / count,
              y + k,
              q,
              w / count + 0.02,
              k > 1 ? 0.143 : 0.06,
              k > 1 ? 0.139 : 0.052,
            );
          for (let i = 1; i < 7; i++)
            pillar(m.iron, u - ((w / count) * i) / 7, y + 0.67, q, 0.023, 0.023, 0.81, 5);
        }
      }
    }
    for (const s of sides) {
      const u = x + s * (w * 0.5 - 0.062);
      for (let j = 0; j <= 8; j++) {
        const q = z + (j * 0.125 - 0.5) * d;
        if (cuts(u, q)) continue;
        box(m.iron, u, y + 0.397, q, 0.128, 1.43, 0.127);
        if (j > 0 && !cuts(u, q - d * 0.125)) {
          for (const k of [0.26, 0.6, 1.08])
            box(
              k > 1 ? m.timber : m.iron,
              u,
              y + k,
              q - d / 16,
              k > 1 ? 0.143 : 0.067,
              k > 1 ? 0.134 : 0.056,
              d / 8 + 0.02,
            );
          for (let i = 1; i < 7; i++)
            pillar(m.iron, u, y + 0.67, q - ((d / 8) * i) / 7, 0.022, 0.022, 0.82, 4);
        }
      }
    }
    for (let i = -2; i <= 2; i++) {
      box(m.frame, x, y - 0.321, z + i * d * 0.23, w, 0.281, 0.204);
      for (let j = 0; j <= 6; j++) foot(x + (j / 6 - 0.5) * (w - 0.244), z + i * d * 0.23, y - 0.24, true);
    }
  }
  deck(818.93, 355.5, 140, 11.8, 10.74, (x, z) => x > 821.43 && Math.abs(z - 140) < 4.4);
  flush('林间步道 · 索道观景台');
  deck(-1551, 1506, 1011, 25, 15, (x, z) => (x < -1559 && z < 1008) || (x > -1540 && z < 1016));
  deck(-2221, 1680, 1018, 20, 16, (x, z) => x > -2212 && Math.abs(z - 1018) < 3);
  flush('冰川公园 · 上下观景台');
  // Rust-red mountain outline and raised gilt type on the station rail.
  at(-1550.9, 1506, 1013.81, Math.PI / 2, () => {
    for (const s of sides) {
      box(m.charcoal, s * 1.56, 0.499, 0, 0.124, 1.14, 0.128);
      box(m.steel, s * 1.56, 0.108, 0, 0.26, 0.18, 0.247);
    }
    const points = [
      [-1.79, 0.39],
      [-1.74, 0.84],
      [-1.32, 1.13],
      [-1.18, 1.19],
      [-0.86, 1.46],
      [-0.72, 1.45],
      [-0.43, 1.64],
      [-0.26, 1.48],
      [-0.17, 1.51],
      [0.04, 1.34],
      [0.36, 1.61],
      [0.6, 1.54],
      [0.92, 1.84],
      [1.28, 1.42],
      [1.67, 1.04],
      [1.78, 0.72],
      [1.79, 0.39],
    ];
    const outline = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    const plate = new T.ExtrudeGeometry(outline, {
      depth: 0.115,
      bevelEnabled: true,
      bevelSize: 0.024,
      bevelThickness: 0.024,
      bevelSegments: 2,
    });
    plate.setIndex(Array.from({ length: plate.attributes.position.count }, (_, i) => i));
    g.add(m.oxide, plate);
    tube(
      m.lacquer,
      points.slice(1, -1).map(([x, y]) => [0.971 * x, y - 0.067, 0.138]),
      0.024,
      6,
    );
    panel(m.lettering('玉龙雪山', 'gold'), -0.982, 0.764, 0.148, 1.282, 0.49);
    panel(m.lettering('4506', 'gold'), 0.639, 0.837, 0.152, 1.98, 0.846);
  });
  obstacles.push([-1551.1, 1011.98, -1550.64, 1015.68, 1507.81]);
  // Granite summit marker with an irregular split crown and dark plinth.
  at(-2224, 1680, 1018, Math.PI / 2, () => {
    box(m.frame, 0, 0.089, 0, 2.98, 0.33, 2.42);
    const block = new T.BoxGeometry(2.83, 1.08, 2.18, 2, 1, 2),
      p = block.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getY(i);
      p.setXYZ(i, p.getX(i) * (1 - 0.27 * u), u, p.getZ(i) * (1 - 0.24 * u));
    }
    block.computeVertexNormals();
    g.add(m.charcoal, block, 0, 0.723, 0);
    const marker = new T.BoxGeometry(1.01, 2.79, 0.958, 9, 13, 7),
      v = marker.attributes.position;
    for (let i = 0; i < v.count; i++) {
      const x = v.getX(i),
        y = v.getY(i),
        z = v.getZ(i);
      const r = 0.053 * Math.sin(x * 31 + y * 5 + z * 23);
      v.setXYZ(
        i,
        x * (1.04 - 0.069 * y + r),
        y + Math.max(0, y - 1.19) * (0.54 * Math.sin(x * 5.2) + r - 0.27),
        z > 0.47 ? z : z + r,
      );
    }
    marker.computeVertexNormals();
    g.add(m.weathered, marker, 0, 2.63, 0);
    panel(m.lettering('4680', 'blue', true), 0, 2.608, 0.488, 0.668, 2.451);
    at(0, 0.792, 1.087, 0, () =>
      g.add(m.lettering('玉龙雪山', 'gold'), new T.PlaneGeometry(1.68, 0.448).rotateX(-0.257)),
    );
    g.add(
      m.lettering('中国 丽江', 'gold'),
      new T.PlaneGeometry(1.25, 0.256).rotateX(-0.257),
      0,
      0.398,
      1.186,
    );
  });
  obstacles.push([-2225.3, 1016.41, -2222.66, 1019.6, 1684.11]);
  flush('玉龙雪山 · 高程标志');
  // Louvred sunshades, hand-carved wayfinding signs and shelter lights.
  function sign(x, y, z, yaw, text, w) {
    at(x, y, z, yaw, () => {
      for (const s of sides) {
        box(m.frame, s * w * 0.367, 0.607, 0, 0.13, 2.84, 0.154);
        box(m.steel, s * w * 0.367, 0.268, 0, 0.161, 0.202, 0.176);
        box(m.iron, s * w * 0.367, 1.96, 0, 0.197, 0.131, 0.195);
      }
      box(m.timber, 0, 1.382, 0, w, 0.863, 0.217);
      box(m.dark, 0, 1.38, 0.104, w - 0.102, 0.784, 0.06);
      panel(m.lettering(text, 'gold'), 0, 1.405, 0.147, w - 0.265, 0.633);
    });
  }
  sign(943, 355.24, 161.4, Math.PI * 0.11, '冰川公园索道', 3.42);
  for (const k of [-1.256, 1.256])
    foot(943 + k * Math.cos(0.11 * Math.PI), 161.4 - k * Math.sin(0.11 * Math.PI), 355.24);
  for (const [index, label] of [
    [3, '白水台'],
    [11, '玉液湖'],
    [20, '镜潭湖'],
    [26, '蓝月湖'],
    [33, '听涛湖'],
  ]) {
    const [x, y, z] = tracks[2].point(index);
    sign(x, y, z - 2.77, -0.673, label, 2.217);
    for (const k of [-0.767, 0.767]) foot(x + k * 0.783, z - 2.77 + k * 0.624, y - 0.066);
  }
  // A broad entrance terrace on the downhill side of the departure hall.
  at(932, 352, 113, -1.2159, () => {
    box(m.weathered, 0, -1.681, 20.26, 37.83, 3.17, 9.26);
    for (let i = 0; i < 26; i++)
      for (let j = 0; j < 6; j++)
        box(stone[(i * 13 + j * 7) % 4], (i - 12.5) * 1.44, -0.101, 16.98 + j * 1.48, 1.425, 0.19, 1.471);
    for (const side of sides) {
      for (let i = 0; i < 4; i++) box(m.base, side * 10.74, -0.21 * i, 24.9 + 0.441 * i, 6.8, 0.264, 0.53);
      for (let i = -1; i <= 1; i++) {
        const x = side * 10 + i * 3.44,
          z = 22.4;
        box(m.timber, x, 0.574, z, 3.15, 0.129, 0.614);
        for (const s of sides) box(m.iron, x + s * 1.137, 0.228, z, 0.136, 0.642, 0.57);
      }
      for (const x of [5.8, 16.64]) {
        pillar(m.steel, side * x, 1.996, 23.35, 0.084, 0.065, 4.13);
        box(m.iron, side * x, 4.021, 23.35, 0.287, 0.288, 0.311);
        box(m.lamp, side * x, 4.24, 23.35, 0.258, 0.289, 0.279);
        box(m.iron, side * x, 4.431, 23.35, 0.339, 0.082, 0.353);
      }
    }
  });
  flush('索道下站与蓝月谷 · 导路牌与休息座椅');
}
