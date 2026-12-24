import * as THREE from 'three'

// Bake both endpoints once. A shared phase runs the same curved flight backwards.
export function constellation() {
  const count = 36000
  const pos = new Float32Array(count * 3)
  const dust = new Float32Array(count * 3)
  const color = new Float32Array(count * 3)
  const seed = new Float32Array(count)
  const tau = Math.PI * 2
  const rand = Math.random
  const palette = [0x6774ff,0xd17aff,0x51ccff,0xa482ff,0xff94de,0x91dfff]
  for (let i=0; i<count; i++) {
    const t = 1 - Math.sqrt(rand())
    const ribbon = i >= 32000
    const tier = Math.floor(t * 14)
    const branch = Math.floor(rand() * (28 - tier * 1.5))
    const u = Math.sqrt(rand())
    const angle = ribbon ? t * tau * 4.35 : tier*2.4 + tau*branch/Math.floor(28-tier*1.5) + .35*u + .18*rand()
    const height = ribbon ? .16+t*6.6+.13*Math.sin(angle*3)
      : tier*.485 + .51*(1-u)**2 + .2*Math.sin(3*u+.6) + rand()*.28 + .11*Math.sin(angle*7)
    const r = ribbon ? (1-t)*3.16+.21+rand()*.04 :
      (2.94-tier*.204)*(.38+.61*u)+rand()*.135
    pos.set([r*Math.cos(angle), height, r*Math.sin(angle)],i*3)
    const radius = 1.1 + Math.sqrt(rand())*7
    const a = (i%4)*tau/4 + radius*.6 + (rand()-.5)*1.26
    dust.set([radius*Math.cos(a), 3.35+radius*.39*Math.sin(a+.55)+(rand()-.5)*2.5,
      radius*.76*Math.sin(a)],i*3)
    const c = new THREE.Color(ribbon ? 0xffbb89 : palette[(tier+branch)%6])
    const bright = rand()
    if (bright>.983) c.set(0xffeddb)
    c.multiplyScalar(ribbon ? .52 : bright>.983 ? 1.92 : .09+.38*rand()).toArray(color,i*3)
    seed[i]=rand()
  }
  const geo = new THREE.BufferGeometry()
  for(const [key,data] of Object.entries({position:pos, dust, tint:color, seed})) {
    geo.setAttribute(key,new THREE.BufferAttribute(data,key==='seed'?1:3))
  }
  const uniforms = {phase:{value:0}, time:{value:0}, focus:{value:0}, strength:{value:1}, pixel:{value:1}}
  const material = new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`
      attribute vec3 dust,tint;
      attribute float seed;
      uniform float phase,time,focus,pixel,strength;
      varying vec3 lightColor;
      varying float flare;
      void main(){
        float p=smoothstep(seed*.22,.77+seed*.22,phase);
        float wave=sin(p*3.14159);
        vec3 v=mix(position,dust,p);
        float a=wave*(1.1+seed*2.)+.04*sin(time+position.y);
        v.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*v.xz*(1.+.62*wave);
        v.y+=wave*(seed-.5)*4.+.034*sin(time*1.3+seed*52.);
        vec4 mv=modelViewMatrix*vec4(v,1.);
        gl_Position=projectionMatrix*mv;
        float pulse=.65+.35*sin(seed*437.+time*(1.4+seed*2.));
        flare=step(.992,seed);
        gl_PointSize=clamp((2.4+seed*3.3+flare*9.+wave*4.+focus*13.)*pixel*13./max(2.,-mv.z),1.,55.);
        float front=normalize(normalMatrix*vec3(position.x,0.,position.z)).z;
        lightColor=mix(.32+.68*smoothstep(-.4,.6,front),1.7,p)*tint*strength*(.38+pulse)*(.76+wave*.39)*(1.-focus*.9975);
      }`,
    fragmentShader:`
      varying vec3 lightColor;
      varying float flare;
      void main(){
        vec2 q=abs(gl_PointCoord-.5)*2.;
        float d=length(q);
        float glow=exp(-d*d*12.)+.11*exp(-d*d*3.8);
        float crossLight=exp(-min(q.x,q.y)*48.-d*2.6);
        gl_FragColor=vec4(lightColor,glow+flare*crossLight);
      }`
  })
  const points = new THREE.Points(geo,material)
  points.frustumCulled=false
  points.onBeforeRender = (renderer, _scene, camera) => {
    // Size points in drawing-buffer pixels, including the perspective zoom.
    uniforms.pixel.value = renderer.domElement.height * camera.projectionMatrix.elements[5] / 1570
  }
  return {points,uniforms}
}
