// Each scene owns one set of uniform objects. Three reuses these between frames
// and recompiles nothing when the weather or detail level changes.
const climates = new WeakMap()

export function climate(scene) {
  if (!climates.has(scene))
    climates.set(scene, {
      overcast: { value: 0 },
      horizonGlow: { value: 0 },
      breeze: { value: 0.18 },
      showers: { value: 0 },
      twilight: { value: 0 },
      detailTier: { value: 2 },
      breezeTime: { value: 0 },
      elapsed: { value: 0 },
    })
  return climates.get(scene)
}

const fraction = (x) => (Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0)

export function updateNature(scene, time, weather, quality = 2) {
  const u = climate(scene)
  const dt = Math.max(0, Math.min(0.25, time - u.elapsed.value))
  u.elapsed.value = time
  u.breeze.value = fraction(weather?.wind)
  u.overcast.value = fraction(weather?.cloud)
  u.horizonGlow.value = fraction(weather?.warm)
  u.showers.value = fraction(weather?.rain)
  u.twilight.value = fraction(weather?.night)
  u.detailTier.value = Number.isFinite(quality) ? Math.round(Math.max(0, Math.min(3, quality))) : 2
  // Integrate speed. Multiplying absolute time by wind causes a discontinuity
  // whenever the weather changes, particularly after long play sessions.
  u.breezeTime.value += dt * (0.57 + u.breeze.value * 2.2)
}
