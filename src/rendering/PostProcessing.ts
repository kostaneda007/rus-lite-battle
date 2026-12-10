import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'

const ColorGradingShader = {
  uniforms: {
    tDiffuse: { value: null },
    brightness: { value: 1.05 },
    contrast: { value: 1.1 },
    saturation: { value: 1.15 },
    tint: { value: new THREE.Vector3(1.0, 0.95, 0.85) }, // тёплый оттенок
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float brightness;
    uniform float contrast;
    uniform float saturation;
    uniform vec3 tint;
    varying vec2 vUv;

    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      
      // Brightness
      color.rgb *= brightness;
      
      // Contrast
      color.rgb = (color.rgb - 0.5) * contrast + 0.5;
      
      // Saturation
      float luminance = dot(color.rgb, vec3(0.299, 0.587, 0.114));
      color.rgb = mix(vec3(luminance), color.rgb, saturation);
      
      // Tint (warm sunset feel)
      color.rgb *= tint;
      
      // Vignette
      vec2 uv = vUv * (1.0 - vUv);
      float vig = uv.x * uv.y * 15.0;
      vig = pow(vig, 0.25);
      color.rgb *= vig;
      
      gl_FragColor = color;
    }
  `,
}

export class PostProcessing {
  public composer: EffectComposer
  private bloomPass: UnrealBloomPass
  private colorPass: ShaderPass

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.composer = new EffectComposer(renderer)
    
    const renderPass = new RenderPass(scene, camera)
    this.composer.addPass(renderPass)

    // Bloom: свечение ярких объектов (факелы, золото)
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.4,   // strength
      0.5,   // radius
      0.85   // threshold — только очень яркие светятся
    )
    this.composer.addPass(this.bloomPass)

    // Color grading
    this.colorPass = new ShaderPass(ColorGradingShader)
    this.composer.addPass(this.colorPass)
  }

  public render(): void {
    this.composer.render()
  }

  public resize(width: number, height: number): void {
    this.composer.setSize(width, height)
    this.bloomPass.resolution.set(width, height)
  }

  public setBloomStrength(value: number): void {
    this.bloomPass.strength = value
  }
}
