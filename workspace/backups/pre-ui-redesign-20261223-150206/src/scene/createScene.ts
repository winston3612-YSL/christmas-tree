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
  mountains: THREE.Mesh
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

function makeMountains(): THREE.Mesh {
  const shape = new THREE.Shape()
  shape.moveTo(-50, -8)
  const peaks = [
    [-40, -2],
    [-32, 4],
    [-24, -1],
    [-16, 6],
    [-8, 1],
    [0, 8],
    [8, 2],
    [16, 7],
    [24, 0],
    [32, 5],
    [40, -1],
    [50, -8],
  ] as const
  for (const [x, y] of peaks) shape.lineTo(x, y)
  shape.lineTo(50, -20)
  shape.lineTo(-50, -20)
  shape.closePath()

  const geo = new THREE.ShapeGeometry(shape)
  const mat = new THREE.MeshBasicMaterial({
    color: 0x061428,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.position.z = -28
  mesh.position.y = -2
  return mesh
}

export function createScene(container: HTMLElement): SceneBundle {
  const scene = new THREE.Scene()
  scene.fog = new THREE.FogExp2(0x020814, 0.018)
  scene.background = new THREE.Color(0x020814)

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

  const root = new THREE.Group()
  scene.add(root)

  const ambient = new THREE.AmbientLight(0x335577, 0.55)
  scene.add(ambient)
  const key = new THREE.PointLight(0xffd27a, 2.2, 40, 2)
  key.position.set(0, 8, 4)
  scene.add(key)
  const fill = new THREE.PointLight(0x66aaff, 1.1, 35, 2)
  fill.position.set(-6, 2, 6)
  scene.add(fill)

  const starField = makeStarField()
  scene.add(starField)
  const mountains = makeMountains()
  scene.add(mountains)

  const composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(container.clientWidth, container.clientHeight),
    0.85,
    0.55,
    0.22,
  )
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  const onResize = () => {
    const w = container.clientWidth
    const h = container.clientHeight
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
    composer.setSize(w, h)
    bloom.setSize(w, h)
  }
  window.addEventListener('resize', onResize)

  return {
    scene,
    camera,
    renderer,
    composer,
    bloom,
    root,
    starField,
    mountains,
    dispose: () => {
      window.removeEventListener('resize', onResize)
      renderer.dispose()
      container.removeChild(renderer.domElement)
    },
  }
}
