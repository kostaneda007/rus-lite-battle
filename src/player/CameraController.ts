import * as THREE from 'three'
import { InputManager } from './InputManager'
import { PlayerController } from './PlayerController'

export class CameraController {
  private camera: THREE.PerspectiveCamera

  constructor(camera: THREE.PerspectiveCamera, _inputManager: InputManager) {
    this.camera = camera
  }

  public update(_deltaTime: number, player: PlayerController): void {
    const position = player.getPosition()
    const rotation = player.getRotation()
    const state = player.getState()
    this.camera.position.copy(position)
    if (state.isClimbing) this.camera.position.y += 1.5
    else if (state.isSliding) this.camera.position.y += 0.05
    else if (state.isCrouching) this.camera.position.y += 0.25
    else this.camera.position.y += 0.75
    this.camera.rotation.copy(rotation)
  }
}
