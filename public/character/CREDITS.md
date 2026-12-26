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

## v3.1 脸型与表情

另行制作了四套虚构人物的头部。没有使用真实师生的肖像。

- 头部拓扑、脸型和表情的基础数据来自 [MakeHuman hm08](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data)，由 MakeHuman 团队以 [CC0 1.0](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md) 发布。
- 皮肤、眼球、眉毛和睫毛来自 [MakeHuman system assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) 中的 CC0 素材。使用 young_asian_male、young_asian_female、young_caucasian_male、young_caucasian_female 的头部贴图区域，high-poly 眼球与 brown_eye 贴图，eyebrow001、002、004、008 和 eyelashes01。
- 在脚本中混合脸型与五官参数，细分曲面，重映射头部 UV，调整头颈连接，并生成眨眼与微笑的形态键。眉睫、眼睛和皮肤单独着色。发型与首饰由项目绘制，portrait 系列缩略图为角色预览实机渲染。
- 仓库已附带构建好的模型和贴图。若要重建网格，在项目根目录执行 `node tools/character/bake-faces.mjs <MakeHuman源代码中的makehuman/data目录> <解压的系统素材目录>`。第二个参数下应有 eyes、eyebrows 和 eyelashes 三个子目录。
