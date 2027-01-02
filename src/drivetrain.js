// Arcade tuning for the compressed campus. Speeds are km/h, acceleration m/s².
const profiles = {
  bus:     { limit: 72,  thrust: 4.5, brake: 12, gears: 5 },
  suv:     { limit: 99,  thrust: 6.4, brake: 15, gears: 6 },
  sedan:   { limit: 108, thrust: 7.4, brake: 16, gears: 6 },
  m4:      { limit: 162, thrust: 11,  brake: 21, gears: 7 },
  carrera: { limit: 184, thrust: 12.3, brake: 24, gears: 8 },
  g63:     { limit: 132, thrust: 8.4,  brake: 17, gears: 9 },
  mx5:     { limit: 141, thrust: 9.6,  brake: 20, gears: 6 },
  su7:     { limit: 180, thrust: 13.6, brake: 23, gears: 1 },
  mini:    { limit: 126, thrust: 8.5,  brake: 18, gears: 7 },
  veloce:  { limit: 198, thrust: 13,  brake: 24, gears: 7 },
  fulmine: { limit: 216, thrust: 14,  brake: 26, gears: 8 },
  brezza:  { limit: 204, thrust: 13.6, brake: 25, gears: 7 },
  ombra:   { limit: 234, thrust: 16,   brake: 31, gears: 8 },
  lunga:   { limit: 225, thrust: 14.8, brake: 29, gears: 8 },
}
export const grandTourers = {
  m4: { label: '郭少的 M4', eye: [0.37, 1.116, -0.245] },
  veloce: { label: 'Veloce GT', eye: [0.365, 0.997, -0.27] },
  fulmine: { label: 'Fulmine R', eye: [0.365, 0.997, -0.27] },
  brezza: { label: 'Brezza S', eye: [0.365, 0.997, -0.27] },
  ombra: { label: 'Ombra X', eye: [0.365, 0.997, -0.27] },
  lunga: { label: 'Lunga LT', eye: [0.365, 0.997, -0.27] },
}

// The Blender rigs supply their seating positions in vehicle-local metres.
export function driverSeat(car) {
  return car?.model?.eye ?? grandTourers[car?.type]?.eye
}

export function tune(type) {
  return profiles[type] ?? profiles.sedan
}

export function gearFor(car) {
  if (!car.body.driven) return 'P'
  if (car.speed < -0.02) return 'R'
  const { limit, gears } = tune(car.type)
  if (gears === 1) return 'D'
  return 'D' + Math.min(gears, 1 + Math.floor(Math.max(0, car.speed) * 3.6 * gears / limit))
}

export function accelerate(car, dt, input, brake, ramp) {
  const v = car.speed, speed = Math.abs(v)
  const { limit, thrust, brake: stopping } = tune(car.type)
  const sport=car.type==='m4'&&car.sport&&!ramp
  const max = ramp ? 12 : limit / 3.6 * (sport?1.08:1)
  const target = brake ? 0 : Math.max(-1, Math.min(1, input)) * (input < 0 ? 5.5 : max)
  const decel = brake || v * target < 0 || (input !== 0 && speed > Math.abs(target))
  const power = decel ? stopping * (sport?1.1:1) + 0.14 * speed
    : target === 0 ? 2.5 + 0.08 * speed
    : target < 0 ? 5
    : thrust * (sport?1.17:1) * (1 - 0.34 * (v / (limit / 3.6)) ** 2)
  car.speed = v + Math.max(-power * dt, Math.min(power * dt, target - v))
  car.brake = decel
}

// Keep steering responsive while parking, then limit the sideways acceleration
// at speed. A linear reduction would reverse steering above 112 km/h.
export function steeringLimit(speed, axle) {
  return Math.atan((2 * axle * 24) / (speed * speed + 2 * axle * 36))
}
