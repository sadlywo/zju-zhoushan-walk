// Proportions are relative to total length. Each profile controls both the
// body loft and the positions of fins, eyes and operculum on that surface.
function profile(shape, depth, breadth, mouth, tail, fork, fin, scales, palette, options) {
  const [back, flank, belly, rays, iris] = palette.split(' ').map((s) => '#' + s)
  return { shape, depth, breadth, mouth, tail, fork, fin, scales, back, flank, belly, rays, iris, ...options }
}

export const profiles = {
  bleak: profile('slim', .185, .104, .35, .21, .68, 'short', 49, '315361 b2d5d9 fffaf0 858e84 edcf8f'),
  sleeper: profile('flat', .208, .19, -.13, .18, -.19, 'double', 53, '403829 9b865b e4cca1 6c5a36 d7b96c', { eye: .029 }),
  bream: profile('deep', .375, .135, -.09, .21, .61, 'bream', 32, '263942 98a9a9 f3eabf 51585c d8c887'),
  carp: profile('full', .285, .176, -.31, .184, .44, 'carp', 27, '49412a b68c46 f8dba3 c17135 e9ab4e', { barbels: 2 }),
  chub: profile('slim', .19, .112, .08, .188, .56, 'short', 43, '2a4440 afbf82 f5d5a7 d85d38 f5c754'),
  culter: profile('slim', .154, .088, .56, .174, .68, 'bream', 67, '324253 afc8d0 f7faff 686c75 f7da98', { jaw: .17 }),
  bitterling: profile('deep', .35, .122, .1, .216, .4, 'round', 28, '375043 9dd1ac f5b068 e55b31 f58835', { eye: .036 }),
  gudgeon: profile('slim', .183, .117, .26, .19, .5, 'short', 30, '514738 b2aa7f e6ddcc 978c60 d2b567', { eye: .026 }),

  crucian: profile('full', .326, .159, -.19, .19, .49, 'carp', 24, '2e3735 a1a188 f6edd3 74654d d3b662'),
  yellowCat: profile('cat', .209, .176, -.06, .182, .54, 'cat', 0, '514420 e4b730 fbe4a2 c3861e c9992b', { barbels: 4 }),
  koi: profile('full', .254, .166, -.32, .207, .43, 'carp', 28, 'b6aa8d f5e6d2 fff9ef e8d8bd fbb64a', { barbels: 2 }),
  grass: profile('torpedo', .215, .154, -.13, .166, .5, 'short', 32, '223b31 93995d eedfa0 555c35 e2b95b'),
  bass: profile('bass', .274, .16, .16, .16, .15, 'spiny', 52, '233518 879648 ebdca5 6e7031 e1ad4f', { jaw: .19 }),
  snakehead: profile('long', .156, .146, .07, .15, -.3, 'ribbon', 52, '262622 7c7054 c2b799 514735 ba943d', { jaw: .144 }),
  tilapia: profile('deep', .349, .165, .06, .181, -.13, 'comb', 31, '294a4a 98aba1 e9cfab b96350 c54f2c'),
  redeye: profile('torpedo', .217, .138, .02, .19, .58, 'short', 36, '344533 b5b990 f4ecd7 b46640 f13823'),

  catfish: profile('long', .18, .18, .07, .11, -.27, 'silurus', 0, '222927 655f42 ccb986 736445 d9af58', { barbels: 3, eye: .012, jaw: .143 }),
  riverCat: profile('cat', .192, .176, -.36, .204, .65, 'cat', 0, '38505a 90a3a2 f8eed7 6d8990 d3bb87', { barbels: 4, eye: .014 }),
  mudCarp: profile('full', .239, .146, -.35, .205, .67, 'short', 34, '284541 90b6ae e6e7cf 638c8a e5d8a6'),
  blackCarp: profile('torpedo', .208, .147, -.15, .168, .5, 'short', 34, '15262b 45565d a3a5a2 273942 b49458'),
  mandarin: profile('bass', .312, .171, .19, .17, -.02, 'spiny', 64, '423c24 d4bb63 fae2a3 a5954d c78927', { jaw: .179 }),
  predator: profile('slim', .143, .115, .13, .179, .71, 'short', 69, '273b3d bbb796 f8e6b4 b08744 f6c152', { jaw: .13 }),
  silver: profile('big', .269, .15, .38, .199, .55, 'bream', 78, '324042 bcced2 f4fcfe 859898 d3d2b2', { lowEye: true }),
  bighead: profile('big', .274, .186, .28, .205, .58, 'bream', 68, '252e36 839298 d9e1db 516474 d6b383', { lowEye: true, gill: .355 }),
}

// Station values are half-height and half-beam ratios. A low forehead,
// heavy lower jaw and elongated caudal peduncle need independent curves.
const stations = [0, .03, .10, .22, .37, .54, .73, .91, 1]
const forms = {
  slim:     [[.1,.27,.49,.75,.95,1,.73,.34,.31], [.09,.36,.65,.91,1,.89,.55,.32,.30], [.08,.46,.77,.98,1,.86,.53,.23,.14]],
  torpedo:  [[.1,.32,.59,.86,1,.98,.74,.41,.36], [.1,.41,.74,.92,1,.86,.56,.38,.36], [.09,.51,.77,.98,1,.86,.62,.27,.15]],
  full:     [[.09,.23,.49,.87,1,.93,.66,.38,.36], [.08,.28,.61,.86,1,.86,.58,.36,.39], [.1,.44,.79,.97,1,.87,.58,.27,.16]],
  deep:     [[.06,.22,.5,.86,1,.96,.59,.26,.25], [.07,.27,.58,.89,1,.87,.58,.24,.24], [.1,.46,.78,.94,1,.91,.52,.22,.14]],
  flat:     [[.14,.45,.75,.98,.94,.86,.74,.57,.49], [.13,.48,.78,.97,.99,.75,.49,.41,.43], [.22,.67,.94,1,.84,.63,.42,.22,.14]],
  cat:      [[.1,.31,.64,.86,1,.86,.63,.44,.42], [.11,.44,.69,.94,1,.78,.55,.34,.35], [.17,.53,.86,1,.88,.66,.39,.22,.13]],
  long:     [[.12,.5,.77,.96,1,.94,.85,.64,.53], [.11,.51,.86,1,.93,.78,.63,.47,.41], [.17,.69,.91,1,.89,.73,.53,.35,.19]],
  bass:     [[.12,.25,.51,.91,1,.93,.74,.38,.36], [.08,.27,.71,.93,1,.89,.55,.35,.33], [.13,.53,.82,.99,1,.95,.58,.29,.18]],
  big:      [[.08,.31,.58,.84,.94,1,.68,.3,.29], [.12,.47,.78,.98,1,.87,.59,.31,.31], [.14,.61,.91,1,.91,.76,.47,.26,.14]],
}

export function loft(style, u) {
  const [top, bottom, width] = forms[style.shape]
  let i = 0
  while (i < stations.length - 2 && stations[i + 1] < u) i++
  const t = (u - stations[i]) / (stations[i + 1] - stations[i])
  const blend = (row) => {
    const a = row[i], b = row[i + 1]
    const m = (b - row[Math.max(0, i-1)]) * .5
    const n = (row[Math.min(i+2, row.length - 1)] - a) * .5
    return a + t*t*(3-2*t)*(b-a) + t*(1-t)*((1-t)*m-t*n)
  }
  const h = style.depth / 2
  const y = h * style.mouth * Math.max(0, 1 - u / .37) ** 2
  return {
    x: .5 - u * (1 - style.tail),
    top: y + h * blend(top),
    bottom: y - h * blend(bottom),
    width: style.breadth * .5 * blend(width),
  }
}
