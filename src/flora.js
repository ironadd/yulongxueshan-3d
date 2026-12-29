import { canopy, crownMaterial } from './canopy.js';
import { nearest } from './paths.js';
import { river, island } from './height.js';
import { cableDistance } from './ropeway.js';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { levelAt } from './terrain.js';
import { seedRandom, noise } from './height.js';

// Branches are drawn once onto transparent cards. No photographic cutouts.
function needles(pine, random) {
  if (typeof document === 'undefined') return null;
  const image = document.createElement('canvas');
  image.width = 512;
  image.height = 768;
  const ctx = image.getContext('2d');
  ctx.translate(256, 768);
  ctx.scale(pine ? 0.85 : 0.57, pine ? 0.97 : 0.92);
  ctx.translate(-256, -768);
  function line(x, y, X, Y, width, c) {
    ctx.strokeStyle = c;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(X, Y);
    ctx.stroke();
  }
  function tuft(x, y, r, light) {
    ctx.fillStyle = light ? '#f0f2c7' : '#aaaf98';
    ctx.beginPath();
    for (let q = 0; q < 13; q++) {
      const a = (6.283 * q) / 13,
        v = (0.55 + 0.65 * random()) * r;
      ctx.lineTo(x + v * Math.cos(a), y + v * 0.76 * Math.sin(a));
    }
    ctx.closePath();
    ctx.fill();
  }
  line(256, 768, 256, 60, 8, '#595349');
  if (pine) {
    for (let j = 0; j < 83; j++) {
      const sign = j % 2 ? 1 : -1,
        y = 640 - 7.42 * j,
        width = (0.42 + 0.56 * random()) * (18 + y * 0.356);
      const end = y + width * (random() * 0.23 - 0.075);
      line(256, y, 256 + sign * width, end, 3, '#635c4f');
      for (let b = 0; b < 26; b++) {
        const p = b / 26,
          x = 256 + p * width * sign,
          Y = y + p * (end - y);
        const run = sign * (0.9 - p * 0.38) * width * 0.35 * random();
        const rise = (random() - 0.73) * width * 0.32 - 8;
        line(x, Y, x + run, Y + rise, 2, '#989884');
        for (let k = 0; k < 7; k++)
          tuft(x + (run * k) / 7, Y + (rise * k) / 7, (3 + random() * 8) * (0.48 + y / 960), b > 14);
      }
    }
  } else {
    function branch(x, y, angle, len, r) {
      const X = x + Math.sin(angle) * len,
        Y = y - Math.cos(angle) * len;
      line(x, y, X, Y, r * 1.18, '#605749');
      if (r <= 1) {
        for (let q = 0; q < 13; q++)
          tuft(
            X + (random() - 0.5) * 54,
            Y + (random() - 0.5) * 40,
            5 + random() * 10,
            Y < 410 && q > 9,
          );
        return;
      }
      for (let k = -1; k < 2; k++)
        branch(
          X,
          Y,
          angle + k * 0.53 + random() * 0.48 - 0.24,
          len * (0.55 + 0.26 * random()),
          r - 1,
        );
    }
    for (let i = 0; i < 7; i++)
      branch(256, 630 - i * 31, (random() - 0.5) * 1.75, 101 + random() * 26, 5);
  }
  const tex = new T.CanvasTexture(image);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function prototype(pine) {
  const planes = [];
  for (let i = 0; i < 3; i++) {
    const geo = new T.PlaneGeometry(pine ? 0.82 : 1.25, 1)
      .translate(0, 0.5, 0)
      .rotateY((i * 2 * Math.PI) / 3);
    for (let j = 0; j < 4; j++) geo.attributes.normal.setXYZ(j, 0, 0.98, 0.16);
    planes.push(geo);
  }
  return mergeGeometries(planes);
}
export function addFlora(scene, height) {
  const random = seedRandom(248132),
    matrix = new T.Matrix4(),
    v = new T.Vector3();
  const pine = new T.MeshLambertMaterial({
    map: needles(true, random),
    side: T.DoubleSide,
    alphaTest: 0.42,
  });
  const fir = new T.MeshLambertMaterial({
    map: needles(false, random),
    side: T.DoubleSide,
    alphaTest: 0.43,
  });
  // Two-sided foliage is lit by the canopy normal on both faces.
  for (const material of [pine, fir])
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal=normalize(mat3(viewMatrix)*vec3(.12,1.,.16));',
      );
    };
  const shapes = [
    prototype(true),
    prototype(false),
    new T.IcosahedronGeometry(1, 1),
    new T.IcosahedronGeometry(1, 0),
    canopy(120855, true),
    canopy(43484),
  ];
  const rock = new T.MeshStandardMaterial({ roughness: 0.93, flatShading: true });
  const materials = [pine, fir, rock, rock, crownMaterial(), crownMaterial()];
  const piles = new Map();
  const add = (type, x, y, z, w, h, d, color) => {
    if (
      type < 2 &&
      (nearest(x, z, 15) ||
        Math.hypot(x - 932, z - 113) < 55 ||
        (x > 2460 && x < 3630 && z > -1740 && z < -1505 && random() < 0.426))
    ) {
      type += 4;
      color.multiplyScalar(0.78);
    }
    const key = [type, Math.floor(x / 600), Math.floor(z / 600)].join('.');
    if (!piles.has(key)) piles.set(key, { type, items: [] });
    matrix.makeRotationY(6.283 * random());
    if (type === 2 || type === 3)
      matrix.multiply(new T.Matrix4().makeRotationX((random() - 0.5) * 0.4));
    matrix.scale(v.set(w, h, d));
    matrix.setPosition(x, y, z);
    piles.get(key).items.push([matrix.clone(), color]);
  };

  // High conifers occupy the upper forest. Deciduous trees break up the
  // evergreen line beside the four pools and their pale mineral shelves.
  for (let i = 0; i < 46600; i++) {
    let x, z;
    if (i < 12500) {
      x = 1972 + random() * 2020;
      z = -2050 + random() * 803;
    } else if (i < 15600) {
      x = 2052 + random() * 1743;
      const c = river(x);
      z = c.z + (random() < 0.5 ? -1 : 1) * (c.w + 2 + random() * 45);
    } else if (i < 23000) {
      x = 382 + random() * 923;
      z = -132 + random() * 516;
    } else if (i < 28400) {
      x = 1993 + random() * 1963;
      z = -2192 + random() * 1044;
    } else {
      x = -674 + random() * 4970;
      z = -3500 + random() * 5850;
    }
    if ((x > 895 && x < 976 && z > 73 && z < 157) || (x < 940 && cableDistance(x, z) < 12)) continue;
    const y = levelAt(x, z, height);
    if (y > 1110 || noise(x * 0.013, z * 0.016) < -0.579) continue;
    const forest = y > 400;
    const near = x > 2250 && x < 3710 && z > -1890 && z < -1398;
    const r = near ? river(x) : null;
    const bank = r ? Math.abs(z - r.z) - r.w : 100;
    if (r && (bank < 1.75 || y < r.y + 0.09)) continue;
    const size =
      (forest ? 7.9 + random() * 11.8 : 5.5 + random() * 10.6) *
      (y > 921 ? 0.68 : 1) *
      (bank < 8 ? 0.63 : 1);
    if (nearest(x, z, size * 0.75 + 2.51)) continue;
    const color = new T.Color().setHSL(
      0.182 + random() * 0.127,
      0.26 + random() * 0.26,
      0.205 + random() * 0.21,
      T.SRGBColorSpace,
    );
    if (near && random() < 0.054) color.setHex(random() < 0.49 ? 0xb19637 : 0x92512c);
    const cone = random() < (forest ? 0.92 : near ? 0.517 : 0.781);
    add(cone ? 0 : 1, x, y - size * 0.168, z, size * 1.19, size, size * 1.14, color);
  }
  for (let i = 0; i < 5400; i++) {
    const alpine = i < 2240,
      station = i >= 2240 && i < 2660;
    const x = alpine
      ? -1510 - random() * 822
      : station
        ? 778 + random() * 346
        : 2321 + random() * 1335;
    const c = river(x);
    const z = alpine
      ? 825 + random() * 307
      : station
        ? 16 + random() * 207
        : c.z + (random() < 0.5 ? -1 : 1) * (c.w + random() * 8 - 3.8);
    const y = levelAt(x, z, height);
    const size = 0.12 + random() ** 2 * (alpine ? 1.41 : 1.27);
    if (nearest(x, z, 2.5 + size * 1.5)) continue;
    if (
      (alpine &&
        ((x > -1574 && Math.abs(z - 1015) < 28) || (x < -2200 && Math.abs(z - 1018) < 21))) ||
      (station && Math.hypot(x - 932, z - 113) < 31)
    )
      continue;
    const stone = alpine || random() < 0.442 || y < c.y;
    const tint = new T.Color().setHSL(
      stone ? 0.091 : 0.165 + random() * 0.171,
      stone ? 0.067 : 0.46,
      stone ? (alpine ? 0.321 + random() * 0.23 : 0.513 + random() * 0.315) : 0.256 + random() * 0.18,
      T.SRGBColorSpace,
    );
    add(stone ? 3 : 1, x, y - size * 0.19, z, size * 1.12, size * (stone ? 0.94 : 1.26), size, tint);
  }
  for (let i = 0; i < 454; i++) {
    const x = 839 + random() * 169,
      z = 45 + random() * 139;
    if (Math.hypot(x - 934, z - 115) < 34 || nearest(x, z, 7.45) || cableDistance(x, z) < 11)
      continue;
    const r = 1.4 + random() ** 2 * 7.7;
    const c = new T.Color().setHSL(
      0.176 + random() * 0.134,
      0.28 + random() * 0.32,
      0.29 + random() * 0.167,
      T.SRGBColorSpace,
    );
    add(i % 3 === 0 ? 4 : 5, x, levelAt(x, z, height) - r * 0.147, z, r, r, r, c);
  }
  for (let i = 0; i < 510; i++) {
    const [cx, cz] = i < 370 ? [2721, -1695] : i < 440 ? [2882, -1636] : [3283, -1569];
    const x = cx + (random() - 0.5) * 33,
      z = cz + (random() - 0.5) * 28;
    if (island(x, z) < 1.3) continue;
    const h = 2.14 + random() ** 2 * 3.68;
    const color = new T.Color().setHSL(
      0.171 + 0.086 * random(),
      0.37 + 0.15 * random(),
      0.264 + 0.183 * random(),
      T.SRGBColorSpace,
    );
    add(5, x, levelAt(x, z, height) - h * 0.24, z, h * 1.45, h, h * 1.45, color);
  }
  for (const [key, { type, items }] of piles) {
    const mesh = new T.InstancedMesh(shapes[type], materials[type], items.length);
    mesh.name = '坡地 ' + key;
    mesh.userData.flora = true;
    items.forEach(([mat, c], i) => {
      mesh.setMatrixAt(i, mat);
      mesh.setColorAt(i, c);
    });
    mesh.computeBoundingSphere();
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    scene.add(mesh);
  }
  return (winter) => {
    const tone = winter ? 0.64 : 0;
    for (const m of materials) m.color.setScalar(1 + tone);
  };
}
