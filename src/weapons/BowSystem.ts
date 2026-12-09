import * as THREE from 'three'

export interface BowConfig {
  name: string
  damage: number
  minSpeed: number
  maxSpeed: number
  fullDrawTime: number
  staminaCost: number
  maxArrows: number
}

export const BOW_CONFIG: BowConfig = {
  name: 'Лук',
  damage: 40,
  minSpeed: 38,
  maxSpeed: 95,
  fullDrawTime: 0.9,
  staminaCost: 10,
  maxArrows: 12,
}

const TIP_Y = 0.32
const MAX_PULL = 0.22

export class BowSystem {
  private mesh: THREE.Group
  private stringTop: THREE.Mesh
  private stringBottom: THREE.Mesh
  private arrowGroup: THREE.Group
  private gauge: THREE.Sprite
  private gaugeCanvas: HTMLCanvasElement
  private gaugeCtx: CanvasRenderingContext2D
  private gaugeTexture: THREE.CanvasTexture
  private drawing: boolean = false
  private drawTime: number = 0
  private arrows: number
  private config: BowConfig
  private windStrength: number = 0
  private windLabel: string = ''
  private up = new THREE.Vector3(0, 1, 0)

  constructor(config: BowConfig) {
    this.config = config
    this.arrows = config.maxArrows
    this.mesh = new THREE.Group()

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.7 })
    const stringMat = new THREE.MeshBasicMaterial({ color: 0xddddcc })
    const shaftMat = new THREE.MeshStandardMaterial({ color: 0x6b4423 })
    const tipMat = new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 0.8, roughness: 0.3 })
    const featherMat = new THREE.MeshStandardMaterial({ color: 0xcc2222, roughness: 0.7, side: THREE.DoubleSide })

    const limbGeo = new THREE.TorusGeometry(TIP_Y, 0.02, 8, 24, Math.PI)
    limbGeo.rotateZ(Math.PI / 2)
    limbGeo.rotateY(-Math.PI / 2)
    this.mesh.add(new THREE.Mesh(limbGeo, woodMat))

    const stringGeo = new THREE.CylinderGeometry(0.004, 0.004, 1, 4)
    this.stringTop = new THREE.Mesh(stringGeo, stringMat)
    this.stringBottom = new THREE.Mesh(stringGeo, stringMat)
    this.mesh.add(this.stringTop)
    this.mesh.add(this.stringBottom)

    this.arrowGroup = new THREE.Group()
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 6), shaftMat)
    shaft.rotation.x = Math.PI / 2
    this.arrowGroup.add(shaft)
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 6), tipMat)
    tip.rotation.x = -Math.PI / 2
    tip.position.z = -0.33
    this.arrowGroup.add(tip)

    // Перья (оперение) на заднем конце стрелы — 3 пера под 120°
    for (let i = 0; i < 3; i++) {
      const feather = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.06, 0.11), featherMat)
      feather.position.set(0, 0, 0.24)
      feather.rotation.z = (i / 3) * Math.PI * 2
      feather.position.x = Math.cos((i / 3) * Math.PI * 2) * 0.02
      feather.position.y = Math.sin((i / 3) * Math.PI * 2) * 0.02
      this.arrowGroup.add(feather)
    }
    this.mesh.add(this.arrowGroup)

    this.gaugeCanvas = document.createElement('canvas')
    this.gaugeCanvas.width = 256
    this.gaugeCanvas.height = 256
    this.gaugeCtx = this.gaugeCanvas.getContext('2d')!
    this.gaugeTexture = new THREE.CanvasTexture(this.gaugeCanvas)
    this.gauge = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.gaugeTexture, transparent: true, depthTest: false, sizeAttenuation: true,
    }))
    this.gauge.scale.set(0.5, 0.5, 1)
    this.gauge.position.set(0, 0.55, 0.05)
    this.gauge.renderOrder = 999
    this.mesh.add(this.gauge)

    this.mesh.position.set(0.32, -0.28, -0.55)
    this.mesh.rotation.y = 0.15
    this.mesh.visible = false
    this.applyDraw(0)
    this.drawGauge(0)
  }

  private stretchString(seg: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3): void {
    const dir = to.clone().sub(from)
    const len = dir.length()
    seg.position.copy(from).add(to).multiplyScalar(0.5)
    seg.scale.set(1, len, 1)
    seg.quaternion.setFromUnitVectors(this.up, dir.normalize())
  }

  private applyDraw(p: number): void {
    const pull = p * MAX_PULL
    const nock = new THREE.Vector3(0, 0, pull)
    this.stretchString(this.stringTop, new THREE.Vector3(0, TIP_Y, 0), nock)
    this.stretchString(this.stringBottom, new THREE.Vector3(0, -TIP_Y, 0), nock)
    this.arrowGroup.position.z = pull - 0.3
    this.mesh.rotation.x = -p * 0.12
  }

  private drawGauge(p: number): void {
    const g = this.gaugeCtx
    const W = 256
    g.clearRect(0, 0, W, W)
    const cx = 128, cy = 168, R = 110
    const a0 = Math.PI * 1.06, a1 = Math.PI * 1.94

    g.lineWidth = 5
    g.strokeStyle = '#2e2e3a'
    g.beginPath(); g.arc(cx, cy, R, a0, a1); g.stroke()

    for (let i = 0; i <= 10; i++) {
      const t = i / 10, a = a0 + (a1 - a0) * t, major = i % 2 === 0
      g.strokeStyle = t <= p ? (p >= 1 ? '#ffe08a' : '#d4a017') : '#3a3a44'
      g.lineWidth = major ? 3 : 1.5
      g.beginPath()
      g.moveTo(cx + Math.cos(a) * (R - 8), cy + Math.sin(a) * (R - 8))
      g.lineTo(cx + Math.cos(a) * (R + 8), cy + Math.sin(a) * (R + 8))
      g.stroke()
      if (major) {
        g.fillStyle = t <= p ? '#e8e8f0' : '#6a6a78'
        g.font = '13px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'
        g.fillText(`${i * 10}`, cx + Math.cos(a) * (R + 22), cy + Math.sin(a) * (R + 22))
      }
    }

    if (p > 0) {
      g.strokeStyle = p >= 1 ? '#ffe08a' : '#d4a017'
      g.lineWidth = 7; g.lineCap = 'round'
      g.beginPath(); g.arc(cx, cy, R, a0, a0 + (a1 - a0) * p); g.stroke()
      g.lineCap = 'butt'
    }

    const speed = this.config.minSpeed + (this.config.maxSpeed - this.config.minSpeed) * p
    g.textAlign = 'center'
    g.fillStyle = p > 0 ? '#e8e8f0' : '#6a6a78'
    g.font = 'bold 22px monospace'
    g.fillText(`${Math.round(p * 100)}%`, cx, cy - 4)
    g.font = '12px monospace'; g.fillStyle = '#8a8a96'
    g.fillText(`натяг · ${speed.toFixed(1)} м/с`, cx, cy + 14)
    g.font = 'bold 13px monospace'
    g.fillStyle = this.windStrength > 5 ? '#e07a5f' : '#9ab8e0'
    g.fillText(`ветер ${this.windStrength.toFixed(1)} м/с`, cx, cy + 40)
    g.font = '11px monospace'; g.fillStyle = '#d4a017'
    g.fillText(this.windLabel, cx, cy + 56)

    this.gaugeTexture.needsUpdate = true
  }

  public setWindInfo(strength: number, label: string): void {
    this.windStrength = strength
    this.windLabel = label
  }

  public getMesh(): THREE.Group { return this.mesh }
  public getConfig(): BowConfig { return this.config }
  public getArrows(): number { return this.arrows }

  public addArrows(n: number): void {
    this.arrows = Math.min(this.config.maxArrows, this.arrows + n)
    this.arrowGroup.visible = this.arrows > 0
  }

  public isDrawing(): boolean { return this.drawing }

  public getDrawProgress(): number {
    return this.drawing ? Math.min(1, this.drawTime / this.config.fullDrawTime) : 0
  }

  public startDraw(): boolean {
    if (this.drawing || this.arrows <= 0) return false
    this.drawing = true
    this.drawTime = 0
    return true
  }

  public cancelDraw(): void { this.drawing = false; this.drawTime = 0 }

  public release(): { power: number } | null {
    if (!this.drawing) return null
    const power = Math.min(1, this.drawTime / this.config.fullDrawTime)
    this.drawing = false
    this.drawTime = 0
    this.arrows--
    this.arrowGroup.visible = this.arrows > 0
    return { power }
  }

  public update(deltaTime: number): void {
    if (this.drawing) {
      this.drawTime = Math.min(this.drawTime + deltaTime, this.config.fullDrawTime)
    }
    const p = this.getDrawProgress()
    this.applyDraw(p)
    this.drawGauge(p)
  }
}
