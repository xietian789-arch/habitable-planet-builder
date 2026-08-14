/** pixel.ts —— 像素渲染基础工具：确定性噪声、星空、整数圆 */

/** 2D 整数哈希 → [0,1) */
export function hash2(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 144665) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  h = (h ^ (h >> 16)) >>> 0;
  return h / 4294967296;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** 2D 值噪声（双线性 + 平滑） */
export function valueNoise2(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  const u = smooth(xf);
  const v = smooth(yf);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

/** 分形噪声 fbm */
export function fbm2(x: number, y: number, seed: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.55;
  let fx = x;
  let fy = y;
  let total = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2(fx, fy, seed + i * 131) * amp;
    total += amp;
    amp *= 0.5;
    fx *= 2.1;
    fy *= 2.1;
  }
  return sum / total;
}

export interface BgStar {
  x: number;
  y: number;
  bright: number; // 0-1
  twinklePhase: number;
}

/** 生成确定性星空 */
export function makeStarfield(width: number, height: number, count: number, seed: number): BgStar[] {
  const stars: BgStar[] = [];
  for (let i = 0; i < count; i++) {
    const a = hash2(i, 7, seed);
    const b = hash2(i, 13, seed);
    const c = hash2(i, 29, seed);
    stars.push({
      x: Math.floor(a * width),
      y: Math.floor(b * height),
      bright: 0.25 + c * 0.75,
      twinklePhase: hash2(i, 41, seed) * Math.PI * 2,
    });
  }
  return stars;
}

export function drawStarfield(ctx: CanvasRenderingContext2D, stars: BgStar[], frame: number): void {
  // 8-12fps 逐帧感：每 6 帧切换一次闪烁状态
  const tw = Math.floor(frame / 6) % 3;
  for (const s of stars) {
    const flicker = 0.6 + 0.4 * Math.sin(s.twinklePhase + tw * 2.1);
    const alpha = s.bright * flicker;
    if (alpha < 0.3) continue;
    ctx.fillStyle = alpha > 0.75 ? '#cfe8ff' : alpha > 0.5 ? '#7fa8d0' : '#44607f';
    ctx.fillRect(s.x, s.y, 1, 1);
  }
}

/** 画一个像素实心圆（逐像素判定） */
export function fillPixelCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  colorFn: (x: number, y: number, dx: number, dy: number) => string | null
): void {
  const r2 = r * r;
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y > r2) continue;
      const c = colorFn(cx + x, cy + y, x / r, y / r);
      if (c) {
        ctx.fillStyle = c;
        ctx.fillRect(cx + x, cy + y, 1, 1);
      }
    }
  }
}
