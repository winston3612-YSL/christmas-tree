import { northernLights } from './aurora'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

export type SceneBundle = {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  composer: EffectComposer
  bloom: UnrealBloomPass
  root: THREE.Group
  starField: THREE.Points
  dispose: () => void
}

function makeStarField(count = 900): THREE.Points {
  const positions = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const r = 40 + Math.random() * 80
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
    positions[i * 3 + 1] = r * Math.cos(phi) * 0.55 + 8
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const mat = new THREE.PointsMaterial({
    color: 0xb8d4ff,
    size: 0.12,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  return new THREE.Points(geo, mat)
}

export function createScene(container: HTMLElement): SceneBundle {
  const scene = new THREE.Scene()
  scene.fog = new THREE.FogExp2(0x020814, 0.018)
  const sky = new THREE.TextureLoader().load('/winter.webp')
  sky.colorSpace = THREE.SRGBColorSpace
  scene.add(northernLights(sky))

  const camera = new THREE.PerspectiveCamera(
    45,
    container.clientWidth / container.clientHeight,
    0.1,
    200,
  )
  camera.position.set(0, 4.2, 14)

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(container.clientWidth, container.clientHeight)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  container.appendChild(renderer.domElement)

  const room = new RoomEnvironment()
  const generator = new THREE.PMREMGenerator(renderer)
  const studio = generator.fromScene(room, .025)
  scene.environment = studio.texture
  scene.environmentIntensity = .78
  room.dispose()
  generator.dispose()
  const root = new THREE.Group()
  scene.add(root)

  const ambient = new THREE.AmbientLight(0xbadfff, .82)
  scene.add(ambient)
  const key = new THREE.PointLight(0xffd27a, 2.2, 40, 2)
  key.position.set(0, 8, 4)
  scene.add(key)
  const moon = new THREE.DirectionalLight(0xfff4df, 1.8)
  moon.position.set(-4, 8, 5)
  scene.add(moon)
  const base = new THREE.PointLight(0xffb452, 9, 7)
  base.position.set(0, .1, 0)
  scene.add(base)
  const fill = new THREE.PointLight(0x66aaff, 1.1, 35, 2)
  fill.position.set(-6, 2, 6)
  scene.add(fill)

  const starField = makeStarField()
  scene.add(starField)


  const composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(container.clientWidth, container.clientHeight),
    0.29,
    0.12,
    1.05,
  )
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  const onResize = () => {
    const w = container.clientWidth
    const h = container.clientHeight
    const portrait = w / h < 1
    camera.fov = portrait ? Math.max(58, THREE.MathUtils.radToDeg(2 * Math.atan(.345 * h / w))) : 49
    camera.setViewOffset(w, h, portrait ? 0 : -.105 * w, portrait ? -.045 * h : .028 * h, w, h)
    sky.repeat.x = Math.min(1, w / h / 1.48)
    sky.offset.x = (1 - sky.repeat.x) * .59
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
    composer.setSize(w, h)
    bloom.setSize(w, h)
  }
  onResize()
  window.addEventListener('resize', onResize)

  return {
    scene,
    camera,
    renderer,
    composer,
    bloom,
    root,
    starField,

    dispose: () => {
      window.removeEventListener('resize', onResize)
      studio.dispose()
      renderer.dispose()
      container.removeChild(renderer.domElement)
    },
  }
}
