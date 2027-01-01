import { Vector3, MathUtils } from 'three'
import { trainingSet, exercises } from './trainingProgram.js'
import { trainingPose } from './trainingPose.js'
import { trainingGear } from './trainingGear.js'
import { updatePortrait } from './faces.js'
import './training.css'

function controls() {
  const ui = document.createElement('section')
  ui.id = 'trainingUI'
  ui.hidden = true
  ui.setAttribute('aria-label', '力量训练')
  ui.innerHTML = `
    <div class="tr-title"><div><small></small><strong></strong></div><b></b></div>
    <div class="tr-menu"><button id="trainView">换视角</button>
    <button id="trainExit">离开 <kbd>E</kbd></button></div>
    <div class="tr-tray">
      <div class="tr-timing">
        <div class="tr-cue"><span role="status"></span><em></em></div>
        <div class="tr-scale"><div></div><i></i></div>
      </div>
      <div class="tr-pads">
        <button data-code="Space"><span></span><kbd>空格</kbd></button>
        <button data-code="KeyA">左臂 <kbd>A</kbd></button>
        <button data-code="KeyD">右臂 <kbd>D</kbd></button>
        <button id="trainRepeat">再来一组</button>
        <button id="trainNext">结束训练</button>
      </div>
    </div>`
  document.body.append(ui)
  return ui
}

export function createTraining({ scene, entry, walker, onComplete, completed, onExit }) {
  const stations = trainingGear(scene, entry)
  const ui = controls()
  const $ = selector => ui.querySelector(selector)
  const { root } = walker
  const marker = $('.tr-scale i')
  const buttons = Array.from(ui.querySelectorAll('[data-code]'))
  const target = new Vector3()
  let rig, id, set, station, time, saved, camera, fov, offset, view, held, lastLabel

  function start(exercise) {
    if (set || !Object.hasOwn(exercises, exercise)) return false
    id = exercise
    station = stations[id]
    saved = { position: root.position.clone(), orientation: root.quaternion.clone(), visible: root.visible }
    rig ??= trainingPose(root)
    root.visible = true
    station.group.getWorldPosition(root.position)
    station.group.getWorldQuaternion(root.quaternion)
    time = view = 0
    offset = id === 'row' ? .47 : .67
    ui.hidden = false
    repeat()
    return true
  }

  function repeat() {
    set = trainingSet(id)
    lastLabel = held = null
    const [lo, hi] = set.zone
    const band = $('.tr-scale div')
    band.style.left = lo * 100 + '%'
    band.style.width = (hi - lo) * 100 + '%'
    $('.tr-title small').textContent = completed?.(id) ? '力量训练  /  已达标' : '体育馆  /  力量训练'
    $('.tr-title strong').textContent = set.spec.name
    $('[data-code="Space"] span').textContent = '按住' + set.spec.hold
    draw()
  }

  function stop() {
    if (!set) return
    ui.hidden = true
    station.rack()
    rig.reset()
    root.visible = saved.visible
    root.position.copy(saved.position)
    root.quaternion.copy(saved.orientation)
    root.updateMatrixWorld(true)
    if (camera) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    camera = set = held = null
  }

  function press(code, token) {
    if (!set || held || set.phase !== 'ready') return
    set.press(code)
    if (set.phase === 'work') held = { code, token }
    draw()
  }
  function release(token) {
    if (!held || held.token !== token) return
    set.release(held.code)
    held = null
    draw()
  }
  for (const button of buttons) {
    button.onpointerdown = e => {
      if (e.button !== 0) return
      button.setPointerCapture(e.pointerId)
      press(button.dataset.code, e.pointerId)
    }
    button.onlostpointercapture = button.onpointerup = e => release(e.pointerId)
    button.oncontextmenu = e => e.preventDefault()
  }
  const listen = e => {
    if (!set || e.ctrlKey || e.metaKey || e.altKey || !['Space', 'KeyA', 'KeyD'].includes(e.code)) return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (e.type === 'keyup') release(e.code)
    else if (!e.repeat) press(e.code, e.code)
  }
  window.addEventListener('keydown', listen, true)
  window.addEventListener('keyup', listen, true)
  window.addEventListener('blur', () => { if (held) release(held.token) })
  $('#trainView').onclick = () => { view = (view + 1) % 3 }
  $('#trainExit').onclick = $('#trainNext').onclick = () => (onExit ?? stop)()
  $('#trainRepeat').onclick = repeat

  function draw() {
    const { phase, spec, meter, zone, count, key, feedback } = set
    const done = phase === 'done'
    const moving = phase === 'unrack' || phase === 'rack'
    const green = meter >= zone[0] && meter <= zone[1]
    marker.style.left = meter * 100 + '%'
    const state = [phase, count, feedback, green, meter > zone[1]].join(' ')
    if (state === lastLabel) return
    lastLabel = state
    ui.dataset.phase = phase
    ui.classList.toggle('in-zone', green && phase === 'work')
    $('.tr-title b').textContent = count + ' / ' + spec.target
    for (const b of buttons) {
      b.hidden = done || (id === 'row') === (b.dataset.code === 'Space')
      b.disabled = moving
      b.classList.toggle('tr-next', b.dataset.code === key && (phase === 'ready' || phase === 'work'))
    }
    $('#trainNext').hidden = $('#trainRepeat').hidden = !done
    $('.tr-scale').hidden = done || moving
    const cue = $('.tr-cue span')
    const arm = id !== 'row' ? '' : set.side === 1 ? '左臂' : '右臂'
    if (done) cue.textContent = '本组完成'
    else if (phase === 'unrack') cue.textContent = '起杠 · 双脚站稳后开始'
    else if (phase === 'rack') cue.textContent = '收步 · 杠铃归架'
    else if (phase === 'recovery') cue.textContent = arm + spec.release + '中'
    else if (phase === 'ready') cue.textContent = '按住' + arm + spec.hold + '，到绿区松开'
    else cue.textContent = green ? '现在松开！' : meter > zone[1] ? '请松开' : arm + spec.hold + '中 · 保持按住'
    $('.tr-cue em').textContent = done ? '精准 ' + set.perfect + ' 次' : feedback
  }

  function update(dt, lens) {
    if (!set) return
    time += dt
    if (!camera) {
      camera = lens
      fov = lens.fov
    }
    if (set.advance(dt)) {
      $('.tr-title small').textContent = '力量训练  /  已达标'
      const progress = onComplete?.(id)
      if (progress) $('.tr-title small').textContent = progress
    }
    if (set.phase !== 'work') held = null
    station.lift(rig.apply(id, set.progress, set.side, time, set.transfer))
    updatePortrait(root, dt, false, set.phase === 'done' ? .5 : 0)
    const bench = id === 'bench', row = id === 'row'
    const front = row ? .47 * set.side : .67
    offset = MathUtils.damp(offset, [front, -.97, .04][view], 4, dt)
    const height = bench || row ? .55 : .69
    const radius = bench ? 2.81 : row ? 2.64 : 3.16
    const angle = bench ? .56 : row ? .30 : .21
    target.set(0, height, bench ? 0 : -.07)
    lens.position.set(radius * Math.sin(offset) * Math.cos(angle),
      height + radius * Math.sin(angle), radius * Math.cos(offset) * Math.cos(angle) + target.z)
    station.group.localToWorld(lens.position)
    station.group.localToWorld(target)
    const width = bench ? 2.58 : row ? 2.39 : 2.78
    const fitted = Math.atan(width / (2 * radius * lens.aspect)) * 360 / Math.PI
    const desiredFov = Math.max(innerHeight < 500 ? 57 : 48, fitted)
    if (lens.fov !== desiredFov) {
      lens.fov = desiredFov
      lens.updateProjectionMatrix()
    }
    lens.lookAt(target)
    draw()
  }
  return { start, stop, update, get exerting(){ return set?.phase==='work'||set?.phase==='recovery' }, get active() { return !!set } }
}
