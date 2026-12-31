import { gates } from './kayak.js'
import { trailStart, trailCheckpoints } from './towerTrail.js'
import { exercises } from './trainingProgram.js'
import { oceanRoute } from './expedition.js'

const towerDoor = trailCheckpoints.at(-1)
const lantern = { ...towerDoor, label: '观景台点灯' }
const fitness = Object.keys(exercises)

export const missionKey = 'zhoushan.missions.1'
export const missions = [
  {
    id: 'survey',
    title: '东海观测',
    icon: 'walk',
    reward: 60,
    detail: '步行到东海实验室的三处观测点。进入黄色圆圈，停稳 1.2 秒采集数据。',
    route: [
      { label: '观测广场', x: -3, z: 387, radius: 3, hold: 1.2 },
      { label: '中央楼前', x: -3, z: 399, radius: 3, hold: 1.2 },
      { label: '装备楼前', x: 66, z: 400, radius: 3, hold: 1.2 },
    ],
  },
  {
    id: 'courier',
    title: '骑行送件',
    icon: 'bike',
    reward: 80,
    detail: '按 E 或点「骑单车」上车。走南门东侧通道，穿过两道标记，在图书馆东侧圈内刹停，交付图纸。',
    route: [
      { label: '南门东侧', x: 14.7, z: 300, radius: 3, hold: 0 },
      { label: '中轴路口', x: 13.8, z: 194, radius: 5, hold: 0 },
      { label: '图书馆东侧', x: 14.2, z: 104, radius: 5, hold: 0.8 },
    ],
  },
  {
    id: 'regatta',
    title: '六门挑战',
    icon: 'kayak',
    reward: 100,
    detail: '在码头按 E 或点「上艇」，按 Q 或点「计时挑战」。按顺序划过六对浮标，漏过的门可以折返补过。',
    route: gates,
  },
  {
    id: 'beacon',
    title: '点亮灯塔',
    icon: 'beacon',
    reward: 120,
    detail: '接取后转入夜间。从山脚沿小径依次穿过黄圈，进入启真塔。登上观景台，按 E 或点「点亮灯塔」。',
    route: [...trailCheckpoints, lantern],
  },
  {
    id: 'fitness', title: '力量四项', icon: 'weight', reward: 100, main: true,
    detail: '在体育馆一楼健身房完成卧推、硬拉、左右交替划船和深蹲各一组。顺序不限，靠近器械按 E 开始。',
    route: fitness,
  },
  {
    id: 'pet', title: '猫咪的信任', icon: 'paw', reward: 60, main: true,
    detail: '去教超门口找金桔，也可找其他校园猫。按 E 靠近后，按住撸猫键或在猫身上轻滑，完成三次抚摸。',
    route: ['stroke', 'stroke', 'stroke'],
  },
  {
    id: 'ocean', title: '紫金港号科考航次', icon: 'kayak', reward: 180, main: true,
    detail: '到惠民桥码头，驾驶紫金港号依次完成声呐与雷达、CTD 布放、流速剖面和垂直贯入取样。可与队友分工掌舵和操作仪器。',
    route: oceanRoute,
  },
]

// Derive first-clear points from best times, so retries cannot farm rewards.
// The active trip is transient: only the player who finishes earns a record.
export function createJournal(read, write) {
  const best = {}
  // Preserve the award for the former three-station route. Only compare
  // times from the same route, including when another tab finishes first.
  let fitnessSize = 0
  function load() {
    const saved = JSON.parse(read() || '{}')
    for (const { id } of missions) {
      const n = saved?.[id]
      if (!Number.isFinite(n) || n <= 0) continue
      if (id === 'fitness') {
        const size = saved.fitnessSize === fitness.length ? fitness.length : 3
        if (size < fitnessSize) continue
        if (size > fitnessSize) best.fitness = n
        fitnessSize = size
      }
      best[id] = Math.min(best[id] ?? Infinity, n)
    }
  }
  try { load() } catch {}
  let run = null
  function abandon() {
    run = null
  }
  function finish() {
    const { job, elapsed } = run
    abandon()
    try { load() } catch {}
    const previous = best[job.id]
    const reward = previous ? 0 : job.reward
    const record = !previous || elapsed < previous || (job.id === 'fitness' && fitnessSize < fitness.length)
    if (job.id === 'fitness') fitnessSize = fitness.length
    if (record) best[job.id] = elapsed
    let saved = true
    try { write(JSON.stringify(fitnessSize ? { ...best, fitnessSize } : best)) } catch { saved = false }
    return { kind: 'finish', job, elapsed, reward, record, saved }
  }
  function cancel() {
    abandon()
    return { kind: 'cancel' }
  }
  function step(dt, { pos, vehicle, race, active, mode, room, airborne, deck, isNight }) {
    if (!run) return
    const { job } = run
    if (job.main) {
      if (active) run.elapsed += dt
      return
    }
    const beacon = job.id === 'beacon'
    if (beacon) run.canIgnite = false
    if (!active || mode === 2) return
    if (job.id === 'regatta') {
      // Use the actual sweep through each gate and the race's sub-frame clock.
      if (!vehicle?.kayak || race.next < 0) {
        run.next = 0
        run.elapsed = 0
        return
      }
      run.next = race.next
      run.elapsed = race.elapsed
      if (race.started && race.next === gates.length && race.elapsed > 0) return finish()
      return
    }
    if (job.id === 'courier' && !vehicle?.bike) {
      if (run.last || vehicle) return cancel()
      return
    }
    if ((job.id === 'survey' || beacon) && vehicle) return cancel()
    const moved = run.last ? Math.hypot(pos.x - run.last.x, pos.z - run.last.z) : 0
    const goal = job.route[run.next]
    let towerTransfer = false
    if (beacon) {
      const tower = room?.e.kind === 'tower'
      // Enter from within the door's interaction radius. The gallery lift
      // also changes X/Z, but must only connect the two floors of this tower.
      if (deck && (!tower || !run.inTower || goal !== lantern)) return cancel()
      towerTransfer = tower && (goal === towerDoor || goal === lantern) && (
        (!run.inTower && Math.hypot(run.last.x - room.e.x, run.last.z - room.e.z) <= 8.5 && moved <= 11.5) ||
        (run.inTower && run.deck !== deck && moved <= 8)
      )
      run.inTower = tower
      run.deck = deck
      run.canIgnite = deck && isNight && !airborne
    }
    // A map jump or respawn must not count as riding or walking a leg.
    if (!towerTransfer && moved > 1 + dt * 18) return cancel()
    run.last = { x: pos.x, z: pos.z }
    run.elapsed += dt
    if (goal === lantern) return // Only an explicit interaction lights the lamp.
    const inside = !airborne && (goal === towerDoor
      ? run.inTower
      : !room && Math.hypot(pos.x - goal.x, pos.z - goal.z) <= goal.radius)
    const stopped = vehicle ? Math.abs(vehicle.speed) < 0.25 : moved < dt * 0.25
    run.hold = inside && stopped ? run.hold + dt : 0
    if (!inside || run.hold + 1e-8 < (goal.hold ?? 0)) return
    run.hold = 0
    if (++run.next === job.route.length) return finish()
    return { kind: 'checkpoint', label: goal.label, next: run.next }
  }
  return {
    get run() { return run },
    get legacyFitness() { return fitnessSize > 0 && fitnessSize < fitness.length },
    // Only a completed set or a full petting stroke can advance these jobs.
    // Walking into the goal, redoing a set or changing rooms never counts.
    completeAction(action) {
      if (!run?.job.main) return
      if (run.job.id==='ocean' && run.job.route[run.next]!==action) return
      const i = run.job.route.findIndex((step, n) => step === action && !run.done.has(n))
      if (i < 0) return
      run.done.add(i)
      run.next = run.done.size
      if (run.next === run.job.route.length) {
        run.elapsed = Math.max(.1, run.elapsed)
        return finish()
      }
      return {kind:'checkpoint', next:run.next}
    },
    get beaconReady() { return run?.job.route[run.next] === lantern },
    ignite() {
      if (run?.canIgnite) return finish()
    },
    get score() { return missions.reduce((total, m) => total + (best[m.id] ? m.reward : 0), 0) },
    best,
    start(id) {
      const job = missions.find((m) => m.id === id)
      if (!job || run) return false
      run = { job, next: 0, hold: 0, elapsed: 0, last: id === 'beacon' ? trailStart : null }
      if (job.main) run.done = new Set()
      return true
    },
    abandon,
    step,
  }
}
