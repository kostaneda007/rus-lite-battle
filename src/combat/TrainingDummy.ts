import * as THREE from 'three'

export class TrainingDummy {
  private mesh: THREE.Group
  private health: number = 100
  private maxHealth: number = 100

  constructor(position: THREE.Vector3) {
    this.mesh = new THREE.Group()
    this.mesh.position.copy(position)

    // Тело
    const bodyGeometry = new THREE.CylinderGeometry(0.4, 0.4, 1.5, 8)
    const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0x8b4513 })
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial)
    body.position.y = 0.75
    body.castShadow = true
    this.mesh.add(body)

    // Голова
    const headGeometry = new THREE.SphereGeometry(0.3, 8, 8)
    const headMaterial = new THREE.MeshStandardMaterial({ color: 0xffdbac })
    const head = new THREE.Mesh(headGeometry, headMaterial)
    head.position.y = 1.8
    head.castShadow = true
    this.mesh.add(head)

    // Руки
    const armGeometry = new THREE.CylinderGeometry(0.1, 0.1, 1, 6)
    const armMaterial = new THREE.MeshStandardMaterial({ color: 0x8b4513 })
    
    const leftArm = new THREE.Mesh(armGeometry, armMaterial)
    leftArm.position.set(-0.5, 1.2, 0)
    leftArm.rotation.z = Math.PI / 6
    leftArm.castShadow = true
    this.mesh.add(leftArm)

    const rightArm = new THREE.Mesh(armGeometry, armMaterial)
    rightArm.position.set(0.5, 1.2, 0)
    rightArm.rotation.z = -Math.PI / 6
    rightArm.castShadow = true
    this.mesh.add(rightArm)

    // Полоска здоровья
    const healthBarGeometry = new THREE.PlaneGeometry(1, 0.1)
    const healthBarMaterial = new THREE.MeshBasicMaterial({ color: 0x00ff00 })
    const healthBar = new THREE.Mesh(healthBarGeometry, healthBarMaterial)
    healthBar.position.y = 2.3
    healthBar.name = 'healthBar'
    this.mesh.add(healthBar)
  }

  public getMesh(): THREE.Group {
    return this.mesh
  }

  public takeDamage(amount: number): boolean {
    this.health = Math.max(0, this.health - amount)
    this.updateHealthBar()
    return this.health <= 0
  }

  private updateHealthBar(): void {
    const healthBar = this.mesh.getObjectByName('healthBar') as THREE.Mesh
    if (healthBar) {
      const material = healthBar.material as THREE.MeshBasicMaterial
      const ratio = this.health / this.maxHealth
      material.color.setRGB(1 - ratio, ratio, 0)
      healthBar.scale.x = ratio
    }
  }

  public reset(): void {
    this.health = this.maxHealth
    this.updateHealthBar()
  }
}
