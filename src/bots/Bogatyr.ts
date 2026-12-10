import * as THREE from 'three'

const C = {
  armor: 0x8a8f98,
  armorDark: 0x6a6f78,
  gold: 0xe8c84a,
  leather: 0x7a5230,
  leatherDark: 0x4a2f18,
  mail: 0xb8bec4,
  red: 0xa82828,
  blue: 0x2e5090,
  skin: 0xd4a574,
  blade: 0xd8dce2,
  beard: 0x8a6a3a,
  helmet: 0x7a7f88,
}



function createNormalMap(size: number = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  
  // Базовый нормальный цвет (плоская поверхность)
  ctx.fillStyle = '#8080ff';
  ctx.fillRect(0, 0, size, size);
  
  // Рисуем заклёпки как bumps
  for (let i = 0; i < 20; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 3 + Math.random() * 4;
    
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.5, '#c0c0ff');
    grad.addColorStop(1, '#8080ff');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  
  // Горизонтальные линии (пластины)
  for (let y = 0; y < size; y += 16) {
    ctx.fillStyle = '#6060ff';
    ctx.fillRect(0, y, size, 2);
    ctx.fillStyle = '#a0a0ff';
    ctx.fillRect(0, y + 2, size, 1);
  }
  
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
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
    leftLeg: THREE.Object3D
    rightLeg: THREE.Object3D
    cloak: THREE.Object3D
  }
  private armorMat: THREE.MeshStandardMaterial
  private mailMat: THREE.MeshStandardMaterial
  private leatherMat: THREE.MeshStandardMaterial
  private goldMat: THREE.MeshStandardMaterial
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
    this.armorMat = mat(C.armor, 0.55, 0.45)
    this.armorMat.normalMap = createNormalMap()
    this.armorMat.normalScale = new THREE.Vector2(0.8, 0.8)
    this.mailMat = mat(C.mail, 0.6, 0.5)
    this.mailMat.normalMap = createNormalMap(64)
    this.mailMat.normalScale = new THREE.Vector2(1.2, 1.2)
    this.leatherMat = mat(C.leather, 0.1, 0.85)
    this.goldMat = mat(C.gold, 0.7, 0.3)
    this.bodyParts = this.buildBody()
    this.healthBar = this.createHealthBar()
    this.healthBarBg = this.createHealthBarBg()
  }

  private buildBody() {
    const red = mat(C.red, 0.1, 0.8)
    const blue = mat(C.blue, 0.1, 0.85)
    const skin = mat(C.skin, 0.0, 0.9)
    const blade = mat(C.blade, 0.8, 0.2)
    const helmetMat = mat(C.helmet, 0.6, 0.4)
    const cloakMat = new THREE.MeshStandardMaterial({
      color: C.blue,
      roughness: 0.85,
      side: THREE.DoubleSide,
    })

    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
      const mesh = new THREE.Mesh(geo, m)
      mesh.position.set(x, y, z)
      mesh.castShadow = true
      parent.add(mesh)
      return mesh
    }

    // === НОГИ С СУСТАВАМИ ===
    const leftLeg = new THREE.Group()
    const rightLeg = new THREE.Group()

    for (const [group, side] of [[leftLeg, -1], [rightLeg, 1]] as Array<[THREE.Group, number]>) {
      group.position.set(side * 0.14, 0, 0)

      // Бедро (кольчужные штаны)
      const thigh = add(group, new THREE.CylinderGeometry(0.11, 0.10, 0.45, 8), this.mailMat, 0, 0.55, 0)
      // Наколенник
      add(group, new THREE.SphereGeometry(0.11, 8, 6), this.armorMat, 0, 0.33, 0.02)
      // Голень (поножи)
      add(group, new THREE.CylinderGeometry(0.09, 0.08, 0.40, 8), this.armorMat, 0, 0.13, 0)
      // Сапог
      const boot = add(group, new THREE.BoxGeometry(0.14, 0.12, 0.22), this.leatherMat, 0, -0.06, 0.03)
      // Носок сапога
      add(group, new THREE.SphereGeometry(0.07, 6, 4), this.leatherMat, 0, -0.06, 0.12)

      this.mesh.add(group)
    }

    // === ЛАМЕЛЛЯРНАЯ ЮБКА (3 ряда пластин) ===
    for (let row = 0; row < 3; row++) {
      const y = 0.78 + row * 0.09
      const r = 0.28 + row * 0.02
      const skirt = add(this.mesh, new THREE.CylinderGeometry(r, r + 0.015, 0.08, 12), this.armorMat, 0, y, 0)
      // Заклёпки на каждом ряду
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        add(this.mesh, new THREE.SphereGeometry(0.012, 4, 4), this.goldMat,
          Math.cos(a) * (r + 0.01), y, Math.sin(a) * (r + 0.01))
      }
    }

    // === ТОРС ===
    const torso = new THREE.Group()

    // Кольчужная рубаха (основа)
    add(torso, new THREE.CylinderGeometry(0.26, 0.28, 0.55, 12), this.mailMat, 0, 1.25, 0)

    // Ламеллярный нагрудник (пластины)
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 5; col++) {
        const y = 1.05 + row * 0.11
        const x = (col - 2) * 0.10
        const plate = add(torso, new THREE.BoxGeometry(0.09, 0.10, 0.04), this.armorMat, x, y, 0.24)
        // Заклёпка в центре каждой пластины
        if (row % 2 === col % 2) {
          add(torso, new THREE.SphereGeometry(0.010, 4, 4), this.goldMat, x, y, 0.27)
        }
      }
    }

    // Наплечники
    for (const side of [-1, 1]) {
      const pauldron = add(torso, new THREE.SphereGeometry(0.14, 10, 8), this.armorMat, side * 0.32, 1.48, 0)
      pauldron.scale.set(1, 0.7, 1.1)
      // Кайма наплечника
      add(torso, new THREE.TorusGeometry(0.13, 0.015, 6, 12), this.goldMat, side * 0.32, 1.44, 0)
    }

    this.mesh.add(torso)

    // === ПОЯС ===
    add(this.mesh, new THREE.CylinderGeometry(0.29, 0.29, 0.10, 12), this.leatherMat, 0, 0.95, 0)
    // Пряжка
    add(this.mesh, new THREE.BoxGeometry(0.08, 0.08, 0.04), this.goldMat, 0, 0.95, 0.30)

    // === ПЛАЩ ===
    const cloak = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.50, 1.0, 12, 1, true, Math.PI * 0.6, Math.PI * 0.8),
      cloakMat
    )
    cloak.position.set(0, 1.20, -0.08)
    cloak.castShadow = true
    this.mesh.add(cloak)
    // Кайма плаща
    const cloakTrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.505, 0.52, 0.06, 12, 1, true, Math.PI * 0.6, Math.PI * 0.8),
      this.goldMat
    )
    cloakTrim.position.set(0, 0.72, -0.08)
    this.mesh.add(cloakTrim)

    // === РУКИ ===
    const leftArm = new THREE.Group()
    const rightArm = new THREE.Group()

    for (const [group, side] of [[leftArm, -1], [rightArm, 1]] as Array<[THREE.Group, number]>) {
      // Плечо (кольчужный рукав)
      add(group, new THREE.CylinderGeometry(0.08, 0.09, 0.25, 8), this.mailMat, side * 0.02, 1.40, 0)
      // Наруч (металлический)
      add(group, new THREE.CylinderGeometry(0.07, 0.08, 0.22, 8), this.armorMat, side * 0.02, 1.18, 0)
      // Кисть (кожа)
      add(group, new THREE.SphereGeometry(0.06, 8, 6), skin, side * 0.02, 1.04, 0)
      this.mesh.add(group)
    }

    // === ГОЛОВА ===
    const head = new THREE.Group()
    // Лицо
    add(head, new THREE.SphereGeometry(0.14, 10, 8), skin, 0, 1.65, 0)
    // Борода (конус)
    const beard = add(head, new THREE.ConeGeometry(0.07, 0.20, 8), mat(C.beard, 0, 0.9), 0, 1.52, 0.08)
    beard.rotation.x = Math.PI * 0.1
    this.mesh.add(head)

    // === ШЛЕМ С БАРМИЦЕЙ ===
    const helmet = new THREE.Group()
    // Купол шлема
    const dome = add(helmet, new THREE.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), helmetMat, 0, 1.72, 0)
    dome.scale.set(1, 1.25, 1)
    // Гребень (ребро жёсткости)
    add(helmet, new THREE.BoxGeometry(0.03, 0.12, 0.30), this.goldMat, 0, 1.88, 0)
    // Носовая часть
    add(helmet, new THREE.BoxGeometry(0.05, 0.10, 0.06), helmetMat, 0, 1.68, 0.14)
    // Окантовка
    add(helmet, new THREE.TorusGeometry(0.17, 0.018, 6, 16), this.goldMat, 0, 1.72, 0)
    // Бармица (кольчужная сетка на шее)
    const barmitza = add(helmet, new THREE.CylinderGeometry(0.18, 0.20, 0.15, 12, 1, true), this.mailMat, 0, 1.58, 0)
    this.mesh.add(helmet)

    // === ОРУЖИЕ ===
    let shield: THREE.Object3D = new THREE.Group()
    let sword: THREE.Object3D = new THREE.Group()

    if (this.role === 'melee') {
      // Щит (круглый, с солнцем)
      const shieldGroup = new THREE.Group()
      const disc = add(shieldGroup, new THREE.CylinderGeometry(0.32, 0.32, 0.05, 20), red, 0, 0, 0)
      disc.rotation.x = Math.PI / 2
      // Обод
      add(shieldGroup, new THREE.TorusGeometry(0.32, 0.022, 6, 20), this.goldMat, 0, 0, 0)
      // Умбон (центр)
      add(shieldGroup, new THREE.SphereGeometry(0.07, 10, 8), this.goldMat, 0, 0, 0.04)
      // 8 лучей солнца
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const ray = add(shieldGroup, new THREE.ConeGeometry(0.032, 0.22, 6), this.goldMat,
          Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0.03)
        ray.rotation.z = a - Math.PI / 2
      }
      shieldGroup.position.set(-0.48, 1.15, 0.18)
      this.mesh.add(shieldGroup)
      shield = shieldGroup

      // Меч (каролингский тип)
      const swordGroup = new THREE.Group()
      // Клинок
      add(swordGroup, new THREE.BoxGeometry(0.04, 0.75, 0.012), blade, 0, 0.40, 0)
      // Дол (желобок)
      add(swordGroup, new THREE.BoxGeometry(0.015, 0.55, 0.005), this.armorMat, 0, 0.40, 0.008)
      // Гарда
      add(swordGroup, new THREE.BoxGeometry(0.16, 0.035, 0.035), this.goldMat, 0, 0.02, 0)
      // Рукоять
      add(swordGroup, new THREE.CylinderGeometry(0.022, 0.022, 0.14, 6), this.leatherMat, 0, -0.08, 0)
      // Навершие
      add(swordGroup, new THREE.SphereGeometry(0.032, 8, 6), this.goldMat, 0, -0.16, 0)
      swordGroup.position.set(0.48, 1.05, 0.18)
      swordGroup.rotation.z = -0.15
      this.mesh.add(swordGroup)
      sword = swordGroup
    } else {
      // Лук (рекурсивный)
      const bowGroup = new THREE.Group()
      const limbGeo = new THREE.TorusGeometry(0.30, 0.018, 8, 24, Math.PI)
      limbGeo.rotateZ(Math.PI / 2)
      limbGeo.rotateY(-Math.PI / 2)
      bowGroup.add(new THREE.Mesh(limbGeo, this.leatherMat))
      // Усиления на концах
      for (const y of [0.30, -0.30]) {
        add(bowGroup, new THREE.CylinderGeometry(0.025, 0.020, 0.08, 6), this.leatherMat, 0, y, 0)
      }
      this.bowString = new THREE.Mesh(
        new THREE.CylinderGeometry(0.004, 0.004, 0.62, 4),
        new THREE.MeshBasicMaterial({ color: 0xddddcc })
      )
      bowGroup.add(this.bowString)
      this.bowArrow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.010, 0.010, 0.55, 6),
        mat(C.leatherDark, 0.1, 0.8)
      )
      this.bowArrow.rotation.x = Math.PI / 2
      this.bowArrow.position.z = -0.28
      bowGroup.add(this.bowArrow)
      bowGroup.position.set(-0.15, 1.25, 0.35)
      this.mesh.add(bowGroup)
      sword = bowGroup

      // Колчан за спиной
      const quiver = add(this.mesh, new THREE.CylinderGeometry(0.09, 0.09, 0.55, 8), this.leatherMat, 0.20, 1.30, -0.28)
      quiver.rotation.z = 0.25
      // Стрелы в колчане
      for (let i = 0; i < 4; i++) {
        const a = add(this.mesh, new THREE.CylinderGeometry(0.008, 0.008, 0.38, 4),
          mat(C.leatherDark, 0.1, 0.8),
          0.20 + (i - 1.5) * 0.032, 1.62, -0.28)
        a.rotation.z = 0.25
      }
      // Оперение стрел (виднеется сверху)
      for (let i = 0; i < 4; i++) {
        const f = add(this.mesh, new THREE.ConeGeometry(0.015, 0.05, 4), red,
          0.20 + (i - 1.5) * 0.032, 1.82, -0.28)
        f.rotation.z = 0.25
      }
    }

    return { torso, head, helmet, shield, sword, leftArm, rightArm, leftLeg, rightLeg, cloak }
  }

  private createHealthBar(): THREE.Mesh {
    const bar = new THREE.Mesh(
      new THREE.PlaneGeometry(0.85, 0.09),
      new THREE.MeshBasicMaterial({ color: 0x00ff00 })
    )
    bar.position.y = 2.35
    return bar
  }

  private createHealthBarBg(): THREE.Mesh {
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.90, 0.13),
      new THREE.MeshBasicMaterial({ color: 0x000000 })
    )
    bg.position.y = 2.35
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

    this.mesh.position.y = 0

    // Анимация ходьбы с переносом веса
    if (speed > 0.15) {
      this.walkPhase += deltaTime * (3.2 + speed * 1.4)
      const sw = Math.sin(this.walkPhase) * 0.38
      const sway = Math.abs(Math.sin(this.walkPhase * 2)) * 0.025

      this.bodyParts.leftLeg.rotation.x = sw
      this.bodyParts.rightLeg.rotation.x = -sw

      // Корпус слегка покачивается
      this.bodyParts.torso.position.y = sway
      this.bodyParts.torso.rotation.z = Math.sin(this.walkPhase) * 0.03

      if (this.role === 'melee') {
        this.bodyParts.leftArm.rotation.x = -sw * 0.35
        this.bodyParts.rightArm.rotation.x = sw * 0.35
        this.bodyParts.shield.rotation.z = Math.sin(this.walkPhase * 0.7) * 0.04
        this.bodyParts.sword.rotation.z = -0.15 + Math.sin(this.walkPhase * 0.5) * 0.03
      } else {
        // Лучник — руки держат лук
        this.bodyParts.leftArm.rotation.x = -0.3
        this.bodyParts.rightArm.rotation.x = -0.5
      }
    } else {
      // Idle — плавное дыхание
      this.bodyParts.leftLeg.rotation.x *= 0.85
      this.bodyParts.rightLeg.rotation.x *= 0.85
      this.bodyParts.torso.rotation.z *= 0.85

      this.breathPhase += deltaTime * 2.2
      const breath = Math.sin(this.breathPhase) * 0.012
      this.bodyParts.torso.position.y = breath
      this.bodyParts.head.position.y = breath
      this.bodyParts.helmet.position.y = breath

      if (this.role === 'melee') {
        this.bodyParts.leftArm.rotation.x *= 0.85
        this.bodyParts.rightArm.rotation.x *= 0.85
        this.bodyParts.shield.rotation.z = Math.sin(this.breathPhase * 0.7) * 0.03
        this.bodyParts.sword.rotation.z = -0.15 + Math.sin(this.breathPhase * 0.5) * 0.02
      }
    }
  }

  public setDraw(p: number): void {
    if (this.role !== 'archer' || !this.bowString || !this.bowArrow) return
    this.bowString.position.z = p * 0.18
    this.bowArrow.position.z = p * 0.18 - 0.28
    this.bodyParts.rightArm.rotation.x = -0.3 - p * 0.55
  }

  public takeDamage(amount: number): boolean {
    this.health = Math.max(0, this.health - amount)
    this.updateHealthBar()

    // Вспышка урона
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
