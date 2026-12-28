# 西溪与华家池漫游指南

使用 Edge 或 Chrome 打开单文件离线版。在开始界面点选校区，再选起点和「出发」。漫游中可按 **C** 或点击左上角的校名切换校区。切换时会载入另一张地图，角色的脸型与造型随行。每个校区分别保存出生锚点和手记成绩，进度保存在当前浏览器。

| 操作 | 方法 |
| --- | --- |
| 校园导览 | **M** 打开地图。每个分校区都有 10 个直达点 |
| 开车和骑车 | **M** 打开「找车」，选车后按 **E** 上下车。**WASD** 控制方向和速度，空格刹车 |
| 逛楼宇 | **B** 搜索开放入口，走进门厅后按 **4** 或 **5** 前往两侧房间 |
| 体验支线 | **N** 打开手记，也可以靠近校门旁穿红衣的小潮按 **E** |
| 环顾与拍照 | **1** 跟随、**2** 第一人称、**3** 航拍。**T** 切换光照，**P** 保存无界面照片 |

每个分校区有 6 辆停放的汽车、4 辆可接管的行驶车辆和 5 辆单车。步行、冲刺、投篮、互动和碰撞沿用舟山玩法。皮划艇、地下车库、启真塔和舟山委托仍在舟山地图上。

## 西溪手记 · 拾遗

从天目山路一侧的南门出发，先去「世纪之光」找晨光诗笺，经过田家炳书院收集第二张，最后去图书馆北楼。南园和北园分布在文三路两侧。想停下来逛一逛，可以先看看图书馆南楼、西二教学楼和教学主楼，再往北园的运动场和篮球场走。

**连字成诗**要在九宫格中连出一句七言诗。按顺序点相邻的字，或按格子上的数字键，只能横走或竖走。卡住了可以点「看全句」，该站会扣 15 分。

| 南门与迎新志愿者 | 图书馆南楼 |
| --- | --- |
| ![西溪南门](xixi-gate.jpg) | ![西溪图书馆南楼](xixi-library.jpg) |

## 华家池手记 · 寻荷

从凯旋路西门进入，先到植物园，再沿湖去紫藤长廊。穿过花架可看两侧湖面倒影。最后一站在和平岛的木桥旁，过桥能看到荷花和湖心亭。也可以转到「阡陌之舞」看试验田，沿中心大楼前的花坛散步。

**蜻蜓点水**要等蜻蜓飞入金圈，再按空格、轻点水面或按快门。三站分别需要拍到 1、2、3 次。开启「慢速」可以放慢蜻蜓的移动速度。

| 紫藤长廊 | 和平岛 |
| --- | --- |
| ![华家池紫藤长廊](huajiachi-wisteria.jpg) | ![和平岛的木桥、荷花和湖心亭](huajiachi-island.jpg) |

两条路线都可以步行、骑车或开车。在金圈内停稳片刻即开始挑战，也可在手记中选择「直达此站」。完成三站后，点「保存明信片」下载本校区的 PNG 纪念卡。自由练习单独计分，不影响收集进度。

## 地图与建模范围

坐标按米计算，东向为 X 正方向，南向为 Z 正方向。校园边界、已有建筑轮廓、路网和水系以 [OpenStreetMap 西溪校区](https://www.openstreetmap.org/relation/9346819)和[华家池校区](https://www.openstreetmap.org/way/331677437)为基础。建筑、桥梁、花木和标牌由程序生成。校外街区为远景。

| 校区 | 校内建筑轮廓 | OSM 轮廓 | 估算补绘 | 可进入楼宇 |
| --- | ---: | ---: | ---: | ---: |
| 西溪 | 56 | 33 | 23 | 12 |
| 华家池 | 94 | 32 | 62 | 6 |

- 西溪对照了[浙大教职工手册中的校园图](https://hr.zju.edu.cn/_upload/article/files/f3/61/d95aa7944cc99f47b9bf9bd3a583/a5fcc98d-1d91-4dfe-af97-83c641061e39.pdf#page=147)、[西溪三维示意图](https://www.uwa.edu.au/study/-/media/UWAFS/Docs/UWA-Learning-Centres/Semester-2---2021/UWA-Study-Centre-ZJU.pdf#page=20)和[南门实景](https://commons.wikimedia.org/wiki/File:201907_Gate_of_ZJU_Xixi_Campus.jpg)。
- 华家池参考了[浙大校园影像](https://sce.zju.edu.cn/79511/list.htm)、[华家池校区示意图](https://www.uwa.edu.au/study/-/media/UWAFS/Accordions/International/UWA-Learning-Centres/Brochures/UWA-Study-Centre-ZJUV2.pdf#page=11)和[浙大紫藤长廊介绍](https://www.zju.edu.cn/2016/1209/c32810a1515520/page.htm)。

补绘部分的位置和形状、层高、立面、室内分区、路宽和绿化按公开图件及游玩需要估算。游戏中的开放范围和交通为模拟。以上截图均来自游戏，参考照片与地图图像未打包。

## 开发与数据更新

在仓库根目录运行 `npm ci` 和 `npm run dev`。可在本地地址后添加 `?campus=xixi&start=m4` 直接驾驶，或添加 `?campus=huajiachi&start=bike` 直接骑行。使用 `start=gate` 从校门步行出发。省略校区参数时默认进入舟山。

运行 `npm test` 检查建筑通行、地表、车辆、直达点和小游戏规则。运行 `npm run offline` 生成包含三张地图的 `dist/ZJU-Zhoushan.html`。离线版保留了原文件名。

`src/branches/` 包含校区数据、地标、路网、手记和小游戏。更新数据时依次运行 `python tools/xixi_osm.py`、`python tools/huajiachi.py`、`python tools/surroundings.py`。也可以传入脚本开头说明的本地 OSM XML 文件或目录。更新后需重新核对地标、入口、车辆和碰撞边界。

地理数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。数据文件保留来源和原点坐标。
