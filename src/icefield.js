import * as T from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { seedRandom, noise, clamp, smooth } from './height.js';
import { nearest } from './paths.js';
import { levelAt } from './terrain.js';

// A thin layer of compacted snow catches on the upper surfaces. Down-slope
// facets retain the darker appearance of exposed limestone.
function shard(seed) {
  const shape = new T.IcosahedronGeometry(1, 1);
  shape.deleteAttribute('normal');
  shape.deleteAttribute('uv');
  const geo = mergeVertices(shape),
    p = geo.attributes.position;
  const uv = new T.BufferAttribute(new Float32Array(2 * p.count), 2);
  const rgb = new T.BufferAttribute(new Float32Array(3 * p.count), 3);
  const random = seedRandom(seed),
    t = 0.77;
  const rough = (v) => Math.sign(v) * Math.abs(v) ** t;
  const tone = new T.Color(),
    white = new T.Color(0.97, 0.983, 0.996);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const k = 0.814 + random() * 0.337;
    const frost = smooth(-0.33, 0.564, y + 0.35 * x + 0.105 * z + (random() - 0.5) * 0.35);
    p.setXYZ(i, rough(x) * k + y * 0.212, rough(y) * k - 0.193 * x + 0.095 * z, rough(z) * k + 0.168 * y);
    uv.setXY(i, x * 0.463 + 0.21 * z + 0.087 * y, 0.529 * y - 0.197 * z);
    tone
      .setRGB(0.18, 0.161, 0.139)
      .multiplyScalar(0.69 + 0.68 * random())
      .lerp(white, frost);
    rgb.setXYZ(i, tone.r, tone.g, tone.b);
  }
  geo.setAttribute('uv', uv);
  geo.setAttribute('color', rgb);
  geo.computeVertexNormals();
  return geo;
}
export function icefield(scene, m, height) {
  const rng = seedRandom(78212),
    d = new T.Object3D();
  const groups = new Map();
  const rock = m.rock.clone();
  rock.name = '冰碛 · 雪帽灰岩';
  rock.color.setHex(0xffffff);
  rock.vertexColors = true;

  const shapes = Array.from({ length: 8 }, (_, i) => shard(5583 + i * 79));
  function place(x, z, sx, sy, sz, tilt) {
    const radius = Math.max(sx, sy, sz);
    if (nearest(x, z, 2.64 + Math.min(radius * 1.65, 18))) return;
    if (
      (x > -1584 && x < -1458 && Math.abs(z - 1010) < 39) ||
      (x < -2197 && x > -2258 && Math.abs(z - 1018) < 24)
    )
      return;
    const shape = Math.floor(8 * rng());
    const key = [Math.floor(x / 360), Math.floor(z / 360), shape].join('.');

    const base = levelAt(x, z, height);
    if (Math.hypot(levelAt(x + 3, z, height) - base, levelAt(x, z + 3, height) - base) > 3.7) return;

    const y = base - 0.293 * sy;
    d.position.set(x, y, z);
    d.rotation.set((rng() - 0.5) * 0.22, tilt, (rng() - 0.51) * 0.468, 'YXZ');
    d.scale.set(sx, sy, sz);
    d.updateMatrix();
    if (!groups.has(key)) groups.set(key, { shape, items: [] });
    groups.get(key).items.push(d.matrix.clone());
  }
  for (let i = 0; i < 1870; i++) {
    const x = -1470 - 904 * rng(),
      z = 681 + 634 * rng();
    const c = noise(x * 0.019, z * 0.018);
    if (c < -0.267) continue;
    const r = (0.396 + rng() ** 2.91 * 5.82) * (0.79 + c * 0.647);
    place(x, z, 1.14 * r, r * (0.47 + 0.71 * rng()), r * 1.52, rng() * 0.89 - 0.36);
  }
  glacierTongue(scene, m, height);
  for (const [k, { shape, items }] of groups) {
    const mesh = new T.InstancedMesh(shapes[shape], rock, items.length);
    mesh.name = '冰碛 · 雪面灰岩 ' + k;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.grounded = true;
    items.forEach((entry, i) => mesh.setMatrixAt(i, entry));
    scene.add(mesh);
  }
}

// A continuous ice tongue is folded into transverse bands. The toe and all
// four edges taper beneath the underlying surface so no cut edge is visible.
function glacierTongue(scene, m, height) {
  const coords = [],
    colors = [],
    uv = [],
    faces = [];
  const n = 367,
    lanes = 145;
  const tint = new T.Color(),
    snow = new T.Color(0.803, 0.862, 0.911),
    cleft = new T.Color(0.085, 0.288, 0.438);
  for (let i = 0; i <= n; i++) {
    const u = i / n,
      half = 41 + 87 * smooth(0.0, 0.79, u);
    for (let j = 0; j <= lanes; j++) {
      const v = (2 * j) / lanes - 1;
      const x = -2311 - 485 * u - 57 * v * v;
      const z = 1017 + v * half + 17 * Math.sin(u * 6.43) + 1.8 * noise(x * 0.075, v * 0.84);
      const corrugation = 4.19 * noise(x * 0.033, z * 0.027) + 1.35 * noise(x * 0.096, z * 0.089);
      const flow = x + v * v * 73 - 12 * Math.cos(z * 0.028) + corrugation;
      const crack = Math.abs(noise(flow * 0.085, z * 0.031) + 0.162 * noise(flow * 0.179, z * 0.181));
      const shear = Math.abs(
        Math.sin(0.149 * flow + 0.213 * Math.sin(0.207 * z) + 0.26 * noise(x * 0.071, z * 0.157)),
      );
      const slit = Math.max(
        (1 - smooth(0.013, 0.392, crack)) * smooth(-0.65, 0.16, noise(x * 0.028, z * 0.047)),
        1 - smooth(0.021, 0.482, shear),
      );
      const flank = 0.51 + 0.49 * smooth(0, 0.67, Math.abs(noise(x * 0.025, z * 0.018)));
      const ruffle = 1.31 * noise(x * 0.093, z * 0.053) + 0.95 * noise(x * 0.189, z * 0.082);
      const body = 5.7 + 10.29 * u + ruffle + 0.39 * corrugation;
      const cut = slit * flank * (4.24 + 10.21 * u);
      const taper = Math.min(smooth(0, 0.039, u), 1 - smooth(0.92, 1, u), 1 - smooth(0.816, 1, Math.abs(v)));
      const base = levelAt(x, z, height);
      const y = base - 2.16 + taper * Math.max(1.68, body - cut);
      tint.copy(snow).lerp(cleft, clamp(slit * flank * 1.57 + 0.096 * ruffle));
      tint.multiplyScalar(0.843 + 0.043 * corrugation + 0.086 * noise(x * 0.096, z * 0.089));
      const k = coords.length / 3;
      coords.push(x, y, z);
      colors.push(clamp(tint.r), clamp(tint.g), clamp(tint.b));
      uv.push(x * 0.145 + y * 0.036, z * 0.1 + y * 0.12);
      if (i && j) faces.push(k - lanes - 2, k - 1, k, k - lanes - 2, k, k - lanes - 1);
    }
  }
  const geo = new T.BufferGeometry();
  for (const [key, v, size] of [
    ['position', coords, 3],
    ['color', colors, 3],
    ['uv', uv, 2],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(v, size));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const mat = m.snow.clone();
  mat.map = null;
  mat.vertexColors = true;
  mat.name = '冰川 · 冰舌与横裂隙';
  mat.roughness = 0.483;
  mat.bumpScale = 0.056;
  const mesh = new T.Mesh(geo, mat);
  mesh.name = '白水一号冰川 · 冰舌与横裂隙';
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
}
