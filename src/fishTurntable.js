// A lap shows both flanks at slower speed and glides through the thinner end views.
export function turntable(auto = true) {
  const TAU = 2 * Math.PI
  let phase = 0, yaw = 0, pitch = 0, zoom = 1, playing = auto, focus = 0
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
  function pause() {
    if (playing) pitch = .22*Math.sin(phase)
    playing = false
  }
  return {
    get playing() { return playing },
    toggle() {
      if (playing) return pause()
      playing = true
      zoom = 1
      focus = pitch = 0
    },
    drag(dx, dy) {
      pause()
      yaw += dx * .012
      pitch = clamp(pitch + dy * .012, -Math.PI/2, Math.PI/2)
    },
    magnify(factor) {
      pause()
      zoom = clamp(zoom * factor, 1, 3.25)
      if (zoom === 1) focus = 0
    },
    detail(x) {
      playing = false
      phase = pitch = 0
      yaw = x > 0 ? -.24 : x < 0 ? .20 : 0
      zoom = x ? 2.5 : 1
      focus = x
    },
    step(dt) {
      if (playing) phase += dt * TAU / 8
      const angle = yaw + phase - .205*Math.sin(2*phase)
      return {angle, pitch: pitch + (playing ? .22*Math.sin(phase) : 0), zoom, focus}
    },
  }
}
