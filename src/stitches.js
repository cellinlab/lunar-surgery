import * as T from 'three/webgpu'
import {
  V,
  tau,
  ease,
  group,
  mesh,
  steel,
  light,
  Parts,
  rng,
  bolt,
  drum,
  box,
  stone,
  sphere,
} from './forge.js'

function socket(b, p, s, z, detail) {
  const x = 29 * s
  for (const [d, h, y, m] of [
    [15, 15, -4, p.hull],
    [14, 1, 3.5, p.ochre],
    [12, 1, 4.42, p.blue],
    [10.8, 0.2, 5, p.amber],
    [10.4, 0.9, 5.33, p.black],
    [9, 0.55, 5.87, p.silver],
    [8.2, 0.55, 6, p.black],
  ]) {
    b.add(m, x, y, z, d, h, d, drum)
  }
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16,
      cs = Math.cos(a),
      sn = Math.sin(a)
    const add = (m, r, y, w, h, d, g) => b.add(m, x + r * sn, y, z + r * cs, w, h, d, g, 0, a)
    add(i % 4 ? p.hull : p.ochre, 6.52, 2, 1.92, 4.8, 2.36)
    add(p.black, 6.52, 4.43, 1.63, 0.23, 0.86)
    add(i % 4 ? p.window : p.red, 6.52, 4.57, 1.14, 0.054, 0.16)
    add(p.blue, 4.2, 6.23, 0.74, 0.69, 0.92)
    if (detail) {
      for (const dx of [4.17, 5.7, 7.28]) add(p.silver, dx, dx < 5 ? 6.56 : 4.53, 0.31, 0.18, 0.31, bolt)
      add(p.black, 3.82, 6.18, 1, 0.29, 0.42)
      add(p.ochre, 3.45, 6.06, 0.43, 0.36, 0.5)
      for (let j = 0; j < 5; j++) {
        const angle = a + 0.03 * (j - 2)
        b.add(
          p.black,
          x + 7.45 * Math.sin(angle),
          3.4,
          z + 7.45 * Math.cos(angle),
          0.092,
          1.84,
          0.41,
          box,
          0,
          angle,
        )
      }
    }
  }
}

// An independent transform for each half of a braid gives it a real pivot at
// its ferrule. All repeated stitches share their tube buffers.
function braid(s, p, detail) {
  const g = new T.Group()
  const path = (q, d = 0, a = 0) => {
    const bend = 1.27 * q,
      dx = 41.18 * Math.sin(bend),
      dy = 12 * Math.cos(bend),
      len = Math.hypot(dx, dy)
    return V(
      -s * ((29 * (1 - Math.cos(bend))) / (1 - Math.cos(1.27)) + (d * Math.cos(a) * dy) / len),
      12 * Math.sin(bend) - ((d * dx) / len) * Math.cos(a),
      d * Math.sin(a),
    )
  }
  const wire = (m, d, r, a, k, n) => {
    const points = []
    for (let i = 0; i <= n; i++) points.push(path(i / n, d, a + ((s * i) / n) * k - s * 11))
    const curve = new T.CatmullRomCurve3(points)
    const cable = new T.TubeGeometry(curve, n, r, detail ? 16 : 8)
    const uv = cable.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 8)
    mesh(g, cable, m)
    if (detail && d === 1.8) {
      const frames = curve.computeFrenetFrames(128, false)
      for (let h = 0; h < 8; h++) {
        const points = []
        for (let i = 0; i <= 128; i++) {
          const u = i / 128,
            a = u * 32 + (h * tau) / 8
          points.push(
            curve
              .getPointAt(u)
              .addScaledVector(frames.normals[i], 0.489 * Math.sin(a))
              .addScaledVector(frames.binormals[i], 0.489 * Math.cos(a)),
          )
        }
        mesh(g, new T.TubeGeometry(new T.CatmullRomCurve3(points), 128, 0.118, 6), h % 3 ? p.strand : p.blue)
      }
    }
  }
  wire(p.black, 0, 1.34, 0, 0, 32)
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10
    wire(i % 3 ? p.silver : p.blue, 1.8, 0.568, a, 11, detail ? 118 : 56)
  }
  return g
}
function truss(b, p, a, c, w) {
  const axis = c.clone().sub(a).normalize(),
    n = V(-axis.y, axis.x, 0)
  const at = (u, s, d) =>
    a
      .clone()
      .lerp(c, u)
      .addScaledVector(n, s * w)
      .add(V(0, 0, d * w))
  b.rod(p.black, a, c, w * 1.54, w * 1.45)
  for (const d of [-1, 1]) {
    for (const s of [-1, 1])
      b.rod(s > 0 ? p.silver : p.ochre, at(0, s, d), at(1, s, d), w * 0.23, w * 0.23, bolt)
    for (let i = 0; i < 7; i++) {
      b.rod(
        i % 3 ? p.hull : p.ochre,
        at(i / 7, 0, d * 0.84),
        at((i + 0.92) / 7, 0, d * 0.84),
        1.65 * w,
        0.27 * w,
      )
      b.rod(p.blue, at(i / 7, 1, d), at((i + 1) / 7, -1, d), w * 0.22)
      b.rod(
        i % 3 ? p.window : p.amber,
        at(i / 7, 0.6, d * 1.05),
        at((i + 0.57) / 7, 0.6, d * 1.05),
        w * 0.032,
      )
    }
  }
  for (const v of [a, c]) {
    b.add(p.black, v.x, v.y, v.z, 3 * w, 3 * w, 3 * w, drum, 0, 0, Math.PI * 0.5)
    b.add(p.ochre, v.x, v.y, v.z, 2.4 * w, 3.15 * w, 2.4 * w, drum, 0, 0, Math.PI * 0.5)
    b.add(p.blue, v.x, v.y, v.z, 1.73 * w, 3.32 * w, 1.73 * w, drum, 0, 0, Math.PI * 0.5)
    b.add(p.hull, v.x, v.y, v.z, 1.25 * w, 3.39 * w, 1.25 * w, bolt, 0, 0, Math.PI * 0.5)
    for (let j = 0; j < 12; j++) {
      const a = (j * tau) / 12
      b.add(
        j === 2 ? p.window : p.silver,
        v.x + w * Math.cos(a),
        v.y + w * Math.sin(a),
        v.z,
        0.126 * w,
        3.19 * w,
        0.126 * w,
        bolt,
        0,
        0,
        Math.PI * 0.5,
      )
    }
  }
}
function cranes(parent, p, level) {
  const b = new Parts(),
    r = rng(99),
    arms = []
  for (let i = -13; i <= 10; i++) {
    const s = i % 2 ? 1 : -1,
      z = i * 38 + 16,
      h = 26 + 13 * r(),
      x = s * (49 + r() * 8)
    b.add(p.hull, x, 1, z, 16, 13, 12)
    for (let j = 0; j < 16; j++) {
      const a = x + s * (r() * 48 + 6),
        c = z + 8 - r() * 16,
        d = 5 + 13 * r()
      b.add(j % 5 ? p.hull : p.black, a, d / 2 - 1, c, 3, d + 4, 3.8)
      b.add(p.amber, a, d + 1, c, 1.55, 0.15, 2.61)
      b.add(p.silver, a, d + 2, c, 0.16, 3, 0.16, bolt)
      b.add(p.red, a, d + 3.6, c, 0.27, 0.35, 0.27)
    }
    truss(b, p, V(x, 7, z), V(x + s * 9, h, z), 3.1)
    const claw = group(parent, x + s * 9, h, z),
      a = new Parts()
    arms.push({ claw, s, i })
    claw.rotation.y = 0.18 * Math.sin(4.62 * i)
    truss(a, p, V(), V(-s * 34, 8, 0), 2.46)
    truss(a, p, V(-s * 34, 8, 0), V(-s * 44, -5, 0), 1.54)
    for (const k of [-1, 1]) {
      a.rod(p.silver, V(-s * 5, -3, k * 3), V(-s * 25, 3, k * 3), 0.93, 0.93, drum)
      a.rod(p.black, V(-s * 44, -6, k * 2), V(-s * 44, -12, k * 2), 0.56)
      a.rod(p.ochre, V(-s * 44, -12, k * 2), V(-s * 43, -15, k), 0.95)
      a.add(p.arc, -s * 43, -15, k, 0.55, 0.76, 0.52)
    }
    a.build(claw)
  }
  b.build(parent)
  return (t) => {
    for (const { claw, s, i } of arms)
      claw.rotation.z = s * 0.19 * Math.cos(Math.min(t, 32.55) * 0.51 + i * 3.4)
  }
}
function fleet(root, p) {
  const r = rng(729),
    b = new Parts(),
    waves = []
  for (let n = 0; n < 7; n++) {
    const g = group(root)
    for (let j = 0; j < 13; j++) {
      const x = r() * 108 - 54,
        y = r() * 53 + 19,
        z = r() * 790 - 430,
        k = 0.18 + r() ** 4 * 0.93
      const add = (m, a, h, l, w, t, d, geo) =>
        b.add(m, x + a * k, y + h * k, z + l * k, w * k, t * k, d * k, geo, 0, 0, geo ? 1.57 : 0)
      add(p.hull, 0, 0, 0, 3, 2.8, 11)
      add(p.blue, 0, 0.51, -4.5, 1.84, 2.8, 5)
      add(p.black, 0, 1.75, -4.5, 2.5, 0.66, 3)
      add(p.window, 0, 1.76, -5.73, 2.58, 0.21, 0.4)
      add(p.red, 0, 2.4, -4.5, 0.31, 0.49, 0.39)
      for (const s of [-1, 1]) {
        add(p.black, s * 2.6, 0, 2, 4.17, 0.61, 3)
        add(p.ochre, s * 3.5, 0, 1, 2, 7, 2, bolt)
        add(p.blue, s * 3.5, 0, 4, 1.81, 3, 1.81, drum)
        add(p.arc, s * 3.5, 0, 5.63, 1.24, 0.44, 1.24, drum)
        add(p.arc, s * 3.5, 0, 6.2, 0.34, 1.5, 0.34)
        for (let i = 0; i < 6; i++) add(i % 2 ? p.silver : p.white, s * 1.47, 0, i * 1.1 - 3, 0.57, 2.25, 1)
      }
    }
    b.build(g)
    waves.push(g)
  }
  return (t) => {
    waves.forEach((g, n) => {
      g.position.z = -(Math.min(t, 32.55) - 20) * (4 + n)
      g.position.y = Math.sin(n + Math.min(t, 32.55) * 0.47) * 1.6
    })
  }
}
function sparkField(parent, p) {
  const r = rng(410),
    flares = []
  for (let i = 0; i < 3; i++) {
    const g = group(parent),
      b = new Parts()
    for (let j = 0; j < 168; j++) {
      const a = r() * tau,
        k = 0.23 + 5 * r() ** 2,
        u = (r() - 0.5) * 2
      const v = V(Math.sin(a) * k, k * u + 0.5, Math.cos(a) * k)
      b.rod(j % 8 ? p.amber : p.arc, v, v.clone().multiplyScalar(1.05 + r() * 0.25), 0.013 + r() * 0.023)
    }
    b.build(g)
    flares.push(g)
  }
  const lamp = new T.PointLight(0x75bfff, 45, 18)
  lamp.castShadow = true
  parent.add(lamp)
  const spot = mesh(parent, sphere, p.arc)
  return (t, v, k, ratio) => {
    lamp.position.copy(v)
    spot.position.copy(v)
    lamp.intensity = k * (33 + 18 * Math.sin(64 * t)) * ratio * ratio
    lamp.distance = 18 * ratio
    spot.scale.setScalar(k * 0.46 * ratio)
    flares.forEach((f, i) => {
      const age = (t * 1.8 + i * 0.33) % 1
      f.visible = k > 0.02
      f.position.copy(v)
      f.scale.setScalar((age + 0.04) * ratio * k)
      f.rotation.y = i * 2.8 + t * 0.12
    })
  }
}
export function construction(parent, p, maps, level) {
  const r = rng(512),
    bases = new Parts(),
    last = group(parent),
    halves = []
  p.hull = steel(0xd2d2ce, 0.33, 0.52, { map: maps.hull, bumpMap: maps.hull, bumpScale: 0.06 })
  p.strand = steel(0x93999f, 0.54, 0.34)
  const prefabs = [-1, 1].map((s) => braid(s, p, false))
  for (let i = -14; i <= 10; i++) {
    const z = i * 38
    for (const s of [-1, 1]) {
      const x = 29 * s
      socket(bases, p, s, z, i === 0)
      const pivot = group(i === 0 ? last : parent, x, 5.7, z)
      pivot.scale.y = 1 + 0.125 * Math.sin(i * 3.63)
      pivot.add(i === 0 ? braid(s, p, true) : prefabs[s > 0 ? 1 : 0].clone())
      const stop = 37.8 + (i + 8) * 0.245
      halves.push({ pivot, s, i, stop })
    }
  }
  const rods = new Parts()
  for (const s of [-1, 1]) {
    const x = 29 * s
    rods.add(p.hull, x, 2.5, 0, 5.9, 11, 5.9, drum)
    rods.add(p.ochre, x, 7.4, 0, 6.5, 1.19, 6.5, drum)
    rods.add(p.black, x, 6.54, 0, 6.2, 0.63, 6.2, drum)
    for (let j = 0; j < 24; j++) {
      const a = (tau * j) / 24
      rods.add(p.silver, x + 3.1 * Math.sin(a), 7.58, 3.1 * Math.cos(a), 0.24, 0.97, 0.44, bolt)
    }
  }
  rods.build(last)
  bases.build(parent)
  const cranesUpdate = cranes(parent, p, level),
    shipsUpdate = fleet(parent, p),
    spark = sparkField(parent, p)
  const blast = group(parent),
    b = new Parts()
  for (let j = 0; j < 1150; j++) {
    const d = r() ** 4 * 1.4 + 0.04
    b.add(
      j % 8 ? p.hull : p.amber,
      (r() - 0.5) * 91,
      r() * 57,
      (r() - 0.5) * 120,
      d,
      d * 1.4,
      0.66 * d,
      stone,
      r() * 3,
      r() * 3,
    )
  }
  b.build(blast)
  return (t) => {
    cranesUpdate(t)
    shipsUpdate(t)
    last.position.y = t < 28.99 ? 0 : 28 * (1 - ease(29, 32.55, t) ** 2.3)
    const fall = Math.max(0, t - 32.55)
    last.position.y += Math.exp(-fall * 8) * Math.sin(27 * fall) * 2
    for (const { pivot, s, i, stop } of halves) {
      const dt = Math.max(0, t - stop),
        release = ease(0, 0.51, dt)
      pivot.rotation.z = -s * (release * (1.03 + 0.32 * Math.sin(i * 7)) + 0.23 * Math.sin(dt * 12) * release)
      pivot.rotation.y = 0.26 * release * Math.sin(i * 2 + s)
      pivot.position.x = 29 * s + release * s * dt * 4
      pivot.position.y = 5.7 + release * dt * 3.1
    }
    blast.visible = t > 39.76
    blast.position.y = 18 + Math.max(0, t - 39.76) * 9
    blast.scale.setScalar(0.001 + Math.max(0, t - 39.76) * 0.83)
    if (t < 15)
      spark(
        t,
        V(-29 + 2.6 * Math.sin(t * 0.27 - 0.96), 8, 2.65 * Math.cos(t * 0.27 - 0.96)),
        1 - ease(6.38, 7, t),
        1,
      )
    else if (t < 37) spark(t, V(-29, 7.9, 2.5), Math.exp(-fall * 2.5) * ease(32.49, 32.55, t), 6)
    else {
      const i = Math.round((t - 37.8) / 0.245) - 8
      spark(t, V(0, 18, i * 38), 1 - ease(0, 0.13, Math.abs(t - (37.8 + (i + 8) * 0.245))), 5)
    }
  }
}
