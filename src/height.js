import { nearest, tracks } from './paths.js';

export const extent = 18432;
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export function seedRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const random = seedRandom(17177),
  table = Float32Array.from({ length: 65536 }, () => random() * 2 - 1);
export function noise(x, z) {
  const i = Math.floor(x),
    j = Math.floor(z),
    i1 = (i + 1) & 255,
    i0 = i & 255,
    j0 = (j & 255) << 8,
    j1 = ((j + 1) & 255) << 8;
  let a = x - i,
    b = z - j;
  a = a * a * (3 - 2 * a);
  b = b * b * (3 - 2 * b);
  return (
    ((1 - a) * table[j0 + i0] + a * table[j0 + i1]) * (1 - b) +
    ((1 - a) * table[j1 + i0] + a * table[j1 + i1]) * b
  );
}
export function createHeight(buffer) {
  const data = new Int16Array(buffer),
    size = 1537;
  if (data.length !== size * size) throw Error('高程文件不完整');
  function raw(x, z) {
    const a = clamp(x / 24 + 768, 0, 1535.99999),
      b = clamp(z / 24 + 768, 0, 1535.99999);
    const i = a | 0,
      j = b | 0,
      p = j * size + i,
      u = a - i,
      v = b - j;
    return (
      0.25 *
      ((data[p] * (1 - u) + data[p + 1] * u) * (1 - v) +
        (data[p + size] * (1 - u) + data[p + size + 1] * u) * v)
    );
  }

  function height(x, z) {
    let h = raw(x, z);
    const radius = Math.max(Math.abs(x), Math.abs(z));
    if (radius > 5400) return h;
    const fade = 1 - smooth(4250, 5400, radius);
    h +=
      fade *
      (noise(x * 0.015, z * 0.021) * 3.96 +
        noise(x * 0.083, z * 0.066) * 1.76 +
        noise(x * 0.37, z * 0.3) * 0.38);
    if (h > 1070) {
      const strength = smooth(1070, 1540, h) * fade;

      const q = noise(x * 0.0038, z * 0.0057);
      const u = x + q * 32 + noise(x * 0.019, z * 0.014) * 6;
      const v = z + noise(x * 0.006, z * 0.004) * 36 + noise(x * 0.018, z * 0.014) * 7;
      const seams =
        noise(u * 0.039, v * 0.046) * 4.9 + noise(u * 0.079, v * 0.058) * 3.14 + noise(x * 0.21, z * 0.19);
      const rake = Math.abs(noise(u * 0.016, v * 0.035)) - 0.403;
      const chips = noise(u * 0.009, v * 0.013) * 15 + rake * 17 + seams;
      const walls = noise(u * 0.014, v * 0.007) * 17 + noise(u * 0.004, v * 0.006) * 27 + chips;
      const near = smooth(-2290, -2010, x) * (1 - smooth(101, 482, Math.abs(z - 990)));
      h += strength * ((1 - 0.58 * near) * chips + walls * 0.45);
      if (x < -1730 && x > -5000 && z > -1000 && z < 3020) {
        // Oblique, connected crests. Rock strata cut long flutes down
        // their east faces. The central trough remains filled with ice.
        for (const chain of ridges) {
          if (v < chain[0][0] || v > chain.at(-1)[0]) continue;
          let i = 1;
          while (i < chain.length - 1 && chain[i][0] < v) i++;
          const a = chain[i - 1],
            b = chain[i],
            k = (v - a[0]) / (b[0] - a[0]);
          const at = a[1] + k * (b[1] - a[1]);
          const dx = x - at;
          if (Math.abs(dx) > 750) continue;
          const warped =
            dx +
            noise(u * 0.005, v * 0.011) * 52 +
            noise(u * 0.014, v * 0.019) * 14 +
            seams +
            noise(u * 0.039, v * 0.031) * 5;
          const run = Math.abs(warped);
          const length = (warped > 0 ? 1 : 0.62) * run;
          const diss = 1 + 0.24 * noise(at * 0.008, v * 0.006);
          const shelf = smooth(61, 178, length) * 0.392 + 0.806;
          const flute =
            35 * noise(v * 0.039, (u + 0.58 * v) * 0.008) + 15 * rake + 8 * noise(v * 0.072, u * 0.005);
          const rib =
            noise(x * 0.043 + 0.28 * Math.sin(v * 0.07), z * 0.019) * 14.4 +
            noise(x * 0.027, z * 0.061) * 11.41;
          const tooth =
            a[2] + k * (b[2] - a[2]) - length * diss * shelf + walls + flute * smooth(11, 124, run) + rib - 7;
          const delta = tooth - h;
          if (delta > -56) h += delta * smooth(-56, 56, delta);
        }
        // Angular, oblique fractures cut through the ridge, with
        // separate scales for major buttresses, gullies and thin beds.
        const fold = (z + 0.49 * x - 0.193 * h) * 0.028;
        const unit = (x - 0.31 * z) * 0.013;
        const cleave = 1 - Math.abs(noise(fold, unit));
        const bedding = Math.abs(noise(fold * 2.9 + 0.19, unit * 1.4));
        const striae = noise(0.094 * x + 0.063 * z, 0.077 * z - 0.035 * x);
        const mask = smooth(1607, 1930, h) * smooth(-4970, -4172, x) * (1 - smooth(-2360, -1910, x));
        h += mask * ((cleave - 0.69) * 24 + (0.35 - bedding) * 13 + 5.11 * striae);
        const trough = 1 - smooth(107, 289, Math.abs(z - 1016 + 31 * noise(x * 0.007, z * 0.006)));
        const end = smooth(-3100, -2648, x) * (1 - smooth(-2279, -2178, x));
        const ice =
          1671 +
          0.243 * (-x - 2220) +
          noise(x * 0.009, z * 0.009) * 4.9 +
          0.068 * Math.abs(z - 1019) +
          seams * 0.13;
        h += (ice - h) * trough * end;
        const top = Math.hypot((x + 3795) * 0.87, (z - 1732) * 0.91);
        h += (2596 - 1.26 * top - h + smooth(0, 59, top) * 0.264 * walls) * (1 - smooth(0, 145, top));
      }
      h = Math.min(2596, h);
    }
    if (x > 2230 && x < 3760 && z > -1910 && z < -1340) {
      const r = river(x),
        dist = Math.max(Math.abs(z - r.z) - r.w, island(x, z));
      const offset = 5.5 - 3.99 * (1 - smooth(2544, 2579, x));
      const cut =
        r.y -
        offset +
        smooth(-18, 1.55, dist) * (offset + 0.41) +
        0.14 * noise(x * 0.21, z * 0.12) +
        Math.max(0, dist) * 0.151;
      const bed = dist < 0 ? cut : Math.max(cut, h);
      const weight = smooth(2260, 2290, x) * (1 - smooth(3674, 3740, x));
      const bank = r.y + 0.18 + 0.46 * noise(x * 0.089, z * 0.122) + Math.max(0, dist) * 0.094;
      h +=
        weight *
        (1 - smooth(0, 83, dist)) *
        ((dist < 0 ? cut : bank + (bed - bank) * smooth(2, 72, dist)) - h);
    }
    const terrace = (cx, cz, w, d, y, edge) => {
      const delta = Math.max(Math.abs(x - cx) - w, Math.abs(z - cz) - d);
      h += (y - h) * (1 - smooth(0, edge, delta));
    };
    if (x < -1420 && x > -2310 && z > 715 && z < 1217) {
      // Reconstruct the broad snow shoulder by its longitudinal grade,
      // without carving a narrow trench under a suspended walkway.
      const line = tracks[0],
        posts = line.stations;
      let j = 1;
      while (j < line.anchors.length - 1 && posts[line.anchors[j]].x > x) j++;
      const lo = posts[line.anchors[j - 1]],
        hi = posts[line.anchors[j]];
      const f = clamp((x - lo.x) / (hi.x - lo.x));
      const y0 = lo.y + (hi.y - lo.y) * f;
      const z0 = lo.z + (hi.z - lo.z) * f;
      const ice =
        y0 -
        3.27 +
        1.58 * noise(x * 0.044, z * 0.036) +
        0.41 * noise(x * 0.248, z * 0.302) -
        0.076 * Math.abs(z - z0);
      const w =
        (1 - smooth(86, 165, Math.abs(z - z0))) * smooth(-2309, -2224, x) * (1 - smooth(-1538, -1468, x));
      h += (ice - h) * w;
      terrace(-1516, 1021, 29, 29, 1504.79, 24);
      terrace(-1553, 1008, 19, 18, 1503.25, 23);
      terrace(-2224, 1018, 13, 12, 1677.77, 17);
    }
    if (x > 762 && x < 1090 && z > 30 && z < 240) {
      terrace(932, 113, 31, 30, 351, 20);
      terrace(849, 145, 25, 12, 352.7, 18);
    }
    const q = nearest(x, z, 8);
    if (q) {
      const { d, p } = q;
      const ground = p.y - (p.hanging ? 1.46 : 0.37);
      const cut = p.id === 0 ? clamp(h, p.y - 5.5, ground) : p.hanging ? Math.min(ground, h) : ground;
      h += (cut - h) * (1 - smooth(p.w + 0.9, 8, d));
    }
    return h;
  }
  return { height, raw };
}

// Elevations along the sculpted ridges are relative to 3000 m. The four
// curves follow the glacier basin, subsidiary shoulders and principal crest.
const ridges = [
  [
    [1144, -2404, 1650],
    [1205, -2423, 1778],
    [1252, -2492, 1886],
    [1280, -2541, 1921],
    [1312, -2544, 1874],
    [1365, -2623, 1940],
    [1409, -2621, 2043],
    [1469, -2676, 2151],
    [1513, -2668, 2013],
    [1579, -2730, 1963],
    [1633, -2845, 2118],
    [1744, -2832, 2057],
    [1864, -2706, 1983],
    [2010, -2621, 1757],
    [2084, -2486, 1483],
  ],
  [
    [79, -2613, 1598],
    [226, -2576, 1864],
    [312, -2522, 1939],
    [417, -2457, 1852],
    [477, -2426, 1819],
    [576, -2473, 1895],
    [620, -2490, 1974],
    [652, -2470, 1904],
    [703, -2360, 1848],
    [737, -2329, 1831],
    [819, -2320, 1684],
    [888, -2242, 1571],
  ],
  [
    [-313, -3237, 1508],
    [-132, -3345, 1972],
    [120, -3334, 2095],
    [242, -3323, 2175],
    [303, -3241, 2154],
    [409, -3240, 2105],
    [598, -3130, 2141],
    [682, -3170, 2166],
    [754, -3020, 2132],
    [834, -3034, 2177],
    [925, -3124, 2098],
    [985, -3185, 2167],
    [1046, -3219, 2298],
    [1094, -3139, 2203],
    [1133, -3110, 2152],
    [1217, -3029, 2155],
    [1296, -3095, 2095],
    [1386, -3092, 2218],
    [1474, -3003, 2174],
    [1537, -3064, 2157],
    [1700, -3150, 2324],
    [1804, -3182, 2271],
    [1944, -3244, 2154],
    [2182, -3177, 1996],
    [2405, -3128, 1644],
  ],
  [
    [-427, -4033, 1826],
    [195, -3894, 2230],
    [385, -3713, 2414],
    [682, -3936, 2281],
    [933, -3973, 2240],
    [1258, -3664, 2324],
    [1439, -3626, 2428],
    [1514, -3696, 2419],
    [1619, -3717, 2480],
    [1732, -3795, 2532],
    [1796, -3888, 2485],
    [1943, -3882, 2383],
    [2121, -4062, 2325],
    [2272, -4039, 2197],
    [2510, -3945, 2025],
    [2754, -3834, 1818],
  ],
];
// The four terraces follow a common channel. The steps at the head of the
// valley are defined by low sills. A narrow fan spills into each lower pool.
const channel = [
  [2260, -1723, 2],
  [2332, -1724, 16],
  [2384, -1721, 34],
  [2430, -1710, 41],
  [2460, -1705, 32],
  [2502, -1705, 45],
  [2563, -1690, 22],
  [2615, -1670, 46],
  [2676, -1652, 78],
  [2754, -1644, 76],
  [2850, -1649, 66],
  [2908, -1656, 42],
  [2942, -1655, 25],
  [2984, -1639, 46],
  [3049, -1619, 63],
  [3090, -1616, 37],
  [3140, -1616, 34],
  [3176, -1606, 44],
  [3249, -1588, 54],
  [3318, -1581, 48],
  [3370, -1578, 25],
  [3421, -1566, 42],
  [3487, -1556, 47],
  [3556, -1550, 38],
  [3605, -1529, 22],
  [3645, -1512, 12],
  [3678, -1499, 2],
];
export const falls = [
  [2938, 2954, -106, -114],
  [3138, 3151, -114, -118],
  [3366, 3380, -118, -121],
];
export function river(x) {
  let i = 1;
  while (i < channel.length - 1 && channel[i][0] < x) i++;
  const a = channel[i - 1],
    b = channel[i],
    k = smooth(a[0], b[0], x) * 0.32 + clamp((x - a[0]) / (b[0] - a[0])) * 0.68;
  const z = a[1] + (b[1] - a[1]) * k + 1.21 * noise(x * 0.043, 2) + 0.51 * noise(x * 0.21, 4);
  const w = Math.max(1.2, a[2] + (b[2] - a[2]) * k + 2.83 * noise(x * 0.064, 13) + 0.42 * noise(x * 0.23, 7));
  let y = -106;
  if (x < 2562) {
    const q = (2562 - x) / 10;
    y += 1.12 * (Math.floor(q) + smooth(0.56, 0.99, q % 1));
  }
  for (const [u, v, high, low] of falls)
    y -= (high - low) * smooth(u + 0.14 * (v - u), v - 0.19 * (v - u), x);
  return { z, w, y };
}

export function island(x, z) {
  // Two lobes meet above a pointed southern tip in the near pool.
  const dx = x - 2721,
    dz = z + 1695;
  return (
    1.28 * noise(x * 0.24, z * 0.32) +
    Math.max(
      8.3 - Math.hypot(dx * 0.81, dz * 0.76),
      10.4 - Math.hypot(dx - 6, dz + 5),
      10.7 - Math.hypot(dx + 7, dz + 6),
      6.8 - Math.hypot((x - 2882) * 0.48, z + 1636),
      6.4 - Math.hypot((x - 3283) * 0.71, z + 1569),
    )
  );
}
