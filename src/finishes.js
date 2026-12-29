import * as T from 'three';
import { clamp, noise, smooth, seedRandom } from './height.js';

// Tile a periodic field across the split faces. Bark has narrow vertical
// fissures while limestone has longer dark drainage marks and quartz grains.
function grain(kind) {
  const n = kind === 'rock' ? 768 : 256;
  const random = seedRandom(11367 + kind.length);
  const pixels = new Uint8Array(n * n * 4);
  function tile(u, v, x, y) {
    const a = u * x,
      b = v * y;
    return (
      ((1 - u) * noise(a, b) + u * noise(a - x, b)) * (1 - v) +
      ((1 - u) * noise(a, b - y) + u * noise(a - x, b - y)) * v
    );
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = x / n,
        v = y / n;
      const low = tile(u, v, 5, 4),
        mid = tile(u, v, 14, 12),
        fine = tile(u, v, 49, 58);
      const speck = random() - 0.5;
      let tone,
        heat = 0,
        lichen = 0;
      if (kind === 'rock') {
        const distortion = low * 0.061 + mid * 0.013 + fine * 0.004;
        const p = (u + distortion + 1) % 1;
        const layer = tile(p, v, 33, 4);
        const seams = smooth(0.84, 0.98, 1 - Math.abs(tile(p, v, 8, 3))) * smooth(0.12, 0.64, mid + 0.32);
        const joint = Math.abs(
          tile((u + 0.08 * mid + 1) % 1, (v + 1 + 0.014 * low + 0.005 * fine) % 1, 2, 6),
        );
        const groove = Math.abs(tile(p, v, 14, 2));
        const cross = (1 - smooth(0.003, 0.052, joint)) * smooth(-0.36, 0.29, low);
        const wet = (1 - smooth(0.006, 0.164, groove)) * smooth(-0.36, 0.27, mid);
        // Calcite, narrow quartz veins, iron staining and dark
        // lichen sit at different frequencies on the same periodic patch.
        const foliation = tile(p, (v + 0.22 * u * (1 - u)) % 1, 63, 11);
        const crystal = tile(p, v, 154, 146);
        const vein = 1 - smooth(0.002, 0.063, Math.abs(low + 0.35 * mid + 0.055 * fine));
        const mineral = smooth(0.16, 0.61, crystal + 0.26 * speck);
        const runoff = smooth(0.06, 0.63, layer + 0.61 * foliation + 0.4 * mid);
        lichen =
          smooth(0.25, 0.72, -low + 0.42 * mid + 0.33 * fine - 0.17 * crystal) * smooth(-0.41, 0.26, layer);
        tone =
          152 +
          low * 27 +
          mid * 23 +
          fine * 18 +
          speck * 42 +
          layer * 22 +
          foliation * 24 +
          mineral * 34 +
          vein * 31 -
          seams * 54 -
          cross * 76 -
          wet * 49 -
          runoff * 24 -
          lichen * 36;
        tone -= Math.max(0, -speck - 0.45) * 585;
        heat = 7 + 11 * mid - 7 * wet + 9 * runoff;
      } else if (kind === 'bark') {
        const x0 = (u + low * 0.031 + mid * 0.012 + 1) % 1;
        const ridge = Math.abs(tile(x0, v, 18, 4));
        tone = 67 + 61 * smooth(0, 0.39, ridge) + fine * 26 + mid * 22 + 40 * speck;
        tone -= 39 * (1 - smooth(0.006, 0.084, Math.abs(tile(x0, v, 5, 11))));
        heat = 10 + low * 10;
      } else if (kind === 'wood') {
        tone = 168 + tile(u, (v + 1 + mid * 0.05) % 1, 4, 85) * 26 + speck * 18 + low * 16;
        heat = 14;
      } else {
        tone = 187 + low * 16 + mid * 8 + fine * 25 + speck * 33;
      }
      const at = (y * n + x) * 4;
      for (let k = 0; k < 3; k++)
        pixels[at + k] = clamp(tone + heat * (1 - k) + lichen * (k === 1 ? 12 : k === 2 ? -17 : -8), 0, 255);
      pixels[at + 3] = 255;
    }
  const tex = new T.DataTexture(pixels, n, n);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipMapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function finishes() {
  const stone = grain('rock'),
    bark = grain('bark'),
    wood = grain('wood'),
    floor = grain('floor');
  function surface(name, color, map = null, bumpScale = 0.017, roughness = 0.88, metalness = 0) {
    return new T.MeshStandardMaterial({
      name,
      color,
      map,
      bumpMap: map,
      bumpScale,
      roughness,
      metalness,
      side: T.DoubleSide,
    });
  }
  const rock = surface('灰岩', 0xe2e1dc, stone, 0.14);
  const edge = surface('节理面', 0xaeadab, stone, 0.115);
  const weathered = surface('风化岩', 0xc6bfb5, stone, 0.16);
  const paving = [0xb0aaa2, 0xb6b2ab, 0xc3bdb5, 0xaaa59d].map((c, i) => surface('石板 ' + i, c, floor));
  const stoneRail = surface('石栏', 0xd4d0c7, floor);
  const base = surface('条石', 0x858180, stone);
  const timber = surface('栈桥松木', 0xb48157, wood);
  const lacquer = surface('朱漆', 0xc45134, wood);
  const shade = surface('帘影', 0x65706b, null, 0, 0.31, 0.23);
  const brass = surface('黄铜', 0xbf8c51, null, 0, 0.34, 0.65);
  const shrub = surface('常绿灌木', 0x485830, stone, 0.026);
  const glass = surface('玻璃', 0x36515c, null, 0, 0.22, 0.37);
  const frame = surface('防腐木', 0x654637, wood);
  const plaster = surface('白墙', 0xe2dfd5);
  const tile = surface('深灰屋面', 0x484a49, floor, 0.027);
  const cap = surface('脊瓦', 0x6c6d6c, floor, 0.025);
  const iron = surface('锻铁', 0x393832, null, 0, 0.51, 0.37);
  const pine = surface('苍松树皮', 0xb89d87, bark, 0.07);
  const pineLight = surface('老枝', 0xbca58a, bark, 0.037);
  const sap = surface('小枝', 0x473526);
  const prop = surface('护松支架', 0x566249, null, 0, 0.67, 0.25);
  const moss = surface('石苔', 0x657336, stone, 0.01);
  const cord = surface('护栏绳', 0x765635);
  function lettering(text, style = 'rock', vertical = false) {
    if (typeof document === 'undefined') return style === 'rock' ? lacquer : frame;
    const image = document.createElement('canvas');
    const plaque = style === 'plaque';
    image.width = (vertical ? 1 : text.length) * 208 + 64;
    image.height = (vertical ? text.length : 1) * 208 + 64;
    const ctx = image.getContext('2d');
    if (plaque) {
      ctx.fillStyle = '#2b2521';
      ctx.fillRect(0, 0, image.width, image.height);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#af8a4b';
      ctx.strokeRect(9, 9, image.width - 18, image.height - 18);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 190px KaiTi,STKaiti,"Noto Serif CJK SC",serif';
    const inks =
      style === 'gold'
        ? ['#3d2116', '#975023', '#ffd274']
        : style === 'blue'
          ? ['#292d36', '#2781ac', '#1075de']
          : plaque
            ? ['#080604', '#ffe1a1', '#e4b46a']
            : ['#e4d4b6', '#3c261d', '#aa211c'];
    inks.forEach((ink, k) => {
      ctx.fillStyle = ink;
      [...text].forEach((s, i) =>
        ctx.fillText(s, 136 + (vertical ? 0 : i * 208), 144 + (vertical ? i * 208 : 0) + [4, -4, 0][k]),
      );
    });
    const map = new T.CanvasTexture(image);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    return new T.MeshStandardMaterial({
      name: text,
      map,
      alphaTest: plaque ? 0 : 0.37,
      roughness: 0.78,
    });
  }
  return {
    snow: surface('雪檐', 0xe4effb, floor, 0.012, 0.87),
    ice: surface('冰层', 0x99d6ed, stone, 0.047, 0.32),
    deepIce: surface('冰隙', 0x78b5cf, stone, 0.054, 0.58),
    paintBlue: surface('蓝漆', 0x226797, null, 0, 0.42, 0.18),
    oxide: surface('铁锈红', 0x942f19, null, 0, 0.63, 0.26),
    steel: surface('镀锌钢', 0x999e9c, null, 0, 0.53, 0.56),
    charcoal: surface('石墨色', 0x24252c, null, 0, 0.53, 0.36),
    blackGlass: surface('缆车玻璃', 0x173448, null, 0, 0.149, 0.38),
    white: surface('象牙白', 0xe7e9df, null, 0, 0.47, 0.17),
    gold: surface('金色装饰', 0xe7a13e, floor, 0.012, 0.51),
    verdigris: surface('彩绘 · 松石绿', 0x407472, wood, 0.01),
    jade: surface('琉璃 · 青绿', 0x447260, floor, 0.01, 0.49),
    ochre: surface('梁枋 · 赭红', 0xef7449, wood, 0.012),
    paint: surface('彩绘 · 退晕', 0xb68b52),
    dark: surface('廊内阴影', 0x241e1d),
    wall: surface('红粉壁', 0xc0634b, floor, 0.027),
    light: surface('窗纸', 0xb9926e, floor),
    lamp: surface('纱灯', 0xd23216),
    shade,
    brass,
    shrub,
    rock,
    edge,
    weathered,
    paving,
    stoneRail,
    base,
    timber,
    lacquer,
    glass,
    frame,
    plaster,
    tile,
    cap,
    iron,
    pine,
    pineLight,
    sap,
    prop,
    moss,
    cord,
    lettering,
  };
}
