import * as T from 'three';
import { river, falls, island, noise, seedRandom, smooth, clamp } from './height.js';
import { nearest } from './paths.js';
import { levelAt } from './terrain.js';

// Vertex colour stores broad optical depth, pale gravel shelves and algal
// patches for interchange. Wind ripples are added only in the live renderer.
export function watershed(scene, g, m, height) {
  const clock = { value: 0 },
    random = seedRandom(39091);
  const water = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.197, metalness: 0.172 });
  water.name = '蓝月谷 · 冰川融水';
  water.onBeforeCompile = (shader) => {
    shader.uniforms.eddyTime = clock;
    shader.vertexShader =
      'varying vec3 stream;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nstream=position;');
    shader.fragmentShader =
      'varying vec3 stream; uniform float eddyTime;\n' +
      shader.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          `
     #include <normal_fragment_maps>
     vec2 v=stream.xz;
     float rippleA=sin(7.12*v.x+3.9*v.y+eddyTime*2.8+.91*sin(v.y*6.));
     float rippleB=sin(v.y*17.-v.x*3.8-eddyTime*4.4+sin(v.x*2.28));
     vec3 slope=vec3(.023*rippleA,.004,.021*rippleB);
     normal=normalize(normal+mat3(viewMatrix)*slope);
    `,
        )
        .replace(
          '#include <color_fragment>',
          `
     #include <color_fragment>
     float f=sin(7.63*stream.x+4.3*stream.z-eddyTime*2.83+.71*sin(1.94*stream.x));
     float f2=cos(12.72*stream.z-3.32*stream.x-eddyTime*4.09+.69*sin(1.49*stream.z));
     diffuseColor.rgb*=.992+.039*f+.024*f2;
    `,
        );
  };
  const glacial = new T.Color(),
    shallows = new T.Color(0.457, 0.68, 0.633),
    bottom = new T.Color(0.653, 0.717, 0.63),
    deep = new T.Color(),
    white = new T.Color(0.741, 0.895, 0.94);
  const positions = [],
    colors = [],
    indices = [];
  const width = 79;
  // A terrace curves with the stream. Adjacent sheets share a common
  // coordinate transform so the individual shelves and water agree.
  function bank(x, v) {
    const banked = 1 - smooth(0.73, 1, Math.abs(v));
    return (
      x +
      banked *
        (x < 2571
          ? 5.35 * (1 - v * v) + 2.96 * noise(x * 0.021, v * 4.5) + 0.8 * noise(v * 18, 6)
          : 1.28 * (1 - v * v) + 0.83 * noise(x * 0.012, v * 5))
    );
  }
  for (let i = 0; i <= 1418; i++) {
    const x = 2260 + i;
    const { y, z, w } = river(x);
    deep.setHex(
      x < 2562 ? 0x629d9a : x < 2945 ? 0x059fc7 : x < 3143 ? 0x30abc4 : x < 3374 ? 0x218ea8 : 0x309f9d,
    );
    for (let j = 0; j <= width; j++) {
      const v = (2 * j) / width - 1,
        a = z + v * (w + 1.3);
      const depth = Math.min(w - Math.abs(a - z), -island(x, a)) + 0.66 * noise(x * 0.25, a * 0.28);
      const ripple = noise(x * 1.54, a * 0.96) * 0.016 + noise(x * 0.463, a * 0.318) * 0.011;
      const grad = Math.abs(river(x + 0.58).y - river(x - 0.58).y);
      const stain =
        0.135 * noise(x * 0.039, a * 0.05) +
        0.123 * noise(x * 0.22, a * 0.27) +
        0.04 * noise(x * 0.691, a * 0.74);
      const shallow = 1 - smooth(0.316, Math.min(24, w * 0.5), depth + stain * 16);
      glacial
        .copy(deep)
        .lerp(shallows, shallow * 0.955)
        .lerp(bottom, 1 - smooth(0.21, 5.64, depth));
      glacial.multiplyScalar(0.87 + stain * 1.37 + 0.063 * noise(x * 0.53, a * 0.49));
      if (grad > 0.05) {
        const line = noise(x * 0.12, a * 0.548) + 0.28 * noise(x * 0.722, a * 1.07);
        glacial.lerp(white, clamp(grad * 0.7 + 0.48 * line, 0.039, 0.836));
      }
      const k = positions.length / 3;
      positions.push(bank(x, v), y + ripple * (1 + 18 * grad), a);
      colors.push(glacial.r, glacial.g, glacial.b);
      if (i && j) indices.push(k - width - 2, k - width - 1, k, k - width - 2, k, k - 1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const lake = new T.Mesh(geo, water);
  lake.receiveShadow = true;
  lake.name = '白水河 · 玉液湖、镜潭湖、蓝月湖与听涛湖';
  scene.add(lake);
  const foam = m.snow.clone();
  foam.map = null;
  foam.bumpMap = null;
  foam.name = '瀑花';
  foam.roughness = 0.47;
  foam.side = T.DoubleSide;
  const pale = m.snow.clone();
  pale.color.setHex(0xfff7e4);
  pale.name = '浅滩 · 乳白石灰岩';
  const { at, box, oval, tube, panel, pillar, flush } = g;
  // Low pale steps above the first pool. Each shallow shelf has its own
  // uneven stone edge, channel notches and foam over the downstream lip.
  const tumbles = [...falls];
  for (let i = 0; i < 26; i++) {
    const x = 2552.18 - 10 * i;
    tumbles.push([x, x + 4.36, river(x).y, river(x + 4.36).y]);
  }
  const splashes = [];
  const pebble = new T.IcosahedronGeometry(1, 0);
  pebble.setIndex(Array.from({ length: pebble.attributes.position.count }, (_, i) => i));
  for (const [start, end, high, low] of tumbles) {
    const upper = river(start),
      lower = river(end),
      big = start > 2600;
    for (let i = 0; i < 77; i++) {
      const q = (i / 76 - 0.5) * 1.97;
      const dx = bank(start + 0.81, q),
        z = upper.z + upper.w * q;
      if (nearest(dx, z, 2.92)) continue;
      const ground = levelAt(dx, z, height),
        level = high + noise(start * 0.28, z * 0.44) * 0.32;
      const radius = upper.w / 47;
      const rr = Math.max(0.33, 0.47 * (level - ground) + 0.09);
      if (!big || Math.abs(q) > 0.7)
        oval(
          big ? m.weathered : pale,
          dx,
          level - rr,
          z,
          1.27 + 0.94 * random(),
          rr,
          radius * 1.73,
          random() * 0.17,
          7,
          5,
        );
    }
    if (!big)
      g.sheet(pale, 48, 5, (u, v) => {
        const q = 2 * u - 1;
        const x = bank(start + 0.52 + v * 1.3, q),
          z = upper.z + upper.w * q;
        const h = 0.13 * noise(z * 0.43, start * 0.32) + 0.24 * Math.sin(3.22 * v) - 0.241 * v;
        return [x, high + h, z];
      });
    for (let i = 0; i < (big ? 287 : 42); i++) {
      const k = (2 * random() - 1) * 0.997,
        rr = big ? 0.5 + random() ** 2 * 2.63 : 0.42 + random() * 1.41;
      const x = start + (end - start) * random() ** 1.24,
        r = river(x),
        z = r.z + k * r.w;
      const qx = bank(x, k);
      if (nearest(qx, z, rr + 2.26)) continue;
      const level = levelAt(qx, z, height);
      if (big && Math.abs(k) < 0.77 && random() > 0.219) continue;
      if (!big && random() > 0.29) continue;
      const top = r.y + (big ? 0.273 : 0.163) * rr;
      const ry = big ? 1.08 * rr : 0.414 * rr;
      const mat = big ? (i % 3 ? m.edge : m.weathered) : pale;
      oval(mat, qx, top - ry, z, rr * 1.32, ry, rr * 1.29, (random() - 0.5) * 0.239, 7, 5);
      if (top - ry > level) box(mat, qx, (top - ry + level) * 0.5, z, rr, top - ry - level + 0.21, rr);
    }
    for (let k = -1; k < 1; k += big ? 0.051 : 0.093) {
      const a = k + (random() - 0.5) * 0.043;
      if (Math.abs(a) > 0.95 || noise(start * 0.49, k * 6) < -0.48) continue;
      const w = big ? 0.14 + random() * 1.23 : 0.09 + random() * 0.31;
      const sign = random() - 0.5;
      const length = end - start;
      const n = big ? 14 : 6;
      const tail = 0.51 + random() * 0.547;
      g.sheet(foam, 2, n, (u, v) => {
        const x = start + v * length * tail;
        const r = river(x);
        const z =
          r.z +
          (u - 0.5) * w * (0.32 + v * 0.79 + 0.31 * Math.sin(v * 12)) +
          a * r.w +
          sign * Math.sin(v * 2.84);
        return [bank(x, a), r.y + 0.102 + 0.259 * noise(x * 0.55, z * 1.05), z];
      });
      const x = bank(end + 0.49 * random(), a),
        z = lower.z + a * lower.w;
      if (big && Math.abs(a) < 0.87) splashes.push([x, low + 0.19, z]);
      for (let j = 0; j < (big ? 10 : 3); j++) {
        const sx = x + random() * (big ? 4.06 : 1.46),
          sz = z + (random() - 0.5) * 1.39;
        const radius = 0.18 + random() * 0.61;
        g.add(foam, pebble, sx, low - 0.014, sz, radius, 0.026 + random() * 0.096, radius * 0.57);
      }
    }
  }
  flush('白水台与叠瀑');
  // A small rocky foreshore and the name stone beside the timber walkway.
  const x = 2666,
    z = -1747,
    y = levelAt(x, z, height);
  at(x, y, z, 0, () => {
    const stone = new T.DodecahedronGeometry(1, 1),
      p = stone.attributes.position;
    for (let i = 0; i < p.count; i++)
      p.setXYZ(i, p.getX(i) - 0.068 * p.getY(i), p.getY(i) + 0.128 * p.getX(i), Math.min(0.566, p.getZ(i)));
    stone.setIndex(Array.from({ length: p.count }, (_, i) => i));
    stone.computeVertexNormals();
    g.add(m.rock, stone, 0, 1.19, 0, 3.27, 2.28, 2.87);
    panel(m.lettering('蓝月谷', 'blue'), -0.02, 1.7, 1.643, 3.57, 1.33);
  });
  flush('蓝月谷 · 题石');
  // The spray is a separate low-poly particle batch. The GLB stores a
  // representative instant while WebGL advances each ballistic arc.
  const bits = [],
    matrix = new T.Object3D();
  for (const origin of splashes)
    for (let i = 0; i < 21; i++) {
      const r = 0.025 + random() ** 2 * 0.114;
      bits.push({ origin, r, k: random(), v: 1.13 + random() * 3.41, t: (random() - 0.5) * 1.72 });
    }
  const mesh = new T.InstancedMesh(pebble, foam, bits.length);
  mesh.name = '玉液湖 · 水雾';
  mesh.userData.spray = true;
  scene.add(mesh);
  function update(t, camera) {
    clock.value = t;
    if (camera && camera.position.x < 2050) return;
    for (let i = 0; i < bits.length; i++) {
      const {
        origin: [x, y, z],
        r,
        k,
        v,
        t: side,
      } = bits[i];
      const s = (k + t * (1.64 - 0.19 * v)) % 1;
      matrix.position.set(x + v * s, y + 0.8 * v * s * (1 - s), z + side * s);
      matrix.scale.set(r, r * 1.169, r);
      matrix.updateMatrix();
      mesh.setMatrixAt(i, matrix.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return update;
}
