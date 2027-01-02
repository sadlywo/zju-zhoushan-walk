import { fishSpecies } from './fishSpecies.js'

export const baits = ['蚯蚓', '玉米', '活虾', '面饵']
export const zones = ['浅滩', '草湾', '深水']
const key = 'zhoushan.angling.1'
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const inRange = (v, [min, max]) => Number.isFinite(v) && v >= min && v <= max

function loadRecords(read) {
  const records = {}
  try {
    const saved = JSON.parse(read() || '{}')
    for (const { id, weight, length } of fishSpecies) {
      const r = saved?.[id]
      if (Number.isSafeInteger(r?.count) && r.count > 0 &&
          inRange(r.weight, weight) && inRange(r.length, length)) {
        records[id] = { count: r.count, weight: r.weight, length: r.length }
      }
    }
  } catch {}
  return records
}

// The room leaderboard uses the same length/mass curve as the rod.
export function fishWeight(species,length) {
  const [l0, l1] = species.length
  const [w0, w1] = species.weight
  const ratio = (length ** 3 - l0 ** 3) / (l1 ** 3 - l0 ** 3)
  return Math.round((w0 + (w1 - w0) * ratio) * 1000) / 1000
}

function chooseFish({ zone, bait, power }, records, random) {
  // For a first lesson even a deep-water spot can attract small shore fish.
  const beginner = !Object.keys(records).length
  const weights = fishSpecies.map((sp) => {
    if (beginner && sp.difficulty > 2) return 0
    const habitat = sp.zone === zone ? 18 : 1
    const food = sp.bait === bait ? 12 : 1
    const range = 1 + (power - 0.5) * (sp.difficulty - 3) * 0.55
    return habitat * food * range * (records[sp.id] ? 1 : 1.6)
  })
  let ticket = random() * weights.reduce((a, b) => a + b)
  const species = fishSpecies[weights.findIndex((w) => (ticket -= w) < 0)]
  const [l0, l1] = species.length
  const [w0, w1] = species.weight
  // Sample length, then interpolate mass by volume. Never roll these
  // independently: long fish cannot weigh as little as a juvenile.
  const length = Math.round((l0 + (l1 - l0) * random() ** (1.48 - power * 0.42)) * 10) / 10
  const weight = fishWeight(species,length)
  return { species, length, weight, percent: Math.round(100 * (weight - w0) / (w1 - w0)) }
}

export function createAngling({
  random = Math.random,
  read = () => localStorage.getItem(key),
  write = (value) => localStorage.setItem(key, value),
} = {}) {
  const records = loadRecords(read)
  const state = { bait: baits[0], zone: zones[0] }
  let reach = 15, fish, strength, wait, probe, burst, dart, side
  function phase(name) {
    state.phase = name
    state.age = 0
  }

  function reset(zone = state.zone, maxDistance = 15) {
    reach = clamp(maxDistance, 4.5, 15)
    phase('ready')
    Object.assign(state, {
      zone: zones.includes(zone) ? zone : zones[0],
      held: false, power: 0, flight: 0, distance: 0, castDistance: 0, lateral: 0,
      dip: 0, window: 0, tension: 0, slack: 0, stamina: 1, surge: false,
      reason: '', fish: null, first: false, record: false,
    })
  }
  reset()

  function select(bait) {
    if (!baits.includes(bait) || !['ready', 'lost'].includes(state.phase)) return false
    state.bait = bait
    return true
  }

  function lose(reason) {
    phase('lost')
    state.reason = reason
    state.surge = false
    state.dip = 0
  }

  function land() {
    phase('caught')
    state.held = false
    state.surge = false
    state.stamina = 0
    state.distance = 1.4
    state.lateral = 0
    const { species: { id }, weight, length } = fish
    const old = records[id]
    state.first = !old
    state.record = !old || weight > old.weight
    records[id] = {
      count: (old?.count ?? 0) + 1,
      weight: state.record ? weight : old.weight,
      length: state.record ? length : old.length,
    }
    try { write(JSON.stringify(records)) } catch {}
  }

  // A reel button-up can arrive after landing. Only the display's explicit
  // release action returns the rod to the ready state.
  function releaseCatch() {
    if (state.phase !== 'caught') return false
    reset(state.zone, reach)
    return true
  }

  function press() {
    if (state.held) return
    switch (state.phase) {
      case 'ready':
      case 'lost':
        reset(state.zone, reach)
        phase('charge')
        break
      case 'wait':
      case 'nibble':
        lose('提竿过早，等浮漂完全没入水中')
        break
      case 'bite':
        phase('fight')
        state.fish = fish
        state.tension = 0.36
        state.dip = 1
        // Predators dash and change direction. Heavier bottom feeders
        // tend to pull steadily in longer runs.
        dart = fish.species.bait === '活虾'
        burst = 1.1 + random() * 0.65
        side = random() < 0.5 ? -1 : 1
        break
      case 'fight':
        break
      default:
        return
    }
    state.held = true
  }

  function release() {
    state.held = false
    if (state.phase !== 'charge') return
    phase('cast')
    state.flight = 0.45 + 0.4 * state.power
    state.castDistance = 4.5 + (reach - 4.5) * state.power
    fish = chooseFish(state, records, random)
    strength = clamp(0.22 * (fish.species.difficulty - 1) + 0.001 * fish.percent + 0.07 * fish.weight / (fish.weight + 4))
    state.window = 1.85 - 0.75 * strength
    wait = 2.58 + 1.85 * random()
    probe = 1.04 + 0.63 * random()
  }

  function fight(dt) {
    const { age, held, stamina } = state
    burst -= dt
    if (burst <= 0) {
      state.surge = !state.surge
      if (state.surge) {
        burst = (0.45 + 0.56 * strength + random() * 0.22) * (dart ? 0.85 : 1)
        side *= -1
      } else burst = (1.3 + random() * 1.05) * (dart ? 0.77 : 1)
    }

    const pull = strength * stamina
    const run = state.surge ? (0.21 + 0.76 * strength) * stamina : 0
    const target = held
      ? 0.54 + 0.25 * pull + 0.04 * Math.sin(age * 5.4) + run
      : 0.025 + run * 0.33
    state.tension += (target - state.tension) * (1 - Math.exp(-dt * (held ? 1.65 : 2.4)))
    state.slack = clamp(state.slack + dt * (state.tension < 0.17 ? 1 / (1.26 - 0.48 * strength) : -2))
    if (state.tension >= 1) {
      state.tension = 1
      return lose('鱼线拉断，鱼冲刺时松开卸力')
    }
    if (state.slack >= 1) return lose('鱼线太松，及时收线保持张力')

    // Resistance exhausts the fish. A loose line lets it escape; a taut
    // line lets it tire itself even while the reel is paying out.
    const load = clamp((state.tension - 0.1) / 0.42)
    const fatigue = (load + run * 0.4) / (1.52 + 14 * strength ** 1.68)
    state.stamina = clamp(stamina - dt * fatigue)
    const gain = held ? 3.4 - 1.6 * pull : 0
    const drift = 1.95 * run + (held ? 0 : 0.31 * pull)
    // The fish must tire before the final lift, even after a short cast.
    const limit = 1.4 + Math.max(0, state.stamina - 0.07) * 1.7
    state.distance = clamp(state.distance + (drift - gain) * dt, limit, reach)
    const swing = side * (0.68 + run) * Math.sin(age * (dart ? 2.5 : 1.55))
    state.lateral += (swing * stamina - state.lateral) * (1 - Math.exp(-dt * 4))
    if (held && state.distance <= 1.4 && state.stamina <= 0.07) land()
  }

  function step(dt) {
    state.age += dt
    const t = state.age
    switch (state.phase) {
      case 'charge':
        state.power = clamp(t / 1.2)
        break
      case 'cast':
        state.distance = state.castDistance * clamp(t / state.flight)
        if (t >= state.flight) phase('wait')
        break
      case 'wait':
        state.dip = 0.04 * (1 + Math.sin(t * 3.5))
        if (t >= wait) phase('nibble')
        break
      case 'nibble':
        state.dip = 0.1 + 0.42 * Math.sin(t * 6) ** 4
        if (t >= probe) {
          state.dip = 1
          phase('bite')
        }
        break
      case 'bite':
        if (t >= state.window) lose('错过咬口，浮漂沉没时立即提竿')
        break
      case 'fight':
        fight(dt)
        break
    }
  }

  function update(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return
    // Limit integration steps even when a slow renderer skips a bite frame.
    const count = Math.ceil(dt * 120)
    for (let i = 0; i < count && state.phase !== 'caught'; i++) step(dt / count)
  }

  return { state, records, reset, select, press, release, releaseCatch, update }
}
