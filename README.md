# 浙江大学舟山校区 · 三维漫游

**v3.1.0** 可以独立选择脸型和造型，在校园里拍人像照、设定出生锚点、向同学挥手、开汽车或骑单车。地图里有 127 名虚构行人、11 辆可驾驶汽车、5 辆可骑单车和 22 辆自动行驶的车辆。进入实验馆还可以绕着水池散步，观察回转桥、测量架和造波水槽。

[下载离线版 ZJU-Zhoushan.html](https://github.com/sadlywo/zju-zhoushan-walk/releases/download/v3.1.0/ZJU-Zhoushan.html) · [查看版本](https://github.com/sadlywo/zju-zhoushan-walk/releases)

![选择角色和出生锚点](docs/start.jpg)

## 直接运行

1. 登录有仓库访问权限的 GitHub 账号，下载上面的 `ZJU-Zhoushan.html`。
2. 双击文件，用支持 WebGL 2 的 Edge 或 Chrome 打开。模型、天空和材质都已打包，可以离线运行。
3. 先点「清朗」「砚川」「知夏」或「沐晴」选脸型，再选「晴海」「松风」或「落樱」造型。四套脸型均可搭配三套造型。拖动模型查看侧面，点头像回到近景。选择地图上的锚点，再点出发按钮。

如果出现 WebGL 启动提示，请开启浏览器硬件加速并重启浏览器。仓库根目录的 `index.html` 是源码入口，需要用下文的开发服务器打开。

## 换脸与人像

- 按 **C** 打开预览。选择脸型后点「仅应用外观」可以留在原地。更换造型会改变服装、发型和配饰，保留所选脸型。上次的选择和出生锚点会一起保存在当前浏览器中。
- 步行时按 **6** 或点「人像」看正脸，拖动环视、滚轮或双指缩放。按 **G** 挥手微笑，**P** 保存不带界面的照片。再按 **6** 或开始行走即可退出人像。相机前方需留出空间。
- 四套虚构面孔各有独立的三维头部、眼球、眉睫和皮肤贴图。预览、玩家和附近行人都有眨眼动画。

![校园人像近景](docs/portrait.jpg)

## 推荐先试

- **南门广场**　面向左前方的同学按 **G**，等对方挥手回应。走近到约 1 米，再按 **J** 挥拳。击中时对方会后退防守，随后恢复活动。没有近距离目标时可以空挥。隔着墙或隔层无法命中。
- **骑车和驾驶**　选择「单车旁」或「汽车旁」出发，按 **E** 上车。也可以按 **M** 选择「找车」，前往任意一辆可用车辆旁。按 **W** 加速，**S** 减速并倒车，**A / D** 转向，空格刹车。按 **E** 下车。移动后的车辆会停在原处，找车地图随之更新。车流与普通车棚的装饰车不开放驾驶。
- **圆池馆**　从起点列表或楼宇入口直达大厅，按 **4 / 5** 在两个观测点之间切换。按 **2** 切到第一人称，再沿池边走一圈。
- **自己的锚点**　在步行状态下按 **K** 保存脚下的位置与朝向，包括室内和启真塔观景台。按 **R** 回到锚点。按 **C** 可以换装、重选起点或使用自定锚点。选择「仅应用外观」会保留当前位置。偏好保存在当前浏览器，禁用本地存储或更改离线文件路径可能导致无法恢复。
- **找楼**　按 **B** 搜索楼名或房间名。选择「门口」后向前走，玻璃门会自动打开。点楼名或编号可直接到室内。启真塔门厅按 **E** 登塔或下塔。

![南门挥手互动](docs/wave.jpg)

![骑行中的落樱造型](docs/cycling.jpg)

![驾驶视角](docs/driving.jpg)

## 实验馆与实验室

| 地点 | 可探索的设施 |
| --- | --- |
| 圆池馆 | 按[浙大操纵性实验系统](https://atc.zju.edu.cn/instrument/detail-1732.html)的 45 米直径建池，配中央岛、环轨、回转桥和船模 |
| 近海馆 | [75 米大型断面水槽](https://atc.zju.edu.cn/instrument/detail-1615.html)、[25 米精密玻璃水槽](https://atc.zju.edu.cn/instrument/detail-1616.html)、[环形水槽](https://atc.zju.edu.cn/instrument/detail-1611.html) |
| 水声馆 | 参考[水池吸声构件](https://atc.zju.edu.cn/instrument/detail-1625.html)的平面尺寸建 50 米 × 15 米消声水池，设测量桥和水听器 |
| 海研楼 | [地球物理流体力学旋转试验台](https://zjuequip.zju.edu.cn/webSite/websiteAction.do?e_no=17028935&ms=goBasic)、流场观测 |
| 海工楼 | [变坡自循环水槽](https://atc.zju.edu.cn/instrument/detail-1736.html)、深海压力筒 |
| 港工楼、海科楼 | 港口沙盘、海岸波浪水槽、地质样品与海洋观测仪器 |
| 智海楼、实验附楼 | 水下机器人、无人艇、模型加工、仪器标定 |

![圆池馆的回转桥和水面反射](docs/round-basin.jpg)

![水声馆的消声水池](docs/acoustic.jpg)

## 操作

| 操作 | 键鼠 |
| --- | --- |
| 行走 / 奔跑 | WASD 或方向键，按住 Shift 加速 |
| 环视 / 缩放 | 按住鼠标拖动，滚轮调整跟随距离或航拍高度 |
| 跟随 / 第一人称 / 航拍 | 1 / 2 / 3，或按 V 循环切换 |
| 移动航拍镜头 | WASD，按住 Shift 加速，切回步行时保留人物位置 |
| 脸型、造型、出生点 | C 或右上角人物图标 |
| 人像近景 | 6 或「人像」，再次按 6 退出 |
| 保存当前位置 / 返回出生点 | K / R |
| 打招呼 / 挥拳 | G / J |
| 地图传送与找车 | M 或「校园导览」 |
| 上车 / 下车 | 靠近可用汽车或单车按 E |
| 驾驶 / 骑行 | W 前进、S 后退、A / D 转向、空格刹车 |
| 查找入口 | B 或「楼宇入口」，支持按楼名和房间名搜索 |
| 进出建筑 / 登塔 | 从门口步行进出，或按 E 执行界面提示的动作 |
| 直达室内房间 | 在双侧门厅及室内按 4 / 5，或点击屏幕下方的房间名 |
| 晴昼 / 黄昏 | T |
| 保存不带界面的照片 | P |
| 全屏 / 显隐界面 | F / H |
| 显示帮助 | ? |

触屏设备用左下摇杆移动，点「跑」切换速度，在画面空白处滑动环视，双指缩放。驾驶或骑行时左摇杆控制方向和速度，按住「刹车」可停车。手机横屏可获得更宽的视野。部分手机系统会用文件预览器打开 HTML，可通过局域网访问下方开发服务器。

![南门广场](docs/south-gate.jpg)

![湖畔与启真塔](docs/lakeside.jpg)

![海工楼内的试验设备](docs/lab.jpg)

## 本地开发

使用 Node.js 22.14 或同系列较新版本。在项目目录运行以下命令。

```sh
npm ci
npm run dev
```

打开终端打印的本地地址，默认是 [http://localhost:5173](http://localhost:5173)。在可信局域网内，可用 `npm run dev -- --host` 启动，再用同一网络的手机打开终端显示的 Network 地址。Windows PowerShell 如果未正确传入参数，可以直接运行 `node node_modules/vite/bin/vite.js --host`。

| 命令 | 结果 |
| --- | --- |
| `npm test` | 检查建筑通行、地表、行人交互、骨骼动画、驾驶与骑行碰撞 |
| `npm run build` | 输出适合静态服务器的 `dist/` 目录 |
| `npm run preview` | 本地预览生产构建 |
| `npm run offline` | 重新构建，并生成可直接双击的 `dist/ZJU-Zhoushan.html` |

## 还原范围

这是非官方的实时三维漫游模型。校区边界、23 处建筑轮廓、路网、湖岸和运动场位置取自 [OpenStreetMap 校区数据](https://www.openstreetmap.org/way/482783619)。坐标以图书馆为原点，单位为米，旋转后校区主轴沿屏幕纵向。南门、红砖立面、灰瓦屋顶、院落和塔楼造型参考了[浙大建筑设计研究院的项目实景](https://www.uad.com.cn/case_detail/19.html)及[校园手绘地图](https://yun.chinasinew.com/mob/html/schoolmap.html)。参考照片和手绘地图没有打包分发。

27 处入口包括 19 处双侧房间楼宇、3 座通高实验大厅、2 处宿舍连廊、2 处门房和启真塔。原有的三个通用实验楼门厅已改造为大型实验馆，其余 19 栋共 38 间房。学生活动中心有社团活动室和文创工坊，四栋学生宿舍分别配有不同寝室、自习、休闲或洗衣空间。

部分设备按校方公开平面尺寸建模。建筑高度、楼层布置、室内分区、设备位置、运动效果和观景台均按漫游需要模拟，未经现场测绘。普通建筑主要开放首层，实验设备用于展示，未模拟真实实验过程。车辆采用简化平面运动，限制驶入陡坡和湖面。行人、车流和班次属于虚构场景，实际通行与开放情况请以校方信息为准。

![校园航拍总览](docs/aerial.jpg)

## 项目结构与素材

- `src/osm.json` 为适配场景的地理数据，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。用 `python tools/export_osm.py` 可从最新 OSM 数据重建，也可传入本地 XML 文件。更新后需核对手工建模用到的建筑编号和坐标。
- `src/architecture.js`、`grounds.js`、`landscape.js`、`forest.js`、`sports.js` 生成建筑、地形、道路、水体、绿化和运动场。树冠、部分立面及远景使用实例化渲染。
- `src/rooms.js`、`interiors.js` 和 `furniture.js` 负责门厅、房间布局、家具、灯光、推拉门和室内碰撞。`src/campusDetails.js` 负责自行车棚、导览牌、花池及湖岸细节。
- `src/halls.js` 负责实验大厅、水面反射和回转桥。`src/labRooms.js` 负责各楼的实验装置。
- `src/appearance.js`、`faces.js`、`spawn.js`、`encounters.js`、`gestures.js` 和 `cycling.js` 负责换装、锚点、互动及骑行姿态。`src/ride.js`、`traffic.js` 和 `bikes.js` 管理可驾驶车辆及校园车流。
- `src/walker.js`、`pedestrians.js` 负责可控角色、碰撞与行人。头部改编自 [MakeHuman 的 CC0 素材](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html)，身体改编自 tevy 的 [Casual Walker](https://tevy.dev/models/casual-walker)，采用 CC0，详见[改动说明](public/character/CREDITS.md)。
- `tools/character/bake-gaits.mjs` 生成骨骼动画并校准鞋底高度。运行时按位移匹配步频，起步、刹车和转弯时混合姿态。
- `src/main.js`、`ui.js`、`locations.js` 负责镜头、输入、导览和拍照。地图标记和人物都使用同一坐标系。
- 天空及地表贴图来自 [Poly Haven，CC0](https://polyhaven.com/license)。使用了 [Kloofendal](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)、[Qwantani Sunset](https://polyhaven.com/a/qwantani_sunset_puresky)、[Red Brick](https://polyhaven.com/a/red_brick)、[Concrete Wall 007](https://polyhaven.com/a/concrete_wall_007)、[Leafy Grass](https://polyhaven.com/a/leafy_grass)、[Pavement 01](https://polyhaven.com/a/pavement_01) 和 [Asphalt 04](https://polyhaven.com/a/asphalt_04)。
- 使用 [Three.js](https://github.com/mrdoob/three.js) 与 [Vite](https://github.com/vitejs/vite)。离线文件包含 Three.js 的 MIT 许可文本。

![黄昏下的湖畔](docs/dusk.jpg)
