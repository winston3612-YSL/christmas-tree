import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import * as THREE from 'three'
import type { SceneMode } from '../state'

// A small studio reflection map gives each lacquered bauble a curved softbox highlight.
function baubleFinish() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createLinearGradient(0,0,0,256)
  for (const [pos, value] of [[0, '#edfaff'], [.22,'#fef8f0'], [.44,'#c7cee5'], [.54,'#503648'], [.81,'#a37173'], [1,'#ffdfad']] as const) {
    grad.addColorStop(pos,value)
  }
  ctx.fillStyle = grad
  ctx.fillRect(0,0,256,256)
  const rim = ctx.createRadialGradient(128,128,65,128,128,128)
  rim.addColorStop(0,'#10071400')
  rim.addColorStop(.82,'#0b05197a')
  rim.addColorStop(1,'#fff3cbb0')
  ctx.fillStyle = rim
  ctx.fillRect(0,0,256,256)
  const matcap = new THREE.CanvasTexture(canvas)
  matcap.colorSpace = THREE.SRGBColorSpace
  const mat = new THREE.MeshMatcapMaterial({matcap})
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float shine = max(dot(normal,normalize(vec3(-.39,.56,.76))),0.);
      float glint = max(dot(normal,normalize(vec3(.85,.23,.46))),0.);
      outgoingLight += vec3(1.,.95,.8)*(2.9*pow(shine,95.)+.3*pow(shine,12.)+1.7*pow(glint,125.));
      #include <opaque_fragment>`)
  }
  return mat
}

export function createDecorations(parent: THREE.Object3D) {
  const count = 108
  const presents = 32
  const material = new THREE.MeshPhongMaterial({ shininess: 54, specular: 0x957554 })
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), baubleFinish(), count)
  const boxes = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, .045), material, presents * 2)
  const silk = new THREE.MeshPhongMaterial({ color: 0xffda85, shininess: 45, emissive: 0x664014 })
  const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(.22,.27,.26,12), silk, count)
  const loops = new THREE.InstancedMesh(new THREE.TorusGeometry(.16,.035,6,12), silk, count)
  const bands = new THREE.InstancedMesh(new THREE.BoxGeometry(), silk, presents * 2)
  const bows = new THREE.InstancedMesh(new THREE.TorusGeometry(.19, .04, 6, 14), silk, presents * 2)
  const parts = [balls, boxes, bands, bows, caps, loops]
  for (const part of parts) {
    part.frustumCulled = false
    parent.add(part)
  }
  const palette = [0xfa1536, 0xffc447, 0x00c6b2, 0xe40824, 0xffde82]
  const items = Array.from({ length: count + presents }, (_, i) => {
    const gift = i >= count
    const j = i - count
    const angle = gift ? j * 2 * Math.PI / presents : i * 2.39996
    const t = Math.pow(i / count, 1.5)
    const size = gift ? .26 + Math.random() * .34 : (.083 + Math.random() * .082) * (1 - .35 * t)
    const radius = gift ? 3.12 + (i % 2) * .53 : 2.71 * (1 - t) + .31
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
      if (i < count) {
        balls.setMatrixAt(i, body.matrix)
        caps.setMatrixAt(i, matrix.copy(body.matrix).multiply(piece.matrix.makeTranslation(0,1,0)))
        loops.setMatrixAt(i, matrix.copy(body.matrix).multiply(piece.matrix.makeTranslation(0,1.25,0)))
        return
      }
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
