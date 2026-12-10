import * as THREE from 'three'

const C = {
  armor: 0x8a8f98,
  gold: 0xe8c84a,
  leather: 0x7a5230,
  chainmail: 0xa8adb4,
  red: 0xa82828,
  blue: 0x2e5090,
  skin: 0xd4a574,
  blade: 0xd8dce2,
  beard: 0x8a6a3a,
  helmet: 0x6a6f78,
}

function mat(color: number, metalness: number = 0.4, roughness: number = 0.6): THREE.MeshStandardMaterial {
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
    torso: THREE.Object3D
    head: THREE.Object3D
    helmet: THREE.Object3D
    shield: THREE.Object3D
    sword: THREE.Object3D
    leftArm: THREE.Object3D
    rightArm: THREE.Object3D
    legL: THREE.Object3D
    legR: THREE.Object3D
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
    this.armorMat = mat(C.armor, 0.5, 0.5)
    this.mailMat = mat(C.chainmail, 0.6, 0.4)
    this.bodyParts = this.buildBody()
    this.healthBar = this.createHealthBar()
    this.healthBarBg = this.createHealthBarBg()
  }

  private buildBody() {
    const gold = mat(C.gold, 0.7, 0.3)
    const leather = mat(C.leather, 0.1, 0.8)
    const red = mat(C.red, 0.1, 0.8)
    const blue = mat(C.blue, 0.1, 0.85)
    const skin = mat(C.skin, 0.0, 0.9)
    const blade = mat(C.blade, 0.8, 0.2)
    const helmetMat = mat(C.helmet, 0.6, 0.4)
    const cloakMat = new THREE.MeshStandardMaterial({ 
      color: C.blue, 
      roughness: 0.85, 
      side: THREE.DoubleSide 
    })

    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
      const mesh = new THREE.Mesh(geo, m)
      mesh.position.set(x, y, z)
      mesh.castShadow = true
      parent.add(mesh)
      return mesh
    }

    // Ноги с сапогами
    const legL = new THREE.Group()
    const legR = new THREE.Group()
    for (const [group, side] of [[legL, -1], [legR, 1]] as Array<[THREE.Group, number]>) {
      group.position.set(side * 0.15, 0.78, 0)
      // Штаны
      const pants = add(group, new THREE.CylinderGeometry(0.12, 0.14, 0.5, 8), blue, 0, -0.25, 0)
      // Сапоги
      add(group, new THREE.BoxGeometry(0.16, 0.25, 0.2), leather, 0, -0.6, 0)
      this.mesh.add(group)
    }

    // Кольчужная юбка (3 слоя)
    for (let i = 0; i < 3; i++) {
      const y = 0.85 + i * 0.12
      const r = 0.32 + i * 0.02
      add(this.mesh, new THREE.CylinderGeometry(r, r + 0.02, 0.1, 12), this.mailMat, 0, y, 0)
    }

    // Торс с кольчужным доспехом
    const torso = new THREE.Group()
    // Основная кольчуга
    add(torso, new THREE.CylinderGeometry(0.3, 0.32, 0.6, 12), this.mailMat, 0, 1.3, 0)
    // Нагрудник
    add(torso, new THREE.BoxGeometry(0.5, 0.4, 0.15), this.armorMat, 0, 1.35, 0.15)
    // Застежки
    for (let i = 0; i < 3; i++) {
      add(torso, new THREE.SphereGeometry(0.02, 6, 6), gold, 0, 1.15 + i * 0.1, 0.23)
    }
    this.mesh.add(torso)

    // Пояс
    add(this.mesh, new THREE.CylinderGeometry(0.33, 0.33, 0.08, 12), leather, 0, 1.05, 0)
    add(this.mesh, new THREE.BoxGeometry(0.12, 0.1, 0.05), gold, 0, 1.05, 0.33)

    // Плащ сзади
    const cloak = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.55, 1.2, 12, 1, true, Math.PI * 0.6, Math.PI * 0.8),
      cloakMat
    )
    cloak.position.set(0, 1.2, -0.1)
    cloak.castShadow = true
    this.mesh.add(cloak)

    // Руки с наплечниками
    const leftArm = new THREE.Group()
    const rightArm = new THREE.Group()
    for (const [group, side] of [[leftArm, -1], [rightArm, 1]] as Array<[THREE.Group, number]>) {
      // Наплечник
      const pauldron = add(group, new THREE.SphereGeometry(0.16, 10, 8), this.armorMat, side * 0.38, 1.52, 0)
      pauldron.scale.set(1, 0.7, 1)
      add(group, new THREE.TorusGeometry(0.15, 0.015, 6, 12), gold, side * 0.38, 1.48, 0)
      // Рукав
      add(group, new THREE.CylinderGeometry(0.08, 0.09, 0.35, 8), red, side * 0.42, 1.3, 0)
      // Кольчужная часть
      add(group, new THREE.CylinderGeometry(0.09, 0.1, 0.3, 8), this.mailMat, side * 0.44, 1.0, 0)
      // Кисть
      add(group, new THREE.SphereGeometry(0.06, 8, 6), skin, side * 0.46, 0.85, 0)
      this.mesh.add(group)
    }

    // Голова
    const head = new THREE.Group()
    add(head, new THREE.SphereGeometry(0.18, 10, 8), skin, 0, 1.75, 0)
    // Борода
    const beard = add(head, new THREE.ConeGeometry(0.08, 0.25, 8), mat(C.beard, 0, 0.9), 0, 1.6, 0.12)
    beard.rotation.x = Math.PI
    this.mesh.add(head)

    // Шлем с гребнем
    const helmet = new THREE.Group()
    // Основа шлема
    const dome = add(helmet, new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), helmetMat, 0, 1.8, 0)
    dome.scale.set(1, 1.3, 1)
    // Гребень
    add(helmet, new THREE.BoxGeometry(0.04, 0.15, 0.35), gold, 0, 2.05, 0)
    // Носовая часть
    add(helmet, new THREE.BoxGeometry(0.06, 0.12, 0.08), helmetMat, 0, 1.72, 0.18)
    // Окантовка
    add(helmet, new THREE.TorusGeometry(0.2, 0.02, 6, 16), gold, 0, 1.8, 0)
    this.mesh.add(helmet)

    let shield: THREE.Object3D = new THREE.Group()
    let sword: THREE.Object3D = new THREE.Group()

    if (this.role === 'melee') {
      // Щит с солнцем
      const shieldGroup = new THREE.Group()
      const disc = add(shieldGroup, new THREE.CylinderGeometry(0.36, 0.36, 0.06, 18), red, 0, 0, 0)
      disc.rotation.x = Math.PI / 2
      // Обод
      add(shieldGroup, new THREE.TorusGeometry(0.36, 0.025, 6, 20), gold, 0, 0, 0)
      // Центральный умбон
      add(shieldGroup, new THREE.SphereGeometry(0.08, 10, 8), gold, 0, 0, 0.04)
      // Лучи солнца
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const ray = add(shieldGroup, new THREE.ConeGeometry(0.035, 0.25, 6), gold, Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.03)
        ray.rotation.z = a - Math.PI / 2
      }
      shieldGroup.position.set(-0.55, 1.0, 0.18)
      this.mesh.add(shieldGroup)
      shield = shieldGroup

      // Меч
      const swordGroup = new THREE.Group()
      // Клинок
      add(swordGroup, new THREE.BoxGeometry(0.05, 0.85, 0.015), blade, 0, 0.45, 0)
      // Гарда
      add(swordGroup, new THREE.BoxGeometry(0.18, 0.04, 0.04), gold, 0, 0.02, 0)
      // Рукоять
      add(swordGroup, new THREE.CylinderGeometry(0.025, 0.025, 0.15, 6), leather, 0, -0.08, 0)
      // Навершие
      add(swordGroup, new THREE.SphereGeometry(0.035, 8, 6), gold, 0, -0.16, 0)
      swordGroup.position.set(0.55, 0.9, 0.18)
      swordGroup.rotation.z = -0.15
      this.mesh.add(swordGroup)
      sword = swordGroup
    } else {
      // Лук
      const bowGroup = new THREE.Group()
      const limbGeo = new THREE.TorusGeometry(0.32, 0.02, 8, 24, Math.PI)
      limbGeo.rotateZ(Math.PI / 2)
      limbGeo.rotateY(-Math.PI / 2)
      bowGroup.add(new THREE.Mesh(limbGeo, leather))
      this.bowString = new THREE.Mesh(
        new THREE.CylinderGeometry(0.004, 0.004, 0.65, 4),
        new THREE.MeshBasicMaterial({ color: 0xddddcc })
      )
      bowGroup.add(this.bowString)
      this.bowArrow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.55, 6),
        mat(C.leather, 0.1, 0.8)
      )
      this.bowArrow.rotation.x = Math.PI / 2
      this.bowArrow.position.z = -0.28
      bowGroup.add(this.bowArrow)
      bowGroup.position.set(-0.18, 1.28, 0.38)
      this.mesh.add(bowGroup)
      sword = bowGroup
      
      // Колчан
      const quiver = add(this.mesh, new THREE.CylinderGeometry(0.1, 0.1, 0.55, 8), leather, 0.22, 1.3, -0.3)
      quiver.rotation.z = 0.25
      // Стрелы в колчане
      for (let i = 0; i < 4; i++) {
        const a = add(this.mesh, new THREE.CylinderGeometry(0.008, 0.008, 0.35, 4), mat(C.leather, 0.1, 0.8), 
          0.22 + (i - 1.5) * 0.035, 1.6, -0.3)
        a.rotation.z = 0.25
      }
    }

    return { torso, head, helmet, shield, sword, leftArm, rightArm, legL, legR }
  }

  private createHealthBar(): THREE.Mesh {
    const bar = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.1),
      new THREE.MeshBasicMaterial({ color: 0x00ff00 })
    )
    bar.position.y = 2.4
    return bar
  }

  private createHealthBarBg(): THREE.Mesh {
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.14),
      new THREE.MeshBasicMaterial({ color: 0x000000 })
    )
    bg.position.y = 2.4
    bg.position.z = -0.01
    return bg
  }

  public update(deltaTime: number): void {
    if (!this.isAlive) return
    
    if (!this.lastPos) {
      this.lastPos = this.mesh.position.clone()
      return
    }

    const dx = this.mesh.position.x - this.lastPos.x
    const dz = this.mesh.position.z - this.lastPos.z
    let speed = Math.sqrt(dx * dx + dz * dz) / Math.max(deltaTime, 0.0001)
    if (speed > 8) speed = 0
    this.lastPos.set(this.mesh.position.x, 0, this.mesh.position.z)
    
    // Тело на земле
    this.mesh.position.y = 0

    // Анимация ходьбы
    if (speed > 0.15) {
      this.walkPhase += deltaTime * (3.5 + speed * 1.5)
      const sw = Math.sin(this.walkPhase) * 0.4
      this.bodyParts.legL.rotation.x = sw
      this.bodyParts.legR.rotation.x = -sw
      if (this.role === 'melee') {
        this.bodyParts.leftArm.rotation.x = -sw * 0.35
        this.bodyParts.rightArm.rotation.x = sw * 0.35
      }
    } else {
      this.bodyParts.legL.rotation.x *= 0.85
      this.bodyParts.legR.rotation.x *= 0.85
      if (this.role === 'melee') {
        this.bodyParts.leftArm.rotation.x *= 0.85
        this.bodyParts.rightArm.rotation.x *= 0.85
      }
    }

    // Дыхание
    this.breathPhase += deltaTime * 2.5
    const breath = Math.sin(this.breathPhase) * 0.018
    this.bodyParts.torso.position.y = breath
    this.bodyParts.head.position.y = breath
    this.bodyParts.helmet.position.y = breath
    
    if (this.role === 'melee') {
      this.bodyParts.shield.rotation.z = Math.sin(this.breathPhase * 0.8) * 0.04
      this.bodyParts.sword.rotation.z = -0.15 + Math.sin(this.breathPhase * 0.6) * 0.025
    }
  }

  public setDraw(p: number): void {
    if (this.role !== 'archer' || !this.bowString || !this.bowArrow) return
    this.bowString.position.z = p * 0.18
    this.bowArrow.position.z = p * 0.18 - 0.28
    this.bodyParts.rightArm.rotation.x = -0.35 - p * 0.55
  }

  public takeDamage(amount: number): boolean {
    this.health = Math.max(0, this.health - amount)
    this.updateHealthBar()
    
    // Вспышка при уроне
    this.armorMat.emissive.setHex(0xff0000)
    this.armorMat.emissiveIntensity = 0.6
    this.mailMat.emissive.setHex(0xff0000)
    this.mailMat.emissiveIntensity = 0.6
    setTimeout(() => {
      this.armorMat.emissive.setHex(0x000000)
      this.mailMat.emissive.setHex(0x000000)
    }, 120)
    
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
    this.mesh.position.y = 0.35
    this.healthBar.visible = false
    this.healthBarBg.visible = false
  }

  public addHealthBarToScene(): void {
    this.mesh.add(this.healthBarBg)
    this.mesh.add(this.healthBar)
  }
}
