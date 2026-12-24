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
      float longitude = atan(normal.x, normal.z);
      float filigree = abs(normal.y-.064*cos(12.*longitude));
      float edge = 1.-smoothstep(.012,.037,abs(filigree-.107));
      outgoingLight = mix(outgoingLight,vec3(1.,.58,.13),edge*.77);
      float shine = max(dot(normal,normalize(vec3(-.39,.56,.76))),0.);
      float glint = max(dot(normal,normalize(vec3(.85,.23,.46))),0.);
      outgoingLight += vec3(1.,.95,.8)*(2.9*pow(shine,95.)+.3*pow(shine,12.)+1.7*pow(glint,125.));
      #include <opaque_fragment>`)
  }
  return mat
}

export function createDecorations(parent: THREE.Object3D, floating=false) {
  const count = 94
  const presents = 24
  const paper = document.createElement('canvas')
  paper.width=paper.height=256
  const ctx=paper.getContext('2d')!
  ctx.fillStyle='#fff'
  ctx.fillRect(0,0,256,256)
  ctx.strokeStyle='#cebfba'
  ctx.lineWidth=2
  for(let y=0;y<256;y+=32) for(let x=(y%64?16:0);x<256;x+=32) {
    ctx.beginPath()
    ctx.moveTo(x-5,y); ctx.lineTo(x+5,y)
    ctx.moveTo(x,y-6); ctx.lineTo(x,y+6)
    ctx.stroke()
  }
  const map=new THREE.CanvasTexture(paper)
  map.wrapS=map.wrapT=THREE.RepeatWrapping
  map.colorSpace=THREE.SRGBColorSpace
  const material = new THREE.MeshStandardMaterial({map,roughness:.38,metalness:.1})
  const shadow=document.createElement('canvas')
  shadow.width=shadow.height=64
  const paint=shadow.getContext('2d')!
  const gradient=paint.createRadialGradient(32,32,0,32,32,32)
  gradient.addColorStop(0,'#100316ed')
  gradient.addColorStop(.46,'#0c0111bb')
  gradient.addColorStop(1,'#0c011100')
  paint.fillStyle=gradient
  paint.fillRect(0,0,64,64)
  const shadows=new THREE.InstancedMesh(new THREE.PlaneGeometry(2.4,2.4).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadow),transparent:true,depthWrite:false}),presents)
  shadows.renderOrder=-1
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), baubleFinish(), count)
  const boxes = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, .045), material, presents * 2)
  const silk = new THREE.MeshStandardMaterial({color:0xe9ad57,metalness:.88,roughness:.22,emissive:0x472009})
  const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(.22,.27,.26,12), silk, count)
  const loops = new THREE.InstancedMesh(new THREE.TorusGeometry(.16,.035,6,12), silk, count)
  const bands = new THREE.InstancedMesh(new THREE.BoxGeometry(), silk, presents * 2)
  const bows = new THREE.InstancedMesh(new THREE.TorusGeometry(.19, .04, 6, 14), silk, presents * 2)
  const parts = [shadows, balls, boxes, bands, bows, caps, loops]
  for (const part of parts) {
    part.frustumCulled = false
    if(!floating || part===balls || part===caps || part===loops) parent.add(part)
  }
  const palette = [0xfa1536, 0xffc447, 0x00c6b2, 0xe40824, 0xffde82]
  const items = Array.from({ length: count + presents }, (_, i) => {
    const gift = i >= count
    const j = i - count
    const angle = gift ? Math.floor(j/3)*Math.PI/4 + [0,.18,-.16][j%3] : i * 2.39996
    const aspect = gift ? [.83,1.32,.7][j%3] : 1
    const t = Math.pow(i / count, 1.5)
    const size = gift ? [.74,.44,.52][j%3] * (.8+.25*Math.random()) : (.088 + Math.random() * .084) * (1 - .35 * t)
    const radius = gift ? (j%3===0?2.92:3.47) : 2.71 * (1 - t) + .31
    const color = new THREE.Color(gift ? [0x9b0929,0x004e59,0xb68a72,0x075c50,0xc51127,0x985631,0xbd0722,0x834563,0x273557][j%9] : palette[i % palette.length])
    if (gift) {
      boxes.setColorAt(j * 2, color)
      boxes.setColorAt(j * 2 + 1, color)
    } else balls.setColorAt(i, color)
    const home = new THREE.Vector3(radius * Math.cos(angle), gift ? -.42 + size * aspect / 2 : .21 + t * 6.43, radius * Math.sin(angle))
    const away = new THREE.Vector3(Math.cos(angle) * (4 + Math.random() * 2), Math.random() * 9 - 1, Math.sin(angle) * 4)
    return { home, away, size, angle, aspect }
  })
  const body = new THREE.Object3D()
  const piece = new THREE.Object3D()
  const matrix = new THREE.Matrix4()
  let spread = 0
  let scale = 1
  return (dt: number, mode: SceneMode) => {
    spread = THREE.MathUtils.damp(spread, mode === 'TREE' ? 0 : 1, 4, dt)
    scale = THREE.MathUtils.damp(scale, mode === 'FOCUS' ? 0 : 1, 6, dt)
    items.forEach(({ home, away, size, angle, aspect }, i) => {
      body.position.lerpVectors(home, away, spread)
      body.scale.set(size, size * aspect, size).multiplyScalar(scale)
      body.rotation.set(spread * angle, Math.PI/2-angle + .24*Math.sin(i*4), spread * 3)
      body.updateMatrix()
      if (i < count) {
        balls.setMatrixAt(i, body.matrix)
        caps.setMatrixAt(i, matrix.copy(body.matrix).multiply(piece.matrix.makeTranslation(0,1,0)))
        loops.setMatrixAt(i, matrix.copy(body.matrix).multiply(piece.matrix.makeTranslation(0,1.25,0)))
        return
      }
      const index = (i - count) * 2
      shadows.setMatrixAt(i-count,matrix.makeScale(size,1,size).setPosition(home.x,-.419,home.z))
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
    shadows.material.opacity=1-spread
    for (const part of parts) part.instanceMatrix.needsUpdate = true
  }
}
