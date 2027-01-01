import test from 'node:test'
import assert from 'node:assert/strict'
import {random} from '../src/kit.js'
import {levels,pingMatch,server,stroke,bounce,flight,table,won} from '../src/pingPongMatch.js'
import {tablePositions} from '../src/pingPongModel.js'

test('三张比赛台按入口顺序编号，11 分制且平分后每球换发',()=>{
  assert.deepEqual(tablePositions,[-5,-10,-15])
  assert.deepEqual([0,1,2,3,4].map(n=>server(n,0)),[1,1,-1,-1,1])
  assert.equal(server(10,10),1)
  assert.equal(server(10,11),-1)
  assert.equal(server(11,11),1)
  assert.ok(won(11,9) && !won(11,10) && !won(18,17) && won(21,23))
})

test('不同旋转的发球都先落本方台面再越网落入对方台面',()=>{
  for (const from of [1,-1]) for (const spin of [-83,37,175]) for(const x of [-.645,0,.645]) {
    const b=stroke({x:-.14*from,z:1.52*from,y:1.025},from,true,x,.83,5.6,spin,x*210)
    const hits=[]
    for(let i=0;i<360 && hits.length<3;i++){
      const prev=b.z
      flight(b,1/240)
      if (from*prev>0 && from*b.z<=0) {
        assert.ok(b.y>table.height+table.net+table.radius)
        hits.push('net')
      }
      if (b.y<table.height+table.radius && b.vy<0){
        assert.ok(Math.abs(b.x)<table.x && Math.abs(b.z)<table.z)
        hits.push(Math.sign(b.z))
        bounce(b)
      }
    }
    assert.deepEqual(hits,[from,'net',-from])
    assert.ok(Math.abs(x-b.goalX)<.025 && Math.abs(b.goalZ+from*.83)<.035)
  }
})

test('上旋下坠，下旋减速，侧旋弯曲，台面反弹损失法向动能',()=>{
  function simulate(spin) {
    const b={ x:0, y:1.08, z:1, vx:0, vy:0, vz:-5, from:1, spin, sideSpin:95 }
    for(let i=0;i<24;i++) flight(b,1/240)
    return b
  }
  const top=simulate(330), chop=simulate(-240)
  assert.ok(top.y<chop.y && top.x>0)
  const speed=top.vy
  bounce(top)
  bounce(chop)
  assert.ok(top.vy>0 && top.vy<Math.abs(speed) && Math.abs(top.vz)>Math.abs(chop.vz))
})

test('回合中锁定难度。发球擦网且二次落台时重发，漏接则计一分',()=>{
  const m=pingMatch('easy',random(2)), s=m.state
  assert.ok(m.change('hard'))
  m.press()
  assert.ok(!m.change('easy'))
  while(s.stage==='toss') m.step(1/60)
  Object.assign(s.ball,{x:0,z:-.92,y:.781,vy:-1.6,bounces:1,touched:true})
  m.step(1/60)
  assert.equal(s.result,'擦网重发')
  assert.equal(s.points+s.opponent,0)
  m.press()
  assert.equal(s.server,1)
  m.press()
  while(s.stage==='toss') m.step(1/60)
  Object.assign(s.ball,{from:-1,serve:false,z:1.74,y:.782,vy:-2,bounces:1})
  m.step(1/60)
  assert.equal(s.result,'漏接')
  assert.equal(s.opponent,1)
  assert.ok(m.change('normal'))
  assert.equal(s.opponent,1)
})

test('三档均可完成整局，休闲陪练能丢球，挑战需要移动防守',()=>{
  const scores=[]
  for(const {id} of levels) {
    const m=pingMatch(id,random(7))
    const s=m.state
    for(let i=0;s.stage!=='final' && i<15000;i++) {
      if(s.stage==='ready' || s.stage==='point') m.press()
      m.step(1/30,0,true)
    }
    assert.equal(s.stage,'final')
    scores.push(s.points-s.opponent)
    m.press()
    assert.equal(s.points+s.opponent+s.best,0)
  }
  assert.ok(scores[0]>scores[2] && scores[0]>0 && scores[2]<0)
})
