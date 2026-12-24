import * as THREE from 'three'

// Catenary-like swags pinned to the branches, with two different drops.
export function garlandPoint(t:number, strand:number) {
  const a = t*Math.PI*11.5
  const drop = (.5-.5*Math.cos(a*5))*(1-t*.74)
  const r = 3.04*(1-t)+.16+drop*.16+strand*.038
  return new THREE.Vector3(r*Math.cos(a),.38+6.51*t-(.28+strand*.17)*drop,r*Math.sin(a))
}

export function makeGarland() {
  const group = new THREE.Group()
  const gold = new THREE.MeshStandardMaterial({color:0xffc46a,roughness:.27,metalness:.63,emissive:0x62300e})
  const porcelain = new THREE.MeshPhongMaterial({color:0xffeac7,specular:0xffebc7,shininess:48,emissive:0x743416})
  for (let strand=0;strand<2;strand++) {
    const path = new THREE.CatmullRomCurve3(Array.from({length:601},(_,i)=>garlandPoint(i/600,strand)))
    path.arcLengthDivisions=1200
    group.add(new THREE.Mesh(new THREE.TubeGeometry(path,920,strand?.009:.014,6),gold))
    const n=strand?540:360
    const beads=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,8),strand?gold:porcelain,n)
    const matrix = new THREE.Matrix4()
    for(let i=0;i<n;i++){
      const size = strand ? .022 : i%4 ? .032 : .049
      matrix.makeScale(size,size,size).setPosition(path.getPointAt(i/n))
      beads.setMatrixAt(i,matrix)
    }
    group.add(beads)
  }
  return group
}

export function topper() {
  const group=new THREE.Group()
  const vertices:number[]=[], colors:number[]=[]
  const point=(i:number,r:number,z:number)=>{
    const a=i*Math.PI/5+Math.PI/2
    const radius=r*(i%2?.455:1)
    return [Math.cos(a)*radius,Math.sin(a)*radius,z]
  }
  const palette=[0xffcb5b,0xffecad,0xc67321,0xffe494,0xf79938]
  for(let i=0;i<10;i++){
    vertices.push(0,0,.19,...point(i,.495,0),...point(i+1,.495,0))
    const color=new THREE.Color(palette[(i*2+(i%2))%5]).multiplyScalar(i % 2 ? .4 : 1.05)
    const core = i % 2 ? [.88,.41,.09] : [2.2,1.55,.58]
    colors.push(...core,...color.toArray(),...color.clone().multiplyScalar(.7).toArray())
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  group.add(new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide})))
  const outline=Array.from({length:10},(_,i)=>new THREE.Vector3(...point(i,.55,.01)))
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outline,true,'catmullrom',.06),120,.009,5,true),new THREE.MeshBasicMaterial({color:new THREE.Color(1.7,1.1,.38)})))
  group.add(new THREE.PointLight(0xffcf7b,2,10))
  group.position.y=7.34
  return group
}
