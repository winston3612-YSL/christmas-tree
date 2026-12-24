import {
  FilesetResolver,
  HandLandmarker,
  type HandLandmarkerResult,
} from '@mediapipe/tasks-vision'

export type HandFrame = {
  aspect: number
  landmarks: { x: number; y: number; z: number }[]
  handedness: 'Left' | 'Right' | string
}

export type HandsController = {
  video: HTMLVideoElement
  start: () => Promise<boolean>
  stop: () => void
  detect: () => HandFrame[]
  ready: boolean
}

const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
const WASM_URL = '/mediapipe/wasm'

export function createHandsController(video: HTMLVideoElement): HandsController {
  let landmarker: HandLandmarker | null = null
  let ready = false
  let stream: MediaStream | null = null
  let lastVideoTime = -1
  let frames: HandFrame[] = []

  const start = async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 640, height: 480 },
        audio: false,
      })
      video.srcObject = stream
      await video.play()

      const vision = await FilesetResolver.forVisionTasks(WASM_URL)
      const createLandmarker = (delegate: 'GPU' | 'CPU') =>
        HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.48,
          minHandPresenceConfidence: 0.48,
          minTrackingConfidence: 0.45,
        })
      try {
        landmarker = await createLandmarker('GPU')
      } catch (gpuError) {
        console.info('GPU hand tracking unavailable, retrying on CPU:', gpuError)
        landmarker = await createLandmarker('CPU')
      }
      ready = true
      return true
    } catch (err) {
      console.warn('Hand tracking unavailable:', err)
      stop()
      ready = false
      return false
    }
  }

  const stop = () => {
    ready = false
    landmarker?.close()
    landmarker = null
    stream?.getTracks().forEach((t) => t.stop())
    stream = null
    video.srcObject = null
    frames = []
    lastVideoTime = -1
  }

  const detect = (): HandFrame[] => {
    if (!ready || !landmarker || video.readyState < 2) return []
    const now = performance.now()
    if (video.currentTime === lastVideoTime) {
      return frames
    }
    lastVideoTime = video.currentTime
    frames = mapResult(landmarker.detectForVideo(video, now), video.videoWidth / video.videoHeight)
    return frames
  }

  return {
    video,
    start,
    stop,
    detect,
    get ready() {
      return ready
    },
  }
}

function mapResult(result: HandLandmarkerResult, aspect: number): HandFrame[] {
  if (!result?.landmarks?.length) return []
  return result.landmarks.map((lm, i) => ({
    aspect,
    landmarks: lm,
    handedness: result.handednesses?.[i]?.[0]?.categoryName ?? 'Right',
  }))
}
