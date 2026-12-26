import { filmPipeline } from './shutter.js'
import { cornea } from './ocular.js'
import * as T from 'three/webgpu'
import { pass, uv, vec3, vec4, uniform, mix } from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { V, group, palette, clamp, ease } from './forge.js'
import { banks, reveal, heavens } from './wound.js'
import { construction } from './stitches.js'

export function framing(t) {
  const s = Math.sin,
    c = Math.cos
  if (t < 7) {
    const u = t / 7,
      a = 0.34 - 0.97 * u
    return [
      0,
      V(-29 + s(a) * (8 + 10 * u), 10.9 + 6 * u, c(a) * (8 + 10 * u)),
      V(-28 + 2 * u, 8 + 2 * u, 0.7),
      38,
      -0.19 + 0.24 * u,
    ]
  }
  if (t < 15) {
    const u = (t - 7) / 8,
      v = 0.24 * u + 0.76 * ease(0, 1, u)
    return [
      1,
      V(-18 - 88 * v, 19 + 90 * v, 18 + 89 * v),
      V(-11 + 9 * v, 12 - 8 * v, -20 - 72 * v),
      45,
      0.1 - 0.19 * v,
    ]
  }
  if (t < 24) {
    const u = (t - 15) / 9,
      z = 351 - u * 542,
      h = 5.5 + 33 * (1 - ease(234, 192, z)) + 35 * ease(-118, -147, z)
    return [
      2,
      V(4.75 * s(11 * u), h, z),
      V(
        -2,
        h -
          3 +
          5 * s(2.7 * u) -
          9 * Math.exp(-((z - 222) ** 2) / 430) +
          8 * Math.exp(-((z + 125) ** 2) / 450),
        z - 55,
      ),
      57,
      0.29 * s(9 * u),
    ]
  }
  if (t < 29) {
    const u = (t - 24) / 5
    return [3, V(10 + 58 * u, 32 + 40 * u, -204 + 170 * u), V(0, 15, -132 + 157 * u), 37, -0.1 - 0.16 * u]
  }
  if (t < 37) {
    const u = ease(29, 35, t),
      impulse = t < 32.55 ? 0 : Math.exp(-4 * (t - 32.55)),
      h = 28 * (1 - ease(29, 32.55, t) ** 2.3)
    return [
      4,
      V(-43 + 19 * u, 23 + 9 * u + h * 0.53, 35 - 0.5 * u),
      V(-11 + 6 * u, 10 + h * 0.76 + impulse * 2 * s(t * 55), 0),
      40,
      0.03 - 0.04 * u + 0.014 * impulse * s(47 * t),
    ]
  }
  if (t < 42) {
    const u = (t - 37) / 5,
      v = u ** 1.7
    return [
      5,
      V(85 + 113 * v, 94 + 235 * v, 67 - 67 * v),
      V(0, 5, -110 + 175 * u),
      42,
      0.12 + 0.14 * u + 0.014 * s(27 * t),
    ]
  }
  if (t >= 48.25) {
    const u = clamp((t - 48.25) / 3.3)
    return [
      7,
      V(-10 * (1 - u), 5 - 5 * u, 236 - 42 * u),
      V(-4 + 6 * u, 1.5 - u, 76),
      33 - 4 * u,
      -0.098 + 0.11 * u,
    ]
  }
  const u = clamp((t - 42) / 6.25),
    v = ease(0, 0.83, u)
  return [
    6,
    V(-38 + 51 * v, 14 - 18 * v, 155 + 264 * (1 - (1 - u) ** 2.85)),
    V(0, 0, 40),
    36,
    -0.22 + 0.17 * v,
  ]
}

export async function createScene({ renderer, scene, camera, level }) {
  const loader = new T.TextureLoader(),
    maps = {}
  await Promise.all(
    ['hull', 'sclera', 'stroma', 'moon'].map(async (key) => {
      const t = await loader.loadAsync('./art/' + key + '.png')
      t.colorSpace = T.SRGBColorSpace
      t.anisotropy = 8
      if (key === 'moon' || key === 'hull') t.wrapS = t.wrapT = T.RepeatWrapping
      maps[key] = t
    }),
  )
  scene.background = new T.Color(0x01030a)
  const site = group(scene),
    orb = group(scene),
    sky = group(scene),
    p = palette()
  const rocks = banks(site, level, maps),
    activity = construction(site, p, maps, level),
    world = reveal(orb, maps, level),
    earth = heavens(sky, maps)
  const key = new T.DirectionalLight(0xffeed6, 4.8),
    rim = new T.DirectionalLight(0xa3cbec, 2.3),
    fill = new T.HemisphereLight(0xaccfff, 0x4b5165, 1.1)
  key.castShadow = true
  scene.add(key, rim, fill)
  const view = pass(scene, camera),
    base = view.getTextureNode(),
    glow = bloom(base, 0.32, 0.6, 0.89)
  const wet = cornea(view, base.rgb, maps.earth)
  const fog = uniform(0.00195),
    fade = uniform(1)
  const haze = view.getViewZNode().negate().min(820).mul(fog).negate().exp().oneMinus()
  const grade = mix(wet.color, vec3(0.026, 0.042, 0.062), haze)
    .add(glow.rgb)
    .mul(uv().sub(0.5).length().pow(2).mul(1.39).oneMinus())
    .mul(fade)
  view.renderTarget.texture.userData.threeRTMainView = true
  const pipeline = filmPipeline(renderer, camera, view, vec4(grade, 1), [7, 15, 24, 29, 37, 42, 48.25, 51.55])
  let prev = -1
  return {
    update(t) {
      const [shot, eye, aim, fov, roll] = framing(t),
        outer = shot >= 6
      if (shot !== prev) renderer.pass?.resetHistory?.()
      prev = shot
      site.visible = !outer
      orb.visible = outer
      if (outer) world(t)
      else {
        rocks(t)
        activity(t)
      }
      earth(t, eye, outer)
      if (outer) {
        key.position.set(-3, 2, 1.64)
        rim.position.set(2, 1, -1.5)
      } else {
        key.position.set(-2, 1.4, -1.75)
        rim.position.set(2, 1, 1.1)
      }
      fill.intensity = outer ? 0.56 : 0.68
      rim.intensity = outer ? 1.86 : 1.52
      fog.value = outer ? 0 : shot === 0 ? 0.00021 : 0.00115
      fade.value = t < 51.55 ? 1 : 0
      camera.position.copy(eye)
      camera.up.set(0, 1, 0)
      camera.lookAt(aim)
      camera.rotateZ(roll)
      camera.fov =
        (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * Math.max(1, 1.68 / camera.aspect))
      camera.near = shot === 0 ? 0.04 : outer ? 1 : 0.21
      camera.far = 6500
      camera.updateProjectionMatrix()
      wet.update(camera, t)
    },
    draw() {
      pipeline.render()
    },
  }
}
