import * as T from 'three'
import { random, canvasMap } from './kit.js'
import { climate } from './nature.js'

// Shared, tiling microtexture: R is the elevation of aggregate and G contains
// the tar repairs. It is generated once, not drawn on a second plane.
function wearAtlas() {
  const rand = random(274210)
  const size = 512
  const map = canvasMap(size, size, (g) => {
    g.fillStyle = '#808000'
    g.fillRect(0, 0, size, size)
    for (const [step, variance] of [
      [32, 85],
      [14, 40],
      [8, 16],
    ]) {
      const count = Math.round(size / step)
      const stride = size / count
      for (let i = 0; i < count; i++)
        for (let j = 0; j < count; j++) {
          const x = (i + rand()) * stride,
            y = (j + rand()) * stride
          const r = Math.floor(128 + (2 * rand() - 1) * variance)
          const feather = stride * (1.3 + rand() * 0.6)
          // Wrap edge patches before the texture is mipmapped.
          const wrap = (n) => (n < feather ? [n, n + size] : n > size - feather ? [n, n - size] : [n])
          const amplitude = step === 32 ? 0.92 : step === 12 ? 0.34 : 0.18
          for (const u of wrap(x))
            for (const v of wrap(y)) {
              const gradient = g.createRadialGradient(u, v, 0, u, v, feather)
              gradient.addColorStop(0, 'rgba(' + r + ',128,0,' + amplitude + ')')
              gradient.addColorStop(1, 'rgba(' + r + ',128,0,0)')
              g.fillStyle = gradient
              g.fillRect(u - feather, v - feather, 2 * feather, 2 * feather)
            }
        }
    }
    g.lineCap = 'round'
    for (let i = 0; i < 18; i++) {
      let x = rand() * size,
        y = rand() * size
      let angle = rand() * Math.PI * 2
      g.beginPath()
      g.moveTo(x, y)
      for (let j = 0; j < 14; j++) {
        const dist = rand() * 5
        angle += (rand() - 0.5) * 1.38
        x += Math.cos(angle) * dist
        y += Math.sin(angle) * dist
        g.lineTo(x, y)
      }
      g.strokeStyle = 'rgba(120,70,0,.52)'
      g.lineWidth = 2.2
      g.stroke()
      g.strokeStyle = 'rgba(136,8,0,.9)'
      g.lineWidth = 0.48 + rand() * 0.52
      g.stroke()
    }
  })
  map.colorSpace = T.NoColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 2
  return map
}

const declarations = `
varying vec3 streetPosition;
uniform sampler2D wearMap;
uniform sampler2D rainSky;
uniform float streetWet, streetSnow;
uniform float skyStrength;
uniform vec2 showersAndTime;
uniform mat3 skySpin;
uniform vec2 paverSize;
`

// The equirectangular sky is already resident. A shallow puddle samples it
// along the reflected view, with Fresnel falloff and a broken edge in grout.
const weather = `
  vec2 groundUV = streetPosition.xz;
  vec2 wear = texture2D(wearMap, groundUV*.073).rg;
  float streetDistance = length(vViewPosition);
  float nearby = 1.-smoothstep(34.,100.,streetDistance);
  float joint = 0.;
  if (paverSize.x>0.) {
    vec2 tile = groundUV/paverSize;
    tile.x += .5 * mod(floor(tile.y),2.);
    vec2 aa = min(fwidth(groundUV/paverSize),vec2(.42));
    vec2 line = .5-abs(fract(tile)-.5);
    vec2 gap = 1.-smoothstep(vec2(.003),vec2(.009)+aa*.57,line);
    joint = max(gap.x,gap.y) * (1.-smoothstep(.085,.52,max(aa.x,aa.y)));
    float block = fract(dot(fract(floor(tile)*vec2(.639,.307)),vec2(3.7,8.5)));
    outgoingLight *= 1. + nearby * ((block-.5)*.117 - joint*.49 + (wear.r-.5)*.21);
  } else {
    outgoingLight *= 1. + nearby * ((wear.g-.5)*1.28+(wear.r-.5)*.23);
  }
  if(streetSnow>.004){
    float frosting=smoothstep(.455,.665,wear.r*.62+wear.g*.38+joint*.11);
    outgoingLight=mix(outgoingLight,outgoingLight*.75+vec3(.37,.4,.42)*skyStrength,frosting*streetSnow*.87);
  }
  if (streetWet>.001) {
    float wet = streetWet*(.65+.35*nearby);
    outgoingLight *= 1.-.39*wet;
    vec2 aggregate = texture2D(wearMap, groundUV*.196+.32).rg;
    float slope = .82*wear.r+.18*aggregate.r;
    float pool = smoothstep(.32,.43, .42+wet*.405-slope)*(1.-joint*.69);
    vec3 eye = normalize(streetPosition-cameraPosition);
    vec3 ripple = normalize(vec3((aggregate.r-.5)*.094,1.,(wear.r-.5)*.064));
    vec3 ray = skySpin * reflect(eye,ripple);
    vec3 reflected = texture2D(rainSky, equirectUv(ray),1.15).rgb * skyStrength;
    float rain = showersAndTime.x;
    #ifdef USE_FOG
      reflected = mix(reflected,fogColor*.8,.81*rain);
    #endif
    // Concentric ripples fade out as each shower ends. Retain the puddles.
    if(rain>.02 && streetDistance<13.) {
      vec2 cell = groundUV*2.1;
      float seed = fract(dot(fract(floor(cell)*vec2(.718,.305)),vec2(3.7,8.5)));
      float age = fract(showersAndTime.y*1.54+seed);
      vec2 off = fract(cell)-(.28+.44*fract(seed*vec2(11.4,4.43)));
      float ring = abs(length(off)-age*.26);
      float glint = (1.-smoothstep(.006,.026,ring))*(1.-age);
      outgoingLight += glint*rain*pool*wet*.15*(1.-smoothstep(5.,13.,streetDistance));
    }
    float graze = pow(clamp(1.+eye.y,0.,1.),3.);
    outgoingLight = mix(outgoingLight,reflected, wet*(.021+.18*graze)*(.22+1.67*pool));
  }
`

export function streetMaterials(paving, sidewalk, asphalt) {
  const common = {
    wearMap: { value: wearAtlas() },
    rainSky: { value: null },
    streetWet: { value: 0 },
    streetSnow: { value: 0 },
    skyStrength: { value: 1 },
    showersAndTime: { value: new T.Vector2() },
    skySpin: { value: new T.Matrix3() },
  }
  const spin = new T.Matrix4()
  for (const [material, w, h] of [
    [paving, 0.62, 0.48],
    [sidewalk, 0.3, 0.15],
    [asphalt, 0, 0],
  ]) {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, common, { paverSize: { value: new T.Vector2(w, h) } })
      shader.vertexShader =
        'varying vec3 streetPosition;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nstreetPosition = (modelMatrix * vec4(transformed,1.)).xyz;',
        )
      shader.fragmentShader =
        declarations +
        shader.fragmentShader.replace('#include <opaque_fragment>', weather + '\n#include <opaque_fragment>')
    }
    material.customProgramCacheKey = () => 'coastal-street-1'
  }
  return (scene, wetness = 0) => {
    const sky = scene.background
    const { showers, elapsed, snow } = climate(scene)
    common.streetSnow.value=snow.value
    common.showersAndTime.value.set(showers.value, elapsed.value)
    // A solid fallback colour has no environment sampler.
    const useSky = sky?.isTexture && !sky.isCubeTexture
    common.streetWet.value = T.MathUtils.clamp(wetness, 0, 1)*(1-.8*snow.value)
    common.rainSky.value = useSky ? sky : null
    common.skyStrength.value = useSky ? scene.backgroundIntensity : 0
    common.skySpin.value.setFromMatrix4(spin.makeRotationY(scene.backgroundRotation.y))
  }
}
