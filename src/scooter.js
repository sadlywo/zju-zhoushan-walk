import { MathUtils } from 'three'

// Charger centres in campus metres. The bay is beside its terminal to leave
// the camera boom clear, with the south bay aligned to the east gate lane.
export const bayOffset = -1.25
export const chargingSites = [
  ['南门', 8.8, 316.2, 2.98],
  ['图书馆', -39.5, 43, 0],
  ['学生宿舍', 52.3, -272.4, Math.PI * 0.25],
  ['教学楼', 236.9, 122, Math.PI],
  ['体育馆', 190, -19, 0],
  ['东海实验室', 6.6, 379.8, 0],
  ['惠民桥码头', 58.8, 1021, -Math.PI * 0.75],
  ['圆池馆', -249, 138, Math.PI * 0.5],
].map(([name, x, z, rot]) => ({ name, x, z, rot }))

export const scooterRange = 2800
export const chargeRadius = 3.5

export function motorSpeed(bike, dt, throttle, brake) {
  const push = bike.battery <= 0
  // A flat battery still allows walking the scooter back to a charging point.
  const forward = push ? 1.45 : 9.7
  const target = brake ? 0 : throttle > 0 ? forward : throttle < 0 ? -1.35 : 0
  bike.brake = brake || target * bike.speed < 0
  const power = bike.brake ? 8.4 : target === 0 ? 2.2 : push ? 2.8 : 4.35
  bike.speed += MathUtils.clamp(target - bike.speed, -power * dt, power * dt)
}

// Only actual travel costs energy. Parking at a charger continues to work
// after dismounting, but a scooter knocked over by a car must be righted.
export function updateCharge(bike, stations, dt) {
  let distance = Infinity
  let closest = null
  for (const site of stations) {
    const d = Math.hypot(site.x - bike.body.x, site.z - bike.body.z)
    if (d < distance) {
      distance = d
      closest = site
    }
  }
  bike.charger = closest
  bike.distanceToCharger = distance
  bike.docked = distance <= chargeRadius && Math.abs(closest.y - bike.body.y) < 0.7 && !bike.body.fallen
  bike.charging = bike.docked && bike.speed === 0 && bike.battery < 100
  if (bike.charging) {
    bike.battery = Math.min(100, bike.battery + 9 * dt)
    bike.charging = bike.battery < 100
  }
}
