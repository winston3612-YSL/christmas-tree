import * as THREE from 'three'
import type { SceneMode } from '../state'

export type PhotoItem = {
  id: number
  url: string
  thumbUrl: string
  mesh: THREE.Group
  treePos: THREE.Vector3
  scatterPos: THREE.Vector3
}

export type PhotoGallery = {
  group: THREE.Group
  items: PhotoItem[]
  update: (dt: number, mode: SceneMode, focusIndex: number, camera: THREE.Camera) => void
  pick: (raycaster: THREE.Raycaster) => number | null
}

const DEMO_COLORS = [
  ['#1a3a5c', '#f4d35e', 'Snow Walk'],
  ['#3d1f2b', '#ee6c4d', 'Warm Lights'],
  ['#16352a', '#95d5b2', 'Pine Morning'],
  ['#2b2140', '#c77dff', 'Night Market'],
  ['#402218', '#f4a261', 'Cocoa Night'],
  ['#0f2a44', '#90e0ef', 'Ice Lake'],
  ['#3b1d1d', '#e63946', 'Red Ribbon'],
  ['#1d2f1d', '#b7e4c7', 'Forest Gift'],
] as const

function makeDemoCanvas(title: string, c1: string, c2: string): HTMLCanvasElement {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, size, size)
  g.addColorStop(0, c1)
  g.addColorStop(1, c2)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)

  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  for (let i = 0; i < 40; i++) {
    ctx.beginPath()
    ctx.arc(Math.random() * size, Math.random() * size, 2 + Math.random() * 4, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.beginPath()
  ctx.fillStyle = 'rgba(255,230,150,0.35)'
  const cx = size * 0.78
  const cy = size * 0.22
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2
    const x = cx + Math.cos(a) * 28
    const y = cy + Math.sin(a) * 28
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = 'rgba(255,255,255,0.92)'
  ctx.font = 'bold 42px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.fillText(title, size / 2, size / 2 - 10)
  ctx.font = '22px sans-serif'
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.fillText('Merry Christmas', size / 2, size / 2 + 36)
  return canvas
}

function makeFrame(texture: THREE.Texture): THREE.Group {
  const group = new THREE.Group()
  const photo = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 1.2),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false }),
  )
  photo.position.set(0, .065, .02)
  group.add(photo)

  const border = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 1.5),
    new THREE.MeshBasicMaterial({
      color: 0xe1d7ff,
      transparent: true,
      opacity: 0.85,
      toneMapped: false,
    }),
  )
  border.position.z = 0.01
  group.add(border)

  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 1.5),
    new THREE.MeshBasicMaterial({ color: 0x0a1528, side: THREE.BackSide }),
  )
  group.add(back)

  return group
}

async function tryLoadFileTexture(url: string): Promise<THREE.Texture | null> {
  try {
    const res = await fetch(url, { method: 'GET' })
    if (!res.ok) return null
    const blob = await res.blob()
    if (!blob.type.startsWith('image/')) return null
    const objectUrl = URL.createObjectURL(blob)
    const texture = await new THREE.TextureLoader().loadAsync(objectUrl)
    texture.colorSpace = THREE.SRGBColorSpace
    URL.revokeObjectURL(objectUrl)
    return texture
  } catch {
    return null
  }
}

export function createPhotoGallery(): PhotoGallery {
  const group = new THREE.Group()
  const items: PhotoItem[] = []
  const count = DEMO_COLORS.length
  const focusTargets = Array.from({ length: count }, () => new THREE.Vector3())

  for (let i = 0; i < count; i++) {
    const [c1, c2, title] = DEMO_COLORS[i]
    const canvas = makeDemoCanvas(title, c1, c2)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    const thumbUrl = canvas.toDataURL('image/jpeg', 0.85)
    const url = `/photos/${i + 1}.jpg`
    const mesh = makeFrame(texture)

    const treeAngle = (i / count) * Math.PI * 2
    const treeY = 1.2 + (i % 4) * 1.35
    const treeR = (1 - treeY / 7.2) * 2.9 + 0.84
    const treePos = new THREE.Vector3(
      Math.cos(treeAngle) * treeR,
      treeY,
      Math.sin(treeAngle) * treeR,
    )

    const scatterAngle = (i / count) * Math.PI * 2
    const scatterPos = new THREE.Vector3(
      Math.cos(scatterAngle) * 4.8,
      1.5 + (i % 3) * 1.4,
      Math.sin(scatterAngle) * 4.8,
    )

    mesh.position.copy(treePos)
    mesh.scale.setScalar(0.22)
    mesh.userData.photoIndex = i
    group.add(mesh)

    items.push({ id: i, url, thumbUrl, mesh, treePos, scatterPos })

    // Upgrade texture from disk in background when available
    void tryLoadFileTexture(url).then((loaded) => {
      if (!loaded) return
      const photoMat = mesh.children[0] as THREE.Mesh
      const mat = photoMat.material as THREE.MeshBasicMaterial
      mat.map = loaded
      mat.needsUpdate = true
      itemThumbFromTexture(items[i], loaded)
    })
  }

  const current = items.map((it) => it.treePos.clone())
  const scales = items.map(() => 0)

  const update = (dt: number, mode: SceneMode, focusIndex: number, camera: THREE.Camera) => {
    for (let i = 0; i < items.length; i++) {
      const item = items[i]
      let target = item.treePos
      let targetScale = 0
      let opacity = 0

      if (mode === 'SCATTER') {
        target = item.scatterPos
        targetScale = 0.95
        opacity = 0.95
      } else if (mode === 'FOCUS') {
        if (i === focusIndex) {
          focusTargets[i].set(0, 3.1, 0)
          target = focusTargets[i]
          targetScale = Math.min(3.3, camera.position.length() * .26)
          opacity = 1
        } else {
          const a = (i / items.length) * Math.PI * 2
          focusTargets[i].set(Math.cos(a) * 5.5, 2.2 + Math.sin(i) * 0.6, Math.sin(a) * 3.8)
          target = focusTargets[i]
          targetScale = 0
          opacity = 0
        }
      }

      current[i].lerp(target, Math.min(1, dt * 3.2))
      scales[i] += (targetScale - scales[i]) * Math.min(1, dt * 4)
      item.mesh.visible = scales[i] > .03 && (mode !== 'FOCUS' || i === focusIndex)
      item.mesh.position.copy(current[i])
      item.mesh.scale.setScalar(scales[i])
      item.mesh.quaternion.copy(camera.quaternion)
      if (mode === 'TREE') item.mesh.rotateZ((i % 2 ? -1 : 1) * (.06 + (i % 3) * .04))

      item.mesh.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshBasicMaterial) {
          if (obj.material.map) obj.material.opacity = opacity
          else if (obj.material.color.getHex() === 0xe1d7ff) obj.material.opacity = opacity * 0.9
          obj.material.transparent = true
        }
      })

      if (mode === 'FOCUS' && i === focusIndex) {
        item.mesh.rotateZ(Math.sin(performance.now() * 0.0015) * 0.03)
      }
    }
  }

  const pick = (raycaster: THREE.Raycaster): number | null => {
    const meshes = items.filter(it => it.mesh.visible).map((it) => it.mesh.children[0])
    const hits = raycaster.intersectObjects(meshes, false)
    if (!hits.length) return null
    const parent = hits[0].object.parent
    if (!parent) return null
    return typeof parent.userData.photoIndex === 'number' ? parent.userData.photoIndex : null
  }

  return { group, items, update, pick }
}

function itemThumbFromTexture(item: PhotoItem, texture: THREE.Texture) {
  const img = texture.image as HTMLImageElement | ImageBitmap | undefined
  if (!img) return
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 96
    canvas.height = 96
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(img as CanvasImageSource, 0, 0, 96, 96)
    item.thumbUrl = canvas.toDataURL('image/jpeg', 0.8)
  } catch {
    /* keep generated thumb */
  }
}
