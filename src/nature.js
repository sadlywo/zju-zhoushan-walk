import { Vector3 } from 'three'

// Each scene owns one set of uniform objects. Three reuses these between frames
// and recompiles nothing when the weather or detail level changes.
const climates = new WeakMap()

export function climate(scene) {
  if (!climates.has(scene))
    climates.set(scene, {
      seasonTurn: { value: 1 },
      snow: { value: 0 },
      sunPath: { value: new Vector3(0.38,0.83,0.41).normalize() },
      handheld: { value: 0 },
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

export function seasonIndex(season){
  if(Number.isInteger(season) && season>=0 && season<4) return season
  const index=['spring','summer','autumn','winter'].indexOf(season)
  return index < 0 ? 1 : index
}

export function updateNature(scene, time, weather, quality = 2, season = 'summer') {
  const u = climate(scene)
  const dt = Math.max(0, Math.min(0.25, time - u.elapsed.value))
  u.elapsed.value = time
  u.breeze.value = fraction(weather?.wind)
  u.overcast.value = fraction(weather?.cloud)
  u.horizonGlow.value = fraction(weather?.warm)
  u.seasonTurn.value = seasonIndex(season)
  u.snow.value = u.seasonTurn.value === 3 ? fraction(weather?.rain) : 0
  u.showers.value = fraction(weather?.rain) - u.snow.value
  u.twilight.value = fraction(weather?.night)
  u.detailTier.value = Number.isFinite(quality) ? Math.round(Math.max(0, Math.min(3, quality))) : 2
  // Integrate speed. Multiplying absolute time by wind causes a discontinuity
  // whenever the weather changes, particularly after long play sessions.
  u.breezeTime.value += dt * (0.57 + u.breeze.value * 2.2)
}
