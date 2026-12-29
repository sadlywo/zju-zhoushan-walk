// Fictional characters on the Zhoushan map. Positions are beside the
// approach to each activity, outside doors, marked lanes and the boat slips.
export const contacts = [
  {
    name: '渔舟', role: '湖畔钓手', place: '启真湖浅滩',
    x: 203.9, z: 262.1, yaw: -1.48, look: 1, face: 1, gear: 'cap', shirt: 0x308c7c,
    greeting: '看见水草边那圈小涟漪了吗？我早上在这儿用蚯蚓钓到一条白条。借你这支竿，先来试一手。',
    question: '浮漂动了就要提竿吗？',
    reply: '点两下是鱼在试饵。等整支漂沉下去，再按住提竿收线。鱼突然向外冲，先松手卸力，等张力回落再收。',
    activity: 'fishing', action: '在浅滩试钓',
  },
  {
    name: '凌波', role: '划艇教练', place: '启真湖码头',
    x: 241.5, z: 232, yaw: -1.84, look: 2, face: 3, gear: 'cap', shirt: 0x1377be,
    greeting: '今天想练转弯，还是跑一趟六门计时？我会在岸上替你记成绩。想熟悉水面，也可以先自由划一圈。',
    question: '错过浮标门怎么办？',
    reply: '别追着下一道门走。先停桨，转回亮着的那一对浮标，从中间穿过去。前后两个方向都算。',
    mission: 'regatta', activity: 'paddling', action: '先上艇练习',
  },
  {
    name: '砚秋', role: '图纸联络员', place: '图书馆前',
    x: -2.1, z: 71.55, yaw: 0.7, look: 2, face: 2, gear: 'bag', shirt: 0x8a5b9f,
    greeting: '我在等南门送来的船模图纸。能帮忙骑车取一趟吗？我把交接点画在了图书馆东侧，接单后就送你去单车旁。',
    question: '交接点在台阶上吗？',
    reply: '不用上台阶。沿东侧车道穿过前两个标记，到最后的圆圈里刹停，稍等片刻就能交件。',
    mission: 'courier',
  },
  {
    name: '怀川', role: '灯塔巡护员', place: '大学精神石',
    x: 27.7, z: 152.6, yaw: -2.2, look: 0, face: 1, gear: 'both', shirt: 0x436545,
    greeting: '从这块石头往东，有条小路通到启真塔。今晚轮到我巡山，想一起去塔顶点灯吗？带上这张路线图吧。',
    question: '天黑后怎么认路？',
    reply: '从山脚第一道黄圈出发，沿着石阶上山。经过山顶岔口再进塔，登上观景台就能点灯。',
    mission: 'beacon',
  },
  {
    name: '海桐', role: '观测员', place: '东海实验室',
    x: -5, z: 379.4, yaw: 2.45, look: 2, face: 3, gear: 'bag', shirt: 0xeb9b3c,
    greeting: '我刚校完观测仪，差三处读数才能收工。先去前面的广场，再到中央楼，最后一站是装备楼。',
    question: '怎样采到有效读数？',
    reply: '站在黄色圆圈里别动，等仪器读完 1.2 秒再走。带着仪器得步行，别骑车，也别用地图传送。',
    mission: 'survey',
  },
  {
    name: '逐风', role: '校队队长', place: '篮球场西侧',
    x: 252.2, z: -109, yaw: 1.45, look: 0, face: 0, gear: '', shirt: 0xd15c26,
    greeting: '我刚投完一组。给你留了个罚球位，想不想试着连进三球？先去球边，把球捡起来。',
    question: '三分球总是投短怎么办？',
    reply: '先面向篮筐。近投可以轻点投篮，拉远以后要按住蓄力，等指针进了目标区再松开。',
    activity: 'basketball', action: '去罚球位',
  },
]
