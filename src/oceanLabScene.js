import * as T from 'three'
import { instrument } from './oceanGear.js'
import { frame, radar, cable } from './oceanGearRig.js'
import { waterColumn, sediment, sounder, currentProfile, depthMarks } from './oceanGearSection.js'

const { lerp, smoothstep } = T.MathUtils
const pi = Math.PI
const vector = (...p) => new T.Vector3(...p)
const submerged = 18

// Label positions stay within the live 3-D viewport, clear of the lesson card.
// They are ordinary sprites, so no extra DOM overlay consumes input.
function callout(scene) {
  if (typeof document === 'undefined') return () => {}
  const canvas = document.createElement('canvas')
  const g = canvas.getContext('2d')
  if (!g) return () => {}
  canvas.width = 512
  canvas.height = 112
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const badge = new T.Sprite(new T.SpriteMaterial({ map, depthTest: false, depthWrite: false, toneMapped: false }))
  const geo = new T.BufferGeometry().setFromPoints([vector(), vector()])
  const line = new T.Line(
    geo,
    new T.LineBasicMaterial({ color: 0x83f7ec, transparent: true, opacity: 0.84, depthWrite: false, depthTest: false }),
  )
  line.frustumCulled = false
  line.renderOrder = 109
  badge.renderOrder = 110
  scene.add(badge, line)
  let prev = ''
  return (camera, txt, anchor, x, y) => {
    badge.visible = line.visible = !!txt
    if (!txt) return
    if (prev !== txt) {
      g.clearRect(0, 0, 512, 112)
      g.fillStyle = '#082536f2'
      g.beginPath()
      g.roundRect(3, 4, 506, 104, 32)
      g.fill()
      g.strokeStyle = '#83f7ec'
      g.lineWidth = 4
      g.stroke()
      g.font = 'bold 54px Microsoft YaHei,sans-serif'
      g.fillStyle = 'white'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(txt, 256, 57, 454)
      map.needsUpdate = true
      prev = txt
    }
    const mobile = camera.aspect < 0.9
    const a = anchor.clone().project(camera)
    const width = (mobile ? 0.295 : Math.min(0.159, 0.206 / camera.aspect)) * 2
    const b = vector(
      (mobile ? 0 : -0.3) + x * (mobile ? 0.61 : 0.408),
      (mobile ? 0.4 : 0) + y * (mobile ? 0.266 : 0.46),
      a.z,
    )
    const end = b.clone()
    end.x += Math.sign(a.x - b.x) * width * 0.46
    end.unproject(camera)
    const unit = b
      .clone()
      .add(vector(width, 0, 0))
      .unproject(camera)
      .distanceTo(b.unproject(camera))
    badge.position.copy(b)
    badge.scale.set(unit, (unit * 112) / 512, 1)
    line.layers.mask = badge.layers.mask = camera.layers.mask
    const p = geo.attributes.position
    p.setXYZ(0, ...anchor.toArray())
    p.setXYZ(1, ...end.toArray())
    p.needsUpdate = true
  }
}

export function createOceanLabScene(scene, boatRoot) {
  const stage = new T.Group()
  stage.name = '水下教学剖面'
  stage.visible = false
  scene.add(stage)
  let id, item, cam, saved, rig, sweep, ping, flow, bed, water, rope, labelA, labelB, rule
  const instruments = new Map()
  function configure() {
    if (water) return
    rig = frame(boatRoot)
    sweep = radar(boatRoot)
    water = waterColumn(stage)
    bed = sediment()
    rule = depthMarks()
    stage.add(bed, rule)
    ping = sounder(stage)
    flow = currentProfile(stage)
    rope = cable(stage, 0.014, 0xc3d0cc)
    labelA = callout(scene)
    labelB = callout(scene)
    labelA()
    labelB()
    stage.traverse((obj) => obj.layers.set(submerged))
  }
  function show(next) {
    if (next === id) return
    if (!['sonar', 'ctd', 'core', 'current'].includes(next)) throw new RangeError('未知实验')
    configure()
    hide()
    id = next
    if (id !== 'sonar') {
      if (!instruments.has(id)) instruments.set(id, instrument(id))
      item = instruments.get(id)
    }
    ping.root.visible = id === 'sonar'
  }
  function hide() {
    if (!id) return
    stage.visible = rig.base.visible = sweep.group.visible = false
    item?.root.removeFromParent()
    labelA()
    labelB()
    if (cam) {
      cam.layers.mask = saved.mask
      cam.near = saved.near
      cam.fov = saved.fov
      cam.view = saved.view
      cam.position.copy(saved.pos)
      cam.quaternion.copy(saved.q)
      cam.updateProjectionMatrix()
      cam.updateMatrixWorld()
    }
    cam = id = item = null
  }
  function lens(camera, under) {
    if (!cam) {
      cam = camera
      saved = {
        mask: cam.layers.mask,
        fov: cam.fov,
        near: cam.near,
        view: cam.view ? { ...cam.view } : null,
        pos: cam.position.clone(),
        q: cam.quaternion.clone(),
      }
    }
    const mobile = camera.aspect < 0.9
    cam.layers.mask = under ? 1 << submerged : saved.mask
    cam.near = 0.012
    cam.fov = 38
    const w = cam.aspect * 1000
    cam.setViewOffset(w, 1000, mobile ? 0 : w * 0.15, mobile ? 200 : 0, w, 1000)
  }
  function look(aim, direction, span, onDeck = false) {
    const ratio = cam.aspect < 0.9 ? 2.04 : Math.max(1, 1.27 / cam.aspect)
    const radius = (ratio * span) / (2 * Math.tan((cam.fov * Math.PI) / 360))
    const eye = direction.normalize().multiplyScalar(radius).add(aim)
    if (onDeck) {
      boatRoot.localToWorld(eye)
      boatRoot.localToWorld(aim)
    }
    cam.position.copy(eye)
    cam.lookAt(aim)
    cam.updateMatrixWorld()
  }
  function update(dt, camera, phase, t, data) {
    if (!id) return
    const deck = phase === 0 || (id === 'ctd' && phase === 3 && t > 0.76)
    lens(camera, !deck)
    stage.visible = !deck
    sweep.group.visible = deck && id === 'sonar'
    rig.base.visible = deck && id !== 'sonar'
    if (item) {
      const parent = deck ? rig.base : stage
      if (item.root.parent !== parent) {
        parent.add(item.root)
        item.root.traverse((o) => o.layers.set(deck ? 0 : submerged))
      }
    }
    labelA()
    labelB()
    if (deck) {
      if (id === 'sonar') {
        sweep.update(t)
        look(vector(0, 7.73, 1.523), vector(-0.85 + t * 0.4, 0.4, 0.6), 5.7, true)
        labelA(cam, '雷达天线', boatRoot.localToWorld(vector(0, 8.19, 1.523)), -1, 0.64)
        return
      }
      const p = phase === 0 ? t : 1 - (t - 0.76) / 0.24
      item.close?.(phase === 3 ? 1 : 0)
      item.fill?.(0, 0)
      const aim = rig.lift(item, p)
      const span =
        phase === 3 ? lerp(3.8, 2.35, smoothstep(t, 0.81, 1)) : 2 * item.height + 1.17 + 1.35 * Math.sin(p * Math.PI)
      look(
        aim,
        vector(0.35 + 0.39 * Math.sin(p * Math.PI), 0.23 + 0.53 * (1 - smoothstep(p, 0, 0.6)), 0.93),
        span,
        true,
      )
      const at = (y) => item.root.localToWorld(vector(0, y, 0))
      const names = { ctd: ['采水瓶阵列', 'CTD 探头'], current: ['吊架', '四个换能器'], core: ['配重块', '取样管'] }
      labelA(cam, names[id][0], at(item.height * 0.8), -1, 0.63)
      labelB(cam, names[id][1], at(item.height * 0.13), 1, -0.55)
      return
    }
    const { depth, bottom, penetration } = data
    rule.visible = id !== 'sonar' && phase === 1
    rule.position.set(id === 'ctd' ? 0.56 : id === 'core' ? 0.72 : 0.196, 0, -0.2)
    const aim = vector(0, 0, 0),
      direction = vector(0.18, 0.055, 1)
    let span
    bed.visible = id === 'sonar' || ((id === 'core' || id === 'ctd') && bottom - depth < 4)
    flow.root.visible = id === 'current' && phase >= 2
    if (item) {
      item.root.position.set(0, -depth, 0)
      item.root.rotation.set(0, 0, 0)
      rope(vector(0, item.height - depth - 0.004, 0), vector(0, 8, 0))
      aim.y = -depth + item.height * 0.5
      bed.position.y = -bottom
    } else rope(vector(0, 8, 0), vector(0, 8.5, 0))
    if (id === 'sonar') {
      const zoom = phase === 1 ? smoothstep(t, 0, 0.79) : 1
      bed.position.y = -2.9
      ping.update(phase, t)
      aim.y = lerp(-0.054, -1.32, zoom)
      direction.set(0.18, -0.37 + 0.5 * zoom, 1)
      span = lerp(1.27, 4.27, zoom)
      look(aim, direction, span)
      labelA(cam, '换能器', vector(0, 0, 0.12), -1, 0.64)
      if (zoom > 0.61)
        labelB(cam, phase === 1 ? '声脉冲' : phase === 2 ? '海底回波' : '海床', vector(0, -2.9, 0), 1, -0.66)
    } else if (id === 'ctd') {
      const close = phase === 1 ? 0 : phase === 2 ? smoothstep(t, 0.67, 0.86) : 1
      const focus = phase === 2 ? smoothstep(t, 0.38, 0.68) : phase === 3 ? 1 - smoothstep(t, 0.02, 0.45) : 0
      item.close(close)
      item.root.rotation.y = phase === 1 ? pi * 0.127 * Math.sin(t * pi) : 0
      aim.y += 0.08 * focus
      aim.z = 0.31 * focus
      span = 2.19 - 0.97 * focus
      direction.set(0.24 - 0.15 * focus, 0.11, 1)
      look(aim, direction, span)
      labelA(cam, close === 1 ? '01 号已闭合' : '01 号采水瓶', vector(0, 0.782 - depth, 0.38), -1, 0.64)
      if (focus < 0.45) labelB(cam, '温盐深传感器', vector(0.188, 0.201 - depth, 0.177), 1, -0.62)
      else labelB(cam, close === 1 ? '8 m 瓶样' : '进水口', vector(0, 0.51 - depth, 0.38), 1, -0.57)
    } else if (id === 'current') {
      const zoom = phase === 1 ? 0 : phase === 2 ? smoothstep(t, 0, 0.73) : 1
      aim.y = -depth + lerp(0.189, -0.671, zoom)
      direction.set(0.21, -0.72 + 0.94 * zoom, 1)
      span = lerp(0.88, 3.16, zoom)
      flow.root.position.copy(item.root.position)
      flow.update(phase, t, data)
      look(aim, direction, span)
      labelA(cam, zoom < 0.35 ? '四束偏角 20°' : 'ADCP', vector(0, 0.032 - depth, 0.067), -1, 0.67)
      if (zoom > 0.62) labelB(cam, phase === 3 ? '向东 090°' : '悬浮颗粒', vector(0.277, -0.74 - depth, 0.07), 1, -0.57)
    } else {
      const lift = phase === 3 ? smoothstep(t, 0.37, 0.93) : 0
      const close = phase === 1 ? 0 : phase === 2 ? smoothstep(t, 0.35, 0.78) : 1
      item.fill(penetration, lift, phase === 3 ? smoothstep(t, 0, 0.14) : 0)
      aim.y = -depth + lerp(1.03, 0.486, close)
      aim.x = 0.11 * lift
      span = lerp(3.37, 1.57, close)
      direction.set(0.23 - 0.17 * close, 0.154 - 0.13 * close, 1)
      look(aim, direction, span)
      if (lift > 0.74) {
        labelA(cam, '样品顶端', vector(0.24, 0.85 - depth, 0), 1, 0.65)
        labelB(cam, '样品底端', vector(0.24, 0.076 - depth, 0), 1, -0.61)
      } else if (phase === 3) {
        labelA(cam, '内衬管', vector(0, 0.71 - depth, 0.056), -1, 0.65)
        labelB(cam, '抓芯瓣收拢', vector(0, 0.03 - depth, 0), 1, -0.75)
      } else {
        labelA(cam, close > 0.55 ? '内衬' : '配重块', vector(0, (close > 0.55 ? 0.704 : 1.74) - depth, 0.056), -1, 0.59)
        labelB(cam, penetration > 0 ? '沉积物' : '切削刃', vector(0, 0.035 - depth, 0.042), 1, -0.6)
      }
    }
    water(dt, cam, aim, span, depth)
  }
  return { show, update, hide }
}
