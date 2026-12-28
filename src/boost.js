import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const duration = 8,
  refill = 20,
  capacity = 3
const spots = [
  [-3, 305],
  [-3, 249],
  [-4, 162],
  [-4, 79],
  [11, 220],
  [-19.8, 159],
  [170, -76],
  [278, -42],
  [243, 22],
  [331, 21.7],
  [404, 21.6],
  [189, 263],
  [255, 229],
  [263, 189],
  [146, -290],
  [75, -226],
  [-3, 361],
  [36, 387],
]

// Spend a pack once. Only moving on foot drains its time, so stopping to
// steer or opening the map never wastes a charge.
export function boostStock() {
  let count = 1,
    remaining = 0,
    next = refill
  return {
    activate() {
      if (remaining > 0 || count === 0) return false
      count--
      remaining = duration
      return true
    },
    add() {
      if (count === capacity) return false
      count++
      if (count === capacity) next = refill
      return true
    },
    advance(dt, moving) {
      if (count < capacity) {
        next -= dt
        while (next <= 0 && count < capacity) {
          next += refill
          this.add()
        }
      }
      const running = moving && remaining > 0
      if (running) remaining = Math.max(0, remaining - dt)
      return running
    },
    get count() {
      return count
    },
    get remaining() {
      return remaining
    },
    get next() {
      return next
    },
  }
}

// Shared bevelled lightning medallions with a soft halo in one instanced batch.
function tokens(scene, surfaceHeight, spots) {
  const bolt = new T.Shape()
  bolt.moveTo(0.047, 0.31)
  for (const [x, y] of [
    [-0.184, -0.03],
    [-0.03, -0.03],
    [-0.097, -0.3],
    [0.194, 0.066],
    [0.03, 0.066],
    [0.135, 0.31],
    [0.047, 0.31],
  ])
    bolt.lineTo(x, y)
  const parts = []
  function part(geo, hex, alpha) {
    const g = geo.index ? geo.toNonIndexed() : geo
    const rgb = new T.Color(hex),
      colors = []
    for (let i = 0; i < g.attributes.position.count; i++) colors.push(rgb.r, rgb.g, rgb.b, alpha)
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
    parts.push(g)
  }
  part(new T.CircleGeometry(0.38, 32).translate(0, 0, -0.05), 0x452503, 0.62)
  part(
    new T.ExtrudeGeometry(bolt, {
      depth: 0.047,
      bevelSegments: 2,
      bevelSize: 0.012,
      bevelThickness: 0.012,
    }).translate(0, 0, -0.0235),
    0xffdd65,
    1,
  )
  part(new T.TorusGeometry(0.39, 0.017, 6, 36), 0xffae28, 0.95)
  for (let i = 0; i < 6; i++)
    part(new T.RingGeometry(0.4 + i * 0.026, 0.426 + i * 0.026, 32), 0xffbf33, 0.28 * (1 - i / 6) ** 2)
  const mesh = new T.InstancedMesh(
    mergeGeometries(parts),
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      toneMapped: false,
    }),
    spots.length,
  )
  mesh.name = '闪电加速包'
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  const pickups = spots.map(([x, z]) => ({ x, y: surfaceHeight(x, z) + 0.94, z, ready: 0 }))
  const matrix = new T.Matrix4()
  let clock = 0
  return (dt, pos, enabled, stock) => {
    clock += dt
    let n = 0,
      picked = false
    for (const p of pickups) {
      const dx = pos.x - p.x,
        dz = pos.z - p.z
      const d = dx * dx + dz * dz
      if (p.ready > clock || d > 65 ** 2) continue
      if (enabled && d < 1.65 ** 2 && Math.abs(pos.y + 0.94 - p.y) < 1.25 && stock.add()) {
        p.ready = clock + 30
        picked = true
        continue
      }
      matrix.makeRotationY(Math.atan2(dx, dz) + 0.21 * Math.sin(clock + p.x))
      matrix.setPosition(p.x, p.y + 0.078 * Math.sin(2.6 * clock + p.z), p.z)
      mesh.setMatrixAt(n++, matrix)
    }
    mesh.count = n
    mesh.visible = n > 0
    if (n) mesh.instanceMatrix.needsUpdate = true
    return picked
  }
}

export function createBoost(scene, surfaceHeight, locations = spots) {
  const stock = boostStock()
  const pickups = tokens(scene, surfaceHeight, locations)
  const button = document.createElement('button')
  button.id = 'boost'
  button.className = 'glass'
  button.title = '加速包（X） · 每包冲刺 8 秒，每 20 秒补充一包'
  button.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 20 24"><path fill="currentColor" d="M9 1h7l-5 9h7L4 24l3-11H1Z"/></svg><span></span><kbd>X</kbd>'
  const label = button.querySelector('span')
  button.hidden = true
  document.querySelector('#hud').append(button)
  let available = false,
    message = 0
  function activate() {
    if (!available || !stock.activate()) return false
    message = 0
    return true
  }
  button.onclick = activate
  function update(dt, pos, enabled, moving) {
    available = !!enabled
    button.hidden = !available
    const running = stock.advance(dt, available && !!moving)
    message = pickups(dt, pos, available, stock) ? 1.2 : Math.max(0, message - dt)
    if (!available) return false
    const active = stock.remaining > 0
    const text =
      message > 0
        ? '补给 +1  ·  ' + stock.count + '/3'
        : active
          ? '冲刺 ' + stock.remaining.toFixed(1) + ' s'
          : stock.count
            ? '加速包 ' + stock.count + '/3'
            : '补充 ' + Math.ceil(stock.next) + ' s'
    if (label.textContent !== text) label.textContent = text
    button.classList.toggle('charged', active)
    button.disabled = active || !stock.count
    return running
  }
  return { update, activate }
}
