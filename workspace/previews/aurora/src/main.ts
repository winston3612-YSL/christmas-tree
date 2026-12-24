import {createCues} from './ui/cues'
import {createMagic} from './magic/magic'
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
import { createMovieMode } from './input/movieMode'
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
  const tree = createChristmasTree()
  const snow = createSnow()
  const photos = createPhotoGallery(()=>tree.spin)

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
  const magic=createMagic(overlay.video,canvas=>{
    photos.hang(canvas,bundle.camera)
    setPhotoCount(photos.items.length)
    overlay.setThumbnails(photos.items.map(p=>p.thumbUrl))
  })
  let movie:ReturnType<typeof createMovieMode>|undefined
  const cues=createCues(mouse.orbit.theta,magic.cast,()=>movie?.active?movie.stop():movie?.start())
  movie=createMovieMode(cues,magic,mouse.orbit)
  window.addEventListener('keydown',e=>{
    if(e.code==='KeyM'&&!e.repeat&&!document.querySelector('dialog[open]')) movie?.active?movie.stop():movie?.start()
  })
  const gestures = createGestureMapper(magic.cast)

  let starting = new URLSearchParams(location.search).get('camera') !== 'off'
  if (starting) hands.start().then((ok) => {
    starting = false
    setCameraReady(ok)
    if (!ok) {
      overlay.video.style.opacity = '0.35'
    }
  })

  let lastBurst = 0
  let lastMode = getState().mode
  subscribe((state) => {
    if (state.explodeBurst && state.explodeBurst !== lastBurst) {
      lastBurst = state.explodeBurst
      mouse.orbit.shake = 1
    }
    if (lastMode === state.mode) return
    lastMode = state.mode
    if (state.mode === 'FOCUS') {
      mouse.orbit.target.lerp(new THREE.Vector3(0, 2.6, 0), 0.15)
      mouse.orbit.radius += (9 - mouse.orbit.radius) * 0.08
    } else if (state.mode === 'SCATTER') {
      mouse.orbit.target.lerp(new THREE.Vector3(0, 3.0, 0), 0.08)
    } else {
      mouse.orbit.target.lerp(new THREE.Vector3(0, 3.2, 0), 0.08)
    }
  })

  let wasBusy=false
  let last = performance.now()
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    const state = getState()

    const handFrames = hands.ready ? hands.detect() : []
    drawHands(handFrames)
    const busy=magic.busy
    if(busy!==wasBusy) gestures.reset()
    wasBusy=busy
    if(busy) gestures.observeRelease(handFrames,dt)
    if (!starting && !busy && !movie?.active) gestures.update(handFrames, mouse.orbit, dt, magic.menuOpen)
    movie?.update(handFrames,dt)
    magic.update(now,handFrames,dt)
    cues.update(mouse.orbit.theta,magic.active,magic.phase,magic.takeFinished(),gestures.progress)
    const size = THREE.MathUtils.damp(tree.group.scale.x, magic.heart ? .005 : 1, 5, dt)
    tree.group.scale.setScalar(size)
    tree.group.position.y=3.4*(1-size)
    photos.group.visible=!magic.heart

    tree.update(dt, state.mode, state.explodeBurst)
    snow.update(dt)
    mouse.applyToCamera(bundle.camera, dt, gestures.rotating)
    tree.star.quaternion.copy(bundle.camera.quaternion)
    photos.update(dt, state.mode, state.focusIndex, bundle.camera)

    bundle.starField.rotation.y += dt * 0.01
    bundle.renderer.toneMappingExposure=.24+.81*magic.wake
    bundle.composer.render()
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}

boot().catch((err) => {
  console.error(err)
  document.body.innerHTML = `<pre style="color:#f0d28a;padding:24px;font-family:monospace">Failed to start: ${String(err)}</pre>`
})
