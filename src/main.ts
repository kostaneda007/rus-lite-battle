import { GameEngine } from './engine/GameEngine'

const container = document.getElementById('app')
if (!container) {
  throw new Error('Container element not found')
}

const engine = new GameEngine(container)

engine.initialize().then(() => {
  engine.start()

  const canvas = container.querySelector('canvas')
  if (canvas) {
    canvas.addEventListener('click', () => {
      canvas.requestPointerLock()
    })
  }

  console.log('Русь lite: Битва дружин - Engine initialized')
})

window.addEventListener('beforeunload', () => {
  engine.dispose()
})
