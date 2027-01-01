import './duelControls.css'

const captions = {
  crew: '联机组队',
  match: '匹配队友',
  cancel: '取消匹配',
  leave: '结束对战',
}

export function duelControls(ui, duels, options) {
  const tools = document.createElement('div')
  tools.className = 'duelTools'
  tools.innerHTML = '<button type="button"></button><small role="status"></small>'
  ui.append(tools)
  const button = tools.querySelector('button'),
    tip = tools.querySelector('small')
  let message = '',
    timer = 0,
    name = ''
  const pair = {
    ...options,
    begin(slot, look, nick, reverse) {
      name = nick || '队友'
      timer = 0
      return options.begin(slot, look, reverse)
    },
    stop(reason) {
      name = ''
      timer = reason ? 4 : 0
      message = reason
      options.stop()
    },
  }
  function draw(stage) {
    tools.hidden = !duels.active && !duels.waiting && (stage === 'live' || stage === 'toss')
    const op = duels.active ? 'leave' : duels.waiting ? 'cancel' : duels.connected ? 'match' : 'crew'
    if (button.dataset.duel !== op) {
      button.dataset.duel = op
      button.textContent = captions[op]
    }
    const text = duels.waiting
      ? '请队友也进入' + (pair.sport === 'tennis' ? '网球' : '乒乓球') + '，点「匹配队友」'
      : timer > 0
        ? message
        : ''
    if (tip.textContent !== text) tip.textContent = text
    tip.hidden = !text
  }
  button.onclick = () => {
    if (duels.active || duels.waiting) duels.stop()
    else if (!duels.connected) duels.open()
    else {
      pair.slot = options.slot()
      duels.seek(pair)
    }
  }
  return {
    get active() {
      return duels.active
    },
    get waiting() {
      return duels.waiting
    },
    get name() {
      return name
    },
    press: duels.press,
    tick(dt, controls) {
      timer = Math.max(0, timer - dt)
      duels.update(dt, controls)
    },
    draw,
    leave() {
      duels.stop()
      timer = 0
    },
  }
}
