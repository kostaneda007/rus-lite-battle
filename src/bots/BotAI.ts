import * as THREE from 'three'
import { Bogatyr } from './Bogatyr'

export enum BotState {
  Patrol = 'patrol',
  Chase = 'chase',
  Attack = 'attack',
  Retreat = 'retreat',
  Dead = 'dead',
}

export type ShootFn = (origin: THREE.Vector3, dir: THREE.Vector3, speed: number, damage: number) => void

export class BotAI {
  public bogatyr: Bogatyr
  public state: BotState = BotState.Patrol
  private patrolPoints: THREE.Vector3[]
  private currentPatrolIndex: number = 0
  private playerPosition: THREE.Vector3
  private attackRange: number
  private detectRange: number
  private retreatHealthThreshold: number = 30
  private attackCooldown: number = 0
  private attackCooldownMax: number = 1.5
  private drawTimer: number = 0
  private onShoot: ShootFn

  constructor(bogatyr: Bogatyr, patrolPoints: THREE.Vector3[], playerPosition: THREE.Vector3, onShoot: ShootFn) {
    this.bogatyr = bogatyr
    this.patrolPoints = patrolPoints
    this.playerPosition = playerPosition
    this.onShoot = onShoot
    this.attackRange = bogatyr.role === 'archer' ? 26 : 2.5
    this.detectRange = bogatyr.role === 'archer' ? 34 : 15
  }

  public updatePlayerPosition(pos: THREE.Vector3): void {
    this.playerPosition.copy(pos)
  }

  public update(deltaTime: number): { damage: number } {
    if (!this.bogatyr.isAlive) {
      this.state = BotState.Dead
      return { damage: 0 }
    }
    this.attackCooldown = Math.max(0, this.attackCooldown - deltaTime)
    const dist = this.bogatyr.mesh.position.distanceTo(this.playerPosition)
    const archer = this.bogatyr.role === 'archer'

    if (this.bogatyr.health < this.retreatHealthThreshold && this.state !== BotState.Retreat) {
      this.state = BotState.Retreat
    } else if (archer && dist < 6 && this.state !== BotState.Retreat) {
      this.state = BotState.Retreat
    } else if (dist < this.attackRange && this.state !== BotState.Attack) {
      this.state = BotState.Attack
    } else if (dist < this.detectRange && this.state !== BotState.Chase) {
      this.state = BotState.Chase
    } else if ((this.state === BotState.Chase || this.state === BotState.Attack) && dist >= this.detectRange) {
      this.state = BotState.Patrol
    } else if (archer && this.state === BotState.Retreat && dist > 12 && this.bogatyr.health >= this.retreatHealthThreshold) {
      this.state = BotState.Attack
    }

    let damage = 0
    switch (this.state) {
      case BotState.Patrol: this.patrol(deltaTime); break
      case BotState.Chase: this.chase(deltaTime); break
      case BotState.Attack: damage = this.attack(deltaTime); break
      case BotState.Retreat: this.retreat(deltaTime); break
    }
    return { damage }
  }

  private patrol(deltaTime: number): void {
    const target = this.patrolPoints[this.currentPatrolIndex]
    this.moveTowards(target, deltaTime, 2)
    if (this.bogatyr.mesh.position.distanceTo(target) < 1) {
      this.currentPatrolIndex = (this.currentPatrolIndex + 1) % this.patrolPoints.length
    }
    this.faceTarget(target)
  }

  private chase(deltaTime: number): void {
    this.moveTowards(this.playerPosition, deltaTime, this.bogatyr.role === 'archer' ? 2.6 : 3.5)
    this.faceTarget(this.playerPosition)
  }

  private attack(deltaTime: number): number {
    this.faceTarget(this.playerPosition)
    if (this.bogatyr.role === 'archer') {
      this.drawTimer += deltaTime
      const p = Math.min(1, this.drawTimer / 1.1)
      this.bogatyr.setDraw(p)
      if (this.drawTimer >= 1.1) {
        this.drawTimer = 0
        this.bogatyr.setDraw(0)
        const origin = this.bogatyr.mesh.position.clone().add(new THREE.Vector3(0, 1.45, 0))
        const eye = this.playerPosition.clone().add(new THREE.Vector3(0, 0.6, 0))
        const dir = eye.sub(origin).normalize()
        dir.x += (Math.random() - 0.5) * 0.05
        dir.y += (Math.random() - 0.5) * 0.03
        dir.z += (Math.random() - 0.5) * 0.05
        this.onShoot(origin, dir.normalize(), 30, 18)
      }
      return 0
    }
    if (this.attackCooldown <= 0) {
      this.attackCooldown = this.attackCooldownMax
      const dir = new THREE.Vector3().subVectors(this.playerPosition, this.bogatyr.mesh.position)
      dir.y = 0
      if (dir.length() > 0.01) {
        dir.normalize()
        this.bogatyr.mesh.position.add(dir.multiplyScalar(0.3))
      }
      return 10
    }
    return 0
  }

  private retreat(deltaTime: number): void {
    const away = new THREE.Vector3().subVectors(this.bogatyr.mesh.position, this.playerPosition)
    away.y = 0
    if (away.length() < 0.01) away.set(1, 0, 0)
    away.normalize()
    const target = this.bogatyr.mesh.position.clone().add(away.multiplyScalar(5))
    this.moveTowards(target, deltaTime, 2.5)
    if (this.bogatyr.role === 'archer') this.faceTarget(this.playerPosition)
  }

  private moveTowards(target: THREE.Vector3, deltaTime: number, speed: number): void {
    const dir = new THREE.Vector3().subVectors(target, this.bogatyr.mesh.position)
    dir.y = 0
    if (dir.length() > 0.1) {
      dir.normalize()
      this.bogatyr.mesh.position.add(dir.multiplyScalar(speed * deltaTime))
    }
  }

  private faceTarget(target: THREE.Vector3): void {
    const dir = new THREE.Vector3().subVectors(target, this.bogatyr.mesh.position)
    dir.y = 0
    if (dir.length() > 0.01) {
      this.bogatyr.mesh.rotation.y = Math.atan2(dir.x, dir.z)
    }
  }
}
