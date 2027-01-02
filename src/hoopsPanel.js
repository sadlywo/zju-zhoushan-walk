import { createHoopsMatch } from './hoopsMatch.js'

function write(el, text) {
  if (el.textContent !== text) el.textContent = text
}

export function hoopsPanel(team, courts, notify, ui) {
  const { net } = team
  const game = createHoopsMatch(net, courts, notify)
  team.attach('hoops', game)
  const { board, score, record, status, shoot, stats } = ui
  const title = board.querySelector('#scoreboard small')
  const shootText = Array.from(shoot.childNodes).find((n) => n.nodeType === 3)
  const root = document.createElement('div')
  root.id = 'hoopsBar'
  root.hidden = true
  root.innerHTML = '<span></span><button type="button" id="hoopsAction"></button>'
  const [line, button] = root.children
  const css = document.createElement('style')
  css.textContent = `
    #hoopsBar{position:absolute;pointer-events:auto;display:flex;align-items:center;gap:10px;
      bottom:calc(var(--edge) + 100px);left:50%;transform:translateX(-50%);max-width:94vw;
      border:1px solid #ffffff44;background:#0c283ce8;color:white;padding:5px 6px 5px 13px;
      border-radius:19px;font-size:12px;box-shadow:0 8px 18px #0c21302a}
    #hoopsBar[hidden],#hoopsAction[hidden]{display:none}
    #hoopsBar span{max-width:245px;line-height:1.48;white-space:normal}
    #hoopsAction{flex:none;padding:9px 12px;border-radius:15px;font-size:13px;
      background:#a2ebca;color:#103336;border:0;font-weight:700;cursor:pointer}
    #hoopsAction:disabled{background:#e1e9e6ad;cursor:default}
    #courtHUD[data-team] #scoreboard strong{font-size:0}
    #courtHUD[data-team] #points{white-space:nowrap;font-size:23px}
    #courtHUD[data-team="1"] #scoreboard strong{color:#94d7ff}
    @media(max-width:1030px),(pointer:coarse) {
      #hoopsBar{bottom:calc(145px + env(safe-area-inset-bottom));max-width:44vw;flex-direction:column;
        text-align:center;gap:4px;padding:6px 8px}
      #hoopsBar span{font-size:11px}
      #courtHUD[data-team] #points{font-size:17px}
      #courtHUD[data-team] #scoreboard strong{padding-left:6px}
    }
  `
  board.append(root)
  document.head.append(css)
  let current,
    lastTurn = -1,
    event = -1,
    titleWasSet = false
  function press() {
    if (!current || button.disabled || root.hidden) return
    const m = game.match
    if (!m) return game.ready()
    if (!m.state) return game.hosting && game.start()
    if (m.state.phase === 'final') return game.exit()
    if (game.owner) return game.action('pass')
    return game.action('grab')
  }
  button.onclick = press
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyY' || !current || root.hidden || e.repeat || document.querySelector('dialog[open]'))
      return
    e.preventDefault()
    press()
  })
  function view(pos, dt, selected) {
    if (selected !== current) {
      game.choose(selected)
      current = selected
    }
    if (!current) return
    game.tick(dt, pos)
    const m = game.match,
      s = game.state
    const changed = (s?.turn ?? -1) !== lastTurn
    lastTurn = s?.turn ?? -1
    root.hidden = !net.connected || (!m && !net.peers.length)
    if (!s && titleWasSet) {
      titleWasSet = false
      delete board.dataset.team
      write(title, '篮球练习')
      write(shootText, '投篮')
      stats()
      event = -1
    }
    const choice = (text, label, disabled = false) => {
      write(line, text)
      write(button, label)
      button.disabled = disabled
    }
    if (!m) {
      if (!root.hidden)
        choice(game.invited ? '收到约球' : '半场  ·  先到 7 分', game.invited ? '加入  Y' : '邀约  Y')
      return changed
    }
    if (!s) {
      const host = game.hosting,
        count = m.players.length
      choice(
        host ? '已有 ' + count + ' 人 · E 取消' : '已加入 ' + count + ' 人 · E 退出',
        host ? '开赛  Y' : '等待开赛',
        !host || count < 2,
      )
      shoot.disabled = true
      write(status, '组队中 · 同场捡球加入')
      return changed
    }
    titleWasSet = true
    const side = game.side,
      teamName = side === 0 ? '橙队' : '蓝队'
    if (board.dataset.team !== String(side)) board.dataset.team = String(side)
    write(title, '半场 · 我在' + teamName)
    write(score, s.points[0] + ' : ' + s.points[1])
    write(
      record,
      s.remaining > 0 ? '余 ' + Math.ceil(s.remaining) + ' 秒 · 进攻 ' + Math.ceil(s.clock) : '加时 · 金球制',
    )
    if (event !== s.eventId) {
      event = s.eventId
      if (s.phase !== 'final') notify(s.event)
    }
    const mine = game.owner
    const final = s.phase === 'final'
    const teammate = s.roster.some((r) => r.id !== net.id && r.side === side)
    const same = s.roster.find((p) => p.id === s.owner)?.side === side
    const canGrab = s.phase === 'rebound' || (!same && ['play', 'pass'].includes(s.phase))
    if (final) {
      write(record, s.reason)
      choice(s.winner < 0 ? '结束' : s.winner === side ? '我方获胜' : '对方获胜', '返回练习 Y')
    } else if (mine) {
      choice('我方持球', teammate ? '传球  Y' : '1 人进攻', !teammate)
    } else {
      const name = net.names.get(s.owner) || '队友'
      choice(
        s.phase === 'rebound'
          ? '落点争抢'
          : s.phase === 'flight'
            ? '投篮中'
            : (same ? '我方 ' : '对方 ') + name,
        canGrab ? '争抢  Y' : same ? '跑位接应' : '回防',
        !canGrab,
      )
    }
    if (!mine) {
      write(
        status,
        final ? '比赛结束' : canGrab ? '靠近后轻按抢球' : s.phase === 'flight' ? '准备争抢篮板' : '跟随持球人',
      )
      shoot.disabled = !canGrab
    }
    write(shootText, mine ? '投篮' : s.phase === 'rebound' ? '篮板' : '抢断')
    return changed
  }
  function leave() {
    current = null
    game.choose(null)
    root.hidden = true
    titleWasSet = false
    delete board.dataset.team
    write(title, '篮球练习')
    write(shootText, '投篮')
    event = lastTurn = -1
  }
  return { game, leave, view }
}
