import * as THREE from 'three'
import type { SceneMode } from '../state'

export function createDecorations(parent: THREE.Object3D) {
  const count = 108
  const presents = 32
  const material = new THREE.MeshPhongMaterial({ shininess: 54, specular: 0x957554 })
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 12), material, count)
  const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, presents * 2)
  const silk = new THREE.MeshPhongMaterial({ color: 0xffda85, shininess: 45, emissive: 0x664014 })
  const bands = new THREE.InstancedMesh(new THREE.BoxGeometry(), silk, presents * 2)
  const bows = new THREE.InstancedMesh(new THREE.TorusGeometry(.19, .04, 6, 14), silk, presents * 2)
  const parts = [balls, boxes, bands, bows]
  for (const part of parts) {
    part.frustumCulled = false
    parent.add(part)
  }
  const palette = [0xe00833, 0xffad22, 0x00a69c, 0xce0029, 0xbf0626]
  const items = Array.from({ length: count + presents }, (_, i) => {
    const gift = i >= count
    const j = i - count
    const angle = gift ? j * 2 * Math.PI / presents : i * 2.39996
    const t = Math.pow(i / count, 1.5)
    const size = gift ? .26 + Math.random() * .34 : .066 + Math.random() * .078
    const radius = gift ? 3.12 + (i % 2) * .53 : 2.86 * (1 - t) + .29
    const color = new THREE.Color(palette[i % palette.length])
    if (gift) {
      boxes.setColorAt(j * 2, color)
      boxes.setColorAt(j * 2 + 1, color)
    } else balls.setColorAt(i, color)
    const home = new THREE.Vector3(radius * Math.cos(angle), gift ? -.42 + size / 2 : .21 + t * 6.43, radius * Math.sin(angle))
    const away = new THREE.Vector3(Math.cos(angle) * (4 + Math.random() * 2), Math.random() * 9 - 1, Math.sin(angle) * 4)
    return { home, away, size, angle }
  })
  const body = new THREE.Object3D()
  const piece = new THREE.Object3D()
  const matrix = new THREE.Matrix4()
  let spread = 0
  let scale = 1
  return (dt: number, mode: SceneMode) => {
    spread = THREE.MathUtils.damp(spread, mode === 'TREE' ? 0 : 1, 4, dt)
    scale = THREE.MathUtils.damp(scale, mode === 'FOCUS' ? 0 : 1, 6, dt)
    items.forEach(({ home, away, size, angle }, i) => {
      body.position.lerpVectors(home, away, spread)
      body.scale.setScalar(size * scale)
      body.rotation.set(spread * angle, angle, spread * 3)
      body.updateMatrix()
      if (i < count) return balls.setMatrixAt(i, body.matrix)
      const index = (i - count) * 2
      const put = (part: THREE.InstancedMesh, n: number, x: number, y: number, w: number, h: number, d: number, tilt = 0) => {
        piece.position.set(x, y, 0)
        piece.scale.set(w, h, d)
        piece.rotation.z = tilt
        piece.updateMatrix()
        part.setMatrixAt(index + n, matrix.multiplyMatrices(body.matrix, piece.matrix))
      }
      put(boxes, 0, 0, 0, 1, 1, 1)
      put(boxes, 1, 0, .41, 1.06, .2, 1.06)
      put(bands, 0, 0, 0, .14, 1.04, 1.07)
      put(bands, 1, 0, 0, 1.07, 1.04, .14)
      put(bows, 0, -.16, .61, 1, .55, 1, -.5)
      put(bows, 1, .16, .61, 1, .55, 1, .5)
    })
    for (const part of parts) part.instanceMatrix.needsUpdate = true
  }
}
