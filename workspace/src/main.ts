import { createCosmos } from './scene/cosmos'
import { createHandPreview } from './ui/handPreview'
import './style.css'
import * as THREE from 'three'
import { createScene } from './scene/createScene'
import { createChristmasTree } from './scene/christmasTree'
import { createSnow } from './scene/snow'
import { createPhotoGallery } from './scene/photos'
import { createOverlay } from './ui/overlay'
import { createMouseFallback } from './input/mouseFallback'
import { createHandsController } from './input/mediapipeHands'
import { createGestureMapper } from './input/gestureMapper'
import { getState, setCameraReady, setFocusIndex, setMode, setPhotoCount, subscribe } from './state'

async function boot() {
  const app = document.querySelector<HTMLDivElement>('#app')
  if (!app) throw new Error('#app missing')

  app.innerHTML = `
    <div id="canvas-root"></div>
    <div id="ui-root"></div>
  `

  const canvasRoot = app.querySelector('#canvas-root') as HTMLElement
  const uiRoot = app.querySelector('#ui-root') as HTMLElement

  const overlay = createOverlay(uiRoot)
  const bundle = createScene(canvasRoot)
  bundle.scene.add(bundle.camera)
  const cosmos = createCosmos(bundle.camera)
  const tree = createChristmasTree()
  const snow = createSnow()
  const photos = createPhotoGallery()

  bundle.root.add(tree.group)
  bundle.scene.add(snow.points)
  bundle.root.add(photos.group)

  setPhotoCount(photos.items.length)
  overlay.setThumbnails(photos.items.map((p) => p.thumbUrl))
  // Refresh thumbs if disk images load later
  window.setTimeout(() => {
    overlay.setThumbnails(photos.items.map((p) => p.thumbUrl))
  }, 1200)

  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()

  const pickPhotoAt = (clientX: number, clientY: number) => {
    const rect = bundle.renderer.domElement.getBoundingClientRect()
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointer, bundle.camera)
    const hit = photos.pick(raycaster)
    if (hit != null) {
      setFocusIndex(hit)
      setMode('FOCUS')
    }
  }

  const mouse = createMouseFallback(bundle.renderer.domElement, pickPhotoAt)
  const hands = createHandsController(overlay.video)
  const drawHands = createHandPreview(overlay.video)
  const gestures = createGestureMapper()

  let starting = false
  overlay.cameraButton.onclick = async () => {
    if (starting) return
    if (hands.ready) {
      hands.stop()
      setCameraReady(false)
      return
    }
    starting = true
    const ok = await hands.start()
    starting = false
    setCameraReady(ok)
  }
  if (new URLSearchParams(location.search).get('camera') !== 'off') overlay.cameraButton.click()

  let lastBurst = 0
  subscribe((state) => {
    if (state.explodeBurst && state.explodeBurst !== lastBurst) {
      lastBurst = state.explodeBurst
      mouse.orbit.shake = 1
    }
  })

  let last = performance.now()
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    const state = getState()

    const handFrames = hands.ready ? hands.detect() : []
    drawHands(handFrames)
    if (!starting) gestures.update(handFrames, mouse.orbit, dt)

    mouse.orbit.target.y = THREE.MathUtils.damp(mouse.orbit.target.y, state.mode === 'FOCUS' ? 3.1 : 3.52, 5, dt)
    cosmos(dt)
    const sky = bundle.scene.background
    if (sky instanceof THREE.Texture) sky.offset.x = (1 - sky.repeat.x) * .5 + .016 * Math.sin(now * .00016)
    tree.update(dt, state.mode, mouse.orbit.theta)
    snow.update(dt)
    mouse.applyToCamera(bundle.camera, dt, gestures.rotating)
    tree.star.quaternion.copy(bundle.camera.quaternion)
    photos.update(dt, state.mode, state.focusIndex, bundle.camera)

    bundle.starField.rotation.y += dt * 0.01
    bundle.composer.render()
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}

boot().catch((err) => {
  console.error(err)
  document.body.innerHTML = `<pre style="color:#f0d28a;padding:24px;font-family:monospace">Failed to start: ${String(err)}</pre>`
})
