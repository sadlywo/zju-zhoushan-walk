# 浙江大学之江校区漫游

双击项目根目录的 **浙江大学四校区漫游.html**，浏览器会在钟楼石阶上打开。模型、贴图和小游戏已随文件打包。建议在支持 WebGL 2 的桌面浏览器游玩。编辑场景可直接打开 [ZhijiangCampus.blend](../models/ZhijiangCampus.blend)。

![同怀堂南面与钟楼石阶，漫游实景](zhijiang-steps-clear.jpg)

## 从钟楼到情人桥

沿石阶向上走，穿过拱门，在花坛边回头就能看见钟楼的四面钟盘之一。沿草坪中轴到慎思堂，向右转去小礼堂，再沿后山路到情人桥。走到湖畔回望，可以看到桥拱和倒影。想从山下出发，可按 **M** 选择「之江正门」。

| 操作 | 用途 |
| --- | --- |
| **W A S D**、鼠标拖动、**Shift** | 移动、环视、跑步 |
| **1 / 2 / 3** | 跟随、第一人称、航拍 |
| **T**、**H** | 切换晴昼、黄昏、夜间，或隐藏界面 |
| **M**、**E** | 在地图选地点或找车，靠近后上下车。车停在石阶或桥头外，步行通过 |
| **N**、**C** | 打开之江手记，或切换校区和人物外观 |

地图有 12 个直达点。除了五处地标，还有图书馆、石阶、红房山径、湖畔、篮球场、网球场和田径场。球场沿用已有的篮球和网球玩法。

| 之江正门 | 中心草坪望钟楼 |
| --- | --- |
| ![校名墙、鹰柱与入口坡道](zhijiang-gate.jpg) | ![同怀堂北立面](zhijiang-lawn.jpg) |
| **慎思堂** | **都克堂** |
| ![主楼柱廊与石狮](zhijiang-hall.jpg) | ![石砌小礼堂正立面](zhijiang-chapel.jpg) |
| **情人桥** | **夜间的同怀堂** |
| ![从湖边小径望情人桥](zhijiang-lake.jpg) | ![时钟与夜间灯光](zhijiang-night.jpg) |

## 之江手记 · 钟楼回响

按 **N** 开始「听见山里的钟」，跟随手记去钟楼、慎思堂和情人桥，也可以从手记直接前往下一站。每站点「开始观察」，等钟盘亮完后，用方向键或点击钟面按原顺序复现。三个关卡分别有 3、4、5 次闪光。每站从 100 分起，答错一次扣 5 分，重播一次扣 10 分。铃铛按钮可关闭提示音，静音时依然有指针、文字和亮灯提示。

集齐「钟声」「樟影」「水纹」即可保存一张之江明信片。成绩保存在当前浏览器中。自由练习不影响手记进度。

![钟楼回响第二站，慎思堂](zhijiang-game.jpg)

## Blender 文件

[总场景](../models/ZhijiangCampus.blend) 收录五处独立地标、36 栋简化楼体、运动场地、道路、山林和水域。以米为单位，X 轴朝东，Y 轴朝北。地标按集合组织，可用各自的父级空物体整体移动。两台相机分别拍摄中心草坪和校区全景。树木以顶点实例布置，移动点位就能调整树林。网页与 Blender 共用布局，网页另有实时水面、角色、车辆、碰撞和手记。

![Blender 总场景的近景相机渲染](zhijiang-blender.jpg)

| 可编辑源文件 | 建模重点 | 网页资源 |
| --- | --- | --- |
| [钟楼 · 同怀堂](../models/ZhijiangClock.blend) | 四套罗马数字钟盘、八根独立指针、红砖侧翼与可穿行拱门 | [GLB](../public/models/zhijiang-clock.glb) |
| [主楼 · 慎思堂](../models/ZhijiangHall.blend) | 柱廊、石狮、弧形窗、檐口与英文门楣 | [GLB](../public/models/zhijiang-hall.glb) |
| [小礼堂 · 都克堂](../models/ZhijiangChapel.blend) | 石砌立面、拱窗、侧塔与攀藤 | [GLB](../public/models/zhijiang-chapel.glb) |
| [情人桥](../models/ZhijiangBridge.blend) | 混凝土浅拱、红色栏杆、桥面和题名石 | [GLB](../public/models/zhijiang-bridge.glb) |
| [之江正门](../models/ZhijiangGate.blend) | 旧题字「浙江大學 之江學院」、鹰柱、折叠门和绿篱 | [GLB](../public/models/zhijiang-gate.glb) |

## 卫星影像与地图如何落到场景里

- 以 [OpenStreetMap 校区轮廓 506752910](https://www.openstreetmap.org/way/506752910) 和周边路网为平面骨架。[提取脚本](../tools/zhijiang_osm.py) 以东经 120.119°、北纬 30.196° 为原点，转换为东向 X、南向 Z 的局部米制坐标。保留 13 条地图道路，补绘中心环线、草坪十字步道、桥头等路段。[地图数据](../src/branches/zhijiang.json) © OpenStreetMap contributors，遵循 [ODbL 1.0](https://www.openstreetmap.org/copyright)。
- 对照 [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) 的[校区范围](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=120.1162972972973,30.190226432115473,120.1250291060291,30.197804239963915&bboxSR=4326&imageSR=3857&size=1260,1260&format=jpg&f=image)与[中心建筑群](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=120.1200395010395,30.194060442038793,120.12357380457381,30.19753360396933&bboxSR=4326&imageSR=3857&size=1020,1155&format=jpg&f=image)，判断屋脊朝向、草坪尺度、树林、水域、田径场与之江路的位置。卫星影像仅供目视核对，未作为游戏贴图打包。
- 对照[浙江大学手册中的之江校区手绘图](https://hr.zju.edu.cn/_upload/article/files/f3/61/d95aa7944cc99f47b9bf9bd3a583/a5fcc98d-1d91-4dfe-af97-83c641061e39.pdf#page=149)核对楼名、红房、图书馆与主要地标间的关系。立面参考校方的[钟楼](https://www.zju.edu.cn/2016/1209/c32812a1515658/page.htm)、[主楼](https://www.zju.edu.cn/2016/1209/c32811a1515587/pagem.htm)、[小礼堂](https://www.zju.edu.cn/2016/1209/c32807a1515307/pagem.htm)资料，以及[校园实景](https://m.thepaper.cn/newsDetail_forward_18656595)、[情人桥照片](https://you.ctrip.com/travels/Hangzhou14/4177147.html)和[校门照片](https://info.xcar.com.cn/201902/news_2035518_3.html)。

![钱塘江、之江路、月轮山与校园，游戏航拍画面](zhijiang-aerial.jpg)

**精度说明**　这是以地标外观和步行体验为重点的非官方模型。未取得实测高程、施工图或完整的室内资料。石阶按四段共 72 级、约 12 米高差制作。山坡、湖岸、部分楼宇和背立面为目视估计，车道、球场分区、树木及交通为游玩做了调整。正门保留照片里的历史题字。地图仅供游戏使用。

## 运行与更新

在项目目录中用 Node.js 22.12 或更高版本运行 `npm ci`。已有的离线文件和 Blender 文件可以直接打开。

- `npm run dev` 启动开发服务。打开终端显示的本地地址并加上 `?campus=zhijiang&start=steps`。将 `steps` 换为 `clock`、`main`、`chapel`、`bridge`、`south` 或 `reservoir` 可切换起点。
- `npm run zhijiang` 生成根目录的之江直达版和 `dist/ZJU-Zhoushan.html` 常规版。两者均含四个校区。
- `npm test` 运行项目测试，包含地标资源、通行、车辆、小游戏规则和进度存取。
- 更新路网可运行 `python tools/zhijiang_osm.py`，也可附上本地 OSM XML 文件路径。刷新会覆盖已保存的路网，地图源如有变更需重新核对道路和边界。
- [布局](../src/branches/zhijiang.js)、[地形](../src/branches/zhijiangTerrain.js)和[校园细节](../src/branches/zhijiangScene.js)分别控制落位、高度与配景。[总装脚本](../tools/assemble_zhijiang.py)通过 [Node 脚本](../tools/zhijiang_layout.mjs)读取同一份布局，修改坐标后可只重跑总装。

以下 PowerShell 命令会覆盖对应的模型文件。已用 Blender 5.1.2 验证。若 Blender 未加入 PATH，请将 `blender` 替换为可执行文件路径。重建钟楼和校门需要能显示繁体字的字体，可设置环境变量 `ZHIJIANG_FONT`。

```powershell
foreach ($part in 'clock','gate','hall','chapel','bridge') {
    blender -b --factory-startup --python-exit-code 1 -P "tools/build_zhijiang_$part.py"
    if ($LASTEXITCODE -ne 0) { throw "重建失败 $part" }
}
blender -b --factory-startup --python-exit-code 1 -P tools/assemble_zhijiang.py
npm run zhijiang
```
