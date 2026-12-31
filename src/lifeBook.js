import { dormRooms } from './dorms.js'
import { breeds, builds, coats } from './catModel.js'
import { glyph, kitten, medal } from './lifeIcons.js'

const tabInfo = { home: ['宿舍', 'home'], album: ['藏品册', 'book'], cats: ['校园猫', 'paw'] }
const num = (n) => String(n).padStart(2, '0')
const zones = ['校园漫步', '宿舍记忆', '课堂内外', '海岛日常', '海洋探索']
const details = { dorm: '包裹自取', dorm2: '共享自习', dorm3: '会客沙发', dorm4: '自助洗衣' }
const size = (r) => (r.capacity === 2 ? '两人间' : '三人间')
const address = (building, r, bed) => building.name + ' · ' + r.name + ' · ' + bed + '号床'

export function createLifeBook({ items, cats, save, dorms, current, go, track, relocate, notify, rest }) {
  const panel = document.createElement('dialog')
  panel.id = 'lifeBook'
  panel.setAttribute('aria-label', '舟山生活手账')
  document.body.append(panel)
  let page, selected, bed, found, picture
  const house = (kind) => dorms.find((e) => e.kind === kind)
  const bedroom = () => dormRooms(selected.kind).find((r) => r.number === selected.number)
  function open(tab = 'home', initial) {
    const kind = initial?.kind ?? current()?.e.kind
    const site = house(kind)
    const home = save.home
    const stay = site?.kind ?? home?.kind ?? 'dorm'
    selected = { kind: stay, number: initial?.number ?? (home?.kind === stay ? home.number : '101') }
    bed = initial?.bed ?? (home?.kind === stay && home.number === selected.number ? home.bed : 1)
    picture = null
    found = null
    show(tab)
    panel.showModal()
  }
  function show(tab) {
    page = tab
    panel.className = ''
    panel.innerHTML = `
      <div class="ls-head">
        <div class="ls-brand"><small>浙江大学　/　舟山校区</small><strong>生活手账</strong></div>
        <div class="ls-tabs">${Object.entries(tabInfo)
          .map(
            ([id, [name, icon]]) =>
              `<button data-tab="${id}" aria-pressed="${id === tab}">${glyph(icon)}${name}</button>`,
          )
          .join('')}</div>
        <button class="ls-close" data-close aria-label="关闭">${glyph('close')}</button>
      </div>
      <div class="ls-body">${tab === 'home' ? residence() : tab === 'cats' ? colony() : album()}</div>`
  }
  function residence() {
    const h = save.home,
      site = house(selected.kind),
      r = bedroom()
    const homeHere = h && h.kind === selected.kind && h.number === r.number
    const onsite = current()?.e === site
    const taken = homeHere && h.bed === bed
    const rooms = dormRooms(site.kind)
    const plan = rooms.length === 6 ? [4, 5, 2, 3, 0, 1] : [2, 3, 0, 1]
    return `
      <div class="ls-summary">
        <div><small>我的床位</small>
        <h3>${
          h
            ? address(
                house(h.kind),
                dormRooms(h.kind).find((d) => d.number === h.number),
                h.bed,
              )
            : '选择想住的宿舍'
        }</h3></div>
        ${
          h
            ? '<div class="ls-actions"><button data-cancel-home>退宿</button><button class="ls-primary" data-return>回寝</button></div>'
            : '<p>到楼内登记，入住后可随时回寝。</p>'
        }
      </div>
      <div class="ls-wings">${dorms.map((e) => `<button data-wing="${e.kind}" aria-pressed="${site === e}">${e.name}</button>`).join('')}</div>
      <div class="ls-split">
        <div>
          <div class="ls-plan" style="--rows:${rooms.length / 2 + 1}">${plan
            .map((i) => {
              const p = rooms[i]
              return `<button aria-pressed="${p === r}" data-room="${p.number}"><b>${p.name}</b><small>${size(p)}${h?.kind === site.kind && h.number === p.number ? ' · 已入住' : ''}</small></button>`
            })
            .join('')}<i>走<br>廊</i><small>入住登记</small><small>${details[site.kind]}</small></div>
          <div class="ls-door">↑　入 口</div>
        </div>
        <div class="ls-choice"><h3>${r.name}　${size(r)}</h3>
          <p>${r.capacity === 2 ? '两张单人床，床边配有独立书桌。' : '上床下桌，阅读角就在窗边。'}<br>选择床号可以登记或换床。</p>
          <div class="ls-beds">${r.beds.map((b) => `<button data-bed="${b.number}" aria-pressed="${bed === b.number}">${b.number}号床</button>`).join('')}</div>
          <div class="ls-actions">
          <button data-tour>参观房间</button>
          ${
            !onsite
              ? '<button class="ls-primary" data-desk>去登记台</button>'
              : taken
                ? '<button class="ls-primary" data-rest>回床休息</button>'
                : '<button class="ls-primary" data-checkin>' + (h ? '换到此床' : '确认入住') + '</button>'
          }
          </div>
          ${taken && onsite ? '<small>回床可查看今日分数，确认过夜才会进入下一天。</small>' : ''}
        </div>
      </div>`
  }
  function colony() {
    const n = cats.filter((c) => save.bonds[c.id]).length
    return `<div class="ls-summary"><div><small>相识记录</small><h3>遇见了 ${n} / ${cats.length} 只猫</h3></div>
      <p>找到猫咪，走近按 E 摸摸它。按住可继续抚摸。</p></div>
      <div class="ls-portraits">${cats
        .map((c, i) => {
          const hearts = save.bonds[c.id]
          return `<button data-cat="${i}">${kitten(c.coat)}
        <span><b>${c.name} <small>· ${builds[c.build]}</small></b><small>${breeds[c.breed]} · ${coats[c.coat]}</small>
        <small class="ls-hearts">${'♥'.repeat(hearts)}${'♡'.repeat(5 - hearts)}</small>
        <strong>${c.entry.name} ${glyph('arrow')}</strong></span></button>`
        })
        .join('')}</div>`
  }
  function album() {
    const n = save.badges.size
    if (picture) {
      const have = save.badges.has(picture.id)
      return `<button data-back class="ls-back">←　藏品册</button>
        <div class="ls-object ${have ? '' : 'sealed'}" data-set="${Math.floor(picture.index / 4)}">
          ${medal(picture.id)}
          <small>${zones[Math.floor(picture.index / 4)]}　/　${num(picture.index + 1)}</small>
          <h3>${have ? picture.name : picture.place}</h3>
          <b>${have ? picture.place + ' · ' + picture.target : (picture.area ?? '户外')}</b>
          <p>${have ? picture.story : picture.clue}</p>
          ${have ? '' : '<button class="ls-primary" data-track>前往附近 ' + glyph('arrow') + '</button>'}
        </div>`
    }
    return `<div class="ls-summary"><div><small>${n === 20 ? '全套集齐 · 海岛收藏家' : '舟山限定收藏'}</small>
        <h3>${n} / 20　件纪念物</h3></div><p>点格子查看线索。走近实物调查后，再把藏品收入手账。</p></div>
        <div class="ls-progress"><div style="width:${5 * n}%"></div></div>
        <div class="ls-grid">${items
          .map((o, i) => {
            const have = save.badges.has(o.id)
            return `<button class="${have ? 'obtained' : 'sealed'}" data-card="${i}" data-set="${Math.floor(i / 4)}">
              <small>${num(i + 1)}</small>${medal(o.id)}<b>${have ? o.name : o.place}</b></button>`
          })
          .join('')}</div>`
  }
  function reveal(item, screen) {
    found = item
    page = 'found'
    panel.className = 'ls-reveal'
    panel.style.setProperty('--start-x', screen.x - innerWidth / 2 + 'px')
    panel.style.setProperty('--start-y', screen.y - innerHeight / 2 + 'px')
    panel.innerHTML = `<button class="ls-close" data-close aria-label="先不收藏">${glyph('close')}</button>
      <div class="ls-object" data-set="${Math.floor(item.index / 4)}">
        <small>发现纪念物　/　${num(item.index + 1)}</small>
        ${medal(item.id)}<h3>${item.name}</h3>
        <b>${item.place} · ${item.target}</b>
        <p>${item.story}</p>
        <button autofocus data-collect class="ls-primary">${glyph('book')}收入手账　<kbd>E</kbd></button>
      </div>`
    panel.showModal()
  }
  function collect() {
    if (!found || !panel.open) return
    const item = found
    found = null
    panel.close()
    if (save.collect(item)) {
      const n = save.badges.size
      if (n === items.length) {
        open('album')
        notify('20 件纪念物已集齐 · 海岛收藏家')
      } else notify('已收藏「' + item.name + '」　' + n + ' / 20')
    }
  }
  panel.addEventListener('keydown', (e) => {
    e.stopPropagation()
    if (e.repeat) return
    if (e.code === 'KeyI') panel.close()
    if (e.code === 'KeyE' && page === 'found') collect()
  })
  panel.onclick = (event) => {
    const btn = event.target.closest('button')
    if (!btn) return
    const data = btn.dataset
    if ('close' in data) return panel.close()
    if ('collect' in data) return collect()
    if (data.tab) {
      picture = null
      return show(data.tab)
    }
    if ('back' in data) {
      picture = null
      return show('album')
    }
    if ('card' in data) {
      picture = items[+data.card]
      return show('album')
    }
    if ('track' in data) {
      panel.close()
      return track(picture)
    }
    if ('cat' in data) {
      panel.close()
      return go('cat', cats[+data.cat])
    }
    if ('cancelHome' in data) {
      btn.textContent = '确认退宿'
      delete data.cancelHome
      data.checkout = ''
      return
    }
    if ('checkout' in data) {
      relocate(null)
      return show('home')
    }
    if ('return' in data) {
      panel.close()
      return go('home', save.home)
    }
    if ('wing' in data || 'room' in data || 'bed' in data) {
      if (data.wing) {
        selected.kind = data.wing
        // The Longquan buildings end at 104. Keep the same side of the
        // corridor if a visitor switches over from a new Zunyi double.
        if (!bedroom()) selected.number = selected.number === '106' ? '104' : '103'
      }
      if (data.room) selected.number = data.room
      bed = +data.bed || 1
      const scroll = panel.querySelector('.ls-body').scrollTop
      show('home')
      panel.querySelector('.ls-body').scrollTop = scroll
      return
    }
    const entry = house(selected.kind)
    if ('tour' in data || 'desk' in data) {
      panel.close()
      return go('tour' in data ? 'tour' : 'desk', entry, bedroom(), bed)
    }
    if (current()?.e !== entry) return
    if ('checkin' in data) {
      panel.close()
      relocate({ ...selected, bed })
    }
    if ('rest' in data) {
      panel.close()
      go('home', save.home)
      rest()
    }
  }
  return { open, reveal }
}
