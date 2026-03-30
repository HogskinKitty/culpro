export interface Shockwave {
  x: number
  y: number
  start: number
}

export interface DotSystem {
  count: number
  baseX: Float32Array
  baseY: Float32Array
  dx: Float32Array
  dy: Float32Array
  brightness: Float32Array
  tint: Float32Array
  size: number
  // 新增：存储每个粒子的原始颜色
  colors?: Uint8Array
}

const SHOCKWAVE_SPEED = 225
const SHOCKWAVE_WIDTH = 37
const SHOCKWAVE_STRENGTH = 20
const SHOCKWAVE_DURATION = 675

// 鼠标排斥参数 - 小范围影响，只挤开鼠标附近的粒子
const MOUSE_RADIUS = 45  // 进一步缩小影响范围
const MOUSE_FORCE_PEAK = 35  // 增强峰值力度

const EASING = 0.08
const SNAP_THRESHOLD = 0.01
const FORCE_CUTOFF_DIST = 80  // 缩小截止距离

export function createDotSystem(
  points: Float32Array,
  scaleFactor: number,
  dotScale: number,
  offsetX: number,
  offsetY: number,
  colors?: Uint8Array
): DotSystem {
  const count = points.length / 2
  const baseX = new Float32Array(count)
  const baseY = new Float32Array(count)
  const dx = new Float32Array(count)
  const dy = new Float32Array(count)
  const brightness = new Float32Array(count)
  const tint = new Float32Array(count)

  for (let i = 0; i < count; i++) {
    baseX[i] = offsetX + points[i * 2] * scaleFactor
    baseY[i] = offsetY + points[i * 2 + 1] * scaleFactor
    brightness[i] = 1
    tint[i] = 1
  }

  return {
    count,
    baseX,
    baseY,
    dx,
    dy,
    brightness,
    tint,
    size: scaleFactor * dotScale,
    colors
  }
}

export function updateDots(
  sys: DotSystem,
  mouseX: number,
  mouseY: number,
  mouseActive: boolean,
  shockwaves: Shockwave[],
  now: number
): boolean {
  const { count, baseX, baseY, dx, dy } = sys
  let numActive = shockwaves.length

  for (let k = shockwaves.length - 1; k >= 0; k--) {
    if (now - shockwaves[k].start >= SHOCKWAVE_DURATION) {
      shockwaves.splice(k, 1)
      numActive--
    }
  }

  const shockMultiplier = numActive > 0 ? 1 + 0.5 * (numActive - 1) : 0
  let hasMotion = false

  for (let i = 0; i < count; i++) {
    let targetFx = 0
    let targetFy = 0

    if (mouseActive) {
      const vx = baseX[i] + dx[i] - mouseX
      const vy = baseY[i] + dy[i] - mouseY
      const dist2 = vx * vx + vy * vy

      // 只影响鼠标附近的粒子，远处粒子完全不受力
      if (dist2 > 0.1 && dist2 < FORCE_CUTOFF_DIST * FORCE_CUTOFF_DIST) {
        const dist = Math.sqrt(dist2)
        // 使用陡峭的衰减：距离越远，力迅速趋近于0
        // 在 MOUSE_RADIUS 内较强，超过后快速衰减到0
        const normalizedDist = dist / MOUSE_RADIUS
        // 使用 exp(-x^4) 衰减，在边界处平滑过渡到接近0
        const falloff = Math.exp(-normalizedDist * normalizedDist * normalizedDist * normalizedDist * 2)
        const force = falloff * MOUSE_FORCE_PEAK

        if (force > 0.1) {
          targetFx += (vx / dist) * force
          targetFy += (vy / dist) * force
        }
      }
    }

    for (let k = 0; k < shockwaves.length; k++) {
      const sw = shockwaves[k]
      const elapsed = now - sw.start
      const radius = (elapsed / 1000) * SHOCKWAVE_SPEED
      const life = 1 - elapsed / SHOCKWAVE_DURATION
      const sx = baseX[i] - sw.x
      const sy = baseY[i] - sw.y
      const dist = Math.sqrt(sx * sx + sy * sy)

      if (dist >= 0.1) {
        const band = Math.abs(dist - radius)
        if (band < SHOCKWAVE_WIDTH) {
          const waveForce =
            (1 - band / SHOCKWAVE_WIDTH) * life * SHOCKWAVE_STRENGTH * shockMultiplier
          targetFx += (sx / dist) * waveForce
          targetFy += (sy / dist) * waveForce
        }
      }
    }

    dx[i] += (targetFx - dx[i]) * EASING
    dy[i] += (targetFy - dy[i]) * EASING

    if (Math.abs(dx[i]) < SNAP_THRESHOLD) dx[i] = 0
    if (Math.abs(dy[i]) < SNAP_THRESHOLD) dy[i] = 0

    if (dx[i] !== 0 || dy[i] !== 0) hasMotion = true
  }

  return hasMotion || shockwaves.length > 0 || mouseActive
}

export function renderDots(
  ctx: CanvasRenderingContext2D,
  sys: DotSystem,
  invert: boolean,
  canvasW: number,
  canvasH: number,
  dpr: number,
  customColor?: { r: number; g: number; b: number }
): void {
  ctx.clearRect(0, 0, canvasW * dpr, canvasH * dpr)

  const radius = sys.size * dpr * 0.5  // 圆点半径

  // 如果有原始颜色数据，按颜色分桶渲染
  if (sys.colors && sys.colors.length > 0) {
    const colorBuckets: Map<string, number[]> = new Map()

    for (let i = 0; i < sys.count; i++) {
      const colorIdx = i * 4
      const r = sys.colors[colorIdx]
      const g = sys.colors[colorIdx + 1]
      const b = sys.colors[colorIdx + 2]
      const a = sys.colors[colorIdx + 3] / 255

      const key = `${r},${g},${b},${a}`
      if (!colorBuckets.has(key)) {
        colorBuckets.set(key, [])
      }
      colorBuckets.get(key)!.push(i)
    }

    colorBuckets.forEach((ids, key) => {
      const [r, g, b, a] = key.split(',').map(Number)
      ctx.fillStyle = `rgba(${r},${g},${b},${a})`
      ctx.beginPath()

      for (const i of ids) {
        const rx = (sys.baseX[i] + sys.dx[i]) * dpr
        const ry = (sys.baseY[i] + sys.dy[i]) * dpr
        ctx.moveTo(rx + radius, ry)
        ctx.arc(rx, ry, radius, 0, Math.PI * 2)
      }

      ctx.fill()
    })
  } else {
    // 原有的单色渲染逻辑
    const r = customColor?.r ?? (invert ? 0 : 218)
    const g = customColor?.g ?? (invert ? 0 : 119)
    const b = customColor?.b ?? (invert ? 0 : 86)

    const buckets: number[][] = new Array(126)
    for (let z = 0; z < 126; z++) buckets[z] = []

    for (let i = 0; i < sys.count; i++) {
      const bucket = 6 * Math.round(20 * sys.brightness[i]) + Math.round(5 * sys.tint[i])
      const clamped = Math.max(0, Math.min(125, bucket))
      buckets[clamped].push(i)
    }

    for (let z = 0; z < 126; z++) {
      const ids = buckets[z]
      if (ids.length === 0) continue

      const alpha = Math.floor(z / 6) / 20
      ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`
      ctx.beginPath()

      for (let j = 0; j < ids.length; j++) {
        const i = ids[j]
        const rx = (sys.baseX[i] + sys.dx[i]) * dpr
        const ry = (sys.baseY[i] + sys.dy[i]) * dpr
        ctx.moveTo(rx + radius, ry)
        ctx.arc(rx, ry, radius, 0, Math.PI * 2)
      }

      ctx.fill()
    }
  }
}

export function generateGridPoints(
  width: number,
  height: number,
  spacing: number = 4
): Float32Array {
  const cols = Math.ceil(width / spacing)
  const rows = Math.ceil(height / spacing)
  const points = new Float32Array(cols * rows * 2)
  let idx = 0

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      points[idx++] = x * spacing
      points[idx++] = y * spacing
    }
  }

  return points
}

export function generateCirclePoints(
  centerX: number,
  centerY: number,
  radius: number,
  density: number = 4
): Float32Array {
  const points: number[] = []

  for (let r = 0; r <= radius; r += density) {
    const circumference = 2 * Math.PI * r
    const numPoints = Math.max(1, Math.floor(circumference / density))

    for (let i = 0; i < numPoints; i++) {
      const angle = (i / numPoints) * 2 * Math.PI
      points.push(centerX + r * Math.cos(angle))
      points.push(centerY + r * Math.sin(angle))
    }
  }

  return new Float32Array(points)
}

export interface ImagePointsOptions {
  spacing?: number
  targetWidth?: number
  targetHeight?: number
  minAlpha?: number
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

export interface ImagePointsResult {
  points: Float32Array
  colors: Uint8Array
  width: number
  height: number
}

export function generatePointsFromImage(
  imageData: ImageData,
  options: ImagePointsOptions = {}
): { points: Float32Array; colors: Uint8Array } {
  const { spacing = 4, minAlpha = 128 } = options
  const { width, height, data } = imageData

  const tempPoints: number[] = []
  const tempColors: number[] = []

  for (let y = 0; y < height; y += spacing) {
    for (let x = 0; x < width; x += spacing) {
      const idx = (y * width + x) * 4
      const r = data[idx]
      const g = data[idx + 1]
      const b = data[idx + 2]
      const a = data[idx + 3]

      // 只要像素不透明就添加（移除亮度阈值过滤）
      if (a >= minAlpha) {
        tempPoints.push(x, y)
        tempColors.push(r, g, b, a)
      }
    }
  }

  return {
    points: new Float32Array(tempPoints),
    colors: new Uint8Array(tempColors)
  }
}

export async function generateImagePoints(
  imageSrc: string,
  options: ImagePointsOptions = {}
): Promise<ImagePointsResult> {
  const { targetWidth = 200, targetHeight = 200, spacing = 3, minAlpha = 128 } = options

  const img = await loadImage(imageSrc)

  // 创建离屏 canvas 来处理图像
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Failed to get canvas context')
  }

  // 计算缩放比例，保持宽高比
  const scale = Math.min(targetWidth / img.width, targetHeight / img.height)
  const scaledWidth = Math.floor(img.width * scale)
  const scaledHeight = Math.floor(img.height * scale)

  canvas.width = scaledWidth
  canvas.height = scaledHeight

  // 绘制缩放后的图像
  ctx.drawImage(img, 0, 0, scaledWidth, scaledHeight)

  // 获取图像数据
  const imageData = ctx.getImageData(0, 0, scaledWidth, scaledHeight)

  // 生成粒子点和颜色
  const { points, colors } = generatePointsFromImage(imageData, { spacing, minAlpha })

  return { points, colors, width: scaledWidth, height: scaledHeight }
}
