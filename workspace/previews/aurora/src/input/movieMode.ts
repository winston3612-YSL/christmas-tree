import type {HandFrame} from './mediapipeHands'
import {classify, pairSpell, type Spell} from './gestureMapper'
import {setFocusIndex, setMode, getState} from '../state'
import type {OrbitState} from './mouseFallback'

type Step = string
type MagicLike = {cast:(s:Spell)=>void; active:Spell|null; setMovieMode?:(v:boolean)=>void}
type CuesLike = {current:()=>Step; seek:(n:number)=>void}

/**
 * The rehearsal controller deliberately listens only to the gesture belonging
 * to the card currently shown. This prevents a pose from jumping over a scene.
 */
export function createMovieMode(cues:CuesLike, magic:MagicLike, orbit:OrbitState){
  let enabled=false, clock=0, stepClock=0, lastStep='', lastX=0, lastY=0, armed=false
  let waveX=0, waveSign=0, waves=0, waveAt=0
  let pinchX=0, pinchMoved=false, wakeLow=0, wakeHigh=0
  const start=()=>{enabled=true; clock=0; armed=false; waves=0; magic.setMovieMode?.(true); cues.seek(0)}
  const stop=()=>{enabled=false; magic.setMovieMode?.(false)}
  const pose=(h:HandFrame)=>classify(h).pose
  function update(hands:HandFrame[],dt:number){
    if(!enabled)return
    clock+=dt
    const step=cues.current()
    if(step!==lastStep){lastStep=step;stepClock=0;armed=false;waves=0}
    stepClock+=dt
    const a=hands[0], b=hands[1]
    if(magic.active){ armed=false; return }
    if(step==='end'){ if(clock>1.2) stop(); return }
    if(step==='wake' && hands.length===2 && classify(a).flat && classify(b).flat){
      const y0=(a.landmarks[0].y+a.landmarks[9].y)/2
      const y1=(b.landmarks[0].y+b.landmarks[9].y)/2
      if(!armed){wakeLow=Math.max(y0,y1);wakeHigh=wakeLow;armed=true}
      wakeHigh=Math.min(wakeHigh,Math.max(y0,y1))
      if(wakeLow-wakeHigh>.12){magic.cast('wake');armed=false}
      return
    }
    if(step==='rotate' && a && pose(a)==='point'){
      const x=1-a.landmarks[8].x
      if(!armed){lastX=x;armed=true}
      const dx=x-lastX
      if(Math.abs(dx)>.008){orbit.theta-=dx*8;lastX=x}
      return
    }
    if(step==='wish' && hands.length===2 && pairSpell(a,b)==='wish'){magic.cast('wish');return}
    if(step==='meteor' && a && pose(a)==='pinch'){
      const y=a.landmarks[9].y
      if(!armed){lastY=y;armed=true}
      if(lastY-y>.10){magic.cast('meteor');armed=false}
      lastY=y; return
    }
    if(step==='santa' && a && pose(a)==='open'){
      const x=1-a.landmarks[9].x
      if(!armed || clock-waveAt>.9){armed=true;waveX=x;waveSign=0;waves=0}
      const dx=x-waveX
      if(waveSign && dx*waveSign>0)waveX=x
      else if(Math.abs(dx)>.055){waveSign=Math.sign(dx);waveX=x;waves++;waveAt=clock}
      if(waves>=3){magic.cast('santa');armed=false}
      return
    }
    if(step==='snap' && a && pose(a)==='victory'){
      if(stepClock>.78)magic.cast('snap')
      return
    }
    if(step==='scatter' && a && pose(a)==='open'){setMode('SCATTER');return}
    if(step==='swipe' && a && pose(a)==='pinch'){
      const x=1-(a.landmarks[4].x+a.landmarks[8].x)/2
      if(!armed){pinchX=x;armed=true;pinchMoved=false}
      if(!pinchMoved && Math.abs(x-pinchX)>.10){
        setFocusIndex(getState().focusIndex+(x>pinchX?1:-1));pinchMoved=true
      }
      return
    }
    if(step==='heart' && hands.length===2 && pairSpell(a,b)==='heart'){magic.cast('heart');return}
    if(step==='fire' && hands.length===2 && pose(a)==='fist' && pose(b)==='fist'){
      const y=Math.max(a.landmarks[9].y,b.landmarks[9].y)
      if(!armed){lastY=y;armed=true}
      if(y-lastY>.10){magic.cast('fire');armed=false}
      lastY=y
    }
    // A missing hand releases the arming latch, so the next scene starts cleanly.
    if(!hands.length){armed=false;waves=0}
  }
  return {start,stop,update,get active(){return enabled}}
}
