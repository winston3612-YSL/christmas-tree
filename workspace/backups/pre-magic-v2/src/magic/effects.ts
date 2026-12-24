import type {Spell} from '../input/gestureMapper'
import sleighUrl from './sleigh.svg'

const sleigh=new Image()
sleigh.src=sleighUrl
const tau=Math.PI*2
const colors=['#ff809d','#ffcd77','#9affef','#c0adff','#fff8d9','#ffacda']
const stars=Array.from({length:1500},()=>({
  angle:Math.random()*tau, r:Math.random(), z:Math.random()-.5, k:Math.random()
}))
const sprites=colors.map(color=>{
  const c=document.createElement('canvas')
  c.width=c.height=48
  const ctx=c.getContext('2d')!
  const g=ctx.createRadialGradient(24,24,0,24,24,24)
  g.addColorStop(0,'white')
  g.addColorStop(.14,color)
  g.addColorStop(.38,color+'65')
  g.addColorStop(1,color+'00')
  ctx.fillStyle=g
  ctx.fillRect(0,0,48,48)
  return c
})
export function createEffects(canvas:HTMLCanvasElement){
  const ctx=canvas.getContext('2d')!
  function draw(key:Spell,t:number) {
    const w=innerWidth,h=innerHeight,d=Math.min(2,devicePixelRatio),s=Math.min(w,h)
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
      canvas.width=Math.round(w*d)
      canvas.height=Math.round(h*d)
    }
    ctx.setTransform(d,0,0,d,0,0)
    ctx.clearRect(0,0,w,h)
    const cx=w*(w<h?.5:.605), cy=h*(w<h?.55:.49)
    function dot(x:number,y:number,size:number,i:number,a=1){
      ctx.globalAlpha=Math.min(1,Math.max(0,a))
      ctx.drawImage(sprites[i],x-size,y-size,2*size,2*size)
    }
    function tail(x:number,y:number,dx:number,dy:number,i:number,size:number){
      const g=ctx.createLinearGradient(x,y,x+dx,y+dy)
      g.addColorStop(0,'#fff')
      g.addColorStop(.16,colors[i])
      g.addColorStop(1,colors[i]+'00')
      ctx.strokeStyle=g
      ctx.lineWidth=size
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(x+dx,y+dy)
      ctx.stroke()
    }
    ctx.globalCompositeOperation='source-over'
    ctx.globalAlpha=1
    ctx.fillStyle=key==='snap'?'#01061980':key==='heart'?'#11052777':'#06041a40'
    ctx.fillRect(0,0,w,h)
    ctx.globalCompositeOperation='lighter'
    if(key==='fire'){
      for(let n=0;n<12;n++){
        const age=t-.34*n-.7
        if(age<-.7 || age>1.85) continue
        const x=w*(.12+(n*.382+.13)%.76),y=h*(.16+(n*.217)%.38),i=n%6
        if(age<0){
          const f=age*age*2.04
          dot(x+(cx-x)*f,y+(.94*h-y)*f,14,i)
          tail(x+(cx-x)*f,y+(.94*h-y)*f,(cx-x)*.18,h*.16,i,2)
          continue
        }
        dot(x,y,s*.16,i,1-age*4)
        for(let j=0;j<146;j++){
          const {angle,r,k,z}=stars[j+n*83]
          const radius=s*(.17+.13*(n%3)/2)*(.62+.4*r)
          const vx=radius*Math.cos(angle),vy=radius*Math.sin(angle)
          const speed=1-Math.exp(-age*2.4)
          const px=x+vx*speed,py=y+vy*speed+s*.066*age*age
          dot(px,py,3+5*k,j%6===0?4:i,(1.68+z*.38-age)*(.74+.26*Math.sin(age*32+j)))
          const drag=.18*(1-speed)
          ctx.strokeStyle=colors[i]+'94'
          ctx.lineWidth=.6+k
          ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px-vx*drag,py-vy*drag-age*4);ctx.stroke()
        }
      }
    }
    if(key==='meteor'){
      for(let j=0;j<74;j++){
        const {k,r,z}=stars[j]
        const u=(t-k*3.45)*(.55+r*.65)
        if(u<0||u>1.15) continue
        const x=w*(z+.75)+(0.45-u)*h*.86,y=h*u
        const a=(.09+r*.2)*s
        dot(x,y,5+r*r*14,2+j%3)
        tail(x,y,a*.86,-a,2+j%3,.6+r*r*2)
        for(let l=1;l<12;l++) dot(x+a*l*.06+Math.sin(l*j)*4,y-a*l*.07,3,4,1-l/12)
      }
    }
    if(key==='heart'){
      const yaw=.48*Math.sin(t*1.7), beat=1+.055*Math.pow(Math.max(0,Math.sin(t*5)),6)
      const scale=s*.023*beat
      const p=Math.min(1,t/1.45), q=1-Math.pow(1-p,3)
      for(const {angle:a,z,k,r} of stars){
        const f=r<.42?1:.35+.65*Math.sqrt(k)
        const x=16*Math.sin(a)**3*f
        const y=-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))*f
        const depth=z*(1.2+14*(1-f))
        const px=cx+scale*(q*(x*Math.cos(yaw)+depth*Math.sin(yaw))+(1-q)*z*19)
        const py=cy+scale*(q*(y-2)+(1-q)*(r-.5)*35)
        dot(px,py,2+6*k+z*2,r<.17?4:r<.59?0:5,.55+.36*Math.sin(a*6+t*4)+.16*k)
      }
    }
    if(key==='santa'){
      const size=Math.min(w*.69,h*.57)
      const path=(u:number)=>({x:-size+(w+1.35*size)*u,y:h*(.4-.17*u+.065*Math.sin(8*u))})
      for(let j=0;j<360;j++){
        const {r,k,z}=stars[j]
        const {x,y}=path(t/3.65-r*.34)
        dot(x+size*.1,y+size*.36+z*r*84,3+k*7,j%2?1:4,1-r)
      }
      const {x,y}=path(t/3.65)
      ctx.globalCompositeOperation='source-over'
      ctx.globalAlpha=1
      if(sleigh.naturalWidth) ctx.drawImage(sleigh,x,y,size,size*210/510)
    }
    if(key==='wish'||key==='santa'){
      const u=key==='wish'?t:t-2.25
      if(u>0) for(let j=0;j<240;j++){
        const {r,angle,k}=stars[j], a=angle+u*.32
        const radius=s*(.2+.53*r)*Math.min(1,u*2)
        dot(w/2+Math.cos(a)*radius,h/2+Math.sin(a)*radius,3+7*k,j%2?1:4,.45+.43*Math.sin(u*4+j))
      }
    }
  }
  return draw
}
