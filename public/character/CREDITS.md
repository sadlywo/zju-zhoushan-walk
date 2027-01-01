# 漫游角色

`student.glb` 的人物、骨骼、基础贴图、参考姿势和挥手动画来自 tevy.dev 的
[Casual Walker v1](https://tevy.dev/models/casual-walker)，
按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 发布。

[原始 GLB 文件](https://tevy.dev/models/casual-walker/v1/lod0.glb)

本项目将网格解压并将 KTX2 贴图转为内嵌 JPEG，调整了服装配色和蒙皮权重，
为角色制作了棒球帽和带有 ZJU 字样的双肩包。
待机、环顾、步行和跑步动作均在这个骨架上重新制作。脚部采用双骨骼逆向运动学，
根据鞋底蒙皮顶点的位置校准落地，并同步肩膀、手臂、髋部及背包的运动。
服装与配件为漫游场景设计，不代表校方指定服饰。

在项目根目录运行 `node tools/character/bake-gaits.mjs` 可以重新生成这些动作。
脚本读取现有模型中的参考姿势，保留几何体和贴图，直接更新本地模型文件。

## 脸型与表情

项目使用五套虚构人物的头部。没有使用真实师生的肖像。

- 头部拓扑、脸型和表情的基础数据来自 [MakeHuman hm08](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data)，由 MakeHuman 团队以 [CC0 1.0](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md) 发布。
- 皮肤、眼球、眉毛和睫毛来自 [MakeHuman system assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) 中的 CC0 素材。使用 young_asian_male、young_asian_female、young_caucasian_male、young_caucasian_female 的头部贴图区域，high-poly 眼球与 brown_eye 贴图，eyebrow001、002、004、008 和 eyelashes01。
- 在脚本中混合脸型与五官参数，细分曲面，重映射头部 UV，调整头颈连接，并生成眨眼与微笑的形态键。眉睫、眼睛和皮肤单独着色。首饰、额前碎发和帽下发束由项目制作，portrait 系列缩略图为角色预览实机渲染。

## v4.1 校园人物

- 来自 [MakeHuman extra-targets 的 Faceunits 01](https://github.com/makehumancommunity/extra-targets/tree/7eaba3453134385bb5ea9811ef0b33b85b4b556d/assets/faceunits01) 的嘴角上提、酒窝、面颊抬起和眉尾抬起共八个左右独立形变，采用 [CC0 1.0](https://github.com/makehumancommunity/extra-targets/blob/7eaba3453134385bb5ea9811ef0b33b85b4b556d/LICENSE)。与原有表情一起烘焙到五套头部，每套皮肤网格 17,074 个顶点。眼球保留原有虹膜纹理和注视形变，角膜高光随观察方向变化。
- 五件发型网格与纹理取自 [MakeHuman System Assets 的 CC0 包](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html)，原始文件署名 Data Collection AB、Joel Palmius、Jonas Hauquier。按各自的 mhclo 权重贴合头部，细分表面，再调整侧分、马尾高度和长发长度。发梢摆动由游戏在运行时计算。戴帽造型和部分刘海继续使用原有程序生成的发束。
- 清月的皮肤来自 [Skins 01](https://static.makehumancommunity.org/assets/assetpacks/skins01.html) 中 OnlyTheGhosts 的 young_eurasian_female，采用 CC0。取头部 UV 区域重新编码为 skin-yue.jpg。
- 针织开衫、棒球外套、绿边卫衣由项目在原有 CC0 服装基础上制作。重塑肩腰、领口、衣摆和裤腿，调整下摆蒙皮。布纹、纽扣、口袋和刺绣由游戏绘制。

仓库已包含游戏所需的模型和材质。可选的重建步骤需要 Node.js 和 FFmpeg。将 MH_DATA 替换为下面提到的 hm08 数据根目录，SYSTEM 替换为解压后的系统资产目录，需包含 hair、eyes、eyebrows 和 eyelashes。EXTRA 指向 extra-targets 仓库，SKINS 指向 Skins 01 中的 skins 目录。

```sh
node tools/character/bake-faces.mjs MH_DATA SYSTEM EXTRA/assets/faceunits01
for h in short02 short01 ponytail01 bob02 long01; do
  ffmpeg -i "SYSTEM/hair/$h/${h}_diffuse.png" -vf 'scale=1024:1024:flags=lanczos' -c:v libwebp -quality 91 -compression_level 5 -frames:v 1 "public/character/$h.webp"
done
ffmpeg -i SKINS/onlytheghosts_young_eurasian_female/young_eurasian_female_diffuse.png -vf "crop=iw*3/8:ih*3/4:iw*5/8:ih/8:exact=1,scale=768:1536:flags=lanczos" -pix_fmt yuvj420p -q:v 2 -frames:v 1 public/character/skin-yue.jpg
```


## v4.0 人物重塑

使用 [MakeHuman 官方仓库的 hm08 数据](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data)。这些模型、骨骼、权重与形变属于[许可文件 C 节的 CC0 数据](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.md)。本项目使用数据和自行编写的转换程序，未集成 MakeHuman 应用程序。

- 四张脸分别调整眼睑、眉弓、颧骨、鼻翼、口唇和下颌。烘焙脚本共使用 71 个不同的形变文件。眼球拥有独立的水平和垂直视线控制，表情切换时同步更新光照法线。
- 三种体型取自 hm08 基础网格和体型形变的 11 项截面测量。运行 `node tools/character/measure-physique.mjs <makehuman/data>` 可检查截面数据。src/physique.js 按服装松量、肩斜及活动范围修整这些比例，重新计算接缝法线。三种体型保留同样的身高、挂点及动作骨架。
- 双手使用 hm08 的手部曲面、rigs/default.mhskel 关节定义与 rigs/default_weights.mhw 权重。将指节和腕部对齐后，以薄板样条插值拟合原始握姿，把每侧 15 节指骨绑定到原有角色骨架。单手 1,686 顶点、3,349 个三角形。
- 三款发型和发丝纹理由本项目生成，按头围和是否戴帽调整。预览头像由游戏角色实机渲染。

若需重建双手，使用 Python 3、NumPy、SciPy，从 [v3.9.0](https://github.com/sadlywo/zju-zhoushan-walk/blob/v3.9.0/public/character/student.glb) 另存原始角色文件为 student-v39.glb，再执行以下命令，将 MH_DATA 替换为数据目录。运行游戏无需安装这些工具。

```sh
python tools/character/retarget-hands.py student-v39.glb MH_DATA public/character/student.glb
```
