// Input timing is separate from the pose. The bar stops at the end of the
// anatomical range even while the player holds through the release window.
export const exercises = {
  bench: { name: '杠铃卧推', x: 4.95, target: 3, work: 1.48, return: .98, hold: '下放', release: '推起' },
  deadlift: { name: '杠铃硬拉', x: 8.65, target: 3, work: 1.24, return: 1.42, hold: '拉起', release: '下放' },
  row: { name: '左右交替划船', x: 12.35, target: 4, work: .96, return: 1.15, hold: '提肘', release: '回落' },
  squat: { name: '杠铃深蹲', x: 16, target: 3, work: 1.58, return: 1.24, hold: '下蹲', release: '起身', transfer: 1.1 },
}

export const squatRack = { y: 1.397, z: -.434, safetyHeight: .813 }

const clamp = t => Math.min(1, Math.max(0, t))
const ease = t => t * t * (3 - 2 * t)

export function trainingSet(id) {
  const spec = exercises[id]
  if (!spec) throw new Error('Unknown exercise ' + id)
  const row = id === 'row'
  let phase = spec.transfer ? 'unrack' : 'ready', elapsed = 0, count = 0, perfect = 0
  let valid = false, precise = false, feedback = '', travel = 0, meter = 0
  const finish = spec.work + .54
  const key = () => row ? (count % 2 ? 'KeyD' : 'KeyA') : 'Space'
  const side = () => (count % 2 ? -1 : 1)
  function press(code) {
    if (phase !== 'ready') return
    if (code !== key()) {
      if (row) feedback = count % 2 ? '轮到右臂了' : '轮到左臂了'
      return
    }
    feedback = ''
    phase = 'work'
    elapsed = 0
  }
  function release(code) {
    if (phase !== 'work' || code !== key()) return
    valid = elapsed >= spec.work && elapsed <= finish
    precise = valid && Math.abs(elapsed - spec.work - .27) < .12
    feedback = valid ? (precise ? '节奏精准' : '动作到位') : elapsed < spec.work ? '过早松开' : '停留过久'
    phase = 'recovery'
    elapsed = 0
  }
  function advance(dt) {
    if (phase === 'unrack' || phase === 'rack') {
      elapsed += dt
      if (elapsed >= spec.transfer) {
        phase = phase === 'unrack' ? 'ready' : 'done'
        elapsed = 0
        return phase === 'done'
      }
    } else if (phase === 'work') {
      elapsed += dt
      meter = clamp(elapsed / (finish + .28))
      travel = ease(clamp(elapsed / spec.work))
      if (elapsed > finish + .28) release(key())
    } else if (phase === 'recovery') {
      elapsed += dt
      // Shorten recovery on an aborted partial repetition.
      const t = clamp(elapsed / (spec.return * Math.max(.27, Math.sqrt(travel))))
      if (t === 1) {
        if (valid) {
          count++
          if (precise) perfect++
        }
        phase = count < spec.target ? 'ready' : spec.transfer ? 'rack' : 'done'
        meter = travel = elapsed = 0
        return phase === 'done'
      }
    }
    return false
  }
  return {
    spec, press, release, advance,
    zone: [spec.work / (finish + .28), finish / (finish + .28)],
    get phase() { return phase },
    get count() { return count },
    get perfect() { return perfect },
    get key() { return key() },
    get side() { return side() },
    get feedback() { return feedback },
    get meter() { return meter },
    get transfer() {
      if (!spec.transfer) return 1
      if (phase === 'unrack') return elapsed / spec.transfer
      if (phase === 'rack') return 1 - elapsed / spec.transfer
      return phase === 'done' ? 0 : 1
    },
    get progress() {
      if (phase !== 'recovery') return travel
      const t = clamp(elapsed / (spec.return * Math.max(.27, Math.sqrt(travel))))
      return travel * (1 - ease(t))
    },
  }
}
