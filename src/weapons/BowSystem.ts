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
const GAUGE_TICKS = 17
const GAUGE_R = TIP_Y + 0.045

export class BowSystem {
  private mesh: THREE.Group
  private stringTop: THREE.Mesh
  private stringBottom: THREE.Mesh
  private arrowGroup: THREE.Group
  private ticks: THREE.Mesh[] = []
  private runner: THREE.Mesh
  private drawing: boolean = false
  private drawTime: number = 0
  private arrows: number
  private config: BowConfig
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

    // Перья
    for (let i = 0; i < 3; i++) {
      const feather = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 0.08), featherMat)
      const angle = (i / 3) * Math.PI * 2
      feather.position.set(Math.cos(angle) * 0.025, Math.sin(angle) * 0.025, 0.24)
      feather.rotation.z = angle
      this.arrowGroup.add(feather)
    }
    this.mesh.add(this.arrowGroup)

    // Дуга натяжения — сегменты прямо на луке
    const tickGeo = new THREE.BoxGeometry(0.012, 0.05, 0.012)
    for (let i = 0; i < GAUGE_TICKS; i++) {
      const a = (Math.PI * i) / (GAUGE_TICKS - 1)
      const tick = new THREE.Mesh(tickGeo, new THREE.MeshBasicMaterial({ color: 0x3a3a44 }))
      tick.position.set(0, Math.cos(a) * GAUGE_R, -Math.sin(a) * GAUGE_R)
      tick.rotation.x = -(a + Math.PI / 2)
      this.mesh.add(tick)
      this.ticks.push(tick)
    }

    // Бегунок — золотой шарик
    this.runner = new THREE.Mesh(
      new THREE.SphereGeometry(0.02, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe08a })
    )
    this.runner.visible = false
    this.mesh.add(this.runner)

    // Цифры на дуге — canvas-текстура
    const labelCanvas = document.createElement('canvas')
    labelCanvas.width = 128
    labelCanvas.height = 256
    const labelCtx = labelCanvas.getContext('2d')!
    labelCtx.fillStyle = '#e8e8f0'
    labelCtx.font = 'bold 16px monospace'
    labelCtx.textAlign = 'center'
    labelCtx.textBaseline = 'middle'
    const labels = [0, 20, 40, 60, 80, 100]
    for (const val of labels) {
      const a = (Math.PI * val) / 100
      const y = Math.cos(a) * (GAUGE_R + 0.08)
      const z = -Math.sin(a) * (GAUGE_R + 0.08)
      // Рисуем цифры в мировых координатах, потом спроецируем
      labelCtx.fillText(`${val}`, 64, 128 - (a / Math.PI) * 200)
    }
    const labelTex = new THREE.CanvasTexture(labelCanvas)
    const labelSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: labelTex, transparent: true, depthTest: false
    }))
    labelSprite.scale.set(0.3, 0.6, 1)
    labelSprite.position.set(0, 0.35, -0.05)
    this.mesh.add(labelSprite)

    this.mesh.position.set(0.32, -0.28, -0.55)
    this.mesh.rotation.y = 0.15
    this.mesh.visible = false
    this.applyDraw(0)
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

    // Заполняем сегменты дуги
    for (let i = 0; i < GAUGE_TICKS; i++) {
      const on = this.drawing && i / (GAUGE_TICKS - 1) <= p + 0.0001
      const m = this.ticks[i].material as THREE.MeshBasicMaterial
      m.color.setHex(on ? (p >= 1 ? 0xffe08a : 0xd4a017) : 0x3a3a44)
    }

    // Бегунок скользит по дуге
    this.runner.visible = this.drawing
    if (this.drawing) {
      const a = Math.PI * p
      this.runner.position.set(0, Math.cos(a) * GAUGE_R, -Math.sin(a) * GAUGE_R)
      this.runner.scale.setScalar(p >= 1 ? 1.35 : 1)
    }
  }
}
