import * as T from 'three';

function route(points, id) {
  const path = new T.CatmullRomCurve3(
    points.map(([x, y, z]) => new T.Vector3(x, 0, z)),
    false,
    'catmullrom',
    0.32,
  );
  const stations = [],
    anchors = [];
  const end = points.length - 1;
  for (let i = 0; i < end; i++) {
    anchors.push(stations.length);
    const a = points[i],
      b = points[i + 1];
    const span = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const count = Math.max(
      Math.ceil(span / (id === 0 ? 0.284 : 0.49)),
      Math.ceil(Math.abs(b[1] - a[1]) / 0.184),
    );
    const rises = Math.round(Math.abs(b[1] - a[1]) / 0.169);
    // Space risers uniformly along each flight even where the curve slows.
    const lut = [0];
    let prev = path.getPoint(i / end);
    for (let j = 1; j <= 100; j++) {
      const q = path.getPoint((i + j / 100) / end);
      lut.push(lut[j - 1] + q.distanceTo(prev));
      prev = q;
    }
    let k = 0;
    for (let j = 0; j < count; j++) {
      const d = (lut[100] * j) / count;
      while (lut[k + 1] < d) k++;
      const s = (k + (d - lut[k]) / (lut[k + 1] - lut[k])) / 100;
      const p = path.getPoint((i + s) / end);
      const y = a[1] + (rises ? Math.round((rises * j) / count) / rises : 0) * (b[1] - a[1]);
      stations.push({ x: p.x, z: p.z, y, part: i });
    }
  }
  anchors.push(stations.length);
  const [x, y, z] = points[end];
  stations.push({ x, y, z, part: end });
  for (let i = 0; i < stations.length; i++) {
    const p = stations[i],
      a = stations[Math.max(i - 1, 0)],
      b = stations[Math.min(i + 1, stations.length - 1)];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    p.dx = (b.x - a.x) / len;
    p.dz = (b.z - a.z) / len;
    p.w = id === 0 ? 1.61 : id === 1 ? 1.94 : 1.77;
    p.hanging = id !== 1;
    p.id = id;
  }
  const walk = stations.map((p) => [p.x, p.y, p.z]);
  return { stations, walk, anchors, point: (i) => walk[anchors[i]] };
}

// All routes run in local metres. The terrace ends, slopes and individual
// treads share these anchors, including the approaches to the raised decks.
const glacier = [
  [-1544, 1506, 1011],
  [-1556, 1506, 1010],
  [-1567, 1506, 1000],
  [-1571, 1507, 984],
  [-1581, 1511, 969],
  [-1613, 1515, 947],
  [-1624, 1517, 932],
  [-1632, 1521, 911],
  [-1654, 1531, 904],
  [-1674, 1537, 921],
  [-1687, 1543, 958],
  [-1702, 1550, 968],
  [-1718, 1554, 954],
  [-1724, 1554, 923],
  [-1746, 1558, 912],
  [-1763, 1564, 933],
  [-1777, 1573, 983],
  [-1792, 1579, 1008],
  [-1813, 1582, 1011],
  [-1833, 1586, 990],
  [-1847, 1589, 972],
  [-1868, 1594, 983],
  [-1882, 1601, 1007],
  [-1896, 1608, 1024],
  [-1915, 1610, 1019],
  [-1935, 1613, 987],
  [-1956, 1618, 980],
  [-1988, 1623, 1000],
  [-2010, 1628, 1020],
  [-2034, 1636, 1010],
  [-2054, 1642, 995],
  [-2077, 1646, 1003],
  [-2090, 1655, 1022],
  [-2114, 1660, 1028],
  [-2134, 1664, 1014],
  [-2155, 1668, 991],
  [-2174, 1674, 994],
  [-2193, 1678, 1010],
  [-2210, 1680, 1018],
  [-2220, 1680, 1018],
];
const pine = [
  [1074, 325, 49],
  [1052, 330, 72],
  [1034, 332, 61],
  [1011, 337, 69],
  [992, 341, 89],
  [970, 347, 100],
  [965, 351, 124],
  [975, 351.6, 146],
  [957, 353, 172],
  [932, 355, 173],
  [916, 355.5, 166],
  [907, 355.5, 149],
  [896, 355.5, 135],
  [876, 355.5, 130],
  [857, 355.5, 124],
  [840, 355.5, 132],
  [821, 355.5, 140],
];
const lakes = [
  [2342, -77, -1741],
  [2375, -79, -1757],
  [2402, -82, -1762],
  [2426, -84, -1758],
  [2453, -88, -1749],
  [2472, -90, -1754],
  [2507, -94, -1752],
  [2541, -99, -1743],
  [2578, -102, -1734],
  [2604, -102, -1726],
  [2651, -102, -1731],
  [2684, -102, -1738],
  [2728, -102, -1730],
  [2778, -102, -1720],
  [2825, -102, -1718],
  [2864, -102, -1713],
  [2900, -102, -1704],
  [2931, -102, -1689],
  [2959, -106, -1687],
  [3008, -110, -1695],
  [3054, -110, -1688],
  [3081, -110, -1673],
  [3111, -110, -1661],
  [3138, -110, -1657],
  [3155, -111.4, -1652],
  [3185, -113, -1656],
  [3229, -114, -1642],
  [3271, -114, -1632],
  [3310, -114, -1635],
  [3342, -114, -1624],
  [3371, -114, -1612],
  [3406, -116, -1613],
  [3442, -117, -1609],
  [3487, -117, -1604],
  [3518, -117, -1609],
  [3546, -117, -1594],
  [3566, -117, -1567],
  [3581, -117, -1550],
];
export const tracks = [glacier, pine, lakes].map(route);
const grid = new Map();
const key = (x, z) => Math.floor(x / 8) * 8192 + Math.floor(z / 8);
for (const { stations } of tracks)
  for (const p of stations) {
    const id = key(p.x, p.z);
    if (!grid.has(id)) grid.set(id, []);
    grid.get(id).push(p);
  }
export function nearest(x, z, r = 8) {
  if (
    !(x > -2248 && x < -1522 && z > 879 && z < 1048) &&
    !(x > 795 && x < 1101 && z > 21 && z < 205) &&
    !(x > 2312 && x < 3612 && z > -1789 && z < -1525)
  )
    return null;
  let q = null,
    d2 = r * r;
  const id = key(x, z);
  const range = Math.ceil(r / 8);
  for (let i = -range; i <= range; i++)
    for (let j = -range; j <= range; j++) {
      const items = grid.get(id + i * 8192 + j);
      if (!items) continue;
      for (const p of items) {
        const dd = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (dd < d2) {
          q = p;
          d2 = dd;
        }
      }
    }
  return q ? { p: q, d: Math.sqrt(d2) } : null;
}
export function walkwayHeight(x, z) {
  const hit = nearest(x, z, 2.01);
  return hit && hit.d <= hit.p.w ? hit.p.y : null;
}
