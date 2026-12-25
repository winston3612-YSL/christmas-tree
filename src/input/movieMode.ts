import type {HandFrame} from './mediapipeHands'
import {classify, pairSpell, type Spell} from './gestureMapper'
import {setMode, getState} from '../state'
import type {OrbitState} from './mouseFallback'

type Step = string
type MagicLike = {cast:(s:Spell)=>void; active:Spell|null; setMovieMode?:(v:boolean)=>void}
type CuesLike = {current:()=>Step; seek:(n:number)=>void}

/** Gesture choices are gated by the cue currently on screen. */
export function createMovieMode(cues:CuesLike, magic:MagicLike, orbit:OrbitState){
  let enabled=false, clock=0, stepClock=0, lastStep='', lastX=0, lastY=0
  let pointArmed=false
  let ringPoints:{x:number;y:number;t:number}[]=[]
  const resetTurn=()=>{ringPoints=[]}
  const start=()=>{enabled=true;clock=0;pointArmed=false;resetTurn();magic.setMovieMode?.(true);cues.seek(0)}
  const stop=()=>{enabled=false;magic.setMovieMode?.(false)}
  const pose=(h:HandFrame)=>classify(h).pose
  function update(hands:HandFrame[],dt:number){
    if(!enabled)return
    clock+=dt
    const step=cues.current()
    if(step!==lastStep){lastStep=step;stepClock=0;pointArmed=false;resetTurn()}
    stepClock+=dt
    const a=hands[0], b=hands[1]
    if(magic.active){pointArmed=false;resetTurn();return}
    if(step==='end'){if(clock>1.2)stop();return}
    // A fist is the universal return gesture. During the scatter cue it gathers
    // the orbiting prints back into the crystal tree.
    if(a && pose(a)==='fist'){
      if(getState().mode!=='TREE')setMode('TREE')
      pointArmed=false
      return
    }
    if(hands.length===1 && a && pose(a)==='point'){
      const x=1-a.landmarks[8].x, y=a.landmarks[8].y
      if(step==='meteor'){
        // Follow the fingertip through the camera image. A circle has a closed
        // path with sustained angular travel. A straight swipe cannot satisfy it.
        const last=ringPoints[ringPoints.length-1]
        if(!last || Math.hypot(x-last.x,y-last.y)>.012)ringPoints.push({x,y,t:clock})
        ringPoints=ringPoints.filter(p=>clock-p.t<2.1)
        if(ringPoints.length>=10){
          const cx=ringPoints.reduce((sum,p)=>sum+p.x,0)/ringPoints.length
          const cy=ringPoints.reduce((sum,p)=>sum+p.y,0)/ringPoints.length
          const radii=ringPoints.map(p=>Math.hypot(p.x-cx,p.y-cy))
          const radius=radii.reduce((sum,r)=>sum+r,0)/radii.length
          let travel=0,previous=Math.atan2(ringPoints[0].y-cy,ringPoints[0].x-cx)
          for(let i=1;i<ringPoints.length;i++){
            const next=Math.atan2(ringPoints[i].y-cy,ringPoints[i].x-cx)
            let delta=next-previous
            while(delta>Math.PI)delta-=Math.PI*2
            while(delta< -Math.PI)delta+=Math.PI*2
            travel+=delta;previous=next
          }
          const closure=Math.hypot(ringPoints[ringPoints.length-1].x-ringPoints[0].x,ringPoints[ringPoints.length-1].y-ringPoints[0].y)
          const spread=Math.max(...radii)-Math.min(...radii)
          if(radius>.045 && Math.abs(travel)>Math.PI*1.7 && closure<radius*.7 && spread<radius*1.25){
            magic.cast('meteor');resetTurn()
          }
        }
        return
      }
      // The orbit gesture keeps the requested pointing finger. Mostly
      // horizontal motion rotates the tree, while a drawn loop is reserved
      // for the meteor cue above.
      if(!pointArmed){lastX=x;lastY=y;pointArmed=true;return}
      const dx=x-lastX,dy=y-lastY
      if(Math.abs(dx)>.005 && Math.abs(dy)<Math.max(.024,Math.abs(dx)*.68))orbit.theta-=dx*8
      lastX=x;lastY=y
      return
    }
    pointArmed=false
    if(step==='meteor')resetTurn()
    if(step==='santa' && hands.length===2 && pose(a)==='victory' && pose(b)==='victory'){
      if(stepClock>.48)magic.cast('santa')
      return
    }
    // The gift interaction is handled by the active Santa workshop.
    if(step==='grab'||step==='open')return
    if(step==='snap' && a && pose(a)==='victory'){
      if(stepClock>.78)magic.cast('snap')
      return
    }
    if(step==='scatter' && a && pose(a)==='open'){
      if(getState().mode!=='SCATTER')setMode('SCATTER')
      return
    }
    if(step==='heart' && hands.length===2 && pairSpell(a,b)==='heart'){
      magic.cast('heart');return
    }
    if(!hands.length){pointArmed=false;resetTurn()}
  }
  return {start,stop,update,get active(){return enabled},get progress(){return 0}}
}
