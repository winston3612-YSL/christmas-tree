import { iceFern, silk } from './iceFern'
import * as THREE from 'three'
import { constellation } from './constellation'
import type { SceneMode } from '../state'
export function createCircleTexture(): THREE.Texture {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(255,240,200,0.85)')
  g.addColorStop(0.7, 'rgba(120,180,255,0.25)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function northStar() {
  const group = new THREE.Group()
  const vertices:number[] = []
  const colors:number[] = []
  function tip(i:number) {
    const angle = i*Math.PI/8
    const r = i%2 ? .117 : i%4 ? .32 : .56
    return [Math.cos(angle)*r, Math.sin(angle)*r*1.22,0]
  }
  for(let i=0; i<16;i++){
    vertices.push(0,0,.24,...tip(i),...tip(i+1))
    colors.push(2.4,1.84,1.5,...(i%2 ? [.39,.13,.26,.7,.26,.49] : [2,1,.43,1,.57,.85]))
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  group.add(new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide})))
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({map:createCircleTexture(),color:0xffc5d9,opacity:.47,blending:THREE.AdditiveBlending,depthWrite:false}))
  halo.scale.setScalar(1.85)
  group.add(halo)
  group.position.y=7.18
  return group
}

export function createChristmasTree(){
  const group = new THREE.Group()
  const star = northStar()
  const {points,uniforms} = constellation()
  group.add(points,star)
  const mirror = points.clone()
  mirror.onBeforeRender=points.onBeforeRender
  mirror.scale.y=-.2
  mirror.position.y=-.87
  mirror.material=points.material.clone()
  mirror.material.uniforms={...uniforms,focus:{value:0}, strength:{value:.09}}
  group.add(mirror)
  const fern=iceFern(), sash=silk()
  points.add(fern,sash)
  const glints=new THREE.Group()
  const orbitDots=[]
  for(let i=0;i<1800;i++){
    const a=i*2.39996
    const r=2.73+.52*Math.sin(a*3)+Math.random()**3*.38
    orbitDots.push(r*Math.cos(a),-.47+.035*Math.sin(a*7),r*Math.sin(a))
  }
  const orbit=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(orbitDots,3)),
    new THREE.PointsMaterial({size:.043,map:createCircleTexture(),color:0xe3b0ff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}))
  glints.add(orbit)
  group.add(glints)
  for(let i=0;i<4;i++){
    const halo=new THREE.Mesh(new THREE.TorusGeometry(2.28+i*.38,i===2?.016:.006,6,180),
      new THREE.MeshBasicMaterial({color:i%2?0xfcb9ff:0x70dfff, transparent:true,opacity:i===2?.55:.22,blending:THREE.AdditiveBlending}))
    halo.rotation.x=Math.PI/2
    halo.position.y=-.52+i*.036
    glints.add(halo)
  }
  const gems:THREE.Group[]=[]
  const crystal = new THREE.LatheGeometry([
    new THREE.Vector2(0,-1.28), new THREE.Vector2(.84,-.12),
    new THREE.Vector2(.84,.34),new THREE.Vector2(.46,.77),new THREE.Vector2(0,1.02)
  ],7)
  const wire = new THREE.EdgesGeometry(crystal)
  const outline = new THREE.LineBasicMaterial({color:0xd9faff,transparent:true,opacity:.32})
  const glass = new THREE.MeshPhysicalMaterial({color:0x91eaff,roughness:.12,metalness:.32,
    transparent:true,opacity:.91,flatShading:true,emissive:0x261570,depthWrite:false})
  const drops = new THREE.SphereGeometry(1,24,16)
  const bubble = new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`varying vec3 n;
      void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 n;
      void main(){vec3 v=normalize(n);
      float rim=pow(1.-abs(v.z),1.65);
      float shine=pow(max(dot(v,normalize(vec3(-.45,.55,.72))),0.),60.);
      gl_FragColor=vec4(mix(vec3(.32,.72,1.),vec3(1.,.38,.65),v.y*.5+.5)*rim*2.+shine*4.+.036,1.);}`
  })
  for(let i=0;i<58;i++){
    const gem = new THREE.Group()
    if(i%3===1) gem.add(new THREE.Mesh(drops,bubble))
    else gem.add(new THREE.Mesh(crystal,glass),new THREE.LineSegments(wire,outline))
    points.add(gem)
    gems.push(gem)
  }

  // Short trailing arcs show the direction and speed of a camera drag.
  const trails=Array.from({length:12},(_,i)=>{
    const line=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({
      color:i%2?0xffbdda:0x87deff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false
    }))
    line.geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(96),3))
    line.frustumCulled=false
    points.add(line)
    return line
  })
  let speed=0, previous=.35, clock=0
  function update(dt:number,mode:SceneMode,theta:number){
    clock+=dt
    speed=THREE.MathUtils.damp(speed,THREE.MathUtils.clamp((theta-previous)/Math.max(.001,dt),-7,7),9,dt)
    previous=theta
    const u=uniforms
    u.time.value=clock
    u.phase.value=THREE.MathUtils.clamp(u.phase.value+dt*(mode==='TREE'?- .88:1.12),0,1)
    u.focus.value=THREE.MathUtils.damp(u.focus.value,mode==='FOCUS'?1:0,6,dt)
    const p=THREE.MathUtils.smoothstep(u.phase.value,0,1)
    points.rotation.y+=dt*(.14+.8*Math.sin(p*Math.PI))
    for(const layer of [fern,sash]){
      layer.material.uniforms.rise.value=1-p
      layer.material.uniforms.clock.value=clock
      layer.visible=p<.98
    }
    mirror.rotation.y=points.rotation.y
    mirror.material.uniforms.strength.value=.09*(1-p)
    mirror.visible=p<.99
    star.children[0].rotation.z=clock*.28
    star.scale.setScalar((1+.07*Math.sin(clock*2.2))*(1-p))
    glints.scale.setScalar(1+.21*Math.sin(p*Math.PI))
    glints.position.y=.13
    orbit.rotation.y=clock*.12
    glints.visible=mode!=='FOCUS'
    gems.forEach((gem,i)=>{
      const t=(i/58)**1.22
      const a=i*2.4+p*1.35
      const r=(3.12-t*2.83)*(1-p)+p*(4.3+1.55*Math.sin(i))
      gem.position.set(r*Math.cos(a),.22+6.37*t+.07*Math.sin(clock+i)+p*Math.cos(3*i),r*Math.sin(a))
      gem.rotation.y=clock*.64+i
      const size=(.062+.059*(.5+.5*Math.sin(i*24)))*(1-u.focus.value)
      gem.scale.set(size,size*(i%3===1?1:1.63),size)
      if(i>=trails.length)return
      const line=trails[i]
      line.material.opacity=Math.min(.85,Math.abs(speed)*.28)*(1-p)
      line.visible=line.material.opacity>.018
      if(!line.visible)return
      const attr=line.geometry.attributes.position
      for(let j=0;j<32;j++){
        const angle=a-speed*j*.006
        attr.setXYZ(j,r*Math.cos(angle),gem.position.y+.003*j,r*Math.sin(angle))
      }
      attr.needsUpdate=true
    })
  }
  return {group,star,update}
}
