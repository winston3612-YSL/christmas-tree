import * as THREE from 'three'

// Each whorl carries drooping boughs, alternating side shoots and tapered needle sprays.
// Bake all the sprays into one vertex-coloured mesh so rotation needs no CPU updates.
export function makeFir() {
  const fir = new THREE.Group()
  const xyz: number[] = []
  const rgb: number[] = []
  const rand = () => THREE.MathUtils.seededRandom()
  const p = new THREE.Vector3()
  const q = new THREE.Vector3()
  const leaf = new THREE.Vector3()
  const col = new THREE.Color()
  for (let row = 0; row < 23; row++) {
    const y = .04 + row * .304
    const r = (7.1 - y) * .414 + .055
    const n = Math.ceil(6 + r * 9)
    for (let j = 0; j < n; j++) {
      const a = (j + rand() * .36) / n * Math.PI * 2 + row * 2.4
      const c = Math.cos(a), s = Math.sin(a)
      const length = r * (.86 + rand() * .13 + .035*Math.cos(row*2.15))
      const end = y + (rand() - .5) * .26
      const size = Math.min(1, .25 + r * .5)
      const shade = (.52 + rand() * .48)*(.78+.22*Math.sin(a*3 + y)+.23*Math.cos(row*2.15))
      const shoots = Math.round(8 + 10 * size)
      for (let k = 0; k < shoots; k++) {
        const t = k / shoots
        const radius = length * (.45 + .55 * t)
        const h = end + size * (.67 * (1 - t) ** 2 - .09 * Math.sin(t * Math.PI))
        p.set(c * radius, h, s * radius)
        const span = (.5 - .28 * t) * size
        const yaw = a + (k % 2 ? 1 : -1) * (1.14 - .65 * t)
        const dx = Math.cos(yaw), dz = Math.sin(yaw)
        const lift = rand() * .35 - .21 + t * .2
        const frost = t>.66 && rand() < .105
        col.setHex(frost ? 0x9ecdd8 : rand() < .45 ? 0x199873 : 0x0b6753)
        col.multiplyScalar(shade * (.46 + t * .54))
        for (let m = 0; m < 19; m++) {
          const u = m / 19
          const side = m % 2 ? 1 : -1
          const v = (.1 + rand() * .12) * size * (1 - .45 * u)
          q.set(p.x + u * dx * span, p.y + u * lift * span, p.z + u * dz * span)
          const a2 = yaw + side * (.42 + rand() * .94)
          leaf.set(q.x + Math.cos(a2) * v, q.y + (rand() - .38) * v, q.z + Math.sin(a2) * v)
          const w = .023 * size
          xyz.push(q.x, q.y - w, q.z, q.x + dx * w, q.y + w, q.z + dz * w, leaf.x, leaf.y, leaf.z)
          const bright = .9 + rand() * .8
          for (const f of [.17, .41, bright]) rgb.push(col.r * f, col.g * f, col.b * f)
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3))
  fir.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({vertexColors:true, side:THREE.DoubleSide})))
  const core = new THREE.Mesh(new THREE.ConeGeometry(2.32, 6.93, 48), new THREE.MeshBasicMaterial({color:0x022219}))
  core.position.y = 3.52
  fir.add(core)
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.18,.26,1,20), new THREE.MeshPhongMaterial({color:0x63331d}))
  fir.add(trunk)
  return fir
}

export function makeTreeSkirt() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(256,256,0,256,256,256)
  g.addColorStop(0,'#39191c')
  g.addColorStop(.55,'#a5532baa')
  g.addColorStop(.77,'#491527ef')
  g.addColorStop(.84,'#210d23cb')
  g.addColorStop(1,'#03142900')
  ctx.fillStyle = g
  ctx.fillRect(0,0,512,512)
  ctx.strokeStyle = '#ffe3a899'
  for (const radius of [202,205]) {
    ctx.beginPath()
    ctx.arc(256,256,radius,0,Math.PI*2)
    ctx.stroke()
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  const skirt = new THREE.Mesh(new THREE.PlaneGeometry(10,10), new THREE.MeshBasicMaterial({
    map, transparent:true, depthWrite:false, side:THREE.DoubleSide,
  }))
  skirt.rotation.x = -Math.PI/2
  skirt.position.y = -.43
  skirt.renderOrder = -2
  return skirt
}
