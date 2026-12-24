/** Soft procedural winter pad — no external audio file required. */
export type BgmController = {
  play: () => Promise<void>
  stop: () => void
  get playing(): boolean
}

export function createBgm(): BgmController {
  let ctx: AudioContext | null = null
  let master: GainNode | null = null
  let oscillators: AudioScheduledSourceNode[] = []
  let playing = false

  const stop = () => {
    for (const node of oscillators) {
      try {
        node.stop()
        node.disconnect()
      } catch {
        /* already stopped */
      }
    }
    oscillators = []
    master?.disconnect()
    master = null
    playing = false
  }

  const play = async () => {
    if (playing) return
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') await ctx.resume()

    master = ctx.createGain()
    master.gain.value = 0.0001
    master.connect(ctx.destination)
    master.gain.exponentialRampToValueAtTime(0.045, ctx.currentTime + 1.2)

    const freqs = [130.81, 164.81, 196.0, 261.63, 329.63]
    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = i % 2 === 0 ? 'sine' : 'triangle'
      osc.frequency.value = freqs[i]
      gain.gain.value = 0.18 / freqs.length

      const lfo = ctx.createOscillator()
      const lfoGain = ctx.createGain()
      lfo.frequency.value = 0.05 + i * 0.01
      lfoGain.gain.value = 4 + i
      lfo.connect(lfoGain)
      lfoGain.connect(osc.frequency)

      osc.connect(gain)
      gain.connect(master)
      osc.start()
      lfo.start()
      oscillators.push(osc, lfo)
    }
    playing = true
  }

  return {
    play,
    stop,
    get playing() {
      return playing
    },
  }
}
