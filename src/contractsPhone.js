import { jobs, duties, contracts } from './teamContract.js'
import './contractsPhone.css'
export function createContracts({ team, student, notify, phone, go }) {
  const net = team.net
  const panel = document.createElement('dialog')
  panel.id = 'jointWork'
  panel.setAttribute('aria-label', '组队委托')
  document.body.append(panel)
  const board = contracts({ net, student, announce: notify, render })
  const btn = (op, label) => `<button data-work="${op}">${label}</button>`
  function render() {
    if (!panel.open) return
    const j = board.state,
      me = board.self(),
      host = board.lead()
    const title = `<header><div><small>协作中心　/　${net.connected ? net.names.size + ' 人在线' : '未组队'}</small><h2>组队委托</h2></div>${btn('close', '关闭')}</header>`
    let content = ''
    if (!j) {
      const hint = !net.connected
        ? '先创建或加入房间，即可和队友分工。'
        : host
          ? '选择委托，队友在手机点「组队委托」加入。'
          : '请房主挑选一个委托，等待接单后加入。'
      content =
        `<p>${hint}</p>` +
        jobs
          .map(
            (job, i) =>
              `<article><b>${job.name}　·　¥${job.pay} / 人</b><p>${job.actions.map((x) => duties[x]).join(' ＋ ')}</p>${host ? btn('post' + i, '发起委托') : ''}</article>`,
          )
          .join('')
    } else {
      const job = jobs[j.kind],
        lobby = j.phase === 'lobby',
        done = j.phase === 'paid'
      content = `<article><b>${job.name}　·　${lobby ? '招募中' : done ? '已结算' : '进行中'}</b><p>${job.actions.map((x) => duties[x]).join(' ＋ ')}，每人 ¥${job.pay}。</p>
     ${j.crew.map((row, i) => `<p><strong data-employee="${i}"></strong>　${duties[row.action]}　${row.done ? '✓ 完成' : lobby ? '待开始' : '待完成'}</p>`).join('')}
     ${!me && lobby ? btn('join', '加入分工') : ''}
     ${host && board.ready ? btn('begin', '开始协作') : ''}
     ${!done && me && !lobby && !me.done ? btn('go', '去完成我的分工') : ''}
     ${me && !done && !host ? btn('drop', '退出委托') : ''}
     ${host ? btn('cancel', done ? '换一个委托' : '取消委托') : ''}</article>`
    }
    panel.innerHTML =
      title +
      content +
      `<p>两项分工都有人后，由房主开始。每位接单的队友完成自己的部分，报酬自动存入各自校园卡。每项委托每个游戏日可领取一次。</p>${btn('room', '查看联机房间')}`
    panel.querySelectorAll('[data-employee]').forEach((name, i) => {
      const k = j.crew[i].id
      name.textContent = net.names.get(k) + (k === net.id ? '（我）' : '')
    })
  }
  panel.onclick = (e) => {
    const op = e.target.dataset.work
    if (!op) return
    if (op === 'close') return panel.close()
    if (op === 'go') {
      panel.close()
      return go(board.self().action)
    }
    if (op === 'room') {
      panel.close()
      return net.open()
    }
    if (op.startsWith('post')) board.propose(+op.slice(-1))
    else if (['join', 'drop', 'begin', 'cancel'].includes(op)) board[op]()
  }
  team.attach('contract', board)
  const open = () => {
    if (document.querySelector('dialog[open]')) return
    panel.showModal()
    render()
  }
  phone.register('contracts', '组队委托', 'tasks', open)
  return { record: board.record, open }
}
