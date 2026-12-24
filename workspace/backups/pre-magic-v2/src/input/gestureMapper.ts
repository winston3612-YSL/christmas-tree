import type { HandFrame } from './mediapipeHands'
import type { OrbitState } from './mouseFallback'
import { getState, setFocusIndex, setGestureLabel, setMode } from '../state'

export type Spell = 'fire' | 'meteor' | 'heart' | 'santa' | 'wish' | 'snap'
type Pose = 'victory' | 'point' | 'open' | 'fist' | 'pinch' | 'tracking'

export function classify(hand: HandFrame, previous: Pose = 'tracking') {
  const lm = hand.landmarks
  const distance = (a: number, b: number) =>
    Math.hypot((lm[a].x - lm[b].x) * hand.aspect, lm[a].y - lm[b].y)
  // Compare fingertip reach to the user's palm, independent of camera distance and roll.
  const scale = Math.max(0.001, distance(0, 9), distance(5, 17))
  const reach = [8, 12, 16, 20].map(tip => (distance(0, tip) - distance(0, tip - 2)) / scale)
  const gap = distance(4, 8) / scale
  let pose: Pose = 'tracking'
  if (reach[0] > .2 && reach[1] > .2 && reach[2] < .08 && reach[3] < .08 && distance(8,12) > .38 * scale) {
    pose = 'victory'
  } else if (reach[0] > 0.18 && reach.slice(1).every(v => v < 0.1) && gap > 0.48) {
    pose = 'point'
  } else if (reach.filter(v => v < 0.03).length >= 3 && distance(0, 8) < 1.28 * scale) {
    pose = 'fist'
  } else if (gap < (previous === 'pinch' ? 0.48 : 0.32)) {
    pose = 'pinch'
  } else if (reach.filter(v => v > 0.16).length >= 3) {
    // A flat palm can steer the intact tree. Spreading the fingers adds a burst.
    const spread = distance(8, 20) / Math.max(.001, distance(5, 17))
    if (spread > (previous === 'open' ? 1.16 : 1.32)) pose = 'open'
  }
  return { pose, gap, scale, flat: reach.filter(v => v > .15).length >= 3 }
}

function pairSpell(a: HandFrame, b: HandFrame): Spell | null {
  const A = a.landmarks, B = b.landmarks
  const span = (classify(a,'tracking').scale + classify(b,'tracking').scale) / 2
  const gap = (i:number) => Math.hypot((A[i].x-B[i].x)*a.aspect,A[i].y-B[i].y)/span
  const upright = [A,B].every(h => h[0].y-h[12].y > span*.85)
  if (upright && gap(12)<.8 && gap(8)<.74 && gap(9)<.95 && gap(0)<1.55) return 'wish'
  const arch = [A,B].every(h => h[4].y-h[8].y > .28*span && h[8].y-h[6].y > -.6*span)
  if (arch && gap(8)<.76 && gap(4)<.76 && gap(0)>1.12 && gap(5)>.8) return 'heart'
  return null
}

export function createGestureMapper(cast: (s:Spell)=>void = ()=>{}) {
  let time=0, cooldown=0, locked:Spell|null=null, released=0
  let candidate:Spell|null=null, duration=0
  let waveHand='', extreme=0, sign=0, swings=0, since=0
  const history:{y:number,x:number,t:number}[]=[]
  let motionHand='', stroke='', lastPinch=-1
  const fire = (key:Spell) => {
    locked=key
    released=0
    cooldown=time+1.3
    cast(key)
  }

  let pose: Pose = 'tracking'
  let held = 0
  let triggered = false
  let smoothX = 0.5
  let smoothY = 0.5
  let missing = 1
  let pinchStart = 0
  let pinchHand = ''
  let turned = false
  let anchorX = 0
  let anchorY = 0
  let dragging = false
  let direction = ''
  let feedback = 0
  let previousHand = ''

  function rotate(orbit: OrbitState, dt: number) {
    const dx = smoothX - anchorX
    const dy = smoothY - anchorY
    feedback -= dt
    // Accumulate small movements across frames, ignoring camera noise at rest.
    if (!dragging && (Math.abs(dx) > 0.014 || Math.abs(dy) > 0.028)) dragging = true
    if (!dragging) return
    const horizontal = Math.abs(dx) > 0.004
    const vertical = Math.abs(dy) > 0.012
    if (horizontal) {
      orbit.theta -= dx * 8
      anchorX = smoothX
    }
    if (vertical) {
      orbit.phi = Math.min(Math.PI - 0.35, Math.max(0.35, orbit.phi - dy * 2.6))
      anchorY = smoothY
    }
    if (horizontal || vertical) {
      direction = horizontal && Math.abs(dx) * 3 >= Math.abs(dy)
        ? (dx > 0 ? '向右旋转 →' : '← 向左旋转')
        : (dy > 0 ? '向下旋转 ↓' : '向上旋转 ↑')
      feedback = 0.19
    }
  }

  const update = (hands: HandFrame[], orbit: OrbitState, dt: number) => {
    time+=dt
    const two = hands.length===2 ? pairSpell(hands[0],hands[1]) : null
    const first = hands.length ? classify(hands[0],pose) : null
    const special = two || (hands.length===1 && first?.pose==='victory' ? 'snap' : null)
    if (locked) {
      released = special===locked || (locked==='fire' && first?.pose==='fist') ? 0 : released+dt
      if (released>.28) locked=null
    }
    if (hands.length!==1 || !first?.flat || first.pose==='pinch') waveHand=''
    if (hands.length!==1) stroke=''
    if (candidate!==special) { candidate=special; duration=0 }
    if (special) {
      stroke=''
      pose='tracking'
      dragging=false
      previousHand=''
      duration+=dt
      const wait=special==='snap'?.78:.44
      const title=special==='snap'?'剪刀手拍照':special==='heart'?'爱意星河':'圣诞祈愿'
      if (duration>=wait && time>=cooldown && locked!==special) fire(special)
      setGestureLabel(locked===special ? title+' · 松手重试' : title+' '+Math.min(100,Math.floor(duration/wait*100))+'%')
      return
    }
    if (!hands.length) {
      missing += dt
      dragging = false
      if (missing < 0.1) return
      pose = 'tracking'
      held = 0
      triggered = false
      pinchHand = ''
      setGestureLabel(getState().cameraReady ? '请将手掌放入画面' : '摄像头未启用 · 可用鼠标')
      return
    }

    const { pose: next, gap } = first!
    const { landmarks: lm, handedness } = hands[0]
    // Use the palm rather than the fingertips so curling fingers won't drag the scene.
    const pointing = next === 'point'
    const x = pointing ? 1 - lm[8].x : 1 - (lm[0].x + lm[5].x + lm[9].x + lm[17].x) / 4
    const y = pointing ? lm[8].y : (lm[0].y + lm[5].y + lm[9].y + lm[17].y) / 4
    if (hands.length===1) {
      // Track a short vertical stroke independently of the hold-to-close timer.
      const contactY=(lm[4].y+lm[8].y)/2
      if (next==='pinch') lastPinch=time
      const toss=stroke==='pinch' && time-lastPinch<.16 && next!=='fist'
      const action=toss?'pinch':next
      if (action==='pinch' || action==='fist') {
        const down=action==='fist'
        // A rolling window allows the user to hold a fist before the flick.
        const height=down ? y : .6*lm[9].y+.4*contactY
        if (stroke!==action || motionHand!==handedness) history.length=0
        stroke=action
        motionHand=handedness
        history.push({y:height,x:lm[9].x,t:time})
        while(history.length && time-history[0].t>.38) history.shift()
        const key=down?'fire':'meteor'
        const fast=history.some(start=>{
          const travel=(height-start.y)*(down?1:-1)
          return travel>.14 && travel>Math.abs(lm[9].x-start.x)*1.15 && travel>(time-start.t)*.46
        })
        if (fast && time>=cooldown && locked!==key) {
          fire(key)
          stroke=''
          dragging=false
          previousHand=''
          return
        }
      } else stroke=''
      if (first?.flat && next!=='pinch') {
        // The fingertip average catches a wrist wave even when the palm stays put.
        const u=(lm[8].x+lm[12].x+lm[16].x)/3
        if (waveHand!==handedness || time-since>.7) {
          waveHand=handedness; extreme=u; sign=swings=0; since=time
        }
        const delta=u-extreme
        if (sign && delta*sign>0) extreme=u
        else if (Math.abs(delta)>.115) {
          sign=Math.sign(delta); extreme=u; since=time; swings++
          if (swings>=3 && time>=cooldown) {
            fire('santa')
            waveHand=''
            dragging=false
            previousHand=''
            return
          }
        }
      }
    }
    // Palm movement must never intercept the open-hand command.
    const canDrag = hands.length === 1 && (pointing || next === 'open' ||
      (next === 'tracking' && getState().mode !== 'FOCUS'))
    const reset = !canDrag || pointing !== (pose === 'point') || missing > 0 || previousHand !== handedness ||
      Math.hypot(x - smoothX, y - smoothY) > 0.32
    previousHand = canDrag ? handedness : ''
    missing = 0
    if (reset) {
      anchorX = smoothX = x
      anchorY = smoothY = y
      dragging = false
      feedback = 0
    } else {
      const alpha = 1 - Math.exp(-dt * 45)
      smoothX += (x - smoothX) * alpha
      smoothY += (y - smoothY) * alpha
      rotate(orbit, dt)
    }
    const changed = next !== pose
    if (changed) {
      pose = next
      held = 0
      triggered = false
    }
    const motion = dragging && feedback > 0 ? direction : ''

    if (waveHand && swings===2 && time-since<.55) {
      setGestureLabel('挥手 2 / 3 · 再挥一次')
      return
    }
    if (pointing) {
      setGestureLabel(motion || '食指旋转 · 左右移动')
      return
    }
    // Rotation updates the orbit only. Never skip the pose timer while moving.
    held += dt
    const both = hands.length > 1 && classify(hands[1], pose).pose === pose
    const prefix = both ? '双手' : ''
    if (pose === 'open' || pose === 'fist') {
      const open = pose === 'open'
      if (!triggered && held >= (both ? 0.13 : open ? 0.15 : 0.18)) {
        triggered = true
        setMode(open ? 'SCATTER' : 'TREE')
      }
      if (open) {
        const effect = getState().mode === 'SCATTER' ? '已炸开' : '准备炸开'
        setGestureLabel(motion ? effect + ' · ' + motion : prefix + '张掌 · ' + effect)
      } else {
        setGestureLabel(prefix + (getState().mode === 'TREE' ? '握拳 · 收回' : '握拳中…'))
      }
      return
    }

    if (pose === 'pinch') {
      if (getState().mode === 'TREE') {
        orbit.radius = Math.min(28, Math.max(6, orbit.radius + (0.22 - gap) * dt * 14))
        pinchHand = ''
        setGestureLabel('捏合 · 缩放')
        return
      }

      // Measure the pinch midpoint in the mirrored preview, relative to contact.
      const contact = 1 - (lm[4].x + lm[8].x) / 2
      if (changed || pinchHand !== handedness) {
        pinchStart = contact
        pinchHand = handedness
        turned = false
      }
      if (getState().mode === 'SCATTER') {
        if (held < 0.25) {
          setGestureLabel('捏住进入相册…')
          return
        }
        setMode('FOCUS')
      }
      const delta = contact - pinchStart
      const state = getState()
      if (!turned && held >= 0.08 && Math.abs(delta) >= 0.1 && state.photoCount > 1) {
        setFocusIndex(state.focusIndex + (delta < 0 ? 1 : -1))
        turned = true
      }
      const index = `${state.focusIndex + 1}/${state.photoCount}`
      setGestureLabel(index + (turned ? ' · 松开再捏' : ' · 捏住左右滑'))
      return
    }
    setGestureLabel(motion || (getState().mode === 'FOCUS' ? '捏住左右滑动换图' :
      getState().mode === 'SCATTER' ? '捏住进入相册' : '移动旋转 · 展指炸开'))
  }

  return { update, get rotating() { return dragging } }
}
