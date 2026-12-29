import { poemGrid, flight, pondGame } from './gameRules.js'

const leaf = (x, y, angle, size, color) => `
  <g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})">
    <path d="M0 0L40 0A40 40 0 1 1 32 -24Z" fill="${color}"/>
    <path d="M-35 1L-5 0M-19 -29L-4 -3M-14 32L-4 4M24 26L6 5M34 3L8 0" stroke="#e9ffe4" stroke-opacity=".23" stroke-width="2"/>
  </g>`

function lotus(x, y, size) {
  return `<g transform="translate(${x} ${y}) scale(${size})">
    <ellipse rx="28" ry="10" fill="#165969" opacity=".4" cy="8"/>
    ${[-70, 70, -36, 36, 0].map((a) => `<path transform="rotate(${a})" d="M0 0Q-19 -10 0 -34Q19 -10 0 0" fill="${a ? '#fe9b9e' : '#ffb7b0'}" stroke="#ffe2d8" stroke-width="1.5"/>`).join('')}
    <ellipse rx="10" ry="5" fill="#ffdb73"/>
  </g>`
}

const pond = `
  <defs>
    <linearGradient id="waterLight" x1="0" y1="0" x2="1" y2="1">
      <stop stop-color="#246461"/><stop offset=".58" stop-color="#3f9692"/><stop offset="1" stop-color="#0b485c"/>
    </linearGradient>
    <pattern id="ripples" width="103" height="64" patternUnits="userSpaceOnUse">
      <path d="M8 17h22m6 4h8m16 24h39m-49 5h23" fill="none" stroke="#b4edcd" opacity=".26" stroke-width="3" stroke-linecap="round"/>
    </pattern>
  </defs>
  <rect width="560" height="250" fill="url(#waterLight)"/>
  <rect width="560" height="250" fill="url(#ripples)"/>
  ${leaf(23, 10, -30, 2, '#246457')}${leaf(94, 24, 40, 1.1, '#79b675')}${leaf(46, 81, 120, 0.7, '#9bc98a')}
  ${leaf(553, 222, -150, 1.9, '#29796a')}${leaf(470, 230, -90, 1.3, '#70a961')}${leaf(393, 212, 5, 0.7, '#aed584')}
  <g fill="none" stroke="#d6fcda" opacity=".4">
    <ellipse cx="490" cy="166" rx="48" ry="9"/><ellipse cx="490" cy="166" rx="34" ry="6"/>
    <ellipse cx="167" cy="73" rx="38" ry="8"/><ellipse cx="167" cy="73" rx="23" ry="4"/>
  </g>`

const dragonfly = `
  <g fill="#e5fffb" stroke="#165064" stroke-width="1.25">
    <path d="M0 0C-38 -22 -31 -37 0 -6C31 -37 38 -22 0 0" />
    <path d="M0 0C-41 3 -26 22 0 5C26 22 41 3 0 0" />
    <rect x="-2" y="-10" width="4" height="37" rx="2" fill="#ff914b"/>
    <ellipse rx="4.5" ry="8" fill="#ffb639"/>
    <circle r="3.6" cx="-3" cy="-10" fill="#16445d"/><circle r="3.6" cx="3" cy="-10" fill="#16445d"/>
  </g>`

// A small ink landscape on the cover, with ginkgo leaves at the fore.
const ink = `
  <rect width="560" height="250" fill="#ece1bf"/>
  <circle cx="380" cy="85" r="50" fill="#ed8f62"/>
  <path d="M0 136L164 62L252 105L300 92L432 160L520 121L560 152V250H0" fill="#9eb3a1"/>
  <path d="M0 154Q120 118 204 127T432 177L560 144V250H0" fill="#688e86"/>
  <path d="M0 173Q147 153 280 172T560 189V250H0" fill="#2a5c5b"/>
  <g transform="translate(161 86)">
    <path d="M-90 52V101H90V52" fill="#c27750"/>
    <path d="M-97 52Q-54 44 -44 22H44Q54 44 97 52V56H-97Z" fill="#143c45"/>
    <path d="M-96 59H96M-83 94H83" stroke="#f6e2b1" stroke-width="4"/>
    ${Array.from({ length: 9 }, (_, i) => `<rect x="${i * 18 - 77}" y="65" width="10" height="19" fill="#285257"/>`).join('')}
  </g>
  <path d="M540 -12Q412 194 266 231" stroke="#25433f" fill="none" stroke-width="6"/>
  ${[
    [500, 49, 78],
    [476, 87, -44],
    [433, 133, 65],
    [370, 178, -30],
    [325, 203, 65],
  ]
    .map(
      ([x, y, r]) => `
    <g transform="translate(${x} ${y}) rotate(${r})">
      <path d="M0 0V-34" stroke="#ad7625" stroke-width="3"/>
      <path d="M0 -20Q4 -46 -40 -55Q-22 -79 -3 -75L0 -59L4 -75Q25 -79 39 -55Q0 -46 0 -20" fill="#efba38"/>
      <path d="M-23 -64L0 -30L21 -64M-8 -68L0 -32L9 -68" fill="none" stroke="#ffe5a6" stroke-width="1.5"/>
    </g>`,
    )
    .join('')}`

// The clock tower is kept to the right, clear of the journal's title.
function pine(x, y, scale, tint) {
  return `<g transform="translate(${x} ${y}) scale(${scale})" fill="${tint}">
    <path d="M-2 6L-1 -59H1L2 6ZM0 -95L-14 -60L-8 -62L-22 -39L-12 -41L-30 -15Q0 -23 30 -15L12 -41L22 -39L8 -62L14 -60Z"/>
    <path d="M0 -87L-12 -62L-6 -64L-18 -42L-1 -52Z" fill="#f6ddb0" opacity=".19"/>
  </g>`
}
const tower = `
  <defs>
    <linearGradient id="riverSky" x2="0" y2="1">
      <stop stop-color="#80bbb4"/><stop offset=".58" stop-color="#fbe0af"/><stop offset="1" stop-color="#ee9b68"/>
    </linearGradient>
    <pattern id="redBrick" width="9" height="6" patternUnits="userSpaceOnUse">
      <path d="M0 0H9M0 3H9M2 0V3M7 3V6" fill="none" stroke="#fcb179" stroke-width=".6" opacity=".45"/>
    </pattern>
  </defs>
  <rect width="560" height="250" fill="url(#riverSky)"/>
  <circle cx="306" cy="76" r="38" fill="#fff3c8"/>
  <path d="M30 66H198Q213 56 232 66H265M274 95H351Q371 80 389 95H410M426 39H473Q498 21 522 39H560"
    stroke="#fff9d6" stroke-width="3" fill="#fff6d0" opacity=".68"/>
  <path d="M0 107L75 55L119 82L154 65L228 104L263 96L318 119L379 86L441 110L501 57L560 90V250H0" fill="#86aaa0"/>
  <path d="M0 123Q137 61 221 122T405 133Q487 76 560 114V250H0" fill="#5e9183"/>
  <path d="M0 129Q184 111 276 148T560 109V250H0" fill="#2f6759"/>
  <path d="M0 171Q62 155 160 188T560 158V250H0" fill="#9db6a0"/>
  <path d="M52 177H186M145 182H216M211 194H310M189 201H258M10 168H99" stroke="#fce5b5" opacity=".78" stroke-width="2"/>
  <g stroke="#315a56" fill="none" stroke-width="1.7" stroke-linecap="round">
    <path d="M196 44q9 -3 14 4q1 -8 10 -9M233 36q7 -2 10 3q1 -6 7 -7M240 54q6 -2 9 3q1 -6 7 -7"/>
  </g>
  ${pine(326,195,.68,'#2d6055')}${pine(295,193,.95,'#336e5e')}${pine(509,178,1.03,'#22544c')}
  <g transform="translate(414 193)">
    <path d="M-89 0V-42H-63V-57H-44V-89H-20V-96H-14V-126H-10V-139H10V-126H14V-96H20V-89H44V-57H63V-42H89V0Z" fill="#be5437"/>
    <path d="M-89 0V-42H-63V-57H-44V-89H-20V-96H-14V-126H-10V-139H10V-126H14V-96H20V-89H44V-57H63V-42H89V0Z" fill="url(#redBrick)"/>
    <path d="M10 -139L17 -135V-126H14V-96H20V-89H44L53 -82V-57H63V-42H89L98 -37V0H89V-42H63V0H58V-57H44V0H38V-89H16V0H11V-96H8V-126H10" fill="#873b2a"/>
    <path d="M-10 -139H10M-15 -126H15M-18 -96H18M-44 -89H44M-63 -57H-44M44 -57H63M-89 -42H-63M63 -42H89M-89 -4H89" stroke="#ffca8c" stroke-width="2"/>
    <path d="M0 -139V-153" stroke="#6c462c" stroke-width="1.5"/>
    <circle cy="-111" r="10.7" fill="#ffedbc" stroke="#563e31" stroke-width="2.7"/>
    <path d="M-5 -115L0 -111L6 -116M0 -120V-118M-9 -111H-7M9 -111H7M0 -102V-104" stroke="#384845" stroke-width="1.8" fill="none"/>
    ${[-78,-52,-28,28,52,78].map((x) => Array.from({length: Math.abs(x) < 40 ? 3 : Math.abs(x) < 60 ? 2 : 1}, (_,i) => `
      <g transform="translate(${x} ${-12-i*23})">
        <path d="M-5 0V-17H5V0Z" fill="#293e3a" stroke="#ef9064"/>
        <path d="M0 0V-17M-5 -11H5" stroke="#d99560"/>
        <path d="M-6 0H6" stroke="#ffd599" stroke-width="2"/>
      </g>`).join('')).join('')}
    <path d="M-7 -80H7V-60H-7V-80M-16 0V-19A16 16 0 0 1 16 -19V0Z" fill="#3b4337"/>
    <path d="M-16 0V-19A16 16 0 0 1 16 -19V0M-19 -19H-13M13 -19H19" stroke="#eea773" stroke-width="3.6" fill="none"/>
    <path d="M0 -80V-60M-7 -73H7" stroke="#f5ac76"/>
    <rect x="-16" y="-53" width="32" height="10" fill="#fdd698"/>
    <text y="-45" fill="#612f22" text-anchor="middle" font-size="7" font-family="serif">经济学馆</text>
  </g>
  <path d="M0 241Q135 210 296 196Q372 189 560 195V250H0" fill="#6d8b54"/>
  <path d="M398 193H430L484 250H287Z" fill="#e8bc83"/>
  <path d="M392 197H436M382 202H441M369 209H448M352 218H456M331 229H465M310 240H475" stroke="#c58b57" stroke-width="2"/>
  ${pine(273,224,1.14,'#194d46')}${pine(230,244,1.53,'#103d39')}${pine(495,211,.91,'#2c6352')}${pine(539,235,1.72,'#183e37')}
  <path d="M0 239Q75 212 125 236Q191 201 238 220Q270 211 303 239Q313 229 344 250H0M459 250Q476 224 492 230Q531 196 560 218V250Z" fill="#123933"/>
  <path d="M310 234l-9 -15 13 9 -1 -16 7 21 10 -8 -8 16M483 229l-2 -16 9 13 5 -15 1 19 12 -4 -11 12" fill="#d99447"/>`

function illustration(campus) {
  if (campus === 'zhijiang') return tower
  return campus === 'xixi'
    ? ink
    : pond +
        lotus(340, 180, 1.7) +
        lotus(429, 125, 1.3) +
        `<g transform="translate(364 98) rotate(-35) scale(1.5)">${dragonfly}</g>`
}

export function cover(campus) {
  return `<svg aria-hidden="true" viewBox="0 0 560 250" preserveAspectRatio="xMidYMid slice">${illustration(campus)}</svg>`
}

// The card is generated entirely from the journal artwork, even when offline.
export async function saveCard(campus, { story, route, state }) {
  const poem = campus === 'xixi'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="1140" viewBox="0 0 560 570"
    font-family="Microsoft YaHei, PingFang SC, sans-serif" fill="#183f41">
    <rect width="560" height="570" fill="#fcf7e9"/>
    <svg width="560" height="250">${illustration(campus)}</svg>
    <text x="28" y="293" font-size="26" font-weight="bold" letter-spacing="3">${story.name}</text>
    <text x="532" y="291" font-size="13" text-anchor="end" letter-spacing="2">浙江大学 · 校园漫游</text>
    ${route
      .map(
        (goal, i) => `<g transform="translate(28 ${312 + i * 78})">
      <path d="M0 0H504" stroke="#ccd4c6"/>
      <g transform="translate(29 39) rotate(-6)" stroke="#b6402d" fill="none">
        <rect x="-27" y="-19" width="54" height="38" rx="6" stroke-width="2"/>
        <rect x="-24" y="-16" width="48" height="32" rx="4"/>
        <text y="6" fill="#b6402d" stroke="none" text-anchor="middle" font-size="18" font-family="KaiTi, STKaiti, serif">${story.pieces[i]}</text>
      </g>
      <text x="78" y="30" font-size="12" fill="#5a786d">${goal.label} · ${state.best[i]} 分</text>
      <text x="78" y="56" font-size="${poem ? 20 : 14}" letter-spacing="${poem ? 5 : 0}">${story.notes[i]}</text>
    </g>`,
      )
      .join('')}
  </svg>`
  const image = new Image()
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  canvas.getContext('2d').drawImage(image, 0, 0)
  const link = document.createElement('a')
  link.download = story.name + '·纪念明信片.png'
  link.href = canvas.toDataURL('image/png')
  link.click()
}

export function playPoem(area, level, story, finish) {
  const line = story.notes[level]
  const { order, tiles } = poemGrid(line)
  const hidden = [2, 5, 1].slice(0, level + 1)
  area.innerHTML = `
    <p>${story.rules} 可用数字键 1–9。</p>
    <div class="verse">${[...line].map(() => '<span></span>').join('')}</div>
    <div class="typeblocks">
      ${tiles.map((letter, i) => `<button data-tile="${i}" aria-label="${i + 1} ${letter}"><sup>${i + 1}</sup>${letter}</button>`).join('')}
    </div>
    <div class="gameTools">
      <span role="status">试着读出空格里的字</span>
      <button class="clue">看全句 −15</button>
    </div>`
  const cells = area.querySelectorAll('.verse span')
  const buttons = area.querySelectorAll('[data-tile]')
  const tip = area.querySelector('[role=status]')
  const clue = area.querySelector('.clue')
  let mistakes = 0,
    next = 0
  function render() {
    cells.forEach((cell, i) => {
      cell.textContent = hidden.includes(i) && i >= next && !clue.disabled ? '□' : line[i]
      cell.className = i < next ? 'lit' : i === next ? 'current' : ''
    })
  }
  render()
  clue.onclick = () => {
    area.focus({ preventScroll: true })
    clue.disabled = true
    clue.textContent = '已提示'
    render()
  }
  function choose(i) {
    if (buttons[i].disabled) return
    if (i !== order[next]) {
      mistakes++
      tip.textContent = '再找找相邻的字 −7'
      buttons[i].animate([{ backgroundColor: '#ff927e' }, { backgroundColor: '#fffdf5' }], 400)
      return
    }
    area.focus({ preventScroll: true })
    buttons[i].disabled = true
    buttons[i].querySelector('sup').textContent = ++next
    render()
    tip.textContent = `已连成 ${next} / ${line.length} 字`
    if (next === line.length) finish(Math.max(1, 100 - mistakes * 7 - (clue.disabled ? 15 : 0)))
  }
  buttons.forEach((b, i) => (b.onclick = () => choose(i)))
  area.onkeydown = (e) => {
    if (!e.repeat && /^[1-9]$/.test(e.key)) choose(+e.key - 1)
  }
}

export function playPond(area, level, story, finish) {
  const game = pondGame(level)
  area.innerHTML = `
    <p>${story.rules}</p>
    <button class="lilyPond" aria-label="拍下蜻蜓">
      <svg viewBox="0 0 560 250" aria-hidden="true">
        ${pond}
        <polyline points="${Array.from({ length: 61 }, (_, i) => {
          const { x, y } = flight(i / 60)
          return x + ',' + y
        }).join(
          ' ',
        )}" fill="none" stroke="#e1fee6" stroke-opacity=".6" stroke-width="2" stroke-dasharray="3 7"/>
        ${game.targets
          .map((t) => {
            const { x, y } = flight(t)
            return `<g class="bloom">${leaf(x, y + 14, -42, 0.95, '#639f5e')}${lotus(x, y + 9, 1.1)}</g>`
          })
          .join('')}
        <circle class="aim" r="${game.radius}" stroke="#ffdf69" fill="#ffdf692e" stroke-width="5"/>
        <g class="dragonfly">${dragonfly}</g>
      </svg>
    </button>
    <div class="gameTools">
      <span role="status">跟着金圈拍 ${game.targets.length} 次</span>
      <button class="clue" aria-pressed="false">慢速</button>
    </div>
    <button class="snap">按下快门 <kbd>空格</kbd></button>`
  const aim = area.querySelector('.aim')
  const bug = area.querySelector('.dragonfly')
  const slow = area.querySelector('.clue')
  const tip = area.querySelector('[role=status]')
  const blooms = area.querySelectorAll('.bloom')
  slow.onclick = () => slow.setAttribute('aria-pressed', slow.getAttribute('aria-pressed') !== 'true')
  let frame, last
  function place() {
    aim.setAttribute('cx', game.target.x)
    aim.setAttribute('cy', game.target.y)
  }
  place()
  function animate(now) {
    if (last)
      game.advance(
        Math.min(0.075, (now - last) / 1000) * (slow.getAttribute('aria-pressed') === 'true' ? 0.45 : 1),
      )
    last = now
    const { x, y } = game.position
    bug.setAttribute('transform', `translate(${x} ${y}) rotate(${Math.sin(now * 0.006) * 16})`)
    aim.setAttribute('fill', game.error <= 1 ? '#ffdf698a' : '#ffdf692e')
    frame = requestAnimationFrame(animate)
  }
  animate(performance.now())
  function snap() {
    const result = game.snap()
    if (!result) return
    if (result.points) return finish(result.points)
    tip.textContent = result.hint + ' ' + game.hits + '/' + game.targets.length
    if (game.hits) blooms[game.hits - 1].style.opacity = 0.45
    place()
  }
  area.querySelector('.snap').onclick = area.querySelector('.lilyPond').onclick = snap
  area.onkeydown = (e) => {
    if (e.code !== 'Space') return
    e.preventDefault()
    if (!e.repeat) snap()
  }
  return () => cancelAnimationFrame(frame)
}
