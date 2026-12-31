// Input timing is separate from the pose. The bar stops at the end of the
// anatomical range even while the player holds through the release window.
export const exercises = {
  bench: { name: '杠铃卧推', x: 6, target: 3, work: 1.48, return: .98, hold: '下放', release: '推起' },
  deadlift: { name: '杠铃硬拉', x: 11, target: 3, work: 1.24, return: 1.42, hold: '拉起', release: '下放' },
  row: { name: '左右交替划船', x: 16, target: 4, work: .96, return: 1.15, hold: '提肘', release: '回落' },
}

const clamp = t => Math.min(1, Math.max(0, t))
const ease = t => t * t * (3 - 2 * t)

export function trainingSet(id) {
  const spec = exercises[id]
  if (!spec) throw new Error('Unknown exercise ' + id)
  const row = id === 'row'
  let phase = 'ready', elapsed = 0, count = 0, perfect = 0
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
    if (phase === 'work') {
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
        phase = count < spec.target ? 'ready' : 'done'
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
    get progress() {
      if (phase !== 'recovery') return travel
      const t = clamp(elapsed / (spec.return * Math.max(.27, Math.sqrt(travel))))
      return travel * (1 - ease(t))
    },
  }
}
