import * as T from 'three';
// A solid cluster of lobed crowns for ray tracing. In path tracers, distant
// alpha cards accumulate opacity at their crossing planes.
export function canopy(seed, conifer = false) {
  const g = new T.BufferGeometry(),
    p = [],
    rgba = [],
    indices = [];
  const r = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  function lobe(x, y, z, w, h, n) {
    const base = p.length / 3;
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < n; i++) {
        const t = ((i + 0.32 * j + r() * 0.16) * Math.PI * 2) / n;
        const d = w * (0.67 + r() * 0.49) * [0.61, 1, conifer ? 0.45 : 0.71][j];
        const light = [0.23, 0.75, 1.22][j] * (0.64 + 0.52 * r());
        rgba.push(light * 1.03, light, light * 0.81);
        p.push(
          x + d * Math.sin(t),
          y + h * ([-0.41, -0.09, 0.29][j] + 0.23 * (r() - 0.5)),
          z + d * Math.cos(t),
        );
        if (j > 0) {
          const a = base + (j - 1) * n + i,
            b = base + (j - 1) * n + ((i + 1) % n);
          indices.push(a, b, a + n, b, b + n, a + n);
        }
      }
    const top = p.length / 3;
    p.push(x + w * 0.085, y + h * 0.5, z, x, y - h * 0.55, z);
    rgba.push(1.41, 1.39, 1.03, 0.2, 0.22, 0.17);
    for (let i = 0; i < n; i++)
      indices.push(
        base + n * 2 + i,
        base + n * 2 + ((i + 1) % n),
        top,
        base + ((i + 1) % n),
        base + i,
        top + 1,
      );
  }
  // A woody central leader + staggered whorls. Ring widths decrease toward
  // the tip, with darker undersides for ambient occlusion between branches.
  if (conifer) {
    lobe(0, 0.42, 0, 0.022, 0.92, 4);
    for (let j = 0; j < 6; j++) {
      const base = p.length / 3;
      const h = 0.212 + j * 0.125,
        w = 0.212 - 0.026 * j;
      const twist = j * 2.4;
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6 + twist + 0.14 * r(),
          k = i % 2 === 0 ? 1 : 0.61;
        const l = (0.68 + 0.39 * r()) * k * w;
        p.push(l * Math.cos(a), h + 0.072 * r() - 0.04 * k, l * Math.sin(a));
        const light = 0.41 + r() * 0.42;
        rgba.push(light * 0.85, light, light * 0.89);
      }
      p.push(0.015, h + 0.221 - j * 0.009, 0.01, 0, h - 0.035, 0);
      rgba.push(0.9, 1, 0.8, 0.14, 0.17, 0.15);
      for (let i = 0; i < 12; i++) {
        const a = base + i,
          b = base + ((i + 1) % 12);
        indices.push(a, base + 12, b, b, base + 13, a);
      }
    }
  } else {
    lobe(0, 0.295, 0, 0.032, 0.68, 5);
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        s = 0.226 - i * 0.023;
      lobe(
        s * Math.cos(a),
        0.39 + i * 0.061 + 0.05 * r(),
        s * Math.sin(a),
        0.159 + r() * 0.052,
        0.286 + r() * 0.094,
        4,
      );
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute(
    'color',
    new T.Float32BufferAttribute(
      rgba.map((c) => Math.min(1, c)),
      3,
    ),
  );
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
export function crownMaterial() {
  return new T.MeshStandardMaterial({ name: '林冠', vertexColors: true, roughness: 0.9 });
}
