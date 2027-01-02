// In-game coastal climate. The campus card advances one study day on sleep.
// Clock wraps are independent so an evening walk cannot silently end an exam.
export const fronts = {
  clear: ['晴', 0, 0.14, 0, 0],
  cloud: ['多云', 0, 0.36, 0.7, 0.08],
  drizzle: ['小雨', 0.32, 0.33, 0.69, 0.28],
  rain: ['暴雨', 0.85, 0.66, 0.92, 0.44],
  fog: ['海雾', 0, 0.09, 0.56, 1],
  storm: ['台风', 1, 1, 1, 0.62],
}
const smooth = (a, b, x) => {
  const v = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return v * v * (3 - 2 * v)
}
export const stamp = (h) => [Math.floor(h), Math.floor(h * 60) % 60].map((n) => String(n).padStart(2, '0')).join(':')
const wrap = (x) => ((x % 24) + 24) % 24
export function solar(hour) {
  const h = wrap(hour)
  const night = 1 - smooth(4.8, 6.2, h) + smooth(18.6, 20, h)
  const warm = (1 - night) * Math.max(1 - smooth(6.2, 8.65, h), smooth(16.2, 18.6, h))
  const angle = ((h - 6) * Math.PI) / 12
  return { night, warm, angle, phase: h < 5.5 || h >= 19.3 ? 'night' : h < 7.45 ? 'dawn' : h >= 17.4 ? 'dusk' : 'day' }
}
const forecast = [
  'clear',
  'cloud',
  'drizzle',
  'cloud',
  'clear',
  'fog',
  'clear',
  'cloud',
  'rain',
  'drizzle',
  'clear',
  'storm',
  'rain',
  'cloud',
  'clear',
]
const fields = ['rain', 'wind', 'cloud', 'mist']
export function createIslandTime(saved = {}, options = {}) {
  const h = Number.isFinite(options.hour) ? options.hour : Number.isFinite(saved?.hour) ? saved.hour : 9.5
  const valid = (k) => Object.hasOwn(fronts, k) || k === 'auto'
  const s = {
    hour: wrap(h),
    speed: [0, 1, 3].includes(saved?.speed) ? saved.speed : 1,
    weather: valid(options.weather) ? options.weather : valid(saved?.weather) ? saved.weather : 'auto',
    slot: Number.isInteger(saved?.slot) ? Math.abs(saved.slot) % forecast.length : 0,
    until: 2,
    wetness: Math.max(0, Math.min(1, Number(saved?.wetness) || 0)),
    gust: 0,
    elapsed: 0,
  }
  function sample(dt, instant = false) {
    Object.assign(s, solar(s.hour))
    s.key = s.weather === 'auto' ? forecast[s.slot] : s.weather
    const profile = fronts[s.key]
    for (let i = 0; i < fields.length; i++) {
      const k = fields[i]
      s[k] = instant ? profile[i + 1] : s[k] + (profile[i + 1] - s[k]) * (1 - Math.exp(-dt * 0.95))
    }
    s.gust = s.wind * (0.81 + 0.19 * Math.sin(s.elapsed * 1.46))
    if (instant) s.wetness = Math.max(s.wetness, Math.sqrt(s.rain))
    s.wetness = Math.min(
      1,
      Math.max(0, s.wetness + dt * (s.rain * 0.134 - (1 - s.rain) * (0.006 + 0.003 * (1 - s.night)))),
    )
    s.label = fronts[s.key][0]
    return s
  }
  sample(0, true)
  function advance(dt) {
    if (!(dt > 0 && Number.isFinite(dt))) return s
    s.elapsed += dt
    const hours = (dt * s.speed) / 40
    s.hour = wrap(s.hour + hours)
    if (s.weather === 'auto') {
      s.until -= hours
      while (s.until <= 0) {
        s.slot = (s.slot + 1) % forecast.length
        s.until += 2 + (s.slot % 3) * 0.5
      }
    }
    return sample(dt)
  }
  function set({ hour, weather, speed }) {
    if (Number.isFinite(hour)) s.hour = wrap(hour)
    if (valid(weather)) s.weather = weather
    if ([0, 1, 3].includes(speed)) s.speed = speed
    return sample(0, true)
  }
  function snapshot() {
    const { hour, weather, speed, slot, wetness } = s
    return { hour, weather, speed, slot, wetness }
  }
  return { s, advance, set, snapshot }
}
