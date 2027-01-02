import { climate } from './nature.js'

// Use the same ripples in the lake and the channel. Each impact has independent
// phase, origin, strength and repeat interval. Keep rings inside their cell.
export const waterWeather = /* glsl */ `
  uniform float showers, breeze, breezeTime, detailTier, twilight, mirrorWeight, overcast, horizonGlow;
  uniform vec3 sunPath;
  vec3 mirrorSurface(sampler2D img, vec2 uv, vec3 outside) {
    vec2 border=min(uv,1.-uv);
    float coverage=smoothstep(.0,.046,min(border.x,border.y));
    vec3 reflection=texture2D(img,clamp(uv,.002,.998)).rgb;
    if(detailTier>1.5){
      vec2 blur=vec2(.00072,.00174)*(.7+2.*breeze+showers);
      reflection=reflection*.5+.25*(texture2D(img,uv+blur).rgb+texture2D(img,uv-blur).rgb);
    }
    return mix(outside,reflection,coverage);
  }
  vec3 solarPath(vec2 slope,vec3 eye){
    vec3 n=normalize(vec3(slope.x,1.,slope.y));
    float c=max(0.,dot(reflect(-eye,n),sunPath));
    vec3 tint=mix(vec3(1.,.92,.79),vec3(1.,.46,.165),horizonGlow);
    return tint*(pow(c,38.)*.11+pow(c,310.)*1.12+pow(c,1420.)*2.21)
      *(1.-overcast)*(1.-twilight);
  }
  float rippleHash(vec2 p){
    vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
    a+=dot(a,a.yzx+19.19);
    return fract((a.x+a.y)*a.z);
  }
  vec3 impact(vec2 point,float seconds){
    vec2 cell=floor(point);
    float seed=rippleHash(cell);
    vec2 offset=vec2(seed,rippleHash(cell+52.))-.5;
    vec2 delta=fract(point)-.5-offset*.35;
    float life=fract(seconds*(1.04+seed*.67)+rippleHash(cell+17.));
    float radius=length(delta);
    float distanceToFront=radius-.278*life-.014;
    float wave=sin(distanceToFront*145.)*exp(-abs(distanceToFront)*48.);
    float foam=exp(-abs(distanceToFront)*105.)*(1.-life);
    return vec3(delta*wave*(1.-life)/max(.01,radius),foam);
  }
  vec3 rainSurface(vec2 point,float seconds,float d){
    if(showers<.01 || d>28. || detailTier<.5) return vec3(0.);
    vec3 drops=impact(point*1.62,seconds);
    if(detailTier>1.5) drops+=impact(point.yx*2.52+2.,seconds+1.42).yxz;
    if(detailTier>2.5) drops+=impact(point*3.93+.37,seconds+3.3);
    return drops * showers * (1.-smoothstep(7.,28.,d));
  }
`

// Mirror cameras are expensive: never start another pass for a reflection,
// inside a post effect, or far from the water. Keep the original texture
// matrix between updates, reprojecting world positions into the last frame.
export function weatherMirror(reflector, sea = false) {
  const pass = reflector.onBeforeRender
  const uniforms = reflector.material.uniforms
  const target = reflector.getRenderTarget()
  uniforms.mirrorWeight = { value: 0 }
  let last = -Infinity,
    tier = -1
  reflector.addEventListener('added', () => Object.assign(uniforms, climate(reflector.parent)))
  reflector.onBeforeRender = function (renderer, scene, camera) {
    const p = camera.position
    const q = uniforms.detailTier.value
    const active = renderer.getRenderTarget()
    const handheld = uniforms.handheld.value
    const enabled =
      (!active || active.isCoastalFrame) && p.y > this.position.y && (sea ? q >= 2 && p.x + p.z > 760 && p.y < 124 : q >= 1)
    uniforms.mirrorWeight.value = enabled ? 1 : 0
    if (!enabled) {
      // A secondary mirror pass cannot invalidate the main camera's cache.
      if (!active || active.isCoastalFrame) last = -Infinity
      return
    }
    const now = uniforms.t?.value ?? uniforms.elapsed.value
    if (tier !== q + 4*handheld) {
      tier = q + 4*handheld
      const width = (handheld ? [0,288,464,672] : [0, 384, 736, 1040])[q]
      target.setSize(width, Math.round(width * 0.625))
      last = -Infinity
    }
    if (now >= last && now - last < 1 / (handheld ? [1,7,12,18] : [1, 12, 24, 40])[q]) return
    last = now
    pass.call(this, renderer, scene, camera)
  }
  return uniforms
}
