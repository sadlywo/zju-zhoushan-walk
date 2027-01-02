import { createGymMatch } from './gymMatch.js'
import { raceLimit, leagueLane } from './swimming.js'
import './gymMatch.css'

function button(node, name, act, hot = false) {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = name
  b.classList.toggle('ggMain', hot)
  b.onclick = act
  node.append(b)
}
function title(id) {
  return id === 'swim' ? '50 米自由泳联赛' : '双人台球积分赛'
}
export function gymMatchPanel(ui, net, { notify = () => {}, join, clear, reset, activate, sound }) {
  const league = ui.querySelector('[data-gg="league"]')
  const retry = ui.querySelector('[data-gg="retry"]')
  const panel = ui.querySelector('.ggLobby')
  const result = ui.querySelector('.ggFinish')
  const meter = ui.querySelector('.ggLanes')
  const prompt = ui.querySelector('.ggPrompt')
  const board = ui.querySelector('.ggBoard')
  const invite = document.createElement('aside')
  invite.id = 'gymInvitation'
  invite.hidden = true
  invite.setAttribute('aria-live', 'polite')
  document.body.append(invite)
  const channel = createGymMatch(net, { change, sound })
  let selecting = false,
    timer
  const name = (id) => net?.names.get(id) || '同学'
  const sport = () => ui.dataset.sport
  const squad = () => channel.session
  const blocked = () =>
    selecting || (!!squad() && (squad().phase !== 'playing' || squad().remaining > 0 || !squad().match.mine()))
  const suspended = () => selecting || squad()?.phase === 'waiting'
  function promptInvite() {
    clearTimeout(timer)
    const q = channel.invite
    invite.hidden = !q
    if (!q) return
    timer = setTimeout(() => channel.decline(), 30000)
    invite.textContent = name(q.host) + ' 邀你参加' + title(q.sport)
    const row = document.createElement('div')
    invite.append(row)
    button(
      row,
      '接受邀请',
      () => {
        if (ui.hidden) {
          if (!join?.(q.sport)) return notify('请先结束当前活动，再接受邀请')
        } else if (sport() !== q.sport) return notify('请先退出当前练习')
        if (!channel.accept()) notify('邀请已失效')
      },
      true,
    )
    button(row, '暂不参加', channel.decline)
  }
  function lobby() {
    panel.hidden = false
    result.hidden = true
    clear()
    panel.innerHTML = '<b></b><p></p><div></div>'
    panel.firstChild.textContent = title(sport())
    const tip = panel.children[1],
      row = panel.lastChild
    const m = squad()
    if (!m) {
      selecting = true
      const swim = sport() === 'swim'
      tip.textContent = swim
        ? '邀请全队，2 至 8 人同池分道竞速。25 米蹬壁折返，90 秒内完成两程。'
        : '选择一位队友。两人共 16 杆，彩球 100 分，进球续杆，犯规扣 30 分，黑 8 最后进袋加 200 分。'
      function challenge(peer) {
        if (!channel.challenge(sport(), peer)) notify('队友暂不可用，请重新选择')
      }
      if (swim) button(row, '邀请全队 · ' + (net.peers.length + 1) + ' 人', () => challenge(), true)
      else for (const id of net.peers) button(row, '邀请 ' + name(id), () => challenge(id), true)
      button(row, '继续练习', () => {
        selecting = false
        panel.hidden = true
      })
      return
    }
    selecting = false
    const host = m.host === net.id
    tip.textContent = host
      ? '已就绪 ' +
        m.players.length +
        ' 人 · ' +
        m.players.map(name).join('、') +
        '。等待 ' +
        m.pending.size +
        ' 人回应。'
      : '正在等待 ' + name(m.host) + ' 开始比赛…'
    if (host && m.players.length >= 2) button(row, '开始比赛', channel.launch, true)
    button(row, '退出等候', () => channel.leave())
  }
  function podium(m) {
    result.hidden = false
    board.hidden = true
    clear()
    const b = result.children
    const race = m.sport === 'swim'
    if (race) {
      const ranks = m.match.ranking()
      const s = m.match.game.s
      b[0].textContent = '50 米自由泳 · 成绩单'
      b[1].textContent = s.phase === 'won' ? '第 ' + (ranks.indexOf(s) + 1) + ' 名' : '未完赛'
      b[2].textContent = ranks
        .map(
          (r, i) =>
            (r.phase === 'won' ? i + 1 + '　' : '—　') +
            m.names[r.index] +
            '　' +
            (r.phase === 'won' ? r.elapsed.toFixed(2) + ' 秒' : '未完赛'),
        )
        .join('\n')
      b[3].textContent = s.split
        ? '25 米分段 ' + s.split.toFixed(2) + ' 秒 · 连击 ' + s.best + ' 拍'
        : '最高连击 ' + s.best + ' 拍'
    } else {
      const scores = m.match.state.points
      b[0].textContent = '台球积分赛 · ' + m.match.game.s.shots + ' 杆'
      b[1].textContent = scores[0] === scores[1] ? '平局' : scores[m.seat] > scores[1 - m.seat] ? '你赢了' : '对手胜出'
      b[2].textContent = m.names.map((n, i) => n + '  ' + scores[i]).join('　∶　')
      b[3].textContent = m.match.state.report
    }
    result.querySelector('[data-gg=retry]').textContent = '单人练习'
  }
  function change(type, message) {
    if (type === 'invite') return promptInvite()
    if (type === 'lobby') return lobby()
    const m = squad()
    selecting = false
    panel.hidden = true
    if (type === 'play') {
      result.hidden = true
      clear()
      meter.replaceChildren()
      if (m.sport === 'swim')
        for (let i = 0; i < m.players.length; i++) {
          const row = document.createElement('div')
          row.innerHTML = '<span></span><i></i><b></b>'
          row.firstChild.textContent = leagueLane[i] + ' ' + (i === m.seat ? '你' : m.names[i])
          row.classList.toggle('mine', i === m.seat)
          meter.append(row)
        }
      activate(m.match.game, m.sport === 'swim')
    }
    if (type === 'reset') {
      if (message) notify(message)
      if (!ui.hidden) reset()
    }
    if (type === 'finish') podium(m)
  }
  function draw() {
    const m = squad()
    board.hidden = m?.phase === 'ended'
    const playing = m?.phase === 'playing'
    const race = playing && m.sport === 'swim'
    league.hidden = !!m || !net
    const label = net?.connected && net.peers.length ? '联机比赛' : '联机组队'
    if (league.textContent !== label) league.textContent = label
    retry.hidden = !!m
    meter.hidden = !race
    ui.classList.toggle('ggOnline', !!m)
    if (!m) result.querySelector('[data-gg=retry]').textContent = '再来一次'
    if (!playing) return
    const { match, seat } = m
    const s = match.game.s
    ui.dataset.player = String(seat)
    if (race) {
      const place = match.ranking().indexOf(s) + 1
      board.children[0].textContent = '泳道 ' + s.lane + '　/　' + m.players.length + ' 人联赛'
      board.children[2].textContent = '当前第 ' + place + ' 名　·　限时 ' + raceLimit + ' 秒'
      board.querySelector('.ggRace').hidden = true
      for (const [i, row] of Array.from(meter.children).entries()) {
        const swimmer = match.lanes[i]
        row.children[1].style.width = swimmer.travel * 2 + '%'
        row.lastChild.textContent =
          swimmer.phase === 'lost'
            ? '退赛'
            : swimmer.phase === 'won'
              ? swimmer.elapsed.toFixed(2) + 's'
              : swimmer.travel.toFixed(1)
      }
      if (m.remaining > 0) {
        prompt.firstChild.textContent = '各就位　' + Math.ceil(m.remaining)
        prompt.children[1].textContent = '倒数结束后，左右交替划水'
      } else if (!match.mine()) {
        prompt.firstChild.textContent = s.phase === 'won' ? '已触壁 · ' + s.elapsed.toFixed(2) + ' 秒' : '未完赛'
        prompt.children[1].textContent = '正在等待其他泳道完成'
      }
    } else {
      const { turn, points, report, seconds } = match.state
      const mine = turn === seat
      board.children[0].textContent = '台球积分赛 · ' + s.shots + ' / ' + match.limit + ' 杆'
      board.children[1].textContent = '你 ' + points[seat] + ' ∶ ' + points[1 - seat] + ' ' + m.names[1 - seat]
      board.children[2].textContent = report
      prompt.firstChild.textContent =
        s.phase === 'rolling' ? '球在滚动' : (mine ? '轮到你击球' : '等待对手击球') + ' · ' + seconds + ' 秒'
      if (!mine) prompt.children[1].textContent = '进球续杆，黑 8 最后进袋'
    }
    if (blocked()) for (const b of ui.querySelectorAll('[data-axis]')) b.disabled = true
  }
  function stop() {
    panel.hidden = true
    selecting = false
    channel.leave()
    meter.hidden = true
    delete ui.dataset.player
    ui.classList.remove('ggOnline')
  }
  league.onclick = () => (net?.connected && net.peers.length ? lobby() : net?.open())
  return { channel, draw, blocked, suspended, stop }
}
