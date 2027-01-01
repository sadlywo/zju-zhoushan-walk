import { MeshStandardMaterial } from 'three'

// The hm08 iris is recessed. Retain its shading and add the curved tear-film
// reflection in the same pass, without another pair of transparent shells.
export function eyeMaterial(iris) {
  const eyes = new MeshStandardMaterial({ map: iris, roughness: 0.43 })
  eyes.onBeforeCompile = (shader) => {
    const varyings = 'varying vec2 vIris; varying vec3 vCornea;\n'
    shader.vertexShader = varyings + shader.vertexShader.replace(
      '#include <morphtarget_vertex>',
      `#include <morphtarget_vertex>
      vIris = uv - (uv.x < .5 ? vec2(.291,.292) : vec2(.709,.702));
      // Both atlas islands face up. Gaze morphs shift the front of the
      // eye in millimetres around its roughly 12 mm orbital radius.
      vec2 slope = 5.5 * vIris + (transformed.xy - position.xy) / 12.;
      vCornea = normalize(normalMatrix * vec3(slope, 1.));`,
    )
    shader.fragmentShader = varyings + shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      float r = length(vIris);
      float footprint = min(.074, max(.004, .36 * length(fwidth(vIris))));
      float pupil = smoothstep(.043 - footprint, .043 + footprint, r);
      float irisMask = 1. - smoothstep(.117 - footprint, .117 + footprint, r);
      // Sample the radial fibres and amber flecks from the original atlas.
      // Mipmaps at a distance include the sclera, so bound the pigment.
      vec3 fibres = vec3(.39,.17,.07) * min(diffuseColor.r, .29)
        + vec3(.75,.4,.18) * min(diffuseColor.g, .13);
      float rim = smoothstep(.085,.114,r);
      float transmitted = 1. + .63 * smoothstep(.00, .075, -vIris.y);
      vec3 pigment = mix(vec3(.006,.004,.005), vec3(.023,.011,.006) + fibres * transmitted, pupil);
      pigment *= 1. - .68 * rim;
      vec3 sclera = mix(diffuseColor.rgb, vec3(.61,.66,.67), .33);
      sclera *= 1. - .18 * smoothstep(.16,.24,abs(vIris.x));
      float lids = 1. - .42 * smoothstep(.005,.093,vIris.y);
      diffuseColor.rgb = mix(sclera, pigment, irisMask) * lids;

      // A soft skylight and a small window reflection slide across the eye
      // as the camera or head turns. Filter the highlight by its pixel area.
      vec3 ray = reflect(-normalize(vViewPosition), normalize(vCornea));
      vec2 delta = (ray.xy - vec2(.30,.25)) * vec2(.88,1.15);
      float variance = .010 + .14 * dot(fwidth(ray.xy), fwidth(ray.xy));
      float reflection = exp(-dot(delta,delta)/variance) * .010 / variance;
      float sky = smoothstep(.10,.42,ray.y) * (1. - smoothstep(.48,.9,ray.y));
      diffuseColor.rgb += vec3(.76,.88,1.) * (.046 * sky + 3.8 * reflection)
        * smoothstep(.12,.6,ray.z);`,
    ).replace(
      '#include <normal_fragment_begin>',
      `#include <normal_fragment_begin>
      normal = normalize(mix(normal, normalize(vCornea), irisMask));`,
    )
  }
  return eyes
}
