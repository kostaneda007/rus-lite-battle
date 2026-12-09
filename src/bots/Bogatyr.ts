import * as THREE from 'three'

const C = {
  steel: 0x6a6f78, gold: 0xc9a227, leather: 0x6b4423, mail: 0x8b8f96,
  red: 0x8b1a1a, blue: 0x1e3a6e, skin: 0xd4a574, blade: 0xc8ccd2, beard: 0x8a6a3a,
}

function mat(color: number, metalness: number = 0.3, roughness: number = 0.6): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness })
}

export type BogatyrRole = 'melee' | 'archer'

export class Bogatyr {
  public mesh: THREE.Group
  public role: BogatyrRole
  public health: number = 100
  public maxHealth: number = 100
  public isAlive: boolean = true

  private bodyParts: {
    torso: THREE.Object3D; head: THREE.Object3D; helmet: THREE.Object3D
    shield: THREE.Object3D; sword: THREE.Object3D
    leftArm: THREE.Object3D; rightArm: THREE.Object3D
    legL: THREE.Object3D; legR: THREE.Object3D
  }
  private armorMat: THREE.MeshStandardMaterial
  private mailMat: THREE.MeshStandardMaterial
  private bowString: THREE.Mesh | null = null
  private bowArrow: THREE.Mesh | null = null
  private breathPhase: number = 0
  private walkPhase: number = 0
  private lastPos: THREE.Vector3 | null = null
  private healthBar: THREE.Mesh
  private healthBarBg: THREE.Mesh

  constructor(role: BogatyrRole = 'melee') {
    this.role = role
    this.mesh = new THREE.Group()
    this.armorMat = mat(C.steel, 0.7, 0.4)
    this.mailMat = mat(C.mail, 0.8, 0.35)
    this.bodyParts = this.buildBody()
    this.healthBar = this.createHealthBar()
    this.healthBarBg = this.createHealthBarBg()
  }

  private buildBody() {
    const gold = mat(C.gold, 0.9, 0.25)
    const leather = mat(C.leather, 0.1, 0.85)
    const red = mat(C.red, 0.1, 0.8)
    const blue = mat(C.blue, 0.1, 0.8)
    const skin = mat(C.skin, 0, 0.9)
    const blade = mat(C.blade, 0.95, 0.15)
    const blueCloak = new THREE.MeshStandardMaterial({ color: C.blue, roughness: 0.85, side: THREE.DoubleSide })

    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
      const mesh = new THREE.Mesh(geo, m)
      mesh.position.set(x, y, z)
      mesh.castShadow = true
      parent.add(mesh)
      return mesh
    }

    const legL = new THREE.Group()
    const legR = new THREE.Group()
    for (const [group, side] of [[legL, -1], [legR, 1]] as Array<[THREE.Group, number]>) {
      group.position.set(side * 0.15, 0.78, 0)
      const pants = add(group, new THREE.SphereGeometry(0.15, 8, 6), blue, 0, -0.22, 0)
      pants.scale.set(1, 1.3, 1)
      add(group, new THREE.CylinderGeometry(0.11, 0.12, 0.3, 8), leather, 0, -0.58, 0)
      add(group, new THREE.BoxGeometry(0.14, 0.1, 0.26), leather, 0, -0.72, 0.05)
      this.mesh.add(group)
    }

    const skirtRows: Array<[number, number, number]> = [[0.84, 0.30, 0.34], [0.96, 0.32, 0.36], [1.08, 0.34, 0.38]]
    for (const [y, rt, rb] of skirtRows) {
      add(this.mesh, new THREE.CylinderGeometry(rt, rb, 0.12, 10), this.armorMat, 0, y, 0)
      const rim = add(this.mesh, new THREE.TorusGeometry(rb, 0.012, 6, 14), gold, 0, y - 0.06, 0)
      rim.rotation.x = Math.PI / 2
    }

    const torso = new THREE.Group()
    add(torso, new THREE.CylinderGeometry(0.28, 0.30, 0.5, 10), this.mailMat, 0, 1.38, 0)
    for (let r = 0; r < 4; r++) {
      const y = 1.22 + r * 0.11
      add(torso, new THREE.CylinderGeometry(0.30, 0.31, 0.09, 10), this.armorMat, 0, y, 0)
      for (let i = 0; i < 6; i++) {
        const a = -0.6 + i * 0.24
        add(torso, new THREE.SphereGeometry(0.016, 6, 4), gold, Math.sin(a) * 0.31, y, Math.cos(a) * 0.31)
      }
    }
    add(torso, new THREE.BoxGeometry(0.06, 0.45, 0.02), leather, -0.12, 1.38, 0.29)
    add(torso, new THREE.BoxGeometry(0.06, 0.45, 0.02), leather, 0.12, 1.38, 0.29)
    this.mesh.add(torso)

    add(this.mesh, new THREE.CylinderGeometry(0.32, 0.32, 0.08, 10), leather, 0, 1.14, 0)
    add(this.mesh, new THREE.BoxGeometry(0.1, 0.08, 0.03), gold, 0, 1.14, 0.32)
    add(this.mesh, new THREE.BoxGeometry(0.14, 0.16, 0.08), leather, 0.24, 1.04, 0.24)

    const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 1.1, 12, 1, true, Math.PI * 0.65, Math.PI * 0.7), blueCloak)
    cloak.position.set(0, 1.25, -0.06)
    cloak.castShadow = true
    this.mesh.add(cloak)
    const cloakTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.505, 0.52, 0.06, 12, 1, true, Math.PI * 0.65, Math.PI * 0.7), new THREE.MeshStandardMaterial({ color: C.gold, metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide }))
    cloakTrim.position.set(0, 0.72, -0.06)
    this.mesh.add(cloakTrim)

    const leftArm = new THREE.Group()
    const rightArm = new THREE.Group()
    for (const [group, side] of [[leftArm, -1], [rightArm, 1]] as Array<[THREE.Group, number]>) {
      const sleeve = add(group, new THREE.CylinderGeometry(0.07, 0.08, 0.32, 8), red, side * 0.40, 1.36, 0)
      sleeve.rotation.z = side * 0.25
      add(group, new THREE.CylinderGeometry(0.08, 0.09, 0.26, 8), this.armorMat, side * 0.46, 1.06, 0.04)
      const trim = add(group, new THREE.TorusGeometry(0.085, 0.012, 6, 10), gold, side * 0.46, 1.18, 0.04)
      trim.rotation.x = Math.PI / 2
      add(group, new THREE.SphereGeometry(0.06, 8, 6), skin, side * 0.47, 0.90, 0.08)
      const pauldron = add(group, new THREE.SphereGeometry(0.15, 10, 6), this.armorMat, side * 0.36, 1.54, 0)
      pauldron.scale.set(1, 0.65, 1)
      const pRim = add(group, new THREE.TorusGeometry(0.14, 0.012, 6, 12), gold, side * 0.36, 1.50, 0)
      pRim.rotation.x = Math.PI / 2
      this.mesh.add(group)
    }

    const head = new THREE.Group()
    add(head, new THREE.SphereGeometry(0.17, 10, 8), skin, 0, 1.72, 0)
    const beard = add(head, new THREE.ConeGeometry(0.07, 0.22, 8), mat(C.beard, 0, 0.9), 0, 1.58, 0.10)
    beard.rotation.x = Math.PI
    this.mesh.add(head)

    const helmet = new THREE.Group()
    const dome = add(helmet, new THREE.SphereGeometry(0.19, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), this.armorMat, 0, 1.78, 0)
    dome.scale.set(1, 1.25, 1)
    add(helmet, new THREE.ConeGeometry(0.045, 0.22, 8), gold, 0, 2.06, 0)
    const band = add(helmet, new THREE.TorusGeometry(0.19, 0.02, 6, 14), gold, 0, 1.79, 0)
    band.rotation.x = Math.PI / 2
    add(helmet, new THREE.CylinderGeometry(0.20, 0.24, 0.26, 10, 1, true), this.mailMat, 0, 1.64, 0)
    this.mesh.add(helmet)

    let shield: THREE.Object3D = new THREE.Group()
    let sword: THREE.Object3D = new THREE.Group()

    if (this.role === 'melee') {
      const shieldGroup = new THREE.Group()
      const disc = add(shieldGroup, new THREE.CylinderGeometry(0.34, 0.34, 0.05, 18), red, 0, 0, 0)
      disc.rotation.x = Math.PI / 2
      add(shieldGroup, new THREE.TorusGeometry(0.34, 0.02, 6, 18), gold, 0, 0, 0)
      add(shieldGroup, new THREE.SphereGeometry(0.07, 10, 8), gold, 0, 0, 0.04)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const ray = add(shieldGroup, new THREE.ConeGeometry(0.03, 0.22, 6), gold, Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0.03)
        ray.rotation.z = a - Math.PI / 2
      }
      shieldGroup.position.set(-0.52, 1.0, 0.16)
      this.mesh.add(shieldGroup)
      shield = shieldGroup

      const swordGroup = new THREE.Group()
      add(swordGroup, new THREE.BoxGeometry(0.04, 0.75, 0.012), blade, 0, 0.42, 0)
      add(swordGroup, new THREE.BoxGeometry(0.16, 0.03, 0.03), gold, 0, 0.03, 0)
      add(swordGroup, new THREE.CylinderGeometry(0.02, 0.02, 0.12, 6), leather, 0, -0.04, 0)
      add(swordGroup, new THREE.SphereGeometry(0.03, 8, 6), gold, 0, -0.12, 0)
      swordGroup.position.set(0.52, 0.92, 0.16)
      swordGroup.rotation.z = -0.2
      this.mesh.add(swordGroup)
      sword = swordGroup
    } else {
      const bowGroup = new THREE.Group()
      const limbGeo = new THREE.TorusGeometry(0.3, 0.018, 8, 20, Math.PI)
      limbGeo.rotateZ(Math.PI / 2)
      limbGeo.rotateY(-Math.PI / 2)
      bowGroup.add(new THREE.Mesh(limbGeo, leather))
      this.bowString = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.6, 4), new THREE.MeshBasicMaterial({ color: 0xddddcc }))
      bowGroup.add(this.bowString)
      this.bowArrow = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.5, 6), mat(C.leather, 0.1, 0.8))
      this.bowArrow.rotation.x = Math.PI / 2
      this.bowArrow.position.z = -0.25
      bowGroup.add(this.bowArrow)
      bowGroup.position.set(-0.15, 1.25, 0.35)
      this.mesh.add(bowGroup)
      sword = bowGroup
      const quiver = add(this.mesh, new THREE.CylinderGeometry(0.09, 0.09, 0.5, 8), leather, 0.2, 1.3, -0.28)
      quiver.rotation.z = 0.3
      for (let i = 0; i < 3; i++) {
        const a = add(this.mesh, new THREE.CylinderGeometry(0.008, 0.008, 0.3, 4), mat(C.leather, 0.1, 0.8), 0.2 + (i - 1) * 0.03, 1.6, -0.28)
        a.rotation.z = 0.3
      }
    }

    return { torso, head, helmet, shield, sword, leftArm, rightArm, legL, legR }
  }

  private createHealthBar(): THREE.Mesh {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.08), new THREE.MeshBasicMaterial({ color: 0x00ff00 }))
    bar.position.y = 2.35
    return bar
  }

  private createHealthBarBg(): THREE.Mesh {
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.12), new THREE.MeshBasicMaterial({ color: 0x000000 }))
    bg.position.y = 2.35
    bg.position.z = -0.01
    return bg
  }

  public update(deltaTime: number): void {
    if (!this.isAlive) return

    // Первый кадр после спавна/респавна: запоминаем позицию, без скачка фазы
    if (!this.lastPos) {
      this.lastPos = this.mesh.position.clone()
      return
    }

    const dx = this.mesh.position.x - this.lastPos.x
    const dz = this.mesh.position.z - this.lastPos.z
    let speed = Math.sqrt(dx * dx + dz * dz) / Math.max(deltaTime, 0.0001)
    if (speed > 8) speed = 0 // защита от рывков/телепортов
    this.lastPos.set(this.mesh.position.x, 0, this.mesh.position.z)

    // Тело всегда на земле — парения нет
    this.mesh.position.y = 0

    if (speed > 0.15) {
      this.walkPhase += deltaTime * (3 + speed * 1.2)
      const sw = Math.sin(this.walkPhase) * 0.35
      this.bodyParts.legL.rotation.x = sw
      this.bodyParts.legR.rotation.x = -sw
      if (this.role === 'melee') {
        this.bodyParts.leftArm.rotation.x = -sw * 0.3
        this.bodyParts.rightArm.rotation.x = sw * 0.3
      }
    } else {
      this.bodyParts.legL.rotation.x *= 0.8
      this.bodyParts.legR.rotation.x *= 0.8
      if (this.role === 'melee') {
        this.bodyParts.leftArm.rotation.x *= 0.8
        this.bodyParts.rightArm.rotation.x *= 0.8
      }
    }

    // Покачивание — локально, не поднимая меш
    this.breathPhase += deltaTime * 2
    const breath = Math.sin(this.breathPhase) * 0.02
    this.bodyParts.torso.position.y = breath
    this.bodyParts.head.position.y = breath
    this.bodyParts.helmet.position.y = breath
    if (this.role === 'melee') {
      this.bodyParts.shield.rotation.z = Math.sin(this.breathPhase * 0.7) * 0.05
      this.bodyParts.sword.rotation.z = -0.2 + Math.sin(this.breathPhase * 0.5) * 0.03
    }
  }

  public setDraw(p: number): void {
    if (this.role !== 'archer' || !this.bowString || !this.bowArrow) return
    this.bowString.position.z = p * 0.16
    this.bowArrow.position.z = p * 0.16 - 0.25
    this.bodyParts.rightArm.rotation.x = -0.3 - p * 0.5
  }

  public takeDamage(amount: number): boolean {
    this.health = Math.max(0, this.health - amount)
    this.updateHealthBar()
    this.armorMat.emissive.setHex(0xff0000)
    this.armorMat.emissiveIntensity = 0.5
    this.mailMat.emissive.setHex(0xff0000)
    this.mailMat.emissiveIntensity = 0.5
    setTimeout(() => {
      this.armorMat.emissive.setHex(0x000000)
      this.mailMat.emissive.setHex(0x000000)
    }, 100)
    if (this.health <= 0) {
      this.die()
      return true
    }
    return false
  }

  private updateHealthBar(): void {
    const ratio = this.health / this.maxHealth
    const m = this.healthBar.material as THREE.MeshBasicMaterial
    m.color.setRGB(1 - ratio, ratio, 0)
    this.healthBar.scale.x = ratio
  }

  private die(): void {
    this.isAlive = false
    this.mesh.rotation.x = -Math.PI / 2
    this.mesh.position.y = 0.3
    this.healthBar.visible = false
    this.healthBarBg.visible = false
  }

  public addHealthBarToScene(): void {
    this.mesh.add(this.healthBarBg)
    this.mesh.add(this.healthBar)
  }
}
