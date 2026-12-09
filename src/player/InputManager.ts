export interface InputState {
  forward: boolean
  backward: boolean
  left: boolean
  right: boolean
  sprint: boolean
  jump: boolean
  crouch: boolean
  interact: boolean
  mouseX: number
  mouseY: number
  pointerLocked: boolean
}

export class InputManager {
  private keys: Set<string> = new Set()
  private mouseMovement: { x: number; y: number } = { x: 0, y: 0 }
  private pointerLocked: boolean = false
  private sensitivity: number = 0.002
  private interactPressed: boolean = false

  constructor() {
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('mousemove', this.onMouseMove)
    document.addEventListener('pointerlockchange', this.onPointerLockChange)
  }

  public requestPointerLock(element: HTMLElement): void {
    element.requestPointerLock()
  }

  public setSensitivity(value: number): void {
    this.sensitivity = value
  }

  public isPointerLocked(): boolean {
    return this.pointerLocked
  }

  public getInputState(): InputState {
    const state: InputState = {
      forward: this.keys.has('KeyW'),
      backward: this.keys.has('KeyS'),
      left: this.keys.has('KeyA'),
      right: this.keys.has('KeyD'),
      sprint: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      jump: this.keys.has('Space'),
      crouch: this.keys.has('ControlLeft') || this.keys.has('ControlRight'),
      interact: this.interactPressed,
      mouseX: this.mouseMovement.x,
      mouseY: this.mouseMovement.y,
      pointerLocked: this.pointerLocked,
    }
    
    this.mouseMovement.x = 0
    this.mouseMovement.y = 0
    this.interactPressed = false
    
    return state
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    this.keys.add(event.code)
    if (event.code === 'KeyE') this.interactPressed = true
  }

  private onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code)
  }

  private onMouseMove = (event: MouseEvent): void => {
    if (this.pointerLocked) {
      this.mouseMovement.x += event.movementX * this.sensitivity
      this.mouseMovement.y += event.movementY * this.sensitivity
    }
  }

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement !== null
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('mousemove', this.onMouseMove)
    document.removeEventListener('pointerlockchange', this.onPointerLockChange)
  }
}
