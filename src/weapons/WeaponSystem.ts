import * as THREE from 'three'

export enum WeaponState {
  Idle = 'idle',
  Windup = 'windup',
  Attack = 'attack',
  Recovery = 'recovery',
  Block = 'block',
}

export interface WeaponConfig {
  name: string
  damage: number
  range: number
  windupTime: number
  attackTime: number
  recoveryTime: number
  staminaCost: number
}

export const SWORD_CONFIG: WeaponConfig = {
  name: 'Меч',
  damage: 35,
  range: 1.8,
  windupTime: 300,
  attackTime: 180,
  recoveryTime: 400,
  staminaCost: 15,
}

export class WeaponSystem {
  private state: WeaponState = WeaponState.Idle
  private config: WeaponConfig
  private mesh: THREE.Mesh
  private stateTimer: number = 0

  constructor(config: WeaponConfig) {
    this.config = config
    this.mesh = this.createWeaponMesh()
  }

  private createWeaponMesh(): THREE.Mesh {
    const geometry = new THREE.BoxGeometry(0.1, 0.1, 1.2)
    const material = new THREE.MeshStandardMaterial({
      color: 0x888888,
      metalness: 0.8,
      roughness: 0.2,
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(0.3, -0.3, -0.5)
    mesh.rotation.x = Math.PI / 4
    return mesh
  }

  public getMesh(): THREE.Mesh {
    return this.mesh
  }

  public getState(): WeaponState {
    return this.state
  }

  public canAttack(stamina: number): boolean {
    return this.state === WeaponState.Idle && stamina >= this.config.staminaCost
  }

  public attack(): void {
    if (this.state !== WeaponState.Idle) return
    this.state = WeaponState.Windup
    this.stateTimer = 0
  }

  public update(deltaTime: number, _stamina: number): { hit: boolean } {
    this.stateTimer += deltaTime * 1000

    let hit = false

    switch (this.state) {
      case WeaponState.Windup:
        if (this.stateTimer >= this.config.windupTime) {
          this.state = WeaponState.Attack
          this.stateTimer = 0
        }
        break

      case WeaponState.Attack:
        if (this.stateTimer >= this.config.attackTime) {
          hit = true
          this.state = WeaponState.Recovery
          this.stateTimer = 0
        }
        break

      case WeaponState.Recovery:
        if (this.stateTimer >= this.config.recoveryTime) {
          this.state = WeaponState.Idle
          this.stateTimer = 0
        }
        break
    }

    this.animateWeapon()
    return { hit }
  }

  private animateWeapon(): void {
    const time = this.stateTimer / 1000

    switch (this.state) {
      case WeaponState.Windup:
        this.mesh.rotation.x = Math.PI / 4 - time * 2
        this.mesh.position.z = -0.5 - time * 0.3
        break

      case WeaponState.Attack:
        this.mesh.rotation.x = -Math.PI / 2 + time * 4
        this.mesh.position.z = -0.8 + time * 0.5
        break

      case WeaponState.Recovery:
      case WeaponState.Idle:
      default:
        this.mesh.rotation.x = Math.PI / 4
        this.mesh.position.z = -0.5
        break
    }
  }

  public getConfig(): WeaponConfig {
    return this.config
  }
}
