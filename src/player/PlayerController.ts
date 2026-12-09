import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { InputManager } from './InputManager'
import { PhysicsManager } from '../physics/PhysicsManager'

export interface PlayerState {
  position: THREE.Vector3
  velocity: THREE.Vector3
  rotation: THREE.Euler
  isGrounded: boolean
  isCrouching: boolean
  isSliding: boolean
  isClimbing: boolean
}

export class PlayerController {
  private position: THREE.Vector3 = new THREE.Vector3(-60, 0.95, -60)
  private velocity: THREE.Vector3 = new THREE.Vector3(0, 0, 0)
  private rotation: THREE.Euler = new THREE.Euler(0, 0, 0, 'YXZ')
  private isGrounded: boolean = false
  private isCrouching: boolean = false
  private isSliding: boolean = false
  private isClimbing: boolean = false
  private slideTimer: number = 0
  private body: RAPIER.RigidBody | null = null
  private collider: RAPIER.Collider | null = null
  private climbTarget: THREE.Vector3 | null = null

  private inputManager: InputManager
  private walkSpeed: number = 4.0
  private sprintSpeed: number = 7.0
  private crouchSpeed: number = 2.0
  private slideSpeed: number = 10.0
  private climbSpeed: number = 3.0
  private jumpForce: number = 7.0
  private gravity: number = -18.0
  private slideDuration: number = 0.8

  constructor(inputManager: InputManager) {
    this.inputManager = inputManager
  }

  public initialize(physics: PhysicsManager): void {
    const created = physics.createPlayer(this.position)
    this.body = created.body
    this.collider = created.collider
  }

  public update(deltaTime: number, physics: PhysicsManager): void {
    const input = this.inputManager.getInputState()
    this.rotation.y -= input.mouseX
    this.rotation.x -= input.mouseY
    this.rotation.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, this.rotation.x))

    this.handleCrouchAndSlide(input)

    const forward = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(0, this.rotation.y, 0))
    const right = new THREE.Vector3(1, 0, 0).applyEuler(new THREE.Euler(0, this.rotation.y, 0))
    const moveDirection = new THREE.Vector3(0, 0, 0)
    if (input.forward) moveDirection.add(forward)
    if (input.backward) moveDirection.sub(forward)
    if (input.right) moveDirection.add(right)
    if (input.left) moveDirection.sub(right)
    if (moveDirection.length() > 0) moveDirection.normalize()

    if (this.isClimbing && this.climbTarget) {
      // Подъём по лестнице
      const toTarget = this.climbTarget.clone().sub(this.position)
      toTarget.y = 0
      if (toTarget.length() > 0.5) {
        toTarget.normalize()
        this.velocity.x = toTarget.x * this.climbSpeed
        this.velocity.z = toTarget.z * this.climbSpeed
        this.velocity.y = this.climbSpeed * 0.8
      } else {
        this.isClimbing = false
        this.climbTarget = null
        this.velocity.y = 0
      }
    } else if (this.isSliding) {
      if (moveDirection.length() > 0) {
        this.velocity.x = moveDirection.x * this.slideSpeed
        this.velocity.z = moveDirection.z * this.slideSpeed
      } else {
        this.velocity.x *= 0.94
        this.velocity.z *= 0.94
      }
    } else {
      const speed = this.isCrouching ? this.crouchSpeed : input.sprint ? this.sprintSpeed : this.walkSpeed
      this.velocity.x = moveDirection.x * speed
      this.velocity.z = moveDirection.z * speed
    }

    if (!this.isClimbing) {
      this.velocity.y += this.gravity * deltaTime
      if (input.jump && this.isGrounded && !this.isCrouching && !this.isSliding) {
        this.velocity.y = this.jumpForce
        this.isGrounded = false
      }
    }

    const desired = this.velocity.clone().multiplyScalar(deltaTime)
    if (this.body && this.collider) {
      const res = physics.movePlayer(this.body, this.collider, desired)
      this.position.add(res.movement)
      this.isGrounded = res.grounded
      if (this.isGrounded && this.velocity.y < 0) this.velocity.y = 0
    } else {
      this.position.add(desired)
      if (this.position.y <= 0.95) {
        this.position.y = 0.95
        this.velocity.y = 0
        this.isGrounded = true
      }
    }

    if (this.isSliding) {
      this.slideTimer -= deltaTime
      if (this.slideTimer <= 0) this.isSliding = false
    }
  }

  public startClimb(target: THREE.Vector3): void {
    this.isClimbing = true
    this.climbTarget = target.clone()
    this.isGrounded = false
  }

  public stopClimb(): void {
    this.isClimbing = false
    this.climbTarget = null
  }

  private handleCrouchAndSlide(input: { crouch: boolean; sprint: boolean; forward: boolean }): void {
    if (input.crouch && input.sprint && input.forward && this.isGrounded && !this.isCrouching && !this.isSliding) {
      this.isSliding = true
      this.slideTimer = this.slideDuration
    }
    if (input.crouch && !this.isSliding) this.isCrouching = true
    else if (!input.crouch && !this.isSliding) this.isCrouching = false
    if (this.isSliding) this.isCrouching = false
  }

  public getPosition(): THREE.Vector3 {
    return this.position.clone()
  }

  public getRotation(): THREE.Euler {
    return this.rotation.clone()
  }

  public getState(): PlayerState {
    return {
      position: this.position.clone(),
      velocity: this.velocity.clone(),
      rotation: this.rotation.clone(),
      isGrounded: this.isGrounded,
      isCrouching: this.isCrouching,
      isSliding: this.isSliding,
      isClimbing: this.isClimbing,
    }
  }
}
