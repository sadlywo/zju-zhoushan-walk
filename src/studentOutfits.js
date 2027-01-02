import * as T from 'three'

const styles = {
  cardigan: { coat: '#d47e84', sleeve: '#d47e84', braid: '#ffe9cd', pants: '#536984', flare: 0.37, hem: 0.02 },
  varsity: { coat: '#315281', sleeve: '#fff1d7', braid: '#ffce80', pants: '#b6af9f', flare: 0.22, hem: 0.011 },
  sailor: { coat: '#f8f0da', sleeve: '#f8f0da', braid: '#225748', pants: '#343e53', flare: 0.08, hem: 0 },
}
// Alternate dyes and sewn panels share the same fitted pattern and skeleton.
styles.sunset={...styles.varsity,cut:styles.varsity,coat:'#943f48',sleeve:'#f1dbc2',braid:'#e4ac73',pants:'#403c45'}
styles.regatta={...styles.varsity,cut:styles.varsity,coat:'#134b60',sleeve:'#efa147',braid:'#fbefc9',pants:'#2e4654'}
styles.almond={...styles.cardigan,cut:styles.cardigan,coat:'#d4ae7a',sleeve:'#d4ae7a',braid:'#694938',pants:'#56483d'}
styles.fog={...styles.cardigan,cut:styles.cardigan,coat:'#749ab5',sleeve:'#749ab5',braid:'#f4fbfe',pants:'#3f4c63'}
styles.reef={...styles.sailor,cut:styles.sailor,coat:'#ec836a',sleeve:'#eb8469',braid:'#ffefdf',pants:'#473751'}
// The track companions have their own fabrics, leaving selectable outfits untouched.
styles.bluebird = { ...styles.cardigan, cut: styles.cardigan, coat: '#22a8b7', sleeve: '#22a8b7', braid: '#baf6e7' }
styles.tabby = { ...styles.varsity, cut: styles.varsity, coat: '#f1b329', sleeve: '#ffd660', braid: '#633a1c' }
styles.rabbit = { ...styles.sailor, cut: styles.sailor, coat: '#fffefb', sleeve: '#fffefb', braid: '#8a435b' }
const { sin, abs, exp } = Math
const { smoothstep: ease } = T.MathUtils
const bell = (t) => exp(-t * t)

// Pattern pieces for the front panel, in millimetres on the unposed model.
// The projected fabric coordinates follow the skinning, not a camera-facing quad.
function panel(style) {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 1152
  const c = canvas.getContext('2d')
  c.scale(1.5, 1.5)
  c.translate(256, 708)
  function shape(fill, points, width = 0) {
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, -y)
    if (width) {
      c.lineWidth = width
      c.strokeStyle = fill
      c.stroke()
    } else {
      c.fillStyle = fill
      c.fill()
    }
  }
  function circle(fill, x, y, r) {
    c.fillStyle = fill
    c.beginPath()
    c.arc(x, -y, r, 0, 2 * Math.PI)
    c.fill()
  }
  function patch(text, x, y, font, color, edge, border) {
    c.font = font
    c.textAlign = 'center'
    c.strokeStyle = edge
    c.lineWidth = border
    if (border) c.strokeText(text, x, -y)
    c.fillStyle = color
    c.fillText(text, x, -y)
  }
  function button(y) {
    circle('#30193273', 1, y - 2, 11)
    circle('#866347', 0, y, 9)
    circle('#fff5d9', 0, y + 1, 8)
    circle('#d4af89', 0, y + 1, 6)
    circle('#f4d7af', 0, y, 5)
    for (const s of [-1, 1]) circle('#86634b', 2 * s, y, 1.3)
    circle('white', -4, y + 5, 1.75)
  }

  c.fillStyle = style.coat
  c.fillRect(-256, -708, 512, 768)
  if ((style.cut ?? style) === styles.cardigan) {
    const aqua = style === styles.bluebird||style===styles.fog
    for (const s of [-1, 1]) {
      for (let column = 35; column < 150; column += 23) {
        const cable = [[s * column, 0]]
        for (let y = 1; y < 640; y += 2) cable.push([s * (column + 3 * sin(0.15 * y)), y])
        shape(aqua ? '#0d5c783c' : '#92394c3c', cable, 8)
        shape(aqua ? '#cffcf363' : '#ffdedb63', cable, 5)
      }
      const pocket = [
        [s * 54, 201],
        [s * 53, 114],
        [s * 87, 100],
        [s * 135, 113],
        [s * 136, 205],
      ]
      shape(aqua ? '#156580' : '#98364e', pocket, 5)
      shape(aqua ? '#33b5bf' : '#de8c93', pocket)
      shape(
        aqua ? '#7bd7dd' : '#eaa3a0',
        [
          [s * 52, 201],
          [s * 136, 205],
        ],
        20,
      )
      shape(
        style.braid,
        [
          [s * 52, 202],
          [s * 136, 206],
        ],
        4,
      )
    }
    shape('#fff6de', [
      [-123, 708],
      [-93, 596],
      [0, 371],
      [93, 596],
      [123, 708],
    ])
    const v = [
      [-112, 708],
      [-99, 590],
      [0, 362],
      [99, 590],
      [112, 708],
    ]
    for (const [base, width, color] of [
      [631, 4, '#efdebb'],
      [638, 4, '#f7edd3'],
    ]) {
      shape(
        color,
        Array.from({ length: 35 }, (_, i) => [(i - 17) * 6, base + 27 * ((i - 17) / 17) ** 2]),
        width,
      )
    }
    shape(aqua ? '#10586c' : '#883245', v, 41)
    shape(aqua ? '#128093' : '#cb6a78', v, 36)
    shape(style.braid, v, 8)
    shape(
      aqua ? '#0d5e73' : '#81384b',
      [
        [-1, 362],
        [-1, 0],
      ],
      43,
    )
    shape(
      aqua ? '#1da6b8' : '#dc7d88',
      [
        [0, 362],
        [0, 0],
      ],
      39,
    )
    shape(
      aqua ? '#8ef3f3' : '#f5b2ae',
      [
        [-17, 366],
        [-17, 0],
      ],
      3,
    )
    for (let y = 111; y <= 364; y += 61) button(y)
    const chain = Array.from({ length: 35 }, (_, i) => [(i - 17) * 5, 529 + 98 * ((i - 17) / 17) ** 2])
    shape('#a37c55', chain, 2.6)
    circle('#916643', 0, 524, 9)
    circle('#ebce83', 0, 525, 8)
    circle('#fff5dc', -2, 527, 3)
  } else if ((style.cut ?? style) === styles.varsity) {
    for (const s of [-1, 1]) {
      const pocket = [
        [s * 130, 276],
        [s * 58, 149],
      ]
      shape('#172743', pocket, 23)
      shape('#ffebce', pocket, 16)
      shape('#c7a676', pocket, 2)
    }
    shape(
      '#1b304f',
      [
        [0, 0],
        [0, 692],
      ],
      39,
    )
    shape(
      '#355c91',
      [
        [1, 0],
        [1, 692],
      ],
      35,
    )
    shape(
      '#ffebce',
      [
        [-18, 0],
        [-18, 692],
      ],
      3,
    )
    const collar = Array.from({ length: 35 }, (_, i) => [(i - 17) * 5, 616 + 79 * ((i - 17) / 17) ** 2])
    shape('#ece5ce', collar)
    shape('#132f5b', collar, 42)
    shape('#ffebce', collar, 21)
    shape('#315281', collar, 9)
    for (let y = 103; y <= 600; y += 78) button(y)
    patch(style===styles.regatta?'帆':'Z', 80, 422, '900 105px Georgia,serif', '#fff0cf', '#dea642', 8)
    patch('1897', 78, 398, 'bold 18px Georgia,serif', '#fff0cf')
    patch(style===styles.regatta?'SAIL':style===styles.sunset?'Island':'Ocean', -75, 457, 'bold italic 26px Georgia,serif', '#f6e4c4')
    for (let y = 433; y <= 449; y += 8)
      shape(
        '#f5be70',
        [
          [-107, y],
          [-86, y + 3],
          [-67, y - 3],
          [-46, y],
        ],
        2.5,
      )
  } else {
    for (const s of [-1, 1]) {
      const welt = [
        [s * 126, 99],
        [s * 126, 144],
        [s * 80, 221],
        [s * 80, 244],
      ]
      shape('#bda78e', welt, 6)
      shape('#f8eed9', welt, 4)
    }
    shape(
      '#b6a78b',
      [
        [-126, 100],
        [126, 100],
      ],
      2,
    )
    shape(
      '#c5b99c',
      [
        [-81, 244],
        [81, 244],
      ],
      2,
    )
    for (const [dy, thickness] of [
      [-24, 7],
      [0, 13],
    ]) {
      shape(
        style.braid,
        [
          [-214, 410 + dy],
          [0, 327 + dy],
          [214, 410 + dy],
        ],
        thickness,
      )
    }
    patch('Z J U', 0, 416, '900 54px Georgia,serif', style.braid, '#d7bc79', 4)
    patch('ZHOUSHAN', 0, 389, 'bold 17px Arial,sans-serif', style.braid)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

// Keep the CC0 shoe normal maps and the character's skin colours. All three
// outfits share a single shader variant, including the cuff and outseam weave.
function fabric(source, style) {
  const material = source.cloth.clone()
  const map = panel(style)
  const tones = new T.Matrix3().fromArray(
    [style.coat, style.sleeve, style.braid].flatMap((hex) => new T.Color(hex).toArray()),
  )
  material.name = 'Campus knit'
  material.onBeforeCompile = (shader) => {
    shader.uniforms.frontPanel = { value: map }
    shader.uniforms.tones = { value: tones }
    shader.uniforms.band = { value: (style.cut ?? style) === styles.cardigan ? 0 : 1 }
    const vars = 'varying vec4 panelPoint;\n'
    shader.vertexShader =
      vars +
      'attribute float region;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\npanelPoint = vec4(position,region);',
      )
    shader.fragmentShader =
      vars +
      'uniform sampler2D frontPanel; uniform mat3 tones; uniform float band;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
        vec3 g = panelPoint.xyz;
        float x = abs(g.x);
        float part = panelPoint.w;
        if (part > 2.5) diffuseColor.rgb = vec3(1.);
        else if (part > .5 && part < 1.5) {
          float sleeve = smoothstep(.189,.202,x) * smoothstep(.623,.668,x + g.y);
          float arm = (x - g.y + .812)*.5;
          float hem = mix(g.y - .081,.572-arm,sleeve);
          float knit = mix(g.x,g.y+x,sleeve);
          float fade = 1.-smoothstep(.0025,.008,fwidth(knit));
          float grain = .5 + .5*cos(knit*1220.)*sin(g.y*1950.);
          vec3 chest = texture2D(frontPanel,(g.xy+vec2(.256,.06))/vec2(.512,.768)).rgb;
          vec3 coat = mix(tones[0],chest,smoothstep(-.024,.024,g.z));
          vec3 fabric = mix(coat,tones[1],sleeve);
          float border = 1.-smoothstep(-.002,.002,hem);
          float stripeDist = min(abs(hem+.014), abs(hem+.029));
          float stripe = band * (1.-smoothstep(.002,.005+fwidth(hem),stripeDist));
          vec3 cuff = mix(tones[0]*.82,tones[2],stripe) * (1. + .13 * fade * cos(knit*1500.));
          float accent = abs(arm-.327);
          float seam = min(abs(accent-.027),accent*.42);
          fabric = mix(fabric, tones[2], band*sleeve*.92*(1.-smoothstep(.003,.006+fwidth(arm),seam)));
          diffuseColor.rgb = mix(fabric,cuff,border) * (.97 + .09*fade*grain);
        } else if (part > 1.5) {
          float edge = abs(abs(g.z+.034)-.006);
          float welt = (1.-smoothstep(.001,.002+fwidth(edge),edge))*smoothstep(.126,.16,x);
          float grain = (1.-smoothstep(.001,.003,fwidth(g.x)))*sin(1340.*g.x+690.*g.y);
          float wash = .05*cos(46.*x + 5.*g.y);
          diffuseColor.rgb = vec3(1. + .39*welt + .04*grain + wash);
        }`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `vec3 skinNormal = normal;
         #include <normal_fragment_maps>
         if (part > 2.5) normal = skinNormal;`,
        )
  }
  return material
}

// Garments use the fitted MakeHuman profile supplied by dress(). Preserve
// the binding at the wrists, ankles and collar as well as every joint.
function pattern(source, parts, fit, style) {
  const position = fit.position.clone()
  const normal = fit.normal.clone()
  const triangles = source.index.array
  const p = new T.Vector3()
  const seams = new Map()
  const groups = []
  for (let i = 0; i < position.count; i++) {
    const piece = source.labels[i]
    if (piece !== parts.sweater && piece !== parts.trousers) continue
    p.fromBufferAttribute(position, i)
    const { x, y, z } = p
    const a = abs(x)
    if (piece === parts.sweater) {
      const waist = bell((y - 0.232) / 0.117)
      const chest = bell((y - 0.417) / 0.102)
      const front = ease(z, -0.07, 0.062)
      const torso = 1 - ease(a, 0.16, 0.235)
      const arm = (a - y + 0.812) / 2
      const shoulder = ease(a, 0.099, 0.24) * bell((y - 0.6) / 0.103)
      const roll =
        0.005 +
        0.0035 * bell((arm - 0.517) / 0.064) +
        0.003 * sin(126 * arm + z * 19) * bell((arm - 0.49) / 0.095) -
        0.009 * bell((arm - 0.445) / 0.032)
      const sleeve = ease(a, 0.257, 0.339) * (1 - ease(arm, 0.548, 0.602))
      const drape = 0.004 * sin(67 * y + x * 33) * bell((y - 0.197) / 0.16)
      const lapel = style === styles.cardigan ? Math.max(0, (y - 0.362) * 0.44) : 0
      const hem = 1 - ease(y, 0.034, 0.178)
      const collar = style === styles.sailor ? 0 : ease(y, 0.588, 0.742)
      p.x *= 1 - torso * (0.036 * waist + 0.012 * chest) - 0.056 * shoulder + 0.017 * hem - 0.3 * collar
      p.y += style.hem * (1 - ease(y, 0.02, 0.36)) - 0.024 * shoulder - 0.01 * collar
      p.z += (z + 0.036) * 0.092 * hem
      p.z +=
        torso *
        ((z + 0.014) * (-0.11 * waist) +
          drape +
          front * (chest * (0.009 + 0.013 * bell((a - 0.074) / 0.071)) + 0.007 * bell((a - lapel) / 0.027)))
      const cuff = roll * sleeve
      p.x += Math.sign(x) * cuff * (a + y - 0.811) * 7
      p.y += cuff * (a + y - 0.811) * 7
      p.z += cuff * (z + 0.026 - 0.077 * ease(arm, 0.43, 0.64)) * 13
    } else {
      const calf = ease(-y, 0.25, 0.871)
      const tucked = ease(y, -0.106, 0.013)
      const axis = Math.sign(x) * (0.104 + 0.007 * calf)
      const widening = style.flare * calf
      p.x += (x - axis) * widening - 0.068 * tucked * x
      p.z += (z + 0.035) * (widening * 0.84 - 0.119 * tucked)
      p.y -= style.flare * 0.079 * ease(-y, 0.668, 0.92)
    }
    const key = [x, y, z].join(',')
    if (!seams.has(key)) seams.set(key, new T.Vector3())
    groups[i] = seams.get(key)
    position.setXYZ(i, p.x, p.y, p.z)
  }

  // Area-weighted normals across the duplicates on the original UV seams.
  const u = new T.Vector3(),
    v = new T.Vector3()
  for (let i = 0; i < triangles.length; i += 3) {
    const a = triangles[i],
      b = triangles[i + 1],
      c = triangles[i + 2]
    if (!groups[a]) continue
    p.fromBufferAttribute(position, a)
    u.fromBufferAttribute(position, b).sub(p)
    v.fromBufferAttribute(position, c).sub(p)
    u.cross(v)
    groups[a].add(u)
    groups[b].add(u)
    groups[c].add(u)
  }
  for (const sum of seams.values()) sum.normalize()
  groups.forEach((n, i) => normal.setXYZ(i, n.x, n.y, n.z))

  const omit = new Set([parts.hood, ...parts.cords])
  const index =
    style === styles.sailor
      ? source.index
      : new T.BufferAttribute(
          triangles.filter((i) => !omit.has(source.labels[i])),
          1,
        )
  return { position, normal, index }
}

const patterns = new WeakMap()
const fabrics = new WeakMap()

// The original thigh influences can lift the hem on the passing leg as
// far as the pocket. Transfer part of that weight to the existing hip joint.
// Only the bottom of the jacket changes. The same weights fit every style.
const hems = new WeakMap()
function hemWeights(source, parts) {
  if (hems.has(source)) return hems.get(source)
  const { position, skinIndex, skinWeight } = source.attributes
  const weights = skinWeight.clone()
  for (let i = 0; i < position.count; i++) {
    if (source.labels[i] !== parts.sweater || abs(position.getX(i)) > 0.25) continue
    const blend = 0.65 * (1 - ease(position.getY(i), 0.073, 0.195))
    if (!blend) continue
    let hips = -1
    for (let j = 0; j < 4; j++) if (skinIndex.getComponent(i, j) === 0) hips = j
    if (hips === -1) continue
    let shift = 0
    for (let j = 0; j < 4; j++) {
      const bone = skinIndex.getComponent(i, j)
      if (bone !== 47 && bone !== 51) continue
      const weight = skinWeight.getComponent(i, j)
      shift += weight * blend
      weights.setComponent(i, j, weight * (1 - blend))
    }
    weights.setComponent(i, hips, skinWeight.getComponent(i, hips) + shift)
  }
  hems.set(source, weights)
  return weights
}

export function studentOutfit(body, source, parts, name) {
  const decal = body.getObjectByName('Varsity')
  const { geometry } = body
  const style = Object.hasOwn(styles, name) && styles[name]
  if (decal) decal.visible = !style
  if (!style) {
    geometry.setIndex(source.index)
    geometry.setAttribute('skinWeight', source.attributes.skinWeight)
    return
  }
  if (!patterns.has(geometry.attributes.position)) patterns.set(geometry.attributes.position, new Map())
  const cache = patterns.get(geometry.attributes.position)
  const cut = style.cut ?? style
  if (!cache.has(cut)) cache.set(cut, pattern(source, parts, geometry.attributes, cut))
  const { position, normal, index } = cache.get(cut)
  geometry.setIndex(index)
  geometry.setAttribute('skinWeight', hemWeights(source, parts))
  geometry.setAttribute('position', position)
  geometry.setAttribute('normal', normal)
  if (!fabrics.has(source)) fabrics.set(source, new Map())
  const materials = fabrics.get(source)
  if (!materials.has(style)) materials.set(style, fabric(source, style))
  body.material = materials.get(style)
  const denim = new T.Color(style.pants)
  const hood = new T.Color(style.coat).multiplyScalar(4.1)
  const trim = new T.Color(style.braid)
  const white = new T.Color(1, 1, 1)
  const tint = geometry.attributes.color
  for (let i = 0; i < tint.count; i++) {
    const piece = source.labels[i]
    let color
    if (piece === parts.sweater) color = white
    else if (piece === parts.trousers || parts.ankles.includes(piece)) color = denim
    else if (piece === parts.hood) color = hood
    else if (parts.cords.includes(piece)) color = trim
    else continue
    tint.setXYZ(i, color.r, color.g, color.b)
  }
  tint.needsUpdate = true
}
