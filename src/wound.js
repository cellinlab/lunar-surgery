import { ocular, response } from './ocular.js'
import * as T from 'three/webgpu'
import { V, tau, ease, group, mesh, steel, light, Parts, rng, noise, fbm, stone, texture } from './forge.js'

// Both banks run along -Z. Depth is concentrated at the cut so the camera
// can descend below the regolith and see the fractured rock in silhouette.
export function banks(parent, level, maps) {
  const rand = rng(112),
    rocks = new Parts()
  const tile = maps.moon.clone()
  tile.repeat.set(1, 1)
  tile.needsUpdate = true
  const reg = steel(0xa3a1a1, 0.044, 0.95, {
    map: tile,
    bumpMap: tile,
    bumpScale: 0.75,
    vertexColors: true,
    side: T.DoubleSide,
  })
  const dust = steel(0x7c7a79, 0.04, 0.84, { map: tile })
  for (const s of [-1, 1]) {
    const n = level ? 145 : 75,
      m = level ? 570 : 280
    const geo = new T.PlaneGeometry(1, 1, n, m),
      pos = geo.attributes.position,
      uv = geo.attributes.uv,
      colors = []
    for (let j = 0, k = 0; j <= m; j++)
      for (let i = 0; i <= n; i++, k++) {
        const q = i / n,
          z = (j / m - 0.5) * 1500 + (rand() - 0.5) * 1.6
        const width = 13 + 9 * (noise(z * 0.024, 3 * s) - 0.5) + 4 * (noise(z * 0.16, 62 + s) - 0.5)
        const x = width + 1300 * q ** 3 + (rand() - 0.5) * 1.1
        const h = fbm(x * 0.021, z * 0.021) - 0.48,
          lip = 1 - ease(0, 21, x - width)
        const y =
          -43 * ease(0.142, 0.04, q) +
          h * (9 + 88 * ease(32, 245, x)) +
          lip * (rand() * 3 + 2) +
          (rand() - 0.5) * 0.78 -
          0.00019 * (x * x + z * z)
        const lum =
          (0.7 + h * 0.63 + rand() * 0.27) * (0.15 + 0.85 * ease(-20, 1, y + 0.00019 * (x * x + z * z)))
        colors.push(lum, lum, lum)
        pos.setXYZ(k, s * x, y, z)
        uv.setXY(k, (s * x - y * 0.75) / 132, z / 132)
        if (rand() < 0.105 && q > 0.14 && q < 0.55) {
          const r = 0.14 + rand() ** 5 * (lip * 3.1 + 2.6)
          rocks.add(dust, s * x, y + 0.1, z, r * 1.6, r, r * 1.25, stone, rand() * 3, rand() * 6)
        }
      }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    mesh(parent, geo, reg)
  }
  rocks.build(parent)
  mesh(parent, new T.BoxGeometry(85, 2, 1510), light(0x010103), 0, -34, 0)
  const f = new Parts()
  for (let i = 0; i < 2450; i++) {
    const z = (rand() - 0.5) * 1080,
      s = rand() < 0.5 ? -1 : 1,
      r = rand() ** 7 * 0.91 + 0.04
    f.add(dust, s * (3 + rand() * 28), rand() * 50 - 4, z, r * 1.4, r, r * 0.9, stone, rand() * 3, rand() * 3)
  }
  const cloud = group(parent)
  f.build(cloud)
  return (t) => {
    cloud.position.y = t * 0.084
    cloud.position.z = t * 0.4
  }
}

export function heavens(parent, maps) {
  const r = rng(137),
    points = new Parts()
  const colors = [light(0xacd2ff, 0.64), light(0xfff5df, 1.7), light(0xcbeaff, 3.5)]
  for (let i = 0; i < 12700; i++) {
    const a = tau * r(),
      h = r() * 2 - 1,
      d = 5200 * Math.sqrt(1 - h * h),
      v = r() ** 12,
      k = 1.38 + v * 4.8
    points.add(
      colors[v > 0.91 ? 2 : v > 0.67 ? 1 : 0],
      d * Math.sin(a),
      5200 * h,
      d * Math.cos(a),
      k,
      k,
      k,
      stone,
    )
  }
  const stars = group(parent)
  points.build(stars)
  // Cloud arms, shallow shelf and a dark ocean, all in rotating spherical UVs.
  const map = texture(1024, 512, (i, j) => {
    const x = i / 64,
      y = j / 64,
      a = fbm(x, y, 7, 16),
      l = fbm(x * 0.5 + 3, y * 0.5, 6, 8) + 0.18 * a
    const c = ease(0.46, 0.62, fbm(x * 2 + a * 4, y * 3 + l * 5, 7, 32))
    const ice = ease(1.9, 3.4, Math.abs(y - 4) + a)
    return [
      25 + 63 * ease(0.53, 0.6, l) + c * 150 + ice * 100,
      66 + 53 * ease(0.53, 0.56, l) + c * 130 + ice * 95,
      130 - 49 * ease(0.54, 0.6, l) + c * 130 + ice * 70,
    ]
  })
  maps.earth = map
  const earth = mesh(
    parent,
    new T.SphereGeometry(194, 96, 64),
    steel(0xbad8ff, 0.05, 0.56, { map }),
    -461,
    490,
    -1980,
  )
  return (t, eye, outer) => {
    stars.position.copy(eye)
    earth.visible = !outer
    earth.rotation.set(0.2, 0.21 + t * 0.007, 0.36)
  }
}

// A frame of longitude strips. The pole rotates with each bank, so no
// geometry rebuild is needed when the lunar crust folds back.
export function reveal(parent, maps, level) {
  const rand = rng(337),
    caps = [],
    frags = group(parent),
    chips = new Parts()
  const surface = steel(0xe3dede, 0.02, 0.96, {
    map: maps.moon,
    bumpMap: maps.moon,
    bumpScale: 0.66,
    side: T.DoubleSide,
    vertexColors: true,
  })
  const lava = steel(0xa09a98, 0.04, 0.86, { map: maps.moon, bumpMap: maps.moon, bumpScale: 0.15 })
  const shale = Array.from({ length: 5 }, (_, i) => {
    const geo = new T.IcosahedronGeometry(0.5, 2)
    const attr = geo.attributes.position
    for (let k = 0; k < attr.count; k++) {
      const x = attr.getX(k),
        y = attr.getY(k),
        z = attr.getZ(k)
      const d = 0.54 + 1.17 * fbm(x * 4 + z * 2 + i * 12, y * 2 - z * 3, 5)
      attr.setXYZ(k, x * d + y * 0.21, y * d * 0.78, z * d + x * 0.17)
    }
    geo.computeVertexNormals()
    return geo
  })
  for (const s of [-1, 1]) {
    const root = group(parent)
    caps.push({ root, s })
    const n = level ? 512 : 256,
      m = level ? 154 : 77
    const geo = new T.PlaneGeometry(1, 1, n, m),
      pos = geo.attributes.position,
      uv = geo.attributes.uv,
      colors = []
    const rim = new Parts()
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        b = (u - 0.5) * tau,
        jag = (fbm(u * 17, 26) - 0.52) * 0.136
      for (let j = 0; j <= m; j++) {
        const f = j / m,
          q = Math.max(0, (j - 3) / (m - 3)),
          k = i + j * (n + 1)
        const a = (q * Math.PI) / 2 + (0.011 + jag * s) * Math.cos(q * 1.57)
        const h = fbm(14 * u, 5 * f + 8 * s, 7) - 0.52
        const radius = 100 + h * 3.9 + Math.min(0, j - 3) * (3.46 + 1.6 * h) + rand() * 0.26
        const x = radius * Math.cos(a) * Math.sin(b),
          y = radius * Math.sin(a) * s,
          z = radius * Math.cos(a) * Math.cos(b)
        pos.setXYZ(k, x, y, z)
        uv.setXY(k, 0.5 + 1.68 * (u - 0.5) + 0.013 * h, 0.4 + 0.44 * a * s + 0.057 * Math.min(0, j - 3))
        const c = (0.8 + h * 0.89) * (0.002 + 0.998 * ease(1.5, 4.7, j))
        colors.push(c, c, c)
        if (j === 3 && z > 0) {
          for (let n = 0; n < 4; n++) {
            const size = 0.1 + rand() ** 2 * 1.6
            rim.add(
              lava,
              x + rand(),
              y - s * rand(),
              z - rand() * 2.4,
              size,
              size * 0.8,
              size * 1.8,
              size > 1 ? shale[i % 5] : stone,
              rand() * 3,
              rand() * 3,
            )
            const d = rand() ** 5 * 1.14 + 0.035
            chips.add(
              lava,
              x * 1.11,
              y + (rand() - 0.5) * 30 + s * 7,
              z + rand() * 28,
              d,
              d * 0.72,
              d * 1.2,
              d > 0.27 ? shale[i % 5] : stone,
              rand() * 3,
              rand() * 3,
            )
          }
        }
      }
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    mesh(root, geo, surface)
    rim.build(root)
  }

  chips.build(frags)
  // Move every shard independently. Expanding the parent object would
  // stretch each piece, especially across the final close-up.
  const streams = frags.children.map((batch) => {
    const particles = []
    batch.frustumCulled = false
    const item = new T.Matrix4()
    for (let i = 0; i < batch.count; i++) {
      batch.getMatrixAt(i, item)
      const x = item.elements[12],
        y = item.elements[13],
        z = item.elements[14]
      const side = Math.sign(y || 1)
      const velocity = V(x * (0.04 + 0.14 * rand()), side * (1.4 + rand() * 7) + y * 0.38, 1.5 + rand() * 3)
      particles.push({ matrix: item.clone(), start: V(x, y, z), velocity, spin: rand() - 0.5 })
    }
    return { batch, particles }
  })
  const rotate = ocular(parent, maps, level)
  return (t) => {
    const a = response(t).open
    for (const { root, s } of caps) root.rotation.x = -s * a
    const dt = t - 42,
      spin = new T.Matrix4(),
      pos = V()
    for (const { batch, particles } of streams) {
      particles.forEach(({ matrix, start, velocity, spin: rate }, i) => {
        pos.copy(start).addScaledVector(velocity, dt)
        spin
          .makeRotationY(rate * dt)
          .multiply(matrix)
          .setPosition(pos)
        batch.setMatrixAt(i, spin)
      })
      batch.instanceMatrix.needsUpdate = true
    }
    rotate(t)
  }
}
