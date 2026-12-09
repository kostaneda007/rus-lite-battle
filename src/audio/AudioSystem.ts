export class AudioSystem {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private windGain: GainNode | null = null
  private muted: boolean = false
  private button: HTMLButtonElement

  constructor() {
    this.button = document.createElement('button')
    this.button.style.cssText = 'position:fixed;top:12px;right:240px;z-index:10001;padding:6px 12px;background:rgba(14,14,20,0.85);border:1px solid #6b5a2a;border-radius:7px;color:#e8e8f0;font-family:system-ui,sans-serif;font-size:12px;letter-spacing:0.05em;cursor:pointer;'
    this.button.textContent = '🔊 Звук вкл'
    this.button.addEventListener('click', () => this.toggleMute())
    document.body.appendChild(this.button)
  }

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume()
      return
    }
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    this.ctx = new Ctor()
    this.master = this.ctx.createGain()
    this.master.gain.value = this.muted ? 0 : 0.5
    this.master.connect(this.ctx.destination)

    const len = this.ctx.sampleRate * 2
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 420
    filter.Q.value = 0.6
    this.windGain = this.ctx.createGain()
    this.windGain.gain.value = 0.03
    src.connect(filter).connect(this.windGain).connect(this.master)
    src.start()
  }

  public toggleMute(): void {
    this.muted = !this.muted
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5
    this.button.textContent = this.muted ? '🔇 Звук выкл' : '🔊 Звук вкл'
  }

  public setWind(strength: number): void {
    if (this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(0.015 + strength * 0.012, this.ctx.currentTime, 0.4)
    }
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType, gain: number): void {
    if (!this.ctx || !this.master) return
    const t = this.ctx.currentTime
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 1), t + dur)
    g.gain.setValueAtTime(gain, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(g).connect(this.master)
    osc.start(t)
    osc.stop(t + dur + 0.02)
  }

  private noise(dur: number, freq: number, gain: number, type: BiquadFilterType = 'lowpass'): void {
    if (!this.ctx || !this.master) return
    const t = this.ctx.currentTime
    const len = Math.floor(this.ctx.sampleRate * dur)
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len)
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    const f = this.ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    const g = this.ctx.createGain()
    g.gain.value = gain
    src.connect(f).connect(g).connect(this.master)
    src.start(t)
  }

  public draw(): void { this.tone(180, 110, 0.3, 'sawtooth', 0.05) }
  public release(): void {
    this.tone(320, 90, 0.18, 'triangle', 0.16)
    this.noise(0.07, 2400, 0.1, 'highpass')
  }
  public hitBot(): void {
    this.noise(0.09, 900, 0.22)
    this.tone(140, 60, 0.12, 'sine', 0.18)
  }
  public hitPlayer(): void {
    this.noise(0.12, 500, 0.3)
    this.tone(90, 40, 0.2, 'sine', 0.25)
  }
  public block(): void {
    this.tone(900, 700, 0.12, 'square', 0.08)
    this.tone(1350, 1100, 0.1, 'square', 0.05)
    this.noise(0.06, 3000, 0.08, 'highpass')
  }
  public step(): void { this.noise(0.05, 500, 0.09) }
  public bowEnemy(): void { this.tone(260, 80, 0.16, 'triangle', 0.09) }
}
