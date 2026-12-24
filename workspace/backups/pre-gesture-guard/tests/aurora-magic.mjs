import {stripTypeScriptTypes} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as state from '../previews/aurora/src/state.ts'
const source=stripTypeScriptTypes(readFileSync('previews/aurora/src/input/gestureMapper.ts','utf8')).replaceAll(/^import .*$/gm,'').replaceAll('export ','')
const create=Function('state','const {getState,setMode,setFocusIndex,setGestureLabel}=state;'+source+';return createGestureMapper')(state)
function hand(x,type,y=0){
 const landmarks=Array.from({length:21},()=>({x,y:.7+y}))
 landmarks[4]={x:x-.14,y:.58+y}
 for(let i=8;i<=20;i+=4){
   const u=x+(i-12)*.009
   landmarks[i-3]={x:u,y:.54+y}
   landmarks[i-2]={x:u,y:.49+y}
   landmarks[i]={x:x+(i-12)*.017,y:y+(type==='fist'||(type==='v'&&i>12)?.59:.39)}
 }
 if(type==='fist') for(let i=8;i<=20;i+=4)landmarks[i].x=x
 if(type==='pinch')landmarks[4]={...landmarks[8]}
 if(type==='heart'){
   landmarks[4]={x:.50,y:.58}
   landmarks[8]={x:.50,y:.44}
 }
 return {landmarks,aspect:4/3,handedness:x<.5?'Left':'Right'}
}
for(const fps of [24,30,60,120]){
 for(const key of ['snap','heart','wish','santa','fire','meteor','still']){
  const events=[], mapper=create(e=>events.push(e)),orbit={theta:0,phi:1,radius:12}
  for(let j=0;j<fps*2;j++){
    const t=j/fps
    const frames={
      snap:[hand(.6,'v')],
      heart:[hand(.32,'heart'),hand(.68,'heart')],
      wish:[hand(.46,'fist'),hand(.54,'fist')],
      santa:[hand(.7-.1*Math.cos(Math.min(3,t*4)*Math.PI))],
      fire:[hand(.55,'fist',Math.min(.23,Math.max(0,t-.73)*.98))],
      meteor:[hand(.55,t<.24?'pinch':'open',-Math.min(.19,t*.72))],
      still:[hand(.56,'fist')]
    }
    mapper.update(frames[key],orbit,1/fps)
  }
  assert.deepEqual(events,key==='still'?[]:[key],key+' '+fps)
 }
 console.log(fps,'fps all spells passed')
}
for(const fps of [15,24,30,60]){
 for(const [key,type] of [['santa','v'],['fire','fist'],['meteor','pinch'],['wish','fist']]){
  const events=[],mapper=create(k=>events.push(k))
  for(let i=0;i<fps*1.5;i++){
    const delta=key==='wish'?.075:.24
    const pair=[hand(.5-delta,type),hand(.5+delta,type)]
    if(i%6===4) pair.pop()
    mapper.update(pair,{theta:0,phi:1,radius:12},1/fps)
  }
  assert.deepEqual(events,[key],key+' interrupted pair '+fps)
 }
 for(const key of ['santa','fire','meteor']){
  const events=[],mapper=create(k=>events.push(k))
  for(let i=0;i<fps*1.6;i++){
    const t=i/fps
    const f=key==='santa'?hand(.5+.046*Math.cos(Math.min(3,t*3)*Math.PI)):
      hand(.55,key==='fire'?'fist':t<.17?'pinch':'open',(key==='fire'?1:-1)*Math.min(.10,t*.34))
    mapper.update(i%8===3?[]:[f],{theta:0,phi:1,radius:12},1/fps)
  }
  assert.deepEqual(events,[key],key+' small motion '+fps)
 }
 console.log(fps,'fps interrupted tracking passed')
}
// An upright pair should no longer cast the old prayer pose.
{
 const events=[],mapper=create(k=>events.push(k))
 const orbit={theta:0,phi:1,radius:12}
 for(let i=0;i<30;i++)mapper.update([hand(.46),hand(.54)],orbit,1/30)
 assert.deepEqual(events,[])
 for(let i=0;i<18;i++){
   const pair=[hand(.46,'fist'),hand(.54,'fist')]
   if(i>6)pair.pop()
   mapper.update(pair,orbit,1/30)
 }
 assert.deepEqual(events,['wish'])
 console.log('interlocking gesture and partial occlusion passed')
}
