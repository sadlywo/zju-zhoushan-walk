import test from 'node:test'
import assert from 'node:assert/strict'
import { pixelRatio, resolutionScale } from '../src/display.js'

test('舟山跟随玉泉的自动画质像素上限，旋转屏幕后保持预算', () => {
  for (const [w, h, mobile, limit] of [
    [844, 390, true, 1250000],
    [1180, 820, true, 1250000],
    [3840, 2160, false, 2304000],
    [1440, 850, false, 2304000],
  ]) {
    const scale = pixelRatio(w, h, 3, mobile)
    assert.equal(scale, pixelRatio(h, w, 3, mobile))
    assert.ok(scale > 0 && scale <= 1.52)
    assert.ok(w * h * scale * scale <= limit + 1)
  }
  assert.equal(pixelRatio(1280, 720, 1, false), 1)
})

test('连续掉帧有分辨率下限，稳定的 30 Hz 无需降档，恢复后可回到原始画质', () => {
  let scale = 1
  assert.equal(resolutionScale(1, 30, 60), 1)
  assert.equal(resolutionScale(0.9, 46, 46), 0.9)
  for (let i = 0; i < 20; i++) scale = resolutionScale(scale, 21, 42)
  assert.equal(scale, 0.63)
  for (let i = 0; i < 20; i++) scale = resolutionScale(scale, 60, 60)
  assert.equal(scale, 1)
})
