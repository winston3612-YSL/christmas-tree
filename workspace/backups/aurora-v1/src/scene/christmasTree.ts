import { createDecorations } from './decorations'
import * as THREE from 'three'
import type { SceneMode } from '../state'

const PARTICLE_COUNT = 22500
const SPIRAL_COUNT = 1800
const TOTAL = PARTICLE_COUNT + SPIRAL_COUNT

export function createCircleTexture(): THREE.Texture {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(255,240,200,0.85)')
  g.addColorStop(0.7, 'rgba(120,180,255,0.25)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function sampleTreePosition(out: THREE.Vector3, i: number, seed: number) {
  const t = i / PARTICLE_COUNT
  const height = 7.2
  const y = Math.pow(t, 1.48) * height
  const radiusAtY = (1 - y / height) * (2.82 + .21 * Math.cos(y * 5.4)) + 0.12
  const angle = seed * 12.9898 + i * 2.399963
  const r = (.69 + .31 * Math.sqrt((seed * 7.13 + i * 0.017) % 1)) * radiusAtY
  out.set(Math.cos(angle) * r, y - 0.2, Math.sin(angle) * r)
}

function sampleSpiral(out: THREE.Vector3, i: number) {
  const t = i / SPIRAL_COUNT
  const y = t * 7.0
  const radius = (1 - t) * 3.03 + 0.22
  const turns = 6.5
  const angle = t * Math.PI * 2 * turns
  out.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius)
}

function sampleScatter(out: THREE.Vector3, i: number, seed: number) {
  const u = (seed * 0.137 + i * 0.618033) % 1
  const v = (seed * 0.271 + i * 0.381966) % 1
  const theta = u * Math.PI * 2
  const phi = Math.acos(2 * v - 1)
  const radius = 4.2 + ((seed * 0.913 + i * 0.047) % 1) * 3.8
  out.set(
    radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi) * 0.85 + 2.8,
    radius * Math.sin(phi) * Math.sin(theta),
  )
}

function sampleFocusRing(out: THREE.Vector3, i: number, seed: number) {
  const ring = 5.5 + ((seed + i * 0.11) % 1) * 2.2
  const a = (i / TOTAL) * Math.PI * 2 * 3 + seed
  const y = ((seed * 3.1 + i * 0.07) % 1) * 6 - 0.5
  out.set(Math.cos(a) * ring, y + 2.2, Math.sin(a) * ring * 0.72)
}

function makeStarMesh(): THREE.Group {
  const group = new THREE.Group()
  const shape = new THREE.Shape()
  const spikes = 5
  const outer = 0.46
  const inner = 0.22
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = (i / (spikes * 2)) * Math.PI * 2 + Math.PI / 2
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  })
  geo.center()
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffe29a,
    emissive: 0xffc857,
    emissiveIntensity: 2.5,
    metalness: 0.4,
    roughness: 0.25,
  })
  const mesh = new THREE.Mesh(geo, mat)
  group.add(mesh)

  const glow = new THREE.PointLight(0xffd978, 2.5, 12, 2)
  group.add(glow)
  group.position.set(0, 7.35, 0)
  return group
}

export type ChristmasTree = {
  group: THREE.Group
  update: (dt: number, mode: SceneMode, burstAt: number) => void
  star: THREE.Group
  setSpin: (spinY: number) => void
}

export function createChristmasTree(): ChristmasTree {
  const group = new THREE.Group()
  const treePos = new Float32Array(TOTAL * 3)
  const scatterPos = new Float32Array(TOTAL * 3)
  const focusPos = new Float32Array(TOTAL * 3)
  const current = new Float32Array(TOTAL * 3)
  const colors = new Float32Array(TOTAL * 3)
  const tmp = new THREE.Vector3()

  for (let i = 0; i < TOTAL; i++) {
    const seed = Math.random()
    if (i < PARTICLE_COUNT) sampleTreePosition(tmp, i, seed)
    else sampleSpiral(tmp, i - PARTICLE_COUNT)
    treePos[i * 3] = tmp.x
    treePos[i * 3 + 1] = tmp.y
    treePos[i * 3 + 2] = tmp.z

    sampleScatter(tmp, i, seed)
    scatterPos[i * 3] = tmp.x
    scatterPos[i * 3 + 1] = tmp.y
    scatterPos[i * 3 + 2] = tmp.z

    sampleFocusRing(tmp, i, seed)
    focusPos[i * 3] = tmp.x
    focusPos[i * 3 + 1] = tmp.y
    focusPos[i * 3 + 2] = tmp.z

    current[i * 3] = treePos[i * 3]
    current[i * 3 + 1] = treePos[i * 3 + 1]
    current[i * 3 + 2] = treePos[i * 3 + 2]

    const isSpiral = i >= PARTICLE_COUNT
    const bright = Math.random()
    const c = isSpiral ? new THREE.Color(1.45, .94, .46)
      : bright > .965 ? new THREE.Color(3.6, 2.5, 1.35)
      : bright > .94 ? new THREE.Color(.34, 1.24, .91)
      : new THREE.Color(.003, .06 + bright * .37, .055 + bright * .15)
    c.toArray(colors, i * 3)
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(current, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))

  const mat = new THREE.PointsMaterial({
    size: 0.103,
    map: createCircleTexture(),
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  })

  const points = new THREE.Points(geo, mat)
  points.frustumCulled = false
  group.add(points)
  // Overlapping evergreen tiers keep the light strings readable against the sky.
  const crown = new THREE.Group()
  const pine = new THREE.MeshPhongMaterial({color: 0x005e47, flatShading: true, specular: 0x06231a})
  for (let i = 0; i < 9; i++) {
    const radius = 2.92 - i * .309
    const height = Math.min(2.8, 7.1 - i * .76)
    const tier = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 42), pine)
    tier.position.y = i * .76 + height / 2 - .12
    tier.rotation.y = i * .54
    crown.add(tier)
  }
  points.add(crown)
  const decorate = createDecorations(points)

  const star = makeStarMesh()
  group.add(star)

  let mode: SceneMode = 'TREE'
  let spin = 0
  let burstBoost = 0

  const targetFor = (m: SceneMode) => {
    if (m === 'SCATTER') return scatterPos
    if (m === 'FOCUS') return focusPos
    return treePos
  }

  const update = (dt: number, nextMode: SceneMode, burstAt: number) => {
    if (nextMode !== mode) {
      mode = nextMode
      if (mode === 'SCATTER' && burstAt > 0) burstBoost = 1
    }

    burstBoost = Math.max(0, burstBoost - dt * 1.6)
    const to = targetFor(mode)
    const blend = Math.min(1, dt * 3.4)
    const boost = 1 + burstBoost * 0.55
    const positions = geo.attributes.position.array as Float32Array

    for (let i = 0; i < TOTAL; i++) {
      const i3 = i * 3
      const spiral = mode === 'SCATTER' && i >= PARTICLE_COUNT
      const dest = spiral ? treePos : to
      const factor = spiral ? 1 : boost
      const tx = dest[i3] * factor
      const ty = (dest[i3 + 1] - 2.8) * factor + 2.8
      const tz = dest[i3 + 2] * factor
      positions[i3] += (tx - positions[i3]) * blend
      positions[i3 + 1] += (ty - positions[i3 + 1]) * blend
      positions[i3 + 2] += (tz - positions[i3 + 2]) * blend
    }
    geo.attributes.position.needsUpdate = true

    spin += dt * (mode === 'TREE' ? 0.12 : 0.04)
    points.rotation.y = spin
    crown.scale.setScalar(THREE.MathUtils.damp(crown.scale.x, mode === 'TREE' ? 1 : 0, 8, dt))
    crown.visible = crown.scale.x > .01
    decorate(dt, mode)
    mat.opacity = THREE.MathUtils.damp(mat.opacity, mode === 'FOCUS' ? .18 : .94, 5, dt)
    const pulse = 1 + Math.sin(performance.now() * 0.003) * 0.08
    star.scale.setScalar(pulse)
    const light = star.children.find((c) => c instanceof THREE.PointLight) as THREE.PointLight
    if (light) light.intensity = 2.2 + Math.sin(performance.now() * 0.004) * 0.6
  }

  return {
    group,
    star,
    update,
    setSpin: (spinY: number) => {
      group.rotation.y = spinY
    },
  }
}
