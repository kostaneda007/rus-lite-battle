export interface HealthState {
  current: number
  max: number
  isDead: boolean
}

export class HealthSystem {
  private current: number
  private max: number

  constructor(maxHealth: number = 100) {
    this.max = maxHealth
    this.current = maxHealth
  }

  public getState(): HealthState {
    return {
      current: this.current,
      max: this.max,
      isDead: this.current <= 0,
    }
  }

  public takeDamage(amount: number): void {
    this.current = Math.max(0, this.current - amount)
  }

  public heal(amount: number): void {
    this.current = Math.min(this.max, this.current + amount)
  }

  public isDead(): boolean {
    return this.current <= 0
  }

  public reset(): void {
    this.current = this.max
  }
}
