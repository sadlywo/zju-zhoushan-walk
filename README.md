# 浙江大学舟山校区 · 三维漫游

从南门广场出发，沿中央草坪走到图书馆，穿过门廊进入庭院，或沿湖边小路登上启真塔所在的山坡。整个室外场景支持 360° 环视、角色步行和奔跑。校园导览提供 10 个可直接前往的地点。

[下载离线版 ZJU-Zhoushan.html](https://github.com/sadlywo/zju-zhoushan-walk/releases/download/v1.0.0/ZJU-Zhoushan.html) · [查看版本](https://github.com/sadlywo/zju-zhoushan-walk/releases)

![南门广场的跟随视角](docs/south-gate.jpg)

## 直接运行

1. 登录有仓库访问权限的 GitHub 账号，下载上面的 `ZJU-Zhoushan.html`。
2. 双击文件，用支持 WebGL 2 的 Edge 或 Chrome 打开。模型、天空和材质已经包含在文件中，下载后可断网使用。
3. 从校名石墙两侧的通道入校，或按 **M** 选「湖畔步道」查看启真塔与教学楼的倒影。

如果浏览器提示无法启动 WebGL，请先打开硬件加速并重启浏览器。仓库根目录的 `index.html` 是源码入口，需要用下文的开发服务器打开。

## 操作

| 操作 | 键鼠 |
| --- | --- |
| 行走 / 奔跑 | WASD 或方向键，按住 Shift 加速 |
| 环视 / 缩放 | 按住鼠标拖动，滚轮调整跟随距离或航拍高度 |
| 跟随 / 第一人称 / 航拍 | 1 / 2 / 3，或按 V 循环切换 |
| 移动航拍镜头 | WASD，按住 Shift 加速，切回步行时保留人物位置 |
| 地图传送 | M 或「校园导览」，选择地图编号或地点名称 |
| 晴昼 / 黄昏 | T |
| 保存不带界面的照片 | P |
| 全屏 / 显隐界面 | F / H |
| 重置到南门 / 显示帮助 | R / ? |

触屏设备用左下摇杆移动，点「跑」切换速度，在画面空白处滑动环视，双指缩放。手机横屏可获得更宽的视野。部分手机系统会用文件预览器打开 HTML，可通过局域网访问下方开发服务器。

![湖畔与启真塔](docs/lakeside.jpg)

## 本地开发

使用 Node.js 22.14 或同系列较新版本。在项目目录运行以下命令。

```sh
npm ci
npm run dev
```

打开终端打印的本地地址，默认是 [http://localhost:5173](http://localhost:5173)。在可信局域网内，可用 `npm run dev -- --host` 启动，再用同一网络的手机打开终端显示的 Network 地址。Windows PowerShell 如果未正确传入参数，可以直接运行 `node node_modules/vite/bin/vite.js --host`。

| 命令 | 结果 |
| --- | --- |
| `npm test` | 检查地标、传送点、通道、碰撞和角色动画 |
| `npm run build` | 输出适合静态服务器的 `dist/` 目录 |
| `npm run preview` | 本地预览生产构建 |
| `npm run offline` | 重新构建，并生成可直接双击的 `dist/ZJU-Zhoushan.html` |

## 还原范围

这是非官方的实时三维室外模型。校区边界、23 处建筑轮廓、路网、湖岸和运动场位置取自 [OpenStreetMap 校区数据](https://www.openstreetmap.org/way/482783619)。坐标以图书馆为原点，单位为米，旋转后校区主轴沿屏幕纵向。南门、红砖立面、灰瓦屋顶、院落和塔楼造型参考了[浙大建筑设计研究院的项目实景](https://www.uad.com.cn/case_detail/19.html)及[校园手绘地图](https://yun.chinasinew.com/mob/html/schoolmap.html)。参考照片和手绘地图没有打包分发。

建筑高度、屋面与门窗细节、可通行的门廊、山体和绿化按照片及可视效果估算。人物、车位内车辆、沿路设施和校外远景属于示意布置。未建楼内房间、可登塔的内部楼梯或全校实测地形。导览距离为场景内平面直线距离，实际通行请以校方信息为准。

![校园航拍总览](docs/aerial.jpg)

## 项目结构与素材

- `src/osm.json` 为适配场景的地理数据，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。用 `python tools/export_osm.py` 可从最新 OSM 数据重建，也可传入本地 XML 文件。更新后需核对手工建模用到的建筑编号和坐标。
- `src/architecture.js`、`grounds.js`、`landscape.js`、`forest.js`、`sports.js` 生成建筑、地形、道路、水体、绿化和运动场。树冠、部分立面及远景使用实例化渲染。
- `src/walker.js`、`pedestrians.js` 负责可控角色、碰撞与行人。人物改编自 tevy 的 [Casual Walker](https://tevy.dev/models/casual-walker)，采用 CC0，详见[改动说明](public/character/CREDITS.md)。
- `src/main.js`、`ui.js`、`locations.js` 负责镜头、输入、导览和拍照。地图标记和人物都使用同一坐标系。
- 天空及地表贴图来自 [Poly Haven，CC0](https://polyhaven.com/license)。使用了 [Kloofendal](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)、[Qwantani Sunset](https://polyhaven.com/a/qwantani_sunset_puresky)、[Red Brick](https://polyhaven.com/a/red_brick)、[Concrete Wall 007](https://polyhaven.com/a/concrete_wall_007)、[Leafy Grass](https://polyhaven.com/a/leafy_grass)、[Pavement 01](https://polyhaven.com/a/pavement_01) 和 [Asphalt 04](https://polyhaven.com/a/asphalt_04)。
- 使用 [Three.js](https://github.com/mrdoob/three.js) 与 [Vite](https://github.com/vitejs/vite)。离线文件包含 Three.js 的 MIT 许可文本。

![黄昏下的湖畔](docs/dusk.jpg)
