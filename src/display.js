import * as T from 'three'
import { coastalRenderer } from './coastalRender.js'

// Match Yuquan's automatic pixel budgets. The CSS size of controls and the
// projection stay independent of the resolution of the WebGL drawing buffer.
export function pixelRatio(width, height, dpr, mobile) {
  const budget = mobile ? 1250000 : 2304000
  return Math.min(dpr || 1, 1.52, Math.sqrt(budget / (width * height)))
}

export function resolutionScale(scale, fps, rate) {
  if (rate < 42 || fps < 26) return Math.max(0.63, scale * 0.9)
  if (rate >= 57) return Math.min(1, scale * 1.068)
  return scale
}

export function createDisplay(canvas, pace) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(56, 1, 0.19, 2700)
  const mobile = matchMedia('(pointer:coarse)').matches
  const coastal = coastalRenderer(renderer, mobile)
  let preferred, scale, settle, seconds, frames, tier = 2
  function resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight)
    preferred = pixelRatio(w, h, devicePixelRatio*(tier===3 ? 1.25 : 1), mobile)*[.7,.86,1,1][tier]
    scale = 1
    settle = 2
    frames = seconds = 0
    renderer.setPixelRatio(preferred)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize', resize)
  resize()

  function sample(stamp, delta) {
    pace?.sampleFrame(stamp)
    if (delta <= 0 || delta > 0.29) return
    if (settle > 0) {
      settle -= delta
      return
    }
    seconds += delta
    frames++
    if (seconds < 2.1) return
    const fps = frames / seconds
    const next = resolutionScale(scale, fps, pace?.relative(fps) ?? fps)
    if (next !== scale) {
      scale = next
      renderer.setPixelRatio(preferred * scale)
      settle = 1
    }
    frames = seconds = 0
  }
  function render(world=scene, view=camera) {
    if (world===scene && view===camera) coastal.render(world,view)
    else renderer.render(world,view)
  }
  function quality(n,sun){
    tier=n
    coastal.configure(n,sun)
    const size=(mobile?[768,1024,1536,2048]:[1024,1536,3072,4096])[n]
    if(sun.shadow.mapSize.x!==size){
      sun.shadow.map?.dispose()
      sun.shadow.map=null
      sun.shadow.mapSize.set(size,size)
      sun.shadow.needsUpdate=true
    }
    resize()
  }
  return { scene, camera, mobile, sample, render, quality, expose(value){renderer.toneMappingExposure=value} }
}

// Geometry is built in batches. Keep the loading manager open between batches
// even if all previously requested textures have already hit the disk cache.
export function loadCampus(panel, models) {
  const manager = T.DefaultLoadingManager
  const bar = panel.querySelector('b')
  const label = panel.querySelector('p')
  let progress = 8
  const resources = new Promise((resolve, reject) => {
    manager.onLoad = resolve
    manager.onProgress = (_, done, total) => {
      progress = Math.max(progress, 12 + (done / total) * 79)
      bar.style.width = progress + '%'
    }
    manager.onError = (url) => reject(new Error('资源加载失败 ' + url))
  })
  manager.itemStart('campus')
  // Observe early failures while yielding to the browser for paint and input.
  const pending = Promise.all([resources, ...models]).then(() => null, (error) => error)
  function phase(text) {
    label.textContent = text
    return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
  }
  async function finish() {
    label.textContent = '正在载入三维校园与角色…'
    manager.itemEnd('campus')
    const error = await pending
    if (error) throw error
    bar.style.width = '96%'
    await phase('正在绘制校园场景…')
  }
  return { phase, finish }
}
