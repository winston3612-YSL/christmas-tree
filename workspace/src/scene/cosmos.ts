import * as THREE from 'three'

export function createCosmos(camera: THREE.PerspectiveCamera) {
  const planet=new THREE.Group()
  camera.add(planet)
  const globe=new THREE.Mesh(new THREE.SphereGeometry(1,64,48),new THREE.ShaderMaterial({
    vertexShader:`varying vec3 n;
      void main(){n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 n;
      void main(){
        vec3 v=normalize(n);
        float h=v.y-.32*v.x;
        float band=.5+.25*sin(h*34.+sin(h*11.))+.12*cos(h*90.);
        float sun=max(dot(v,normalize(vec3(.8,.55,-.35))),0.);
        vec3 col=mix(vec3(.13,.07,.46),vec3(1.,.36,.61),band)*sun*sun;
        gl_FragColor=vec4(vec3(.008,.006,.036)+col+vec3(.4,.48,1.)*pow(1.-abs(v.z),3.)*(sun+.15),1.);
      }`
  }))
  planet.add(globe)
  for(const [r,width,opacity] of [[1.32,.45,.22],[1.8,.03,.5],[1.22,.022,.6],[1.5,.11,.25]]){
    const ring=new THREE.Mesh(new THREE.RingGeometry(r,r+width,160),
      new THREE.MeshBasicMaterial({color:0xdfb9ff,transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false,fog:false}))
    ring.rotation.order='ZXY'
    ring.rotation.z=.36
    ring.rotation.x=1.39
    planet.add(ring)
  }
  const path=new THREE.BufferGeometry()
  path.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0, 9,4,0],3))
  path.setAttribute('color',new THREE.Float32BufferAttribute([3,3,4, 0,0,0],3))
  const meteor=new THREE.Line(path,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,fog:false}))
  camera.add(meteor)
  let time=0
  return (dt:number)=>{
    time+=dt
    const height=2*60*Math.tan(camera.fov*Math.PI/360)
    const width=height*camera.aspect
    const small=camera.aspect<1
    planet.scale.setScalar(Math.min(width,height)*(small?.055:.076))
    planet.position.set(-width*(small?.37:.315),height*(.206+.012*Math.sin(time*.35)),-60)
    planet.rotation.z=.05*Math.sin(time*.27)
    const f=(time%6)/1.32
    meteor.visible=f<1
    meteor.position.set((.48-f*.61)*width,.39*height-f*.28*width,-60)
    meteor.material.opacity=Math.max(0,Math.sin(f*Math.PI))
  }
}
