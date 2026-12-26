import * as T from 'three/webgpu'
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  tau = Math.PI * 2
export const clamp = (x) => Math.max(0, Math.min(1, x))
export function ease(a, b, x) {
  let u = clamp((x - a) / (b - a))
  return u * u * (3 - 2 * u)
}
export function rng(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export function group(p, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  p.add(g)
  return g
}
export function mesh(p, geo, m, x = 0, y = 0, z = 0) {
  const g = new T.Mesh(geo, m)
  g.position.set(x, y, z)
  g.castShadow = g.receiveShadow = !!m.isMeshStandardMaterial
  p.add(g)
  return g
}
export const steel = (color, metalness = 0.42, roughness = 0.41, extra = {}) =>
  new T.MeshStandardMaterial({ color, metalness, roughness, ...extra })
export const light = (color, power = 1, extra = {}) =>
  new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), ...extra })
export const box = new T.BoxGeometry(),
  drum = new T.CylinderGeometry(0.5, 0.5, 1, 16),
  bolt = new T.CylinderGeometry(0.5, 0.5, 1, 6),
  sphere = new T.SphereGeometry(0.5, 12, 8),
  stone = new T.IcosahedronGeometry(0.5, 0)
const tmp = new T.Object3D(),
  up = V(0, 1, 0)
export class Parts {
  batches = new Map()
  add(m, x, y, z, w, h, d, geo = box, angle = 0, yaw = 0, roll = 0) {
    tmp.position.set(x, y, z)
    tmp.scale.set(w, h, d)
    if (typeof angle === 'number') tmp.rotation.set(roll, yaw, angle, 'YXZ')
    else tmp.quaternion.copy(angle)
    tmp.updateMatrix()
    const key = m.id + '/' + geo.id
    if (!this.batches.has(key)) this.batches.set(key, { m, geo, list: [] })
    const list = this.batches.get(key).list
    tmp.matrix.toArray(list, list.length)
  }
  rod(m, a, b, w, d = w, geo = box) {
    const v = b.clone().sub(a),
      len = v.length(),
      c = a.clone().lerp(b, 0.5)
    this.add(m, c.x, c.y, c.z, w, len, d, geo, new T.Quaternion().setFromUnitVectors(up, v.normalize()))
  }
  build(parent) {
    for (const { m, geo, list } of this.batches.values()) {
      const o = new T.InstancedMesh(geo, m, list.length / 16)
      o.instanceMatrix.array.set(list)
      o.castShadow = o.receiveShadow = !!m.isMeshStandardMaterial
      o.computeBoundingSphere()
      parent.add(o)
    }
    this.batches.clear()
  }
}
export function texture(w, h, sample) {
  const bytes = new Uint8ClampedArray(w * h * 4)
  for (let j = 0, k = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const [r, g, b, a] = sample(i, j)
      bytes[k++] = r
      bytes[k++] = g
      bytes[k++] = b
      bytes[k++] = a ?? 255
    }
  const t = new T.DataTexture(new Uint8Array(bytes.buffer), w, h)
  t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.generateMipmaps = true
  t.minFilter = T.LinearMipmapLinearFilter
  t.magFilter = T.LinearFilter
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}
const rand = rng(9283),
  table = Float32Array.from({ length: 65536 }, () => rand())
export function noise(x, y, period = 256) {
  const i = Math.floor(x),
    j = Math.floor(y),
    mask = period - 1
  x -= i
  y -= j
  x = x * x * (3 - 2 * x)
  y = y * y * (3 - 2 * y)
  const x0 = i & mask,
    x1 = (i + 1) & mask,
    y0 = (j & mask) * 256,
    y1 = ((j + 1) & mask) * 256
  return (
    (table[x0 + y0] * (1 - x) + table[x1 + y0] * x) * (1 - y) +
    (table[x0 + y1] * (1 - x) + table[x1 + y1] * x) * y
  )
}
export function fbm(x, y, n = 6, period = 256) {
  let a = 0.5,
    v = 0
  for (let i = 0; i < n; i++, a *= 0.54, x *= 2, y *= 2, period = Math.min(256, period * 2))
    v += noise(x, y, period) * a
  return v
}
export function palette() {
  const r = rng(822)
  const brushed = texture(512, 512, (x, y) => {
    let n = 133 + 109 * fbm(x / 64, y / 64, 7, 8) + 32 * r() + 35 * noise(x / 65, y)
    if (noise(x / 90, y) > 0.927) n *= 0.45
    if (x % 128 === 0 || y % 256 === 0) n *= 0.36
    if (x % 128 === 1 || y % 256 === 1) n += 47
    return [n, n, n]
  })
  const metal = (c, a, b) => steel(c, a, b, { map: brushed, bumpMap: brushed, bumpScale: 0.012 })
  return {
    silver: metal(0xbac4c9, 0.48, 0.48),
    blue: metal(0x676d73, 0.49, 0.44),
    black: metal(0x242730, 0.38, 0.34),
    white: metal(0xfff6db, 0.25, 0.46),
    ochre: metal(0xbb6933, 0.24, 0.57),
    red: light(0xff431b, 5),
    amber: light(0xffb670, 3.4),
    arc: light(0xb7daff, 5.8),
    window: light(0xd7efff, 1.77),
  }
}
