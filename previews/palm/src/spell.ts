import type {Tip} from './track'

export function demo(x:number,y:number,h:number,t:number){
  return Array.from({length:1+Math.floor(80*Math.min(1,t/1.65))},(_,i)=>{
    const k=i/40
    const u=k<=1?k:2-k,v=1-u
    const dx=.18*v**3-.34*3*v*u*u-.01*3*v*v*u
    const dy=.32*v**3+.55*3*v*v*u+.13*3*v*u*u
    return {x:x+h*dx*(k<=1?1:-1),y:y-h*(.44+dy*(k<=1?1:-1))}
  })
}
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const ease=(v:number)=>clamp(v)**2*(3-2*clamp(v))

export function trace(g:CanvasRenderingContext2D,ink:Tip[],x:number,y:number,h:number,time:number,age:number,speed=0,vx=0,vy=0){
  if(!ink.length || age>2.35)return
  g.save()
  g.globalCompositeOperation='lighter'
  g.lineCap='round';g.lineJoin='round'
  function spark(u:number,v:number,r:number,alpha:number){
    const halo=g.createRadialGradient(u,v,0,u,v,r)
    halo.addColorStop(0,'#ffffff');halo.addColorStop(.1,'#fff9cf')
    halo.addColorStop(.28,'#ffca5fa8');halo.addColorStop(1,'#ff831500')
    g.globalAlpha=clamp(alpha);g.fillStyle=halo;g.fillRect(u-r,v-r,2*r,2*r)
  }
  const morph=ease((age-.14)/.85),rise=ease((age-.47)/1.09)
  const alpha=1-ease((age-1.38)/.7)
  const line=ink.map((p,i)=>{
    const k=i/Math.max(1,ink.length-1)
    const a=k*Math.PI*8.5+morph*4+age*1.6
    const r=h*(.032+.368*k)
    return {x:p.x+(x+Math.cos(a)*r-p.x)*morph,
      y:p.y+(y-h*.86*(1-k)+Math.sin(a)*r*.19-p.y)*morph}
  })
  if(line.length>1){
    g.beginPath();g.moveTo(line[0].x,line[0].y)
    for(let i=0;i<line.length-1;i++){
      const p0=line[Math.max(0,i-1)],p1=line[i],p2=line[i+1],p3=line[Math.min(line.length-1,i+2)]
      g.bezierCurveTo(
        p1.x+(p2.x-p0.x)/6,p1.y+(p2.y-p0.y)/6,
        p2.x-(p3.x-p1.x)/6,p2.y-(p3.y-p1.y)/6,
        p2.x,p2.y
      )
    }
    const last=line[line.length-1],first=line[0]
    const flow=g.createLinearGradient(first.x,first.y,last.x,last.y)
    flow.addColorStop(0,'#ff9b32aa');flow.addColorStop(.42,'#ffe292dd');flow.addColorStop(1,'#fffceaff')
    for(const [size,opacity] of [[27,.045],[14,.1],[6,.25],[2.1,.82]]){
      g.strokeStyle=size>6?'#ffa12b':flow;g.lineWidth=size
      g.globalAlpha=alpha*opacity;g.stroke()
    }
    for(let i=0;i<line.length*3;i++){
      const k=i/Math.max(1,line.length*3-1)
      const p=line[Math.floor(k*(line.length-1))],a=i*2.4+time*1.5
      const dist=(2+9*Math.sin(i*51)**2)*(1+morph*1.4)
      spark(p.x+dist*Math.sin(a),p.y+dist*Math.cos(a),1.4+i%4,alpha*(.24+.52*k)*(.6+.4*Math.sin(a*3)))
    }
  }
  const tip=line[line.length-1]
  const u=age<0?tip.x:tip.x+(x-tip.x)*rise,v=age<0?tip.y:tip.y+(y-h*.86-tip.y)*rise
  const flash=Math.exp(-((age-1.58)**2)/.033)
  const speedFactor=Math.min(1.5,speed/1500)
  const size=age<0?13+speedFactor*5:46+4*Math.cos(time*7)+flash*h*.34
  const power=1-ease((age-1.72)/.61)
  if(age<0){
    const angle=Math.atan2(vy,vx)
    for(let i=4;i>=0;i--){
      const k=i/4,d=8+k*(8+speedFactor*14)
      spark(u-Math.cos(angle)*d,v-Math.sin(angle)*d,size*(1-k*.68),power*(1-k*.7))
    }
  }
  spark(u,v,size,power);spark(u,v,size*.38,power)
  g.save();g.translate(u,v);g.rotate(.18*Math.sin(time*2))
  for(let i=0;i<8;i++){
    g.rotate(Math.PI/4)
    g.globalAlpha=power*(age<0?.78:i%2?.91:.52)
    g.fillStyle='#fff6c8';g.beginPath();g.moveTo(-1.9,0);g.lineTo(0,size*(age<0?.62:i%2?.88:.44));g.lineTo(1.9,0);g.fill()
  }
  g.restore()
  for(let i=0;i<130;i++){
    const a=i*2.4+time*.52,r=(.1+.9*Math.sin(i*3.13)**2)
    const d=age<0?36*r:h*r*(.08+.57*ease((age-1.45)/.8))
    spark(u+Math.cos(a)*d,v+Math.sin(a)*d,1.4+i%6,power*(.5+.5*Math.sin(time*6+i)))
  }
  g.restore()
}
