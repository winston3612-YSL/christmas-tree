import * as THREE from 'three'

// Each filament follows a curved branch, with pairs of fern-like side veins.
export function iceFern(){
  const position:number[]=[], tint:number[]=[]
  const vector=new THREE.Vector3()
  const point=new THREE.Vector3()
  const color=new THREE.Color()
  const rand=THREE.MathUtils.seededRandom
  const add=(v:THREE.Vector3,k:number)=>{
    position.push(v.x,v.y,v.z)
    tint.push(color.r*k,color.g*k,color.b*k)
  }
  for(let tier=0;tier<14;tier++){
    const count=28-Math.floor(tier*1.5)
    for(let j=0;j<count;j++){
      const phi=tier*2.4+Math.PI*2*j/count
      const size=(3.08-tier*.204)*(.87+rand()*.14)
      const bias=.23*Math.sin(phi*5)+.05*rand()
      const tone=(j+tier)%6
      color.setHex([0x6962ff,0x9779ff,0x41cfff,0x946cff,0xf995dc,0x98eaff][tone])
      const place=(t:number,v:THREE.Vector3)=>{
        const angle=phi+.46*t
        const r=size*(.09+.91*t)
        const y=tier*.48+.15+.86*(1-t)**2+.25*t**6+bias*t
        return v.set(Math.cos(angle)*r,y,Math.sin(angle)*r)
      }
      for(let i=0;i<24;i++){
        const t=i/24
        place(t,point)
        add(point,.07+.58*t)
        add(place(t+1/24,vector),.12+.79*t)
        for(const side of [-1,1]){
          const a=phi+.46*t+side*(.88-.4*t)
          const l=size*(.04+.134*Math.sin(t*Math.PI))*(.78+.25*rand())
          add(point,.026)
          vector.set(point.x+l*Math.cos(a),point.y+l*(.5+.45*rand()),point.z+l*Math.sin(a))
          add(vector,.22+.28*t)
        }
      }
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(position,3))
  geo.setAttribute('tint',new THREE.Float32BufferAttribute(tint,3))
  const mat=new THREE.ShaderMaterial({
    uniforms:{clock:{value:0},rise:{value:1}},
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    vertexShader:`attribute vec3 tint;
    uniform float clock,rise;
    varying vec3 col;
    void main(){
      vec3 p=position;
      float wave=sin(p.y*2.8-clock*1.9+length(p.xz));
      float a=.04*sin(clock+p.y)+(1.-rise)*p.y;
      p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz*(1.+(1.-rise)*1.6);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      vec3 dir=normalize((modelViewMatrix*vec4(position.x,0.,position.z,0.)).xyz);
      col=tint*rise*rise*(.065+.66*max(0.,dir.z))*(.74+.26*wave);
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`varying vec3 col;
    void main(){gl_FragColor=vec4(col,1.);}`
  })
  return new THREE.LineSegments(geo,mat)
}

// Sculpted folds with brighter selvages catch the light as the tree turns.
export function silk(){
  const xyz:number[]=[],uv:number[]=[],idx:number[]=[]
  for(let i=0;i<=960;i++){
    const t=i/960
    const a=2*Math.PI*4.35*t
    const r=3.16*(1-t)+.21
    for(let j=0;j<9;j++){
      const f=j/8
      const v=(f-.5)*(.29-.16*t)
      const b=r+v*Math.sin(a*2.5)
      const y=.16+t*6.6+.13*Math.sin(3*a)+v
      xyz.push(b*Math.cos(a),y,b*Math.sin(a))
      uv.push(t,f)
      const k=i*9+j
      if(i&&j)idx.push(k-10,k-9,k,k-10,k,k-1)
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setIndex(idx)
  geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  const mat=new THREE.ShaderMaterial({
    transparent:true,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,depthWrite:false,
    uniforms:{clock:{value:0},rise:{value:1}},
    vertexShader:`varying vec2 tex;varying float front;
    uniform float rise;
    void main(){
      tex=uv;
      vec3 v=position;
      front=.12+.88*smoothstep(-.3,.65,normalize(normalMatrix*vec3(v.x,0.,v.z)).z);
      v.xz*=1.+(1.-rise)*.8;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
    }`,
    fragmentShader:`varying vec2 tex; varying float front; uniform float clock,rise;
    void main(){
      float t=tex.x*76.-clock*1.5;
      float v=tex.y;
      float edges=exp(-abs(v-.12)*47.)+exp(-abs(v-.89)*67.);
      float pulse=pow(.5+.5*cos(t),8.);
      vec3 silk=mix(vec3(.15,.13,.98),vec3(.96,.19,.52),.5+.5*sin(t*.35));
      vec3 col=silk*(.26+.2*sin(3.14*v)+.09*sin(v*64.))+vec3(1.65,.9,.47)*edges*(.74+pulse);
      gl_FragColor=vec4(col,front*rise*rise);
    }`
  })
  return new THREE.Mesh(geo,mat)
}
