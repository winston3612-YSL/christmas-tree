import {
  getState,
  setBgmOn,
  setFocusIndex,
  setMode,
  subscribe,
  type SceneMode,
} from '../state'
import { createBgm } from './bgm'

function christmasCountdown() {
  const now = new Date()
  const year = now.getMonth() === 11 && now.getDate() > 25 ? now.getFullYear() + 1 : now.getFullYear()
  const target = new Date(year, 11, 25, 0, 0, 0)
  const diff = Math.max(0, target.getTime() - now.getTime())
  const days = Math.floor(diff / 86400000)
  const hours = Math.floor((diff % 86400000) / 3600000)
  const mins = Math.floor((diff % 3600000) / 60000)
  const secs = Math.floor((diff % 60000) / 1000)
  return { days, hours, mins, secs }
}

export type OverlayApi = {
  video: HTMLVideoElement
  setThumbnails: (urls: string[]) => void
  dispose: () => void
}

export function createOverlay(root: HTMLElement): OverlayApi {
  root.innerHTML = `
    <div class="hud">
      <header class="top-left">
        <h1>Merry Christmas</h1>
        <p class="subtitle">CELESTIAL WINTER SYMPHONY</p>
        <div class="countdown" id="countdown">--d --h --m --s</div>
      </header>

      <nav class="modes" id="modes">
        <button data-mode="TREE">TREE</button>
        <button data-mode="SCATTER">SCATTER</button>
        <button data-mode="FOCUS">FOCUS</button>
      </nav>

      <div class="bottom-left">
        <div class="cam-wrap">
          <div class="cam-view"><video id="cam" playsinline muted></video></div>
          <div class="cam-label" id="gesture-label">等待手势…</div>
        </div>
        <div class="hints">
          手势：食指左右旋转 · 原地张掌散开 · 握拳收回<br/>
          鼠标：拖拽旋转 · 滚轮缩放 · 空格切换 · 1/2/3 模式
        </div>
      </div>

      <div class="bottom-right">
        <div class="thumbs" id="thumbs"></div>
        <button class="bgm-btn" id="bgm-btn">♪ BGM OFF</button>
      </div>
    </div>
  `

  const countdownEl = root.querySelector('#countdown') as HTMLElement
  const gestureEl = root.querySelector('#gesture-label') as HTMLElement
  const modesEl = root.querySelector('#modes') as HTMLElement
  const thumbsEl = root.querySelector('#thumbs') as HTMLElement
  const bgmBtn = root.querySelector('#bgm-btn') as HTMLButtonElement
  const video = root.querySelector('#cam') as HTMLVideoElement

  const bgm = createBgm()

  const timer = window.setInterval(() => {
    const c = christmasCountdown()
    countdownEl.textContent = `${c.days}d ${String(c.hours).padStart(2, '0')}h ${String(c.mins).padStart(2, '0')}m ${String(c.secs).padStart(2, '0')}s`
  }, 250)

  modesEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('button[data-mode]') as HTMLButtonElement | null
    if (!btn) return
    setMode(btn.dataset.mode as SceneMode)
  })

  thumbsEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('button[data-index]') as HTMLButtonElement | null
    if (!btn) return
    setFocusIndex(Number(btn.dataset.index))
  })

  bgmBtn.addEventListener('click', async () => {
    const next = !getState().bgmOn
    if (next) {
      try {
        await bgm.play()
        setBgmOn(true)
      } catch {
        setBgmOn(false)
      }
    } else {
      bgm.stop()
      setBgmOn(false)
    }
  })

  const unsub = subscribe((state) => {
    gestureEl.textContent = state.gestureLabel
    for (const btn of modesEl.querySelectorAll('button')) {
      btn.classList.toggle('active', btn.getAttribute('data-mode') === state.mode)
    }
    for (const btn of thumbsEl.querySelectorAll('button')) {
      const idx = Number(btn.getAttribute('data-index'))
      btn.classList.toggle('active', state.mode === 'FOCUS' && idx === state.focusIndex)
    }
    bgmBtn.textContent = state.bgmOn ? '♪ BGM ON' : '♪ BGM OFF'
    bgmBtn.classList.toggle('on', state.bgmOn)
  })

  const setThumbnails = (urls: string[]) => {
    thumbsEl.innerHTML = urls
      .map(
        (url, i) =>
          `<button data-index="${i}" title="Photo ${i + 1}" style="background-image:url('${url}')"></button>`,
      )
      .join('')
  }

  return {
    video,
    setThumbnails,
    dispose: () => {
      clearInterval(timer)
      unsub()
      bgm.stop()
    },
  }
}
