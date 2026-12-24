import type { HandFrame } from './mediapipeHands'
import type { OrbitState } from './mouseFallback'
import { getState, setFocusIndex, setGestureLabel, setMode } from '../state'

export type Spell = 'wake' | 'fire' | 'meteor' | 'heart' | 'santa' | 'wish' | 'snap'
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
  return { pose, gap, scale, folded:reach.filter(v=>v<.09).length>=3, flat: reach.filter(v => v > .15).length >= 3 }
}

export function pairSpell(a: HandFrame, b: HandFrame): Spell | null {
  const A = a.landmarks, B = b.landmarks
  const left=classify(a), right=classify(b)
  const span=(left.scale+right.scale)/2
  const gap=(i:number)=>Math.hypot((A[i].x-B[i].x)*a.aspect,A[i].y-B[i].y)/span
  // Match finger geometry first, then use the palm gap to separate commands.
  const palms=gap(9)
  if(left.pose==='victory' && right.pose==='victory') return 'santa'
  const arch=[A,B].every(h=>h[4].y-h[8].y>.28*span && h[8].y-h[6].y>-.6*span)
  if(arch && gap(8)<.76 && gap(4)<.76 && gap(0)>1.12 && gap(5)>.8) return 'heart'
  if(left.pose==='fist' && right.pose==='fist' && palms>1.75) return 'fire'
  if(left.gap<.4 && right.gap<.4 && !left.folded && !right.folded && palms>1.48) return 'meteor'
  const curled=[A,B].every(h=>[8,12,16,20].filter(i=>h[i].y>h[i-2].y-.24*span).length>=2)
  if(palms<1.28 && gap(0)<2.28 && (gap(4)<1.3 || gap(8)<1.08) &&
     (curled || (left.folded && right.folded)) && !left.flat && !right.flat) return 'wish'
  return null
}

export function createGestureMapper(cast: (s:Spell)=>void = ()=>{}) {
  let time=0, cooldown=0, locked:Spell|null=null, released=0
  let wasMenu=false, blockPhoto=false, photoRelease=0
  let lift:{low:number,high:number,time:number}|null=null
  let fists:{low:number,high:number}|null=null
  let lastLift=-1, lastFists=-1
  let stillV:{x:number,y:number}|null=null
  let claspEvidence=0
  let candidate:Spell|null=null, duration=0
  let waveHand=false, extreme=0, sign=0, swings=0, since=0, lastWave=-1
  let lastMatch=-1, lastStroke=-1, lastPair=-1
  const names:Record<Spell,string>={wake:'双手上托',snap:'剪刀手拍照',heart:'爱意星河',wish:'圣诞祈愿',meteor:'流星许愿',fire:'烟花盛典',santa:'圣诞奇遇'}
  const history:{y:number,x:number,t:number,palm:number}[]=[]
  let stroke=''
  const fire = (key:Spell) => {
    lift=fists=null
    locked=key
    released=0
    cooldown=time+.75
    history.length=0
    stroke=''
    waveHand=false
    dragging=false
    previousHand=''
    candidate=null
    duration=0
    cast(key)
  }

  let progress:{key:Spell|'scatter'|'swipe',value:number}|null=null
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

  function clearControl(){
    pose='tracking'
    held=0
    triggered=dragging=false
    previousHand=pinchHand=''
    feedback=0
    missing=1
  }
  // Let the user release a pose during the animation without arming another action.
  function observeRelease(hands:HandFrame[],dt:number){
    if(!locked)return
    const a=hands[0] && classify(hands[0])
    const same=(hands.length===2 && pairSpell(hands[0],hands[1])===locked) ||
      (locked==='snap' && a?.pose==='victory') || (locked==='fire' && a?.pose==='fist') ||
      (locked==='wake' && hands.length===2 && a?.flat)
    released=same?0:released+dt
    if(released>.3){locked=null;cooldown=0}
  }
  function reset(){
    progress=null
    clearControl()
    history.length=0
    stroke=''
    waveHand=false
    candidate=null
    duration=claspEvidence=0
    lift=fists=stillV=null
    lastPair=lastMatch=lastStroke=lastWave=-1
  }
  const update = (hands: HandFrame[], orbit: OrbitState, dt: number, spellsOnly=false) => {
    if(wasMenu!==spellsOnly){reset();wasMenu=spellsOnly}
    time+=dt
    progress=null
    const pair=hands.length===2
    const two=pair?pairSpell(hands[0],hands[1]):null
    const first=hands.length?classify(hands[0],pose):null
    const second=pair?classify(hands[1]):null
    if(pair) lastPair=time
    if(pair && (first?.pose==='victory'||second?.pose==='victory')){
      blockPhoto=true
      photoRelease=0
    }
    if(blockPhoto){
      photoRelease=first?.pose==='victory'||second?.pose==='victory'?0:photoRelease+dt
      if(photoRelease>.28) blockPhoto=false
    }
    // After a spell, require a release. A disappearing second hand is not a new command.
    if(locked){
      const same=two===locked || (locked==='snap' && first?.pose==='victory') ||
        (locked==='fire' && first?.pose==='fist') || (locked==='wake' && pair && first?.flat)
      released=same?0:released+dt
      if(released<.28 || time<cooldown){
        clearControl()
        setGestureLabel('请先放松双手')
        return
      }
      locked=null
    }
    const singleV=!pair && first?.pose==='victory'
    if(!singleV) stillV=null
    if(singleV && !blockPhoto && time-lastPair>.32){
      const palm=hands[0].landmarks[9]
      if(!stillV || Math.hypot(palm.x-stillV.x,palm.y-stillV.y)>.075){
        stillV={x:palm.x,y:palm.y}
        duration=0
      }
    }
    const claspOccluded=candidate==='wish' && claspEvidence>=.15 && hands.length===1 &&
      first?.folded && time-lastPair<.32
    const special=two || (claspOccluded?'wish':null) || (stillV?'snap':null)
    if(time-lastWave>.22 || pair) waveHand=false
    if(time-lastStroke>.2 || pair) stroke=''
    if(time-lastLift>.12) lift=null
    if(time-lastFists>.12) fists=null
    if(pair){
      const [low,high]=hands.map(h=>(h.landmarks[9].y+h.landmarks[0].y)/2).sort((a,b)=>a-b)
      if(two==='fire'){
        lastFists=time
        if(!fists || high<fists.high) fists={low,high}
        if(duration>.09 && candidate==='fire' && Math.min(low-fists.low,high-fists.high)>.105){
          fire('fire');return
        }
      }else fists=null
      if(!two && first!.flat && second!.flat && first!.pose==='tracking' && second!.pose==='tracking'){
        lastLift=time
        if(!lift || time-lift.time>1.4 || low>lift.low) lift={low,high,time}
        const travel=Math.min(lift.low-low,lift.high-high)
        clearControl()
        candidate=null;duration=0
        if(travel>.125 && time-lift.time>.12){fire('wake');return}
        progress={key:'wake',value:Math.max(0,travel/.125)}
        setGestureLabel('并指上托 ↑ '+Math.max(0,Math.floor(travel/.125*100))+'%')
        return
      }
      if(two) lift=null
    }
    if(special){
      if(candidate!==special){candidate=special;duration=claspEvidence=0}
      if(two==='wish') claspEvidence+=dt
      lastMatch=time
      stroke=''
      waveHand=false
      clearControl()
      duration+=dt
      const wait=special==='snap'?.8:special==='fire'?.62:.48
      progress={key:special,value:duration/wait}
      const percent=Math.min(100,Math.round(duration/wait*100))
      if(duration>=wait && time>=cooldown && locked!==special) fire(special)
      setGestureLabel(names[special]+(locked===special?' · 请松手':' '+percent+'%'))
      return
    }
    // When hands overlap, MediaPipe can briefly drop one or both tracks.
    if(candidate && time-lastMatch<.20) return
    candidate=null
    duration=0
    const bothSpread=pair && first?.pose==='open' && second?.pose==='open' &&
      Math.abs(hands[0].landmarks[9].x-hands[1].landmarks[9].x)>.28
    if((pair && (!bothSpread || spellsOnly)) || (!pair && time-lastPair<.32) || (singleV && blockPhoto)){
      clearControl()
      setGestureLabel(singleV?'放下 V 再单手拍照':pair?'双手动作需一致':'请先放松双手')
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
    if (spellsOnly && hands.length===1) {
      // Arm from an initial pose and follow the palm through blur and release.
      const action=next==='pinch'?'pinch':next==='fist'?'fist':''
      if(action && (action===stroke || !stroke || time-lastStroke>.13)){
        if(stroke!==action) history.length=0
        stroke=action
        lastStroke=time
      }
      if(stroke){
        const down=stroke==='fist', palmY=(lm[0].y+lm[9].y)*.5
        const height=down?palmY:palmY*.65+.35*Math.min(lm[4].y,lm[8].y)
        const threshold=Math.min(.105,Math.max(.057,first!.scale*.41))
        while(history.length && time-history[0].t>.5) history.shift()
        const fast=history.some(start=>{
          const travel=(height-start.y)*(down?1:-1)
          return travel>threshold && travel>Math.abs(lm[9].x-start.x)*.88 &&
            travel>(time-start.t)*.24 && (down || palmY-start.palm<-.028)
        })
        if(action===stroke) history.push({y:height,x:lm[9].x,t:time,palm:palmY})
        const key=down?'fire':'meteor'
        if(fast && time>=cooldown && locked!==key){fire(key);return}
      }
      if(first!.flat && next!=='pinch' && !stroke){
        const u=(lm[8].x+lm[12].x+lm[16].x)/3
        lastWave=time
        if(!waveHand || time-since>.94 || Math.abs(u-extreme)>.48){
          waveHand=true;extreme=u;sign=swings=0;since=time
        }
        const delta=u-extreme
        if(sign && delta*sign>0) extreme=u
        else if(Math.abs(delta)>Math.max(.056,Math.min(.087,first!.scale*.36))){
          sign=Math.sign(delta);extreme=u;since=time;swings++
          if(swings>=3 && time>=cooldown){fire('santa');return}
        }
      }
    }
    if(spellsOnly){
      clearControl()
      const hint=hands.length===2?'已看到双手 · 保持姿势':next==='pinch'?'捏合 ↑ 上抛流星':next==='fist'?'握拳 ↓ 下挥烟花':
        waveHand && swings ? '挥手 '+swings+' / 3' : '已看到单手 · 可再抬起另一只手'
      setGestureLabel(hint)
      return
    }
    // Palm movement must never intercept the open-hand command.
    const canDrag = hands.length === 1 && (pointing || next === 'open' ||
      (next === 'tracking' && first!.flat && getState().mode !== 'FOCUS'))
    const resetDrag = !canDrag || pointing !== (pose === 'point') || missing > 0 || previousHand !== handedness ||
      Math.hypot(x - smoothX, y - smoothY) > 0.32
    previousHand = canDrag ? handedness : ''
    missing = 0
    if (resetDrag) {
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
        progress={key:'scatter',value:held/.15}
        const effect = getState().mode === 'SCATTER' ? '已炸开' : '准备炸开'
        setGestureLabel(motion ? effect + ' · ' + motion : prefix + '张掌 · ' + effect)
      } else {
        setGestureLabel(prefix + (getState().mode === 'TREE' ? '已收回 · 松手继续' : '握拳中…'))
      }
      return
    }

    if (pose === 'pinch') {
      if (getState().mode === 'TREE') {
        orbit.radius = Math.min(28, Math.max(6, orbit.radius + (0.22 - gap) * dt * 14))
        pinchHand = ''
        setGestureLabel('单手捏合 · 缩放')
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
      progress={key:'swipe',value:Math.abs(delta)/.1}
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

  return { update, reset, observeRelease, get progress(){return progress}, get rotating() { return dragging } }
}
