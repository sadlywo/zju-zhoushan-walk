import { makeId, crewLimit } from './crewLink.js'
export const jobs = [
  { name: '猫咪与书架', actions: ['pet', 'shelve'], pay: 16 },
  { name: '海岸联合调查', actions: ['sample', 'catch'], pay: 28 },
  { name: '运动搭档', actions: ['bench', 'row'], pay: 22 },
]
export const duties = {
  pet: '和猫咪互动并撸猫',
  shelve: '图书馆完成一轮归架',
  sample: '赶海记录样本',
  catch: '钓上一条鱼',
  bench: '健身房完成卧推',
  row: '健身房完成划船',
}
const joined = (job, id) => job?.crew.find((x) => x.id === id)
function full(job) {
  return jobs[job.kind].actions.every((action) => job.crew.some((row) => row.action === action))
}
function valid(job, net) {
  if (
    !job ||
    !Number.isInteger(job.kind) ||
    !jobs[job.kind] ||
    typeof job.id !== 'string' ||
    !/^[A-Z2-9]{12}$/.test(job.id)
  )
    return false
  if (
    !['lobby', 'playing', 'paid'].includes(job.phase) ||
    !Array.isArray(job.crew) ||
    job.crew.length > crewLimit ||
    !job.crew.length
  )
    return false
  if (
    !job.crew.every(
      (m) => m && net.names.has(m.id) && jobs[job.kind].actions.includes(m.action) && typeof m.done === 'boolean',
    )
  )
    return false
  return (
    (job.phase === 'lobby' || full(job)) &&
    (job.phase !== 'paid' || job.crew.every((m) => m.done)) &&
    new Set(job.crew.map((m) => m.id)).size === job.crew.length
  )
}
export function contracts({ net, student, announce = () => {}, render = () => {} }) {
  let job = null,
    ownId = '',
    room = ''
  const lead = () => net.connected && net.id === net.hostId
  const self = () => joined(job, net.id)
  function publish() {
    net.send({ kind: 'contract', type: 'snapshot', job })
    update()
  }
  function update() {
    if (job?.phase === 'paid' && self()?.done && job.id === ownId) {
      ownId = ''
      const j = jobs[job.kind]
      student.sync()
      if (student.s.bounties[job.kind] !== student.s.day) {
        student.s.bounties[job.kind] = student.s.day
        student.reward('协作 · ' + j.name, j.pay)
        announce('协作完成 · ' + j.name + '　+¥' + j.pay)
      } else announce('协作完成 · 今日已领过该项报酬')
    }
    render()
  }
  function roster() {
    if (job) {
      job.crew = job.crew.filter((row) => net.names.has(row.id))
      if (!job.crew.length || (!full(job) && job.phase === 'paid')) job = null
      else if (!full(job)) {
        job.phase = 'lobby'
        for (const m of job.crew) m.done = false
      } else if (job.phase === 'playing' && job.crew.every((row) => row.done)) job.phase = 'paid'
    }
  }
  function sync() {
    if (!net.connected || room !== net.code) {
      room = net.code
      job = null
      ownId = ''
    }
    if (lead()) {
      roster()
      publish()
    } else if (net.connected) net.send({ kind: 'contract', type: 'pull' })
    render()
  }
  function receive(id, m) {
    if (!net.connected || !net.peers.includes(id) || !m) return
    if (!lead()) {
      if (id !== net.hostId || m.type !== 'snapshot' || (m.job !== null && !valid(m.job, net))) return
      if (m.job && m.job.id !== job?.id && m.job.phase === 'lobby') announce('队伍正在招募 · 手机打开「组队委托」')
      if (m.job?.phase === 'playing' && job?.phase === 'lobby' && joined(m.job, net.id) && ownId === m.job.id)
        announce('分工已确认 · ' + duties[joined(m.job, net.id).action])
      job = m.job
      update()
    } else if (m.type === 'pull') publish()
    else if (m.id === job?.id) act(m.type, id, m.action)
  }
  function act(type, id, action) {
    if (!job) return
    const member = joined(job, id)
    if (type === 'join' && job.phase === 'lobby' && !member && job.crew.length < crewLimit) {
      const choices = jobs[job.kind].actions
      const count = (a) => job.crew.filter((p) => p.action === a).length
      job.crew.push({ id, action: count(choices[0]) <= count(choices[1]) ? choices[0] : choices[1], done: false })
    } else if (type === 'drop' && member && job.phase !== 'paid') {
      job.crew = job.crew.filter((row) => row !== member)
      roster()
    } else if (type === 'record' && member && !member.done && job.phase === 'playing' && member.action === action) {
      member.done = true
      if (job.crew.every((p) => p.done)) job.phase = 'paid'
    } else return
    publish()
  }
  function send(type, action) {
    if (!net.connected || !job) return
    if (type === 'join') ownId = job.id
    if (type === 'drop') ownId = ''
    if (lead()) act(type, net.id, action)
    else net.send({ kind: 'contract', id: job.id, type, action })
  }
  return {
    sync,
    receive,
    self,
    lead,
    get state() {
      return job
    },
    get ready() {
      return job?.phase === 'lobby' && full(job)
    },
    propose(kind) {
      if (!lead() || !Number.isInteger(kind) || !jobs[kind] || (job && job.phase !== 'paid')) return
      job = { kind, phase: 'lobby', id: makeId(), crew: [] }
      send('join')
    },
    join: () => send('join'),
    drop: () => send('drop'),
    record(action) {
      if (self()?.action === action && !self().done && job.phase === 'playing') send('record', action)
    },
    begin() {
      if (!lead() || !this.ready) return
      job.phase = 'playing'
      publish()
    },
    cancel() {
      if (!lead()) return
      job = null
      ownId = ''
      publish()
    },
  }
}
