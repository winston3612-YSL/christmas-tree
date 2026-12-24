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
  cameraButton: HTMLButtonElement
  video: HTMLVideoElement
  setThumbnails: (urls: string[]) => void
  dispose: () => void
}

export function createOverlay(root: HTMLElement): OverlayApi {
  const icon = (path: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`
  root.innerHTML = `
    <div class="hud">
      <header>
        <h1>Merry Christmas</h1>
        <div class="countdown" id="countdown" aria-label="圣诞倒计时"></div>
        <button id="wish" title="编辑祝福"><span></span>${icon('M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4')}</button>
      </header>
      <button id="bgm-btn" title="背景音乐">${icon('M9 17V5l11-2v12M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M20 15a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0')}<span></span></button>
      <nav id="modes" aria-label="场景切换">
        <button data-mode="TREE">${icon('M12 2 5 11h3l-5 7h18l-5-7h3zM12 18v4')}星树</button>
        <button data-mode="SCATTER">${icon('M10 3Q11 12 19 13Q11 14 10 22Q9 14 1 13Q9 12 10 3ZM19 2v6m-3-3h6m-3 12v4m-2-2h4')}星河</button>
        <button data-mode="FOCUS">${icon('M3 4h18v16H3zM3 16l6-6 6 6 3-3 3 3M16 8h.5v.5H16z')}回忆</button>
      </nav>
      <section class="bottom-left">
        <div class="cam-wrap">
          <div class="cam-view"><video id="cam" playsinline muted></video></div>
          <button id="pause-camera" title="关闭摄像头和手势" aria-label="关闭摄像头和手势">×</button>
          <div id="gesture-label">等待手势…</div>
        </div>
        <div class="hints">${icon('M5 9a7 7 0 1 1 14 0v6a7 7 0 1 1-14 0zM12 6v4')}拖动旋转 · 滚轮缩放</div>
      </section>
      <div id="thumbs"></div>
      <div class="tools">
        <button id="preview">${icon('M3 6h12v12H3zM15 10l6-3v10l-6-3')}<span>手势预览</span></button>
        <button id="clean" aria-label="纯净模式" title="纯净模式 · 按 H 或轻点画面恢复">${icon('M9 4H4v5M15 4h5v5M4 15v5h5M20 15v5h-5')}</button>
        <button id="tips" aria-label="操作说明">?</button>
      </div>
      <dialog><form method="dialog">
        <h2>操作指南</h2>
        <p>并指或伸出食指，左右移动旋转。<br>展指炸开，移动继续旋转，握拳收回。<br>树形下捏合缩放。炸开后捏住进入相册。<br>捏住左滑下一张，右滑上一张。<br>松开再捏可继续翻页，张掌回到星散。</p>
        <p>鼠标拖动旋转，滚轮缩放。<br>空格切换聚散，数字 1 / 2 / 3 切换场景。<br>小窗右上角 × 可关闭摄像头。<br>按 H 切换纯净模式，轻点画面也能恢复。</p>
        <button>知道了</button>
      </form></dialog>
    </div>
  `
  const dialog = root.querySelector('dialog')!
  root.querySelector('#tips')!.addEventListener('click', () => dialog.showModal())
  const hud = root.querySelector<HTMLElement>('.hud')!
  const toggleClean = () => hud.classList.toggle('clean')
  root.querySelector('#clean')!.addEventListener('click', toggleClean)
  const onKey = (e: KeyboardEvent) => {
    if (dialog.open || e.repeat) return
    if (e.code === 'KeyH') toggleClean()
    if (e.key === 'Escape') hud.classList.remove('clean')
  }
  let start: [number, number] | null = null
  const down = (e: PointerEvent) => {
    start = hud.classList.contains('clean') ? [e.clientX, e.clientY] : null
  }
  const up = (e: PointerEvent) => {
    if (start && Math.hypot(e.clientX-start[0], e.clientY-start[1]) < 5) {
      hud.classList.remove('clean')
    }
    start = null
  }
  window.addEventListener('keydown', onKey)
  window.addEventListener('pointerdown', down)
  window.addEventListener('pointerup', up)
  const wish = root.querySelector('#wish span')!
  wish.textContent = localStorage.getItem('noel-wish') || '愿每一颗星，都照亮你的心愿'
  root.querySelector('#wish')!.addEventListener('click', () => {
    const text = window.prompt('写下你的祝福（最多 32 字）', wish.textContent)?.trim()
    if (text) {
      wish.textContent = Array.from(text).slice(0, 32).join('')
      localStorage.setItem('noel-wish', wish.textContent)
    }
  })
  const preview = root.querySelector<HTMLButtonElement>('#preview')!
  const panel = root.querySelector<HTMLElement>('.cam-wrap')!
  const cameraButton = root.querySelector<HTMLButtonElement>('#pause-camera')!
  preview.onclick = () => {
    if (!getState().cameraReady) {
      cameraButton.click()
      return
    }
    panel.hidden = !panel.hidden
    preview.setAttribute('aria-pressed', String(!panel.hidden))
  }

  const countdownEl = root.querySelector('#countdown') as HTMLElement
  const gestureEl = root.querySelector('#gesture-label') as HTMLElement
  const modesEl = root.querySelector('#modes') as HTMLElement
  const thumbsEl = root.querySelector('#thumbs') as HTMLElement
  const bgmBtn = root.querySelector('#bgm-btn') as HTMLButtonElement
  const video = root.querySelector('#cam') as HTMLVideoElement

  const bgm = createBgm()

  const tick = () => {
    const c = christmasCountdown()
    countdownEl.innerHTML = Object.values(c).map((n, i) =>
      `<span><b>${String(n).padStart(2, '0')}</b>${'天时分秒'[i]}</span>`).join('')
  }
  tick()
  const timer = window.setInterval(tick, 1000)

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

  function syncThumbnails() {
    const state = getState()
    for (const btn of thumbsEl.querySelectorAll('button')) {
      const idx = Number(btn.getAttribute('data-index'))
      const active = state.mode === 'FOCUS' && idx === state.focusIndex
      if (active && !btn.classList.contains('active')) {
        thumbsEl.hidden = false
        btn.scrollIntoView({block:'nearest', inline:'nearest'})
      }
      btn.classList.toggle('active', active)
    }
  }

  const unsub = subscribe((state) => {
    gestureEl.textContent = state.gestureLabel
    for (const btn of modesEl.querySelectorAll('button')) {
      btn.classList.toggle('active', btn.getAttribute('data-mode') === state.mode)
    }
    syncThumbnails()
    bgmBtn.querySelector('span')!.textContent = state.bgmOn ? '音乐开' : '音乐关'
    thumbsEl.hidden = state.mode !== 'FOCUS'
    panel.classList.toggle('offline', !state.cameraReady)
    preview.title = state.cameraReady ? '显示或隐藏手势预览' : '启用摄像头'
    preview.querySelector('span')!.textContent = state.cameraReady ? '手势预览' : '启用摄像头'
    preview.setAttribute('aria-pressed', String(state.cameraReady && !panel.hidden))
    bgmBtn.classList.toggle('on', state.bgmOn)
  })

  const setThumbnails = (urls: string[]) => {
    thumbsEl.innerHTML = urls
      .map(
        (url, i) =>
          `<button data-index="${i}" title="Photo ${i + 1}" style="background-image:url('${url}')"></button>`,
      )
      .join('')
    syncThumbnails()
  }

  return {
    cameraButton,
    video,
    setThumbnails,
    dispose: () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      clearInterval(timer)
      unsub()
      bgm.stop()
    },
  }
}
