import * as THREE from 'three'

export class ShieldSystem {
  private mesh: THREE.Group
  private blocking: boolean = false
  private raiseT: number = 0
  private sway: number = 0

  private loweredPos = new THREE.Vector3(-0.5, -0.58, -0.5)
  private raisedPos = new THREE.Vector3(-0.16, -0.26, -0.48)
  private loweredRot = new THREE.Euler(0, Math.PI + 0.5, 0.08)
  private raisedRot = new THREE.Euler(0, Math.PI, 0)

  constructor() {
    this.mesh = new THREE.Group()

    const gold = new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.9, roughness: 0.25 })
    const steel = new THREE.MeshStandardMaterial({ color: 0x8a8f96, metalness: 0.85, roughness: 0.35 })
    const leather = new THREE.MeshStandardMaterial({ color: 0x4a2f18, roughness: 0.85 })
    const face = new THREE.MeshStandardMaterial({ map: this.makePlankTexture(), roughness: 0.8, metalness: 0.05 })

    const s = new THREE.Shape()
    s.moveTo(0, 0.55)
    s.bezierCurveTo(0.22, 0.55, 0.31, 0.42, 0.31, 0.22)
    s.bezierCurveTo(0.31, -0.05, 0.16, -0.35, 0, -0.55)
    s.bezierCurveTo(-0.16, -0.35, -0.31, -0.05, -0.31, 0.22)
    s.bezierCurveTo(-0.31, 0.42, -0.22, 0.55, 0, 0.55)

    const body = new THREE.Mesh(
      new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 24 }),
      [face, steel]
    )
    this.mesh.add(body)

    const innerPts = s.getPoints(48).map(p => new THREE.Vector3(p.x * 0.88, p.y * 0.88, 0.05))
    const innerCurve = new THREE.CatmullRomCurve3(innerPts, true)
    this.mesh.add(new THREE.Mesh(new THREE.TubeGeometry(innerCurve, 96, 0.012, 6, true), gold))

    for (let i = 0; i < 14; i++) {
      const t = i / 14
      const p = innerCurve.getPointAt(t)
      const tan = innerCurve.getTangentAt(t)
      const curl = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 12, Math.PI * 1.3), gold)
      curl.position.copy(p)
      curl.rotation.z = Math.atan2(tan.y, tan.x) + (i % 2 === 0 ? 0 : Math.PI)
      this.mesh.add(curl)
    }

    const outerPts = s.getPoints(16)
    for (let i = 0; i < outerPts.length; i++) {
      const p = outerPts[i]
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(i === 0 ? 0.025 : 0.018, 8, 6), gold)
      rivet.position.set(p.x * 0.97, p.y * 0.97, 0.05)
      this.mesh.add(rivet)
    }

    const emblem = new THREE.Group()
    for (let i = 0; i < 8; i++) {
      const arm = new THREE.Group()
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.17, 0.02), gold)
      bar.position.y = 0.085
      arm.add(bar)
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 6, 12, Math.PI * 0.85), gold)
      hook.position.set(0.045, 0.17, 0)
      hook.rotation.z = -0.9
      arm.add(hook)
      arm.rotation.z = (i / 8) * Math.PI * 2
      emblem.add(arm)
    }
    emblem.add(new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), gold))
    emblem.position.z = 0.055
    this.mesh.add(emblem)

    // Тыльная сторона: рукоять и ремни (видны игроку)
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.03), leather)
    grip.position.set(0, 0, -0.025)
    this.mesh.add(grip)
    for (const sx of [-0.11, 0.11]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.015), leather)
      strap.position.set(sx, 0.02, -0.02)
      this.mesh.add(strap)
    }

    this.mesh.scale.setScalar(0.68)
    this.mesh.position.copy(this.loweredPos)
    this.mesh.rotation.copy(this.loweredRot)
  }

  private makePlankTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 512
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#1e3a6e'
    ctx.fillRect(0, 0, 256, 512)
    for (let x = 0; x < 256; x += 32) {
      const shade = Math.random() * 24 - 12
      ctx.fillStyle = `rgb(${30 + shade}, ${58 + shade}, ${110 + shade})`
      ctx.fillRect(x, 0, 30, 512)
      ctx.fillStyle = 'rgba(10,15,30,0.6)'
      ctx.fillRect(x + 30, 0, 2, 512)
    }
    for (let i = 0; i < 400; i++) {
      const x = Math.random() * 256
      const y = Math.random() * 512
      ctx.fillStyle = `rgba(${140 + Math.random() * 60}, ${110 + Math.random() * 40}, 60, ${Math.random() * 0.12})`
      ctx.fillRect(x, y, 1, 6 + Math.random() * 20)
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
    tex.offset.set(0.5, 0.5)
    tex.repeat.set(1 / 0.62, 1 / 1.1)
    return tex
  }

  public getMesh(): THREE.Group {
    return this.mesh
  }

  public setBlocking(b: boolean): void {
    this.blocking = b
  }

  public isBlocking(): boolean {
    return this.blocking
  }

  public update(deltaTime: number): void {
    this.sway += deltaTime
    const target = this.blocking ? 1 : 0
    this.raiseT += (target - this.raiseT) * Math.min(1, deltaTime * 10)
    this.mesh.position.lerpVectors(this.loweredPos, this.raisedPos, this.raiseT)
    this.mesh.position.y += Math.sin(this.sway * 1.5) * 0.006
    this.mesh.rotation.x = this.loweredRot.x + (this.raisedRot.x - this.loweredRot.x) * this.raiseT
    this.mesh.rotation.y = this.loweredRot.y + (this.raisedRot.y - this.loweredRot.y) * this.raiseT
    this.mesh.rotation.z = this.loweredRot.z + (this.raisedRot.z - this.loweredRot.z) * this.raiseT
  }
}
