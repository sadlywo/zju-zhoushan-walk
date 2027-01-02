import { directory, trio, classmates } from './socialCampusBook.js'
import { journal, labels, profile, dormContacts, news, escapeHtml, cleanText } from './socialJournal.js'
import { socialDate } from './socialDate.js'
import './socialFeed.css'

const btn = (op, text, cls = '') =>
  '<button type="button" data-circle="' + op + '" class="' + cls + '">' + text + '</button>'
const compose = (op, label) =>
  '<form class="circleForm" data-compose="' +
  op +
  '"><input autocomplete="off" aria-label="' +
  label +
  '" maxlength="140" placeholder="' +
  label +
  '" required><button class="sfGo">发送</button></form>'
const forum = [
  ['图书馆哪里适合小组讨论？', '四楼保持安静，讨论的话可以去连廊里的海创空间。'],
  ['新生报到，有推荐的散步路线吗？', '傍晚去启真湖，晚一点可以到操场找青鸟她们。'],
  ['校内哪里可以买咖啡？', '图书馆侧面有麦斯威，教超里有库迪，记得带校园卡。'],
  ['网球约练，有新人一起打吗？', '从同窗的名片点「打网球」就好。新手从入门级开始。'],
]
const icons = ['朋友圈', '校园论坛', '消息', '寝室']

export function socialFeed(options, { dialog, book, activity, lookup, open, portrait, study }) {
  const { life, student, today, clock, travelTo } = options
  const log = journal(student, book, today)
  const dates = socialDate(options, { lookup, journal: log, study, close: () => dialog.close() })
  const room = () => dormContacts(life?.home, clock.s.hour)
  const find = (id) => directory.find((c) => c.id === id) || room().find((c) => c.id === id)
  const title = (c) => c?.name || '同学'
  const face = (c) => portrait(c)
  const avatar = (c) => btn('chat-' + c.id, face(c) + '<b>' + c.name + '</b>', 'circleAuthor')
  const day = () => student.s.day
  let tab, chat, reply
  function status(c) {
    if (!c) return ''
    return c.room ? c.home + '　·　' + c.place : activity(c)
  }
  function dateBar() {
    const d = dates.current
    if (!d) return ''
    return (
      '<div class="circleNow">' +
      btn('cancel', '取消邀约') +
      '<b>' +
      d.c.name +
      ' · ' +
      labels[d.key] +
      '</b><small>' +
      dates.tips[d.key] +
      '</small></div>'
    )
  }
  function invites(c) {
    if (c.place && !c.room) return ''
    return (
      '<div class="circleActions">' +
      Object.entries(labels)
        .map(([op, label]) => btn('invite-' + op + '-' + c.id, label))
        .join('') +
      '</div>'
    )
  }
  function detail(c) {
    const info = profile(c, log.calendar().kind, clock.s.hour)
    return (
      '<div class="circleMeta"><span>' +
      info.home +
      ' · ' +
      info.course +
      '</span>' +
      btn('chat-' + c.id, '私聊 ›', 'sfLight') +
      (info.links.length
        ? '<small>好友 ' + info.links.map((p) => btn('chat-' + p.id, p.name)).join('') + '</small>'
        : '') +
      (c.place || c.job ? '<small>' + info.plan + '</small>' : '') +
      '</div>' +
      invites(c) +
      dateBar() +
      story(c)
    )
  }
  function story(c) {
    const s = log.story(c)
    if (!s) return ''
    const actions = s.paths
      .map(([key, label], i) => btn('story-' + i + '-' + c.id, label + ' · ' + labels[key]))
      .join('')
    return (
      '<section class="circleStory"><small>' +
      (s.end ? '已完成' : s.path ? '进行中' : '新故事') +
      '</small><b>' +
      s.title +
      '</b><p>' +
      escapeHtml(s.end || s.intro) +
      '</p>' +
      (s.end ? '' : s.path ? btn('invite-' + s.path[0] + '-' + c.id, s.path[1] + ' · ' + labels[s.path[0]]) : actions) +
      '</section>'
    )
  }
  function thread(c) {
    const messages = log.events.filter((e) => e.type === 'dm' && e.tag === c.id).slice(-18)
    return (
      '<div class="circleProfile">' +
      face(c) +
      '<div><b>' +
      c.major +
      ' · ' +
      c.trait +
      '</b><small>' +
      status(c) +
      '</small></div>' +
      (!c.room ? btn('person-' + c.id, '名片', 'sfLight') : '') +
      '</div>' +
      invites(c) +
      story(c) +
      '<div class="circleMessages"><p>' +
      c.prompt +
      '</p>' +
      messages.map((e) => '<p' + (!e.actor ? ' class="mine"' : '') + '>' + escapeHtml(e.text) + '</p>').join('') +
      '</div>' +
      compose('dm', '给' + c.name + '发消息')
    )
  }
  function messages(list) {
    const ordered = list
      .map((c) => ({ c, i: log.events.findLastIndex((e) => e.type === 'dm' && e.actor === c.id) }))
      .sort((a, b) => b.i - a.i)
    return ordered
      .map(({ c, i }) =>
        btn(
          'chat-' + c.id,
          face(c) +
            '<div><b>' +
            c.name +
            '</b><small>' +
            escapeHtml(log.events[i]?.text || status(c)) +
            '</small></div><em>›</em>',
          'circlePerson',
        ),
      )
      .join('')
  }
  function dorm() {
    const mates = room()
    if (!mates.length)
      return (
        '<div class="circleCard"><h3>住进宿舍，认识新室友</h3><p>到寝室内选择一张床办理入住，就可以收到室友消息，解锁寝室故事。</p>' +
        btn('home', '去宿舍', 'sfGo') +
        '</div>'
      )
    return (
      '<div class="circleCard"><b>' +
      life.home.number +
      ' 室 · 我的 ' +
      life.home.bed +
      ' 号床</b><p>室友的作息会随校内时间变化。找他们聊聊，商量寝室的熄灯时间吧。</p>' +
      btn('home', '回宿舍', 'sfLight') +
      '</div>' +
      mates
        .map(
          (c) =>
            '<div class="circleCard">' +
            avatar(c) +
            '<p>' +
            c.home +
            ' · ' +
            c.major +
            ' · ' +
            c.place +
            '</p>' +
            story(c) +
            '</div>',
        )
        .join('')
    )
  }
  function post(tag, text, author, extra = '', caption = '') {
    const likes = log.events.filter((e) => e.type === 'like' && e.tag === tag)
    const liked = likes.at(-1)?.text === '1'
    const replies = log.events.filter((e) => e.type === 'reply' && e.tag === tag).slice(-6)
    return (
      '<article class="circleCard">' +
      (author ? avatar(author) : '<b>我</b>') +
      '<small>' +
      caption +
      '</small><p>' +
      escapeHtml(text) +
      '</p>' +
      '<div class="circleTools">' +
      btn('like-' + tag, liked ? '♥ 已赞' : '♡ 赞', liked ? 'active' : '') +
      btn('reply-' + tag, '评论' + (replies.length ? ' ' + replies.length : '')) +
      '</div>' +
      (extra ? '<div class="circleQuote">' + extra + '</div>' : '') +
      replies
        .map(
          (e) =>
            '<div class="circleQuote"><b>' +
            (e.actor ? title(find(e.actor)) : '我') +
            '　</b>' +
            escapeHtml(e.text) +
            '</div>',
        )
        .join('') +
      (reply === tag ? compose('reply', '说点什么…') : '') +
      '</article>'
    )
  }
  function timeline() {
    const n = day(),
      kind = log.calendar().kind,
      [name, tip] = news[kind] || news.calm
    const own = log.events
      .filter((e) => (e.type === 'post' && e.tag.startsWith(tab + 'p')) || (tab === 0 && e.type === 'date'))
      .slice(-8)
      .reverse()
    const picked = [...trio, ...classmates]
    return (
      '<div class="circleIntro"><b>' +
      name +
      '</b><p>' +
      tip +
      '</p></div>' +
      compose('post', tab ? '发起讨论' : '分享今天的事…') +
      own
        .map((e) =>
          post(
            e.type === 'date' ? 'd_' + e.day + '_' + e.tag + '_' + e.actor : e.tag,
            e.text,
            null,
            '',
            e.day === log.day() ? '今天' : '过往动态',
          ),
        )
        .join('') +
      (tab === 1
        ? forum
            .map(([question, answer], i) =>
              post('q' + i, question, picked[(i + 2) % 8], '<b>' + picked[i].name + '　</b>' + answer, '问答'),
            )
            .join('')
        : picked
            .map((_, i) => {
              const c = picked[(i + n) % picked.length],
                p = profile(c, kind, clock.s.hour)
              const msg = log.story(c)?.end || [c.prompt, c.choices[0][1], c.choices[1][1]][(n + i) % 3]
              return post('f' + log.day() + '_' + c.id, msg, c, '', c.job ? '体育场' : p.course)
            })
            .join(''))
    )
  }
  function render() {
    const title = chat ? chat.name : '海岛动态'
    const contents = chat
      ? thread(chat)
      : tab === 3
        ? dorm()
        : tab === 2
          ? messages([...room(), ...directory])
          : timeline()
    dialog.innerHTML =
      '<div class="sfHead">' +
      btn('back', chat ? '‹ 返回' : '‹ 通讯录') +
      '<h2>' +
      title +
      '</h2>' +
      btn('close', '关闭') +
      '</div>' +
      (chat
        ? ''
        : '<div class="circleNav">' +
          icons.map((v, i) => btn('tab-' + i, v, i === tab ? 'active' : '')).join('') +
          '</div>') +
      dateBar() +
      contents +
      (chat
        ? ''
        : '<footer>' +
          (log.canSave ? '本机校园模拟 · 消息与帖子仅自己可见' : '浏览器未允许保存，本次动态仅在此页有效。') +
          '</footer>')
    if (!dialog.open) dialog.showModal()
  }
  function feed(i = 0, c) {
    tab = i
    chat = c
    reply = null
    render()
    dialog.scrollTop = chat ? dialog.scrollHeight : 0
  }
  function act(op) {
    const [action, arg, id] = op.split('-')
    if (action === 'close') return dialog.close()
    if (action === 'back') return chat ? feed(tab) : open()
    if (action === 'tab') return feed(+arg)
    if (action === 'person') return open(arg)
    if (action === 'chat') return feed(tab === 3 ? 3 : 2, find(arg))
    if (action === 'invite' || action === 'story') {
      const c = find(id)
      if (c) dates.start(c, action === 'story' ? log.choose(c, +arg) : arg)
      return
    }
    if (action === 'home') {
      dialog.close()
      return life.home ? life.go('home', life.home) : travelTo(6)
    }
    if (action === 'cancel') {
      dates.cancel()
      if (!dialog.querySelector('[data-circle="back"]')) return open()
    }
    const tag = op.slice(action.length + 1)
    if (action === 'like') {
      const on = log.events.findLast((e) => e.type === 'like' && e.tag === tag)?.text === '1'
      log.add('like', tag, on ? '0' : '1')
    }
    if (action === 'reply') reply = reply === tag ? null : tag
    render()
    if (reply) dialog.querySelector('[data-compose=reply] input')?.focus()
  }
  dialog.addEventListener('click', (e) => {
    const b = e.target.closest('[data-circle]')
    if (b) act(b.dataset.circle)
  })
  dialog.addEventListener('submit', (e) => {
    e.preventDefault()
    const form = e.target
    const op = form.dataset.compose
    const text = cleanText(form.querySelector('input').value)
    if (!text) return
    if (op === 'dm' && chat) log.send(chat, text, status(chat))
    if (op === 'post') {
      const tag = tab + 'p' + Date.now().toString(36)
      log.add('post', tag, text)
      const c = classmates[(text.length + day()) % classmates.length]
      log.add(
        'reply',
        tag,
        /自习|读书/.test(text)
          ? '四楼见，我先去占两个座。'
          : /网球|打球/.test(text)
            ? '带上我！'
            : tab
              ? '我也在关注这个，等你更新！'
              : '看到了，晚饭时再聊聊？',
        c.id,
      )
    }
    if (op === 'reply' && reply) {
      log.add('reply', reply, text)
      reply = null
    }
    render()
    if (op === 'dm') {
      dialog.scrollTop = dialog.scrollHeight
      dialog.querySelector('[data-compose=dm] input').focus({ preventScroll: true })
    }
  })
  return { feed, detail, bar: dateBar, update: dates.update }
}
