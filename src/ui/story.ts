import type {Spell} from '../input/gestureMapper'
import type {SceneMode} from '../state'

// Keep the cue order aligned with the gestures used in the live demonstration.
export const sequence=['scatter','return','meteor','santa','grab','open','snap','scatter','heart','end'] as const
export type Step=typeof sequence[number]
export type Phase=''|'grab'|'open'|'card'|'printed'

export function story(){
  let index=0, focus=0
  const current=()=>sequence[index]
  function seek(n:number,_angle:number,photo:number){
    index=Math.min(sequence.length-1,Math.max(0,n))
    focus=photo
  }
  function update(_angle:number,mode:SceneMode,photo:number,active:Spell|null,phase:Phase,finished:Spell|null){
    const id=current()
    if(active){
      if(active==='santa' && (id==='santa'||id==='grab'||id==='open')){
        if(phase==='grab') index=4
        if(phase==='open'||phase==='card') index=5
      }
      return
    }
    if(id==='grab'||id==='open'){
      seek(finished==='santa'?6:3,_angle,photo)
      return
    }
    if(finished===id ||
       (id==='scatter' && mode==='SCATTER') ||
       (id==='return' && mode==='TREE') ||
       (id==='heart' && mode==='FOCUS' && photo!==focus)){
      seek(index+1,_angle,photo)
    }
  }
  return {seek,update,current,get index(){return index}}
}
