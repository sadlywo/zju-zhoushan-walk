export const lap = 25,
  raceLength = 2 * lap
export const rhythm = { low: 0.39, high: 0.76 }
export const turnWindow = 0.85
export const rivalTime = 35.4
export const raceLimit = 90
// The first pair takes the centre lanes. Keep each swimmer in the same
// lane, even if someone else retires before the turn.
export const leagueLane = [4, 5, 3, 6, 2, 7, 1, 8]
export function lanePose(distance) {
  const second = distance > lap
  return { dir: second ? -1 : 1, z: 11.328 - ((second ? raceLength - distance : distance) * 22.656) / lap }
}
export function swimmingMatch(sound = () => {}) {
  const s = {
    phase: 'ready',
    travel: 0,
    rival: 0,
    elapsed: 0,
    last: 0,
    age: 0,
    split: 0,
    chain: 0,
    best: 0,
    strokes: 0,
    perfect: 0,
    boost: false,
    speed: 0,
    text: '从任意一侧开始划水',
  }
  let turn = 0,
    racing = false
  function startRace() {
    if (s.phase !== 'ready') return
    racing = true
    s.phase = 'swimming'
    s.text = '出发！从任意一侧开始划水'
  }
  function push() {
    if (s.phase !== 'turn') return
    s.boost = turn <= turnWindow
    s.speed = s.boost ? 2.65 : 1.53
    s.text = s.boost ? '蹬壁加速！' : '已转身 · 继续划水'
    s.phase = 'swimming'
    s.age = 0
    s.last = 0
    s.travel = lap + 0.001
    sound('push', 1)
  }
  function paddle(side) {
    if (s.phase === 'won' || s.phase === 'lost') return
    if (s.phase === 'turn') return
    if (s.phase === 'ready' || !s.strokes) {
      s.phase = 'swimming'
      s.speed = 1
    }
    if (s.last && s.age < 0.24) {
      s.text = '稍慢一点'
      return
    }
    if (s.last === side) {
      s.text = '换到' + (side === 1 ? '左' : '右') + '侧划水'
      s.chain = 0
      return
    }
    const good = !s.last || (s.age >= rhythm.low && s.age <= rhythm.high)
    if (good) {
      s.chain++
      s.perfect++
      s.best = Math.max(s.best, s.chain)
      s.text = s.chain >= 3 ? '节奏稳定 × ' + s.chain : '命中节拍'
    } else {
      s.text = s.age < rhythm.low ? '太快了' : '加快节奏'
      s.chain = 0
    }
    s.strokes++
    s.last = side
    s.age = 0
    s.speed = Math.min(2.37, s.speed + (good ? 0.945 : 0.35))
    sound('stroke', good ? 1 : 0.46)
  }
  function update(dt) {
    if (s.phase === 'ready' || s.phase === 'won' || s.phase === 'lost') return
    s.elapsed += dt
    s.age += dt
    if (!racing) s.rival = Math.min(raceLength, (s.elapsed * raceLength) / rivalTime)
    if (s.phase === 'turn') {
      turn += dt
      if (turn >= 1.62) push()
      return
    }
    if (s.age > 1.1) {
      s.text = '交替划水，跟上节拍'
      s.chain = 0
    }
    const before = s.travel,
      speed = s.speed
    s.travel += s.speed * (1 - Math.exp(-dt))
    s.speed *= Math.exp(-dt)
    if (!s.split && s.travel >= lap) {
      s.travel = lap
      s.split = s.elapsed
      s.speed = 0
      s.phase = 'turn'
      s.age = 0
      turn = 0
      s.text = '触壁！按空格蹬壁转身'
      return
    }
    if (s.travel >= raceLength) {
      if (racing && speed > 0) s.elapsed -= dt + Math.log(1 - (raceLength - before) / speed)
      s.travel = raceLength
      s.phase = racing || s.elapsed <= rivalTime ? 'won' : 'lost'
      s.text = !racing && s.phase === 'won' ? '率先触壁' : '完成 50 米'
      s.speed = 0
    }
  }
  return { s, paddle, push, update, startRace }
}
