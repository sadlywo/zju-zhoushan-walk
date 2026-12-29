import test from 'node:test'
import assert from 'node:assert/strict'
import campus from '../src/osm.json' with { type: 'json' }
import xixi from '../src/branches/xixi.json' with { type: 'json' }
import huajiachi from '../src/branches/huajiachi.json' with { type: 'json' }
import { createMatch, flyBall, radius, strike, tennisCourt, win } from '../src/tennisMatch.js'

const courts = [campus, xixi, huajiachi].flatMap(data =>
  data.sports.filter(s => s.kind === 'tennis').map(tennisCourt))

test('三个校区的网球场入口、底线和中网跟随实际球场的长轴、角度和尺寸', () => {
  assert.equal(courts.length, 8)
  for (const c of courts) {
    const {x, z, w, d, angle} = c.site
    const p = c.place({}, 0, 0, c.length - .24)
    assert.ok(c.near(p))
    assert.ok(!c.near({...p, y: 5}))
    const dx = (p.x-x)*Math.cos(angle) - (p.z-z)*Math.sin(angle)
    const dz = (p.x-x)*Math.sin(angle) + (p.z-z)*Math.cos(angle)
    assert.ok(Math.abs(w < d ? dx : dz) < 1e-6)
    assert.ok(!c.near(c.place({}, c.width+2, 0, 0)))
    assert.ok(!c.near(c.place({}, 0, 0, -c.length-2)))
  }
})

test('斜线发球必须落在对角发球区，单打边线压线有效，回弹减速，二跳失分', () => {
  for (const court of courts) {
    const serve = { x:1, z:court.length, y:2.36, serviceBox:-1 }
    strike(serve,-court.singles,-court.box,1,true,1)
    const before = serve.vz
    assert.equal(flyBall(serve,1.05,court), undefined)
    assert.equal(serve.bounces,1)
    assert.ok(serve.y > radius && serve.vy > 0)
    assert.ok(Math.abs(serve.vz)<Math.abs(before))
    assert.deepEqual(flyBall(serve,2,court), { winner:1, reason:'二次落地' })
    for (const [x,z,service] of [[1,-court.box,true],[-1,-court.box-.1,true],
      [court.singles+.15,-court.box,false],[0,-court.length-.16,false]]) {
      const ball = {x:1, z:court.length, y:2.36, serviceBox:-1}
      strike(ball,x,z,1,service,1)
      assert.deepEqual(flyBall(ball,1.5,court), { winner:-1, reason:'出界' })
    }
  }
})

test('低平球高速穿越球网时，在过网的精确时刻判下网', () => {
  const shot={x:0,z:-.3,y:.77,vx:.9,vz:35,vy:0,bounces:0,side:-1}
  assert.deepEqual(flyBall(shot,.1,courts[0]), {winner:1,reason:'下网'})
  assert.equal(shot.z,0)
})

function play(court,fps,returnBall) {
  const game=createMatch(court,()=>.48)
  const s=game.state
  const serves=[]
  for (let i=0;i<fps*160 && s.stage!=='final';i++) {
    if (s.stage==='ready') {
      serves.push(s.server)
      game.press()
    }
    if (s.cue && returnBall) game.press(s.rally%4===0 ? -1 : 1)
    game.step(1/fps)
    assert.ok(Number.isFinite(s.ball.y) && s.ball.y>=radius-1e-6)
    assert.ok(s.player.z > 0 && s.cpu.z < 0)
  }
  assert.equal(s.stage,'final')
  assert.deepEqual(serves.slice(0,5),[1,-1,-1,1,1])
  assert.equal(Math.max(s.points,s.opponent),win)
  return game
}

test('不同帧率都能发球、接球、完成抢五，赛后可重新开局', () => {
  for (const court of courts) {
    for (const fps of [10,30,60]) {
      const game = play(court,fps,true)
      const s = game.state
      assert.ok(s.best>=3)
      assert.equal(s.points,win)
      game.press()
      assert.equal(s.stage,'ready')
      assert.equal(s.points+s.opponent,0)
    }
    const idle = play(court,30,false)
    assert.equal(idle.state.opponent,win)
  }
})

test('可手动跑向边线，长按回球后会有实际挥拍和攻守转换', () => {
  const game=createMatch(courts[0],()=>.62), s=game.state
  game.press()
  for (let i=0;i<70 && s.rally<3;i++) game.step(.08,0,0,true)
  assert.equal(s.rally,3)
  assert.equal(s.ball.side,1)
  assert.ok(s.player.stroke<.08)
  const x=s.player.x, z=s.player.z
  game.step(.22,1,-1,false)
  assert.ok(s.player.x>x && s.player.z<z)
})
