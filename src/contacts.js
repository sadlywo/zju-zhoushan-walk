import { worldPoint } from './harbor.js'

const [x,z]=worldPoint(-6.5,0)
export const nearInstructor=p=>Math.hypot(p.x-x,p.z-z)<2.6
export const instructor={ x,z,aboard:true,
  place:'惠民桥码头',role:'海洋实习指导',name:'林老师',look:1,face:1,mission:'ocean',
  greeting:'今天我们一起出海。先在港外区分雷达和声呐，再测水温、盐度和流速，最后取一管沉积物。我会在甲板上逐步讲解。',
  question:'如何到站？组队时怎么分工？',
  reply:'到船边按 E 登船。按海图上的青色标记掌舵，或选择辅助航行。进圈后按住空格停稳。组队时一人掌舵，其他人可布放仪器、推进步骤和判读数据。所有人都能看见同一次实验。',
}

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
  {
    name: '林跃', role: '健身社教练', place: '体育馆东侧门廊',
    x: 204.2, z: -20.7, yaw: -.96, look: 1, face: 0, gear: 'cap', shirt: 0x146579,
    greeting: '一楼右边是健身房，最里面那排有四个训练位。左边的球台也空着，练完想来一局吗？',
    question: '怎样完成一组？',
    reply: '卧推、硬拉、深蹲各做三次。按住空格，进绿区就松开。深蹲等起杠站稳再开始。划船交替按住 A、D，左右各做两次。回到起点才计数。',
    mission: 'fitness',
  },
  {
    name: '小榆', role: '校园猫志愿者', place: '教育超市东侧',
    x: 117.47, z: -303.27, yaw: -.79, look: 2, face: 4, gear: 'bag', shirt: 0xf1a683,
    greeting: '门口那只橘白猫叫金桔，刚才一直跟着我。你蹲下来打个招呼吧，它熟了会用脑袋蹭你。',
    question: '金桔不在这里怎么办？',
    reply: '隔壁还有拿铁和墨点，宿舍楼下也有猫。你可以按 I 翻开生活手账去找它们。哪只愿意让你摸都算。',
    mission: 'pet',
  },
  instructor,
]
