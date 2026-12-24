import {garlandPoint} from '../../src/scene/garland'

// Project the same catenary as the beads through the tree's perspective camera.
const bulbs=Array.from({length:156},(_,i)=>garlandPoint(1-(1-i/156)**.72,0))
const cameraZ=5/Math.tan(16*Math.PI/180)
export function lights(g:CanvasRenderingContext2D,x:number,y:number,h:number,time:number,turn:number,ice:boolean){
  const sin=Math.sin(turn),cos=Math.cos(turn)
  const tint=ice?'#81ecff':'#ffb24f'
  bulbs.forEach((v,i)=>{
    const z=v.z*cos-v.x*sin
    if(z<0)return
    const k=h*.117*cameraZ/(cameraZ-z)
    const u=x+(v.x*cos+v.z*sin)*k,b=y-h*.4095-(v.y-3.5)*k
    const pulse=.5+.5*Math.sin(i*1.38-time*2.9)
    const flare=pulse**9
    const radius=(.036+.019*pulse)*k
    const r=radius*(4+3*flare)
    const color=g.createRadialGradient(u,b,0,u,b,r)
    color.addColorStop(0,'#fffee8')
    color.addColorStop(.14,tint+'ce')
    color.addColorStop(.48,tint+'44')
    color.addColorStop(1,tint+'00')
    g.globalAlpha=.37+.45*pulse
    g.fillStyle=color;g.fillRect(u-r,b-r,2*r,2*r)
    g.beginPath();g.arc(u,b,radius,0,Math.PI*2);g.fillStyle='#fffbdc';g.fill()
    if(flare>.54){
      g.globalAlpha=flare*.72
      g.fillRect(u-r*.49,b-.45,r*.98,.9)
      g.fillRect(u-.45,b-r*.72,.9,r*1.44)
    }
  })
}

export function frost(g:CanvasRenderingContext2D,x:number,y:number,h:number,t:number,age:number){
  const f=1-Math.exp(-age*5)
  g.save()
  g.translate(x,y-h*.41)
  g.scale(h*f,h*f)
  g.rotate(.24*Math.sin(t*.9)-.26)
  const palette=['#99fbff','#95baff','#dabaff']
  for(let j=0;j<15;j++){
    const r=.49+j*.002
    g.beginPath()
    for(let i=0;i<=240;i++){
      const a=Math.PI*i/120
      const u=r*Math.cos(a),v=.17*Math.sin(a)+.023*Math.sin(a*5+t*1.8+j*.13)+.004*j
      if(i===0 || (i>120 && Math.abs(u)<.24+v*.45))g.moveTo(u,v)
      else g.lineTo(u,v)
    }
    g.strokeStyle=palette[Math.floor(j/5)]
    g.lineWidth=.003
    g.globalAlpha=j%5===0?.66:.16
    g.shadowBlur=j%5===0?8:0
    g.shadowColor=g.strokeStyle
    g.stroke()
  }
  g.shadowBlur=0
  for(let i=0;i<36;i++){
    const a=i*2.4+t*.48,r=.52+.038*Math.sin(i*22)
    const u=r*Math.cos(a),v=.203*Math.sin(a)+.028*Math.sin(5*a+t*1.8)
    if(v<0 && Math.abs(u)<.23)continue
    g.save();g.translate(u,v);g.rotate(t*.75+i)
    const scale=.009+.023*(i%5===0?1:.22)
    g.scale(scale,scale)
    g.globalAlpha=.72+.23*Math.cos(i+t*3)
    g.strokeStyle='#ddffff';g.lineWidth=.105;g.beginPath()
    for(let k=0;k<6;k++){
      g.rotate(Math.PI/3);g.moveTo(0,0);g.lineTo(0,1)
      g.moveTo(-.24,.82);g.lineTo(0,.55);g.lineTo(.24,.82)
    }
    g.stroke();g.restore()
  }
  g.restore()
}
