# 舟山校区地标漫游

![傍晚的南门、校名石与启真塔](zhoushan-gate.jpg)

安装依赖后运行 `npm run dev`，在终端给出的网址后加上 `?start=south`，从南门广场出发。要离线游玩，运行 `npm run offline` 后双击 `dist/ZJU-Zhoushan.html`。这个单文件包含四个校区，约 105 MiB，进入相应校区时才解码所需模型。首次安装依赖的命令为 `npm ci`。

想先选床位、找藏品或撸猫，可以按 **I** 打开[舟山生活手账](life.md)。

## 三条步行路线

**从图书馆走进凝思亭。** 按 **M** 前往图书馆，正对大台阶向前走。门会自动打开。按 **2** 切到第一人称，门厅左边是海洋文献阅览室，右边是开架书库。沿走廊继续向前就到达中庭。按 **T** 两次看灯笼和窗灯。原路下楼，右手边能找到智海楼的侧门。

| 图书馆与大台阶 | 进入一层门厅 |
| --- | --- |
| ![图书馆红砖深窗与高台](zhoushan-library.jpg) | ![角色从大台阶进入自动门](zhoushan-steps.jpg) |
| 门厅吊顶、导视和地面嵌条 | 夜间的中庭和凝思亭 |
| ![图书馆室内布局预览](life/library.jpg) | ![八角亭与夜间窗灯](zhoushan-pavilion.jpg) |

**从启真湖看教学楼。** 由教学楼门口走向湖边，回头看浮雕和水中的倒影。按 **B** 搜索海工楼，选择西侧门进入庭院通道。再搜索圆池馆，点楼名直接进入操纵性水池，点「门口」可从室外看门廊。

![教学楼面向启真湖的石屏与瓦檐](zhoushan-lake.jpg)

| 海工楼 | 圆池馆正门 |
| --- | --- |
| ![海工楼石门廊和陶砖分格](zhoushan-engineering.jpg) | ![圆池馆门头与玻璃幕墙](zhoushan-basin.jpg) |
| 圆池馆室内 | 东海实验室 |
| ![操纵性水池、屋架与起重设备](zhoushan-inside.jpg) | ![东海实验室和玻璃连廊](zhoushan-donghai.jpg) |

**从生活区到运动区。** 前往教育超市，抬头可以看到龙泉楼的阳台和晾架。穿过宿舍区连廊，前往校医院、知味馆和体育场。下沉跑道边的双侧看台有钢架雨棚。体育馆内可以沿楼梯走上二楼篮球场。

![龙泉南楼和教育超市](zhoushan-residence.jpg)

| 启真塔 | 县工委旧址 |
| --- | --- |
| ![启真塔砖身与观景台](zhoushan-tower.jpg) | ![旧址白墙和灰瓦](zhoushan-history.jpg) |

在本地网址后加 `?start=library`、`?start=engineering`、`?start=teaching`、`?start=residence`、`?start=market`、`?start=canteen`、`?start=stadium` 或 `?start=donghai` 可以直达相应地点。**B** 列出 38 个建筑入口以及海创空间连廊。沿东门直行到图书馆，台阶左侧进入智海楼，右侧进入麦斯威。登台阶穿过东翼到达中庭，主厅西侧电梯可上二楼书亭、四楼自习室。二楼北侧有通往知味馆的连廊。可进入的室内以菜单列出的房间为准。部分楼上窗户使用随视角变化的虚拟房间，未开放所有楼层。

## 建模和资料

建筑布局沿用项目中的 OpenStreetMap 底图和已有游戏坐标。红砖、深窗、灰瓦屋面和院落关系参考[浙大建筑设计研究院项目照片](https://www.uad.com.cn/case_detail/19.html)。启真塔、凝思亭和校内景观参考[浙大校园地标图文](https://m.thepaper.cn/newsDetail_forward_18656595)。旧址和东海实验室另参考[浙江在线的旧址报道](https://zjnews.zjol.com.cn/dsxx/sgd/202105/t20210501_22470567.shtml)及[舟山日报的东海实验室报道](https://epaper.wifizs.cn/zsrb/2022-05/18/content_9970926.html)。

模型按公开资料和可行走空间估算。东海实验室采用游戏中缩放后的地块。室内陈设、灯具、纹样、局部设备和导视由项目自行设计，未逐栋实测。图中为 WebGL 游戏画面，部分使用固定机位隐藏界面。

| 独立 Blender 工程 | 主要内容 |
| --- | --- |
| [Gates](../models/ZhoushanGates.blend) | 南、北、东门的门房、校名石、砖柱和中轴牌坊 |
| [Library](../models/ZhoushanLibrary.blend) | 图书馆、学生活动中心、凝思亭、花池、智海楼侧门和大台阶 |
| [Courts](../models/ZhoushanCourts.blend) | 行政楼、教学楼、海工楼、港工楼、海科楼、智海楼 |
| [Halls](../models/ZhoushanHalls.blend) | 圆池馆、近海馆、水声馆和体育馆 |
| [Living](../models/ZhoushanLiving.blend) | 四座宿舍楼、两处连廊、教育超市、知味馆和校医院 |
| [Innovation](../models/ZhoushanInnovation.blend) | 东海实验室三座楼、海研楼、实验附楼和海际酒店 |
| [Heritage](../models/ZhoushanHeritage.blend) | 启真塔细部、大学精神石周围的景观与县工委旧址 |

七个 GLB 合计约 32.3 MiB，所有重复构件按实例展开约 271 万个三角形。浏览器按位置分组渲染，离开视野的构件可跳过绘制。门厅和家具采用独立的距离控制，远处仍显示玻璃门面。某一组精模下载失败时，保留原建筑、出入口与通行规则。

### 在 Blender 里查看和重建

打开 [ZhoushanCampus.blend](../models/ZhoushanCampus.blend)，保留同目录的上述七个工程和 [Qizhen.blend](../models/Qizhen.blend)、[QizhenLake.blend](../models/QizhenLake.blend)。总装通过相对路径链接九个源文件。切换时间轴第 1 至 8 帧可以查看全景、校门、图书馆、塔湖、实验馆、运动区、生活区和东海实验室。总装使用从游戏提取的简化建筑衬底、道路和地形，室内、动态材质和交互在游戏中查看。

已用 Blender 5.1.2 重建。安装 Node 依赖，在项目根目录运行以下 PowerShell 命令。确保 Blender 已加入 PATH，或者将命令中的 `blender` 换成可执行文件路径。门牌文字需要中文字体，可通过环境变量 `ZHIJIANG_FONT` 指向本机字体文件。

```powershell
foreach ($name in 'gates','library','courts','halls','living','innovation','heritage','campus') {
  blender -b --factory-startup --python-exit-code 1 -P "tools/build_zhoushan_$name.py"
  if ($LASTEXITCODE -ne 0) { throw "Blender failed on $name" }
}
npm test
npm run offline
```

七个分区脚本会重建同名工程和游戏模型。重建前请另存手工修改。只需刷新总装时，单独运行 [build_zhoushan_campus.py](../tools/build_zhoushan_campus.py) 即可。
