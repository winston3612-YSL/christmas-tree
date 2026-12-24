import type { HandFrame } from './mediapipeHands'
import type { OrbitState } from './mouseFallback'
import { getState, setFocusIndex, setGestureLabel, setMode } from '../state'

type Pose = 'point' | 'open' | 'fist' | 'pinch' | 'tracking'

function classify(hand: HandFrame, previous: Pose) {
  const lm = hand.landmarks
  const distance = (a: number, b: number) =>
    Math.hypot((lm[a].x - lm[b].x) * hand.aspect, lm[a].y - lm[b].y)
  // Compare fingertip reach to the user's palm, independent of camera distance and roll.
  const scale = Math.max(0.001, distance(0, 9), distance(5, 17))
  const reach = [8, 12, 16, 20].map(tip => (distance(0, tip) - distance(0, tip - 2)) / scale)
  const gap = distance(4, 8) / scale
  let pose: Pose = 'tracking'
  if (reach[0] > 0.18 && reach.slice(1).every(v => v < 0.1) && gap > 0.48) {
    pose = 'point'
  } else if (reach.filter(v => v < 0.03).length >= 3 && distance(0, 8) < 1.28 * scale) {
    pose = 'fist'
  } else if (gap < (previous === 'pinch' ? 0.48 : 0.32)) {
    pose = 'pinch'
  } else if (reach.filter(v => v > 0.16).length >= 3) {
    pose = 'open'
  }
  return { pose, gap }
}

export function createGestureMapper() {
  let pose: Pose = 'tracking'
  let held = 0
  let triggered = false
  let smoothX = 0.5
  let smoothY = 0.5
  let missing = 1
  let swipeReady = false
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
    if (!hands.length) {
      missing += dt
      dragging = false
      if (missing < 0.1) return
      pose = 'tracking'
      held = 0
      triggered = false
      swipeReady = false
      setGestureLabel(getState().cameraReady ? '请将手掌放入画面' : '摄像头未启用 · 可用鼠标')
      return
    }

    const { pose: next, gap } = classify(hands[0], pose)
    const { landmarks: lm, handedness } = hands[0]
    // Use the palm rather than the fingertips so curling fingers won't drag the scene.
    const pointing = next === 'point'
    const x = pointing ? 1 - lm[8].x : 1 - (lm[0].x + lm[5].x + lm[9].x + lm[17].x) / 4
    const y = pointing ? lm[8].y : (lm[0].y + lm[5].y + lm[9].y + lm[17].y) / 4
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
    if (next !== pose) {
      pose = next
      held = 0
      triggered = false
    }
    if (dragging) {
      // Stay in rotation until the user releases the gesture, even when pausing.
      triggered = true
      swipeReady = false
      setGestureLabel(feedback > 0 ? direction : '旋转就绪 · 左右移动')
      return
    }
    if (pointing) {
      setGestureLabel('食指旋转 · 左右移动')
      return
    }
    held += dt
    const both = hands.length > 1 && classify(hands[1], pose).pose === pose
    const prefix = both ? '双手' : ''
    if (pose === 'open' || pose === 'fist') {
      const open = pose === 'open'
      if (!triggered && held >= (both ? 0.13 : open ? 0.22 : 0.18)) {
        triggered = true
        setMode(open ? 'SCATTER' : 'TREE')
      }
      setGestureLabel(prefix + (open ? (triggered ? '张掌 · 散开 / 旋转' : '张掌中…')
        : (triggered ? '握拳 · 收回' : '握拳中…')))
      return
    }

    if (pose === 'pinch') {
      orbit.radius = Math.min(28, Math.max(6, orbit.radius + (0.22 - gap) * dt * 14))
      if (!triggered && held >= 0.35 && getState().mode === 'SCATTER') {
        triggered = true
        swipeReady = false
        setMode('FOCUS')
      }
      setGestureLabel(getState().mode === 'FOCUS' ? '捏合 · 照片聚焦' : '捏合 · 缩放')
    } else {
      setGestureLabel(getState().mode === 'FOCUS' ? '左右移动 · 切换照片' : '左右移动 · 旋转')
    }

    if (getState().mode === 'FOCUS') {
      if (Math.abs(smoothX - 0.5) < 0.15) swipeReady = true
      if (swipeReady && Math.abs(smoothX - 0.5) > 0.26) {
        setFocusIndex(getState().focusIndex + (smoothX > 0.5 ? 1 : -1))
        swipeReady = false
      }
    } else {
      swipeReady = false
    }
  }

  return { update, get rotating() { return dragging } }
}
