import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Two campus society stands on the pedestrian side of the south plaza.
// Build one draw per tent plus the printed canvas. The stall and its physical
// counter exist together only on recruitment days.
export function activityBooths(scene, walls) {
  const zone = new T.Group()
  zone.name = 'South Plaza · student societies'
  zone.position.set(2.35, 0.06, 315.1)
  zone.rotation.y = -Math.PI / 2
  zone.visible = false
  const blocks = []
  const cloth = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 })
  const posters = ['百团招新　·　海洋调查社 ｜ 垂钓社', '校园生活　·　爱猫社 ｜ 跑团 ｜ 赛车社']
  for (const [i, banner] of posters.entries()) {
    const parts = []
    const dye = i ? 0xaf423b : 0x106879,
      paper = 0xfff7dc,
      ink = 0x213848
    const x = i * 3.36
    function part(geometry, c, x, y, z, rx = 0, rz = 0) {
      const geo = geometry.index ? geometry.toNonIndexed() : geometry
      geo.deleteAttribute('uv')
      const rgb = new T.Color(c),
        colors = new Float32Array(geo.attributes.position.count * 3)
      for (let j = 0; j < colors.length; j += 3) rgb.toArray(colors, j)
      geo.setAttribute('color', new T.BufferAttribute(colors, 3))
      parts.push(geo.rotateX(rx).rotateZ(rz).translate(x, y, z))
    }
    const box = (c, x, y, z, w, h, d, rx, rz) => part(new T.BoxGeometry(w, h, d), c, x, y, z, rx, rz)
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        box(0xbfcad3, s * 1.4, 1.08, t * 0.92, 0.04, 2.16, 0.04)
        box(0x56616d, s * 1.4, 0.05, t * 0.92, 0.14, 0.11, 0.14)
      }
      box(dye, 0, 2.395, 0.573 * s, 3.14, 0.058, 1.26, 0.4 * s)
      box(paper, 0, 2.13, s * 1.14, 3.14, 0.18, 0.025)
    }
    for (let j = 0; j < 10; j++) {
      box(
        j % 2 ? paper : 0xffbe53,
        -1.35 + 0.3 * j,
        1.98 + 0.06 * Math.cos(j * 0.72),
        1.095,
        0.17,
        0.17,
        0.015,
        0,
        0.785,
      )
    }
    box(dye, 0, 0.423, 0.61, 2.44, 0.84, 0.68)
    box(paper, 0, 0.837, 0.61, 2.48, 0.045, 0.7)
    box(0xffc662, 0, 0.195, 0.958, 2.44, 0.039, 0.012)
    box(ink, 0.24, 1.05, 0.461, 0.6, 0.4, 0.035, -0.23)
    box(0x669ca4, 0.24, 1.05, 0.484, 0.55, 0.349, 0.015, -0.23)
    box(0x465461, 0.24, 0.883, 0.637, 0.61, 0.039, 0.42)
    for (let j = 0; j < 9; j++) box(j % 2 ? dye : paper, -0.44, 0.872 + j * 0.015, 0.72, 0.34, 0.016, 0.315)
    for (let j = 0; j < 4; j++) {
      part(new T.CylinderGeometry(0.053, 0.049, 0.235, 12), paper, 0.75 + j * 0.115, 0.977, 0.552)
      part(new T.CylinderGeometry(0.041, 0.045, 0.037, 12), dye, 0.75 + j * 0.115, 1.108, 0.552)
    }
    box(0xf3c356, -0.92, 1.13, 0.577, 0.38, 0.53, 0.05, -0.21)
    for (let j = 0; j < 4; j++) box(ink, -0.92, 1.27 - j * 0.074, 0.581 + j * 0.016, 0.25, 0.029, 0.02, -0.21)
    const mesh = new T.Mesh(mergeGeometries(parts), cloth)
    mesh.position.x = x
    mesh.castShadow = true
    mesh.receiveShadow = true
    zone.add(mesh)
    const cv = document.createElement('canvas')
    cv.width = 1024
    cv.height = 440
    const ctx = cv.getContext('2d')
    ctx.fillStyle = i ? '#983937' : '#0b576d'
    ctx.fillRect(0, 0, 1024, 440)
    ctx.fillStyle = '#fae5a6'
    ctx.font = 'bold 115px "Microsoft YaHei",sans-serif'
    ctx.fillText(i ? '林荫道上的朋友' : '向海而行', 48, 175, 910)
    ctx.font = 'bold 54px "Microsoft YaHei",sans-serif'
    ctx.fillStyle = '#fff9ea'
    ctx.fillText(banner, 48, 305, 920)
    ctx.fillStyle = '#efb65b'
    ctx.fillRect(50, 365, 925, 6)
    const tex = new T.CanvasTexture(cv)
    tex.colorSpace = T.SRGBColorSpace
    const poster = new T.Mesh(new T.PlaneGeometry(2.77, 1.19), new T.MeshBasicMaterial({ map: tex }))
    poster.position.set(x, 1.425, -0.9)
    zone.add(poster)
    blocks.push({ x: 1.94, z: 315.1 + x, w: 1.18, d: 2.79, rot: 0, h: 1.3 })
  }
  scene.add(zone)
  function show(on) {
    if (on === zone.visible) return
    zone.visible = on
    for (const wall of blocks) {
      const where = walls.indexOf(wall)
      if (on && where === -1) walls.push(wall)
      else if (!on && where >= 0) walls.splice(where, 1)
    }
  }
  return { show, near: (p) => zone.visible && p.x > -1 && p.x < 1.55 && p.z > 313.5 && p.z < 320 }
}
