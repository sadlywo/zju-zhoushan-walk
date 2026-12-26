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
