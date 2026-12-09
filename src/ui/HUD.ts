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
const PANEL = 'background:rgba(14,14,20,0.78);border:1px solid #2e2e3a;border-top:1px solid #6b5a2a;border-radius:8px;box-shadow:0 4px 18px rgba(0,0,0,0.4);color:#c8c8d0;font-family:system-ui,-apple-system,sans-serif;pointer-events:none;'

export class HUD {
  private iconEl: HTMLSpanElement
  private weaponEl: HTMLSpanElement
  private pipsWrap: HTMLDivElement
  private pips: HTMLSpanElement[] = []
  private healthFill: HTMLDivElement
  private staminaFill: HTMLDivElement
  private toastWrap: HTMLDivElement
  private dash: HTMLDivElement
  private dashDrawVal: HTMLSpanElement
  private dashDrawFill: HTMLDivElement
  private dashSpeedVal: HTMLSpanElement
  private dashWindVal: HTMLSpanElement
  private dashWindLabel: HTMLDivElement
  private dashStamVal: HTMLSpanElement
  private dashStamFill: HTMLDivElement
  private needle: SVGGElement
  private mapCanvas: HTMLCanvasElement
  private mapCtx: CanvasRenderingContext2D

  constructor() {
    const cross = document.createElement('div')
    cross.style.cssText = 'position:fixed;left:50%;top:50%;width:5px;height:5px;margin:-2.5px 0 0 -2.5px;border-radius:50%;background:rgba(240,240,245,0.9);box-shadow:0 0 0 1.5px rgba(20,20,28,0.55);z-index:9998;pointer-events:none;'
    document.body.appendChild(cross)

    // Статус сверху слева
    const root = document.createElement('div')
    root.style.cssText = 'position:fixed;left:12px;top:12px;padding:10px 14px;' + PANEL + 'font-size:12px;z-index:9999;min-width:210px;'
    const row = document.createElement('div')
    row.style.cssText = 'display:flex;align-items:center;gap:7px;margin-bottom:7px;'
    this.iconEl = document.createElement('span')
    this.iconEl.style.fontSize = '15px'
    this.weaponEl = document.createElement('span')
    this.weaponEl.style.cssText = 'font-size:13px;font-weight:600;letter-spacing:0.05em;color:#e8e8f0;'
    row.appendChild(this.iconEl)
    row.appendChild(this.weaponEl)
    root.appendChild(row)

    this.pipsWrap = document.createElement('div')
    this.pipsWrap.style.cssText = 'display:flex;gap:2px;margin-bottom:7px;'
    for (let i = 0; i < 12; i++) {
      const pip = document.createElement('span')
      pip.style.cssText = 'width:5px;height:12px;border-radius:1px;background:#d4a017;'
      this.pipsWrap.appendChild(pip)
      this.pips.push(pip)
    }
    root.appendChild(this.pipsWrap)

    const hLabel = document.createElement('div')
    hLabel.style.cssText = LABEL + 'margin-bottom:3px;'
    hLabel.textContent = 'Здоровье'
    root.appendChild(hLabel)
    const hBar = document.createElement('div')
    hBar.style.cssText = 'width:100%;height:3px;background:#22222a;border-radius:2px;overflow:hidden;margin-bottom:6px;'
    this.healthFill = document.createElement('div')
    this.healthFill.style.cssText = 'height:100%;width:100%;background:#c05050;'
    hBar.appendChild(this.healthFill)
    root.appendChild(hBar)

    const stLabel = document.createElement('div')
    stLabel.style.cssText = LABEL + 'margin-bottom:3px;'
    stLabel.textContent = 'Выносливость'
    root.appendChild(stLabel)
    const stBar = document.createElement('div')
    stBar.style.cssText = 'width:100%;height:3px;background:#22222a;border-radius:2px;overflow:hidden;'
    this.staminaFill = document.createElement('div')
    this.staminaFill.style.cssText = 'height:100%;width:100%;background:#6fbf73;'
    stBar.appendChild(this.staminaFill)
    root.appendChild(stBar)
    document.body.appendChild(root)

    // Миникарта сверху по центру
    const mapWrap = document.createElement('div')
    mapWrap.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);padding:6px;' + PANEL + 'z-index:9999;'
    this.mapCanvas = document.createElement('canvas')
    this.mapCanvas.width = 148
    this.mapCanvas.height = 148
    this.mapCanvas.style.cssText = 'display:block;width:148px;height:148px;'
    mapWrap.appendChild(this.mapCanvas)
    document.body.appendChild(mapWrap)
    this.mapCtx = this.mapCanvas.getContext('2d')!

    // Дашборд сверху справа
    this.dash = document.createElement('div')
    this.dash.style.cssText = 'position:fixed;right:12px;top:12px;width:216px;padding:10px 12px;' + PANEL + 'font-size:12px;z-index:9999;display:none;'
    const title = document.createElement('div')
    title.style.cssText = 'font-size:9px;letter-spacing:0.2em;color:#d4a017;margin-bottom:8px;'
    title.textContent = 'БАЛЛИСТИКА ЛУКА'
    this.dash.appendChild(title)

    const drawRow = document.createElement('div')
    drawRow.style.cssText = 'display:flex;justify-content:space-between;align-items:baseline;margin-bottom:3px;'
    const dl = document.createElement('span'); dl.style.cssText = LABEL; dl.textContent = 'Натяжение'
    this.dashDrawVal = document.createElement('span'); this.dashDrawVal.style.cssText = VALUE + 'font-size:12px;'
    drawRow.appendChild(dl); drawRow.appendChild(this.dashDrawVal)
    this.dash.appendChild(drawRow)
    const drawBar = document.createElement('div')
    drawBar.style.cssText = 'width:100%;height:3px;background:#22222a;border-radius:2px;overflow:hidden;margin-bottom:8px;'
    this.dashDrawFill = document.createElement('div')
    this.dashDrawFill.style.cssText = 'height:100%;width:0%;background:#d4a017;'
    drawBar.appendChild(this.dashDrawFill)
    this.dash.appendChild(drawBar)

    const speedRow = document.createElement('div')
    speedRow.style.cssText = 'display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;'
    const sl = document.createElement('span'); sl.style.cssText = LABEL; sl.textContent = 'Скорость'
    this.dashSpeedVal = document.createElement('span'); this.dashSpeedVal.style.cssText = VALUE + 'font-size:12px;'
    speedRow.appendChild(sl); speedRow.appendChild(this.dashSpeedVal)
    this.dash.appendChild(speedRow)

    const windRow = document.createElement('div')
    windRow.style.cssText = 'display:flex;gap:10px;align-items:center;margin-bottom:8px;'
    const compass = document.createElement('div')
    compass.innerHTML = '<svg width="44" height="44" viewBox="0 0 56 56"><circle cx="28" cy="28" r="25" fill="none" stroke="#3a3a44" stroke-width="1"/><g stroke="#3a3a44" stroke-width="1"><line x1="28" y1="3" x2="28" y2="8"/><line x1="28" y1="48" x2="28" y2="53"/><line x1="3" y1="28" x2="8" y2="28"/><line x1="48" y1="28" x2="53" y2="28"/></g><path d="M28 1 L31 7 L25 7 Z" fill="#8a8a96"/><g id="windNeedle"><path d="M28 10 L32 30 L28 27 L24 30 Z" fill="#d4a017"/><circle cx="28" cy="28" r="2.5" fill="#e8e8f0"/></g></svg>'
    windRow.appendChild(compass)
    const windCol = document.createElement('div')
    const wl = document.createElement('div'); wl.style.cssText = LABEL + 'margin-bottom:2px;'; wl.textContent = 'Ветер'
    windCol.appendChild(wl)
    this.dashWindVal = document.createElement('span'); this.dashWindVal.style.cssText = VALUE + 'font-size:14px;font-weight:600;'
    windCol.appendChild(this.dashWindVal)
    this.dashWindLabel = document.createElement('div'); this.dashWindLabel.style.cssText = 'font-size:10px;color:#d4a017;'
    windCol.appendChild(this.dashWindLabel)
    windRow.appendChild(windCol)
    this.dash.appendChild(windRow)

    const stRow = document.createElement('div')
    stRow.style.cssText = 'display:flex;justify-content:space-between;align-items:baseline;margin-bottom:3px;'
    const stl = document.createElement('span'); stl.style.cssText = LABEL; stl.textContent = 'Выносливость'
    this.dashStamVal = document.createElement('span'); this.dashStamVal.style.cssText = VALUE + 'font-size:12px;'
    stRow.appendChild(stl); stRow.appendChild(this.dashStamVal)
    this.dash.appendChild(stRow)
    const stBar2 = document.createElement('div')
    stBar2.style.cssText = 'width:100%;height:3px;background:#22222a;border-radius:2px;overflow:hidden;'
    this.dashStamFill = document.createElement('div')
    this.dashStamFill.style.cssText = 'height:100%;width:100%;background:#6fbf73;'
    stBar2.appendChild(this.dashStamFill)
    this.dash.appendChild(stBar2)
    document.body.appendChild(this.dash)
    this.needle = this.dash.querySelector('#windNeedle') as SVGGElement

    this.toastWrap = document.createElement('div')
    this.toastWrap.style.cssText = 'position:fixed;top:186px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px;z-index:10000;pointer-events:none;'
    document.body.appendChild(this.toastWrap)
  }

  public updateMinimap(px: number, pz: number, yaw: number, bots: MinimapBot[]): void {
    const g = this.mapCtx
    const S = 148 / 150
    const mx = (x: number) => 74 + x * S
    const mz = (z: number) => 74 + z * S
    g.clearRect(0, 0, 148, 148)
    g.fillStyle = 'rgba(20,24,18,0.9)'
    g.fillRect(0, 0, 148, 148)
    g.strokeStyle = '#6b5a2a'
    g.lineWidth = 2
    g.strokeRect(mx(-75), mz(-75), 150 * S, 150 * S)
    g.fillStyle = '#3a3a44'
    for (const [tx, tz] of [[-70, -70], [70, -70], [-70, 70], [70, 70]]) {
      g.beginPath(); g.arc(mx(tx), mz(tz), 4, 0, Math.PI * 2); g.fill()
    }
    g.fillStyle = '#4a4a55'
    for (const [hx, hz] of [[-30, -30], [30, -30], [-30, 30], [30, 30]]) {
      g.fillRect(mx(hx) - 4, mz(hz) - 4, 8, 8)
    }
    g.beginPath(); g.arc(mx(0), mz(0), 5, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#c05050'
    for (const b of bots) {
      if (!b.alive) continue
      g.beginPath(); g.arc(mx(b.x), mz(b.z), 2.5, 0, Math.PI * 2); g.fill()
    }
    g.save()
    g.translate(mx(px), mz(pz))
    g.rotate(-yaw)
    g.fillStyle = '#d4a017'
    g.beginPath()
    g.moveTo(0, -6); g.lineTo(4, 5); g.lineTo(0, 2.5); g.lineTo(-4, 5)
    g.closePath(); g.fill()
    g.restore()
    g.fillStyle = '#8a8a96'
    g.font = '8px system-ui'
    g.fillText('С', 71, 9)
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

    this.dash.style.display = isBow ? 'block' : 'none'
    if (isBow) {
      this.dashDrawVal.textContent = `${Math.round(data.draw * 100)}%`
      this.dashDrawFill.style.width = `${Math.round(data.draw * 100)}%`
      this.dashSpeedVal.textContent = `${(data.arrowSpeed ?? 0).toFixed(1)} м/с`
      this.dashWindVal.textContent = `${(data.windStrength ?? 0).toFixed(1)} м/с`
      this.dashWindLabel.textContent = data.windLabel ?? ''
      this.dashStamVal.textContent = `${Math.round(data.stamina)}`
      this.dashStamFill.style.width = `${Math.round(ratio * 100)}%`
      this.dashStamFill.style.background = stColor
      this.needle.setAttribute('transform', `rotate(${(data.windRelDeg ?? 0).toFixed(1)} 28 28)`)
    }
  }

  public toast(msg: string): void {
    const el = document.createElement('div')
    el.style.cssText = 'padding:6px 14px;background:rgba(14,14,20,0.9);border:1px solid #6b5a2a;border-radius:7px;color:#e8e8f0;font-family:system-ui,sans-serif;font-size:12px;letter-spacing:0.03em;opacity:0;transition:opacity 0.25s;box-shadow:0 4px 14px rgba(0,0,0,0.4);'
    el.textContent = msg
    this.toastWrap.appendChild(el)
    requestAnimationFrame(() => { el.style.opacity = '1' })
    setTimeout(() => {
      el.style.opacity = '0'
      setTimeout(() => el.remove(), 300)
    }, 2200)
  }
}
