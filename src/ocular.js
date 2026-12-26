import * as T from 'three/webgpu'
import { uv, vec2, vec3, uniform, mix, reflect, smoothstep, texture as sample } from 'three/tsl'
import { V, group, mesh, steel, light, ease, tau, noise, fbm } from './forge.js'

const base = V(0, 0, -7)
export function response(t) {
  const seek = ease(48.53, 48.725, t)
  const twitch = ease(48.72, 48.84, t) - ease(48.84, 49, t)
  const open =
    0.023 +
    0.43 * ease(42.18, 46.85, t) +
    0.021 * Math.sin(6 * t) * ease(46.9, 44, t) -
    0.032 * ease(48.49, 48.66, t) +
    0.046 * ease(48.69, 49.26, t)
  return {
    open,
    yaw:
      -0.29 +
      0.096 * ease(44.85, 45.16, t) -
      0.054 * ease(46.67, 46.84, t) +
      0.239 * seek +
      0.024 * twitch +
      0.009 * ease(49.3, 49.4, t) -
      0.012 * ease(50.18, 50.29, t) +
      0.002 * Math.sin(t * 11),
    pitch: 0.067 - 0.027 * ease(45, 45.2, t) - 0.048 * seek + 0.009 * ease(50.19, 50.31, t),
    pupil:
      21.85 +
      2.1 * ease(45.7, 48.43, t) -
      15.86 * ease(48.765, 49.33, t) +
      1.95 * ease(49.35, 50.1, t) -
      0.65 * ease(50.4, 51.56, t),
  }
}

// An open anterior chamber. At the pupil the iris turns inwards, revealing
// the matte choroid several units behind it. The limbus anchors the outer
// ring while the inner rings compress, carrying their UVs with the fibres.
export function ocular(parent, maps, level) {
  const root = group(parent, ...base)
  const sclera = new T.SphereGeometry(94, 192, 98, 0, tau, Math.asin(43 / 94), Math.PI - Math.asin(43 / 94))
  sclera.rotateX(Math.PI / 2)
  const pos = sclera.attributes.position,
    colors = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const q = ease(43, 53, Math.hypot(x, y)) * ease(-8, 71, z)
    const r = 0.18 + 0.82 * Math.sqrt(q)
    colors.push(r, r * (0.7 + 0.3 * q), r * (0.68 + 0.32 * q))
    sclera.attributes.uv.setXY(i, x / 188 + 0.5, y / 188 + 0.5)
  }
  sclera.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  mesh(
    root,
    sclera,
    steel(0x989698, 0.01, 0.57, {
      map: maps.sclera,
      vertexColors: true,
      bumpMap: maps.sclera,
      bumpScale: 0.085,
    }),
  )
  mesh(root, new T.SphereGeometry(72, 128, 96), light(0x030203))
  const n = level ? 416 : 208,
    m = level ? 72 : 44
  const plate = new T.PlaneGeometry(1, 1, n, m),
    v = plate.attributes.position,
    tones = []
  const polar = []
  for (let j = 0, k = 0; j <= m; j++) {
    for (let i = 0; i <= n; i++, k++) {
      const theta = (tau * i) / n,
        dx = Math.cos(theta),
        dy = Math.sin(theta),
        q = Math.max(0, (j - 2) / (m - 2))
      const a = fbm(15 + dx * 26, 30 + dy * 26, 4)
      const tissue = fbm(50 * dx + 4 * q, 50 * dy - 5 * q, 4) - 0.48
      const folds = Math.sin((q + 0.028 * tissue) * 96) * 0.064 * ease(0.56, 0.85, q)
      const relief = 0.39 * tissue + folds + 0.62 * Math.exp(-((q - 0.27 + a * 0.15) ** 2) * 120)
      const z = 83 + 2.35 * q - 1.45 * q * q + relief * ease(1, 0.86, q) - Math.max(0, 2 - j) * 1.64
      const tone = (0.046 + 0.954 * ease(0, 4, j)) * (0.28 + 0.72 * ease(1, 0.77, q)) * (0.79 + 0.32 * a)
      tones.push(tone, tone, tone)
      const u = 0.076 + 0.426 * q
      plate.attributes.uv.setXY(k, 0.5 + dx * u, 0.5 + dy * u)
      polar.push({ dx, dy, q, z, fuzz: (1 - q) * ((a - 0.51) * 0.89 + Math.sin(theta * 7) * 0.086) })
    }
  }
  plate.setAttribute('color', new T.Float32BufferAttribute(tones, 3))
  v.setUsage(T.DynamicDrawUsage)
  const mat = steel(0xf3ece3, 0.013, 0.81, {
    map: maps.stroma,
    bumpMap: maps.stroma,
    bumpScale: 0.12,
    vertexColors: true,
    emissiveMap: maps.stroma,
    emissive: 0xefdfc5,
    emissiveIntensity: 0.33,
    side: T.DoubleSide,
  })
  const iris = mesh(root, plate, mat)
  iris.frustumCulled = false
  let previous = -1
  function sphincter(pupil) {
    if (previous === pupil) return
    previous = pupil
    for (let k = 0; k < polar.length; k++) {
      const { dx, dy, q, z, fuzz } = polar[k],
        r = pupil + (43.35 - pupil) * q + fuzz
      v.setXYZ(k, r * dx, r * dy, z)
    }
    v.needsUpdate = true
    plate.computeVertexNormals()
    plate.computeBoundingSphere()
  }
  sphincter(21.85)
  return (t) => {
    const { yaw, pitch, pupil } = response(t)
    root.rotation.set(pitch, yaw, 0.013 * Math.sin(t * 2.4), 'YXZ')
    sphincter(pupil)
  }
}

// Resolve the tear film against scene depth. This optical interface uses
// a second sphere, whose centre moves with the eye. Foreground rock and
// moving debris can therefore cross both the iris and its sun glint.
export function cornea(view, beauty, earthMap) {
  const origin = uniform(V()),
    dir = uniform(V()),
    right = uniform(V()),
    up = uniform(V()),
    axis = uniform(V()),
    aperture = uniform(0)
  const xy = uv().sub(0.5).mul(vec2(2, -2))
  const beam = dir.add(right.mul(xy.x)).add(up.mul(xy.y))
  const ray = beam.normalize()
  const hit = origin.add(beam.mul(view.getViewZNode().negate()))
  const rel = hit.sub(vec3(...base))
  const front = smoothstep(36, 62, rel.z)
    .mul(smoothstep(94.4, 95.7, rel.length()).oneMinus())
    .mul(smoothstep(0.002, 0.01, aperture))
  const centre = axis.mul(34.15).add(vec3(...base)),
    d = origin.sub(centre),
    b = d.dot(ray)
  const discr = b
    .mul(b)
    .sub(d.dot(d))
    .add(66 * 66)
  const t = b.negate().sub(discr.max(0).sqrt())
  const normal = d.add(ray.mul(t)).normalize()
  const lens = smoothstep(0.693, 0.772, normal.dot(axis)).mul(smoothstep(0, 18, discr))
  const n = mix(rel.normalize(), normal, lens).normalize()
  const reflected = reflect(ray, n)
  const sun = reflected.sub(vec3(-0.694, 0.394, 0.602)).length()
  const half = reflected.sub(vec3(-0.246, 0.191, 0.95))
  const uvEarth = vec2(half.x.mul(1.03), half.y.negate().add(half.x.mul(half.x).mul(0.55))).div(0.132)
  const r = uvEarth.length()
  const earth = sample(earthMap, uvEarth.mul(0.082).add(0.5)).rgb
  const terminator = smoothstep(0.15, 1.2, uvEarth.x.negate().add(uvEarth.y.negate()).sub(0.03))
  const spec = earth
    .mul(vec3(0.42, 0.64, 1.12))
    .add(vec3(0.025, 0.1, 0.14).mul(smoothstep(0.64, 1, r)))
    .mul(terminator.mul(0.31).add(0.008))
    .mul(smoothstep(0.82, 1.05, r).oneMinus())
  const glint = vec3(1, 0.94, 0.84).mul(sun.mul(-98).exp().mul(27).add(sun.mul(-19).exp().mul(0.35)))
  const wall = hit.z.max(1).mul(aperture.tan())
  const edge = wall.sub(hit.y.abs())
  const lightLeak = smoothstep(-4, 13, edge).mul(0.93).add(0.07)
  const contact = smoothstep(-2, 17, wall.sub(hit.y)).mul(0.68).add(0.32).mul(lightLeak)
  const wet = spec.add(glint).mul(lightLeak).mul(lens.mul(0.95).add(0.05))
  const falloff = smoothstep(-34, 51, rel.x.sub(axis.x.mul(86)).add(rel.y.mul(0.33)))
  const grazing = vec3(0.024, 0.051, 0.081).mul(n.dot(ray.negate()).oneMinus().max(0).pow(1.6))
  const color = mix(
    beauty,
    beauty.mul(contact).mul(falloff.mul(-0.73).add(1.08)).add(wet).add(grazing.mul(lightLeak)),
    front,
  )
  function update(camera, time) {
    const s = response(time)
    origin.value.copy(camera.position)
    dir.value.set(0, 0, -1).applyQuaternion(camera.quaternion)
    const f = Math.tan((camera.fov * Math.PI) / 360)
    right.value.set(f * camera.aspect, 0, 0).applyQuaternion(camera.quaternion)
    up.value.set(0, f, 0).applyQuaternion(camera.quaternion)
    axis.value.set(0, 0, 1).applyEuler(new T.Euler(s.pitch, s.yaw, 0, 'YXZ'))
    aperture.value = time < 42 ? 0 : s.open
  }
  return { color, update }
}
