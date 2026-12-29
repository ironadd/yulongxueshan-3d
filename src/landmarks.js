import * as T from 'three';
import { workshop } from './geometry.js';
import { finishes } from './finishes.js';
import { tracks, walkwayHeight } from './paths.js';
import { icefield } from './icefield.js';
import { boardwalk } from './boardwalk.js';
import { lift } from './ropeway.js';
import { watershed } from './watershed.js';

export function buildLandmarks({ scene, height }) {
  const g = workshop(scene),
    m = finishes(),
    obstacles = [];
  boardwalk(g, m, height, obstacles);
  const ropeway = lift(scene, g, m, height, obstacles);
  const water = watershed(scene, g, m, height);
  icefield(scene, m, height);
  const views = [];
  const station = (route, id, name, desc, eye, target, wide = false) =>
    views.push({ route, id, name, desc, eye, target, wide });
  const [glacier, pines, lakes] = tracks;
  function path(t, name, points) {
    return {
      name,
      walk: t.walk,
      start: points[0][0],
      end: points.at(-1)[0],
      stops: points.map(([label, i]) => [label, t.point(i)]),
    };
  }
  const trails = [
    path(glacier, '冰川公园 · 4506 至 4680', [
      ['上站平台', 0],
      ['栈道入口', 2],
      ['雪坡横桥', 7],
      ['折返梯', 11],
      ['山坳', 16],
      ['冰川观景段', 23],
      ['灰岩侧坡', 28],
      ['雪线长廊', 33],
      ['4680 平台', 39],
    ]),
    path(pines, '大索道 · 林间步道', [
      ['林径入口', 0],
      ['云杉林', 3],
      ['山脚石阶', 5],
      ['索道下站', 6],
      ['站前广场', 9],
      ['钢索下方', 13],
      ['林间观景台', 16],
    ]),
    path(lakes, '蓝月谷 · 沿白水河看四湖', [
      ['白水河', 0],
      ['白水台', 4],
      ['浅滩', 8],
      ['玉液湖', 11],
      ['湖心洲', 12],
      ['玉液湖叠瀑', 17],
      ['镜潭湖', 20],
      ['蓝月湖', 26],
      ['听涛湖', 33],
      ['临水观景台', 37],
    ]),
  ];
  // The fourth track is a virtual camera above the middle of both ropes,
  // kept clear of the moving gondolas and crossing each tower from above.
  const flight = Array.from({ length: 1061 }, (_, i) => {
    const [x, y, z] = ropeway.cable(0.982 - (0.964 * i) / 1060, 0);
    return [x, y + 2.73, z];
  });
  trails.push({
    name: '索道上空 · 向雪山飞行',
    walk: flight,
    airborne: true,
    start: '下站上空',
    end: '上站前',
    stops: [
      ['下站上空', 0],
      ['林梢', 0.138],
      ['峡谷边', 0.322],
      ['跨越山谷', 0.533],
      ['林线以上', 0.763],
      ['冰雪坡', 0.901],
      ['上站前', 1],
    ],
  });
  station(
    0,
    'glacier',
    '冰川公园',
    '在海拔 4,506 米的平台上，向西望雪峰。木栈道绕过灰岩坡，折向上方的观景台。',
    [-1542.74, 1507.71, 1010.53],
    [-1552.74, 1509.531, 1011.01],
    true,
  );
  station(
    0,
    'snowpath',
    '雪坡横桥',
    '脚下是架在雪坡上的木桥。冰雪把槽谷填成起伏的白色平面，左侧可以看到栈道支脚。',
    [-1612, 1518.32, 945.41],
    [-1631, 1524.8, 914],
  );
  station(
    0,
    'switchback',
    '折返木梯',
    '回望索道上站。栈道在坡面上折返，一段段小平台衔接陡梯。',
    [-1763, 1594, 962],
    [-1661, 1534, 929],
    true,
  );
  station(
    0,
    'snow',
    '雪线长廊',
    '沿木栏向上，逐渐接近冰川前缘。雪面上露出深色岩块，细碎的阴影勾出坡度。',
    [-2011, 1630.16, 1019.94],
    [-2044, 1643, 1003],
  );
  station(
    0,
    '4680',
    '4680 观景台',
    '蓝色数字标出栈道一端的海拔。远处的扇子陡峰顶仍比这里高出 916 米。',
    [-2213.3, 1682.056, 1015.5],
    [-2224, 1682.913, 1018],
    true,
  );
  station(
    0,
    'icefall',
    '白水一号冰川',
    '从平台上方看冰川和周围的峰壁。冰体沿坡流动时会产生裂隙，冰面形态也会随时间改变。',
    [-2201, 1733, 1002],
    [-2526, 1814, 1025],
    true,
  );
  station(
    0,
    'walls',
    '冰斗峰壁',
    '积雪靠在山壁低处，陡峭的灰岩脊从雪面伸出来。',
    [-2329, 1988, 1034],
    [-2821, 2004, 1414],
    true,
  );
  station(
    0,
    'shanzidou',
    '扇子陡',
    '玉龙雪山主峰扇子陡海拔 5,596 米。切至日出，观察东坡峰尖转为暖色。',
    [-2421, 2398, 1584],
    [-3795, 2356, 1732],
    true,
  );
  station(
    0,
    'massif',
    '玉龙群峰',
    '从东南方向回看山脉。白色山脊以南北为长轴，蓝月谷在东侧的森林中。',
    [1975, 2752, 3694],
    [-2959, 1707, 917],
    true,
  );
  station(
    1,
    'forest',
    '云杉林',
    '林间的石径沿坡脚缓缓上行，通向冰川公园索道下站。',
    [1006, 341.41, 73],
    [981, 346.5, 96],
  );
  station(
    1,
    'station',
    '索道下站',
    '从低处看大索道通向高山。吊厢沿两道钢索往返，穿过林冠上方。',
    [874, 368.47, 157],
    [932, 360.04, 113],
    true,
  );
  station(
    1,
    'cabins',
    '缆车与支架',
    '承载索经过塔架上的轮组，吊厢平稳越过林缘。在这里可以同时看到上下行两侧。',
    [824, 383.52, 173],
    [840, 373.63, 146],
  );
  station(
    3,
    'aerial',
    '索道凌空',
    '镜头来到两座支架之间。向上看，林木逐渐稀疏，深色岩壁上开始出现积雪。点击「徒步」，选择自动前行，可从下站向雪山飞行。',
    [-317, 862, 652],
    [-1340, 1420, 955],
    true,
  );
  station(
    1,
    'terminal',
    '索道上站',
    '上站建在雪坡的肩部。出站可到达 4,506 米平台，再沿木梯上行。',
    [-1441, 1548, 1041],
    [-1517, 1515, 1021],
    true,
  );
  station(
    2,
    'baishuitai',
    '白水台',
    '白水河在这里流过一层层浅色台阶。水浅处露出近白色的石滩。',
    [2491, -78.4, -1668],
    [2457, -94, -1703],
    true,
  );
  station(
    2,
    'yuye',
    '玉液湖',
    '从靠水的栈桥望向玉液湖。青绿的浅滩向湖心过渡，深处的水呈明亮的蓝色。',
    [2821, -99.92, -1717.1],
    [2710, -84, -1642],
    true,
  );
  station(
    2,
    'island',
    '湖心洲',
    '俯瞰弯曲的木桥和双瓣形小洲。亮色砾石沿水下坡面延伸。',
    [2753, -22, -1614],
    [2723, -105, -1694],
    true,
  );
  station(
    2,
    'cascade',
    '玉液湖叠瀑',
    '河水越过巨石分出许多股，沿短坡落向镜潭湖。',
    [2994, -103.96, -1648],
    [2946, -109.26, -1654],
    true,
  );
  station(
    2,
    'jingtan',
    '镜潭湖',
    '在两处落差之间，河道暂时舒展。镜潭湖畔可回望上游的雪峰。',
    [3080, -107.76, -1675],
    [2980, -92.28, -1616],
    true,
  );
  station(
    2,
    'moon',
    '蓝月湖',
    '木步道沿树林边缘向东延伸。从蓝月湖向上游看，水面被岩坎分成几段。',
    [3330, -109.16, -1628],
    [3228, -104.44, -1589],
    true,
  );
  station(
    2,
    'tingtao',
    '听涛湖',
    '沿白水河而下，听涛湖是这里最后一片宽阔的水面。',
    [3576, -112.36, -1559],
    [3466, -103, -1566],
    true,
  );
  station(
    2,
    'valley',
    '蓝月谷全景',
    '白水河穿过森林，自西向东串起玉液湖、镜潭湖、蓝月湖与听涛湖。',
    [3997, 352, -1370],
    [2943, -84, -1654],
    true,
  );
  let last;
  function update(t, camera, mode) {
    ropeway.update(t);
    water(t, camera);
    if (last === mode) return;
    last = mode;
    const night = mode === 'night';
    m.lamp.emissive.setHex(night ? 0xffb04f : 0x261205);
    m.light.emissive.setHex(night ? 0xffb45c : 0x342619);
    m.lamp.emissiveIntensity = night ? 2.46 : 0.21;
  }
  return { walk: glacier.walk, trails, views, obstacles, walkwayHeight, update, ropeway };
}
