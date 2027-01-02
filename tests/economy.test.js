import assert from 'node:assert/strict'
import test from 'node:test'
import { studentLife } from '../src/studentLife.js'
import { courierJob, routes } from '../src/courierJob.js'
import { partsBook } from '../src/motorClub.js'
import { careBook } from '../src/catCare.js'
import { accelerate } from '../src/drivetrain.js'

function setup() {
  const db = new Map()
  const storage = { getItem: (k) => db.get(k), setItem: (k, v) => db.set(k, v) }
  return { storage, student: studentLife(storage) }
}
test('送餐只计算真实骑行，不能用地图跳转交单，三种路线均可到达', () => {
  for (let i = 0; i < routes.length; i++) {
    const job = courierJob(i),
      [, , x, z, , u, v, price] = routes[i]
    const ride = (x, z, speed = 0) => job.tick(0.1, { x, y: 0.06, z }, { speed })
    job.tick(0.1, { x, y: 0.06, z }, null)
    ride(x, z, 5)
    assert(!job.picked)
    assert.match(ride(x, z), /取到/)
    assert.equal(ride(u, v), undefined)
    ride(x, z)
    const n = Math.ceil(Math.hypot(u - x, v - z) / 0.84)
    for (let k = 1; k <= n; k++) ride(x + ((u - x) * k) / n, z + ((v - z) * k) / n, 8.4)
    assert.equal(ride(u, v).price, price + 5)
    assert.equal(ride(u, v), undefined)
  }
})
test('改装预览不扣费，安装一次后跨会话解锁，调校仅在路面生效', () => {
  const { student, storage } = setup()
  const book = partsBook(student, storage)
  const ids = [1, 1, 1, 1, 0]
  assert.equal(book.quote(ids), 44)
  assert.equal(book.install([1, 1, 1, 1, 1]), false)
  assert.equal(student.s.cash, 5000)
  assert.equal(book.install(ids), true)
  assert.equal(student.s.cash, 600)
  assert.equal(partsBook(student, storage).quote(ids), 0)
  const power = (sport, ramp) => {
    const car = { sport, type: 'm4', speed: 0 }
    accelerate(car, 0.1, 1, false, ramp)
    return car.speed
  }
  assert(power(true, false) > power(false, false))
  assert.equal(power(true, true), power(false, true))
})
test('旧校园卡同时支付家具和猫粮，昵称与进食日独立保存', () => {
  const { student, storage } = setup()
  const other = studentLife(storage)
  const c = { name: '金桔', id: '金桔' }
  const book = careBook([c], student, storage)
  assert(other.pay('书桌', 47))
  assert(!student.pay('装饰', 5))
  assert(book.rename(c, '丸子'))
  assert(book.feed(c))
  assert.equal(student.s.cash, 100)
  const next = { id: '金桔', name: '金桔' }
  const back = careBook([next], student, storage)
  assert.equal(next.name, '丸子')
  assert(!back.feed(next))
  assert(student.reward('外卖', 20))
  assert(student.sleep())
  assert(back.feed(next))
  assert.equal(student.s.cash, 1900)
  assert(!student.reward('溢出', Infinity))
})
