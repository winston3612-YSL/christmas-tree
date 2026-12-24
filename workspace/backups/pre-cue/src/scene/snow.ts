import { createCircleTexture } from './christmasTree'
import * as THREE from 'three'

export type SnowSystem = {
  points: THREE.Points
  update: (dt: number) => void
}

export function createSnow(count = 700): SnowSystem {
  const positions = new Float32Array(count * 3)
  const speeds = new Float32Array(count)

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 28
    positions[i * 3 + 1] = Math.random() * 18
    positions[i * 3 + 2] = (Math.random() - 0.5) * 28
    speeds[i] = 0.4 + Math.random() * 0.9
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const mat = new THREE.PointsMaterial({
    color: 0xe8f3ff,
    size: 0.106,
    map: createCircleTexture(),
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const points = new THREE.Points(geo, mat)

  const update = (dt: number) => {
    const arr = geo.attributes.position.array as Float32Array
    const t = performance.now() * 0.001
    for (let i = 0; i < count; i++) {
      const i3 = i * 3
      arr[i3 + 1] -= speeds[i] * dt
      arr[i3] += Math.sin(t + i) * dt * .45
      if (arr[i3 + 1] < -2) {
        arr[i3 + 1] = 14 + Math.random() * 4
        arr[i3] = (Math.random() - 0.5) * 28
        arr[i3 + 2] = (Math.random() - 0.5) * 28
      }
    }
    geo.attributes.position.needsUpdate = true
  }

  return { points, update }
}
