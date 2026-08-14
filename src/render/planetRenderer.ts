/** planetRenderer.ts —— 星球与恒星的程序化像素绘制 */
import type { PlanetState, StarPreset } from '../game/types';
import { STATE_PALETTE } from '../game/planetTypes';
import { fbm2, hash2 } from './pixel';

/** 星球的可视化状态（由参数或模拟结果推导） */
export interface PlanetVisual {
  state: PlanetState;
  /** 液态水覆盖 0-1 */
  liquid: number;
  /** 冰覆盖 0-1 */
  ice: number;
  /** 云覆盖 0-1 */
  cloud: number;
  /** 大气光圈强度 0-1 */
  halo: number;
  /** 自转相位（弧度，驱动大陆移动） */
  phase: number;
  /** 地形种子 */
  seed: number;
  /** 是否潮汐锁定（显示晨昏带） */
  locked?: boolean;
}

function pick(arr: string[], t: number): string {
  const i = Math.min(arr.length - 1, Math.max(0, Math.floor(t * arr.length)));
  return arr[i];
}

/** 绘制星球（cx,cy,r 为内部低分辨率坐标） */
export function drawPlanet(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, v: PlanetVisual): void {
  const pal = STATE_PALETTE[v.state];
  const oceanLevel = 0.62 - v.liquid * 0.34; // 水越多，海洋阈值越低 => 海洋越广
  const iceLine = 1 - v.ice * 1.25; // 冰盖从两极扩张
  const r2 = r * r;

  // 大气光圈（先画在星球底层之下）
  if (v.halo > 0.02) {
    const haloR = r + Math.max(1, Math.round(v.halo * 3));
    for (let y = -haloR; y <= haloR; y++) {
      for (let x = -haloR; x <= haloR; x++) {
        const d2 = x * x + y * y;
        if (d2 <= r2 || d2 > haloR * haloR) continue;
        // 像素化光圈：只在部分像素上绘制，形成颗粒感
        if (hash2(x, y, v.seed + 7) > v.halo * 0.9) continue;
        ctx.fillStyle = pal.halo;
        ctx.fillRect(cx + x, cy + y, 1, 1);
      }
    }
  }

  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const d2 = x * x + y * y;
      if (d2 > r2) continue;
      const u = x / r;
      const vv = y / r;

      // 大陆噪声：随自转相位横向移动
      const nx = u * 2.6 + v.phase * 1.4;
      const ny = vv * 2.6;
      const cont = fbm2(nx + 3.7, ny + 1.3, v.seed, 3);

      let color: string;
      const isIceLat = Math.abs(vv) > Math.max(0.15, iceLine);
      if (v.ice >= 0.96) {
        // 全球冰封
        color = pick(['#dcecf6', pal.ice, '#c2d8e8'], cont);
      } else if (isIceLat && v.ice > 0.05) {
        color = pal.ice;
      } else if (cont < oceanLevel) {
        if (v.liquid <= 0.02) {
          color = pick(pal.land, cont / oceanLevel);
        } else {
          color = pick(pal.ocean, 0.3 + cont * 0.6);
        }
      } else {
        color = pick(pal.land, (cont - oceanLevel) / (1 - oceanLevel));
      }

      // 云层（独立噪声层，移动速度略不同）
      const cn = fbm2(u * 3.1 + v.phase * 2.0 + 9.1, vv * 3.1 + 4.7, v.seed + 55, 2);
      if (cn > 1 - v.cloud * 0.78 && v.cloud > 0.03) {
        color = pal.cloud;
      }

      // 潮汐锁定：永夜面变暗
      if (v.locked && u > 0.15) {
        color = blend(color, pal.shadow, Math.min(0.85, (u - 0.15) * 1.4));
      }

      // 昼夜光影（光源在左侧）：右侧渐暗，左上高光
      const lightDot = -u * 0.62 - vv * 0.28;
      if (!v.locked) {
        if (lightDot > 0.42) color = blend(color, '#ffffff', 0.14);
        else if (u > 0.35) color = blend(color, pal.shadow, Math.min(0.7, (u - 0.35) * 1.2));
      }
      // 球形边缘压暗
      const edge = Math.sqrt(d2) / r;
      if (edge > 0.82) color = blend(color, pal.shadow, (edge - 0.82) * 1.6);

      ctx.fillStyle = color;
      ctx.fillRect(cx + x, cy + y, 1, 1);
    }
  }
}

/** 颜色混合（hex → rgb） */
function blend(hexA: string, hexB: string, t: number): string {
  const a = parseColor(hexA);
  const b = parseColor(hexB);
  if (!a || !b) return hexA;
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

const colorCache = new Map<string, [number, number, number] | null>();
function parseColor(c: string): [number, number, number] | null {
  const hit = colorCache.get(c);
  if (hit !== undefined) return hit;
  let out: [number, number, number] | null = null;
  if (c.startsWith('#') && c.length === 7) {
    out = [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  } else if (c.startsWith('rgb(')) {
    const parts = c.slice(4, -1).split(',').map((n) => parseInt(n, 10));
    out = [parts[0], parts[1], parts[2]];
  }
  colorCache.set(c, out);
  return out;
}

/** 绘制恒星（像素光球 + 脉动光晕） */
export function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, star: StarPreset, frame: number): void {
  const r = star.pixelRadius;
  const pulse = Math.floor(frame / 8) % 4;
  const glowR = r + 3 + (pulse === 3 ? 1 : 0);

  // 光晕（稀疏像素点）
  for (let y = -glowR - 2; y <= glowR + 2; y++) {
    for (let x = -glowR - 2; x <= glowR + 2; x++) {
      const d = Math.sqrt(x * x + y * y);
      if (d <= r || d > glowR + 2) continue;
      const a = 1 - (d - r) / (glowR + 2 - r);
      if (hash2(x, y, 99 + pulse) > a * (star.activity > 0.6 ? 0.75 : 0.55)) continue;
      ctx.fillStyle = star.glowColor;
      ctx.globalAlpha = Math.max(0.12, a * 0.55);
      ctx.fillRect(cx + x, cy + y, 1, 1);
    }
  }
  ctx.globalAlpha = 1;

  // 光球：中心亮、边缘暗，活跃恒星带黑子/亮斑
  const r2 = r * r;
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y > r2) continue;
      const d = Math.sqrt(x * x + y * y) / r;
      const n = fbm2(x * 0.7 + pulse * 0.3, y * 0.7, star.id.length * 17, 2);
      let color = star.color;
      if (d < 0.45) color = star.glowColor;
      else if (d > 0.8) color = blend(star.color, '#3a1508', 0.45);
      if (star.activity > 0.5 && n > 0.72) color = blend(star.color, '#ffffff', 0.5); // 耀斑亮斑
      if (star.activity < 0.5 && n < 0.28) color = blend(star.color, '#5a2a10', 0.4); // 黑子
      ctx.fillStyle = color;
      ctx.fillRect(cx + x, cy + y, 1, 1);
    }
  }
}

/** 耀斑冲击波（模拟事件特效） */
export function drawFlareWave(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number): void {
  const rr = Math.round(radius);
  ctx.fillStyle = '#ff5a4a';
  const steps = Math.max(8, rr);
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    if (hash2(i, rr, 5) > 0.7) continue;
    ctx.fillRect(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), 1, 1);
  }
}
