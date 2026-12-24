import type {HandFrame} from '../../src/input/mediapipeHands'
import {classify} from '../../src/input/gestureMapper'

export function measure(h:HandFrame,w:number,height:number){
  const a=h.landmarks, p=a[9], wrist=a[0]
  const vh=Math.max(height,w/h.aspect), vw=vh*h.aspect
  const {flat,pose,scale}=classify(h)
  return {
    x:w/2+(.5-(p.x*.68+wrist.x*.32))*vw,
    y:height/2+(p.y*.68+wrist.y*.32-.5)*vh,
    size:scale*vh, tilt:Math.atan2((wrist.x-p.x)*vw,(wrist.y-p.y)*vh),
    open:flat && pose!=='pinch', fist:pose==='fist',id:h.handedness,
    point:pose==='point',victory:pose==='victory',pinch:pose==='pinch',
    indexX:w/2+(.5-a[8].x)*vw,indexY:height/2+(a[8].y-.5)*vh,
    thumbX:w/2+(.5-a[4].x)*vw,thumbY:height/2+(a[4].y-.5)*vh
  }
}
type Hand=ReturnType<typeof measure>
type Ritual={type:"summon"|"dismiss";time:number;duration:number}
export function tracker(){
  let anchor:Hand|undefined
  let lost=0, hold=0, close=0, second=0, armed=false, delay=0
  let mode:'idle'|'tree'|'fade'|'dust'|'aurora'|'heart'='idle'
  let magicTime=0,release=0, candidate='', relaxed=0
  let center:{x:number,y:number,size:number}|undefined
  let latched=false
  let ink:Tip[]=[],gap=0,still=0,cast=false,elapsed=0,drawing=false
  let filtered:Tip|undefined,rawLast:Tip|undefined,velocity={x:0,y:0},speed=0
  let ritual:Ritual|null=null
  function change(next:typeof mode){
    ritual=null
    mode=next
    hold=close=second=magicTime=release=0
    relaxed=0
    armed=false
    delay=.28
  }
  return function update(hands:Hand[],dt:number){
    delay-=dt
    if(ritual)ritual.time+=dt
    if(ritual?.type==='summon' && ritual.time>=ritual.duration)ritual=null
    if(ritual?.type==='dismiss' && ritual.time>=ritual.duration){ritual=null;mode='idle'}
    if(hands.length===1 && hands[0].point && (mode==='idle'||mode==='tree'))drawing=true
    const raw=hands.length===1 && (hands[0].point||drawing)?hands[0]:undefined
    let tip=raw
    if(raw){
      const dtSafe=Math.max(.012,Math.min(.09,dt))
      const rawPoint={x:raw.indexX,y:raw.indexY}
      const rawSpeed=rawLast?Math.hypot(rawPoint.x-rawLast.x,rawPoint.y-rawLast.y)/dtSafe:0
      rawLast=rawPoint
      const dx=raw.indexX-(filtered?.x??raw.indexX),dy=raw.indexY-(filtered?.y??raw.indexY)
      const alpha=1-Math.exp(-dtSafe*(15+Math.min(2200,rawSpeed)*.025))
      const nx=(filtered?.x??raw.indexX)+dx*alpha
      const ny=(filtered?.y??raw.indexY)+dy*alpha
      velocity.x=velocity.x*.38+(nx-(filtered?.x??nx))/dtSafe*.62
      velocity.y=velocity.y*.38+(ny-(filtered?.y??ny))/dtSafe*.62
      speed=Math.hypot(velocity.x,velocity.y)
      filtered={x:nx,y:ny}
      tip={...raw,indexX:nx+velocity.x*.012,indexY:ny+velocity.y*.012}
    }else if(!hands.length){
      filtered=undefined;rawLast=undefined;velocity={x:0,y:0};speed=0
    }
    if(cast){
      elapsed+=dt
      if(elapsed<2.35)return {mode,anchor,armed,center,ink,cast,tip,speed,velocity,ritual}
      cast=false;ink=[];change('tree')
    }
    if(!tip && hands.length)latched=false
    if(tip && !latched && (mode==='idle'||mode==='tree')){
      const p={x:tip.indexX,y:tip.indexY}
      const last=ink[ink.length-1]
      const dist=last?Math.hypot(p.x-last.x,p.y-last.y):0
      if(dist>tip.size*5)ink=[]
      if(!ink.length){
        ink.push(p);still=0
      }else if(dist>Math.max(1.7,tip.size*.016)){
        const steps=Math.min(18,Math.max(1,Math.ceil(dist/Math.max(3,tip.size*.033))))
        for(let j=1;j<=steps;j++){
          const k=j/steps
          ink.push({x:last.x+(p.x-last.x)*k,y:last.y+(p.y-last.y)*k})
        }
        still=0
      }else still+=dt
      gap=0
      if(ink.length>420)ink.splice(0,ink.length-420)
      if(ink.length>=8){
        const min=Math.max(62,tip.size*.82)
        // Ignore a lead-in stroke while the user raises the finger.
        for(let i=0;i<=ink.length-8;i+=2){
          const stroke=ink.slice(i)
          if(isS(stroke,min)){
            const xs=stroke.map(p=>p.x),ys=stroke.map(p=>p.y)
            const bottom=Math.max(...ys)
            if(still<.1 && Math.abs(p.x-stroke[0].x)<.8*(Math.max(...xs)-Math.min(...xs)))continue
            ink=sample(stroke)
            center={x:(Math.max(...xs)+Math.min(...xs))/2,y:bottom,size:Math.max(tip.size*2.4,(bottom-Math.min(...ys))*1.26)}
            change('tree');cast=true;latched=true;drawing=false;elapsed=0
            return {mode,anchor,armed,center,ink,cast,tip,speed,velocity,ritual}
          }
        }
      }
      if(still>1.45)ink=[p]
    }else{
      gap+=dt
      if(gap>.42 || hands.length>1){
        ink=[]
        drawing=false
      }
    }
    const prev=anchor
    const score=(h:Hand)=>prev?Math.hypot(h.x-prev.x,h.y-prev.y)+(h.id===prev.id?0:prev.size*.65):h.open?-h.size:0
    const hand=hands.slice().sort((a,b)=>score(a)-score(b))[0]
    if(!hand || (prev && score(hand)>prev.size*2.5 && lost<.32)){
      lost+=dt
      hold=close=second=magicTime=relaxed=0
      if(lost>.28){anchor=undefined;latched=false}
      if(lost>.55 && mode==='tree'){mode='fade';ritual={type:'dismiss',time:0,duration:1.02}}
      else if(lost>.55 && mode!=='idle' && mode!=='fade')change('idle')
      return {mode,anchor,armed,center,ink,cast,tip,speed,velocity,ritual}
    }
    lost=0
    const blend=prev?1-Math.exp(-dt*(score(hand)>hand.size*.15?27:14)):1
    const smooth=(v:number,b=v)=>b+blend*(v-b)
    anchor={...hand,x:smooth(hand.x,prev?.x),y:smooth(hand.y,prev?.y),size:smooth(hand.size,prev?.size),
      tilt:smooth(Math.max(-1.4,Math.min(1.4,hand.tilt)),prev?.tilt)}
    if(mode==='fade')return {mode,anchor,armed,center,ink,cast,tip,speed,velocity,ritual}
    const other=hands.find(h=>h!==hand && Math.hypot(h.x-hand.x,h.y-hand.y)>hand.size*.85)
    const heart=other && Math.hypot(hand.indexX-other.indexX,hand.indexY-other.indexY)<hand.size*.7 &&
      Math.hypot(hand.thumbX-other.thumbX,hand.thumbY-other.thumbY)<hand.size*.78 &&
      hand.indexY<hand.thumbY-hand.size*.22 && other.indexY<other.thumbY-other.size*.22
    if(heart && other){
      const cx=(hand.indexX+other.indexX+hand.thumbX+other.thumbX)/4
      const cy=(hand.indexY+other.indexY+hand.thumbY+other.thumbY)/4
      const base=mode==='heart'?center:undefined
      center={x:smooth(cx,base?.x),y:smooth(cy,base?.y),size:smooth((hand.size+other.size)/2,base?.size)}
    }
    relaxed=!other?.open?relaxed+dt:0
    if(relaxed>.18 && mode!=='idle')armed=true
    if(mode==='aurora'||mode==='heart'){
      const same=mode==='aurora'?hand.victory:heart
      release=same?0:release+dt
      if(release>.28)change('tree')
    }else if(delay<=0){
      const spell=heart?'heart':hand.victory && hands.length===1?'aurora':''
      magicTime=spell?(candidate===spell?magicTime:0)+dt:0
      candidate=spell
      close=!spell && hand.fist?close+dt:0
      hold=!spell && hand.open?hold+dt:0
      second=!spell && other?.open && hand.open && armed?second+dt:0
      if(magicTime>=.45)change(heart?'heart':'aurora')
      else if(mode==='idle' && hold>=.15){change('tree');ritual={type:'summon',time:0,duration:1.55}}
      else if(mode==='dust' && close>=.23)change('idle')
      else if(mode==='tree' && close>=.23){change('fade');ink=[];ritual={type:'dismiss',time:0,duration:1.02};close=0}
      else if(mode!=='idle' && second>=.24)change(mode==='tree'?'dust':'tree')
    }
    return {mode,anchor,armed,center,ink,cast,tip,speed,velocity,ritual}
  }
}

export type Tip={x:number,y:number}
export function sample(path:Tip[],n=81){
  const lengths=[0]
  for(let i=1;i<path.length;i++){
    lengths.push(lengths[i-1]+Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y))
  }
  let i=1
  return Array.from({length:n},(_,j)=>{
    const d=lengths[lengths.length-1]*j/(n-1)
    while(i<path.length-1 && lengths[i]<d)i++
    const a=path[i-1],b=path[i]??a,k=(d-lengths[i-1])/(lengths[i]-lengths[i-1]||1)
    return {x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k}
  })
}

// Compare the two bends in drawing order. Mirroring and writing upwards are both allowed.
export function isS(path:Tip[],min:number){
  if(path.length<8)return false
  const xs=path.map(p=>p.x),ys=path.map(p=>p.y)
  const w=Math.max(...xs)-Math.min(...xs),h=Math.max(...ys)-Math.min(...ys)
  if(h<min || w<min*.4 || w/h<.25 || w/h>1.7)return false
  const points=sample(path,41)
  const first=points[0],end=points[40]
  const dx=Math.sign(first.x-end.x),dy=Math.sign(end.y-first.y)
  if(Math.abs(end.y-first.y)<.65*h || Math.abs(end.x-first.x)<.41*w)return false
  const u=points.map(p=>dx*(p.x-first.x)/w)
  const v=points.map(p=>dy*(p.y-first.y)/h)
  const left=Math.min(...u.slice(3,19)),right=Math.max(...u.slice(22,38))
  const a=u.indexOf(left,3),b=u.indexOf(right,22)
  if(left>-.58 || right-left<.78 || right-u[40]<.58 || v[b]-v[a]<.08)return false
  if(v[a]<-.22 || v[b]>v[40]+.22 || v[a]>.49 || v[b]<.38)return false
  let error=0
  for(let i=1;i<=40;i++){
    error+=Math.max(0,(u[i]-u[i-1])*(i<=a||i>b?1:-1))
    if(i>a && i<=b)error+=Math.max(0,v[i-1]-v[i])
  }
  // Reject angular zigzags with two sharp corners.
  return error<.52 && v[a+3]-v[a-3]>.075 && v[b+3]-v[b-3]>.075
}
