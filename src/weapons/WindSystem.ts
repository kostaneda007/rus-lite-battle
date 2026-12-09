import * as THREE from 'three'

export interface WindRelative {
  angle: number
  label: string
}

export class WindSystem {
  private time: number = 0
  private dir: number = Math.PI * 0.25
  private strength: number = 3
  private vec: THREE.Vector3 = new THREE.Vector3()
  private streaks: THREE.LineSegments
  private positions: Float32Array
  private anchors: Float32Array
  private count: number = 90

  constructor(scene: THREE.Scene) {
    this.positions = new Float32Array(this.count * 6)
    this.anchors = new Float32Array(this.count * 3)
    for (let i = 0; i < this.count; i++) {
      this.anchors[i * 3] = (Math.random() - 0.5) * 70
      this.anchors[i * 3 + 1] = 0.3 + Math.random() * 5.5
      this.anchors[i * 3 + 2] = (Math.random() - 0.5) * 70
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3))
    const mat = new THREE.LineBasicMaterial({ color: 0xd8c9a0, transparent: true, opacity: 0.22 })
    this.streaks = new THREE.LineSegments(geo, mat)
    this.streaks.frustumCulled = false
    scene.add(this.streaks)
  }

  public update(deltaTime: number, center: THREE.Vector3): void {
    this.time += deltaTime
    this.dir = Math.PI * 0.25 + Math.sin(this.time * 0.05) * 0.6 + Math.sin(this.time * 0.013) * 0.9
    const gust = (Math.sin(this.time * 0.7) + Math.sin(this.time * 1.3 + 1.7)) * 0.5
    this.strength = Math.min(8, Math.max(0.4, 2.2 + 1.8 * Math.sin(this.time * 0.11 + 2) + 1.2 * gust))
    this.vec.set(Math.sin(this.dir), 0, Math.cos(this.dir)).multiplyScalar(this.strength)

    const len = 0.5 + this.strength * 0.14
    const nx = Math.sin(this.dir)
    const nz = Math.cos(this.dir)
    for (let i = 0; i < this.count; i++) {
      let x = this.anchors[i * 3] + this.vec.x * 1.6 * deltaTime
      let y = this.anchors[i * 3 + 1] + Math.sin(this.time * 2 + i) * 0.15 * deltaTime
      let z = this.anchors[i * 3 + 2] + this.vec.z * 1.6 * deltaTime
      if (x - center.x > 35) x -= 70
      if (x - center.x < -35) x += 70
      if (z - center.z > 35) z -= 70
      if (z - center.z < -35) z += 70
      if (y < 0.2) y = 5.8
      if (y > 6) y = 0.3
      this.anchors[i * 3] = x
      this.anchors[i * 3 + 1] = y
      this.anchors[i * 3 + 2] = z
      this.positions[i * 6] = x
      this.positions[i * 6 + 1] = y
      this.positions[i * 6 + 2] = z
      this.positions[i * 6 + 3] = x - nx * len
      this.positions[i * 6 + 4] = y
      this.positions[i * 6 + 5] = z - nz * len
    }
    ;(this.streaks.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true
  }

  public getVector(): THREE.Vector3 {
    return this.vec
  }

  public getStrength(): number {
    return this.strength
  }

  public getDirectionDeg(): number {
    return ((this.dir * 180) / Math.PI % 360 + 360) % 360
  }

  public getRelative(forward: THREE.Vector3, right: THREE.Vector3): WindRelative {
    const wf = this.vec.dot(forward)
    const wr = this.vec.dot(right)
    const angle = Math.atan2(wr, wf)
    let label: string
    if (Math.abs(wr) > Math.abs(wf)) {
      label = wr > 0 ? 'сносит вправо' : 'сносит влево'
    } else {
      label = wf > 0 ? 'попутный' : 'встречный'
    }
    return { angle, label }
  }
}
