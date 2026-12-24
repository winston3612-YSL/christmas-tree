import * as THREE from 'three'
import { cycleMode, setFocusIndex, setMode, getState } from '../state'

export type OrbitState = {
  theta: number
  phi: number
  radius: number
  target: THREE.Vector3
  shake: number
}

export type MouseFallback = {
  orbit: OrbitState
  applyToCamera: (camera: THREE.PerspectiveCamera, dt: number, rotating?: boolean) => void
  dispose: () => void
}

export function createMouseFallback(
  dom: HTMLElement,
  onPickPhoto: (x: number, y: number) => void,
): MouseFallback {
  const orbit: OrbitState = {
    theta: 0.35,
    phi: 1.34,
    radius: 13.5,
    target: new THREE.Vector3(0, 3.52, 0),
    shake: 0,
  }

  let dragging = false
  let lastX = 0
  let lastY = 0
  let dragDistance = 0

  const onPointerDown = (e: PointerEvent) => {
    dragging = true
    dragDistance = 0
    lastX = e.clientX
    lastY = e.clientY
    dom.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: PointerEvent) => {
    if (!dragging) return
    const dx = e.clientX - lastX
    const dy = e.clientY - lastY
    lastX = e.clientX
    lastY = e.clientY
    dragDistance += Math.hypot(dx, dy)
    orbit.theta -= dx * 0.005
    orbit.phi = THREE.MathUtils.clamp(orbit.phi - dy * 0.005, 0.35, Math.PI - 0.35)
  }

  const onPointerUp = (e: PointerEvent) => {
    const wasClick = dragDistance < 6
    dragging = false
    try {
      dom.releasePointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
    if (wasClick) onPickPhoto(e.clientX, e.clientY)
  }

  const onWheel = (e: WheelEvent) => {
    e.preventDefault()
    orbit.radius = THREE.MathUtils.clamp(orbit.radius + e.deltaY * 0.01, 6, 28)
  }

  const onKey = (e: KeyboardEvent) => {
    if (document.body.classList.contains('casting') || document.querySelector('dialog[open]')) return
    if (e.code === 'Space') {
      e.preventDefault()
      cycleMode()
    } else if (e.key === '1') setMode('TREE')
    else if (e.key === '2') setMode('SCATTER')
    else if (e.key === '3') setMode('FOCUS')
    else if (e.key === 'ArrowLeft') setFocusIndex(getState().focusIndex - 1)
    else if (e.key === 'ArrowRight') setFocusIndex(getState().focusIndex + 1)
  }

  dom.addEventListener('pointerdown', onPointerDown)
  dom.addEventListener('pointermove', onPointerMove)
  dom.addEventListener('pointerup', onPointerUp)
  dom.addEventListener('wheel', onWheel, { passive: false })
  window.addEventListener('keydown', onKey)

  const desired = new THREE.Vector3()
  const current = new THREE.Vector3(0, 4.2, 14)

  const applyToCamera = (camera: THREE.PerspectiveCamera, dt: number, rotating = false) => {
    const sinPhi = Math.sin(orbit.phi)
    desired.set(
      orbit.target.x + orbit.radius * sinPhi * Math.sin(orbit.theta),
      orbit.target.y + orbit.radius * Math.cos(orbit.phi),
      orbit.target.z + orbit.radius * sinPhi * Math.cos(orbit.theta),
    )

    if (orbit.shake > 0) {
      desired.x += (Math.random() - 0.5) * orbit.shake * 0.15
      desired.y += (Math.random() - 0.5) * orbit.shake * 0.1
      orbit.shake = Math.max(0, orbit.shake - dt * 4)
    }

    current.lerp(desired, rotating ? 1 - Math.exp(-dt * 28) : Math.min(1, dt * 5))
    camera.position.copy(current)
    camera.lookAt(orbit.target)
  }

  return {
    orbit,
    applyToCamera,
    dispose: () => {
      dom.removeEventListener('pointerdown', onPointerDown)
      dom.removeEventListener('pointermove', onPointerMove)
      dom.removeEventListener('pointerup', onPointerUp)
      dom.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
    },
  }
}
