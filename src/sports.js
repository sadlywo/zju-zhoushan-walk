import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { INNER, LANE, STRAIGHT, TRACK_Y } from './stadium.js'
import { random } from './kit.js'

const PI = Math.PI
const WHITE = 0xf2f3e9,
  METAL = 0x94a3a7,
  BLUE = 0x206583
const PAINT = '#fcf8e9'
const Y = 0.06
const OUTER = INNER + LANE * 8

function circle(ctx, x, y, r, fill = false) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, PI * 2)
  fill ? ctx.fill() : ctx.stroke()
}

function stroke(ctx, x, y, x2, y2) {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x2, y2)
  ctx.stroke()
}

// Use positive-down drawing coordinates, matching the scene's local +z.
function oval(ctx, r) {
  ctx.beginPath()
  ctx.arc(STRAIGHT, 0, r, -PI / 2, PI / 2)
  ctx.arc(-STRAIGHT, 0, r, PI / 2, (3 * PI) / 2)
  ctx.closePath()
}

function paintStadium(ctx) {
  ctx.fillStyle = '#c5c2ae'
  ctx.fillRect(-90, -49, 180, 98)
  for (let i = 8; i > 0; --i) {
    oval(ctx, INNER + i * LANE)
    ctx.fillStyle = i % 2 ? '#b95642' : '#c05a45'
    ctx.fill()
  }
  ctx.save()
  oval(ctx, INNER)
  ctx.clip()
  ctx.fillStyle = '#638e49'
  ctx.fillRect(-80, -37, 160, 74)
  for (let i = -7; i < 7; i++) {
    ctx.fillStyle = i % 2 ? '#5f9147' : '#709f54'
    ctx.fillRect(i * 7.5, -37, 7.54, 74)
  }
  ctx.restore()

  ctx.strokeStyle = ctx.fillStyle = PAINT
  ctx.font = 'bold 0.87px Arial'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let i = 0; i <= 8; i++) {
    const r = INNER + i * LANE
    oval(ctx, r)
    ctx.lineWidth = i === 0 || i === 8 ? 0.14 : 0.068
    ctx.stroke()
    if (i === 8) break
    ctx.save()
    ctx.translate(STRAIGHT - 1.3, r + LANE / 2)
    ctx.rotate(PI / 2)
    ctx.fillText(String(i + 1), 0, 0)
    ctx.restore()
    // Lane starts advance around the curve to compensate for the longer lap.
    ctx.save()
    ctx.translate(STRAIGHT, 0)
    ctx.rotate((-2 * PI * i * LANE) / (r + 0.2))
    stroke(ctx, 0, r, 0, r + LANE)
    ctx.restore()
    for (let tick = -4; tick < 5; tick++) {
      stroke(ctx, tick * 10, r, tick * 10, r + 0.27)
    }
  }
  ctx.lineWidth = 0.12
  stroke(ctx, STRAIGHT, INNER, STRAIGHT, OUTER)
  stroke(ctx, -STRAIGHT, -INNER, -STRAIGHT, -OUTER)
  ctx.strokeRect(-52.5, -34, 105, 68)
  stroke(ctx, 0, -34, 0, 34)
  circle(ctx, 0, 0, 9.15)
  circle(ctx, 0, 0, 0.2, true)
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.scale(side, 1)
    ctx.strokeRect(36, -20.16, 16.5, 40.32)
    ctx.strokeRect(47, -9.16, 5.5, 18.32)
    circle(ctx, 41.5, 0, 0.18, true)
    ctx.beginPath()
    ctx.arc(41.5, 0, 9.15, PI - 0.925, PI + 0.925)
    ctx.stroke()
    for (const z of [-34, 34]) {
      ctx.beginPath()
      ctx.arc(52.5, z, 1, z < 0 ? PI / 2 : PI, z < 0 ? PI : 1.5 * PI)
      ctx.stroke()
    }
    ctx.restore()
  }
}

function parquet(ctx, a, b) {
  const rand = random(406)
  ctx.save()
  ctx.beginPath()
  ctx.rect(-a, -b, 2 * a, 2 * b)
  ctx.clip()
  for (let y = -b; y < b; y += 0.21) {
    for (let x = -a - rand() * 1.8; x < a; x += 1.8) {
      const light = Math.floor(rand() * 24)
      ctx.fillStyle = 'rgb(' + (210 + light) + ',' + (157 + light) + ',' + (94 + light) + ')'
      ctx.fillRect(x, y, 1.79, 0.199)
      ctx.fillStyle = '#fff9d541'
      for (let j = 0; j < 3; j++) ctx.fillRect(x + rand() * 0.8, y + rand() * 0.19, 1, 0.015)
    }
  }
  ctx.restore()
}

function paintCourt(ctx, { kind, indoor }, w, d) {
  const a = w / 2 - 0.56,
    b = d / 2 - 0.44
  const basket = kind === 'basketball',
    tennis = kind === 'tennis'
  ctx.fillStyle = indoor ? '#163d61' : basket ? '#558987' : tennis ? '#47796c' : '#4f9693'
  ctx.fillRect(-w / 2 - 0.1, -d / 2 - 0.1, w + 0.2, d + 0.2)
  ctx.fillStyle = basket ? '#ba654c' : tennis ? '#447798' : '#d48c5d'
  ctx.fillRect(-a, -b, 2 * a, 2 * b)
  if (indoor) parquet(ctx, a, b)
  ctx.strokeStyle = PAINT
  ctx.lineWidth = 0.078
  if (basket) {
    ctx.fillStyle = indoor ? '#155383ea' : '#447d81'
    circle(ctx, 0, 0, 1.8, true)
    circle(ctx, 0, 0, 1.8)
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.scale(side, 1)
      ctx.fillRect(a - 5.8, -2.45, 5.8, 4.9)
      ctx.strokeRect(a - 5.8, -2.45, 5.8, 4.9)
      circle(ctx, a - 5.8, 0, 1.8)
      if (indoor) {
        ctx.beginPath()
        ctx.arc(a - 1.57, 0, 1.25, PI / 2, PI * 1.5)
        ctx.stroke()
        for (const sign of [-1, 1])
          for (const x of [1.75, 2.6, 3.85, 4.7]) stroke(ctx, a - x, sign * 2.45, a - x, sign * 2.67)
      }
      const edge = b - 0.68,
        r = Math.min(6.75, edge + 0.2)
      const theta = Math.asin(edge / r)
      ctx.beginPath()
      ctx.moveTo(a, edge)
      ctx.arc(a - 1.57, 0, r, PI - theta, PI + theta)
      ctx.lineTo(a, -edge)
      ctx.stroke()
      ctx.restore()
    }
  } else if (tennis) {
    for (const side of [-1, 1]) {
      stroke(ctx, -a, side * b * 0.76, a, side * b * 0.76)
      stroke(ctx, side * a * 0.54, -b * 0.76, side * a * 0.54, b * 0.76)
    }
    stroke(ctx, -a * 0.54, 0, a * 0.54, 0)
  } else {
    for (const side of [-3, 3]) stroke(ctx, side, -b, side, b)
  }
  ctx.strokeRect(-a, -b, 2 * a, 2 * b)
  stroke(ctx, 0, -b, 0, b)
  if (indoor) {
    ctx.fillStyle = '#10406c'
    circle(ctx, 0, 0, 1.6, true)
    ctx.fillStyle = '#ffdfa5'
    ctx.textAlign = 'center'
    ctx.font = 'italic bold 1.1px Arial'
    ctx.fillText('ZJU', 0, 0.37)
  }
}

// A single atlas stores all eight playing surfaces, including the track.
function surfaceAtlas(numCourts) {
  const canvas = document.createElement('canvas')
  canvas.width = 3072
  canvas.height = Math.max(2560, 1664 + Math.ceil(numCourts / 4) * 448)
  const ctx = canvas.getContext('2d')
  const planes = []
  let courtIndex = 0

  function add(site, matrix, w, d) {
    const stadium = site.kind === 'soccer'
    const x = stadium ? 1536 : 384 + (courtIndex % 4) * 768
    const z = stadium ? 832 : 1888 + Math.floor(courtIndex++ / 4) * 448
    const scale = stadium ? 16.9 : Math.min(750 / w, 430 / d)
    ctx.save()
    ctx.translate(x, z)
    ctx.scale(scale, scale)
    let geometry
    if (stadium) {
      paintStadium(ctx)
      const shape = new THREE.Shape()
      const r = OUTER + 0.58
      shape.absarc(STRAIGHT, 0, r, -PI / 2, PI / 2, false)
      shape.absarc(-STRAIGHT, 0, r, PI / 2, 1.5 * PI, false)
      geometry = new THREE.ShapeGeometry(shape, 56)
    } else {
      paintCourt(ctx, site, w, d)
      geometry = new THREE.PlaneGeometry(w, d)
    }
    ctx.restore()
    geometry.rotateX(-PI / 2)
    const { position, uv } = geometry.attributes
    for (let i = 0; i < position.count; i++) {
      uv.setXY(
        i,
        (x + position.getX(i) * scale) / canvas.width,
        1 - (z + position.getZ(i) * scale) / canvas.height,
      )
    }
    planes.push(geometry.applyMatrix4(matrix))
  }

  function finish() {
    const grain = document.createElement('canvas')
    grain.width = grain.height = 256
    const brush = grain.getContext('2d')
    const bits = brush.createImageData(256, 256)
    let seed = 314159
    for (let i = 0; i < bits.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const v = seed >>> 24
      bits.data[i] = bits.data[i + 1] = bits.data[i + 2] = v
      bits.data[i + 3] = 26
    }
    brush.putImageData(bits, 0, 0)
    ctx.fillStyle = ctx.createPattern(grain, 'repeat')
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    const mesh = new THREE.Mesh(
      mergeGeometries(planes),
      new THREE.MeshStandardMaterial({ map, roughness: 1 }),
    )
    mesh.name = '田径场与球场'
    mesh.receiveShadow = true
    return mesh
  }
  return { add, finish }
}

export function createSports(scene, sports, colliders, trackHeight = TRACK_Y) {
  if (!sports.length) return
  const floors = surfaceAtlas(sports.filter(s => s.kind !== 'soccer').length),
    hardware = [],
    nets = []
  const vec = (x, y, z) => new THREE.Vector3(x, y, z)
  const up = vec(0, 1, 0)
  const box = new THREE.BoxGeometry()
  const pole = new THREE.CylinderGeometry(1, 1, 1, 8)
  const rim = new THREE.TorusGeometry(0.225, 0.019, 6, 24).rotateX(PI / 2)

  for (const site of sports) {
    const w = Math.max(site.w, site.d),
      d = Math.min(site.w, site.d)
    const rot = site.angle + (site.w < site.d ? PI / 2 : 0)
    const floorY = site.kind === 'soccer' ? trackHeight : site.floor ?? Y
    const matrix = new THREE.Matrix4().makeRotationY(rot).setPosition(site.x, floorY, site.z)
    floors.add(site, matrix, w, d)

    function block(x, z, width, depth) {
      const p = vec(x, 0, z).applyMatrix4(matrix)
      colliders.push({ x: p.x, z: p.z, w: width, d: depth, rot })
    }

    function solid(geometry, color) {
      const colors = new Float32Array(geometry.attributes.position.count * 3)
      const tint = new THREE.Color(color)
      for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
      hardware.push(geometry.applyMatrix4(matrix))
    }

    function cuboid(x, y, z, width, height, depth, color) {
      solid(box.clone().scale(width, height, depth).translate(x, y, z), color)
    }

    function bar(a, b, radius, color = WHITE) {
      const dir = b.clone().sub(a)
      const mid = a.clone().lerp(b, 0.5)
      const tube = pole.clone().scale(radius, dir.length(), radius)
      tube.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir.normalize()))
      solid(tube.translate(mid.x, mid.y, mid.z), color)
    }

    function grid(x, y, z, width, height, angle, tilt = 0) {
      const g = new THREE.PlaneGeometry(width, height)
      const uv = g.attributes.uv
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, (uv.getX(i) * width) / 0.115, (uv.getY(i) * height) / 0.115)
      }
      nets.push(g.rotateX(tilt).rotateY(angle).translate(x, y, z).applyMatrix4(matrix))
    }

    if (site.kind === 'soccer') {
      for (const sign of [-1, 1]) {
        const x = sign * 52.5,
          back = 54.5 * sign
        for (const z of [-3.66, 3.66]) {
          bar(vec(x, 0, z), vec(x, 2.44, z), 0.062)
          bar(vec(back, 0, z), vec(back, 2.44, z), 0.037)
          bar(vec(x, 2.44, z), vec(back, 2.44, z), 0.037)
          grid(x + sign, 1.22, z, 2, 2.44, 0)
          block(x + sign, z, 2.1, 0.12)
        }
        bar(vec(x, 2.44, -3.66), vec(x, 2.44, 3.66), 0.062)
        bar(vec(back, 2.44, -3.66), vec(back, 2.44, 3.66), 0.037)
        grid(back, 1.22, 0, 7.32, 2.44, PI / 2)
        grid(x + sign, 2.44, 0, 2, 7.32, 0, PI / 2)
        block(back, 0, 0.12, 7.32)
        for (const end of [-1, 1]) {
          const z = 34 * end
          bar(vec(x, 0, z), vec(x, 1.5, z), 0.025)
          cuboid(x + 0.19, 1.36, z, 0.38, 0.27, 0.018, 0xe7a133)

          const px = 50 * sign,
            pz = 48 * end
          cuboid(px, 0.37, pz, 0.84, 0.82, 0.84, 0xaab1b1)
          bar(vec(px, 0.76, pz), vec(px, 17, pz), 0.14, METAL)
          cuboid(px, 17.6, pz, 3.85, 1.68, 0.19, 0x4a555a)
          for (let m = -2; m <= 2; m++) {
            for (const row of [-0.39, 0.39]) {
              cuboid(px + m * 0.74, 17.6 + row, pz - 0.16 * end, 0.62, 0.63, 0.18, WHITE)
            }
          }
          block(px, pz, 0.84, 0.84)
        }
      }
    } else if (site.kind === 'basketball') {
      for (const side of [-1, 1]) {
        const x = side * (w / 2 - 0.25),
          board = x - side * 1.46
        cuboid(x, 0.18, 0, 0.62, 0.46, 0.85, 0x275766)
        bar(vec(x, 0.3, 0), vec(x, 3.2, 0), 0.101, BLUE)
        bar(vec(x, 2.2, 0), vec(board, 3.2, 0), 0.075, BLUE)
        bar(vec(x, 3.2, 0), vec(board, 3.2, 0), 0.08, BLUE)
        cuboid(board, 3.43, 0, 0.078, 1.05, 1.8, site.indoor ? 0xcddce5 : WHITE)
        if (site.indoor) {
          cuboid(x, 1, 0, 0.44, 1.28, 0.64, 0x204164)
          cuboid(x, 1.65, 0, 0.446, 0.08, 0.646, 0xf8ba54)
          cuboid(board, 2.912, 0, 0.106, 0.085, 1.85, BLUE)
          for (const s of [-1, 1]) {
            cuboid(board, 3.43, 0.9 * s, 0.091, 1.05, 0.044, WHITE)
            cuboid(board, 3.43 + 0.515 * s, 0, 0.091, 0.04, 1.8, WHITE)
            bar(vec(x, 2.92, 0), vec(board, 3.72, 0.67 * s), 0.043, BLUE)
          }
        }
        for (const v of [-1, 1]) {
          cuboid(board - side * 0.044, 3.28, v * 0.29, 0.012, 0.45, 0.042, 0xd9532a)
          cuboid(board - side * 0.044, 3.28 + v * 0.21, 0, 0.012, 0.04, 0.62, 0xd9532a)
        }
        const hoop = board - side * 0.37
        cuboid(board - side * 0.1, 3.05, 0, 0.16, 0.042, 0.08, 0xd9532a)
        solid(rim.clone().translate(hoop, 3.05, 0), 0xd9532a)
        for (let i = 0; i < 10; i++) {
          const a = (2 * PI * i) / 10
          bar(
            vec(hoop + 0.225 * Math.cos(a), 3.05, 0.225 * Math.sin(a)),
            vec(hoop + 0.13 * Math.cos(a + 0.28), 2.67, 0.13 * Math.sin(a + 0.28)),
            0.007,
          )
        }
        block(x, 0, 0.62, 0.85)
      }
    } else {
      const tennis = site.kind === 'tennis'
      const height = tennis ? 1 : 2.43
      for (const z of [-d / 2, d / 2]) {
        bar(vec(0, -Y, z), vec(0, height + 0.12, z), 0.057, BLUE)
      }
      grid(0, height - 0.48, 0, d, 0.94, PI / 2)
      cuboid(0, height, 0, 0.046, 0.071, d, WHITE)
      block(0, 0, 0.13, d)
    }
  }

  scene.add(floors.finish())
  const equipment = new THREE.Mesh(
    mergeGeometries(hardware),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.71 }),
  )
  equipment.name = '体育器材与看台'
  equipment.castShadow = equipment.receiveShadow = true
  scene.add(equipment)
  if (!nets.length) return
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = 'black'
  ctx.fillRect(0, 0, 64, 64)
  ctx.strokeStyle = 'white'
  ctx.lineWidth = 3.5
  ctx.strokeRect(0, 0, 64, 64)
  const map = new THREE.CanvasTexture(canvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 4
  const net = new THREE.Mesh(
    mergeGeometries(nets),
    new THREE.MeshStandardMaterial({
      alphaMap: map,
      color: 0xf6f6f0,
      side: THREE.DoubleSide,
      alphaTest: 0.11,
      roughness: 1,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
    }),
  )
  net.name = '球网'
  scene.add(net)
}
