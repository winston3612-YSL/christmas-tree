import {lights,frost} from './jewels'
export function particles(canvas:HTMLCanvasElement){
 const g=canvas.getContext('2d')!
 const dots=Array.from({length:1550},()=>({
   a:Math.random()*6.283,r:Math.random(),z:Math.random(),f:Math.random(),s:Math.random()
 }))
 function glow(x:number,y:number,r:number,intensity:number){
   const grad=g.createRadialGradient(x,y,0,x,y,r)
   grad.addColorStop(0,'#fffce3');grad.addColorStop(.18,'#ffda87aa');grad.addColorStop(1,'#ff942000')
   g.globalAlpha=intensity;g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2)
 }
 function star(x:number,y:number,r:number,alpha:number,cold=false){
   g.globalAlpha=alpha;g.fillStyle=cold?'#d9faff':'#ffe7b0'
   if(r<1.6){g.fillRect(x,y,r,r);return}
   g.beginPath()
   for(let i=0;i<8;i++){
     const a=i*Math.PI/4,k=i%2?.21:1
     g.lineTo(x+r*k*Math.cos(a),y+r*k*Math.sin(a)*1.5)
   }
   g.fill()
 }
 return (x:number,y:number,h:number,time:number,mode:string,age:number,turn:number,previous:string,ritualProgress=0,heightShown=1,startHeight=1,previewTime=-1)=>{
   const w=innerWidth,b=innerHeight,d=Math.min(2,devicePixelRatio)
   if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(b*d)){
     canvas.width=Math.round(w*d);canvas.height=Math.round(b*d)
     g.setTransform(d,0,0,d,0,0)
   }
   g.clearRect(0,0,w,b)
   g.globalCompositeOperation='lighter'
   if(previewTime>=0){
     const ember=previewTime<.22?1-easeRitual(previewTime/.22):easeRitual((previewTime-4.04)/.2)
     glow(x,y,h*.14,ember*.6)
     star(x,y,h*.018,ember)
     for(let i=0;i<260;i++){
       const q=dots[i]
       star(q.s*w,q.f*b,2.4*q.z,.34+.25*Math.cos(time+q.a))
     }
   }
   if(mode==='idle')return
   if(mode==='summon'||mode==='dismiss'){
     const p=ritualProgress,closing=mode==='dismiss'
     const fade=closing?1-easeRitual((p-.8)/.2):Math.min(1,p*8)*(1-easeRitual((p-.78)/.22))
     const edge=y-h*.91*heightShown
     const flare=closing?Math.exp(-(((p-.79)*15)**2)):Math.exp(-(((p-.81)*14)**2))
     const focus=closing?y:y-h*.859*easeRitual((p-.16)/.64)
     g.save()
     g.beginPath();g.rect(0,edge,w,b);g.clip()
     if(heightShown>.02)lights(g,x,y,h,time,turn,false)
     g.restore()
     // Counter-rotating broken rings, with a wave running along the reveal edge.
     for(let j=0;j<4;j++){
       const k=closing?1-easeRitual((p-.025*j)/.8):easeRitual((p-.026*j)/.32)
       const radius=h*(.34+.048*j)*k
       const a=time*(j%2?2:-2)+j*1.54
       g.strokeStyle=j%2?'#ffcd72':'#fff7de'
       g.globalAlpha=fade*.72;g.lineWidth=j===1?1.8:.85
       g.beginPath();g.ellipse(x,y,radius,radius*.162,0,a,a+4.65);g.stroke()
       glow(x+Math.cos(a)*radius,y+Math.sin(a)*radius*.162,8,fade)
     }
     for(let i=0;i<820;i++){
       const q=dots[i],z=q.f*(closing?startHeight:1)
       const k=closing?easeRitual((p-.32*(1-z)-.09*q.r)/.45):easeRitual((p-.38*z-.1*q.r)/.34)
       const theta=q.a+time*.83+k*5.6
       const r=h*((.39-.37*z)*(.72+.28*q.z))
       const radial=closing?(r+.18*h*Math.sin(k*Math.PI))*(1-k):r+(1-k)*h*(.37+q.r*.48)
       const u=x+Math.cos(theta)*radial
       const v=y-h*.86*z*(closing?1-k:k)+Math.sin(theta)*radial*.19
       const magnitude=(closing?easeRitual(p/.12):1)*fade*(.35+.65*Math.sin(q.a*8+time*3)**2)*(closing?1-k**5:.96-.64*k)
       const size=.85+q.s**7*3.2
       if(size>2.4)glow(u,v,size*3,magnitude*.55)
       star(u,v,size,magnitude,q.s<.17)
     }
     for(let j=0;j<3;j++){
       g.beginPath()
       for(let i=0;i<=110;i++){
         const z=Math.max(0,heightShown-i*.0026)
         const a=z*24+j*2.094+time*3
         const r=h*(.41-.39*z)*Math.min(1,heightShown*7)
         g.lineTo(x+r*Math.cos(a),y-z*h*.87+r*Math.sin(a)*.18)
       }
       g.lineWidth=1.3;g.strokeStyle='#ffda89';g.globalAlpha=.75*fade;g.stroke()
     }
     glow(x,y,h*.38,closing?fade*.58:Math.min(1,p*9)*(.46+.38*fade))
     glow(x,focus,h*(.13+.23*flare),fade*.72)
     star(x,focus,h*(.029+.064*flare),fade)
     if(flare>.01){
       const r=h*.53*flare
       const ray=g.createLinearGradient(x-r,0,x+r,0)
       ray.addColorStop(0,'#ffb24000');ray.addColorStop(.5,'#fffbe1');ray.addColorStop(1,'#ffb24000')
       g.fillStyle=ray;g.globalAlpha=flare;g.fillRect(x-r,focus-1,r*2,2)
     }
     if(!closing)glow(x,y-h*.859,h*.19,easeRitual((p-.72)/.22)*.62)
     return
   }
   if(mode==='heart'){
     const cy=y-h*.37, rise=1-Math.exp(-age*5)
     const r=h*.026*rise*(1+.044*Math.sin(time*4.2)+.013*Math.sin(time*8.4))
     const spin=Math.sin(time*1.52)*.44
     const halo=g.createRadialGradient(x,cy,0,x,cy,h*.62)
     halo.addColorStop(0,'#ff407b70');halo.addColorStop(.55,'#ff409057');halo.addColorStop(1,'#99005300')
     g.fillStyle=halo;g.globalAlpha=rise;g.fillRect(x-h,cy-h,2*h,2*h)
     // Filaments follow the turning heart, with a moving highlight along each edge.
     for(let j=0;j<3;j++){
       g.beginPath()
       for(let i=0;i<=200;i++){
         const a=i*Math.PI/100
         const k=r*(.97+.035*Math.sin(5*a+time*2+j*2))
         const u=x+16*k*Math.sin(a)**3*Math.cos(spin)
         const v=cy-k*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))
         g.lineTo(u,v)
       }
       g.strokeStyle=['#ffa1cb','#ff4a90','#ffc9ed'][j]
       g.lineWidth=1;g.globalAlpha=.45*rise;g.stroke()
     }
     for(const p of dots){
       const a=p.a+time*.085, rim=p.s<.58
       const k=r*(rim?.96+.07*p.r:Math.sqrt(p.r))
       const depth=Math.cos(p.f*6.28)*Math.sqrt(1-p.r)*r*(rim?1.4:9)
       const u=x+16*k*Math.sin(a)**3*Math.cos(spin)+depth*Math.sin(spin)
       const v=cy-k*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))+depth*.19
       const blink=.5+.5*Math.sin(time*3.4+p.f*26)
       g.globalAlpha=rise*(rim?.46:.22)*(.52+blink)
       g.fillStyle=p.z>.86?'#fff6ff':p.s<.32?'#ff4485':'#ffa2db'
       g.beginPath();g.arc(u,v,.4+p.z**3*1.57,0,Math.PI*2);g.fill()
       if(p.z>.96 && blink>.74)star(u,v,4*blink,blink*rise)
     }
     for(let i=0;i<84;i++){
       const a=i*.17+time*1.7, k=r*1.03
       const u=x+16*k*Math.sin(a)**3*Math.cos(spin)
       const v=cy-k*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))
       const pulse=(.5+.5*Math.cos(2*a-time*3.1))**18
       if(pulse>.08){glow(u,v,14*pulse,rise*.56);star(u,v,5*pulse,rise)}
     }
     return
   }
   if(mode==='aurora')frost(g,x,y,h,time,age)
   const dust=mode==='dust', intro=mode==='intro'
   const spread=dust?1-Math.exp(-age*3.4):0
   const returning=mode==='tree' && previous==='dust' && age<.8
   const peak=Math.exp(-age*5)
   if(!dust)lights(g,x,y,h*(mode==='aurora'||previous==='aurora'&&mode==='tree'?1:1-Math.exp(-age*6)*Math.cos(age*6)),time,turn,mode==='aurora')
   glow(x,y,h*.39,dust?.55:.46)
   glow(x,y-h*.4,h*.78,peak)
   if(!dust){
     glow(x,y-h*.859,h*.19,.56+.13*Math.sin(time*3))
     glow(x,y-h*.859,h*.078,.42+.1*Math.sin(time*5))
     for(let i=0;i<3;i++){
       g.beginPath();g.ellipse(x,y,h*(.31+.036*i),h*(.046+.008*i),0,0,Math.PI*2)
       g.globalAlpha=.48-i*.13;g.strokeStyle='#ffdf98';g.stroke()
     }
   }
   if(intro && previewTime<0)for(const p of dots.slice(0,260))star(p.s*w,p.f*b,2.4*p.z,.34+.25*Math.cos(time+p.a))
   if(!dust){
     const rise=1-Math.exp(-age*5)
     for(let j=0;j<58;j++){
       const p=dots[j],a=p.a+time*(.3+p.f*.27),t=(time*.19+p.z)%1
       const r=h*(.42-.3*t+.018*Math.sin(a*3))
       const u=x+Math.cos(a)*r,v=y-h*t*.91
       const alpha=(.38+.58*Math.sin(t*Math.PI))*rise
       glow(u,v,2.6+p.s*4.5,alpha*.6)
       star(u,v,.75+p.s*1.5,alpha,true)
     }
   }
   for(let i=0;i<(dust||returning?dots.length:390);i++){
     const p=dots[i],a=p.a+time*(dust?.11:.48),t=(p.f+time*(.09+.13*p.z))%1
     let u=x+Math.cos(a)*h*(.19+p.r*.34)*(1-t*.68),v=y-h*t
     if(returning){
       const k=Math.max(0,1-age/.8)**2
       const r=Math.hypot(w,b)*(.05+.82*p.r)*k
       const angle=p.a+time*.11+age*2
       u=u*(1-k)+x*k+Math.cos(angle)*r
       v=v*(1-k)+(y-h*.4)*k+Math.sin(angle)*r*.74
     }
     if(dust){
       const radius=Math.hypot(w,b)*(.05+.82*p.r)*spread
       u=x+Math.cos(a)*radius
       v=y-h*.4+Math.sin(a)*radius*.74+Math.sin(time+p.a)*22
     }
     const pulse=.52+.46*Math.sin(time*(2+p.f*4)+p.a)
     const r=(.65+p.z**6*(dust?6:3))*(.7+pulse*.5)
     if(r>3.1)glow(u,v,r*3,.36*pulse)
     const alpha=returning && i>=390?1-age/.8:dust?1:Math.sin(t*Math.PI)
     star(u,v,r,pulse*alpha,p.s<.28)
   }
   if(dust){glow(x,y,h*.175,1);star(x,y,h*.08,1)}
 }
}
function easeRitual(v:number){v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)}
