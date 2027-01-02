import * as T from 'three'

// Schedule the actual depth pass independently of the canvas rate. In
// particular, a 120 Hz phone should not draw the forest 120 times a second.
export function shadowDue(now, previous, tier, mobile) {
  const hz = (mobile ? [8, 12, 18, 27] : [13, 20, 32, 60])[tier]
  return previous == null || now < previous || now - previous >= 1000 / hz - 0.2
}

export function coastalRenderer(renderer, mobile) {
  let target, tier, sun, previous, mask, pass
  const size = new T.Vector2()
  const useHDR = !mobile && renderer.extensions.has('EXT_color_buffer_float')
  function configure(level, light) {
    tier = level
    sun = light
    previous = null
    // Retire the actual GPU allocations on a quality downgrade.
    if (target && (tier < 2 || target.samples !== sampleCount())) {
      target.dispose()
      target = null
    }
  }
  function sampleCount() {
    return tier === 3 ? Math.min(2, renderer.capabilities.maxSamples) : 0
  }
  function render(scene, camera) {
    if (!sun) return renderer.render(scene, camera)
    const now = performance.now()
    // Only the sun is throttled. Local lamps, other scenes and activity
    // layers have their own shadow cameras.
    sun.shadow.autoUpdate = false
    if (mask !== camera.layers.mask || shadowDue(now, previous, tier, mobile)) {
      sun.shadow.needsUpdate = true
      previous = now
      mask = camera.layers.mask
    }
    if (!useHDR || tier < 2 || mask !== 1) return renderer.render(scene, camera)
    renderer.getDrawingBufferSize(size)
    if (!target) {
      target = new T.WebGLRenderTarget(size.x, size.y, {
        type: T.HalfFloatType,
        depthTexture: new T.DepthTexture(size.x, size.y, T.UnsignedIntType),
        samples: sampleCount(),
      })
      target.isCoastalFrame = true
      pass ??= contactShadows()
    }
    target.setSize(size.x, size.y)
    renderer.setRenderTarget(target)
    try {
      renderer.render(scene, camera)
    } finally {
      renderer.setRenderTarget(null)
    }
    pass(renderer, camera, target, tier)
  }
  return { configure, render }
}

// Recover nearby surface positions from the same perspective depth texture
// used for visibility. A spiral integrates the hemisphere towards the camera.
// The radius has a world-space cap and a pixel cap to avoid large foreground
// shadows eating the silhouettes of distant objects.
function contactShadows() {
  const uniforms = {
    frame: { value: null },
    depths: { value: null },
    frustum: { value: new T.Vector4() },
    texel: { value: new T.Vector2() },
    high: { value: 0 },
  }
  const scene = new T.Scene()
  const screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const mat = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      varying vec2 st;
      uniform sampler2D frame, depths;
      uniform vec4 frustum;
      uniform vec2 texel;
      uniform float high;
      vec3 viewAt(vec2 uv){
        float z=texture2D(depths,uv).x;
        float d=frustum.z*frustum.w/(frustum.w-z*(frustum.w-frustum.z));
        return vec3((2.*uv-1.)*frustum.xy,-1.)*d;
      }
      float ambientContact(vec3 p, vec3 n){
        float d=-p.z;
        float radius=clamp(d*.11,.18,1.35);
        float pixels=min(42.,radius/(2.*texel.y*d*frustum.y));
        float bias=.004+min(.035,d*.0013);
        float sum=0.;
        vec2 arm=vec2(.8253356,.5646425);
        float count=8.+high*5.;
        for(int i=0;i<13;i++){
          if(float(i)>=count) break;
          vec2 uv=st+round(arm*(1.2+pixels*(float(i)+.4)/count))*texel;
          vec3 v=viewAt(uv)-p;
          float span=length(v);
          float weight=1.-smoothstep(.09*radius,radius,span);
          sum+=max(0.,dot(n,v)-bias)*weight/max(.0001,span);
          arm=mat2(-.73737,.67549,-.67549,-.73737)*arm;
        }
        return 1.-min(.44,2.18*sum/count)*(1.-smoothstep(56.,94.,d));
      }
      void main(){
        vec3 p=viewAt(st);
        vec3 norm=cross(dFdx(p),dFdy(p));
        vec3 color=texture2D(frame,st).rgb;
        if(-p.z<94. && dot(norm,norm)>1e-19)color*=ambientContact(p,normalize(norm));
        // Resolve subpixel edges at the intermediate preset without a
        // multisampled full-resolution depth buffer.
        if(high<.5){
          vec3 x0=texture2D(frame,st-vec2(texel.x,0.)).rgb;
          vec3 x1=texture2D(frame,st+vec2(texel.x,0.)).rgb;
          vec3 y0=texture2D(frame,st-vec2(0.,texel.y)).rgb;
          vec3 y1=texture2D(frame,st+vec2(0.,texel.y)).rgb;
          float edge=smoothstep(.17,.73,length(x1-x0)+length(y1-y0));
          color=mix(color,(x0+x1+y0+y1)*.25,.27*edge);
        }
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), mat))
  return (renderer, camera, target, tier) => {
    uniforms.frame.value = target.texture
    uniforms.depths.value = target.depthTexture
    uniforms.texel.value.set(1 / target.width, 1 / target.height)
    uniforms.high.value = tier === 3 ? 1 : 0
    const e = camera.projectionMatrix.elements
    uniforms.frustum.value.set(1 / e[0], 1 / e[5], camera.near, camera.far)
    renderer.render(scene, screen)
  }
}
