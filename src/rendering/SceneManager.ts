import * as THREE from 'three'
import { PhysicsManager } from '../physics/PhysicsManager'
import { FortressMap } from '../levels/FortressMap'

export class SceneManager {
  private scene: THREE.Scene
  private fortressMap: FortressMap | null = null

  constructor(scene: THREE.Scene) {
    this.scene = scene
  }

  public createFortress(physics: PhysicsManager): void {
    this.fortressMap = new FortressMap(this.scene, physics)
    this.fortressMap.build()
  }

  public update(deltaTime: number, windX: number, windZ: number): void {
    if (this.fortressMap) this.fortressMap.update(deltaTime, windX, windZ)
  }

  public interactDoors(playerPos: THREE.Vector3): void {
    if (this.fortressMap) this.fortressMap.interactDoors(playerPos)
  }

  public getLadders(): { base: THREE.Vector3; top: THREE.Vector3 }[] {
    return this.fortressMap ? this.fortressMap.getLadders() : []
  }

  public dispose(): void {
    this.fortressMap = null
  }
}
