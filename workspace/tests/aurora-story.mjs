import {story} from '../previews/aurora/src/ui/story.ts'
import assert from 'node:assert/strict'
const s=story()
let theta=.35, mode='TREE', photo=0
function check(expected,key=null,phase='',done=null){
 s.update(theta,mode,photo,key,phase,done)
 assert.equal(s.current(),expected)
}
check('wake','wake')
check('wake') // dismissed
check('wake','fire')
check('wake',null,'','fire')
check('rotate',null,'','wake')
theta+=.1
check('rotate')
theta+=.35
check('wish')
check('wish','wish','card')
check('meteor',null,'','wish')
check('santa',null,'','meteor')
check('grab','santa','grab')
check('open','santa','open')
check('santa') // cancelled before opening
check('grab','santa','grab')
check('open','santa','open')
check('open','santa','card')
check('snap',null,'','santa')
check('snap','snap')
check('snap')
check('snap','snap','printed')
check('scatter',null,'','snap')
mode='SCATTER'
check('swipe')
mode='TREE'
check('scatter')
mode='SCATTER'
check('swipe')
mode='FOCUS'
check('swipe')
photo++
check('heart')
check('fire',null,'','heart')
check('fire','fire')
check('fire')
check('end',null,'','fire')
s.seek(0,theta,photo)
check('wake')
console.log('12 steps, cancellation, recovery, replay passed')
