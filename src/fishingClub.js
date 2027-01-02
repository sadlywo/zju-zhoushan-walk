import { createFishingRanks, scales } from './fishingRanks.js'
import sites from './lakeSites.json' with { type: 'json' }
import './fishingClub.css'

const weight = (g) => (g < 1000 ? g + ' g' : (g / 1000).toFixed(3) + ' kg')
function result(p, rule) {
  if (!p.count) return '尚未上鱼'
  if (rule === 'count') return p.count + ' 尾'
  if (rule === 'types') return p.types + ' 种'
  return weight(p[rule])
}
function text(tag, content) {
  const node = document.createElement(tag)
  node.textContent = content
  return node
}

export function createFishingClub({ net, phone, notify, fishing }) {
  const modal = document.createElement('dialog')
  modal.id = 'fishingClub'
  modal.setAttribute('aria-labelledby', 'fcTitle')
  modal.innerHTML =
    '<div class="fcTop"><div><span></span><h2 id="fcTitle">启真湖垂钓榜</h2></div><button type="button" aria-label="关闭排行榜" id="fcBack">×</button></div>' +
    '<div class="fcHead"><div><small>我的鱼获</small><b></b></div><div><small>最大单尾</small><b></b></div><div><small>总重量</small><b></b></div></div>' +
    '<div class="fcAreas" role="group" aria-label="按钓点筛选"></div>' +
    '<div class="fcRules" role="group" aria-label="排名规则"></div>' +
    '<ol aria-label="实时排名"></ol><p class="fcNote"></p><button id="fcCast">前往垂钓</button>'
  document.body.append(modal)
  const q = (s) => modal.querySelector(s)
  let zone = '',
    by = 'count'
  const ranks = createFishingRanks(net, (catchInfo) => {
    if (
      catchInfo &&
      catchInfo.from !== net.id &&
      !fishing.active &&
      !modal.open &&
      !document.querySelector('dialog[open]')
    ) {
      notify(
        (net.names.get(catchInfo.from) || '队友') +
          ' 在' +
          catchInfo.site.name +
          ' 钓获' +
          catchInfo.species.name +
          ' · ' +
          weight(catchInfo.grams),
      )
    }
    if (modal.open) refresh()
  })
  const groups = [
    ['.fcAreas', [['', '全湖'], ...sites.map((s) => [s.zone, s.zone])]],
    ['.fcRules', Object.entries(scales)],
  ]
  for (const [i, [selector, items]] of groups.entries())
    for (const [key, name] of items) {
      const b = text('button', name)
      b.dataset.filter = key
      b.onclick = () => {
        if (i) by = key
        else zone = key
        refresh()
      }
      q(selector).append(b)
    }
  const close = () => modal.close()
  q('#fcBack').onclick = close
  q('#fcCast').onclick = () => {
    close()
    if (!fishing.active) fishing.start(sites.find((s) => s.zone === zone) || sites[0])
  }
  function refresh() {
    const scores = ranks.standings(by, zone),
      owner = scores.find((p) => p.mine)
    q('.fcTop span').textContent = ranks.online ? '同一房间　/　' + scores.length + ' 人' : '单人垂钓　/　本次漫游'
    modal.querySelectorAll('.fcHead b').forEach((el, i) => {
      el.textContent = [owner.count + ' 尾', weight(owner.best), weight(owner.total)][i]
    })
    for (const [i, [selector]] of groups.entries())
      for (const button of q(selector).children) {
        button.setAttribute('aria-pressed', button.dataset.filter === (i ? by : zone))
      }
    q('ol').replaceChildren(
      ...scores.map((p) => {
        const row = document.createElement('li')
        row.classList.toggle('mine', p.mine)
        row.classList.toggle('top', p.rank === 1)
        const n = text('div', p.name + (p.mine && ranks.online ? '　· 我' : ''))
        n.append(
          text(
            'small',
            p.trophy
              ? p.trophy.species.name +
                  ' · ' +
                  p.trophy.site.zone +
                  ' · ' +
                  weight(p.best) +
                  ' / ' +
                  p.trophy.length.toFixed(1) +
                  ' cm'
              : '等待第一尾鱼',
          ),
        )
        const v = text('strong', result(p, by))
        if (p.count) v.append(text('small', by === 'count' ? p.types + ' 种 · ' + weight(p.total) : p.count + ' 尾'))
        row.append(text('span', p.rank || '–'), n, v)
        return row
      }),
    )
    q('.fcNote').textContent =
      (ranks.online
        ? '只统计本房间内成功上钩并收线的鱼获，同分并列，离队后移出榜单。'
        : '按 O 创建或加入房间，与队友同湖比拼。单人鱼获只统计本次漫游。') + '放流保留成绩，历史纪录见鱼类图鉴。'
    q('#fcCast').hidden = fishing.active
    q('#fcCast').textContent = '前往' + (sites.find((s) => s.zone === zone) || sites[0]).name
  }
  function open() {
    if (modal.open || document.querySelector('dialog[open]')) return
    refresh()
    modal.showModal()
  }
  modal.onkeydown = (e) => {
    e.stopPropagation()
    if (e.code === 'KeyE') close()
  }
  modal.onkeyup = (e) => e.stopPropagation()
  phone.register('angling', '垂钓榜', 'catch', open)
  fishing.ranking(open)
  ranks.sync()
  return { receive: ranks.receive, sync: ranks.sync, catch: ranks.catch, open }
}
