import * as THREE from 'three'
import { PhysicsManager } from '../physics/PhysicsManager'

export class FortressMap {
  private scene: THREE.Scene
  private physics: PhysicsManager
  private banners: THREE.Mesh[] = []
  private flames: THREE.Mesh[] = []
  private torchLights: THREE.PointLight[] = []
  private time: number = 0

  constructor(scene: THREE.Scene, physics: PhysicsManager) {
    this.scene = scene
    this.physics = physics
  }

  private stoneTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas')
    c.width = 256; c.height = 256
    const g = c.getContext('2d')!
    g.fillStyle = '#77776f'; g.fillRect(0, 0, 256, 256)
    for (let row = 0; row < 8; row++) {
      const off = row % 2 === 0 ? 0 : 32
      for (let x = -64; x < 256; x += 64) {
        const s = Math.random() * 26 - 13
        g.fillStyle = `rgb(${138 + s}, ${138 + s}, ${130 + s})`
        g.fillRect(x + off + 2, row * 32 + 2, 60, 28)
      }
    }
    g.fillStyle = 'rgba(40,40,36,0.5)'
    for (let i = 0; i < 300; i++) g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2)
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    return t
  }

  private roofTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas')
    c.width = 128; c.height = 128
    const g = c.getContext('2d')!
    g.fillStyle = '#3a2a1c'; g.fillRect(0, 0, 128, 128)
    for (let row = 0; row < 8; row++) {
      for (let x = 0; x < 8; x++) {
        const s = Math.random() * 20 - 10
        g.fillStyle = `rgb(${70 + s}, ${48 + s}, ${30 + s})`
        g.fillRect(x * 16 + (row % 2) * 8, row * 16, 15, 14)
      }
    }
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    return t
  }

  private groundTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas')
    c.width = 512; c.height = 512
    const g = c.getContext('2d')!
    g.fillStyle = '#4a6b33'; g.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 6000; i++) {
      const s = Math.random() * 34 - 17
      g.fillStyle = `rgb(${74 + s}, ${107 + s}, ${51 + s})`
      g.fillRect(Math.random() * 512, Math.random() * 512, 2, 3)
    }
    g.fillStyle = 'rgba(120,100,70,0.55)'
    g.fillRect(236, 0, 40, 512)
    g.fillRect(0, 236, 512, 40)
    for (let i = 0; i < 400; i++) {
      g.fillStyle = `rgba(${130 + Math.random() * 40}, ${110 + Math.random() * 30}, 80, 0.4)`
      g.fillRect(236 + Math.random() * 40, Math.random() * 512, 3, 3)
      g.fillRect(Math.random() * 512, 236 + Math.random() * 40, 3, 3)
    }
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(6, 6)
    return t
  }

  public build(): void {
    const stone = this.stoneTexture()
    const roof = this.roofTexture()
    const ground = this.groundTexture()
    const stoneMat = new THREE.MeshStandardMaterial({ map: stone, bumpMap: stone, bumpScale: 0.03, roughness: 0.92 })
    const roofMat = new THREE.MeshStandardMaterial({ map: roof, bumpMap: roof, bumpScale: 0.02, roughness: 0.9 })
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x2e2e33, metalness: 0.8, roughness: 0.45 })
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.85 })
    const bannerMat = new THREE.MeshStandardMaterial({ color: 0x1e3a6e, roughness: 0.8, side: THREE.DoubleSide })

    const gMat = new THREE.MeshStandardMaterial({ map: ground, bumpMap: ground, bumpScale: 0.02, roughness: 0.95 })
    const gMesh = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), gMat)
    gMesh.rotation.x = -Math.PI / 2
    gMesh.receiveShadow = true
    this.scene.add(gMesh)
    this.physics.addStaticCollider(new THREE.Vector3(0, 0, 0), new THREE.Vector3(75, 0.1, 75), 'ground')

    // Куртинные стены с проёмом под ворота
    const wallH = 7
    const segs: Array<[number, number, number, number]> = [
      [-40, -75, 70, 2], [40, -75, 70, 2], [-40, 75, 70, 2], [40, 75, 70, 2],
      [-75, 0, 2, 150], [75, 0, 2, 150],
    ]
    for (const [x, z, w, d] of segs) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), stoneMat)
      m.position.set(x, wallH / 2, z)
      m.castShadow = true; m.receiveShadow = true
      this.scene.add(m)
      this.physics.addStaticCollider(new THREE.Vector3(x, wallH / 2, z), new THREE.Vector3(w / 2, wallH / 2, d / 2), 'wall')
    }

    // Зубцы инстансами
    const merlonGeo = new THREE.BoxGeometry(1.2, 1.3, 2.2)
    const merlons: THREE.Matrix4[] = []
    const tmp = new THREE.Object3D()
    for (let x = -72; x <= 72; x += 6) {
      if (Math.abs(x) < 8) continue
      for (const z of [-75, 75]) {
        tmp.position.set(x, wallH + 0.65, z); tmp.rotation.set(0, 0, 0); tmp.updateMatrix()
        merlons.push(tmp.matrix.clone())
      }
    }
    for (let z = -72; z <= 72; z += 6) {
      for (const x of [-75, 75]) {
        tmp.position.set(x, wallH + 0.65, z); tmp.rotation.set(0, Math.PI / 2, 0); tmp.updateMatrix()
        merlons.push(tmp.matrix.clone())
      }
    }
    const towerPos: Array<[number, number]> = [[-70, -70], [70, -70], [-70, 70], [70, 70]]
    for (const [tx, tz] of towerPos) {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2
        tmp.position.set(tx + Math.cos(a) * 3.6, 10.6, tz + Math.sin(a) * 3.6)
        tmp.rotation.set(0, -a, 0); tmp.updateMatrix()
        merlons.push(tmp.matrix.clone())
      }
    }
    const merlonMesh = new THREE.InstancedMesh(merlonGeo, stoneMat, merlons.length)
    merlons.forEach((m, i) => merlonMesh.setMatrixAt(i, m))
    merlonMesh.castShadow = true
    this.scene.add(merlonMesh)

    // Угловые башни с шатрами
    for (const [tx, tz] of towerPos) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.2, 10, 14), stoneMat)
      base.position.set(tx, 5, tz); base.castShadow = true; base.receiveShadow = true
      this.scene.add(base)
      const cap = new THREE.Mesh(new THREE.ConeGeometry(4.6, 4.5, 14), roofMat)
      cap.position.set(tx, 13.2, tz); cap.castShadow = true
      this.scene.add(cap)
      this.physics.addStaticCollider(new THREE.Vector3(tx, 5, tz), new THREE.Vector3(4, 5, 4), 'tower')
    }

    // Воротные башни + порткулис
    for (const gz of [-75, 75]) {
      for (const gx of [-6, 6]) {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 9, 12), stoneMat)
        t.position.set(gx, 4.5, gz); t.castShadow = true
        this.scene.add(t)
        const c = new THREE.Mesh(new THREE.ConeGeometry(3, 3, 12), roofMat)
        c.position.set(gx, 10.5, gz); c.castShadow = true
        this.scene.add(c)
        this.physics.addStaticCollider(new THREE.Vector3(gx, 4.5, gz), new THREE.Vector3(2.6, 4.5, 2.6), 'gateTower')
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(14, 2.5, 3), stoneMat)
      lintel.position.set(0, 8, gz); lintel.castShadow = true
      this.scene.add(lintel)
      for (let i = -2; i <= 2; i++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 6, 0.12), ironMat)
        bar.position.set(i * 1.6, 3.5, gz)
        this.scene.add(bar)
      }
    }

    // Донжон
    const keep = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.8, 14, 16), stoneMat)
    keep.position.set(0, 7, 0); keep.castShadow = true; keep.receiveShadow = true
    this.scene.add(keep)
    const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 6, 16), roofMat)
    keepRoof.position.set(0, 17, 0); keepRoof.castShadow = true
    this.scene.add(keepRoof)
    this.physics.addStaticCollider(new THREE.Vector3(0, 7, 0), new THREE.Vector3(5.4, 7, 5.4), 'keep')
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4, 6), woodMat)
    pole.position.set(0, 22, 0)
    this.scene.add(pole)
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), bannerMat)
    flag.position.set(1.2, 23, 0)
    this.scene.add(flag)
    this.banners.push(flag)

    // Дома с черепицей, окнами, дверьми
    for (const [hx, hz] of [[-30, -30], [30, -30], [-30, 30], [30, 30]] as Array<[number, number]>) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(8, 4, 8), stoneMat)
      base.position.set(hx, 2, hz); base.castShadow = true; base.receiveShadow = true
      this.scene.add(base)
      const r = new THREE.Mesh(new THREE.ConeGeometry(6.4, 3.2, 4), roofMat)
      r.position.set(hx, 5.6, hz); r.rotation.y = Math.PI / 4; r.castShadow = true
      this.scene.add(r)
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.3, 0.12), woodMat)
      door.position.set(hx, 1.15, hz + 4.05)
      this.scene.add(door)
      for (const wx of [-2.2, 2.2]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.1), ironMat)
        win.position.set(hx + wx, 2.4, hz + 4.03)
        this.scene.add(win)
      }
      this.physics.addStaticCollider(new THREE.Vector3(hx, 2, hz), new THREE.Vector3(4, 2, 4), 'house')
    }

    // Колодец
    const well = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 1, 12), stoneMat)
    well.position.set(14, 0.5, 14); well.castShadow = true
    this.scene.add(well)
    const wellRoof = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.2, 6), roofMat)
    wellRoof.position.set(14, 3, 14); wellRoof.castShadow = true
    this.scene.add(wellRoof)
    for (const px of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2, 6), woodMat)
      post.position.set(14 + px, 1.5, 14)
      this.scene.add(post)
    }

    // Знамёна на стенах
    for (const [bx, bz] of [[-40, -74], [40, -74], [-40, 74], [40, 74], [-74, -40], [74, 40]] as Array<[number, number]>) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.6), bannerMat)
      b.position.set(bx, 5.4, bz)
      if (Math.abs(bx) > 70) b.rotation.y = Math.PI / 2
      this.scene.add(b)
      this.banners.push(b)
    }

    // Факелы у ворот
    for (const gz of [-72, 72]) {
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff7722 }))
      flame.position.set(6, 6.4, gz)
      this.scene.add(flame)
      this.flames.push(flame)
      const l = new THREE.PointLight(0xff7722, 1.4, 16)
      l.position.set(6, 6.6, gz)
      this.scene.add(l)
      this.torchLights.push(l)
    }

    // Трава инстансами
    const bladeGeo = new THREE.PlaneGeometry(0.08, 0.4)
    bladeGeo.translate(0, 0.2, 0)
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x5d8040, roughness: 0.9, side: THREE.DoubleSide })
    const grass = new THREE.InstancedMesh(bladeGeo, bladeMat, 600)
    const col = new THREE.Color()
    for (let i = 0; i < 600; i++) {
      tmp.position.set((Math.random() - 0.5) * 140, 0, (Math.random() - 0.5) * 140)
      tmp.rotation.set(0, Math.random() * Math.PI, 0)
      tmp.scale.setScalar(0.7 + Math.random() * 0.9)
      tmp.updateMatrix()
      grass.setMatrixAt(i, tmp.matrix)
      col.setHSL(0.24 + Math.random() * 0.06, 0.45, 0.28 + Math.random() * 0.14)
      grass.setColorAt(i, col)
    }
    grass.receiveShadow = true
    this.scene.add(grass)

    // Бочки и ящики
    for (const [bx, bz] of [[-24, -24], [-22.5, -24], [24, 24], [16, 12]] as Array<[number, number]>) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 12), woodMat)
      barrel.position.set(bx, 0.55, bz); barrel.castShadow = true
      this.scene.add(barrel)
    }
  }

  public update(deltaTime: number, windX: number, windZ: number): void {
    this.time += deltaTime
    for (let i = 0; i < this.banners.length; i++) {
      const b = this.banners[i]
      b.rotation.z = Math.sin(this.time * 2.2 + i) * 0.07 + windX * 0.02
      b.rotation.x = Math.sin(this.time * 1.7 + i * 2) * 0.05 + windZ * 0.02
    }
    for (let i = 0; i < this.flames.length; i++) {
      const f = 1 + Math.sin(this.time * 11 + i * 3) * 0.18
      this.flames[i].scale.setScalar(f)
      this.torchLights[i].intensity = 1.2 + Math.sin(this.time * 13 + i) * 0.35
    }
  }
}
