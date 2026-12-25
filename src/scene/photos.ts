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
  hang: (canvas: HTMLCanvasElement, camera: THREE.Camera) => void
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
      color: 0xfff5de,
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

export function createPhotoGallery(spin:()=>number=()=>0): PhotoGallery {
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
  const scales = items.map(() => 0.22)

  function hang(canvas: HTMLCanvasElement, camera: THREE.Camera) {
    const texture=new THREE.CanvasTexture(canvas)
    texture.colorSpace=THREE.SRGBColorSpace
    const mesh=makeFrame(texture)
    const border=mesh.children[1] as THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>
    border.material.color.setHex(0xfff5df)
    const clip=new THREE.Mesh(new THREE.BoxGeometry(.11,.23,.06),new THREE.MeshBasicMaterial({color:0xe1a450}))
    clip.position.set(0,.76,.065)
    const string=new THREE.Mesh(new THREE.TorusGeometry(.17,.012,6,28),clip.material)
    string.scale.x=.48
    string.position.y=.93
    mesh.add(clip,string)
    const id=items.length
    mesh.userData.photoIndex=id
    group.add(mesh)
    const theta=Math.atan2(camera.position.x,camera.position.z)
    const treePos=new THREE.Vector3()
    const url=canvas.toDataURL('image/jpeg',.91)
    const scatterPos=new THREE.Vector3(4*Math.sin(theta),3,4*Math.cos(theta))
    items.push({id,mesh,url,thumbUrl:url,treePos,scatterPos})
    itemThumbFromTexture(items[id],texture)
    current.push(new THREE.Vector3(0,3.4,0).lerp(camera.position,.45))
    focusTargets.push(new THREE.Vector3())
    scales.push(1.62)
    for(let j=id;j>=count;j--){
      const n=id-j, a=theta-spin()+n*2.4, y=[3.1,1.45,4.65,2.3,3.94,1.05,2.9][n%7]
      const radius=(1-y/7.2)*2.9+.46
      items[j].treePos.set(Math.sin(a)*radius,y,Math.cos(a)*radius)
      items[j].scatterPos.set(4*Math.sin(a),1.8+(n+1)%3*1.5,4*Math.cos(a))
    }
  }

  let lastSpin=spin(),previous:SceneMode='TREE',reveal=2
  const up=new THREE.Vector3(0,1,0)
  const rotated=new THREE.Vector3()
  const update = (dt: number, mode: SceneMode, focusIndex: number, camera: THREE.Camera) => {
    if(mode!==previous){
      reveal=mode==='SCATTER' && previous==='TREE'?0:2
      previous=mode
    }
    reveal+=dt
    const delta=spin()-lastSpin
    lastSpin=spin()
    for (let i = 0; i < items.length; i++) {
      const item = items[i]
      let target = item.treePos
      let targetScale = 0
      let opacity = 0

      if (mode==='TREE' && i>=count) {
        current[i].applyAxisAngle(up,delta)
        target=rotated.copy(item.treePos).applyAxisAngle(up,spin())
        targetScale=i===items.length-1 ? .82 : .61
        opacity=1
      } else if (mode === 'SCATTER') {
        // Show a centered carousel. The newest camera print starts in the
        // hero slot, then each photo glides into that large, readable position.
        const order=items.length-1-i
        const center=Math.floor(reveal/2.8)%items.length
        let offset=order-center
        if(offset>items.length/2)offset-=items.length
        if(offset< -items.length/2)offset+=items.length
        const distance=Math.abs(offset)
        const spacing=innerWidth<innerHeight?1.55:2.45
        const localX=offset*spacing
        target.set(localX,Math.sin(reveal*1.4+order*.55)*.10,-7.8)
        target.applyQuaternion(camera.quaternion).add(camera.position)
        const start=.18+Math.min(distance,2)*.16
        const k=THREE.MathUtils.smoothstep(reveal,start,start+.34)
        targetScale=distance===0?2.05:distance===1?.96:distance===2?.58:0
        targetScale*=k
        opacity=(distance===0?1:distance===1?.78:.42)*k
      } else if (mode === 'FOCUS') {
        if (i === focusIndex) {
          focusTargets[i].set(0, 2.6, 0.5)
          target = focusTargets[i]
          targetScale = 2.35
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
      item.mesh.visible = scales[i] > .035 && (mode !== "FOCUS" || i === focusIndex)
      item.mesh.position.copy(current[i])
      item.mesh.scale.setScalar(scales[i])
      item.mesh.quaternion.copy(camera.quaternion)
      if(mode==='SCATTER'){
        const order=items.length-1-i
        const center=Math.floor(reveal/2.8)%items.length
        let offset=order-center
        if(offset>items.length/2)offset-=items.length
        if(offset< -items.length/2)offset+=items.length
        item.mesh.rotateZ(offset===0?Math.sin(reveal*1.8)*.018:offset*.075)
        item.mesh.rotateY(Math.sin(reveal*1.1+order*.6)*.055)
      }
      if(mode==='TREE' && i>=count){
        const a=Math.atan2(current[i].x,current[i].z)
        item.mesh.rotation.set(-.22,a,0,'YXZ')
      }
      if (mode === 'TREE') item.mesh.rotateZ((i % 2 ? -1 : 1) * (.06 + (i % 3) * .04))

      item.mesh.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshBasicMaterial) {
          if (obj.material.map) obj.material.opacity = opacity
          else if (obj.material.color.getHex() === 0xfff5de) obj.material.opacity = opacity * 0.9
          obj.material.transparent = true
        }
      })

      if (mode === 'FOCUS' && i === focusIndex) {
        item.mesh.rotateZ(Math.sin(performance.now() * 0.0015) * 0.03)
      }
    }
  }

  const pick = (raycaster: THREE.Raycaster): number | null => {
    const meshes = items.filter(it=>it.mesh.visible).map((it) => it.mesh.children[0])
    const hits = raycaster.intersectObjects(meshes, false)
    if (!hits.length) return null
    const parent = hits[0].object.parent
    if (!parent) return null
    return typeof parent.userData.photoIndex === 'number' ? parent.userData.photoIndex : null
  }

  return { group, items, update, pick, hang }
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
