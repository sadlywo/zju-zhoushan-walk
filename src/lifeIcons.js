const marks = {
  gate: 'M8 36V14h6v22m20 0V14h6v22M6 14h10M32 14h10M14 34V21h20v13M8 36h32M19 27h10m-5-11V8m-4 4h8',
  stone:
    'M15 10h22l-4 24H12zM15 10a4 4 0 0 0-4 4l-3 22q0 4 5 4h22a4 4 0 0 1-2-6M20 19h10m-5-5-1 14m-6-4 5-3 6 5',
  court: 'M24 6v6M11 27q4-1 4-6 0-9 9-9t9 9q0 5 4 6zM20 28a4 4 0 0 0 8 0m-4 4v7m-3 2 3-2 4 1M19 22q0-4 3-6',
  market:
    'M13 32c0 8 7 4 11 4s11 4 11-4q0-5-7-10-4-4-8 0-7 5-7 10zM17 16c-5 1-5-8-1-8 4-1 6 7 1 8zm14 0c5 1 5-8 1-8-4-1-6 7-1 8zM10 25c-5 2-7-6-3-8 4-2 7 6 3 8zm28 0c5 2 7-6 3-8-4-2-7 6-3 8z',
  dorm: 'M18 35Q-1 21 10 17q1-6 7-5 7-7 14 0 6-1 7 5 11 4-8 18l2 4H16zM24 33V14m-3 19-6-15m12 15 6-15M11 22l8 11m18-11-8 11',
  dorm2:
    'M7 13q0-3 4-3h26q4 0 4 3v22H7zM14 35l3-6h14l3 6M16 18a3 3 0 1 1 0 6 3 3 0 1 1 0-6h16a3 3 0 1 1 0 6H16',
  dorm3:
    'M10 8h28v32H10zM10 14h28M10 34h28M14 28l7-7 5 5 3-3 5 5M15 11h2m6 0h2m6 0h2M15 37h2m6 0h2m6 0h2M30 18h.1',
  dorm4: 'M34 15H20C3 15 3 36 14 36h18q5 0 5-6v-3l5-2v-7l-5 1zM14 27h16l-3 4H17zM21 26v-8l7 6h-7',
  library: 'M14 8h20v32l-10-7-10 7zM17 20l5-3 5 1 4-3M17 25q4-3 7 0t7 0M24 13v1',
  teaching: 'M7 24q11 6 14-4 6-15 18-4-14-4-11 7 3 9 13 4M8 31q4-3 8 0t8 0 8 0 8 0M9 37h30M14 17l2-2M23 9v1',
  student:
    'M8 13h32v7a4 4 0 0 0 0 8v7H8v-7a4 4 0 0 0 0-8zM30 13v3m0 4v3m0 4v3m0 4v1M19 19v9m0-8 5-1m-5 9c0 3-6 3-6 0s6-3 6 0',
  canteen:
    'M8 22q0-6 16-6t16 6v9q0 6-16 6T8 31zM8 22q0 6 16 6t16-6M13 26v8m6-6v8m10-8v8m6-10v8M17 12q-2-2 0-5m7 5q-2-2 0-5m7 5q-2-2 0-5',
  office: 'M9 16l7-7h16l7 7v22H9zM23 14h2M14 23q2-3 4 0v6q-2 3-4 0zM22 23q2-3 4 0v6q-2 3-4 0zM30 24l3-3v10',
  medical: 'M9 32 32 9l7 7-23 23zM29 12l4 4m-9 1 2 2m-7 3 4 4m-9 1 2 2M11 12h8m-4-4v8',
  hotel: 'M24 26a10 10 0 1 1 3-5l13 13-6 6-4-4 2-2zM14 15a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
  history:
    'M11 8h26v4l2 1v5l-2 1v6l2 1v5l-2 1v7H11v-7l-2-1v-5l2-1v-6l-2-1v-5l2-1zM14 24h20l-4 5H18zM20 24v-6h9v6m-5-6v-5M15 33q4-2 8 0t9 0',
  engineering: 'M24 7a17 17 0 1 0 .1 0M24 12a12 12 0 1 0 .1 0M15 24q6-8 14 0l4-3v6l-4-3q-8 8-14 0M20 23h.05',
  science:
    'M13 14q0-6 11-6t11 6v20q0 6-11 6t-11-6zM13 14q0 6 11 6t11-6M13 22q7 5 11 3t11-2M13 28q6 5 11 3t11 1',
  robot: 'M24 11a14 14 0 1 1-.1 0M24 16a9 9 0 1 1-.1 0M21 22l2-2m5 7-3 3M24 11q15-10 16 0t-4 6',
  harbor:
    'M10 32h28l-4 5H14zM16 32l3-12h10l3 12M18 28h12M21 20v-6h6v6M24 6v3M10 16h4m20 0h4M12 8l4 3m16 0 4-3',
}
export const symbols = {
  book: 'M24 14q-8-6-18-4v26q11-2 18 4 8-6 18-4V10q-10-2-18 4v26m-12-21 6 1m-6 6 6 1',
  home: 'M6 24 24 8l18 16M11 21v19h26V21M21 40V29h6v11',
  paw: marks.market,
  close: 'M12 12l24 24M12 36l24-24',
  arrow: 'M7 24h33M27 11l13 13-13 13',
  star: 'M24 4q2 18 19 20-17 2-19 20Q22 26 5 24 22 22 24 4z',
  tick: 'M7 25l11 10 23-23',
}
export const glyph = (id) =>
  '<svg aria-hidden="true" viewBox="0 0 48 48"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.8" d="' +
  (marks[id] ?? symbols[id]) +
  '"/></svg>'
export const medal = (id) => '<i class="ls-medal">' + glyph(id) + '</i>'

// Portrait features follow the in-world coat, including darker ear points.
export function kitten(coat) {
  const fur = ['#ed9c50', '#858b92', '#434552', '#d78245', '#f1daba'][coat]
  const mark = ['#ae581f', '#454a59', '#292833', '#383442', '#54403d'][coat]
  return `<svg class="ls-cat" viewBox="0 0 96 88" aria-hidden="true">
    <path fill="${fur}" d="M15 34 12 5Q24 2 38 18Q48 14 58 18Q76 3 84 5L81 34Q99 78 48 82-3 78 15 34"/>
    <path fill="${mark}" d="M14 7 31 23 16 32ZM82 7 65 23 80 32Z"/>
    <path fill="#edada0" d="M17 13 28 24 19 28ZM79 13 68 24 77 28Z"/>
    <path fill="${coat === 4 ? mark : '#fff5de'}" d="M21 57Q42 52 48 28 54 52 75 57 69 79 48 79 27 79 21 57"/>
    <path fill="${mark}" d="M37 18l4 13 3-13 5 12 6-12 2 10 3-10M9 40l13 4-13 2m78-6-13 4 13 2"/>
    ${coat === 3 ? '<path fill="#443f42" d="M72 26q17 5 13 25-15 18-27-3-5-13 14-22"/>' : ''}
    <g fill="#26242c"><ellipse cx="31" cy="46" rx="4.2" ry="5.8"/><ellipse cx="65" cy="46" rx="4.2" ry="5.8"/></g>
    <path fill="#d47c78" d="M42 55q6-4 12 0l-6 6z"/>
    <path stroke="#473636" stroke-width="1.7" fill="none" d="M48 60q-5 7-9 2m9-2q5 7 9 2M20 55 3 52m18 7L4 62m72-7 17-3m-18 7 17 3"/>
    </svg>`
}
