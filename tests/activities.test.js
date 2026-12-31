import test from 'node:test'
import assert from 'node:assert/strict'
import { createJournal } from '../src/missionJournal.js'
import { rehearsal } from '../src/choirScore.js'
import { turntable } from '../src/fishTurntable.js'

test('主线仅记录实际动作，健身不限顺序，撸猫须三次，重复通关只保存最佳用时',()=>{
  let data
  const open = () => createJournal(()=>data,v=>{data=v})
  const j=open()
  assert(j.start('fitness'))
  j.step(12,{active:true})
  assert.equal(j.completeAction('stroke'),undefined)
  assert.equal(j.completeAction('row').next,1)
  assert.equal(j.completeAction('row'),undefined)
  assert.equal(j.completeAction('bench').next,2)
  assert.equal(j.completeAction('deadlift').next,3)
  assert.equal(j.score,0)
  assert.equal(j.completeAction('squat').reward,100)
  for (const dt of [6,3]) {
    j.start('pet')
    j.step(dt,{active:true})
    assert.equal(j.completeAction('bench'),undefined)
    assert.equal(j.completeAction('stroke').next,1)
    assert.equal(j.completeAction('stroke').next,2)
    assert.equal(j.completeAction('stroke').reward,dt===6?60:0)
  }
  const restored = open()
  assert.deepEqual(restored.best,{fitness:12,pet:3})
  assert.equal(restored.score,160)
  restored.start('fitness')
  restored.completeAction('bench')
  restored.abandon()
  assert.equal(restored.completeAction('row'),undefined)
  assert.equal(open().score,160)
})

test('原力量三项保留积分，首次四项成绩独立计时，跨页重试不重复发分',()=>{
  let data = '{"fitness":32,"survey":18}'
  const open = () => createJournal(()=>data,v=>{data=v})
  const first = open(), other = open()
  assert.equal(first.score,160)
  assert(first.legacyFitness)
  const finish = (j,time) => {
    assert(j.start('fitness'))
    j.step(time,{active:true})
    assert.equal(j.completeAction('squat').next,1)
    assert.equal(j.completeAction('squat'),undefined)
    j.completeAction('row')
    j.completeAction('deadlift')
    const result = j.completeAction('bench')
    assert.equal(result.reward,0)
    assert.equal(j.score,160)
    return result.record
  }
  assert(finish(first,57))
  assert(!open().legacyFitness)
  assert(!finish(other,60))
  assert.equal(open().best.fitness,57)
  assert(finish(open(),54))
  assert.deepEqual(open().best,{fitness:54,survey:18})
})

test('清唱练习按入拍和持续时间打分，长按到底不能自动通关',()=>{
  for (const [bpm,duration] of [[60,0],[84,6],[96,180],[120,120]]) {
    const game=rehearsal(bpm,duration)
    assert(game.cues.length>0)
    if (duration) assert(game.cues.at(-1).to<=duration)
    for (const c of game.cues) {
      game.advance(c.from,true)
      game.advance(c.to,false)
    }
    assert(game.done)
    assert.equal(game.score,100)
    assert.equal(game.best,game.cues.length)
  }
  const held=rehearsal()
  held.advance(held.current.from,true)
  held.advance(held.duration,true)
  assert.equal(held.hits,1)
  assert.equal(held.best,1)
  const silent=rehearsal()
  silent.advance(silent.duration,false)
  assert.equal(silent.score,0)
})

test('鱼获八秒完整旋转一周，可暂停、翻转、放大、重置及减少动态效果',()=>{
  const v=turntable()
  const near=(a,b)=>assert(Math.abs(a-b)<1e-6)
  for(let i=1;i<=4;i++) near(v.step(2).angle,i*Math.PI/2)
  v.toggle()
  const still=v.step(0)
  assert.deepEqual(v.step(12),still)
  v.drag(100,1000)
  near(v.step(2).pitch,Math.PI/2)
  v.detail(.33)
  assert.equal(v.step(1).focus,.33)
  v.magnify(200)
  assert.equal(v.step(1).zoom,3.25)
  v.toggle()
  assert.equal(v.step(1).zoom,1)
  assert.equal(turntable(false).step(2).angle,0)
})
