export interface DebugStats {
  fps: number
  frameTime: number
  triangles: number
  drawCalls: number
}

export class DebugPanel {
  private element: HTMLElement | null = null
  private visible: boolean = true

  public initialize(): void {
    this.element = document.createElement('div')
    this.element.style.position = 'fixed'
    this.element.style.top = '10px'
    this.element.style.left = '10px'; this.element.style.top = 'auto'; this.element.style.bottom = '10px'; this.element.style.opacity = '0.55'
    this.element.style.background = 'rgba(0, 0, 0, 0.7)'
    this.element.style.color = '#00ff00'
    this.element.style.padding = '10px'
    this.element.style.fontFamily = 'monospace'
    this.element.style.fontSize = '12px'
    this.element.style.zIndex = '10000'
    this.element.style.pointerEvents = 'none'
    document.body.appendChild(this.element)
  }

  public update(stats: DebugStats): void {
    if (!this.element || !this.visible) return
    
    this.element.innerHTML = `
      FPS: ${stats.fps.toFixed(1)}<br>
      Frame: ${stats.frameTime.toFixed(2)}ms<br>
      Triangles: ${stats.triangles}<br>
      Draw Calls: ${stats.drawCalls}
    `
  }
}
