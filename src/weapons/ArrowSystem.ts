import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Bogatyr } from '../bots/Bogatyr'
import { WindSystem } from './WindSystem'

interface Arrow {
  mesh: THREE.Mesh
  velocity: THREE.Vector3
  damage: number
  alive: boolean
  deadTimer: number
  hostile: boolean
}

export class ArrowSystem {
  private scene: THREE.Scene
  private arrows: Arrow[] = []
  private gravity: number = -9.81
  private wind: WindSystem | null = null
  private geometry: THREE.BufferGeometry
  private materials: THREE.Material[]

  constructor(scene: THREE.Scene) {
    this.scene = scene

    const shaft = new THREE.CylinderGeometry(0.016, 0.016, 0.8, 6)
    shaft.rotateX(Math.PI / 2)
    const tip = new THREE.ConeGeometry(0.032, 0.1, 6)
    tip.rotateX(Math.PI / 2)
    tip.translate(0, 0, 0.42)
    const f1 = new THREE.BoxGeometry(0.05, 0.014, 0.14)
    f1.translate(0, 0, -0.34)
    const f2 = new THREE.BoxGeometry(0.014, 0.05, 0.14)
    f2.translate(0, 0, -0.34)

    this.geometry = mergeGeometries([shaft, tip, f1, f2], true)
    this.materials = [
      new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 0.8, roughness: 0.3 }),
      new THREE.MeshStandardMaterial({ color: 0xcc2222, roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ color: 0xcc2222, roughness: 0.7 }),
    ]
  }

  public setWind(wind: WindSystem): void {
    this.wind = wind
  }

  public spawn(origin: THREE.Vector3, direction: THREE.Vector3, speed: number, damage: number, hostile: boolean = false): void {
    const mesh = new THREE.Mesh(this.geometry, this.materials)
    mesh.position.copy(origin)
    mesh.castShadow = true
    this.scene.add(mesh)

    this.arrows.push({
      mesh,
      velocity: direction.clone().normalize().multiplyScalar(speed),
      damage,
      alive: true,
      deadTimer: 0,
      hostile,
    })
  }

  public update(
    deltaTime: number,
    targets: Bogatyr[],
    playerPos: THREE.Vector3,
    blocking: boolean,
    forward: THREE.Vector3,
    onBotHit: (target: Bogatyr, damage: number, headshot: boolean) => void,
    onPlayerHit: (damage: number, blocked: boolean) => void
  ): void {
    const playerCenter = playerPos.clone().add(new THREE.Vector3(0, 0.35, 0))
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const arrow = this.arrows[i]

      if (!arrow.alive) {
        arrow.deadTimer += deltaTime
        if (arrow.deadTimer > 5) {
          this.scene.remove(arrow.mesh)
          this.arrows.splice(i, 1)
        }
        continue
      }

      arrow.velocity.y += this.gravity * deltaTime

      // Усиленный ветер — обратно пропорционален скорости
      if (this.wind) {
        const sp = arrow.velocity.length()
        const drag = 2.5 * (50 / Math.max(sp, 15))
        arrow.velocity.addScaledVector(this.wind.getVector(), drag * deltaTime)
      }

      const halfStep = deltaTime / 2
      for (let s = 0; s < 2; s++) {
        arrow.mesh.position.add(arrow.velocity.clone().multiplyScalar(halfStep))

        if (arrow.hostile) {
          if (arrow.mesh.position.distanceTo(playerCenter) < 0.55) {
            const incoming = arrow.velocity.clone().normalize()
            const blocked = blocking && incoming.dot(forward) < -0.15
            onPlayerHit(arrow.damage, blocked)
            arrow.alive = false
            this.scene.remove(arrow.mesh)
            this.arrows.splice(i, 1)
            break
          }
        } else {
          for (const target of targets) {
            if (!target.isAlive) continue
            const bodyCenter = target.mesh.position.clone().add(new THREE.Vector3(0, 1.1, 0))
            if (arrow.mesh.position.distanceTo(bodyCenter) < 0.6) {
              const headshot = arrow.mesh.position.y - target.mesh.position.y > 1.5
              onBotHit(target, headshot ? arrow.damage * 2 : arrow.damage, headshot)
              arrow.alive = false
              this.scene.remove(arrow.mesh)
              this.arrows.splice(i, 1)
              break
            }
          }
          if (!arrow.alive) break
        }

        if (arrow.mesh.position.y <= 0.03) {
          arrow.mesh.position.y = 0.03
          arrow.alive = false
          break
        }
      }

      if (arrow.alive) {
        arrow.mesh.lookAt(arrow.mesh.position.clone().add(arrow.velocity))
      }
    }
  }
}
