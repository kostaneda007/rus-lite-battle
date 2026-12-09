export interface StaminaState {
  current: number
  max: number
  isExhausted: boolean
}

export class StaminaSystem {
  private current: number
  private max: number
  private regenRate: number
  private regenDelay: number
  private lastActionTime: number

  constructor(maxStamina: number = 100) {
    this.max = maxStamina
    this.current = maxStamina
    this.regenRate = 20
    this.regenDelay = 1.5
    this.lastActionTime = 0
  }

  public getState(): StaminaState {
    return {
      current: this.current,
      max: this.max,
      isExhausted: this.current <= 0,
    }
  }

  public consume(amount: number): boolean {
    if (this.current < amount) return false
    this.current -= amount
    this.lastActionTime = Date.now() / 1000
    return true
  }

  public update(deltaTime: number): void {
    const now = Date.now() / 1000
    const timeSinceLastAction = now - this.lastActionTime

    if (timeSinceLastAction >= this.regenDelay && this.current < this.max) {
      this.current = Math.min(this.max, this.current + this.regenRate * deltaTime)
    }
  }

  public reset(): void {
    this.current = this.max
  }
}
