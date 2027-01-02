import { canDeploy, stations } from './expedition.js'
import { duties, dutyNotes, dutyIndex, dutyFor, responsible, stationDuty, shipDutyName } from './shipWatch.js'

const el = (tag, text) => {
  const item = document.createElement(tag)
  if (text) item.textContent = text
  return item
}
export function createShipCrew({ session, net, resetInput }) {
  const dialog = el('dialog')
  dialog.id = 'shipCrew'
  dialog.setAttribute('aria-label', '船上分工')
  dialog.innerHTML =
    '<div class="watchTitle"><div><small>紫金港号　/　科考航次</small><h2>船上分工</h2></div><button>关闭</button></div><p role="status"></p><section></section><small class="watchNote"></small>'
  document.body.append(dialog)
  const holder = dialog.querySelector('section')
  const status = dialog.querySelector('[role=status]')
  const note = dialog.querySelector('.watchNote')
  const name = (id) => (net.names.get(id) || '同学') + (id === net.id ? '（我）' : '')
  let signature = '',
    timer
  function render() {
    const state = session.state,
      members = session.members
    const navigating =
      state.phase === -1 && !state.report && !!stations[state.index] && !canDeploy(state.boat, stations[state.index])
    const key = [members.join(','), state.phase, state.index, state.report, navigating].join('/')
    if (key === signature) return
    signature = key
    holder.replaceChildren()
    if (!members.length || !session.aboard) {
      dialog.close()
      return
    }
    const next = navigating ? 'assist' : stationDuty(state)
    const duty = state.index < 0 || (state.index === 4 && !state.report) ? -1 : dutyFor(next, state)
    status.textContent =
      members.length === 1
        ? '单人航行 · 你负责所有操作。'
        : '你的岗位　' + shipDutyName(members, net.id) + '　·　共 ' + members.length + ' 人'
    const active = new Set()
    duties.forEach((role, i) => {
      const person = members[dutyIndex(i, members.length)]
      active.add(person)
      const block = el('div')
      if (duty === i) block.className = 'watchActive'
      const title = el('div')
      title.append(el('b', (i === duty ? '当前 · ' : '') + role), el('small', dutyNotes[i]))
      block.append(title)
      if (session.pilot && members.length > 1) {
        const select = el('select')
        select.setAttribute('aria-label', '选择' + role)
        for (const id of members) {
          const item = el('option', name(id))
          item.value = id
          item.selected = id === person
          select.append(item)
        }
        const apply = el('button', '换岗')
        apply.disabled = true
        apply.dataset.duty = i
        select.onchange = () => (apply.disabled = select.value === person)
        apply.onclick = () => {
          if (!session.pilot || select.value === person) return
          resetInput()
          session.command('assign', { duty: i, id: select.value })
          apply.disabled = true
          signature = ''
        }
        block.append(select, apply)
      } else block.append(el('strong', name(person)))
      holder.append(block)
    })
    const free = members.filter((id) => !active.has(id))
    if (free.length) holder.append(el('p', '观测员　' + free.map(name).join('、')))
    note.textContent =
      (session.pilot ? '选好人选后点换岗，两人交换全部岗位。' : '船长可以调整岗位。') +
      '仪器员负责布放，船长确认就位，再由仪器员和实验员依次推进。答题时每人都能提建议，由记录员最终提交。' +
      (free.length ? '转站时自动轮换观测员上岗。' : '')
  }
  function open() {
    if (dialog.open) return
    resetInput()
    signature = ''
    render()
    dialog.showModal()
    timer = setInterval(render, 250)
  }
  const close = () => dialog.close()
  dialog.querySelector('button').onclick = close
  dialog.onclose = () => clearInterval(timer)
  dialog.onkeydown = (e) => e.stopPropagation()
  function nextAction(type = stationDuty(session.state)) {
    const state = session.state
    return duties[dutyFor(type, state)] + ' · ' + name(responsible(session.members, type, state))
  }
  function annotate(panel, type) {
    const badge = panel.querySelector('.seaOwner')
    if (badge) badge.textContent = nextAction(type)
  }
  return { open, close, annotate }
}
