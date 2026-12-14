# 雨上がり · 暮色小巷

**[在线漫步 · GitHub Pages](https://duskriver.github.io/ameagari/)**

穿过刚下过雨的日本住宅巷道，看暮色、屋檐和灯光倒映在水洼中。按空格开始自动漫步，拖动鼠标环顾四周。

[![雨上がり实机截图](ref/start.jpg)](https://duskriver.github.io/ameagari/)

建议使用开启硬件加速并支持 WebGL 2、半浮点渲染目标的浏览器。若想离线体验，按下文步骤构建，再用 Chrome 打开生成的 **雨上がり.html**。

## 体验

| 操作 | 功能 |
| --- | --- |
| WASD | 前进、横移、后退 |
| 鼠标拖动 | 环顾、抬头或低头 |
| 左右方向键 | 转身 |
| 左 Shift | 加快脚步 |
| 空格 | 开始或暂停沿巷道自动漫步，途中会从汽车右侧通过 |
| R / H | 回到起点 / 显示提示 |
| 触控 | 左侧滑动行走，右侧拖动视角 |

视线高 1.57 米，可走路段约 85 米。入口前方可看到路灯、凸面镜和车灯的反射，中段可以靠近小汽车。道路两端为横街布景，住宅内部未开放。

## 代码与运行

使用 Node.js 24 和 npm。在本目录运行以下命令。使用在线版无需安装。

```sh
npm ci
npm run dev
```

`npm run build` 构建可部署到静态服务器的 dist/，并用 package.mjs 将模块和贴图打包到 ../雨上がり.html。再次构建会更新这个文件。已有的独立文件也可以直接复制到其他位置。

```sh
npm run build
npm test
WALK=1 npm test
node explore.mjs ../雨上がり.html
```

测试脚本使用 Playwright 调用本机 Chrome。check.mjs 执行加载检查、短时帧率采样及可选的键鼠行走。explore.mjs 加速模拟时间，跨越汽车并回看两端的横街。截图放在 ref/ 下。截图记录了本机结果，实际帧率随 GPU、分辨率和浏览器变化。

## GitHub Pages

每次推送到 `main` 分支，[部署工作流](.github/workflows/pages.yml) 会构建并发布 `dist/`。也可从 GitHub Actions 手动触发。Vite 使用相对资源路径，适用于项目子目录。

## 渲染设计与取舍

- world.js 以米为单位布置地块，按材质和街段合批静态几何体。houses.js、props.js、vegetation.js 和 backdrop.js 生成主巷的 26 户住宅、横街、道具与植被。窗帘、灯罩、墙面与植被使用程序纹理。运行 tools/house_maps.py 可用 Python、NumPy、Pillow 重新生成建筑贴图。
- light.js 以半米为单位将静态建筑近似为体素。每个内部采样位置发射 32 条短射线，估算天空可见度和受照表面的单次漫反射反弹，写入半浮点 3D 纹理。Three.js 标准材质按世界坐标采样间接光。细小结构由屏幕空间环境遮蔽补充。近处路灯有额外阴影，局部点光源按相机距离和亮度动态挑选。粗体素可能在薄墙处漏光。
- 天空使用全景云图和着色器构成，天空亮度、天际散射及灯光在 HDR 线性空间中计算。PMREM 预过滤天空，另有两个局部立方体反射探针。云层是静态远景，反弹光和局部探针在载入时计算，未做逐帧路径追踪。
- road.js 使用斜裁剪镜像相机实时绘制水洼。多尺度噪声定义水膜，叠加沥青法线、粗糙度、视角相关反射和沿路灯光高光。湿路面按平面处理。侧沟由逐节混凝土盖板、过水孔和铁格栅组成。
- film.js 使用 RGBA16F 渲染目标、MSAA、自动测光及时间适应、近似 ACES 色调映射、辉光、镜头畸变、色差、暗角与颗粒，最后输出普通显示器可见画面。walk.js 处理输入、步态、镜头惯性与边界。
- 树冠由分枝和透明裁切的叶簇组成。近看个别叶簇会显露平面形状。车为静止模型，开启了前灯。

## 素材与参考

- [Poly Haven · Asphalt 02](https://polyhaven.com/a/asphalt_02) 由 Rob Tuytel 制作，CC0。使用其 2K 漫反射、OpenGL 法线及粗糙度贴图。
- [Three.js](https://threejs.org/) r180 及附加模块使用 MIT 许可，见 THREE-LICENSE.txt。独立 HTML 中也包含许可证。
- [暮色云层](public/assets/sky.png) 使用内置 imagegen 生成。[完整提示词](sky-prompt.txt) 随工程附带。
- 实景观察参考了 [东京大森日落街巷](https://miro.medium.com/1%2AV9OQ8jTMZ9ParZ9r1uWaRg.jpeg)、[荻窪雨后小巷](https://ameblo.jp/pias-202/entry-12866265695.html)、[东京目白夜间路灯与湿路面](https://yorusannpo.blog.jp/archives/1051237521.html)、[日本配电杆](https://henndennkidenntushinnmoromoro.blogspot.com/2014/12/3866kv.html) 和 [庭院树木](https://r.goope.jp/ishii-zouen/)。参考照片仅用于视觉分析。
