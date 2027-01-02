export const routes = [
  ['麦斯威 · 经典拿铁', '图书馆东侧', 47, -9, '教学楼', 236.9, 122, 19],
  ['知味馆 · 海鲜炒饭', '知味馆门前', 43, -64, '宿舍区', 52.3, -272.4, 22],
  ['库迪小站 · 生椰拿铁', '教育超市', 113.66, -298.04, '体育馆', 190, -19, 25],
]
export function courierJob(index) {
  const r = routes[index]
  if (!r) return
  let x,
    z,
    picked = false,
    delivered = false,
    ride = 0,
    t = 0
  const required = Math.hypot(r[5] - r[2], r[6] - r[3]) * 0.64
  const to = () => (picked ? [r[4], r[5], r[6]] : [r[1], r[2], r[3]])
  function tick(dt, p, scooter) {
    if (delivered) return
    const [name, u, v] = to()
    if (picked) {
      t += dt
      if (scooter && x !== undefined) {
        const d = Math.hypot(p.x - x, p.z - z)
        if (d <= dt * 12 + 0.035) ride += d
      }
    }
    x = scooter ? p.x : undefined
    z = scooter ? p.z : undefined
    const dist = Math.hypot(u - p.x, v - p.z)
    if (!scooter || dist > 12 || Math.abs(p.y) > 0.94 || Math.abs(scooter.speed) > 1.65) return
    if (!picked) {
      picked = true
      return '取到' + r[0] + '，送往' + r[4]
    }
    if (ride < required) return
    delivered = true
    const price = r[7] + (t < 95 ? 5 : 0)
    return { price, name }
  }
  return {
    tick,
    to,
    get picked() {
      return picked
    },
    get ride() {
      return ride
    },
    required,
    get time() {
      return t
    },
  }
}
