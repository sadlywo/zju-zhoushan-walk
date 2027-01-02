# 浙江大学校园漫游 · 之江、舟山、西溪与华家池

**[在线玩舟山 v6.0](https://sadlywo.github.io/zju-zhoushan-walk/?start=south&v=60)　·　[从大一报到](https://sadlywo.github.io/zju-zhoushan-walk/?start=career&v=60)　·　[楼宇导览](https://sadlywo.github.io/zju-zhoushan-walk/?start=explore&v=60)　·　[海洋科研](https://sadlywo.github.io/zju-zhoushan-walk/?start=research&v=60)　·　[联机](https://sadlywo.github.io/zju-zhoushan-walk/?start=crew&v=60)**

## 舟山 6.0　从南门报到到图书馆授位

按 **Tab** 或点右上角手机，打开「四年生涯」。每学年可以选 7 天或 15 天。大一入住、认识室友、选课、加入社团。以后每学年多开放一门专业课。去教学楼上课、图书馆交作业，回寝室过夜才会推进日期。每年至少到课一次并答完五道期末题才能结业，错过可以重修。手机里的「大学生涯」也保留了单独的短学期。

| 南门社团招新 | 航次报告 |
|---|---|
| ![南门招新实机画面](docs/activities/booths60.jpg) | ![声呐与 CTD 记录](docs/activities/report60.jpg) |

- [今日校园](https://sadlywo.github.io/zju-zhoushan-walk/?start=events&v=60)可参加招新、运动会和毕业照活动。四季影响景观和天气，遇到停课可在寝室上网课。去[通讯录](https://sadlywo.github.io/zju-zhoushan-walk/?start=contacts&v=60)约饭、自习、打网球或兜风。NPC 朋友圈和论坛是本地模拟。
- [楼宇导览](https://sadlywo.github.io/zju-zhoushan-walk/?start=explore&v=60)可找楼梯、电梯、智海楼、实验工作站、寝室卫浴、商业街和西码头。知味馆排队取餐后，到门口归还餐盘。[新增 Blender 工程](models/ZhoushanSecond.blend)可用[构建脚本](tools/build_zhoushan_second.py)重建。
- 选导师课题、航线和仪器，搭紫金港号完成实验。记录在船上生成，回东海实验室分析、提交并导出。还可直接玩[沉船](https://sadlywo.github.io/zju-zhoushan-walk/?start=wreck&v=60)、[牧场](https://sadlywo.github.io/zju-zhoushan-walk/?start=farm&v=60)、[潜水器](https://sadlywo.github.io/zju-zhoushan-walk/?start=sub&v=60)、[水下摄影](https://sadlywo.github.io/zju-zhoushan-walk/?start=photo&v=60)、[污染调查](https://sadlywo.github.io/zju-zhoushan-walk/?start=pollution&v=60)和[救援](https://sadlywo.github.io/zju-zhoushan-walk/?start=rescue&v=60)。
- 大二起可以实习，大三结业后可答辩和登记去向。游戏内推免要求学业均分和科研报告各达到 75 分并通过实习。四学年、实习、科研、答辩和去向登记完成后，在「四年生涯」中参加典礼。
- 按 **O** 创建直连房间。队友可在[组队委托](https://sadlywo.github.io/zju-zhoushan-walk/?start=contracts&v=60)一起接单，完成后各自领取报酬。回车打开好友列表邀请合住。汽车停稳后按 **Y** 逐一搭乘，M4、普通轿车和 SUV 可坐四人，双座跑车可带一人。乘客按 **E** 下车。
- 同一篮球场按 **E** 捡球，按 **Y** 邀请参赛。开赛后 **Y** 传球、空格投篮或抢断。操场支持八人竞跑、散步和 4 对 4 足球。驾驶汽车按 **Q** 选择三站锦标赛，第三站双倍积分。
- 「云存档」可直接导出、导入进度文件。公开网页默认使用本机存档和直连联机，没有启用公网常驻服务。[自托管与验证说明](docs/zhoushan-60.md)列出了可选的 Node 和 Cloudflare 运行方式。

楼宇内部、商铺、学业规则和海洋读数均属游戏模拟。部分室内按楼层独立加载。项目与学校官方系统无关。

**[舟山校区地标与 Blender 工程](docs/zhoushan.md)　·　[之江校区游玩指南与建模依据](docs/zhijiang.md)　·　[西溪与华家池游玩指南](docs/campuses.md)**

在开始界面选择校区，途中按 **C** 或点击左上角校名切换。按 **M** 选地点或找车，**E** 上下车，**B** 找楼宇入口。按 **N** 打开手记，在之江挑战钟楼回响，在西溪收集诗笺、连字成诗，在华家池沿湖寻荷、抓拍蜻蜓。完成三站就能保存校区明信片。

本地运行 `npm ci` 和 `npm run dev` 即可体验四校区。运行 `npm run zhijiang` 后双击根目录的 `浙江大学四校区漫游.html`，直接从之江钟楼石阶出发。常规离线版 `dist/ZJU-Zhoushan.html` 从舟山开始。

## 之江校区

从石阶向上走，穿过同怀堂拱门就能看到草坪对面的慎思堂。往东走到小礼堂和情人桥，按 **T** 切换暮色和夜景，按 **3** 从钱塘江上方俯瞰校区。可在 [Blender 总场景](models/ZhijiangCampus.blend) 里查看五处精建地标和校园布局。

![之江钟楼与石阶实机画面](docs/zhijiang-steps-clear.jpg)

西溪图书馆南楼、华家池东西大楼和奋进广场的精细模型仍可游览。之江、西溪与华家池各有六款可驾驶汽车，上车后按 **2** 进入驾驶舱。外观设置可跨校区使用，出生点按校区保存。

## 舟山校区

### v5.2 游玩入口

[从南门出发](https://sadlywo.github.io/zju-zhoushan-walk/?start=south&v=52)　·　[大学生涯](https://sadlywo.github.io/zju-zhoushan-walk/?start=semester&v=52)　·　[赶海](https://sadlywo.github.io/zju-zhoushan-walk/?start=tide&v=52)　·　[潜水](https://sadlywo.github.io/zju-zhoushan-walk/?start=dive&v=52)　·　[水下机器人](https://sadlywo.github.io/zju-zhoushan-walk/?start=rov&v=52)　·　[创建联机房间](https://sadlywo.github.io/zju-zhoushan-walk/?start=crew&v=52)

进入舟山后，按 **Tab** 或点右上角手机。第一排可以报到、查校园卡和接委托，第二排是海洋调查和垂钓榜。随时可以继续自由漫游。参见[版本说明、操作和实测范围](docs/zhoushan-52.md)。

| 浅海藻林 · 水下摄影 | 沉船礁区 · 采样与回收 |
| --- | --- |
| ![潜水](docs/activities/dive52.jpg) | ![水下机器人](docs/activities/rov52.jpg) |

### v5.2 海岸调查

在惠民桥码头的三个调查点按 **E** 或从手机进入。跟随雷达调查 12 项样本。按 **N** 换目标、**C** 对准，靠近后按 **F**。打开展示页可拖动旋转，按 **B** 查看图鉴和切换样线。赶海时按 **T** 试低潮模拟，水下按 **Q / R** 下潜或上浮，**L** 开灯。**H** 查看教学，**E** 先关面板再返回码头。

### v5.1 好友与组队

使用相同版本，按 **O** 建立最多 8 人的房间。回车开聊天，发动作、加好友或邀请参观寝室。体育馆有两人台球和 2 至 8 人分道游泳，驾驶汽车按 **Q** 参加 2 至 8 人码头赛。可以在停稳的车旁搭乘，或分车跟随共享集合点。紫金港号按船长、仪器员、实验员和记录员分工。垂钓榜统计当前房间在线成员的鱼获。

| 校园手机 | 码头竞速 |
| --- | --- |
| ![舟山校园手机](docs/activities/phone52.jpg) | ![两人竞速](docs/activities/convoy52.jpg) |

### v5.0 大学生涯

选七天或十五天学期，领取床位、认识室友、激活本期校园卡，从三门课程中选两门。按课表到教学楼上课和考试，图书馆四楼交作业。参加五个社团之一，在东海实验室读温盐剖面，出海完成调查。回寝过夜才推进日期。期末按学业、资产、体能、精神、人际和科研生成结业档案，保留原校园卡的每日积分。

| 龙泉南楼 · 双人寝室 | 东海实验室 · 温盐剖面 |
| --- | --- |
| ![寝室与室友](docs/activities/dorm52.jpg) | ![采样与分析](docs/activities/profile52.jpg) |

### v4.8 至 v4.9 校园生活

[通讯录](https://sadlywo.github.io/zju-zhoushan-walk/?start=contacts&v=52)　·　[我的寝室](https://sadlywo.github.io/zju-zhoushan-walk/?start=myDorm&v=52)　·　[去找猫](https://sadlywo.github.io/zju-zhoushan-walk/?start=cats&v=52)　·　[接外卖](https://sadlywo.github.io/zju-zhoushan-walk/?start=delivery&v=52)　·　[改装 M4](https://sadlywo.github.io/zju-zhoushan-walk/?start=garageMod&v=52)

天气、光照、风和湿地表随校园时间变化。手机里可以调整天气、时段、画质和相机。按 **H** 隐藏或恢复界面。在校园里结识有不同作息的同学、和散步三人组交朋友、布置寝室、养猫、骑电瓶车送外卖，用校园卡支付改装和家具。

### v4.7.0 南门到码头竞速、图书馆东台阶与体育馆新项目

[开 M4 跑码头赛](https://sadlywo.github.io/zju-zhoushan-walk/?start=roadRace&v=4.7.0)　·　[图书馆东台阶](https://sadlywo.github.io/zju-zhoushan-walk/?start=eastSteps&v=4.7.0)　·　[二楼书亭](https://sadlywo.github.io/zju-zhoushan-walk/?start=lobby&v=4.7.0)　·　[四楼自习](https://sadlywo.github.io/zju-zhoushan-walk/?start=study4&v=4.7.0)　·　[海创空间](https://sadlywo.github.io/zju-zhoushan-walk/?start=makers&v=4.7.0)　·　[麦斯威](https://sadlywo.github.io/zju-zhoushan-walk/?start=maxwell&v=4.7.0)　·　[打台球](https://sadlywo.github.io/zju-zhoushan-walk/?start=billiards&v=4.7.0)　·　[游泳](https://sadlywo.github.io/zju-zhoushan-walk/?start=swim&v=4.7.0)

**南门到惠民桥码头**　独自驾驶汽车时按 **Q** 选赛道。东线滨海快线约 1.55 公里，经过 17 道门，西线连续弯道约 1.01 公里，经过 14 道门。辅助驾驶时按住 **W** 或向前推摇杆，左右转向可接管方向。也可以选择手动驾驶。穿门按钮亮绿时按 **Q**，成功穿门减 0.8 秒。**R** 复位加 3 秒，**Esc** 退赛。与领航幻影比拼用时，按路线、车型和驾驶模式分别保存个人纪录。比赛为单人计时，联机搭乘时请先让乘客下车。

**东门到图书馆**　从东门直行，正对图书馆时，左边是[智海楼东侧门](https://sadlywo.github.io/zju-zhoushan-walk/?start=zhihaiEast&v=4.7.0)，右边是一楼麦斯威。按 **E** 预览三款拿铁和三种甜品，用校园卡付款，可直接享用或打包到 **Z** 餐袋。登上两段共 28 级石阶，穿过东侧门洞到中庭，再进图书馆主厅。一楼可归架，二楼共享大堂设有木构书亭，四楼有五个自习座位。按 **4**、**5** 选择屏幕上对应楼层，或在西侧电梯前按 **E**。自习计入校园卡的每日学习时长。

**图书馆到知味馆**　二楼从书亭往北走，按 **E** 进入空中连廊。沿廊步行，在海创空间调节风机、观察水下机器人模型。走到尽头按 **E** 下楼到食堂，也可按 **4** 回图书馆、按 **5** 去知味馆。在知味馆按 **7** 返回连廊。按 **B** 可搜索建筑和海创空间。本次室内、展品和通道按校园方位及功能设计，尺寸和店内定价均为游戏设定。

**体育馆一楼**　前往台球室或泳池入口按 **E**。台球用鼠标或触屏瞄准，**A / D** 微调，按住空格蓄力、松开击球。16 杆内先清五颗彩球，最后打黑 8。自由泳用 **A / D** 交替划水，在 25 米池壁按空格转身，完成 50 米折返。两项均支持触屏，**V** 切换视角，**R** 重开，**E** 或 **Esc** 离开。

| 南门发车 | 东门方向的图书馆 |
| --- | --- |
| ![南门起跑灯与领航车](docs/activities/port-race.jpg) | ![东台阶、智海楼与麦斯威入口](docs/activities/library-east.jpg) |
| ![二楼海韵书亭](docs/activities/library-lobby.jpg) | ![四楼自习](docs/activities/library-study.jpg) |
| ![海创空间连廊](docs/activities/makers-bridge.jpg) | ![麦斯威拿铁点单](docs/activities/maxwell-coffee.jpg) |
| ![体育馆台球室](docs/activities/billiards.jpg) | ![泳池自由泳](docs/activities/swim.jpg) |

### v4.6.0 校园卡、单人静室与联机搭乘

[打开校园卡](https://sadlywo.github.io/zju-zhoushan-walk/?start=term&v=46)　·　[归架赚餐费](https://sadlywo.github.io/zju-zhoushan-walk/?start=books&v=46)　·　[东海实验室单人静室](https://sadlywo.github.io/zju-zhoushan-walk/?start=quiet&v=46)　·　[骑电瓶车](https://sadlywo.github.io/zju-zhoushan-walk/?start=scooter&v=46)　·　[驾驶蓝色 M4](https://sadlywo.github.io/zju-zhoushan-walk/?start=m4&v=46)

在舟山按 **Z** 或点「校园卡」。选 **7 天**或 **15 天**可参加考核，报名当天算第 1 天。也可以继续自由漫游。游戏以回寝确认过夜划分日期，离线不会扣状态，切换昼夜只改变光照。

| 校园卡与每日目标 | 东海实验室 · 单人静室 |
| --- | --- |
| ![余额、状态与学习目标](docs/activities/student-card.jpg) | ![资料室旁的单人自习位](docs/activities/quiet-study.jpg) |
| ![M4 驾驶员视角看副驾同学](docs/activities/passenger.jpg) | ![骑电瓶车经过南门](docs/activities/electric-scooter.jpg) |

1. **赚钱吃饭**　开局有 ¥50。到图书馆中央走廊按 **E**，依照索书号首字母把三本书放回对应书架。每天第一轮 ¥20，后续每轮 ¥6。按 **N** 接舟山委托，每次完成能赚 ¥12–36。知味馆按下单金额扣款，吃一口恢复一部分饱腹度。到教超鲜食区或左侧远端收银台买食品，库迪咖啡能提神、减轻疲劳。离开时剩余的餐食和咖啡会放进「餐袋与账单」。全部使用游戏币。
2. **学习运动**　从东海实验室主楼穿过门厅，到长桌按 **E** 选座，或在交流室前左转走进单人静室。阅读时累计时长，暂停或切到后台停止计时。跑步、骑单车、划艇、球类和力量训练都会计入有效运动，强度影响进度。运动消耗饱腹、增加疲劳，体力充足时提升精神。过饿或过劳会降低奔跑速度。
3. **回寝结算**　按 **Z** 办理入住，选择床位，之后可回寝查看今天的成绩。确认过夜后疲劳归零，精神增加 14，饱腹减少 12。每天学习 30 秒占 40 分、运动 45 秒占 15 分、收入 ¥20 占 10 分。睡前饱腹 65、精神 80、疲劳不高于 55 分别可得 15、10、10 分，未达标按比例给分。最后一天过夜时显示每日记录和平均分。考核结束仍可继续游玩，保留 15 项成就的解锁记录。
4. **载同学**　按 **O** 组队，司机把汽车停稳。队友走到车旁按 **Y** 申请，司机按 **Y** 同意或 **U** 拒绝。每车有一个乘客位，按 **E** 离开。蓝色 M4 和五款跑车支持 **V** 切换副驾和追车视角，轿车与 SUV 使用跟车视角。司机下车或离线后会结束搭乘。
5. **充电**　按 **M** 选「找车」。南门、图书馆、学生宿舍、教学楼、体育馆、东海实验室、惠民桥码头、圆池馆各有一辆电瓶车和一处充电站。绿色闪电标记表示充电桩。骑行时仪表显示剩余电量、方向和距离。满电约跑 2.8 公里，没电能推行。距桩 3.5 米内停稳自动充电，下车后继续充电，车位和电量只在当局保留。

这版也修正了猫咪落脚高度、眨眼和短耳在抚摸时的穿模。慢网下可以先和简化模型互动，精细模型加载完成后会自动替换。

个人校园卡保存在本浏览器的 `zhoushan.student.1`，与宿舍、委托、藏品等既有存档并存。不同浏览器、设备和离线文件各自保存，联机不会共享钱包或考核成绩。同一浏览器的同源标签页共用一张卡，建议同一时间只操作一页。

### v4.5.0 和同学打球、跑步、吃饭与自习

**约同学比赛**　点下表中的链接直接进场。点「联机组队」或按 **O** 创建房间，等跨设备连接就绪后再复制邀请链接。从球馆发出的邀请会带队友进相同项目，在操场比赛中发出的邀请会带队友加入活动。房间最多 8 人，球拍类每场两人。房主请保持网页打开。

| 直接游玩 | 开始与操作 |
| --- | --- |
| [体育馆一楼 · 乒乓球](https://sadlywo.github.io/zju-zhoushan-walk/?start=pingpong&v=45) | 双方都点「匹配队友」，空格发球或回击，A / D 瞄准，W / S 选旋转。先得 11 分且领先 2 分获胜。 |
| [网球单打](https://sadlywo.github.io/zju-zhoushan-walk/?start=tennis&v=45) | 同样点「匹配队友」。WASD 移动，空格发球，长按稳妥回球或迎球轻按快攻。先得 5 分获胜。两项都能结束对战、切回分级陪练。 |
| [体育场 · 400 米竞跑](https://sadlywo.github.io/zju-zhoushan-walk/?start=race&v=45) | 第一位参赛者等队友入场后按 Enter 发令。按 W 或点自动跑，按住 Shift 冲刺，留意体力条。分道起跑，终点按用时排名。 |
| [结伴散步](https://sadlywo.github.io/zju-zhoushan-walk/?start=walk&v=45) | 沿跑道并排行走 120 米，有人点暂停时大家一起等候。也可到[外侧步道](https://sadlywo.github.io/zju-zhoushan-walk/?start=stroll&v=45)找青鸟、黄猫和白兔。 |
| [操场足球](https://sadlywo.github.io/zju-zhoushan-walk/?start=football&v=45) | 靠近自动带球，转动视角瞄准高亮球门，按住 F 蓄力，松开射门，R 传球给队友。单人可以练习，联机自动分为青、橙两队。 |

| 网球联机 | 乒乓球联机 |
| --- | --- |
| ![网球场对拉](docs/activities/tennis-duel.jpg) | ![一楼双人乒乓球对战](docs/activities/table-duel.jpg) |

**校园生活**　按 **B** 搜索楼宇，进门后看 **E** 键提示。下面的链接可以直接到互动点。

- **[知味馆 · 海鲜小炒](https://sadlywo.github.io/zju-zhoushan-walk/?start=seafood&v=45)**　从正门进来向左走。可以单点红烧带鱼、葱油沙蛤，也能跨五个窗口选一至三样菜。取餐后入座，点击「吃一口」或根据话题和同桌聊天。食堂位于图书馆北侧，位置参考[浙大后勤餐饮指南](https://zulg.zju.edu.cn/guide/food.htm)和[知味馆建筑轮廓](https://www.openstreetmap.org/way/543898179)。室内参考[一楼餐厅公开报道](https://www.sohu.com/a/277523575_329003)与玩家描述。
- **[教育超市 · 库迪小站](https://sadlywo.github.io/zju-zhoushan-walk/?start=coffee&v=45)**　教超扩至约 356 平方米。经过速食、零食、文具和日化货架，在后方右手边选美式、拿铁或生椰拿铁，选冷热、下单，制作完成后点「喝咖啡」。
- **[遵义南楼](https://sadlywo.github.io/zju-zhoushan-walk/?start=twin&v=45)、[遵义北楼](https://sadlywo.github.io/zju-zhoushan-walk/?start=twinNorth&v=45)**　沿走廊到底，新开放的 105、106 均为双人间。按 **I** 选楼、房号和床位，入住后可以直接回寝。
- **[菜鸟驿站](https://sadlywo.github.io/zju-zhoushan-walk/?start=parcel&v=45) 和 [自助洗衣房](https://sadlywo.github.io/zju-zhoushan-walk/?start=laundry&v=45)**　位于遵义南楼朝向龙泉楼的两个店面，按 **M** 选 24 或 25 号。用取件码找到货架和格口，拿到取件台扫码。洗衣房有四台洗衣机和四台烘干机，离开后仍会计时，完成时可回来取衣。
- **[东海实验室 · 学生休息交流室](https://sadlywo.github.io/zju-zhoushan-walk/?start=study&v=45)**　穿过主楼门厅沿中央走廊直行，玻璃隔断两侧有资料和茶歇区。在长桌旁的五把椅子中选一把开始自习，可暂停、结束并累计时间。实验区参考[浙大公开介绍](https://www.zju.edu.cn/2022/0518/c41532a2548858/pagem.htm)，未找到可核实的室内平面图，房间划分按用途和玩家描述设计。

| 知味馆与同桌聊天 | 在交流室做笔记 |
| --- | --- |
| ![点餐后与同桌交谈](docs/activities/canteen.jpg) | ![学生交流室的自习座位](docs/activities/study.jpg) |

体育活动通过房间同步。用餐对话由本机 NPC 提供，宿舍、取件、洗衣、咖啡与自习记录保存在本机浏览器。菜单、取件码、价格和消费均为游戏模拟。

### v4.4.0 紫金港号科考航次与联机组队

[直接出海做实验](https://sadlywo.github.io/zju-zhoushan-walk/?start=expedition&v=44)　·　[在惠民桥码头组队](https://sadlywo.github.io/zju-zhoushan-walk/?start=crew&v=44)

按 **M → 找人 → 林老师**，靠近按 **E** 听取任务说明。接取「紫金港号科考航次」后，按 **E** 登船。也可以按 **N** 接主线，或直接上船按 **F** 加入科考。每站都有四段可重播的演示和一道读图题。答错可以再试，答对后写入航次记录，完成全部四站首次奖励 **180 分**。

| 站位 | 动手做什么 | 看懂什么 |
| --- | --- | --- |
| 港外测线 · 声呐与雷达 | 看雷达扫过海面，切到船底，跟踪声脉冲发射和返回 | 用声速和回波往返时间算出换能器到海底的距离 |
| 混合水域 · CTD 布放 | 把采水架吊出舷，降到 24 米，再提升到 8 米闭瓶 | 比较连续温盐剖面与特定深度的瓶样 |
| 潮流断面 · ADCP 测流 | 调平探头，观察四束声波和悬浮颗粒的散射 | 结合剖面上的箭头判断不同水层的流向和流速 |
| 湾内沉积区 · 垂直贯入取样 | 下放重力取样器，观察管口贯入、抓芯瓣闭合和柱样回收 | 区分水深、贯入量和回收样长 |

| CTD 回升闭瓶 | 取样器回收分层柱样 |
| --- | --- |
| ![林老师讲解八米闭瓶与温盐剖面](docs/activities/ctd.jpg) | ![回收后的取样器与柱样顶底方向](docs/activities/core.jpg) |

**操船与实验**　按 **W / S** 控制推进，**A / D** 转舵，按住空格制动。按 **F** 可辅助航行到下一站，手动操船可接管。驶入半径 23 米的青色站圈并减速到 0.35 米/秒以内，按 **F** 开始实验。每段结束后按 **空格 / Enter** 继续，按 **R** 重播，按 **1 / 2 / 3** 答题。看完记录按 **F** 继续。触屏直接点对应按钮。

**和同学一起玩**

1. 在舟山校区按 **O** 或点「组队」。房主输入昵称、创建房间，看到「跨设备房间已开启」后复制邀请链接给同学。房间最多容纳 8 人，包含房主。
2. 队友打开邀请链接，输入昵称并点「加入」，也能手动输入 12 位房间码。进入后按 **M** 查看队友位置。只把邀请发给可信的人，点对点连接可能向队友暴露网络地址。
3. 每名队员都到 **23 号惠民桥码头** 按 **E** 登船并加入科考。先登船的人掌舵，船长可以指定换岗。按屏幕提示布放仪器、推进演示、给出建议和提交答案，共用同一份航次进度。个人奖励保存在各自浏览器中。
4. 在岸上也可一起按 **N** 接取「力量四项」或「猫咪的信任」，之后完成的对应动作会计入同任务队友的进度。

**联机范围**　[GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) 提供静态网页。创建或加入房间后，浏览器通过 [PeerJS](https://peerjs.com/client/faq) 公共信令建立 WebRTC 连接，同一浏览器的标签页也可通过 BroadcastChannel 通信。房主负责转发队员状态、模拟船舶和判定实验步骤。房主离开会解散队伍，部分网络环境可能无法连接。路人、普通交通和场景碰撞仍在各自设备上模拟。单人模式不需要连接组队服务。

**建模依据**　采水架参照 [Sea-Bird SBE 32 规格表](https://www.seabird.com/hubfs/Product%20Assets/SBE%2032/Datasheets/datasheet-32-Jul16.pdf?hsLang=en) 的 12 瓶、每瓶 5 升配置。四束流速计参照 [Teledyne Workhorse II](https://www.teledynemarine.com/en-us/products/SiteAssets/RD%20Instruments/wh_ii_datasheet_04_2023.pdf)。取样管参照 [KC Denmark 重力取样器](https://www.kc-denmark.dk/products/sediment-samplers/gravity-corer/gravity-corer-oe101%2C6-mm.aspx)。原理可查阅 NOAA 的[声呐测距](https://oceanservice.noaa.gov/facts/sonar.html)与[多普勒测流](https://origin.oceanexplorer.noaa.gov/technology/acoust-doppler/)介绍。以上为教学参考机型，未核实紫金港号实际搭载的具体型号。站位和读数为模拟数据，动画时间、剖面比例和局部结构为便于观察做了调整。

### v4.3.0 惠民桥码头与紫金港号

[在惠民桥码头出生](https://sadlywo.github.io/zju-zhoushan-walk/?start=harbor)　·　[直接掌舵](https://sadlywo.github.io/zju-zhoushan-walk/?start=zijin)　·　[杠铃深蹲](https://sadlywo.github.io/zju-zhoushan-walk/?start=squat)　·　[看猫咪](https://sadlywo.github.io/zju-zhoushan-walk/?start=cats)

从南门出校，沿海天大道向西走近道，或向东经过浙大路。两条路线在惠飞路汇合，再转入华定路，跟着蓝色路牌到达惠民桥码头。可以步行、骑车或开车。按 **M** 也能直达 **23 号**。车停岸边，穿过门架，沿栈桥走到浮桥中央的黄线，按 **E** 登船。

| 操作 | 键盘与鼠标 |
| --- | --- |
| 前进、倒车 | 按住 **W / S**，松开后依靠惯性滑行 |
| 左舵、右舵 | **A / D**，离泊时左转驶向开阔水面 |
| 制动 | 按住空格至停船 |
| 环视、切换机位 | 拖动环视，滚轮调整距离。**1** 船外，**2** 驾驶室，**C** 切换 |
| 返港下船 | 按 **E** 或 **Esc** 返回惠民桥码头 |

触屏使用船舵和车钟按钮。小海图的橙点表示泊位，圆环表示距船 100 米。航区有岸线、浅礁、作业船、浮桥和航标碰撞，受阻时可反向操车。

| 离开惠民桥 | 驾驶室 |
| --- | --- |
| ![紫金港号离泊](docs/activities/zijin.jpg) | ![驾驶室视角](docs/activities/bridge.jpg) |

船按[浙江大学公布的实船尺度](https://ocac.zju.edu.cn/2014/1210/c50537a2093503/pagem.htm)建模，全长 29.8 米，最大宽度 5.6 米，吃水 1.1 米，最高航速 15 节。参考[交付时的船舶和码头照片](https://www.zju.edu.cn/2015/0427/c32861a1519796/pagem.htm)、[实船侧面照片](https://zoceanc.zju.edu.cn/2026/0224/c54914a3134938/page.htm)和[惠民桥出航报道](https://www.thepaper.cn/newsDetail_forward_24747999)重建船体、驾驶室和折臂吊。道路与岸线参考 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 及 [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer)。泊位、建筑、仪表和操船手感为游戏近似还原。

### 体育馆一楼与湖畔活动

[乒乓球单打](https://sadlywo.github.io/zju-zhoushan-walk/?start=pingpong)　·　[力量四项](https://sadlywo.github.io/zju-zhoushan-walk/?start=fitness)　·　[猫咪的信任](https://sadlywo.github.io/zju-zhoushan-walk/?start=pet)　·　[湖畔合唱](https://sadlywo.github.io/zju-zhoushan-walk/?start=choir)　·　[草地上的小蛇](https://sadlywo.github.io/zju-zhoushan-walk/?start=snake)

体育馆一楼拓宽至 39 米。面向中央楼梯，左边是三张球台，右边是四处训练位。可以沿窗跑动，沿后墙绕过器材。馆内按 **4 / 5** 前往球台或健身房，走到器材前按 **E** 开始，再按 **E** 离开。按 **7** 上下楼。

| 乒乓球单打 | 健身房 |
| --- | --- |
| ![乒乓球实机对打](docs/activities/pingpong.jpg) | ![健身房实机硬拉](docs/activities/deadlift.jpg) |

- **乒乓球**　用 **1 / 2 / 3** 选择休闲、标准、挑战。空格发球，按住挡球，在迎球时点按快攻。**A / D** 移动和瞄准，**W / S** 选上旋或下旋。触屏可点方向、旋转和挥拍按钮。按每秒 240 次计算飞行、空气阻力、旋转与触台反弹。每两分换发，10 平后每分换发，先到 11 分且领先两分获胜。游戏对瞄准和接球时机提供辅助。
- **力量四项**　按 **N** 接主线，也可找体育馆门廊的林跃。卧推、硬拉和杠铃深蹲各做三次，按住空格，在计时条进入绿色区时松开。深蹲时先等起杠后退站稳，完成三次后归架。交替划船按 **A、D、A、D** 完成四次，等哑铃回落再换手。可切换三个视角，四组训练顺序不限。按 **N → 前往目标** 可继续下一项。旧存档保留积分，第一次完成四项后更新计时。
- **猫咪的信任**　按 **N** 或找教超东侧的小榆接主线。靠近猫按 **E**，按住抚摸按钮或滑动，完成三次抚摸。四个品种、五种毛色的猫都可以随机长成纤瘦、匀称或圆胖体型，同一局内保持不变。教超门口能见到三种体型，生活手账也会标注。参考了 [Vuena 的 CC0 动物库](https://github.com/Vuena/free-low-poly-animals-cc0) 和 [Three.js 实时毛发渲染](https://github.com/piellardj/fur-threejs)，沿用项目中的 Blender 模型。
- **草地上的小蛇**　九处草地可能偶遇小蛇。它会沿地面游走，停下抬头吐信，玩家靠得太近时会加速离开。直达链接可在大学精神石附近观察一次。

| 教超门口的金桔 | 启真湖畔的合唱队 |
| --- | --- |
| ![抚摸金桔完成主线](docs/activities/pet.jpg) | ![五人合唱与节奏判定](docs/activities/choir.jpg) |

**湖畔合唱**　按 **M** 选「启真湖畔合唱」，走近舞台按 **E**。默认清唱，音条进入金线时按住空格或屏幕按钮，到末端松开。可选择有权使用的本地校歌录音，手动调节练习速度。可选麦克风模式在本机检测发声时长，建议佩戴耳机。游戏按入拍与持续时间计分，不识别歌词和音准。练习节奏独立生成，未附校歌录音或曲谱，音频不上传。

按 **I** 打开[舟山生活手账](docs/life.md)，挑选两人间或三人间，跟着线索寻找 20 件校园纪念物，也可以去教育超市门口找金桔。走近按 **E** 互动。四栋宿舍共开放 20 个房间和 48 个床位，入住后按 **C** 可以从自己的床边出发。

| 龙泉南楼 103 | 教超门口的金桔 |
| --- | --- |
| ![两人间的独立书桌和床位](docs/life/double.jpg) | ![抚摸橘白猫](docs/life/stroke.jpg) |

本分支加入七组舟山地标精模和 [Blender 校园总装](models/ZhoushanCampus.blend)。从南门走上图书馆大台阶，穿过门厅就能到凝思亭。按 **B** 可选 38 个建筑入口和海创空间连廊，按 **T** 看夜景。运行 `npm run offline`，双击 `dist/ZJU-Zhoushan.html` 即可离线游玩。实机截图、重建步骤与模型范围见[舟山地标指南](docs/zhoushan.md)。

![从启真湖看教学楼的浮雕、红砖窗间墙与瓦檐](docs/zhoushan-lake.jpg)

**[在线游玩](https://sadlywo.github.io/zju-zhoushan-walk/)　·　[和三位女生散步](https://sadlywo.github.io/zju-zhoushan-walk/?start=stroll)　·　[启真湖钓鱼](https://sadlywo.github.io/zju-zhoushan-walk/?start=fishing)　·　[直接上艇](https://sadlywo.github.io/zju-zhoushan-walk/?start=kayak)**

**v4.1.0** 有五张脸、三种体型和三套造型，共 45 种搭配。选择「知夏」「沐晴」或「清月」后，切换造型可试穿蓝白棒球外套、白色绿边卫衣和粉色针织开衫。发型也会随之切换。转头时马尾和长发有惯性，打招呼时眼角、眉尾和嘴角一起变化。详见[人物素材与重建说明](public/character/CREDITS.md)。

![五张脸的近景与全身预览](docs/character41.jpg)

舟山校区保留网球单打、体育馆二楼篮球场、实体围墙与出校提醒。也可以在启真湖的三个钓点收集 24 种鱼，挑战三条皮划艇航线。舟山校区有 144 位虚构行人、23 辆停放的汽车、22 辆可接管的行驶车辆、5 辆可骑的单车和 3 艘皮划艇。

[下载三校区离线版 ZJU-Zhoushan.html](https://github.com/sadlywo/zju-zhoushan-walk/releases/download/v4.0.0/ZJU-Zhoushan.html) · [查看版本](https://github.com/sadlywo/zju-zhoushan-walk/releases)

### 网球单打

[直接开赛](https://sadlywo.github.io/zju-zhoushan-walk/?start=tennis) 或按 **M** 选「网球场」，按 **E** 与电脑陪练对打。舟山两片、西溪五片、华家池一片、之江两片网球场都能开赛。

- 发球前或两分之间可以直接点选陪练难度，或按 **1 休闲 / 2 标准 / 3 挑战**。默认标准，换档保留比分，浏览器会记住选择。
- 休闲档的陪练反应较慢、回球较靠中路。标准档可以左右调动对方，迫使对方漏接、下网或打长。挑战档会更快地追球，回球也更贴近边线。
- 按 **空格** 发球或准备接发。圆环标记预计落点，**A / D** 左右移动和选落点，**W / S** 上网或后撤。
- 初次练习可以按住空格稳妥回球。想打快球，在球拍迎上来球时轻按空格。手机用摇杆和挥拍键。
- 球下网、出界或落地两次即决出这一分。先得 5 分获胜。按 **E** 离场。

![网球单打实机画面](docs/tennis.jpg)

### 体育馆二楼

[从体育馆门口出发](https://sadlywo.github.io/zju-zhoushan-walk/?start=gym)，进门直走，沿两段楼梯上到二楼。也可在馆内按 **7** 或点楼层名直达[二楼罚球位](https://sadlywo.github.io/zju-zhoushan-walk/?start=hoops)。按 **E** 捡球，轻按空格投篮。按 **E** 放球后可以沿原路下楼，或按 **7** 返回门厅。

![从门厅上二楼](docs/gym-stairs.jpg)

### 校门与围墙

四个校区都有围墙。地图中深灰线是墙，绿色标出校门。步行、骑车或驾车接近边界时出现出校提醒，离开后自动消失。舟山南门、北门和[东门](https://sadlywo.github.io/zju-zhoushan-walk/?start=east)预留通道，南门能往返东海实验室。门外可活动范围到护栏为止。围墙与岗亭依据已有地图轮廓和游戏通行范围布置，外观和体育馆内布局为模拟。

### 去哪里找人

按 **M → 找人**，点头像前往。面向同学按 **G** 打招呼，走近任务联络人按 **E** 交谈，可以展开追问、接取委托或直接开始活动。进行中的委托请先完成或放弃，避免传送导致中断。

| 人物 | 位置 | 互动 |
|---|---|---|
| 青鸟、黄猫、白兔 | 体育场外侧步道 | 按 G 或点「招呼」，三人停下来回应，随后重新挽手 |
| 渔舟 | 启真湖浅滩 | 学看浮漂，借竿试钓 |
| 凌波 | 皮划艇码头 | 自由练习或接取六门挑战 |
| 砚秋 | 图书馆前 | 接取骑行送件 |
| 怀川 | 大学精神石 | 接取点亮灯塔 |
| 海桐 | 东海实验室 | 接取东海观测 |
| 逐风 | 篮球场西侧 | 询问投篮技巧，前往罚球位 |
| 林跃 | 体育馆门廊 | 接取力量四项 |
| 小榆 | 教育超市东侧 | 接取猫咪的信任 |
| 林老师 | 惠民桥码头、紫金港号 | 接取科考航次，学习四站海洋实验 |

![舟山校区找人地图](docs/people.jpg)

### 启真湖垂钓

1. 打开[垂钓直达链接](https://sadlywo.github.io/zju-zhoushan-walk/?start=fishing)，或按 **M** 选「启真湖钓台」再按 **E**。选浅滩、草湾或深水，配蚯蚓、玉米、活虾或面饵。
2. 按住**空格**或屏幕按钮蓄力，松开抛竿。浮漂轻点时先等一等，等整支浮漂沉入水下，立即按住提竿。
3. 按住收线，鱼冲刺、张力接近红区时松开卸力。回到绿区继续收线，避免断线或松线跑鱼。第一尾较容易，之后可试试在深水用活虾挑战五星鳡鱼。
4. 上鱼后，鱼身每 8 秒自动旋转一圈。可暂停或拖动翻看腹背，滚轮和双指可放大。点「鱼头」「尾鳍」看特写，点「全身」复位。开启系统减少动态效果时，可手动点「旋转」。按 **回车** 或点「放流 · 继续垂钓」后才能再抛竿。
5. 按 **I** 打开三维图鉴，拖动鱼身旋转查看。当前浏览器会记录每种鱼的钓获次数和最重一尾的重量、长度。按 **E** 离开钓台。

![启真湖第一人称垂钓](docs/fishing.jpg)

![起鱼后放大查看鱼头](docs/activities/fish.jpg)

![按偏好钓点和鱼饵排列的 24 种游戏鱼类](docs/fish-atlas.jpg)

湖岸沿用仓库里的 OpenStreetMap 水域轮廓。[Blender 源文件](models/QizhenLake.blend)包含水面、湖床、驳岸、荷花、钓台和水榭。水深、设施、鱼种分布与钓法是游戏设定，未经实地测绘或生态调查。可用 Blender 5.1 在仓库根目录运行 `blender -b --factory-startup --python tools/build_qizhen_lake.py` 重建模型和网页所需的 GLB。

## 从南门出发

在[南门广场](https://sadlywo.github.io/zju-zhoushan-walk/?start=south)找右前方穿红衣服的小潮，按 **E** 或点「和小潮聊聊」。她会介绍校区和游览路线，还可以直接向她接取东海观测、骑行送件、六门挑战、点亮灯塔。校区介绍参考[浙大舟山校区简介](https://www.zjucce.zju.edu.cn/zh-cn/zhoushangxiaoqu.html)和[海洋学院实验设施介绍](https://atc.zju.edu.cn/about/detail-18.html)。

![小潮介绍校园和舟山委托](docs/welcome.jpg)

## 夜登启真塔

在本地新版中按 **T** 或点时段按钮，依次切换晴昼、黄昏和夜间。切换校区会沿用当前时段。

1. 在舟山按 **N** 接取「点亮灯塔」，或在游戏地址后加 `?start=beacon`。接取后自动入夜，从大学精神石旁的灯塔小径出发。
2. 循着沿途的路灯和指路牌上山，依次穿过黄圈。在塔门按 **E** 进门厅，再按 **E** 登上观景台。手机可点屏幕上的同名按钮。
3. 在夜间按 **E** 点灯。镜头会绕塔展示夜景，按 **P** 可拍照，按 **Esc** 或点「返回观景台」可提前结束。首次完成获得 120 分，之后每次入夜会自动亮灯。

想直接看灯塔，可以用 `?start=tower&time=night` 从塔门外出发。自由点灯不计分。接取委托后请步行上山，中途传送会取消任务。

![大学精神石旁的灯塔小径](docs/qizhen-trail.jpg)

| 晴昼 | 夜间点灯 |
| --- | --- |
| ![启真塔塔身与灯室](docs/qizhen-day.jpg) | ![夜间光束扫过校园](docs/qizhen-night.jpg) |

[查看灯室与双层环形护栏近景](docs/qizhen-lantern.jpg)

启真塔的外形和山路参考[公开照片](https://y2.ifengimg.com/d048595168338e17/2015/0811/re_55c999a92922f.jpg)、[校园航拍](https://www.zjuce.com/campus-45.html)和[浙江大学的游步道介绍](https://itc.zju.edu.cn/dangzb/2017/0618/c10702a519894/page.htm)。尺寸和道路按游戏地形估算，灯室、透镜、旋转光束与点灯任务属于游戏设计。

[Blender 源文件](models/Qizhen.blend)按建筑部位分组，塔身复用项目的红砖贴图。游戏加载[内嵌贴图的 GLB](public/models/qizhen.glb)，保留原有门厅和观景台碰撞。在项目根目录运行 `blender --background --factory-startup --python-exit-code 1 --python tools/build_lighthouse.py` 可重新生成两份文件。手工修改过的模型请先另存。

## 驾驶与碰撞

按 **M** 打开「找车」，前六辆是郭少的 M4 和五辆原创超跑。选车后按 **E** 上车，或通过下表直接开车。按 **W** 加速，**A / D** 转向，**S** 减速再倒车，**空格**刹车，按 **2** 看驾驶舱，按 **1** 回到车外。

| 直接驾驶 | 游戏内极速 | 出发位置 |
| --- | ---: | --- |
| [郭少的蓝色 M4](https://sadlywo.github.io/zju-zhoushan-walk/?start=m4) | 162 km/h | 南门广场，起步向左绕开石墙 |
| [绯红 Veloce GT](https://sadlywo.github.io/zju-zhoushan-walk/?start=veloce) | 198 km/h | 南门西侧，朝向西侧车道 |
| [流金 Fulmine R](https://sadlywo.github.io/zju-zhoushan-walk/?start=fulmine) | 216 km/h | 南门东侧，朝向东侧车道 |
| [冰蓝 Brezza S](https://sadlywo.github.io/zju-zhoushan-walk/?start=brezza) | 204 km/h | 图书馆前西侧车道，棕色双座敞篷 |
| [紫曜 Ombra X](https://sadlywo.github.io/zju-zhoushan-walk/?start=ombra) | 234 km/h | 东门方向的海研楼旁，双层尾翼赛道款 |
| [珠白 Lunga LT](https://sadlywo.github.io/zju-zhoushan-walk/?start=lunga) | 225 km/h | 海工楼南侧，铜色轮毂长尾款 |

不同车型的提速、制动和转向响应各有区别。轿车、SUV、巴士在玩家驾驶时的游戏内极速分别为 108、99、72 km/h。地下车库及坡道会限制加速。挡位按游戏车速显示，后视镜用于装饰，车外视角的司机采用简化模型。

![紫曜 Ombra X 的双层尾翼和赛道涂装](docs/ombra.jpg)

从[图书馆前的冰蓝敞篷](https://sadlywo.github.io/zju-zhoushan-walk/?start=brezza)出发，右前方有黑黄警示条纹的电线杆和一排行道树。按住 **W**，轻点 **D** 向右调整方向。轻碰会让树干或杆件晃动回正，速度够快时会撞倒它们。撞击角度、车速、车型和物体种类会影响倒向、车头偏转和损失的速度。

树木倒下会散落树叶、木屑并扬起尘土，路灯和电线杆会溅出火花。倒下的物体保留到刷新页面，步行可以通过，开车碾过会颠簸减速。仅玩家驾驶的汽车能撞倒这些物体。场景使用简化物理，倒下的物体不会连锁砸倒其他物体。

![冰蓝敞篷与倾倒中的路边电线杆](docs/pole-impact.jpg)

沿中轴开往图书馆，近处能看到分叉树枝、树皮纹理、随风摆动的树叶和林下草丛。远处的树木和车辆会减少细节以控制渲染开销。

![图书馆前的树木与草坪](docs/garden.jpg)

## 图书馆大台阶与智海楼

- 从[图书馆前广场](https://sadlywo.github.io/zju-zhoushan-walk/?start=library)出发，向前走上两段宽台阶，穿过图书馆门厅和中庭，可从学生活动中心另一侧下楼。游戏中的高台约 4.2 米，两段台阶共 28 级，尺寸按场景比例估算。
- 背对图书馆正门走到台阶底部，向右转，沿路牌走到[智海楼侧门](https://sadlywo.github.io/zju-zhoushan-walk/?start=zhihai)。也可以按 **B** 搜索「智海楼」，选择「智海楼·图书馆侧门」。进门后按 **4** 或 **5** 参观水下机器人展室和无人艇工坊。原来的智海楼入口仍可使用。

![图书馆大台阶和地面层的智海楼侧门](docs/library-steps.jpg)

## 宿舍区与大学精神石

- [遵义北楼](https://sadlywo.github.io/zju-zhoushan-walk/?start=zunyi) 和 [校医院](https://sadlywo.github.io/zju-zhoushan-walk/?start=hospital) 分别在 16、17 号锚点。沿宿舍区西侧主路往北，按路牌右转，两栋楼的门厅位于道路两侧。对准门口向前走，或按 **B** 搜索「遵义北」「校医院」「医务楼」。北侧山体和车道弯度按游戏通行空间调整。
- [大学精神石](https://sadlywo.github.io/zju-zhoushan-walk/?start=stone) 在 18 号锚点。模型根据[舟山校区揭幕照片](https://www.sohu.com/a/214544890_683769)绘制石形、花带与竺可桢题字。具体位置为估算，放在启真塔西侧山脚。到达后以第一人称看题字，按 **1** 切回跟随视角。

![启真塔山脚的大学精神石](docs/spirit-stone.jpg)

## 跳跃与舟山委托

- 步行和奔跑时按空格跳跃，触屏点「跳」。落地后可以再次起跳。持球、骑车、驾驶与划艇保留原有的空格操作。
- 按 N 或点「舟山委托」接取任务。东海观测要走进三个黄圈，各停稳 1.2 秒。骑行送件从南门东侧入校，在图书馆东侧刹停交付。六门挑战从码头上艇，按 Q 开赛。
- 打开委托册可以暂停、继续或放弃。力量四项、猫咪的信任首次完成分别获得 100、60 分。东海观测、骑行送件、六门挑战、点亮灯塔分别为 60、80、100、120 分。浏览器保存最佳用时，重玩不会重复加分，未完成的委托不跨页保留。
- 从南门沿中轴前往图书馆，沿途可看到细化的石墙分缝、红砖门柱、牌坊和窗格。划艇时可以从湖面回看教学楼石屏与岸边台阶。这些细节参照实景照片估算。

## 直接运行

1. 直接打开[在线版](https://sadlywo.github.io/zju-zhoushan-walk/)，无需登录。需要 v6.0 离线版时，在本分支运行 `npm ci`、`npm run offline`，打开 `dist/ZJU-Zhoushan.html`。旧版发行附件仍保留原版内容。
2. 使用支持 WebGL 2 的 Edge 或 Chrome。离线版双击文件即可打开。模型、天空和材质都已打包，可以离线运行。
3. 先点「清朗」「砚川」「知夏」「沐晴」或「清月」选脸型，再选体型和「晴海」「松风」或「落樱」造型。点「预览走路」可以依次切换走路、跑步和站立。背包图标可取下或背上书包。拖动模型查看侧面，点头像回到近景。选择地图上的锚点，再点出发按钮。

如果出现 WebGL 启动提示，请开启浏览器硬件加速并重启浏览器。仓库根目录的 `index.html` 是源码入口，需要用下文的开发服务器打开。

![选择角色和出生锚点](docs/character41-start.jpg)

## 皮划艇与冲刺

![启真湖追浪冲刺](docs/lake-sprint.jpg)

- 按 **C** 或 **M** 选「皮划艇码头」，走到橙、蓝、黄三艘艇中任意一艘的编号旁按 **E** 上艇。也可以打开[皮划艇直达链接](https://sadlywo.github.io/zju-zhoushan-walk/?start=kayak)，直接从橙色艇出发。
- 按 **W** 前划，**S** 倒划，**A / D** 转向。松开后随惯性滑行，按住空格停艇。按 **2** 体验第一人称划桨，按 **E** 回码头下艇。触屏设备用摇杆控制，点击「停艇」或「返岸下艇」。
- 上艇后选择「六门」经典路线、「追浪」五门冲刺或「环湖」十一门耐力赛。按 **Q** 或点「计时挑战」回起点，首次划桨或转向开始计时。依次穿过浮标，漏过可回头补过。再按 **Q** 恢复自由划行。
- 追浪和环湖中，穿过青色箭头可提速 1.8 秒，撞到橙圈漂木会减速。环湖另有横流，需要逆着水流修正航向。三条路线分别记录奖牌和最佳用时。接取六门委托期间固定为经典路线。
- 室外步行按住 **Shift** 跑步，速度为 8.2 米/秒。按 **X** 或点「加速包」可用 15.5 米/秒的速度冲刺 8 秒，停步时暂停消耗。初始 1 包，最多 3 包，靠近闪电标志即可拾取，每 20 秒也会自动补充 1 包。室内保留慢跑速度。

![湖畔上艇平台](docs/pier.jpg)

![第一人称划桨](docs/paddle.jpg)

## 新增探索路线

- **东海实验室**　从南门向南穿过人行横道，或按 **C** 直达。中央楼、感知楼、装备楼的六间展室可参观海洋观测浮标、光学传感器、深海潜航器等模型。
- **海工楼**　按 **B** 搜索「侧门」。东、西两侧都可穿过门廊进入庭院，通往正门与实验室。
- **教育超市**　从龙泉南楼东翼进入，穿过货架间的通道，可见零食、文具、冷柜和收银台。商品用于展示。
- **地下停车场**　从行政楼停车场旁的双向坡道下到 B1，或按 **C** 选「地下停车场」，按 **E** 上车，向前开即可驶出。车位与地面分层，地下车辆可在地图中定位。

![东海实验室入口](docs/donghai.jpg)

![教育超市内部](docs/market.jpg)

![地下停车场的出口坡道](docs/garage.jpg)

## 主车与校园车流

![郭少的蓝色宝马 M4](docs/m4.jpg)

- **郭少的 M4**　按 **C** 选「郭少的 M4」出发，按 **E** 上车。按 **2** 坐进驾驶舱，方向盘、车速和挡位会随操作变化。按 **1** 回到车外，按住鼠标拖动可看车头、轮毂和车牌。
- **接管车辆**　靠近路上的轿车、SUV 或接驳巴士，出现「接管」提示时按 **E**。也可以按 **M** 打开「找车」，点橙色标记或列表里的「可接管」车辆。它会临停 10 秒，人物会到车旁。接管后下车，车会留在停车处，地图会更新位置。
- **驾驶与骑行**　按 **W** 加速，**S** 减速并倒车，**A / D** 转向，空格刹车，按 **E** 下车。想骑自行车可以选「单车旁」出发，普通车棚中还有装饰单车。
- **碰倒单车**　玩家开车达到 5.4 km/h，前进或倒车碰到单车时，单车会侧翻、滑行。地图上的可骑单车停稳且周围有空间后，靠近按 **E** 扶起骑行。车棚里的装饰单车可碰倒，仅作场景展示。
- **碰撞行人**　玩家驾驶或骑行达到约 12 km/h 后，汽车能撞飞行人，自行车会让行人向侧面摔倒。车速影响飞行距离、高度与翻滚动作。行人会落地、起身并走回原路线，遇墙或水面时会调整落点。低速接近会停车，自动车流会避让行人。

![M4 车内驾驶视角](docs/cockpit.jpg)

![南门广场的汽车碰撞反应](docs/impact.jpg)

## 运动场与北门

- **篮球练习**　按 **C** 或 **M** 选「篮球场」，按 **E** 捡球，移动时自动运球。朝向想投的篮筐，轻按空格可在近处辅助投篮。远投时按住空格，等指针进入绿区再松开。篮筐上方会显示距离和分值，球落地后自动回到手中。按 **E** 放球，离开场地后篮球归位。舟山室外三个篮球场和体育馆二楼共八个篮筐均可练习。
- **体育场**　从「体育场」锚点向前走下台阶，沿跑道绕场。八位跑者各自沿一条分道逆时针跑圈。场边有五组楼梯和一条长坡道。
- **一起散步**　青鸟穿青色针织开衫，黄猫穿黄色外套、背双肩包，白兔穿白色卫衣、戴圆框眼镜。三位女生会挽着手沿第八道外的步道绕场。按 **M → 找人** 点三人的名字，或[直接去步道](https://sadlywo.github.io/zju-zhoushan-walk/?start=stroll)。站在正前方时她们会停下，走到旁边就能陪她们散步。
- **北门**　选「北门」会到门外的人行横道，向前穿过门楼即可入校。两侧的人行通道和车道均可通行。

![三分线外蓄力投篮](docs/basketball.jpg)

![下沉式体育场入口](docs/stadium.jpg)

![青鸟、黄猫和白兔在操场挽手散步](docs/activities/stroll.jpg)

![北门广场和门楼](docs/north-gate.jpg)

## 体型、换脸与人像

- 匀称、运动、纤细三种体型共用动作骨架。肩线、腰胯、袖口、裤腿和鞋型已调整，背包带随体型贴合肩部。
- 按 **C** 打开预览。选择脸型后点「仅应用外观」可以留在原地。更换造型时，服装、发型和配饰一起改变，保留所选脸型和体型。四校区共用外观，锚点分校区保存。上次的选择和出生锚点会一起保存在当前浏览器中。
- 步行时按 **6** 或点「人像」看正脸，拖动环视、滚轮或双指缩放。按 **G** 挥手微笑，**P** 保存不带界面的照片。再按 **6** 或开始行走即可退出人像。相机前方需留出空间。
- 五套虚构面孔各有独立的三维头部、眼球、眉睫和皮肤贴图。预览、玩家和附近行人都会眨眼、短暂移开视线。打招呼时会抬眉微笑。

![在南门广场使用人像模式查看清月和落樱造型](docs/character41-portrait.jpg)

## 推荐先试

- **南门广场**　面向左前方的同学按 **G** 打招呼，走近到约 1 米按 **J** 挥拳，或稍微退后按 **L** 飞踢。命中的同学会倒地，躺下约 2.4 秒后起身并走回原路线。倒地时无法重复击中，落点有障碍时会缩短位移。可以对空练习，墙壁和楼层会阻挡命中。
- **圆池馆**　从起点列表或楼宇入口直达大厅，按 **4 / 5** 在两个观测点之间切换。按 **2** 切到第一人称，再沿池边走一圈。
- **自己的锚点**　在步行状态下按 **K** 保存脚下的位置与朝向，包括室内和启真塔观景台。按 **R** 回到锚点。按 **C** 可以换装、重选起点或使用自定锚点。选择「仅应用外观」会保留当前位置。偏好保存在当前浏览器，禁用本地存储或更改离线文件路径可能导致无法恢复。
- **找楼**　按 **B** 搜索楼名或房间名。选择「门口」后向前走，玻璃门会自动打开。点楼名或编号可直接到室内。启真塔门厅按 **E** 登塔或下塔。

![南门挥手互动](docs/wave.jpg)

![骑行中的落樱造型](docs/cycling.jpg)

![接管南门接驳巴士](docs/driving.jpg)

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
| 步行跳跃 | 空格，触屏点「跳」 |
| 舟山委托 | N，触屏点「舟山委托」 |
| 向迎新志愿者询问路线与任务 | 南门广场靠近小潮按 E 或点她的名字 |
| 使用加速包 | 室外步行时按 X |
| 上艇 / 返岸 | 码头按 E 上艇，水上按 E 返岸下艇 |
| 划桨 / 转向 / 停艇 | W 前划，S 倒划，A / D 转向，空格停艇 |
| 皮划艇计时挑战 | Q 开始、退出或重试 |
| 垂钓 | E 开始或离开，空格蓄力、提竿和收线，拖动查看鱼获，回车放流，I 打开图鉴 |
| 校园人物 | M → 找人，E 对话 |
| 环视 / 缩放 | 按住鼠标拖动，滚轮调整跟随距离或航拍高度 |
| 跟随 / 第一人称 / 航拍 | 1 / 2 / 3，或按 V 循环切换 |
| 移动航拍镜头 | WASD，按住 Shift 加速，切回步行时保留人物位置 |
| 脸型、体型、造型、出生点 | C 或右上角人物图标 |
| 人像近景 | 6 或「人像」，再次按 6 退出 |
| 保存当前位置 / 返回出生点 | K / R |
| 打招呼 / 挥拳 / 飞踢 | G / J / L |
| 捡篮球 / 放球 | E |
| 投篮 | 近投轻按空格，远投长按并在绿区松开 |
| 地图传送与找车 | M 或「校园导览」 |
| 上车 / 接管车辆 / 下车 | 靠近可用汽车或单车按 E |
| 驾驶 / 骑行 | W 前进、S 后退、A / D 转向、空格刹车 |
| 查找入口 | B 或「楼宇入口」，支持按楼名和房间名搜索 |
| 进出建筑 / 登塔 | 从门口步行进出，或按 E 执行界面提示的动作 |
| 直达室内房间 | 在双侧门厅及室内按 4 / 5，或点击屏幕下方的房间名 |
| 晴昼 / 黄昏 / 夜间 | T |
| 保存不带界面的照片 | P |
| 全屏 / 显隐界面 | F / H |
| 显示帮助 | ? |

触屏设备用左下摇杆移动，点「跑」切换速度，在画面空白处滑动环视，双指缩放。驾驶或骑行时左摇杆控制方向和速度，按住「刹车」可停车。步行时可点「飞踢」，持球后可点按或长按「投篮」，松手出球。手机横屏可获得更宽的视野。部分手机系统会用文件预览器打开 HTML，可通过局域网访问下方开发服务器。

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
| `npm test` | 检查建筑通行、地表、跑道、篮球、骨骼动作、行人互动和车辆碰撞 |
| `npm run build` | 输出适合静态服务器的 `dist/` 目录 |
| `npm run preview` | 本地预览生产构建 |
| `npm run offline` | 重新构建，并生成可直接双击的 `dist/ZJU-Zhoushan.html` |
| `npm run zhijiang` | 生成常规离线版和根目录的 `浙江大学四校区漫游.html` 之江直达版 |

在线版由 GitHub Pages 发布，使用 `gh-pages` 分支根目录。v6.0 源码在 [codex/zhoushan-60](https://github.com/sadlywo/zju-zhoushan-walk/tree/codex/zhoushan-60)。更新在线版时运行 `npm run build`，用 `dist` 中的静态文件更新发布分支，保留 `.nojekyll` 和 Three.js 许可。离线单文件 `ZJU-Zhoushan.html` 无需复制到发布分支。

## 还原范围

这是非官方的实时三维漫游模型。校区边界、23 处建筑轮廓、路网、湖岸和运动场位置取自 [OpenStreetMap 校区数据](https://www.openstreetmap.org/way/482783619)。坐标以图书馆为原点，单位为米，旋转后校区主轴沿屏幕纵向。南门、红砖立面、灰瓦屋顶、院落和塔楼造型参考了[浙大建筑设计研究院的项目实景](https://www.uad.com.cn/case_detail/19.html)及[校园手绘地图](https://yun.chinasinew.com/mob/html/schoolmap.html)。参考照片和手绘地图没有打包分发。

北门位置依据[校区手绘图](https://images.chinasinew.com/mob/map/map-zs-1.jpg)及两侧的 [OSM 道路一](https://www.openstreetmap.org/way/543898185)、[道路二](https://www.openstreetmap.org/way/543898186)估算。门楼、外街立面和体育场约 3.24 米的下沉深度均为模拟值。北门外建筑仅展示外观。篮球是单人投篮练习。蓝色 M4 参考 [BMW M4 Competition 的公开资料](https://www.press.bmwgroup.com/ireland/article/detail/T0327432EN/the-new-bmw-m3-competition-saloon-and-bmw-m4-competition-coup%C3%A9?language=en)编程建模，车外看到的驾驶员是简化模型，不随所选脸型改变。

舟山场景共有 36 处室内入口，包含宿舍、教学楼、实验室、三座通高实验大厅、食堂、教超、菜鸟驿站和洗衣房，也可从海工楼侧门进入庭院。

东海实验室的相对位置与造型参考[舟山日报的园区报道](https://epaper.wifizs.cn/zsrb/2022-05/18/content_9970926.html)，展室主题参考[海洋研究方向介绍](https://www.thepaper.cn/newsDetail_forward_25852292)。园区距离和建筑群规模按漫游需要压缩。教育超市具体铺位、地下车库、侧门通道、皮划艇设施及水上活动均为场景模拟，未做现场测绘。

部分设备按校方公开平面尺寸建模。建筑高度、楼层布置、室内分区、设备位置、运动效果和观景台均按漫游需要模拟，未经现场测绘。普通建筑主要开放首层，实验设备用于展示，未模拟真实实验过程。车辆采用简化平面运动，限制驶入陡坡和湖面。行人、车流和班次属于虚构场景，实际通行与开放情况请以校方信息为准。

![校园航拍总览](docs/aerial.jpg)

## 项目结构与素材

- `src/exotics.js`、`exoticBody.js`、`exoticCockpit.js` 构建五款超跑及座舱，`drivetrain.js` 控制各车型的加速、制动、转向与挡位。`missions.js` 和 `missionJournal.js` 负责迎新对话、委托和成绩记录。
- `src/roadside.js` 计算撞击、倾倒、落地和车辆颠簸，`landscape.js` 更新模型姿态与阴影，`impactFX.js` 管理落叶、碎片、扬尘和火花。

- `src/osm.json` 为适配场景的地理数据，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。用 `python tools/export_osm.py` 可从最新 OSM 数据重建，也可传入本地 XML 文件。更新后需核对手工建模用到的建筑编号和坐标。
- `src/architecture.js`、`grounds.js`、`landscape.js`、`forest.js`、`sports.js` 生成建筑、地形、道路、水体、绿化和运动场。树冠、部分立面及远景使用实例化渲染。
- `src/kayak.js`、`kayakModel.js`、`kayakPier.js`、`paddling.js` 和 `kayakHud.js` 负责艇体、码头、划桨动作、水上运动与计时。`boost.js` 管理冲刺补给。`garage.js`、`market.js`、`donghai.js` 分别构建地下停车场、教育超市和东海实验室。
- `src/northGate.js` 和 `stadium.js` 负责北门、下沉地形、台阶及分道路径。`basketball.js`、`court.js` 和 `shooting.js` 处理篮球交互、投篮物理和持球动作。
- `src/rooms.js`、`interiors.js` 和 `furniture.js` 负责门厅、房间布局、家具、灯光、推拉门和室内碰撞。`src/campusDetails.js` 负责自行车棚、导览牌、花池及湖岸细节。
- `src/halls.js` 负责实验大厅、水面反射和回转桥。`src/labRooms.js` 负责各楼的实验装置。
- `src/appearance.js`、`faces.js`、`spawn.js`、`encounters.js`、`gestures.js` 和 `cycling.js` 负责换装、锚点、互动及骑行姿态。`src/ride.js`、`traffic.js` 和 `bikes.js` 管理可驾驶车辆及校园车流。`src/m4.js` 构建车身和驾驶舱，`knockback.js` 处理击飞、翻滚和起身。
- `src/walker.js`、`pedestrians.js` 负责可控角色、碰撞与行人。头部、手部和体型截面使用 [MakeHuman 的 CC0 数据](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data)，服装与基础骨架改编自 tevy 的 [Casual Walker](https://tevy.dev/models/casual-walker)，采用 CC0，详见[改动说明](public/character/CREDITS.md)。
- `tools/character/bake-gaits.mjs` 生成骨骼动画并校准鞋底高度。运行时按位移匹配步频，起步、刹车和转弯时混合姿态。
- `src/main.js`、`ui.js`、`locations.js` 负责镜头、输入、导览和拍照。地图标记和人物都使用同一坐标系。
- 天空及地表贴图来自 [Poly Haven，CC0](https://polyhaven.com/license)。使用了 [Kloofendal](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)、[Qwantani Sunset](https://polyhaven.com/a/qwantani_sunset_puresky)、[Red Brick](https://polyhaven.com/a/red_brick)、[Concrete Wall 007](https://polyhaven.com/a/concrete_wall_007)、[Leafy Grass](https://polyhaven.com/a/leafy_grass)、[Pavement 01](https://polyhaven.com/a/pavement_01) 和 [Asphalt 04](https://polyhaven.com/a/asphalt_04)。
- 使用 [Three.js](https://github.com/mrdoob/three.js) 与 [Vite](https://github.com/vitejs/vite)。离线文件包含 Three.js 的 MIT 许可文本。

![黄昏下的湖畔](docs/dusk.jpg)
