import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { dress } from './appearance.js'
import { createGesture } from './gestures.js'
import { meanStudy } from './degree.js'
import './commencement.css'
const pi = Math.PI,
  ease = (x) => x * x * (3 - 2 * x),
  sat = (x) => Math.max(0, Math.min(1, x))
export function ceremony({ scene, camera, walker, student, career, onExit }) {
  let stage,
    player,
    faculty,
    people = [],
    phase = 0,
    t = 0,
    elapsed = 0,
    root,
    cap,
    scroll,
    confetti,
    cloth,
    fov
  const resources = new Set()
  const keep = (x) => {
    resources.add(x)
    return x
  }
  const panel = document.createElement('section')
  panel.id = 'graduating'
  panel.hidden = true
  panel.innerHTML =
    '<div><small>浙江大学 · 舟山校区</small><b></b><span></span><button data-grad="progress"></button><button data-grad="leave">离开</button></div>'
  document.body.append(panel)
  const add = (parent, g, m, x, y, z) => {
    const part = new T.Mesh(keep(g), m.isMaterial ? m : keep(new T.MeshStandardMaterial({ color: m })))
    parent.add(part)
    part.position.set(x, y, z)
    part.castShadow = true
    part.receiveShadow = true
    return part
  }
  const block = (parent, c, x, y, z, w, h, d) => add(parent, new T.BoxGeometry(w, h, d), c, x, y, z)
  function sign(text, color, w, h, px) {
    const canvas = document.createElement('canvas')
    canvas.width = 2048
    canvas.height = 256
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = color
    ctx.font = '600 ' + px + 'px "Microsoft YaHei",sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, 1024, 130, 1900)
    const map = keep(new T.CanvasTexture(canvas))
    map.colorSpace = T.SRGBColorSpace
    return add(
      stage,
      new T.PlaneGeometry(w, h),
      keep(new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })),
      0,
      0,
      -1.51,
    )
  }
  function person(x, z, style, angle = 0) {
    const actor = clone(walker.root)
    const user = style === -1
    actor.visible = true
    if (!user) dress(actor, style % 3, { face: style % 5, look: style % 3, build: style % 3, pack: false, npc: true })
    actor.position.set(0, 0, 0)
    actor.rotation.set(0, 0, 0)
    actor.getObjectByName('Daypack')?.removeFromParent()
    const group = new T.Group()
    stage.add(group)
    group.add(actor)
    group.position.set(x, 0.23, z)
    group.rotation.y = angle
    const mixer = new T.AnimationMixer(actor)
    const idle = mixer.clipAction(walker.clips.idle).play()
    const walk = mixer.clipAction(walker.clips.walk).play()
    walk.setEffectiveWeight(0)
    idle.time = Math.random()
    const gesture = createGesture(actor)
    const body = new T.Group()
    group.add(body)
    // Fold depth increases towards the loose hem.
    const robe = new T.CylinderGeometry(0.221, 0.352, 1.006, 96, 12)
    const points = robe.attributes.position
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i),
        z = points.getZ(i),
        y = points.getY(i)
      const f = 1 + (0.503 - y) * 0.036 * Math.cos(Math.atan2(x, z) * 18)
      points.setXYZ(i, x * f, y, z * f)
    }
    robe.computeVertexNormals()
    const gown = add(body, robe, cloth, 0, 1.012, 0)
    gown.scale.z = 0.675
    const sleeves = []
    const vertical = new T.Vector3(0, 1, 0)
    for (const side of ['_L', '_R']) {
      const arm = actor.getObjectByName('upperarm' + side),
        elbow = actor.getObjectByName('forearm' + side)
      const wrist = actor.getObjectByName('hand' + side)
      for (const [a, b, r] of [
        [arm, elbow, 0.109],
        [elbow, wrist, 0.092],
      ]) {
        if (!a || !b) continue
        const fabric = add(group, new T.CylinderGeometry(r, r + 0.012, 1, 16), cloth, 0, 0, 0)
        const trim = add(fabric, new T.CylinderGeometry(r + 0.012, r + 0.013, 0.044, 16), 0xc8a560, 0, -0.39, 0)
        trim.visible = a === elbow
        const from = new T.Vector3(),
          to = new T.Vector3(),
          delta = new T.Vector3()
        sleeves.push(() => {
          group.worldToLocal(a.getWorldPosition(from))
          group.worldToLocal(b.getWorldPosition(to))
          delta.subVectors(from, to)
          fabric.position.lerpVectors(from, to, a === arm ? 0.5 : 0.42)
          fabric.scale.y = delta.length() * (a === arm ? 1.27 : 0.97)
          fabric.quaternion.setFromUnitVectors(vertical, delta.normalize())
        })
      }
    }
    for (const s of [-1, 1]) {
      block(body, style === 3 ? 0xae2a40 : 0x2a8a98, s * 0.102, 1.321, 0.18, 0.09, 0.455, 0.03).rotation.z = -s * 0.39
      block(body, 0xf3c977, s * 0.159, 1.326, 0.186, 0.014, 0.45, 0.032).rotation.z = -s * 0.39
    }
    const head = actor.getObjectByName('head'),
      hat = new T.Group()
    group.add(hat)
    add(hat, new T.CylinderGeometry(0.145, 0.129, 0.09, 22), cloth, 0, -0.04, 0)
    block(hat, 0x131d2c, 0, 0, 0, 0.348, 0.027, 0.348).rotation.y = 0.785
    const tassel = new T.Group()
    hat.add(tassel)
    block(tassel, 0xeabe58, 0.106, 0.02, 0, 0.226, 0.011, 0.009)
    add(tassel, new T.CylinderGeometry(0.005, 0.008, 0.165, 10), 0xeabe58, 0.22, -0.058, 0)
    add(tassel, new T.CylinderGeometry(0.008, 0.02, 0.065, 12), 0xe19237, 0.22, -0.154, 0)
    const p = new T.Vector3()
    const entry = {
      group,
      tassel,
      hand: actor.getObjectByName('hand_R'),
      update(dt, walkWeight, wave = 0, hold = 0) {
        gesture.reset()
        walk.setEffectiveWeight(walkWeight)
        idle.setEffectiveWeight(1 - walkWeight)
        mixer.update(dt)
        if (wave) gesture.apply('wave', wave)
        if (hold > 0) gesture.apply('diploma', hold)
        for (const updateSleeve of sleeves) updateSleeve()
        head.getWorldPosition(p)
        group.worldToLocal(p)
        hat.position.copy(p)
        hat.position.y += 0.209
        body.position.y = Math.sin(idle.time * 3) * 0.006
        body.rotation.x = 0.015 * walkWeight * Math.sin(walk.time * 8)
      },
    }
    people.push(entry)
    return entry
  }
  function create() {
    stage = new T.Group()
    scene.add(stage)
    stage.position.copy(root)
    stage.rotation.y = pi / 2
    cloth = keep(new T.MeshStandardMaterial({ color: 0x172a3c, roughness: 0.81 }))
    block(stage, 0x123544, 0, 0.105, 0, 11, 0.21, 4.3)
    block(stage, 0xd1a448, 0, 0.129, 2.15, 11, 0.032, 0.01)
    block(stage, 0x994049, 0, 0.216, 0.37, 7.3, 0.026, 2.65)
    block(stage, 0x13425b, 0, 1.66, -1.65, 9.95, 3.1, 0.16)
    for (const x of [-4.84, 4.84]) block(stage, 0xe9c580, x, 1.66, -1.54, 0.029, 3.03, 0.04)
    for (let i = 0; i < 15; i++)
      block(stage, 0x1d5363, -4.7 + i * 0.67, 0.865, -1.539, 0.4, 1.29 + 0.17 * Math.sin(i), 0.06)
    for (const y of [2.21, 3.12]) block(stage, 0xe9bd69, 0, y, -1.54, 9.72, 0.024, 0.02)
    sign('浙 江 大 学　·　舟 山 校 区　 毕 业 典 礼', '#fff0cc', 7.3, 0.82, 118).position.y = 2.72
    sign('求  是   ·   创  新', '#f6d999', 5.9, 0.66, 83).position.y = 2.36
    for (const x of [-4.3, 4.3]) {
      for (let j = 0; j < 5; j++)
        add(stage, new T.CylinderGeometry(0.18, 0.13, 0.59 + j * 0.172, 16), 0xb9914f, x + (j - 2) * 0.14, 0.6, -0.44)
      for (let j = 0; j < 26; j++)
        add(
          stage,
          new T.IcosahedronGeometry(0.115, 1),
          [0xecaa59, 0xfaecd1, 0xce6261][j % 3],
          x + 0.44 * Math.sin(j * 24),
          1.18 + 0.17 * Math.cos(j * 2.6),
          -0.35 + 0.23 * Math.cos(j),
        )
    }
    faculty = person(1.02, 0.35, 3, -0.49)
    person(-2.18, -0.82, 1, 0.23)
    person(2.18, -0.82, 0, -0.23)
    person(-3.15, -0.71, 2, 0.3)
    person(3.15, -0.71, 4, -0.3)
    player = person(-3.58, 0.66, -1, 1.55)
    cap = player.tassel
    scroll = new T.Group()
    stage.add(scroll)
    add(scroll, new T.CylinderGeometry(0.033, 0.033, 0.38, 20), 0xffeccc, 0, 0, 0)
    add(scroll, new T.CylinderGeometry(0.037, 0.037, 0.056, 20), 0xbc3c48, 0, 0, 0)
    scroll.rotation.z = pi * 0.33
    const shade = keep(new T.MeshBasicMaterial({ side: T.DoubleSide }))
    confetti = new T.InstancedMesh(keep(new T.PlaneGeometry(0.045, 0.076)), shade, 208)
    for (let i = 0; i < 208; i++) confetti.setColorAt(i, new T.Color([0xf1af45, 0x5addbf, 0xdc5878, 0xeee8c5][i % 4]))
    confetti.frustumCulled = false
    stage.add(confetti)
  }
  const obj = new T.Object3D(),
    eye = new T.Vector3(),
    center = new T.Vector3()
  function update(dt) {
    if (!stage) return
    elapsed += dt
    t += dt
    const arriving = phase === 0,
      progress = arriving ? sat(t / 2.55) : 1
    const pose = phase === 1 ? ease(sat(t / 1.45)) : phase > 1 ? 1 : 0
    player.group.position.x = -3.58 + 3.53 * progress
    player.group.rotation.y = 1.55 - 0.56 * ease(sat(progress * 8 - 7)) - 0.99 * pose
    cap.rotation.y = pose * pi
    const applause = phase > 1 ? elapsed % 2.6 : 0
    for (const [i, a] of people.entries()) {
      const hold = a === player ? sat(pose * 2) : a === faculty ? sat(2 - 2 * pose) : 0
      a.update(
        dt,
        a === player && progress < 1 ? 1 : 0,
        a === player || a === faculty ? 0 : applause ? (applause + 0.27 * i) % 2.6 : 0,
        hold,
      )
    }
    stage.worldToLocal(faculty.hand.getWorldPosition(eye))
    stage.worldToLocal(player.hand.getWorldPosition(center))
    scroll.position.lerpVectors(eye, center, ease(sat(2.2 * pose - 0.6)))
    scroll.position.z += 0.052
    scroll.position.x += 0.047
    scroll.position.y += 0.045 + 0.09 * Math.sin(pose * pi)
    const c = panel.querySelector('[data-grad=progress]')
    c.disabled = (phase === 0 && progress < 1) || (phase === 1 && pose < 1)
    confetti.visible = phase > 1
    if (phase > 1) {
      for (let i = 0; i < 208; i++) {
        const v = (t + (i % 11) * 0.083) % 3
        obj.position.set(
          4 * Math.sin(1.791 * i) + 0.44 * Math.sin(4 * v + i),
          4.55 - 0.55 * v - 1.24 * v * v,
          Math.cos(i * 17) + 0.4,
        )
        obj.rotation.set(i + v * 5, i * v, 2.19 * i + v * 4)
        obj.updateMatrix()
        confetti.setMatrixAt(i, obj.matrix)
      }
      confetti.instanceMatrix.needsUpdate = true
    }
    const close = phase === 1 ? 1 : 0
    eye.set(
      -1.75 * (1 - progress) + 0.35 * Math.sin(elapsed * 0.6),
      1.69,
      Math.max(1, 1.18 / camera.aspect) * (4.94 - 1.34 * close),
    )
    center.set(-1.52 * (1 - progress), camera.aspect < 1 ? 0.88 : 1.41, 0)
    camera.position.copy(stage.localToWorld(eye))
    camera.lookAt(stage.localToWorld(center))
  }
  function title() {
    const p = student.s.program
    panel.querySelector('b').textContent = ['登台受礼', '拨穗 · 领取证书', '毕业快乐，海洋人'][phase]
    panel.querySelector('span').textContent =
      phase < 2
        ? '四学年修读完成　·　海洋科学与技术实践'
        : '学业均分 ' +
          meanStudy(p) +
          '　·　' +
          (p.application === 'offer' ? '推免录取' : '就业启程') +
          '　·　纪念已存档'
    panel.querySelector('[data-grad=progress]').textContent = ['向导师致意', '接受学位', '回到校园'][phase]
    panel.querySelector('[data-grad=progress]').disabled = phase < 2
  }
  function next() {
    if (panel.querySelector('[data-grad=progress]').disabled) return
    if (phase === 2) return onExit()
    phase++
    t = 0
    if (phase === 2) career.confer()
    title()
  }
  panel.onclick = (e) => {
    const op = e.target.dataset.grad
    if (op === 'progress') next()
    if (op === 'leave') onExit()
  }
  return {
    start() {
      root = new T.Vector3(61, 0.05, 4.5)
      phase = elapsed = t = 0
      fov = camera.fov
      camera.fov = 49
      camera.updateProjectionMatrix()
      create()
      panel.hidden = false
      title()
    },
    update,
    key(e) {
      if (e.code !== 'Space' && e.code !== 'Enter') return false
      e.preventDefault()
      if (!e.repeat) next()
      return true
    },
    stop() {
      stage?.removeFromParent()
      confetti?.dispose()
      resources.forEach((r) => r.dispose())
      resources.clear()
      people = []
      stage = null
      panel.hidden = true
      camera.fov = fov
      camera.updateProjectionMatrix()
    },
  }
}
