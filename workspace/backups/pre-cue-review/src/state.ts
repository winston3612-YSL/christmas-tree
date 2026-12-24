export type SceneMode = 'TREE' | 'SCATTER' | 'FOCUS'

export type AppState = {
  mode: SceneMode
  focusIndex: number
  photoCount: number
  gestureLabel: string
  cameraReady: boolean
  bgmOn: boolean
  explodeBurst: number
}

type Listener = (state: AppState) => void

const state: AppState = {
  mode: 'TREE',
  focusIndex: 0,
  photoCount: 0,
  gestureLabel: '等待手势…',
  cameraReady: false,
  bgmOn: false,
  explodeBurst: 0,
}

const listeners = new Set<Listener>()

export function getState(): AppState {
  return state
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener)
  listener(state)
  return () => listeners.delete(listener)
}

function notify() {
  for (const listener of listeners) listener(state)
}

export function setMode(mode: SceneMode) {
  if (state.mode === mode) return
  if (mode === 'SCATTER' && state.mode === 'TREE') {
    state.explodeBurst = performance.now()
  }
  state.mode = mode
  notify()
}

export function setFocusIndex(index: number) {
  if (state.photoCount <= 0) return
  const next = ((index % state.photoCount) + state.photoCount) % state.photoCount
  state.focusIndex = next
  if (state.mode !== 'FOCUS') state.mode = 'FOCUS'
  notify()
}

export function setPhotoCount(count: number) {
  state.photoCount = count
  if (state.focusIndex >= count) state.focusIndex = Math.max(0, count - 1)
  notify()
}

export function setGestureLabel(label: string) {
  if (state.gestureLabel === label) return
  state.gestureLabel = label
  notify()
}

export function setCameraReady(ready: boolean) {
  state.cameraReady = ready
  notify()
}

export function setBgmOn(on: boolean) {
  state.bgmOn = on
  notify()
}

export function cycleMode() {
  if (state.mode === 'TREE') setMode('SCATTER')
  else if (state.mode === 'SCATTER') setMode('TREE')
  else setMode('SCATTER')
}
