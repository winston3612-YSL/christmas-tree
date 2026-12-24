import { HandLandmarker } from '@mediapipe/tasks-vision'
import type { HandFrame } from '../input/mediapipeHands'

export function createHandPreview(video: HTMLVideoElement) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  video.after(canvas)
  const ctx = canvas.getContext('2d')!
  let last: HandFrame[] | undefined

  return (hands: HandFrame[]) => {
    if (last === hands || (!hands.length && !last?.length)) return
    last = hands
    // Match the video intrinsic aspect ratio so CSS crops and mirrors both together.
    const w = video.videoWidth
    const h = video.videoHeight
    if (!w || !h) return
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    ctx.clearRect(0, 0, w, h)
    const unit = w / 232
    ctx.lineCap = 'round'
    for (const { landmarks: points, handedness } of hands) {
      const color = handedness === 'Left' ? '#73faff' : '#ffe18a'
      ctx.beginPath()
      for (const { start, end } of HandLandmarker.HAND_CONNECTIONS) {
        ctx.moveTo(points[start].x * w, points[start].y * h)
        ctx.lineTo(points[end].x * w, points[end].y * h)
      }
      ctx.strokeStyle = '#081529aa'
      ctx.lineWidth = 3 * unit
      ctx.stroke()
      ctx.strokeStyle = color
      ctx.lineWidth = 1.55 * unit
      ctx.stroke()
      points.forEach(({ x, y }, i) => {
        const tip = i > 0 && i % 4 === 0
        ctx.beginPath()
        ctx.arc(x * w, y * h, (tip ? 3 : 1.9) * unit, 0, Math.PI * 2)
        ctx.fillStyle = tip ? color : '#fff'
        ctx.fill()
        ctx.strokeStyle = '#07152b'
        ctx.lineWidth = 0.7 * unit
        ctx.stroke()
      })
    }
  }
}
