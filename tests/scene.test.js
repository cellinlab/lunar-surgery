import { test } from 'node:test'
import assert from 'node:assert/strict'
import { framing } from '../src/scene.js'
import { duration } from '../src/film.js'

test('Every export frame has a finite, repeatable camera and the eight planned shots', () => {
  const cuts = []
  for (let f = 0; f < duration * 24; f++) {
    const t = f / 24,
      frame = framing(t)
    const [shot, eye, target, fov, roll] = frame
    if (shot !== cuts.at(-1)?.[0]) cuts.push([shot, t])
    assert.ok([...eye, ...target, roll, fov].every(Number.isFinite))
    assert.ok(fov > 25 && fov < 64)
    assert.ok(eye.distanceTo(target) > 4)
    assert.deepEqual(framing(t), frame)
  }
  assert.deepEqual(cuts, [
    [0, 0],
    [1, 7],
    [2, 15],
    [3, 24],
    [4, 29],
    [5, 37],
    [6, 42],
    [7, 48.25],
  ])
})

test('The low pass enters and exits the trench in the gaps between steel arches', () => {
  const transitions = []
  for (let f = 15 * 120; f < 24 * 120; f++) {
    const [, v] = framing(f / 120)
    if (Math.abs(v.z - 38 * Math.round(v.z / 38)) > 3.7) continue
    assert.ok(Math.abs(v.x) < 5)
    assert.ok(v.y < 12 || v.y > 23)
    const section = v.y < 12 ? 'under' : 'over'
    if (section !== transitions.at(-1)) transitions.push(section)
  }
  assert.deepEqual(transitions, ['over', 'under', 'over'])
})

import * as T from 'three/webgpu'
import { createScene } from '../src/scene.js'

test('The export camera stays clear of crane and ship bodies at 24 fps', async (context) => {
  // Skip texture I/O for the CPU bounds check. Native rendering is checked separately.
  context.mock.method(T.TextureLoader.prototype, 'loadAsync', async () => new T.Texture())
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(55, 2.39, 0.1, 6500)
  const film = await createScene({ scene, camera, renderer: {}, level: 2 })
  const mat = new T.Matrix4(),
    inv = new T.Matrix4(),
    v = new T.Vector3(),
    local = new T.Vector3()
  for (let frame = 0; frame < 42 * 24; frame++) {
    film.update(frame / 24)
    scene.updateMatrixWorld()
    scene.traverseVisible((o) => {
      if (!o.isInstancedMesh || o.geometry.type === 'IcosahedronGeometry') return
      v.copy(camera.position).applyMatrix4(inv.copy(o.matrixWorld).invert())
      if (!o.boundingSphere.containsPoint(v)) return
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox()
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, mat)
        local.copy(v).applyMatrix4(mat.invert())
        if (o.geometry.boundingBox.containsPoint(local))
          assert.fail('Camera enters ' + o.geometry.type + ' on frame ' + frame)
      }
    })
  }
})

import { response } from '../src/ocular.js'
test('The gaze settles before the iris contracts and the aperture remains open', () => {
  const dilated = response(48.5)
  const locked = response(48.76)
  const contracted = response(49.33)
  assert.ok(Math.abs(locked.yaw) < 0.02)
  assert.ok(dilated.yaw < -0.2 && dilated.pupil > 23)
  assert.ok(locked.pupil > 23 && contracted.pupil < 9)
  assert.ok(response(50.2).pupil > contracted.pupil)
  for (let f = 42 * 24; f < 52 * 24; f++) {
    const s = response(f / 24)
    assert.ok(s.open > 0 && s.open < 0.52)
    assert.ok(s.pupil > 5 && s.pupil < 26)
  }
})
