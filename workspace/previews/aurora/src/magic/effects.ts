import type {Spell} from '../input/gestureMapper'
const tau=Math.PI*2
const colors=['#ff809d','#ffcd77','#9affef','#c0adff','#fff8d9','#ffacda']
const stars=Array.from({length:5300},()=>({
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
  const letters:number[][]=[]
  function sampleLetters(){
    const sheet=document.createElement('canvas')
    sheet.width=960;sheet.height=240
    const pen=sheet.getContext('2d')!
    pen.font='154px NoelScript, Georgia'
    pen.textAlign='center'
    pen.lineWidth=2
    pen.strokeText('Merry Christmas',480,164,922)
    pen.fillText('Merry Christmas',480,164,922)
    const data=pen.getImageData(0,0,960,240).data
    for(let y=0;y<240;y+=3)for(let x=0;x<960;x+=3){
      if(data[4*(y*960+x)+3]>75)letters.push([x,y,letters.length])
    }
  }
  document.fonts.load('154px NoelScript').then(sampleLetters,sampleLetters)
  function draw(key:Spell,t:number) {
    const w=innerWidth,h=innerHeight,d=Math.min(2,devicePixelRatio),s=Math.min(w,h)
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
      canvas.width=Math.round(w*d)
      canvas.height=Math.round(h*d)
    }
    ctx.setTransform(d,0,0,d,0,0)
    ctx.clearRect(0,0,w,h)
    const cx=w*(w<h?.5:.605)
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
    ctx.fillStyle=key==='snap'?'#010619ac':key==='heart'?'#180524cd':key==='fire'?'#03031d99':key==='meteor'?'#020722a8':'#06041a70'
    ctx.fillRect(0,0,w,h)
    ctx.globalCompositeOperation='lighter'
    function flare(x:number,y:number,size:number,i:number,a:number){
      dot(x,y,size*1.65,i,a*.36)
      dot(x,y,size*.48,4,a)
      ctx.fillStyle=colors[i]
      ctx.beginPath()
      for(let j=0;j<8;j++){
        const length=j%2?size*.075:size*(j%4?1:.72)
        const angle=j*Math.PI/4+.16
        ctx.lineTo(x+Math.cos(angle)*length,y+Math.sin(angle)*length)
      }
      ctx.fill()
    }
    const clamp=(v:number)=>Math.min(1,Math.max(0,v))
    if(key==='wake'){
      const p=clamp(t/1.75)
      const y=h*(.87-.73*p)
      const r=s*(.31-.27*p)
      ctx.globalCompositeOperation='source-over'
      const veil=ctx.createLinearGradient(0,y-h*.11,0,y+h*.09)
      veil.addColorStop(0,'#020b21ee')
      veil.addColorStop(1,'#020b2100')
      ctx.fillStyle=veil
      ctx.globalAlpha=clamp((2.4-t)*2)
      ctx.fillRect(0,0,w,h)
      ctx.globalCompositeOperation='lighter'
      for(let i=0;i<420;i++){
        const {angle,k,z}=stars[i]
        const a=angle+t*3.6
        dot(cx+Math.cos(a)*r*(.92+.24*k),y+Math.sin(a)*r*.23+z*42,2+5*k,i%3?1:4,clamp((1.91-t)*2)*k)
      }
      if(p>.74) flare(cx,h*.145,s*.176,1,clamp(1-Math.abs(1.78-t)*2))
    }
    if(key==='fire'){
      // Crossed fan batteries alternate with aerial shells.
      for(const start of [0,2.45,5.1,7.55,8.5]){
        const age=t-start
        if(age<0||age>2.45) continue
        for(let j=-7;j<=7;j++){
          const u=age-.048*Math.abs(j)
          if(u<=0||u>1.95)continue
          const color=start>7?1:j%3===0?4:j<0?2:5
          for(let l=0;l<62;l++){
            const p=u-l*.009
            if(p<0)break
            const x=w*(.5+j*.046*p)
            const y=h*(.99-(.99-.045*Math.abs(j))*p+.44*p*p)
            const fade=clamp(2-u)*(1-l/62)
            const spark=stars[l+Math.abs(j)*63]
            dot(x+spark.z*l*.29,y+spark.r*l*.16,6-l*.063,color,fade)
            if(!l)flare(x,y,9,color,fade)
          }
        }
      }
      // A rose shell opens into a double heart.
      if(t>3.65 && t<6.12){
        const u=t-3.65
        for(let j=0;j<400;j++){
          const a=j*.031416, r=(j<200?.016:.013)*s*(1-Math.exp(-4*u))
          const x=w*.5+r*16*Math.sin(a)**3
          const y=h*(.37+.025*u*u)-r*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))
          const alpha=clamp(2.3-u)*(.68+.32*Math.sin(j+t*9))
          dot(x,y,8,j<200?0:5,alpha)
          if(j%19===0)flare(x,y,14,4,alpha)
        }
      }
      if(t>6.5){
        const unit=Math.min(w*.78/960,h*.32/240)
        const p=clamp((t-6.5)/1.36)
        for(const [x,y,j] of letters){
          const fade=clamp((t-6.5-x/1140)*4)*clamp(10.8-t)
          if(!fade)continue
          const dx=w*.5+(x-480)*unit
          const dy=h*.39+(y-120)*unit
          const expand=(1-p)**3
          const px=dx+(w*.5-dx)*expand
          const py=dy+(h*.85-dy)*expand
          const b=stars[j%stars.length]
          const flicker=.63+.37*Math.cos(j+t*5)
          dot(px,py,unit*(3+b.r*4),j%3?1:4,fade*flicker)
          if(j%53===0)flare(px,py,unit*(8+b.r*12),4,fade*flicker)
          if(j%9===0)dot(px+b.z*19,py+((b.r+t*.43)%1)**2*h*.29,3.2,1,.7*fade*flicker)
        }
      }
      // Staggered peonies, rings and gold willows. Integrate drag and gravity
      // at several points behind each ember so the trail bends as it falls.
      const shows=[
        [.95,.27,.34,.25,1],[1.65,.75,.3,.24,5],[2.2,.47,.21,.17,2],
        [3.1,.17,.39,.19,0],[3.38,.82,.32,.22,3],[4.18,.87,.25,.16,1],
        [5.46,.24,.34,.24,2],[5.55,.76,.34,.24,0],[5.95,.5,.29,.32,1],
        [7.25,.12,.29,.21,1],[7.35,.88,.31,.22,1],[7.77,.35,.14,.13,5],[7.9,.64,.15,.13,2],
        [8.5,.24,.52,.2,0],[8.7,.78,.51,.21,3],[9.1,.5,.13,.16,1]
      ]
      for(const [when,u,v,radius,i] of shows){
        const age=t-when
        if(age<-.86||age>2.68)continue
        const x=u*w,y=v*h
        if(age<0){
          for(let j=0;j<50;j++){
            const p=(-age+j*.004)/.86
            dot(x+(cx-x)*p*p*.38+Math.sin(p*24)*1.6,y+(.92*h-y)*p*p,6-j*.09,1,1-j/50)
          }
          continue
        }
        const willow=i===1
        dot(x,y,s*.26,i,.52*clamp(1-age*1.7))
        flare(x,y,s*.12,i,clamp(1-age*4))
        const count=willow?134:108
        for(let j=0;j<count;j++){
          const {r,k,z}=stars[j+Math.round(when*126)]
          const a=tau*j/count+.041*z
          const len=s*radius*(j%4===0?.48+.1*r:i===2?1:.77+.28*r)
          const vx=len*Math.cos(a),vy=len*Math.sin(a)
          const gravity=s*(willow?.079:.054)
          const life=(willow?2.1:1.48)+.76*z
          if(age>life)continue
          const light=clamp((life-age)*1.8)
          const hue=j%4===0||k>.83?4:i
          const n=willow?13:6
          let px=x,py=y
          for(let l=0;l<=n;l++){
            const b=age-l*(willow?.042:.028)
            if(b<0)break
            const speed=1-Math.exp(-b*2.56)
            const dx=x+vx*speed+s*.009*b*b,dy=y+vy*speed+gravity*b*b
            const brightness=light*(1-l/(n+1))*(.68+.32*Math.sin(l*24+j+b*14))
            if(l){
              ctx.globalAlpha=brightness*.84
              ctx.strokeStyle=colors[hue]
              ctx.lineWidth=(1-l/(n+1))*(k+.62)
              ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(dx,dy);ctx.stroke()
            }
            if(!l||willow)dot(dx+z*l*.47,dy,(!l?5.8:2.8)+k*2,hue,brightness)
            px=dx;py=dy
          }
        }
      }
    }
    if(key==='meteor'){
      // A single rising wish opens the sky before the meteor shower.
      const launch=clamp(t/1.22)
      if(t<1.75){
        for(let j=0;j<95;j++){
          const p=launch-j*.003
          if(p<0)break
          const x=cx+s*.18*Math.sin(p*Math.PI),y=h*(.84-.65*p)
          if(!j)flare(x,y,18+55*launch**6,1,clamp(3.4-2*t))
          else dot(x+stars[j].z*j*.23,y,4+stars[j].k*6,1,(1-j/95)*clamp(3.4-2*t))
        }
      }
      for(let j=0;j<650;j++){
        const {k,r,z}=stars[j]
        dot(w*r,h*k,1.3+3*(z+.5)**4,3,clamp(t-.7)*(.44+.39*Math.sin(4*t+j)))
      }
      for(let j=0;j<84;j++){
        const {k,r,z}=stars[j]
        const hero=j%10===0
        const f=(t-1-k*4.65)*(hero?.54:.56+r*.72)
        if(f<0||f>1.25)continue
        const x=(z+.47)*w+(.5-f)*s*1.25,y=h*(f*.85+.075*f*f)
        const length=(hero?.58:.12+.24*r)*s, slope=(.85+.15*f)*h/(1.25*s)
        const dx=length/Math.hypot(1,slope),dy=-dx*slope
        const i=hero?1:j%2?2:3, alpha=clamp(6*f)*clamp((1-f)*4)*(hero?1:.55+.42*r)
        ctx.globalAlpha=alpha*.08
        tail(x,y,dx,dy,i,hero?15:4)
        ctx.globalAlpha=alpha*.24
        tail(x,y,dx,dy,i,hero?5:2)
        ctx.globalAlpha=alpha
        tail(x,y,dx,dy,i,hero?1.9:.85)
        flare(x,y,hero?19:4+r*6,i,alpha)
        for(let l=1;l<(hero?65:14);l++){
          const {r:p,z:b,k}=stars[l+j*9]
          dot(x+dx*p+b*p*15,y+dy*p+k*p*11,1+4*k,i,alpha*(1-p))
        }
      }
    }
    if(key==='heart'){
      const yaw=.32*Math.sin((t-1.2)*1.15)
      const beat=1+.042*Math.max(0,Math.sin(t*5))**6
      const scale=s*.021*beat
      const q=1-(1-clamp(t/1.76))**3
      const center=w/2+(cx-w/2)*(1-q),mid=h*.455
      for(let j=0;j<stars.length;j++){
        const {angle:seed,z,k,r}=stars[j]
        // Spread stars away from the two stationary cusps of the parametric curve.
        const a=seed+.38*Math.sin(2*seed)
        // Turn the heart contour into a rounded shell with a luminous rim.
        const latitude=z*Math.PI, f=j%6===0?1:Math.cos(latitude)
        const x=16*Math.sin(a)**3*f
        const y=-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))*f-2
        const depth=j%6===0?0:Math.sin(latitude)*6.3*Math.abs(Math.sin(a))
        const angle=a+4*t*(1-q)
        const px=center+scale*(q*(x*Math.cos(yaw)+depth*Math.sin(yaw))+(1-q)*Math.cos(angle)*r*14)
        const py=mid+scale*(q*y+(1-q)*(k-.5)*37)
        const front=(depth*Math.cos(yaw)-x*Math.sin(yaw))/17+.5
        const light=(.62+.36*Math.sin(t*3.6+a*3+j))*(.42+front*.7)
        const hue=j%14===0?4:j%5===0?3:j%3?0:5
        if(j%137===0)flare(px,py,7+k*10,hue,light)
        else dot(px,py,1.45+r*r*4.4,hue,light)
      }
      for(let j=0;j<700;j++){
        const a=t*1.1+j*.009
        const x=Math.cos(a)*s*.423,y=Math.sin(a)*s*.082
        const px=center+x,py=mid+y-x*.26
        dot(px,py,1.7+stars[j].r*3.6,5,q*(Math.sin(a)>0?.9:.22)*j/700)
        if(j===699)flare(px,py,15,4,q)
      }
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
