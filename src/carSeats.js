import { driverSeat } from './drivetrain.js'

export const seatNames = ['副驾', '后排左', '后排右']
const fours = new Set(['sedan', 'suv', 'm4'])
export function seatCount(type) {
  return fours.has(type) ? 3 : driverSeat({ type }) ? 1 : 0
}
const validId = (v) => typeof v === 'string' && v.length > 0 && v.length <= 128
// Keep empty slots in the packet. Otherwise leaving the front seat would
// teleport both rear riders forward. Old clients only announce one guest.
export function manifest(p) {
  const count = seatCount(p?.ride)
  if (!count) return []
  if (!Array.isArray(p.passengers)) return validId(p.guest) ? [p.guest] : []
  const seen = new Set()
  return Array.from({ length: count }, (_, i) => {
    const id = p.passengers[i]
    if (!validId(id) || seen.has(id)) return null
    seen.add(id)
    return id
  })
}
export function vacancy(p) {
  const ids = manifest(p)
  if (validId(p.guest) && !ids.includes(p.guest)) return false
  if (!Array.isArray(p.passengers) && p.guest) return false
  return ids.filter(Boolean).length < seatCount(p.ride)
}
const commuter = { sedan: [0.405, 1.19, 0.075], suv: [0.411, 1.345, 0.141] }
// Passenger IK uses a mirrored driver anchor. Rear seats sit slightly lower
// under the coupe's sloping roof. All offsets are in vehicle-local metres.
export function seatAnchor(type, index) {
  const eye = driverSeat({ type }) ?? commuter[type]
  if (!eye || !Number.isInteger(index) || index < 0 || index >= seatCount(type)) return
  if (!index) return eye
  const [x, y, z] = eye
  return [(index === 1 ? -1 : 1) * x, y - (type === 'm4' ? 0.085 : 0.02), z - (type === 'm4' ? 0.806 : 0.92)]
}
