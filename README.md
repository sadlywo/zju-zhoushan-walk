# 浙江大学舟山校区 · 三维漫游

从南门广场跑到图书馆，推近镜头看人物的步伐，走进阅览室，或穿过门厅到庭院散步。也可以沿湖上山，从启真塔观景台俯瞰校园。支持 360° 环视、第一人称、第三人称和航拍。

**v2.0.0** 提供 10 个室外地标、27 处可进入的地点和 44 间可步行探索的房间。室内布局按用途模拟，主要开放首层。

[下载离线版 ZJU-Zhoushan.html](https://github.com/sadlywo/zju-zhoushan-walk/releases/download/v2.0.0/ZJU-Zhoushan.html) · [查看版本](https://github.com/sadlywo/zju-zhoushan-walk/releases)

![南门广场的跟随视角](docs/south-gate.jpg)

## 直接运行

1. 登录有仓库访问权限的 GitHub 账号，下载上面的 `ZJU-Zhoushan.html`。
2. 双击文件，用支持 WebGL 2 的 Edge 或 Chrome 打开。模型、天空和材质已经包含在文件中，下载后可断网使用。
3. 从校名石墙两侧的通道入校。也可以按 **B** 搜索「图书馆」，点「门口」后按住 **W**，玻璃门会自动打开。点楼名或地图编号则直接到门厅。

## 先走这三条路线

- **图书馆**　进入门厅后向左横移到阅览室门前，向前走进房间。也可以按 **4** 到阅览室，按 **5** 到开架书库，再按 **2** 用第一人称查看书架。
- **海科楼**　按 **B** 搜索「实验室」，选择海科楼。左侧房间有显微镜和样品架，右侧房间有仪表和工作台。沿门厅中间的走廊可进入庭院。
- **启真塔**　按 **B** 选择启真塔，按 **E** 从塔内门厅到观景台，沿环形平台行走，再按 **E** 下塔。从塔门可步行离开。

![图书馆门厅和室内导航](docs/library-hall.jpg)

![从第三人称走进开架书库](docs/stacks.jpg)

如果浏览器提示无法启动 WebGL，请先打开硬件加速并重启浏览器。仓库根目录的 `index.html` 是源码入口，需要用下文的开发服务器打开。

## 操作

| 操作 | 键鼠 |
| --- | --- |
| 行走 / 奔跑 | WASD 或方向键，按住 Shift 加速 |
| 环视 / 缩放 | 按住鼠标拖动，滚轮调整跟随距离或航拍高度 |
| 跟随 / 第一人称 / 航拍 | 1 / 2 / 3，或按 V 循环切换 |
| 移动航拍镜头 | WASD，按住 Shift 加速，切回步行时保留人物位置 |
| 地图传送 | M 或「校园导览」，选择地图编号或地点名称 |
| 查找入口 | B 或「楼宇入口」，支持按楼名和房间名搜索 |
| 进出建筑 / 登塔 | 从门口步行进出，或按 E 执行界面提示的动作 |
| 直达室内房间 | 在双侧门厅及室内按 4 / 5，或点击屏幕下方的房间名 |
| 晴昼 / 黄昏 | T |
| 保存不带界面的照片 | P |
| 全屏 / 显隐界面 | F / H |
| 重置到南门 / 显示帮助 | R / ? |

触屏设备用左下摇杆移动，点「跑」切换速度，在画面空白处滑动环视，双指缩放。手机横屏可获得更宽的视野。部分手机系统会用文件预览器打开 HTML，可通过局域网访问下方开发服务器。

![拉近镜头查看跑步动作](docs/running.jpg)

![湖畔与启真塔](docs/lakeside.jpg)

![狭窄空间可切到第一人称查看仪器](docs/lab.jpg)

## 本地开发

使用 Node.js 22.14 或同系列较新版本。在项目目录运行以下命令。

```sh
npm ci
npm run dev
```

打开终端打印的本地地址，默认是 [http://localhost:5173](http://localhost:5173)。在可信局域网内，可用 `npm run dev -- --host` 启动，再用同一网络的手机打开终端显示的 Network 地址。Windows PowerShell 如果未正确传入参数，可以直接运行 `node node_modules/vite/bin/vite.js --host`。

| 命令 | 结果 |
| --- | --- |
| `npm test` | 检查地标、路面高度、角色动画、入口、房间、贯通通道及碰撞 |
| `npm run build` | 输出适合静态服务器的 `dist/` 目录 |
| `npm run preview` | 本地预览生产构建 |
| `npm run offline` | 重新构建，并生成可直接双击的 `dist/ZJU-Zhoushan.html` |

## 还原范围

这是非官方的实时三维漫游模型。校区边界、23 处建筑轮廓、路网、湖岸和运动场位置取自 [OpenStreetMap 校区数据](https://www.openstreetmap.org/way/482783619)。坐标以图书馆为原点，单位为米，旋转后校区主轴沿屏幕纵向。南门、红砖立面、灰瓦屋顶、院落和塔楼造型参考了[浙大建筑设计研究院的项目实景](https://www.uad.com.cn/case_detail/19.html)及[校园手绘地图](https://yun.chinasinew.com/mob/html/schoolmap.html)。参考照片和手绘地图没有打包分发。

27 处入口包括 22 处带双侧房间的楼宇入口、2 处宿舍连廊、2 处南门门房和启真塔。双侧房间按 10 类用途设计，同类楼宇会复用布置。6 处门厅和 2 处连廊可以贯穿。启真塔通过交互切换到观景台。

建筑高度、屋面、门窗、山体与绿化根据照片和场景尺度估算。室内分区、房间名称、陈设、观景台和沿路设施为模拟设计，未经校内实测。普通楼宇仅开放首层局部区域，尚未建模上层房间与楼梯。导览距离为场景内平面直线距离，实际通行和开放情况请以校方信息为准。

![校园航拍总览](docs/aerial.jpg)

## 项目结构与素材

- `src/osm.json` 为适配场景的地理数据，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。用 `python tools/export_osm.py` 可从最新 OSM 数据重建，也可传入本地 XML 文件。更新后需核对手工建模用到的建筑编号和坐标。
- `src/architecture.js`、`grounds.js`、`landscape.js`、`forest.js`、`sports.js` 生成建筑、地形、道路、水体、绿化和运动场。树冠、部分立面及远景使用实例化渲染。
- `src/rooms.js`、`interiors.js` 和 `furniture.js` 负责门厅、房间布局、家具、灯光、推拉门和室内碰撞。`src/campusDetails.js` 负责自行车棚、导览牌、花池及湖岸细节。
- `src/walker.js`、`pedestrians.js` 负责可控角色、碰撞与行人。人物改编自 tevy 的 [Casual Walker](https://tevy.dev/models/casual-walker)，采用 CC0，详见[改动说明](public/character/CREDITS.md)。
- `tools/character/bake-gaits.mjs` 生成骨骼动画并校准鞋底高度。运行时按位移匹配步频，起步、刹车和转弯时混合姿态。
- `src/main.js`、`ui.js`、`locations.js` 负责镜头、输入、导览和拍照。地图标记和人物都使用同一坐标系。
- 天空及地表贴图来自 [Poly Haven，CC0](https://polyhaven.com/license)。使用了 [Kloofendal](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)、[Qwantani Sunset](https://polyhaven.com/a/qwantani_sunset_puresky)、[Red Brick](https://polyhaven.com/a/red_brick)、[Concrete Wall 007](https://polyhaven.com/a/concrete_wall_007)、[Leafy Grass](https://polyhaven.com/a/leafy_grass)、[Pavement 01](https://polyhaven.com/a/pavement_01) 和 [Asphalt 04](https://polyhaven.com/a/asphalt_04)。
- 使用 [Three.js](https://github.com/mrdoob/three.js) 与 [Vite](https://github.com/vitejs/vite)。离线文件包含 Three.js 的 MIT 许可文本。

![黄昏下的湖畔](docs/dusk.jpg)
