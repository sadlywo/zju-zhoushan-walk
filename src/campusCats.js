import * as T from 'three'
import { petControls } from './catCare.js'
import { breeds, builds, coats } from './catModel.js'
import { pointAt } from './rooms.js'
import { glyph, kitten } from './lifeIcons.js'

const { sin, cos, atan2, hypot, PI } = Math
const wander = ['student', 'office', 'engineering', 'canteen', 'teaching', 'medical', 'science', 'history']
export const catList = [
  ['金桔', 0, 0, 'market', 0],
  ['拿铁', 2, 4, 'market', -1],
  ['墨点', 0, 2, 'market', 1],
  ['阿浪', 3, 1, 'dorm', 1],
  ['年糕', 1, 3, 'dorm', -1],
  ['云朵', 1, 1, 'dorm2', 0],
  ['麦芽', 0, 0, 'dorm3', 0],
  ['小满', 0, 3, 'dorm4', -1],
  ['胡椒', 2, 4, 'dorm4', 1],
  ['教授', 1, 2, 'teaching', -1],
  ['岛岛', 3, 0],
  ['浮标', 0, 1],
].map(([name, breed, coat, kind, lane]) => ({ id: name, name, breed, coat, kind, lane }))

// Keep each patrol inside the covered, traffic-free part of a porch. Adjacent
// lanes do not intersect, and a cat being approached will wait for the player.
export function placeCat(spec, entry, lane) {
  const centre = lane * 2.83
  const depth = lane ? 2.08 : 2.98
  const [x, z] = pointAt(entry, centre, depth)
  // Both the shop apron and covered entrances sit 12 mm below the tiles.
  return { ...spec, entry, lane, centre, depth, x, y: entry.base - 0.012, z }
}

export function createColony(scene, entries, make, random = Math.random) {
  const byKind = new Map(entries.map((e) => [e.kind, e]))
  function place(cat) {
    const candidates = wander.filter((k) => k !== cat.entry?.kind)
    const site = byKind.get(cat.kind ?? candidates[Math.floor(random() * candidates.length)])
    const lane = cat.lane ?? (cat.name === '浮标' ? 1 : 0)
    Object.assign(cat, placeCat(cat, site, lane))
    cat.untilMove = 90 + random() * 120
    cat.goal = null
    cat.pace = 0
    cat.timer = 1 + random() * 3
    cat.angle = site.rot + PI
    cat.root.position.set(cat.x, cat.y, cat.z)
    cat.root.rotation.y = cat.angle
  }
  // Draw once per visit, without replacement in groups of three. The
  // market always shows all builds, and roaming cats keep theirs on a move.
  const pool = []
  const cats = catList.map((spec) => {
    if (!pool.length) pool.push(...builds.keys())
    const [build] = pool.splice(Math.floor(random() * pool.length), 1)
    const cat = { ...spec, build, ...make(spec.breed, spec.coat, build), pace: 0 }
    cat.root.name = '校园猫 · ' + spec.name
    scene.add(cat.root)
    place(cat)
    return cat
  })
  function update(dt, pos, outside, selected, intensity) {
    let nearest = null,
      closest = 2.8
    for (const cat of cats) {
      const p = cat.root.position
      const d = hypot(p.x - pos.x, p.z - pos.z)
      // Roaming cats reappear elsewhere only when both porches are out of view.
      if (!cat.kind && !selected && (cat.untilMove -= dt) < 0 && d > 65) {
        const prev = cat.entry
        place(cat)
        if (hypot(cat.x - pos.x, cat.z - pos.z) < 65) {
          const original = placeCat(cat, prev, cat.lane)
          Object.assign(cat, original)
          p.set(cat.x, cat.y, cat.z)
        }
      }
      cat.root.visible = d < 52
      if (!cat.root.visible) continue
      if (selected === cat) {
        cat.animate(dt, 0, intensity)
        continue
      }
      let angle = cat.angle,
        pace = 0
      if (outside && d < 4.4 && Math.abs(pos.y - p.y) < 0.8) {
        angle = atan2(p.x - pos.x, p.z - pos.z)
        if (d < closest) {
          nearest = cat
          closest = d
        }
      } else {
        cat.timer -= dt
        if (cat.timer < 0) {
          const dest = pointAt(
            cat.entry,
            cat.centre + (random() - 0.5) * 1.82,
            cat.depth + (random() - 0.5) * 1.15,
          )
          cat.goal = dest
          cat.timer = 4 + random() * 7
        }
        if (cat.goal) {
          const dx = cat.goal[0] - p.x,
            dz = cat.goal[1] - p.z
          const distance = hypot(dx, dz)
          angle = atan2(-dx, -dz)
          if (distance < 0.038) cat.goal = null
          else if (cos(angle - cat.angle) > 0.85) {
            pace = 0.68
            const s = Math.min(1, (0.42 * dt) / distance)
            p.x += s * dx
            p.z += s * dz
          }
        }
      }
      cat.angle += atan2(sin(angle - cat.angle), cos(angle - cat.angle)) * (1 - Math.exp(-6 * dt))
      cat.root.rotation.y = cat.angle
      cat.pace = T.MathUtils.damp(cat.pace, pace, 8, dt)
      cat.animate(dt, cat.pace, 0)
    }
    return nearest
  }
  return { cats, update }
}

// Model the wrist and the four bent fingers in the cat's local frame. The
// whole stroke stays anchored to the head regardless of the approach angle.
function pettingHand() {
  const hand = new T.Group()
  const skin = new T.MeshStandardMaterial({ color: 0xeab195, roughness: 0.78 })
  const nail = new T.MeshStandardMaterial({ color: 0xf2c2ae, roughness: 0.52 })
  const sleeve = new T.MeshStandardMaterial({ color: 0x2c5266 })
  const sphere = new T.SphereGeometry(1, 20, 14)
  function part(x, y, z, w, h, d, tilt = 0, mat = skin) {
    const mesh = new T.Mesh(sphere, mat)
    mesh.scale.set(w, h, d)
    mesh.position.set(x, y, z)
    mesh.rotation.z = tilt
    hand.add(mesh)
    return mesh
  }
  part(-0.067, 0.009, 0, 0.071, 0.024, 0.046, -0.22)
  part(-0.158, 0.038, 0, 0.087, 0.029, 0.033, -0.32)
  part(-0.31, 0.088, 0, 0.179, 0.047, 0.047, -0.32, sleeve)
  part(-0.171, 0.043, 0, 0.023, 0.04, 0.04, -0.32, sleeve)
  for (let i = 0; i < 4; i++) {
    const z = -0.029 + i * 0.019,
      len = [0.058, 0.071, 0.066, 0.05][i]
    part(-0.003, 0, z, 0.039, 0.011, 0.011, -0.13)
    part(len - 0.03, -0.011, z, 0.028, 0.009, 0.009, -0.46)
    part(len - 0.014, -0.013, z, 0.008, 0.004, 0.006, -0.49, nail)
  }
  part(-0.063, -0.01, -0.038, 0.034, 0.015, 0.017, -0.12)
  part(-0.031, -0.016, -0.053, 0.024, 0.012, 0.012, -0.2)
  hand.visible = false
  return hand
}

// A quiet, breath-modulated low rumble. No recording or background track.
function purr() {
  try {
    const ctx = new AudioContext()
    const gain = ctx.createGain()
    const motor = ctx.createOscillator()
    motor.frequency.value = 26
    motor.type = 'triangle'
    gain.gain.value = 0
    motor.connect(gain).connect(ctx.destination)
    motor.start()
    return {
      level(t, amount) {
        gain.gain.setTargetAtTime(amount * (0.12 + 0.048 * sin(4 * t)), ctx.currentTime, 0.07)
      },
      stop() {
        gain.gain.setTargetAtTime(0, ctx.currentTime, 0.035)
        motor.stop(ctx.currentTime + 0.2)
        motor.onended = () => ctx.close()
      },
    }
  } catch {
    return null
  }
}

export function createPetView(scene, camera, hud, save, onPet, care) {
  const view = document.createElement('section')
  view.id = 'petView'
  view.hidden = true
  view.innerHTML = `<div class="pet-title"><span></span><div><b></b><small></small></div></div>
    <button class="pet-exit">${glyph('close')}离开</button>
    <div class="pet-reply" aria-live="polite" style="text-align:center"><div></div>
      <small hidden style="color:#ffe1a4;font-size:12px;line-height:1.8"></small>
    </div>
    <div class="pet-controls"><span>按住或在猫身上滑动</span>
    <button class="pet-touch">${glyph('paw')}撸猫 <kbd>E</kbd></button></div>`
  document.body.append(view)
  const reply = view.querySelector('.pet-reply div')
  const progress = view.querySelector('.pet-reply small')
  let hideAt
  const hand = pettingHand()
  const light = new T.PointLight(0xffe6d4, 0, 1.8)
  scene.add(light)
  let cat = null,
    sound,
    held,
    touch,
    time,
    amount,
    zoom,
    phase,
    oldFov,
    oldNear
  const point = new T.Vector3()
  const aim = new T.Vector3()
  function response() {
    const n = save.bonds[cat.id]
    const words = [
      '它凑过来闻了闻你',
      '它轻轻蹭了蹭你的手',
      '它眯起了眼睛',
      '它开始打呼噜了',
      '它认出你了',
      '你们是老朋友啦',
    ]
    reply.innerHTML =
      '<b aria-label="亲密度 ' +
      n +
      ' / 5">' +
      '♥'.repeat(n) +
      '<em>' +
      '♡'.repeat(5 - n) +
      '</em></b>' +
      words[n]
  }
  const careUI=petControls(view,care,save,view.querySelector('.pet-title b'),response)
  function open(target) {
    cat = target
    careUI.show(cat)
    cat.portrait?.(true)
    progress.hidden = true
    hideAt = 0
    held = false
    touch = 1.26
    time = amount = phase = 0
    zoom = 1
    oldFov = camera.fov
    oldNear = camera.near
    cat.root.add(hand)
    hud.inert = true
    hud.classList.add('petting')
    view.hidden = false
    view.querySelector('.pet-title span').innerHTML = kitten(cat.coat)
    view.querySelector('.pet-title b').textContent = cat.name + ' · ' + builds[cat.build]
    view.querySelector('.pet-title small').textContent = breeds[cat.breed] + ' · ' + coats[cat.coat]
    response()
    sound = purr()
  }
  function close() {
    if (!cat) return
    careUI.hide()
    cat.portrait?.(false)
    cat = null
    sound?.stop()
    light.intensity = 0
    hand.removeFromParent()
    camera.fov = oldFov
    camera.near = oldNear
    camera.updateProjectionMatrix()
    view.hidden = true
    hud.classList.remove('petting')
    hud.inert = false
  }
  view.querySelector('.pet-exit').onclick = close
  function press() {
    held = true
    touch = Math.max(touch, 0.94)
  }
  view.onpointerdown = (e) => {
    if (e.target.closest('.pet-exit,.careControls')) return
    view.setPointerCapture(e.pointerId)
    press()
  }
  view.onlostpointercapture =
    view.onpointercancel =
    view.onpointerup =
      () => {
        held = false
      }
  window.addEventListener('blur', () => {
    held = false
  })
  window.addEventListener('keydown', (e) => {
    if (!cat) return
    if (e.code === 'Escape') close()
    if (e.code === 'KeyE' || e.code === 'Space') {
      e.preventDefault()
      if (!e.repeat) press()
    }
  })
  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyE' || e.code === 'Space') held = false
  })
  function frame(dt) {
    if (!cat) return
    time += dt
    careUI.update(dt)
    if (time >= hideAt) progress.hidden = true
    touch -= dt
    const stroking = held || touch > 0
    amount = T.MathUtils.damp(amount, stroking ? 1 : 0, 7, dt)
    sound?.level(time, amount)
    if (stroking) {
      phase += dt
      if (phase >= 0.86) {
        phase -= 0.86
        save.pet(cat.id)
        const status = onPet?.(cat.id, save.bonds[cat.id])
        if (status) {
          progress.textContent = status
          progress.hidden = false
          hideAt = time + 2.8
        }
        response()
      }
    }
    hand.visible = amount > 0.025
    // Trace from the forehead to the nape, lifting fingers on the return.
    const sweep = (phase * 2 * PI) / 0.86
    hand.scale.setScalar(0.84)
    hand.position.set(
      -0.14 * (1 - amount) - 0.014 + 0.014 * sin(time * 4.77),
      0.378 +
        [0, 0.004, 0.009, 0.019][cat.breed] +
        0.17 * (1 - amount) +
        0.033 * Math.max(0, -sin(sweep)),
      -0.193 - 0.055 * cos(sweep),
    )
    hand.rotation.y = -0.16 + 0.09 * cos(time * 6)
    hand.rotation.z = -0.19 + 0.12 * sin(time * 6)
    const portrait = camera.aspect < 0.9
    cat.root.updateMatrixWorld(true)
    const a = cat.root.matrixWorld
    // Ease out to a three-quarter view between strokes so the belly and
    // waist are in frame. Return to the face while nuzzling the hand.
    zoom = T.MathUtils.damp(zoom, stroking ? 1 : 0, 3.8, dt)
    const { lerp } = T.MathUtils
    point
      .set(
        lerp(portrait ? 0.54 : 0.65, 0.18, zoom),
        lerp(0.434, 0.386, zoom),
        portrait ? lerp(-0.91, -0.84, zoom) : lerp(-0.73, -0.67, zoom),
      )
      .applyMatrix4(a)
    aim.set(0, lerp(0.201, 0.287, zoom), lerp(-0.078, -0.195, zoom)).applyMatrix4(a)
    camera.position.copy(point)
    camera.lookAt(aim)
    camera.near = 0.026
    camera.fov = portrait ? 54 : 43
    camera.updateProjectionMatrix()
    light.position.copy(point)
    light.position.y += 0.15
    light.intensity = 0.38
  }
  return {
    open,
    close,
    frame,
    get cat() {
      return cat
    },
    get amount() {
      return amount
    },
  }
}
