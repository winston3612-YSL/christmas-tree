import type {Spell} from '../input/gestureMapper'
import type {SceneMode} from '../state'

export const sequence=['wake','rotate','wish','meteor','santa','grab','open','snap','scatter','swipe','heart','fire','end'] as const
export type Step=typeof sequence[number]
export type Phase=''|'grab'|'open'|'card'|'printed'

export function story(){
  let index=0, origin=0, focus=0
  const current=()=>sequence[index]
  function seek(n:number,angle:number,photo:number){
    index=Math.min(sequence.length-1,Math.max(0,n))
    origin=angle
    focus=photo
  }
  function update(angle:number,mode:SceneMode,photo:number,active:Spell|null,phase:Phase,finished:Spell|null){
    const id=current()
    if(active){
      if(active==='santa' && (id==='santa'||id==='grab'||id==='open')){
        if(phase==='grab') index=5
        if(phase==='open'||phase==='card') index=6
      }
      return
    }
    if(id==='grab'||id==='open'){
      seek(finished==='santa'?7:4,angle,photo)
      return
    }
    if(id==='swipe' && mode==='TREE'){
      seek(8,angle,photo)
      return
    }
    if(finished===id || (id==='rotate' && Math.abs(angle-origin)>.32) ||
        (id==='scatter' && mode==='SCATTER') ||
        (id==='swipe' && mode==='FOCUS' && photo!==focus)){
      seek(index+1,angle,photo)
    }
  }
  return {seek,update,current,get index(){return index},get origin(){return origin}}
}
