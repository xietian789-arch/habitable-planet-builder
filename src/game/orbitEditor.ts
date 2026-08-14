/** orbitEditor.ts —— 轨道视图几何换算与拖拽逻辑（纯逻辑，便于测试与复用） */
import type { StarPreset } from './types';
import { habitableZone } from './starPresets';
import { clamp } from './simulation';

export const ORBIT_W = 384;
export const ORBIT_H = 216;
export const STAR_POS = { x: 74, y: 108 };

export interface OrbitGeometry {
  /** 视图最大可见距离 AU */
  viewMaxAU: number;
  /** 像素 / AU */
  pxPerAU: number;
  /** 可拖动的最小轨道 AU */
  minAU: number;
  /** 宜居带 */
  hzInnerAU: number;
  hzOuterAU: number;
}

export function orbitGeometry(star: StarPreset): OrbitGeometry {
  const hz = habitableZone(star);
  const viewMaxAU = Math.max(hz.outer * 3, 0.4);
  const pxPerAU = 216 / viewMaxAU;
  return {
    viewMaxAU,
    pxPerAU,
    minAU: Math.max(0.03, 24 / pxPerAU),
    hzInnerAU: hz.inner,
    hzOuterAU: hz.outer,
  };
}

export function auToPx(au: number, geo: OrbitGeometry): number {
  return au * geo.pxPerAU;
}

/** 画布坐标 → AU（以恒星为原点） */
export function pxToAu(px: number, py: number, geo: OrbitGeometry): number {
  const dx = px - STAR_POS.x;
  const dy = py - STAR_POS.y;
  const distPx = Math.sqrt(dx * dx + dy * dy);
  return clamp(distPx / geo.pxPerAU, geo.minAU, geo.viewMaxAU);
}

/** 椭圆轨道上某真近点角 theta 处的像素位置（恒星位于焦点） */
export function ellipsePoint(aAU: number, e: number, theta: number, geo: OrbitGeometry): { x: number; y: number } {
  const rAU = aAU * ((1 - e * e) / (1 + e * Math.cos(theta)));
  const rPx = rAU * geo.pxPerAU;
  return { x: STAR_POS.x + Math.cos(theta) * rPx, y: STAR_POS.y + Math.sin(theta) * rPx * 0.62 };
}

/** 判断指针是否命中行星 */
export function hitPlanet(px: number, py: number, planetX: number, planetY: number): boolean {
  const dx = px - planetX;
  const dy = py - planetY;
  return dx * dx + dy * dy <= 13 * 13;
}
