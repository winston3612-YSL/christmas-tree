import {palm} from './palm.mjs'
import {stripTypeScriptTypes} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as state from '../previews/aurora/src/state.ts'
const source=stripTypeScriptTypes(readFileSync('previews/aurora/src/input/gestureMapper.ts','utf8')).replaceAll(/^import .*$/gm,'').replaceAll('export ','')
const create=Function('state','const {getState,setMode,setFocusIndex,setGestureLabel}=state;'+source+';return createGestureMapper')(state)
function hand(x,pose='open'){
  const landmarks=Array.from({length:21},()=>({x,y:.7}))
  landmarks[4]={x:x-.14,y:.58}
  for(let i=8;i<=20;i+=4){
    const u=x+(i-12)*.009
    landmarks[i-3]={x:u,y:.54}
    landmarks[i-2]={x:u,y:.49}
    landmarks[i]={x:pose==='open'?x+(i-12)*.017:u,y:pose==='fist'||(pose==='point'&&i>8)?.59:.39}
  }
  return {landmarks,aspect:4/3,handedness:'Right'}
}
for(const fps of [24,30,60,120]){
  const mapper=create(),orbit={theta:0,phi:1,radius:12}
  const run=(x,p)=>mapper.update([hand(x,p)],orbit,1/fps)
  for(let i=0;i<fps*.25;i++)mapper.update([palm(i*.45/fps)],orbit,1/fps)
  assert.equal(state.getState().mode,'SCATTER','moving palm '+fps)
  assert.ok(orbit.theta>.55,'moving open palm must rotate')
  const angle = orbit.theta
  const burst = state.getState().explodeBurst
  for(let i=0;i<fps*.4;i++) mapper.update([palm(.11-i*.48/fps)],orbit,1/fps)
  assert.ok(orbit.theta<angle-1,'rotate back while scattered')
  assert.equal(state.getState().explodeBurst,burst)
  assert.match(state.getState().gestureLabel,/炸开.*旋转/)
  for(let i=0;i<fps*.55;i++)run(.6+.003*Math.sin(i))
  assert.equal(state.getState().mode,'SCATTER','move then hold '+fps)
  for(let i=0;i<fps*.3;i++)run(.6,'fist')
  assert.equal(state.getState().mode,'TREE')
  const start = orbit.theta
  for(let i=0;i<fps;i++){
    const closed=hand(.4+.18*i/fps)
    for (const j of [8,12,16,20]) closed.landmarks[j].x=.4+.18*i/fps+(j-12)*.005
    mapper.update([closed],orbit,1/fps)
  }
  assert.equal(state.getState().mode,'TREE','fingers together')
  assert.ok(orbit.theta>start+1)
  const beforePoint=orbit.theta
  for(let i=0;i<fps;i++)run(.6-.25*i/fps,'point')
  assert.ok(beforePoint-orbit.theta>1)
  for(let i=0;i<fps;i++)run(.35,'point')
  assert.equal(state.getState().mode,'TREE')
  for(let i=0;i<fps*.25;i++)run(.35)
  assert.equal(state.getState().mode,'SCATTER')
  state.setMode('TREE')
  console.log(fps,'fps passed')
}
const pair=create()
for(let i=0;i<6;i++)pair.update([hand(.3),hand(.7)],{},1/30)
assert.equal(state.getState().mode,'SCATTER')

for (const fps of [24,30,60,120]) {
  state.setPhotoCount(8)
  state.setFocusIndex(0)
  state.setMode('SCATTER')
  const mapper=create(), orbit={theta:0,phi:1,radius:12}
  const move=(x,seconds,pinched=true)=>{
    const frame=hand(x)
    if(pinched) frame.landmarks[4]={...frame.landmarks[8]}
    else for(const j of [8,12,16,20]) frame.landmarks[j].x=x+(j-12)*.006
    for(let i=0;i<seconds*fps;i++) mapper.update([frame],orbit,1/fps)
  }
  move(.23,.4)
  assert.equal(state.getState().mode,'FOCUS')
  move(.26,.25)
  assert.equal(state.getState().focusIndex,0)
  move(.38,.2)
  assert.equal(state.getState().focusIndex,1,'left swipe from right edge')
  move(.57,.6)
  assert.equal(state.getState().focusIndex,1,'no repeats')
  move(.57,.2,false)
  move(.57,.15)
  move(.41,.2)
  assert.equal(state.getState().focusIndex,0,'right swipe')
  move(.41,.2,false)
  move(.41,.15)
  move(.27,.2)
  assert.equal(state.getState().focusIndex,7,'wrap')
  assert.equal(orbit.radius,12)
  assert.equal(orbit.theta,0)
  console.log(fps,'fps pinch navigation passed')
}
