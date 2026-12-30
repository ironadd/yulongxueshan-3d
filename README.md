# 玉龙雪山 · 中国山岳三维志 ｜ Jade Dragon Snow Mountain

**[在线游览 · Live tour ↗](https://ironadd.github.io/yulongxueshan-3d/)**　·　[模型下载 · Blender + GLB](https://github.com/ironadd/yulongxueshan-3d/releases/latest/download/yulongxueshan-3d-models.zip)　·　[山河入境 · Explore China in 3D](https://ironadd.github.io/)

沿冰川公园木栈道登 4680 观景台，从索道上空飞向蓝月谷。<br>
[Fly above the cable car line](https://ironadd.github.io/yulongxueshan-3d/#aerial/walk/4/0) from the snow slopes toward the forest. Switch to the glacier walk at the upper station or visit the four lakes of Blue Moon Valley.

[![玉龙雪山冰川公园的 4506 标志与远处雪峰，场景渲染](docs/preview.jpg)](https://ironadd.github.io/yulongxueshan-3d/)

[地形数据许可](public/DATA.txt)

从索道上站看向玉龙雪山，木步道在雪坡上折返，通向海拔 4,680 米的观景台。沿钢索向下，雪坡逐渐变成林地。山下的白水河在蓝月谷连成四片湖面。

项目用 Three.js 搭建了 22 个机位、3 条步行路线和 1 条沿索道飞行的视角路线。可以近看冰川横裂隙、栈桥支架、吊厢吊臂和浅滩，也可以远望扇子陡。日出、晴昼、晚霞和月夜采用不同照明，云量、积雪、动画与画质可分别调节。

## 游览路线

|路线|模型长度|途中所见|
|---|---:|---|
|[冰川公园](https://ironadd.github.io/yulongxueshan-3d/#glacier/walk/1/0)|1,034 米|上站 4506 标志、雪坡横桥、折返梯、冰川、4680 观景台|
|[林间步道](https://ironadd.github.io/yulongxueshan-3d/#station/walk/2/0)|377 米|林径、云杉林、索道下站、观景台|
|[蓝月谷](https://ironadd.github.io/yulongxueshan-3d/#yuye/walk/3/0)|1,307 米|白水台、玉液湖、湖心洲、叠瀑、镜潭湖、蓝月湖、听涛湖|
|[索道上空](https://ironadd.github.io/yulongxueshan-3d/#aerial/walk/4/0)|2,797 米|沿钢索上方从低处向雪山飞行，经过支架、谷地和林线|

点底栏机位取景，左右方向键切换。鼠标或单指拖动可环顾，滚轮或双指缩放。按 H 收起界面。点「巡游」可逐一浏览各处景观。

进入「徒步」后，可以选站、拖动高程图、展开路线图或开启自动前行。按 W 和 S 前后移动、A 和 D 小幅横移、Shift 加速、Esc 退出。手机可按屏幕箭头。复制地址可从相近里程继续。第四条路线提供虚拟飞行视角，相机在缆绳上方，与吊厢分开。扬声器控制程序合成的环境音，初始静音。

## 本地运行

推荐 Node.js 22、npm 与支持 WebGL 2 的浏览器。导出中文标志需要安装中文字体。

```sh
npm ci
npm run dev
npm test
npm run build
npm run export
blender -b --factory-startup -P tools/blender_scene.py -- --glb exports/yulongxueshan-3d.glb
```

- 发布网站使用 `dist/`。网页加载高程与程序纹理后生成模型，无须预先下载 GLB。移动设备默认使用较低分辨率，关闭动画可减少持续渲染。
- `tools/export.mjs` 生成 `exports/yulongxueshan-3d.glb`。包含约 9.22 公里见方的核心区域、机位和内嵌材质，按导出时刻保留吊厢和水雾的位置，适当简化远景植被与地形。
- `tools/blender_scene.py` 面向 Blender 5.3，继续生成外围山脉、岩壁着色、水面涟漪和天空光。默认打包纹理并保存 .blend 和 JPG。仅测试构图可追加 `--samples 16 --width 1280 --preview-only`。
- GLB 和 Blender 版保留静态场景。光照切换、云层、缆车运动和路线交互在网页中运行。
- `npm test` 覆盖地形、机位、转场、路线里程、根部落地、索道离地间隙及网格索引。每 5 厘米采样路径与地面、障碍物的净空，再用真实三角面在中线及两侧检测膝、胸、眼的净空。采样不能保证任意自由视角都无遮挡。

## 地形与取舍

以 27.114° N、100.215° E 为局部原点。单位为米，X 向东、Z 向南、Y 向上，Y 为零对应海拔 3,000 米。区域基于 Copernicus DEM GLO-30，重采样为 1,537 × 1,537 个高程点，间距 24 米，范围约 36.86 公里见方。安装 NumPy、Pillow 与 SciPy 后，依次运行 `python tools/terrain.py` 和 `python tools/shade.py` 可重建高程和坡面遮蔽图。所需的派生数据已在库内。

景区资料给出的扇子陡海拔为 5,596 米。原始网格在狭窄峰尖、索道站坪、冰川和小型叠瀑处会平滑细节，模型将峰尖和两处观景平台对齐到标示海拔，另行刻画山脊、冰舌、湖岸及温差风化形成的碎岩。大索道上下站和湖区按公开地图核对相对位置。支架数量与位置、雪线、冰川边界、建筑外形和步道走向为艺术化重建，里程按模型弧长计算，不代表运营索道参数或实际开放路线。本项目有 AI 辅助编程与建模，仅供浏览与学习，不能用于导航、测绘、冰川监测或登山决策。

## 参考资料

- [中国旅游报对冰川公园索道的报道](https://www.ctnews.com.cn/chanye/content/2025-04/15/content_172689.html)用于核对两处平台、主峰高程和索道游览顺序。[文化和旅游部丽江线路](https://zhuanti.mct.gov.cn/csxz2022/yunnan/detail/1589.html)用于核对蓝月谷四湖与白水河的关系。
- 根据[冰川公园 4506 实景](https://sg.trip.com/moments/detail/yulong-1446279-139826976/)、[4680 观景台与冰川](https://gs.ctrip.com/html5/you/travels/32/4019096.html)观察山形标志、题石、木栈道及峰壁。[云南省宣传部门发布的蓝月谷航拍](https://www.ynxc.gov.cn/html/2025/dongtailunbo_0910/3029646.html)用于观察滨水步道、小洲和多级瀑布。[蓝月谷方向远望雪峰](https://commons.wikimedia.org/wiki/File:玉龙雪山_蓝月谷_Blue_Moon_Valley_-_panoramio.jpg)用于观察植被与高坡。
- 位置参考 [OpenStreetMap](https://www.openstreetmap.org/#map=13/27.114/100.215) 和 [Blue Moon Valley](https://mapcarta.com/W1000077392)。实景照片仅用于观察与比对，项目未收录照片或将它们制成贴图。

## 许可

原创代码和自主建模部分采用 [MIT](LICENSE)。Three.js 详见 [THREE-LICENSE.txt](public/THREE-LICENSE.txt)。高程地形与含有该地形的模型受 [Copernicus 原许可](public/DATA.txt)约束。再分发须保留数据来源和免责说明。

produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.

位置核对 · Geographic reference

© OpenStreetMap contributors. https://www.openstreetmap.org/copyright
索道上下站、主峰、湖区相对位置按公开地图核对。地图数据库依据 Open Database License (ODbL) 1.0 许可。项目中的栈道、湖岸和山体由模型程序生成。

## 下一站 · Where to next?

<table>
<tr>
<td align="center" width="33%"><a href="https://ironadd.github.io/meilixueshan-3d/"><img width="235" src="https://raw.githubusercontent.com/ironadd/ironadd.github.io/main/assets/meilixueshan.webp" alt="梅里雪山 · Meili Snow Mountains"><br><strong>梅里雪山</strong><br><sub>Meili Snow Mountains</sub></a><br><a href="https://github.com/ironadd/meilixueshan-3d">源码 · Code</a></td>
<td align="center" width="33%"><a href="https://ironadd.github.io/gonggashan-3d/"><img width="235" src="https://raw.githubusercontent.com/ironadd/ironadd.github.io/main/assets/gonggashan.webp" alt="贡嘎山 · Mount Gongga"><br><strong>贡嘎山</strong><br><sub>Mount Gongga</sub></a><br><a href="https://github.com/ironadd/gonggashan-3d">源码 · Code</a></td>
<td align="center" width="33%"><a href="https://ironadd.github.io/huanglong-3d/"><img width="235" src="https://raw.githubusercontent.com/ironadd/ironadd.github.io/main/assets/huanglong.webp" alt="黄龙 · Huanglong"><br><strong>黄龙</strong><br><sub>Huanglong</sub></a><br><a href="https://github.com/ironadd/huanglong-3d">源码 · Code</a></td>
</tr>
</table>

**[山河入境 · 数字中国 3D 山河](https://ironadd.github.io/)**　·　[查找游线 · Find a route](https://ironadd.github.io/#routes)　·　[系列索引 · All 35 projects](https://github.com/ironadd/ironadd.github.io)

---

**[访问统计说明 · Privacy](https://ironadd.github.io/privacy.html)**　官方演示页只按日期和项目汇总浏览次数，不设置统计 Cookie。自行部署的副本不会上报。

The official demo counts page views by day and project. No analytics cookies. Self-hosted copies do not report.
