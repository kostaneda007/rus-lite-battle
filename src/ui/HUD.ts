export interface HUDData {
  weapon: string
  arrows: number | null
  draw: number
  stamina: number
  health?: number
  arrowSpeed?: number
  windStrength?: number
  windRelDeg?: number
  windLabel?: string
  windDeg?: number
}

export interface MinimapBot { x: number; z: number; alive: boolean }

const LABEL = 'font-size:9px;letter-spacing:0.14em;text-transform:uppercase;color:#8a8a96;'
const VALUE = 'font-variant-numeric:tabular-nums;color:#e8e8f0;'
const PANEL = 'background:rgba(14,14,20,0.85);border:1px solid #2e2e3a;border-top:1px solid #6b5a2a;border-radius:6px;box-shadow:0 4px 12px rgba(0,0,0,0.5);color:#c8c8d0;font-family:system-ui,-apple-system,sans-serif;pointer-events:none;'

export class HUD {
  private iconEl: HTMLSpanElement
  private weaponEl: HTMLSpanElement
  private pipsWrap: HTMLDivElement
  private pips: HTMLSpanElement[] = []
  private healthFill: HTMLDivElement
  private staminaFill: HTMLDivElement
  private toastWrap: HTMLDivElement
  private mapCanvas: HTMLCanvasElement
  private mapCtx: CanvasRenderingContext2D

  constructor() {
    const cross = document.createElement('div')
    cross.style.cssText = 'position:fixed;left:50%;top:50%;width:4px;height:4px;margin:-2px 0 0 -2px;border-radius:50%;background:rgba(240,240,245,0.9);box-shadow:0 0 0 1px rgba(20,20,28,0.6);z-index:9998;pointer-events:none;'
    document.body.appendChild(cross)

    // Статус — компактный, слева сверху
    const root = document.createElement('div')
    root.style.cssText = 'position:fixed;left:8px;top:8px;padding:8px 10px;' + PANEL + 'font-size:11px;z-index:9999;min-width:180px;'
    const row = document.createElement('div')
    row.style.cssText = 'display:flex;align-items:center;gap:6px;margin-bottom:6px;'
    this.iconEl = document.createElement('span')
    this.iconEl.style.fontSize = '13px'
    this.weaponEl = document.createElement('span')
    this.weaponEl.style.cssText = 'font-size:12px;font-weight:600;letter-spacing:0.05em;color:#e8e8f0;'
    row.appendChild(this.iconEl)
    row.appendChild(this.weaponEl)
    root.appendChild(row)

    this.pipsWrap = document.createElement('div')
    this.pipsWrap.style.cssText = 'display:flex;gap:2px;margin-bottom:6px;'
    for (let i = 0; i < 12; i++) {
      const pip = document.createElement('span')
      pip.style.cssText = 'width:4px;height:10px;border-radius:1px;background:#d4a017;'
      this.pipsWrap.appendChild(pip)
      this.pips.push(pip)
    }
    root.appendChild(this.pipsWrap)

    const hLabel = document.createElement('div')
    hLabel.style.cssText = LABEL + 'margin-bottom:2px;'
    hLabel.textContent = 'Здоровье'
    root.appendChild(hLabel)
    const hBar = document.createElement('div')
    hBar.style.cssText = 'width:100%;height:3px;background:#22222a;border-radius:2px;overflow:hidden;margin-bottom:5px;'
    this.healthFill = document.createElement('div')
    this.healthFill.style.cssText = 'height:100%;width:100%;background:#c05050;'
    hBar.appendChild(this.healthFill)
    root.appendChild(hBar)

    const stLabel = document.createElement('div')
    stLabel.style.cssText = LABEL + 'margin-bottom:2px;'
    stLabel.textContent = 'Выносливость'
    root.appendChild(stLabel)
    const stBar = document.createElement('div')
    stBar.style.cssText = 'width:100%;height:3px;background:#22222a;border-radius:2px;overflow:hidden;'
    this.staminaFill = document.createElement('div')
    this.staminaFill.style.cssText = 'height:100%;width:100%;background:#6fbf73;'
    stBar.appendChild(this.staminaFill)
    root.appendChild(stBar)
    document.body.appendChild(root)

    // Миникарта — маленькая, сверху по центру
    const mapWrap = document.createElement('div')
    mapWrap.style.cssText = 'position:fixed;left:50%;top:8px;transform:translateX(-50%);padding:4px;' + PANEL + 'z-index:9999;'
    this.mapCanvas = document.createElement('canvas')
    this.mapCanvas.width = 100
    this.mapCanvas.height = 100
    this.mapCanvas.style.cssText = 'display:block;width:100px;height:100px;'
    mapWrap.appendChild(this.mapCanvas)
    document.body.appendChild(mapWrap)
    this.mapCtx = this.mapCanvas.getContext('2d')!

    this.toastWrap = document.createElement('div')
    this.toastWrap.style.cssText = 'position:fixed;top:120px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:4px;z-index:10000;pointer-events:none;'
    document.body.appendChild(this.toastWrap)
  }

  public updateMinimap(px: number, pz: number, yaw: number, bots: MinimapBot[]): void {
    const g = this.mapCtx
    const S = 100 / 150
    const mx = (x: number) => 50 + x * S
    const mz = (z: number) => 50 + z * S
    g.clearRect(0, 0, 100, 100)
    g.fillStyle = 'rgba(20,24,18,0.9)'
    g.fillRect(0, 0, 100, 100)
    g.strokeStyle = '#6b5a2a'
    g.lineWidth = 1
    g.strokeRect(mx(-75), mz(-75), 150 * S, 150 * S)
    g.fillStyle = '#3a3a44'
    for (const [tx, tz] of [[-70, -70], [70, -70], [-70, 70], [70, 70]]) {
      g.beginPath(); g.arc(mx(tx), mz(tz), 3, 0, Math.PI * 2); g.fill()
    }
    g.fillStyle = '#4a4a55'
    for (const [hx, hz] of [[-30, -30], [30, -30], [-30, 30], [30, 30]]) {
      g.fillRect(mx(hx) - 3, mz(hz) - 3, 6, 6)
    }
    g.beginPath(); g.arc(mx(0), mz(0), 4, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#c05050'
    for (const b of bots) {
      if (!b.alive) continue
      g.beginPath(); g.arc(mx(b.x), mz(b.z), 2, 0, Math.PI * 2); g.fill()
    }
    g.save()
    g.translate(mx(px), mz(pz))
    g.rotate(-yaw)
    g.fillStyle = '#d4a017'
    g.beginPath()
    g.moveTo(0, -4); g.lineTo(3, 3); g.lineTo(0, 2); g.lineTo(-3, 3)
    g.closePath(); g.fill()
    g.restore()
  }

  public update(data: HUDData): void {
    const isBow = data.arrows !== null
    this.iconEl.textContent = isBow ? '🏹' : '⚔️'
    this.weaponEl.textContent = data.weapon
    this.pipsWrap.style.display = isBow ? 'flex' : 'none'
    if (isBow) {
      for (let i = 0; i < this.pips.length; i++) {
        this.pips[i].style.background = i < (data.arrows as number) ? '#d4a017' : '#2a2a34'
      }
    }
    if (data.health !== undefined) {
      this.healthFill.style.width = `${Math.max(0, Math.round(data.health))}%`
    }
    const ratio = Math.max(0, Math.min(1, data.stamina / 100))
    const stColor = ratio > 0.5 ? '#6fbf73' : ratio > 0.25 ? '#d4a017' : '#c05050'
    this.staminaFill.style.width = `${Math.round(ratio * 100)}%`
    this.staminaFill.style.background = stColor
  }

  public toast(msg: string): void {
    const el = document.createElement('div')
    el.style.cssText = 'padding:4px 10px;background:rgba(14,14,20,0.9);border:1px solid #6b5a2a;border-radius:5px;color:#e8e8f0;font-family:system-ui,sans-serif;font-size:11px;opacity:0;transition:opacity 0.25s;box-shadow:0 2px 8px rgba(0,0,0,0.4);'
    el.textContent = msg
    this.toastWrap.appendChild(el)
    requestAnimationFrame(() => { el.style.opacity = '1' })
    setTimeout(() => {
      el.style.opacity = '0'
      setTimeout(() => el.remove(), 300)
    }, 2200)
  }
}
