import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { SceneManager } from '../rendering/SceneManager'
import { PhysicsManager } from '../physics/PhysicsManager'
import { InputManager } from '../player/InputManager'
import { PlayerController } from '../player/PlayerController'
import { CameraController } from '../player/CameraController'
import { DebugPanel } from '../debug/DebugPanel'
import { PostProcessing } from '../rendering/PostProcessing'
import { WeaponSystem, SWORD_CONFIG } from '../weapons/WeaponSystem'
import { BowSystem, BOW_CONFIG } from '../weapons/BowSystem'
import { ArrowSystem } from '../weapons/ArrowSystem'
import { ShieldSystem } from '../weapons/ShieldSystem'
import { WindSystem } from '../weapons/WindSystem'
import { StaminaSystem } from '../combat/StaminaSystem'
import { Bogatyr } from '../bots/Bogatyr'
import { BotAI } from '../bots/BotAI'
import { HUD } from '../ui/HUD'
import { AudioSystem } from '../audio/AudioSystem'

type WeaponSlot = 'sword' | 'bow'

export class GameEngine {
  private scene: THREE.Scene
  private camera: THREE.PerspectiveCamera
  private renderer: THREE.WebGLRenderer
  private clock: THREE.Clock

  private sceneManager: SceneManager
  private physicsManager: PhysicsManager
  private inputManager: InputManager
  private playerController: PlayerController
  private cameraController: CameraController
  private debugPanel: DebugPanel
  private weaponSystem: WeaponSystem
  private bowSystem: BowSystem
  private arrowSystem: ArrowSystem
  private shieldSystem: ShieldSystem
  private windSystem: WindSystem
  private staminaSystem: StaminaSystem
  private hud: HUD
  private audio: AudioSystem
  private postProcessing: PostProcessing | null = null

  private activeWeapon: WeaponSlot = 'bow'
  private playerHealth: number = 100
  private bogatyrs: Bogatyr[] = []
  private botAIs: BotAI[] = []
  private ladders: { base: THREE.Vector3; top: THREE.Vector3 }[] = []

  private isRunning: boolean = false
  private animationFrameId: number | null = null
  private playerDamageCooldown: number = 0
  private gustWarned: boolean = false
  private stepDist: number = 0

  constructor(container: HTMLElement) {
    this.clock = new THREE.Clock()
    this.scene = new THREE.Scene()
    this.scene.fog = new THREE.Fog(0xc98a6b, 50, 190)

    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 500)
    this.camera.position.set(-60, 1.7, -60)

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.renderer.setSize(window.innerWidth, window.innerHeight)
    if (this.postProcessing) this.postProcessing.resize(window.innerWidth, window.innerHeight)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    container.appendChild(this.renderer.domElement)

    this.sceneManager = new SceneManager(this.scene)
    this.physicsManager = new PhysicsManager()
    this.inputManager = new InputManager()
    this.playerController = new PlayerController(this.inputManager)
    this.cameraController = new CameraController(this.camera, this.inputManager)
    this.debugPanel = new DebugPanel()
    this.weaponSystem = new WeaponSystem(SWORD_CONFIG)
    this.bowSystem = new BowSystem(BOW_CONFIG)
    this.arrowSystem = new ArrowSystem(this.scene)
    this.shieldSystem = new ShieldSystem()
    this.windSystem = new WindSystem(this.scene)
    this.arrowSystem.setWind(this.windSystem)
    this.staminaSystem = new StaminaSystem(100)
    this.hud = new HUD()
    this.audio = new AudioSystem()

    this.weaponSystem.getMesh().visible = false
    this.bowSystem.getMesh().visible = true
    this.setupLighting()
    this.postProcessing = new PostProcessing(this.renderer, this.scene, this.camera)
    this.setupCombatHandlers()
    window.addEventListener('resize', this.onWindowResize)
  }

  private setupLighting(): void {
    const sun = new THREE.DirectionalLight(0xffe4c0, 1.35)
    sun.position.set(60, 70, 25)
    sun.castShadow = true
    sun.shadow.camera.left = -85
    sun.shadow.camera.right = 85
    sun.shadow.camera.top = 85
    sun.shadow.camera.bottom = -85
    sun.shadow.camera.near = 0.5
    sun.shadow.camera.far = 220
    sun.shadow.mapSize.width = 2048
    sun.shadow.mapSize.height = 2048
    sun.shadow.bias = -0.0004
    sun.shadow.normalBias = 0.02
    this.scene.add(sun)
    this.scene.add(new THREE.AmbientLight(0x5a6a8a, 0.55))
    this.scene.add(new THREE.HemisphereLight(0x9ab8e0, 0x3d3226, 0.55))

    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()
  }

  private setupCombatHandlers(): void {
    document.addEventListener('contextmenu', (e) => e.preventDefault())

    document.addEventListener('mousedown', (event) => {
      this.audio.unlock()
      if (!this.inputManager.isPointerLocked()) return
      const stamina = this.staminaSystem.getState()
      if (event.button === 2) {
        if (stamina.current > 5) this.shieldSystem.setBlocking(true)
        return
      }
      if (event.button !== 0) return
      if (this.activeWeapon === 'sword') {
        if (this.weaponSystem.canAttack(stamina.current)) {
          this.weaponSystem.attack()
          this.staminaSystem.consume(SWORD_CONFIG.staminaCost)
        }
      } else {
        if (this.bowSystem.getArrows() <= 0) {
          this.hud.toast('Нет стрел! Убей богатыря мечом: +3 стрелы')
          return
        }
        if (this.bowSystem.startDraw()) this.audio.draw()
      }
    })

    document.addEventListener('mouseup', (event) => {
      if (event.button === 2) {
        this.shieldSystem.setBlocking(false)
        return
      }
      if (event.button !== 0 || this.activeWeapon !== 'bow') return
      if (!this.bowSystem.isDrawing()) return
      const stamina = this.staminaSystem.getState()
      if (stamina.current < BOW_CONFIG.staminaCost) {
        this.bowSystem.cancelDraw()
        this.hud.toast('Мало выносливости — отдышись')
        return
      }
      const shot = this.bowSystem.release()
      if (!shot) return
      this.staminaSystem.consume(BOW_CONFIG.staminaCost)
      this.audio.release()

      this.camera.updateMatrixWorld()
      const dir = new THREE.Vector3()
      this.camera.getWorldDirection(dir)
      const origin = this.camera.position.clone().add(dir.clone().multiplyScalar(0.5))
      origin.y -= 0.1
      const speed = BOW_CONFIG.minSpeed + (BOW_CONFIG.maxSpeed - BOW_CONFIG.minSpeed) * shot.power
      const damage = Math.round(BOW_CONFIG.damage * (0.4 + 0.6 * shot.power))
      this.arrowSystem.spawn(origin, dir, speed, damage, false)
    })

    document.addEventListener('keydown', (event) => {
      if (event.code === 'Digit1') this.switchWeapon('bow')
      if (event.code === 'Digit2') this.switchWeapon('sword')
      if (event.code === 'KeyE') this.interactWithDoors()
      if (event.code === 'KeyL') this.interactWithLadders()
    })
  }

  private interactWithDoors(): void {
    const playerPos = this.playerController.getPosition()
    this.sceneManager.interactDoors(playerPos)
    this.audio.step()
  }

  private interactWithLadders(): void {
    const playerPos = this.playerController.getPosition()
    for (const ladder of this.ladders) {
      const dist = playerPos.distanceTo(ladder.base)
      if (dist < 5) {
        this.playerController.startClimb(ladder.top)
        this.hud.toast('Подъём по лестнице...')
        return
      }
    }
    if (this.playerController.getState().isClimbing) {
      this.playerController.stopClimb()
      this.hud.toast('Спуск')
    }
  }

  private switchWeapon(slot: WeaponSlot): void {
    if (this.activeWeapon === slot) return
    this.bowSystem.cancelDraw()
    this.activeWeapon = slot
    this.weaponSystem.getMesh().visible = slot === 'sword'
    this.bowSystem.getMesh().visible = slot === 'bow'
  }

  private createBogatyrs(): void {
    const configs: Array<{ pos: [number, number, number]; role: 'melee' | 'archer'; patrol: Array<[number, number]> }> = [
      { pos: [-40, 0, -40], role: 'melee', patrol: [[-40, -40], [-20, -40], [-20, -20], [-40, -20]] },
      { pos: [40, 0, 40], role: 'melee', patrol: [[40, 40], [20, 40], [20, 20], [40, 20]] },
      { pos: [18, 0, -18], role: 'melee', patrol: [[18, -18], [18, 18], [-18, 18], [-18, -18]] },
      { pos: [-15, 0, 35], role: 'archer', patrol: [[-15, 35], [15, 35], [15, 15], [-15, 15]] },
      { pos: [35, 0, -15], role: 'archer', patrol: [[35, -15], [35, 15], [15, 15], [15, -15]] },
    ]
    const shoot = (origin: THREE.Vector3, dir: THREE.Vector3, speed: number, damage: number): void => {
      this.arrowSystem.spawn(origin, dir, speed, damage, true)
      this.audio.bowEnemy()
    }
    configs.forEach(({ pos, role, patrol }) => {
      const bogatyr = new Bogatyr(role)
      bogatyr.mesh.position.set(pos[0], pos[1], pos[2])
      bogatyr.addHealthBarToScene()
      this.scene.add(bogatyr.mesh)
      this.bogatyrs.push(bogatyr)
      const ai = new BotAI(bogatyr, patrol.map(([x, z]) => new THREE.Vector3(x, 0, z)), this.playerController.getPosition(), shoot)
      this.botAIs.push(ai)
    })
  }

  private processSwordHit(): void {
    this.camera.updateMatrixWorld()
    const dir = new THREE.Vector3()
    this.camera.getWorldDirection(dir)
    const origin = this.camera.position
    for (const bogatyr of this.bogatyrs) {
      if (!bogatyr.isAlive) continue
      const center = bogatyr.mesh.position.clone().add(new THREE.Vector3(0, 1.2, 0))
      const toBot = center.clone().sub(origin)
      if (toBot.length() > SWORD_CONFIG.range + 0.5) continue
      toBot.normalize()
      if (toBot.dot(dir) > 0.6) {
        const dead = bogatyr.takeDamage(SWORD_CONFIG.damage)
        this.audio.hitBot()
        if (dead) {
          this.bowSystem.addArrows(3)
          this.hud.toast('Богатырь повержен мечом! +3 стрелы')
        }
        return
      }
    }
  }

  private handleBotMelee(damage: number, ai: BotAI, forward: THREE.Vector3): void {
    if (this.shieldSystem.isBlocking()) {
      const toBot = ai.bogatyr.mesh.position.clone().sub(this.camera.position).normalize()
      if (toBot.dot(forward) > 0.2) {
        this.staminaSystem.consume(8)
        this.audio.block()
        this.hud.toast('Удар заблокирован щитом!')
        return
      }
    }
    this.applyPlayerDamage(damage)
  }

  private applyPlayerDamage(damage: number): void {
    this.playerHealth = Math.max(0, this.playerHealth - damage)
    this.audio.hitPlayer()
    this.hud.toast('Получен урон: ' + damage)
    if (this.playerHealth <= 0) {
      this.hud.toast('Ты пал! Возрождение через 3 сек...')
      setTimeout(() => {
        this.playerHealth = 100
        this.hud.toast('Возрождение!')
      }, 3000)
    }
  }

  public async initialize(): Promise<void> {
    await this.physicsManager.initialize()
    this.sceneManager.createFortress(this.physicsManager)
    this.ladders = this.sceneManager.getLadders()
    this.createBogatyrs()
    this.playerController.initialize(this.physicsManager)
    this.debugPanel.initialize()
    this.camera.add(this.weaponSystem.getMesh())
    this.camera.add(this.bowSystem.getMesh())
    this.camera.add(this.shieldSystem.getMesh())
    this.scene.add(this.camera)
  }

  public start(): void {
    if (this.isRunning) return
    this.isRunning = true
    this.clock.start()
    this.animate()
  }

  public stop(): void {
    this.isRunning = false
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId)
      this.animationFrameId = null
    }
  }

  private animate = (): void => {
    if (!this.isRunning) return
    this.animationFrameId = requestAnimationFrame(this.animate)
    const delta = Math.min(this.clock.getDelta(), 0.05)

    this.playerController.update(delta, this.physicsManager)
    this.physicsManager.update(delta)
    this.cameraController.update(delta, this.playerController)

    const playerPos = this.playerController.getPosition()
    const pState = this.playerController.getState()
    const hSpeed = Math.sqrt(pState.velocity.x ** 2 + pState.velocity.z ** 2)
    if (pState.isGrounded && hSpeed > 0.5) {
      this.stepDist += hSpeed * delta
      if (this.stepDist > 2.2) {
        this.stepDist = 0
        this.audio.step()
      }
    }

    this.windSystem.update(delta, playerPos)
    const windVec = this.windSystem.getVector()
    const windStrength = this.windSystem.getStrength()
    this.audio.setWind(windStrength)
    this.sceneManager.update(delta, windVec.x / Math.max(windStrength, 0.01), windVec.z / Math.max(windStrength, 0.01))

    if (windStrength > 6.5 && !this.gustWarned) {
      this.gustWarned = true
      this.hud.toast('Порыв ветра! Стрелы сносит сильнее')
    } else if (windStrength < 5) {
      this.gustWarned = false
    }

    const staminaState = this.staminaSystem.getState()
    const attackResult = this.weaponSystem.update(delta, staminaState.current)
    this.bowSystem.update(delta)
    this.shieldSystem.update(delta)

    if (this.shieldSystem.isBlocking()) {
      this.staminaSystem.consume(12 * delta)
      if (this.staminaSystem.getState().current <= 0) {
        this.shieldSystem.setBlocking(false)
        this.hud.toast('Щит опущен — нет сил')
      }
    }
    this.staminaSystem.update(delta)

    if (attackResult.hit && this.activeWeapon === 'sword') this.processSwordHit()

    this.camera.updateMatrixWorld()
    const forward = new THREE.Vector3()
    this.camera.getWorldDirection(forward)

    this.arrowSystem.update(
      delta, this.bogatyrs, playerPos, this.shieldSystem.isBlocking(), forward,
      (target, damage, headshot) => {
        const dead = target.takeDamage(damage)
        this.audio.hitBot()
        this.hud.toast(headshot ? 'ХЕДШОТ! -' + damage : 'Попадание! -' + damage)
        if (dead) {
          this.bowSystem.addArrows(3)
          this.hud.toast('Богатырь повержен! +3 стрелы')
        }
      },
      (damage, blocked) => {
        if (blocked) {
          this.staminaSystem.consume(6)
          this.audio.block()
          this.hud.toast('Стрела отбита щитом!')
        } else if (this.playerHealth > 0) {
          this.applyPlayerDamage(damage)
        }
      }
    )

    this.playerDamageCooldown = Math.max(0, this.playerDamageCooldown - delta)
    for (const ai of this.botAIs) {
      ai.updatePlayerPosition(playerPos)
      const result = ai.update(delta)
      const resolved = this.physicsManager.resolveCircle(ai.bogatyr.mesh.position.x, ai.bogatyr.mesh.position.z, 0.45)
      ai.bogatyr.mesh.position.x = resolved.x
      ai.bogatyr.mesh.position.z = resolved.z
      if (result.damage > 0 && this.playerDamageCooldown <= 0 && this.playerHealth > 0) {
        this.handleBotMelee(result.damage, ai, forward)
        this.playerDamageCooldown = 1.0
      }
    }
    for (const bogatyr of this.bogatyrs) bogatyr.update(delta)

    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize()
    const rel = this.windSystem.getRelative(forward, right)
    const draw = this.bowSystem.getDrawProgress()

    this.bowSystem.setWindInfo(windStrength, rel.label)

    this.hud.update({
      weapon: this.activeWeapon === 'sword' ? 'Меч' : 'Лук',
      arrows: this.activeWeapon === 'bow' ? this.bowSystem.getArrows() : null,
      draw,
      stamina: staminaState.current,
      health: this.playerHealth,
      arrowSpeed: BOW_CONFIG.minSpeed + (BOW_CONFIG.maxSpeed - BOW_CONFIG.minSpeed) * draw,
      windStrength,
      windRelDeg: (rel.angle * 180) / Math.PI,
      windLabel: rel.label,
      windDeg: this.windSystem.getDirectionDeg(),
    })
    this.hud.updateMinimap(
      playerPos.x, playerPos.z, this.playerController.getRotation().y,
      this.bogatyrs.map(b => ({ x: b.mesh.position.x, z: b.mesh.position.z, alive: b.isAlive }))
    )

    this.debugPanel.update({
      fps: 1 / delta,
      frameTime: delta * 1000,
      triangles: this.renderer.info.render.triangles,
      drawCalls: this.renderer.info.render.calls,
    })

    if (this.postProcessing) this.postProcessing.render()
    else this.renderer.render(this.scene, this.camera)
  }

  private onWindowResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(window.innerWidth, window.innerHeight)
  }

  public dispose(): void {
    this.stop()
    window.removeEventListener('resize', this.onWindowResize)
    this.sceneManager.dispose()
    this.physicsManager.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
