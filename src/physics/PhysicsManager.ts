import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'

interface Obstacle { x: number; z: number; hx: number; hz: number }

export class PhysicsManager {
  private world: RAPIER.World | null = null
  private controller: RAPIER.KinematicCharacterController | null = null
  private obstacles: Obstacle[] = []
  private initialized: boolean = false

  public async initialize(): Promise<void> {
    await RAPIER.init()
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
    this.controller = this.world.createCharacterController(0.02)
    this.controller.enableAutostep(0.35, 0.2, true)
    this.controller.enableSnapToGround(0.12)
    this.controller.setApplyImpulsesToDynamicBodies(true)
    this.initialized = true
  }

  public addStaticCollider(position: THREE.Vector3, halfExtents: THREE.Vector3, type: string): RAPIER.Collider {
    if (!this.world) throw new Error('Physics not initialized')
    const desc = RAPIER.ColliderDesc.cuboid(halfExtents.x, halfExtents.y, halfExtents.z)
    desc.setTranslation(position.x, position.y, position.z)
    const collider = this.world.createCollider(desc)
    if (type !== 'ground' && halfExtents.y > 0.5) {
      this.obstacles.push({ x: position.x, z: position.z, hx: halfExtents.x, hz: halfExtents.z })
    }
    return collider
  }

  public createPlayer(position: THREE.Vector3): { body: RAPIER.RigidBody; collider: RAPIER.Collider } {
    if (!this.world) throw new Error('Physics not initialized')
    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(position.x, position.y, position.z)
    const body = this.world.createRigidBody(bodyDesc)
    const collider = this.world.createCollider(RAPIER.ColliderDesc.capsule(0.6, 0.35), body)
    return { body, collider }
  }

  public movePlayer(body: RAPIER.RigidBody, collider: RAPIER.Collider, desired: THREE.Vector3): { movement: THREE.Vector3; grounded: boolean } {
    if (!this.world || !this.controller) throw new Error('Physics not initialized')
    this.controller.computeColliderMovement(collider, { x: desired.x, y: desired.y, z: desired.z })
    const m = this.controller.computedMovement()
    const grounded = this.controller.computedGrounded()
    const t = body.translation()
    body.setNextKinematicTranslation({ x: t.x + m.x, y: t.y + m.y, z: t.z + m.z })
    return { movement: new THREE.Vector3(m.x, m.y, m.z), grounded }
  }

  public resolveCircle(x: number, z: number, radius: number): { x: number; z: number } {
    x = Math.max(-73.5, Math.min(73.5, x))
    z = Math.max(-73.5, Math.min(73.5, z))
    for (const o of this.obstacles) {
      const cx = Math.max(o.x - o.hx, Math.min(x, o.x + o.hx))
      const cz = Math.max(o.z - o.hz, Math.min(z, o.z + o.hz))
      const dx = x - cx
      const dz = z - cz
      const d2 = dx * dx + dz * dz
      if (d2 < radius * radius) {
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2)
          const push = (radius - d) / d
          x += dx * push
          z += dz * push
        } else {
          x = o.x + (o.hx + radius) * (x >= o.x ? 1 : -1)
        }
      }
    }
    return { x, z }
  }

  public update(deltaTime: number): void {
    if (!this.world || !this.initialized) return
    this.world.timestep = Math.min(Math.max(deltaTime, 1 / 240), 1 / 30)
    this.world.step()
  }

  public dispose(): void {
    this.world = null
    this.controller = null
    this.obstacles = []
    this.initialized = false
  }
}
