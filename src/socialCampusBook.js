import { contacts } from './contacts.js'

export const socialKey = 'zhoushan.friendships.1'
export const classmates = [
  {
    id: 'tide',
    name: '闻潮',
    major: '海洋科学',
    trait: '细心慢热',
    look: 2,
    face: 4,
    color: 0xc77140,
    prompt: '今天海湾的水有点浑。你说先去哪儿找原因？',
    choices: [
      ['对照潮汐记录', '我也想看潮差，换潮前后各拍一张，图书馆碰头！'],
      ['问问码头的老师', '老师说昨晚有场雨，岸边的泥沙可能被冲下来了。'],
    ],
  },
  {
    id: 'spar',
    name: '陈桅',
    major: '海洋工程与技术',
    trait: '行动派',
    look: 1,
    face: 1,
    color: 0x275483,
    prompt: '模型船一加速就跑偏，今天得重新调。',
    choices: [
      ['检查螺旋桨', '好，我查叶片，你看看左右转速有没有差异。'],
      ['先移一下电池', '对，重心偏了也会影响航向。下次带你去看试航。'],
    ],
  },
  {
    id: 'shell',
    name: '叶贝',
    major: '海洋生物学',
    trait: '有点好奇心',
    look: 0,
    face: 3,
    color: 0xd087a4,
    prompt: '我在做校园生物手账，还空着最后两页。',
    choices: [
      ['画上宿舍楼下的猫', '那我画金桔睡觉的样子，尾巴正好能绕成一圈。'],
      ['记录湖边的鸟', '试试在日落前找它们吧，北岸那段人少。'],
    ],
  },
  {
    id: 'lens',
    name: '唐屿',
    major: '港口航道与海岸工程',
    trait: '爱拍胶片',
    look: 0,
    face: 0,
    color: 0x56756b,
    prompt: '今天只剩最后一张胶片，你选哪里？',
    choices: [
      ['图书馆东台阶', '从东门沿路取景，正好把两侧的树框进来。'],
      ['启真湖边', '好，等水面静下来，我想把晚霞和倒影拍在一起。'],
    ],
  },
  {
    id: 'sonic',
    name: '许弦',
    major: '水声工程',
    trait: '随身带着耳机',
    look: 1,
    face: 2,
    color: 0x713d58,
    prompt: '要给校园做一份声音明信片，一开头放什么？',
    choices: [
      ['清晨的船笛', '低沉的长音，然后接远处的风，听起来像靠岸。'],
      ['翻书声', '再接食堂的叫号声，这就是我们的一个上午。'],
    ],
  },
]
export const trio = [
  {
    id: 'bluebird',
    name: '青鸟',
    major: '海洋科学',
    trait: '习惯带队',
    look: 2,
    face: 2,
    prompt: '我们三个人总是走得忽快忽慢，要不要试试跟上我们的节拍？',
    choices: [
      ['听你们的脚步声', '大弯道走外圈要快一点，你跟着我这边走。'],
      ['我喜欢慢慢走', '那就跟一段歇一段，我会记着一起走过的距离。'],
    ],
    job: {
      name: '同一节拍',
      goal: 20,
      unit: '米',
      reward: 12,
      hint: '跟在三人身旁 4 米内同行，共走 20 米。走在侧边，别挡住前路。',
      end: '最后一段我们四个人的脚步几乎重在一起了。下回还来！',
    },
  },
  {
    id: 'yellowcat',
    name: '黄猫',
    major: '海洋生物学',
    trait: '猫咪观察员',
    look: 0,
    face: 3,
    prompt: '我在给几只校园猫做回访。你最近见过它们吗？',
    choices: [
      ['教超门口见过', '金桔、拿铁、墨点都常去那儿。轻轻摸摸就好。'],
      ['我去宿舍楼下看看', '可以，它们有时候会在门口晒太阳，走近一点就能认出来。'],
    ],
    job: {
      name: '猫咪晚点名',
      goal: 2,
      unit: '只',
      reward: 15,
      hint: '接受委托后，分别和两只不同的猫完成撸猫互动，再回来告诉我。',
      end: '有你的回访记录，我就放心了。下次换我去值班。',
    },
  },
  {
    id: 'bunny',
    name: '白兔',
    major: '海洋工程与技术',
    trait: '爱列清单',
    look: 1,
    face: 4,
    prompt: '我的海洋观测笔记卡在温盐剖面那一页了，一起自习吧？',
    choices: [
      ['坐窗边整理', '四楼第五个座位旁就是窗，我很喜欢那里。'],
      ['先列个清单', '先读温度，再看盐度，最后把变化最明显的水层圈出来。'],
    ],
    job: {
      name: '四楼的留白',
      goal: 15,
      unit: '秒',
      reward: 18,
      hint: '在图书馆四楼选座自习，累计专注 15 秒。完成后回操场交流。',
      end: '这下我知道该怎么标混合层了，谢谢你来陪我复习。',
    },
  },
]
const mentors = [
  ['渔业资源', '耐心的观察者'],
  ['运动训练', '节奏感很好'],
  ['船舶设计', '喜欢画速写'],
  ['海事管理', '喜欢夜间巡护'],
  ['海洋观测', '做事有条理'],
  ['体育教育', '爱打团队赛'],
  ['运动训练', '善于鼓励'],
  ['动物保护', '记得每只猫的名字'],
  ['海洋调查', '乐于带队'],
]
export const guides = [
  {
    id: 'guide',
    name: '小潮',
    major: '校园志愿者',
    trait: '热心向导',
    look: 2,
    face: 2,
    place: '南门广场',
    prompt: '第一天来？先从校园里最感兴趣的地方开始吧。',
    choices: [
      ['我想去图书馆', '从东门直走到大台阶，二楼有书亭，四楼能自习。'],
      ['有什么委托？', '到南门当面找我就能打开委托手册，也可以按 N。'],
    ],
  },
  ...contacts.map((c, i) => ({
    id: 'staff' + i,
    name: c.name,
    major: mentors[i][0],
    trait: mentors[i][1],
    look: c.look,
    face: c.face,
    place: c.place,
    role: c.role,
    prompt: c.greeting,
    choices: [
      [c.question, c.reply],
      ['我想当面请教', '没问题，到' + c.place + '找我。靠近后按 E 就能开始。'],
    ],
  })),
]
export const directory = [...trio, ...classmates, ...guides]
const clamp = (v, max = 100) => Math.min(max, Math.max(0, Number.isFinite(v) ? v : 0))
export function socialBook(student, store) {
  let raw,
    canSave = false
  try {
    store ??= globalThis.localStorage
    raw = JSON.parse(store.getItem(socialKey))
    canSave = true
  } catch {}
  const state = {}
  for (const c of directory) {
    const old = raw?.[c.id]
    state[c.id] = {
      bond: clamp(old?.bond),
      day: clamp(old?.day, 1e7),
      met: !!old?.met,
      choice: old?.choice === 1 ? 1 : 0,
      stage: c.job ? ([0, 1, 2].includes(old?.stage) ? old.stage : 0) : 0,
      done: clamp(old?.done, c.job?.goal),
      cats: Array.isArray(old?.cats) ? [...new Set(old.cats.filter((id) => typeof id === 'string'))].slice(0, 2) : [],
    }
  }
  function save() {
    try {
      store.setItem(socialKey, JSON.stringify(state))
      canSave = true
    } catch {
      canSave = false
    }
  }
  function reply(c, index, near) {
    const person = state[c.id],
      day = student.s.day
    const points = Math.min(100 - person.bond, (day !== person.day ? 5 : 0) + (near && !person.met ? 6 : 0))
    person.met ||= near
    person.day = day
    person.choice = index
    person.bond = clamp(person.bond + points)
    save()
    return points
  }
  function accept(c) {
    const s = state[c.id]
    if (!c.job || s.stage !== 0) return false
    s.stage = 1
    save()
    return true
  }
  function progress(c, amount) {
    const s = state[c.id]
    if (!c.job || s.stage !== 1 || !Number.isFinite(amount) || !(amount > 0) || s.done >= c.job.goal) return false
    const before = Math.floor(s.done)
    s.done = clamp(s.done + amount, c.job.goal)
    if (Math.floor(s.done) !== before) save()
    return s.done === c.job.goal
  }
  function pet(id) {
    const s = state.yellowcat
    if (s.stage !== 1 || s.cats.includes(id) || typeof id !== 'string' || s.done >= 2) return false
    s.cats.push(id)
    return progress(trio[1], 1)
  }
  function claim(c) {
    const s = state[c.id]
    if (!c.job || s.stage !== 1 || s.done < c.job.goal) return false
    if (!student.reward(c.name + ' · ' + c.job.name, c.job.reward)) return false
    s.bond = clamp(s.bond + 24)
    s.stage = 2
    save()
    return true
  }
  return {
    state,
    reply,
    accept,
    claim,
    progress,
    save,
    pet,
    get canSave() {
      return canSave
    },
    get friendship() {
      const bonds = Object.values(state)
        .map((p) => p.bond)
        .sort((a, b) => b - a)
      // A close circle of five is enough; no need to grind every single contact.
      return Math.round(bonds.slice(0, 5).reduce((a, b) => a + b, 0) / 5)
    },
  }
}
