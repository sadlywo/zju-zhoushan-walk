import { expeditions, photoScore, portraits } from './blueExpedition.js'

const button = (action, title, cls = '') =>
  '<button type="button" class="' + cls + '" data-blue="' + action + '">' + title + '</button>'
const thumbnail = (image, title) => (image ? '<img src="' + image + '" alt="' + title + '" />' : '')
export function projectList(s, log) {
  return (
    '<h3>专项探索　' +
    Object.keys(log.projects).length +
    ' / 6</h3><div class="bwProjects">' +
    Object.entries(expeditions)
      .map(([id, p]) => {
        const best = log.projects[id]
        return button(
          'switch-' + id,
          p.name + '<small>' + p.platform + ' · ' + (best ? '最高 ' + best.score : '未完成') + '</small>',
          s.mode === id ? 'bwBright' : '',
        )
      })
      .join('') +
    '</div>'
  )
}

export function album(log) {
  return (
    '<h3>海洋生物图鉴 · 摄影册　' +
    Object.keys(log.albums).length +
    ' / 4</h3>' +
    '<div class="bwAlbum">' +
    portraits
      .map((p) => {
        const rec = log.albums[p.id]
        return rec
          ? button(
              'inspect-' + p.id,
              thumbnail(rec.image, p.title) +
                p.title +
                '<small>' +
                rec.score +
                '/25 分 · ' +
                rec.depth.toFixed(1) +
                ' m</small>',
            )
          : '<span>' + p.title + '<small>待拍摄</small></span>'
      })
      .join('') +
    '</div>'
  )
}

export function missionEnd(s, result, log) {
  const timedOut = s.timeout
  const summary = s.records
    .map((rec, i) => {
      const measurement = rec.pressure ? rec.pressure.toFixed(2) + ' MPa' : rec.depth.toFixed(1) + ' m'
      return (
        '<div><strong>0' +
        (i + 1) +
        '　' +
        rec.title +
        '</strong><span>' +
        measurement +
        '　' +
        rec.score +
        ' 分</span></div>'
      )
    })
    .join('')
  const tier = !result
    ? ''
    : result.score >= 90
      ? '金奖'
      : result.score >= 78
        ? '银奖'
        : result.score >= 65
          ? '铜奖'
          : '入围'
  return (
    '<div class="bwMenuHead"><span>海洋探索 / ' +
    s.project.name +
    '</span>' +
    button('exit', '回到校园') +
    '</div>' +
    (timedOut
      ? '<h2>本次超时</h2><p>已完成 ' + s.records.length + ' / 4 站。可重新挑战，已拍照片会保存在图鉴中。</p>'
      : '<h2>' +
        (s.mode === 'photo' ? '水下摄影赛 · ' + tier : s.mode === 'rescue' ? '两位落水者已移交' : '探索完成') +
        '　' +
        result.score +
        ' / 100</h2>' +
        '<p>用时 ' +
        result.elapsed +
        ' 秒　个人最高 ' +
        log.projects[s.mode].score +
        ' 分' +
        (result.first ? '　首次完成 ＋¥' + s.project.fee : '') +
        '</p>') +
    '<div class="bwRecordRows">' +
    summary +
    '</div>' +
    (s.mode === 'sub' ? '<p>压力是按当前悬停深度估算的模拟绝对压力，深度增加约十米，压力增加约 0.1 MPa。</p>' : '') +
    (s.mode === 'photo' ? album(log) : '') +
    '<div class="bwRoutes">' +
    button('switch-' + s.mode, '再玩一次') +
    button('projects', '切换项目', 'bwBright') +
    '</div>'
  )
}

export function projectGauge(s, game) {
  const op = s.challenge,
    p = s.target
  const html = op.options
    ? '<div class="bwChoices">' +
      op.options
        .map((_, i) => {
          const j = (p.number + i + 1) % op.options.length
          return button('pick-' + j, i + 1 + '　' + op.options[j])
        })
        .join('') +
      '</div>'
    : '<div class="bwBand"><span style="left:' +
      (100 * op.low) / op.max +
      '%;width:' +
      (100 * (op.high - op.low)) / op.max +
      '%"></span><i></i></div>' +
      '<div class="bwChoices">' +
      button('confirm', '确认　F', 'bwBright') +
      '<output></output></div>'
  return (
    '<div class="bwMenuHead"><strong>' +
    p.title +
    '</strong>' +
    button('cancel', '返回 ×') +
    '</div><p>' +
    p.prompt +
    '</p>' +
    html +
    '<div class="bwVerdict"></div>'
  )
}
export function projectReadout(game) {
  const { s } = game,
    p = s.target,
    d = game.range(),
    z = s.y - p.y
  const points = s.records.reduce((n, r) => n + r.score, 0)
  const distance = (units) => units.toFixed(1) + ' m'
  const speed = s.speed.toFixed(1) + ' m/s'
  const motion = s.mode === 'rescue' ? speed : '深度 ' + distance(-s.y)
  const status = s.project.seconds
    ? Math.ceil(s.remaining) + ' s · ' + motion + ' · ' + points + ' 分'
    : motion + ' · ' + (s.mode === 'farm' ? '气量 ' : '电池 ') + Math.ceil(s.resource) + '%'
  const bearing = Math.atan2(p.x - s.x, s.z - p.z) - s.yaw
  const angle = Math.atan2(Math.sin(bearing), Math.cos(bearing))
  const direction = Math.abs(angle) < 0.24 ? '前方' : Math.abs(angle) > 2.42 ? '后方' : angle < 0 ? '左侧' : '右侧'
  let guide = direction + ' ' + distance(d)
  if (s.mode !== 'rescue' && Math.abs(z) > 0.94) guide += ' · ' + (z > 0 ? '下潜 ' : '上浮 ') + distance(Math.abs(z))
  else if (d < 2.83) guide = '已接近，请' + p.method
  if (s.mode === 'sub' && Math.abs(z) <= 1.1) guide += ' · ' + speed
  if (s.mode === 'photo') {
    const score = photoScore(s.frame, d, s.speed)
    if (score) guide = distance(d) + ' · 预计 ' + score + ' / 25 分'
    else if (d < 0.9) guide = '请退后至 2–3 米'
  }
  if (s.mode === 'rescue' && p.operation === 'throw' && d <= 5)
    guide = d < 1.4 ? '后退，保持 1.4 米以上' : distance(d) + ' · 减速并对准目标'
  if (s.scan > 0) guide = '执行中 · ' + p.method
  return { guide, status, points }
}
