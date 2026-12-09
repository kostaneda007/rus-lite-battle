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

    // 3 пера под 120° на заднем конце
    const feathers: THREE.BufferGeometry[] = []
    for (let i = 0; i < 3; i++) {
      const f = new THREE.BoxGeometry(0.004, 0.07, 0.16)
      f.translate(0, 0.035, 0)
      f.rotateZ((i / 3) * Math.PI * 2)
      f.translate(0, 0, -0.32)
      feathers.push(f)
    }

    this.geometry = mergeGeometries([shaft, tip, ...feathers], true)
    const shaftMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.8 })
    const tipMat = new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 0.8, roughness: 0.3 })
    const featherMat = new THREE.MeshStandardMaterial({ color: 0xcc2222, roughness: 0.7, side: THREE.DoubleSide })
    this.materials = [shaftMat, tipMat, featherMat, featherMat, featherMat]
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

      if (this.wind) {
        const sp = arrow.velocity.length()
        const drag = 0.5 * (30 / Math.max(sp, 10))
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
