<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue'
import {
  createDotSystem,
  updateDots,
  renderDots,
  generateGridPoints,
  generateCirclePoints,
  generateImagePoints,
  type DotSystem,
  type Shockwave
} from '../lib/particle-system'

interface Props {
  width?: number
  height?: number
  particleColor?: string
  invert?: boolean
  particleSize?: number
  particleSpacing?: number
  shape?: 'grid' | 'circle' | 'image'
  imageSrc?: string
  useImageColors?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  width: 400,
  height: 400,
  particleColor: '#da7756',
  invert: false,
  particleSize: 1.5,
  particleSpacing: 4,
  shape: 'grid',
  imageSrc: '',
  useImageColors: true
})

const canvasRef = ref<HTMLCanvasElement | null>(null)

// 使用模块级变量存储粒子系统，避免响应式代理
let system: DotSystem | null = null
let shockwaves: Shockwave[] = []
let mouseX = 0
let mouseY = 0
let mouseActive = false
let animFrameId = 0
let isRunning = false

const parseColor = (color: string) => {
  const hex = color.replace('#', '')
  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16)
  }
}

const buildParticles = async () => {
  const canvas = canvasRef.value
  if (!canvas) return

  const { width, height, particleSize, particleSpacing, shape, imageSrc, useImageColors } = props
  let points: Float32Array
  let colors: Uint8Array | undefined
  let actualWidth = width
  let actualHeight = height

  if (shape === 'image' && imageSrc) {
    try {
      const result = await generateImagePoints(imageSrc, {
        targetWidth: width,
        targetHeight: height,
        spacing: particleSpacing,
        minAlpha: 10 // 更低的透明度阈值，保留更多像素
      })
      points = result.points
      actualWidth = result.width
      actualHeight = result.height
      if (useImageColors) {
        colors = result.colors
      }
    } catch (error) {
      console.error('Failed to load image for particles:', error)
      // 回退到圆形
      points = generateCirclePoints(width / 2, height / 2, Math.min(width, height) / 2.5, particleSpacing)
    }
  } else if (shape === 'circle') {
    points = generateCirclePoints(width / 2, height / 2, Math.min(width, height) / 2.5, particleSpacing)
  } else {
    points = generateGridPoints(width, height, particleSpacing)
  }

  // 居中粒子
  const offsetX = (width - actualWidth) / 2
  const offsetY = (height - actualHeight) / 2

  system = createDotSystem(points, 1, particleSize, offsetX, offsetY, colors)
  shockwaves = []

  const dpr = window.devicePixelRatio || 1
  canvas.width = width * dpr
  canvas.height = height * dpr
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`

  const ctx = canvas.getContext('2d')
  if (ctx && system) {
    renderDots(ctx, system, props.invert, width, height, dpr, parseColor(props.particleColor))
  }
}

const startLoop = () => {
  if (isRunning) return
  isRunning = true

  const canvas = canvasRef.value
  if (!canvas) return

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const dpr = window.devicePixelRatio || 1

  const tick = () => {
    if (!system) {
      isRunning = false
      return
    }

    const needsMore = updateDots(system, mouseX, mouseY, mouseActive, shockwaves, performance.now())
    renderDots(ctx, system, props.invert, props.width, props.height, dpr, parseColor(props.particleColor))

    if (needsMore) {
      animFrameId = requestAnimationFrame(tick)
    } else {
      isRunning = false
    }
  }

  animFrameId = requestAnimationFrame(tick)
}

const handlePointerMove = (e: PointerEvent) => {
  const canvas = canvasRef.value
  if (!canvas) return

  const rect = canvas.getBoundingClientRect()
  mouseX = e.clientX - rect.left
  mouseY = e.clientY - rect.top
  mouseActive = true
  startLoop()
}

const handlePointerLeave = (e: PointerEvent) => {
  if (e.pointerType !== 'mouse') return
  mouseActive = false
  startLoop()
}

const handlePointerUp = (e: PointerEvent) => {
  const canvas = canvasRef.value
  if (!canvas) return

  const rect = canvas.getBoundingClientRect()
  shockwaves.push({
    x: e.clientX - rect.left,
    y: e.clientY - rect.top,
    start: performance.now()
  })

  if (e.pointerType !== 'mouse') {
    mouseActive = false
  }
  startLoop()
}

const handlePointerCancel = () => {
  mouseActive = false
  startLoop()
}

onMounted(() => {
  buildParticles()

  const canvas = canvasRef.value
  if (!canvas) return

  canvas.addEventListener('pointermove', handlePointerMove)
  canvas.addEventListener('pointerleave', handlePointerLeave)
  canvas.addEventListener('pointerup', handlePointerUp)
  canvas.addEventListener('pointercancel', handlePointerCancel)
})

onUnmounted(() => {
  cancelAnimationFrame(animFrameId)
  isRunning = false

  const canvas = canvasRef.value
  if (!canvas) return

  canvas.removeEventListener('pointermove', handlePointerMove)
  canvas.removeEventListener('pointerleave', handlePointerLeave)
  canvas.removeEventListener('pointerup', handlePointerUp)
  canvas.removeEventListener('pointercancel', handlePointerCancel)
})

watch(
  () => [props.width, props.height, props.particleSize, props.particleSpacing, props.shape, props.imageSrc, props.useImageColors],
  () => {
    buildParticles()
  }
)
</script>

<template>
  <canvas
    ref="canvasRef"
    class="particle-canvas"
    :style="{ cursor: 'default', touchAction: 'none' }"
  />
</template>

<style scoped>
.particle-canvas {
  display: block;
}
</style>
