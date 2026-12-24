import * as THREE from 'three'

// Only the sky moves. The snow line, mountains and foreground stay registered.
export function northernLights(sky:THREE.Texture){
  const clock={value:0}
  const material=new THREE.ShaderMaterial({
    uniforms:{sky:{value:sky},crop:{value:sky.repeat},offset:{value:sky.offset},clock},
    depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 st;
      void main(){ st=uv; gl_Position=vec4(position.xy,1.,1.); }`,
    fragmentShader:`
      varying vec2 st;
      uniform float clock;
      uniform sampler2D sky;
      uniform vec2 crop,offset;
      float veil(vec2 p,float t,float phase){
        float x=p.x*9.+phase;
        float wave=.645+.09*sin(x+t*.69)+.035*cos(x*2.2-t*.41)+.016*sin(4.*x+.9*t);
        float y=p.y-wave;
        float ray=.7+.18*sin(53.*x+t*3.+sin(6.*x+t)*5.)+.12*sin(113.*x-2.*t);
        return (.8*exp(-abs(y)*122.)+ray*exp(-abs(y)*12.)*smoothstep(-.04,.03,y))*(.66+.32*sin(1.7*x+t));
      }
      void main(){
        vec2 p=st*crop+offset;
        float t=clock;
        float mask=smoothstep(.435,.56,p.y)*(1.-smoothstep(.89,1.,p.y));
        vec2 uv=p;
        uv.y+=mask*(.035*sin(10.*p.x+t*.74)+.021*sin(19.*p.x-t*.59));
        vec3 c=texture2D(sky,uv).rgb;
        c+=mask*(vec3(.028,.35,.25)*veil(p,t,.2)+vec3(.106,.042,.29)*veil(p,t*.73,2.1));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material)
  plane.renderOrder=-1000
  plane.frustumCulled=false
  plane.onBeforeRender=()=>{clock.value=performance.now()*.001}
  return plane
}
