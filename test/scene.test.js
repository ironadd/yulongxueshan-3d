import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { createHeight } from '../src/height.js';
import { tracks, walkwayHeight } from '../src/paths.js';
import { sideStep, waypoints } from '../src/itinerary.js';
import { createCanvas } from '@napi-rs/canvas';
import { addFlora } from '../src/flora.js';
globalThis.document = { createElement: () => createCanvas(1, 1) };
import { buildLandmarks } from '../src/landmarks.js';
import { buildTerrain, levelAt } from '../src/terrain.js';
import { navigation } from '../src/navigation.js';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url));
const dem = read('public/terrain.bin');
const data = dem.buffer.slice(dem.byteOffset, dem.byteOffset + dem.length);
const { height, raw } = createHeight(data);
const scene = new T.Scene(),
  season = { value: 0 };
const site = buildLandmarks({
  scene,
  height,

  sunDir: new T.Vector3(0, 1, 0),
  skyColor: new T.Color(),
  season,
});
addFlora(scene, height);
const nav = navigation({ ...site, height });
test('Terrain dimensions, vertical datum and truncated file handling', () => {
  assert.equal(dem.length, 1537 * 1537 * 2);
  assert.throws(() => createHeight(data.slice(2)));
  assert.ok(Math.abs(raw(0, 0) - 373.25) < 4);
  assert.ok(height(2750, -1644) < -101);
});

test('Each of the twenty-two stops has a distinct view and can be reached from all other stops', () => {
  assert.equal(new Set(site.views.map((v) => v.id)).size, 22);
  const p = new T.Vector3(),
    prev = p.clone();
  let maxStep = 0;
  for (const aspect of [16 / 9, 9 / 20]) {
    const points = site.views.map((v) => {
      const camera = new T.Vector3(...v.eye),
        aim = new T.Vector3(...v.target);
      assert.ok(camera.distanceTo(aim) > 2);
      if (aspect < 0.95 && v.wide) {
        camera
          .sub(aim)
          .multiplyScalar(Math.min(1.65, (0.95 / aspect) ** 0.73))
          .add(aim);
      }
      if (aspect > 1)
        assert.ok(camera.y + 0.03 >= nav.clearance(camera.x, camera.z), v.name + ' is obstructed');
      return nav.raise(camera);
    });
    for (const from of points)
      for (const to of points) {
        if (from === to) continue;
        const glide = nav.fly(from, to);
        assert.ok(glide(0, p).distanceTo(from) < 0.001);
        for (let k = 0; k <= 500; k++) {
          prev.copy(p);
          glide(k / 500, p);
          assert.ok(p.y >= nav.clearance(p.x, p.z));
          maxStep = Math.max(maxStep, p.distanceTo(prev) / Math.max(25, from.distanceTo(to)));
        }
        assert.ok(p.distanceTo(to) < 0.001);
      }
  }
  console.info('924 routes, peak relative step', maxStep.toFixed(5));
  assert.ok(maxStep < 0.05);
});

test('Three walks and the virtual aerial excursion clear the ground and all known obstacles at 5 cm intervals', () => {
  assert.equal(site.trails.length, 4);
  for (const { walk, name, airborne } of site.trails) {
    const route = navigation({ ...site, height, walk });
    let minimum = Infinity;
    assert.ok(route.length > 40);
    assert.ok(route.footing(0).distanceTo(new T.Vector3(...walk[0])) < 0.001);
    assert.ok(route.footing(route.length).distanceTo(new T.Vector3(...walk.at(-1))) < 0.001);
    for (let n = 0; n <= Math.ceil(route.length * 20); n++) {
      const { x, y, z } = route.footing(n / 20);
      minimum = Math.min(minimum, y + 1.68 - route.clearance(x, z));
      assert.ok(y + 1.68 > height(x, z) + 0.68, 'eye below ground');
      const surface = walkwayHeight(x, z);
      if (airborne) assert.ok(y > height(x, z) + 8, 'Aerial camera meets terrain');
      else assert.ok(surface != null && Math.abs(surface - y) <= 0.24, 'Missing footpath');
    }
    console.info(name, route.length.toFixed(2), 'm. Margin', minimum.toFixed(3), 'm');
    assert.ok(minimum >= -0.001);
  }
});

test('Both ends, intermediate waypoints and the two glacier platforms are present', () => {
  for (const trail of site.trails) {
    const markers = waypoints(trail);
    assert.equal(markers.length, trail.stops.length);
    assert.equal(markers[0].t, 0);
    assert.equal(markers.at(-1).t, 1);
    assert.ok(markers.every((p, i) => !i || p.t > markers[i - 1].t));
  }
  assert.equal(tracks[0].walk[0][1], 1506);
  assert.equal(tracks[0].walk.at(-1)[1], 1680);
  assert.equal(height(-3795, 1732), 2596);
  assert.ok(Math.abs(raw(-1516, 1021) - 1506) < 5);
  assert.ok(site.ropeway.margin > 8.55);
});

test('All mesh attributes and triangle indices are valid', () => {
  const stats = buildTerrain({
    scene,
    height,
    raw,
    stone: new T.Texture(),
    season,
    shade: new T.Texture(),
    lightMask: { value: new T.Vector3(1, 0, 0) },
  });
  assert.ok(stats.triangles >= 500000);
  let total = 0;
  scene.traverse((obj) => {
    if (!obj.isMesh) return;
    const { attributes, index } = obj.geometry;
    for (const item of Object.values(attributes)) {
      if (!item.array.every(Number.isFinite)) assert.fail(obj.name + ' has non-finite geometry');
    }
    if (attributes.color && !attributes.color.normalized) {
      assert.ok(
        attributes.color.array.every((c) => c >= 0 && c <= 1),
        obj.name + ' color exceeds glTF range',
      );
    }
    if (index) {
      const len = attributes.position.count;
      if (!index.array.every((k) => k < len)) assert.fail(obj.name + ' index out of bounds');
    }
    const n = index?.count ?? attributes.position.count;
    assert.equal(n % 3, 0);
    total += (n / 3) * (obj.isInstancedMesh ? obj.count : 1);
  });
  console.info('Terrain and landmarks', total, 'triangles');
  assert.ok(total > stats.triangles);
});

// Compare the physical meshes (including real foliage instance matrices)
// with a standing walker at both lateral limits and on the centre line.
test('No obstruction at eye, chest or knee height on any walk', () => {
  const cells = new Map(),
    key = (x, z) => Math.floor(x / 2) + 8192 * Math.floor(z / 2);
  let count = 0;
  for (const trail of site.trails) {
    const nav = navigation({ ...site, height, walk: trail.walk });
    for (let i = 0; i <= Math.ceil(nav.length * 5); i++)
      for (const side of [-0.68, 0, 0.68]) {
        const foot = nav.footing(i / 5);
        sideStep(nav, i / 5, side, foot);
        const k = key(foot.x, foot.z);
        if (!cells.has(k)) cells.set(k, []);
        for (const h of [0.62, 1.13, 1.68]) {
          cells.get(k).push(new T.Vector3(foot.x, foot.y + h, foot.z));
          count++;
        }
      }
  }
  const tri = new T.Triangle(),
    temp = new T.Vector3(),
    world = new T.Matrix4(),
    local = new T.Matrix4();
  const { a, b, c } = tri,
    errors = new Map(),
    margin = 0.273;
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh || o.userData.spacing > 2) return;
    const geo = o.geometry,
      p = geo.attributes.position,
      index = geo.index?.array;
    for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
      world.copy(o.matrixWorld);
      if (o.isInstancedMesh) {
        o.getMatrixAt(i, local);
        world.multiply(local);
      }
      for (let j = 0; j < (index?.length ?? p.count); j += 3) {
        a.fromBufferAttribute(p, index ? index[j] : j).applyMatrix4(world);
        b.fromBufferAttribute(p, index ? index[j + 1] : j + 1).applyMatrix4(world);
        c.fromBufferAttribute(p, index ? index[j + 2] : j + 2).applyMatrix4(world);
        const x0 = Math.floor((Math.min(a.x, b.x, c.x) - margin) / 2),
          x1 = Math.floor((Math.max(a.x, b.x, c.x) + margin) / 2);
        const z0 = Math.floor((Math.min(a.z, b.z, c.z) - margin) / 2),
          z1 = Math.floor((Math.max(a.z, b.z, c.z) + margin) / 2);
        const y0 = Math.min(a.y, b.y, c.y) - margin,
          y1 = Math.max(a.y, b.y, c.y) + margin;
        for (let x = x0; x <= x1; x++)
          for (let z = z0; z <= z1; z++) {
            const points = cells.get(x + 8192 * z);
            if (!points) continue;
            for (const q of points) {
              if (q.y < y0 || q.y > y1) continue;
              const d = tri.closestPointToPoint(q, temp).distanceTo(q);
              if (d < margin)
                errors.set(
                  o.name,
                  q.toArray().map((n) => n.toFixed(2)),
                );
            }
          }
      }
    }
  });
  console.log(count, 'body samples', errors);
  assert.equal(errors.size, 0);
});

test('Talus and vegetation roots intersect their rendered ground triangles', () => {
  const m = new T.Matrix4();
  let count = 0;
  scene.traverse((o) => {
    if (!(o.userData.grounded || o.userData.flora)) return;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m);
      const x = m.elements[12],
        y = m.elements[13],
        z = m.elements[14];
      assert.ok(y < levelAt(x, z, height), o.name + ' floats above terrain');
      count++;
    }
  });
  assert.ok(count > 17000);
  console.info(count, 'roots and embedded stones');
});

test('Both ropes clear the actual terrain triangles along all spans', () => {
  const { cable } = site.ropeway;
  let min = Infinity;
  for (let j = 0; j <= 12000; j++)
    for (const s of [-1, 1]) {
      const [x, y, z] = cable(j / 12000, s);
      min = Math.min(min, y - levelAt(x, z, height));
    }
  console.log('Cable clearance in model', min.toFixed(3), 'm');
  assert.ok(min > 7.45);
  const cars = scene.children.filter((v) => v.name.startsWith('冰川公园大索道 · 吊厢 '));
  assert.equal(cars.length, 50);
  const x = cars[0].position.x;
  site.update(1, new T.PerspectiveCamera(), 'night');
  assert.ok(Math.abs(cars[0].position.x - x) > 3.5);
  site.update(0, new T.PerspectiveCamera(), 'day');
  assert.ok(Math.abs(cars[0].position.x - x) < 0.01);
});
