import { directory, trio, classmates } from './socialCampusBook.js'
import { findRoom, roommate } from './dormPlan.js'
import { calendarEvents } from './degree.js'

export const journalKey = 'zhoushan.circle.1'
export const labels = { meal: '约饭', tennis: '打网球', study: '自习', drive: '兜风' }
export const stories = {
  bluebird: {
    title: '领跑的人',
    intro: '我总是喊着再来一圈，可我也会累。今天能不能由你来带路？',
    paths: [
      ['drive', '陪我吹吹风', '车窗外的树退得很快。下次跑累了，我会记得和你们说一声。'],
      ['tennis', '换我来接球', '接住的那一拍，你听到我笑了吗？谢谢你让我试着跟别人的节奏走。'],
    ],
  },
  yellowcat: {
    title: '橘子失踪的一天',
    intro: '金桔不在教超。宿管说它往食堂去了，图书馆的同学也说听见了叫声。',
    paths: [
      ['meal', '问问窗口阿姨', '阿姨给我看了照片，金桔窝在餐车底下睡着了。我在手账上补了一颗小橘子。'],
      ['study', '一起整理目击记录', '照片上的耳尖有一道白，是银杏。刚刚宿管报了平安，金桔回家了。'],
    ],
  },
  bunny: {
    title: '清单之外',
    intro: '这学期把每一格都填满了。留白那半页，你觉得画什么好？',
    paths: [
      ['study', '画我们读书的背影', '你的椅背和我的书叠在了一起。以后我想把星期三下午空出来。'],
      ['drive', '画沿路的风景', '我给那一页取名叫风。清单写不下来的东西，我想用画记住。'],
    ],
  },
  room: {
    title: '寝室的第一盏灯',
    intro: '我最近在赶报告，昨晚灯开得有点晚。咱们商量下寝室作息吧。',
    paths: [
      ['study', '晚自习搬去四楼', '以后十点半就关大灯。今晚那页图表是你帮我补上的，谢谢啦。'],
      ['meal', '一起吃饭聊聊', '说定啦，熄灯前互相提醒，赶报告就用遮光台灯。下次早饭我叫你。'],
    ],
  },
  roomSound: {
    title: '雨声里的小提琴',
    intro: '我剪的宿舍声音日记总觉得少了一段。帮我挑一下放在哪儿录吧。',
    paths: [
      ['drive', '录下北门外的车声', '车灯亮起来时，路边有人在练琴。听最后一小节，正好和船笛合上了。'],
      ['meal', '去食堂听听', '我把叫号和隔壁桌的笑声接在一起了。片尾那个筷子落地的声音是我！'],
    ],
  },
  roomTeam: {
    title: '一张练习赛报名表',
    intro: '报名表上还差一个名字，我其实挺怕发球失误的。你陪我准备一下？',
    paths: [
      ['tennis', '陪你练一分', '球落下来的时候我差点闭眼。没想到你站在对面，我就敢挥拍了。'],
      ['study', '一起画战术图', '我照着你的图把站位记下来了，报名表也交了。下周四来给我加油吧！'],
    ],
  },
}
export const news = calendarEvents
const homes = [
  '遵义北 103',
  '遵义北 101',
  '遵义北 102',
  '海洋宿舍 101',
  '海洋宿舍 102',
  '海洋宿舍 101',
  '海洋宿舍 103',
  '海洋宿舍 102',
]
const classes = ['海洋环流', '动物生态', '工程制图', '海洋观测', '船体结构', '海洋生物', '海岸地貌', '信号处理']
export function profile(c, event = 'calm', hour = 10) {
  if (c.room)
    return { home: c.home, links: [], course: c.major, plan: '08:15 早课　13:45 实验　17:00 运动　19:30 寝室阅读' }
  const i = directory.indexOf(c),
    staff = !!c.place
  const links = staff
    ? [directory[i === 8 ? 9 : i - 1], directory[i === directory.length - 1 ? 8 : i + 1]]
    : c.job
      ? trio.filter((p) => p !== c)
      : [classmates[(i - 2) % 5], trio[i % 3]]
  const course = event === 'storm' ? '停课 · 寝室自习' : classes[i]
  const plan = staff
    ? '08:00 值班　14:00 答疑　18:30 整理记录'
    : '08:30 ' + course + '　12:00 午饭　16:00 社团　19:00 操场'
  const current = staff
    ? hour < 8 || hour >= 19
      ? '留言接待'
      : hour < 14
        ? '值班'
        : '答疑'
    : hour < 7.5 || hour >= 22
      ? '回寝计划'
      : hour < 11.5
        ? course
        : hour < 13
          ? '午餐'
          : hour < 18
            ? '自由训练'
            : '操场散步'
  return { links, plan, home: staff ? '校内值班室' : homes[i], course: staff ? c.role || '迎新值班' : course, current }
}

export function dormContacts(home, hour) {
  const site = findRoom(home)
  if (!site) return []
  return site.room.beds
    .filter((b) => b.number !== home.bed)
    .map((b) => {
      const { name, label, i } = roommate(site, b, hour)
      return {
        id: 'room' + i,
        room: true,
        script: ['room', 'roomSound', 'roomTeam'][i % 3],
        name,
        major: ['海洋科学', '水声工程', '海洋工程'][i % 3],
        trait: ['格外自律', '善于观察', '随和健谈'][i % 3],
        home: site.room.number + ' 室 · ' + b.number + ' 号床',
        place: label,
        face: i % 5,
        look: i % 3,
        color: [0x467c7f, 0xbb7959, 0xd79e78][i % 3],
        prompt: [
          '刚拍了寝室楼下的小猫，明天带你去看看吧。',
          '我在录一段宿舍的声音。下次回寝室提醒我把麦克风放门口。',
          '练球时看到金桔在操场边打滚，明天可能还在。',
        ][i % 3],
        choices: [
          ['一起去吧', '好啊，我带上相机。'],
          ['等我自习完', '好，回来我给你留盏灯。'],
        ],
      }
    })
}

export const cleanText = (s, max = 140) =>
  typeof s === 'string'
    ? Array.from(s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim())
        .slice(0, max)
        .join('')
    : ''
export const escapeHtml = (s) =>
  cleanText(s).replace(/[<>&"']/g, (t) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[t])
const known = (id) => directory.some((c) => c.id === id) || /^room[0-5]$/.test(id)
const validTag = (s) => typeof s === 'string' && /^[a-z0-9_-]{1,56}$/i.test(s)
function sanitize(list) {
  if (!Array.isArray(list)) return []
  return list
    .filter(
      (e) =>
        e &&
        validTag(e.tag) &&
        ['dm', 'post', 'reply', 'date', 'like', 'branch', 'end'].includes(e.type) &&
        (!e.actor || known(e.actor)),
    )
    .map((e) => ({
      actor: e.actor || '',
      tag: e.tag,
      type: e.type,
      text: cleanText(e.text),
      day: cleanText(e.day, 20),
    }))
}
export function journal(student, book, today, storage) {
  let events = [],
    canSave = false
  try {
    storage ??= globalThis.localStorage
    events = sanitize(JSON.parse(storage.getItem(journalKey)))
    canSave = true
  } catch {}
  const calendar = () => today?.() || {}
  const day = () => [calendar().current ?? 0, student.s.day].join('-')
  function add(type, tag, text, actor = '') {
    if (!validTag(tag) || (actor && !known(actor))) return
    const e = { type, tag, text: cleanText(text), actor, day: day() }
    const limit = ['end', 'branch'].includes(type) ? 20 : type === 'date' ? 80 : type === 'post' ? 36 : 140
    const ofType = events.filter((r) => r.type === type)
    if (ofType.length >= limit) events.splice(events.indexOf(ofType[0]), 1)
    events.push(e)
    try {
      storage.setItem(journalKey, JSON.stringify(events))
      canSave = true
    } catch {
      canSave = false
    }
    return e
  }
  function send(c, raw, activity) {
    const s = cleanText(raw)
    if (!s) return
    const replies = [
      [/^(嗨|你好|早|哈[喽啰]|晚安)/, c.room ? '回寝室记得带钥匙！' : '嗨！' + c.prompt],
      [/课|专业|上学/, profile(c, calendar().kind).plan],
      [/在哪|位置|哪里|干嘛|在做/, activity + '，从通讯录就能找到我。'],
      [
        /食堂|吃|午饭/,
        '进食堂左转就是海鲜小炒。' + (c.place && !c.room ? '我等下班去吃。' : '一起去的话点上面的约饭就好。'),
      ],
      [/考试|复习|自习|读书/, '图书馆四楼更安静，我喜欢靠窗的位置。'],
      [/睡|累|烦|压力/, '先休息一下吧，明天再试试。我愿意听你说。'],
      [/网球|运动|打球/, '网球从入门难度开始比较轻松，等球到身前再挥拍。'],
      [/雨|活动|天气/, (news[calendar().kind] || news.calm)[1]],
    ]
    const last = events.filter((e) => e.type === 'dm' && e.actor === c.id).length
    const answer = replies.find(([r]) => r.test(s))?.[1] ?? [c.prompt, c.choices[0][1], c.choices[1][1]][last % 3]
    add('dm', c.id, s)
    add('dm', c.id, answer, c.id)
    if (!c.room) book.reply(c, 0, false)
  }
  function story(c) {
    const story = stories[c.room ? c.script : c.id]
    if (!story || (!c.room && book.state[c.id]?.stage !== 2)) return
    const path = events.findLast((e) => e.tag === c.id && e.type === 'branch')?.text
    const end = events.findLast((e) => e.tag === c.id && e.type === 'end')?.text
    return { ...story, path: story.paths.find(([, label]) => label === path), end }
  }
  function choose(c, i) {
    const st = story(c),
      path = st?.paths[i]
    if (!path || st.end || st.path) return
    add('branch', c.id, path[1])
    add('dm', c.id, path[1])
    return path[0]
  }
  function complete(c, key) {
    if (!Object.hasOwn(labels, key)) return
    const st = story(c)
    let end = st?.path?.[0] === key && !st.end ? st.path[2] : ''
    const first = !events.some((e) => e.type === 'date' && e.actor === c.id && e.day === day() && e.tag === key)
    const bond = book.state[c.id]
    const gain = bond ? Math.min(100 - bond.bond, (first ? 8 : 0) + (end ? 12 : 0)) : 0
    if (first) add('date', key, '今天和' + c.name + '一起' + labels[key] + '了。', c.id)
    if (end) add('end', c.id, end, c.id)
    if (first || end) add('dm', c.id, end || '今天的' + labels[key] + '真开心。下次再约！', c.id)
    if (gain) {
      bond.bond += gain
      bond.met = true
      book.save()
    }
    return { gain, end, first }
  }
  return {
    day,
    calendar,
    send,
    story,
    choose,
    complete,
    add,
    get events() {
      return events
    },
    get canSave() {
      return canSave
    },
  }
}
