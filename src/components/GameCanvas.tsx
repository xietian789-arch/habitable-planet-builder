/** GameCanvas.tsx —— 轨道视图 / 星球近景 的交互式像素画布 */
import { useEffect, useRef } from 'react';
import type { PlanetParams, SimResult, StarPreset } from '../game/types';
import { previewState } from '../game/planetTypes';
import {
  ORBIT_W,
  ORBIT_H,
  STAR_POS,
  orbitGeometry,
  pxToAu,
  ellipsePoint,
  hitPlanet,
} from '../game/orbitEditor';
import { makeStarfield, drawStarfield, hash2 } from '../render/pixel';
import { drawPlanet, drawStar, drawFlareWave, type PlanetVisual } from '../render/planetRenderer';
import { clamp } from '../game/simulation';

export interface PlaybackState {
  /** 模拟进度 0-12（月） */
  progress: number;
  result: SimResult;
}

interface GameCanvasProps {
  star: StarPreset;
  params: PlanetParams;
  view: 'orbit' | 'closeup';
  playback: PlaybackState | null;
  interactive: boolean;
  onDistanceChange: (au: number) => void;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** 由回放进度插值出当前星球视觉状态 */
function playbackVisual(result: SimResult, progress: number, params: PlanetParams): PlanetVisual {
  const idx = clamp(Math.floor(progress), 0, 11);
  const frac = clamp(progress - idx, 0, 1);
  const mA = result.months[idx];
  const mB = result.months[Math.min(idx + 1, 11)];
  const temp = lerp(mA.tempC, mB.tempC, frac);
  const state = previewState({
    avgTempC: temp,
    water: params.water,
    atmosphere: params.atmosphere * lerp(mA.atmosphereRetention, mB.atmosphereRetention, frac),
    tidallyLocked: result.tidallyLocked,
  });
  return {
    state,
    liquid: lerp(mA.liquidWaterFrac, mB.liquidWaterFrac, frac),
    ice: lerp(mA.iceFrac, mB.iceFrac, frac),
    cloud: lerp(mA.cloudFrac, mB.cloudFrac, frac),
    halo: clamp(lerp(mA.atmosphereRetention, mB.atmosphereRetention, frac) * params.atmosphere, 0, 1.2) / 1.2,
    phase: progress * 0.5,
    seed: result.seed,
    locked: result.tidallyLocked,
  };
}

export default function GameCanvas({ star, params, view, playback, interactive, onDistanceChange }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef({ star, params, view, playback, interactive, onDistanceChange });
  propsRef.current = { star, params, view, playback, interactive, onDistanceChange };
  const dragRef = useRef<{ dragging: boolean; showTip: boolean }>({ dragging: false, showTip: false });
  const planetPosRef = useRef({ x: 200, y: 80 });
  const starsRef = useRef(makeStarfield(ORBIT_W, ORBIT_H, 90, 42));

  /* ---------- 渲染主循环 ---------- */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    let raf = 0;
    let frame = 0;

    const draw = () => {
      const { view: vw } = propsRef.current;
      ctx.imageSmoothingEnabled = false;

      // 背景
      ctx.fillStyle = '#060b16';
      ctx.fillRect(0, 0, ORBIT_W, ORBIT_H);
      drawStarfield(ctx, starsRef.current, frame);

      if (vw === 'orbit') {
        drawOrbitView(ctx, frame);
      } else {
        drawCloseupView(ctx, frame);
      }
      frame++;
    };

    /* 轨道视图 */
    const drawOrbitView = (ctx: CanvasRenderingContext2D, frame: number) => {
      const { star: st, params: pm, playback: pb, interactive: it } = propsRef.current;
      const geo = orbitGeometry(st);

      // --- 宜居带：半透明像素环带（抖动填充） ---
      const innerPx = geo.hzInnerAU * geo.pxPerAU;
      const outerPx = geo.hzOuterAU * geo.pxPerAU;
      for (let y = 0; y < ORBIT_H; y += 1) {
        for (let x = STAR_POS.x - outerPx - 2; x <= STAR_POS.x + outerPx + 2; x += 1) {
          const dx = x - STAR_POS.x;
          const dy = (y - STAR_POS.y) / 0.62;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < innerPx || d > outerPx) continue;
          if (hash2(x, y, 3) > 0.34) continue; // 抖动稀疏 => 半透明像素感
          ctx.fillStyle = 'rgba(56,214,190,0.16)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.fillStyle = 'rgba(56,214,190,0.75)';
      ctx.font = 'bold 7px monospace';
      ctx.fillText('宜居带', STAR_POS.x + outerPx - 20, 12);

      // --- 轨道椭圆（虚线像素） ---
      const thetaSteps = 120;
      for (let i = 0; i < thetaSteps; i++) {
        if (i % 3 === 2) continue;
        const th = (i / thetaSteps) * Math.PI * 2;
        const p = ellipsePoint(pm.distanceAU, pm.eccentricity, th, geo);
        ctx.fillStyle = 'rgba(120,170,220,0.5)';
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      }

      // --- 行星位置 ---
      let planetTheta = -0.55;
      let distNow = pm.distanceAU;
      let visual: PlanetVisual = idleVisual();
      if (pb) {
        planetTheta = (pb.progress / 12) * Math.PI * 2 - 0.55;
        const idx = clamp(Math.floor(pb.progress), 0, 11);
        distNow = pb.result.months[idx].distanceAU;
        visual = playbackVisual(pb.result, pb.progress, pm);
      }
      const pos = ellipsePoint(distNow, pm.eccentricity, planetTheta, geo);
      planetPosRef.current = pos;

      // --- 耀斑冲击波特效 ---
      if (pb) {
        for (const m of pb.result.months) {
          if (m.flareEvents <= 0) continue;
          const start = m.month - 1;
          const t = pb.progress - start;
          if (t > 0.05 && t < 1.0) {
            const distPx = distNow * geo.pxPerAU;
            drawFlareWave(ctx, STAR_POS.x, STAR_POS.y, t * distPx);
            drawFlareWave(ctx, STAR_POS.x, STAR_POS.y, t * distPx * 0.7);
          }
        }
      }

      // --- 恒星与行星 ---
      drawStar(ctx, STAR_POS.x, STAR_POS.y, st, frame);
      const planetR = clamp(Math.round(5 + pm.mass * 2), 5, 12);
      drawPlanet(ctx, Math.round(pos.x), Math.round(pos.y), planetR, { ...visual, phase: pb ? visual.phase : frame * 0.004 });

      // 拖动 / 悬停提示
      const showTip = dragRef.current.dragging || dragRef.current.showTip;
      if (it) {
        // 拖拽把手提示圈
        ctx.strokeStyle = dragRef.current.dragging ? 'rgba(255,214,110,0.9)' : 'rgba(120,220,255,0.5)';
        ctx.strokeRect(Math.round(pos.x) - planetR - 3.5, Math.round(pos.y) - planetR - 3.5, (planetR + 3.5) * 2, (planetR + 3.5) * 2);
      }
      if (showTip || pb) {
        ctx.fillStyle = '#0c1626';
        ctx.fillRect(Math.round(pos.x) - 24, Math.round(pos.y) - planetR - 16, 48, 10);
        ctx.fillStyle = '#7fe8ff';
        ctx.font = 'bold 7px monospace';
        ctx.fillText(`${distNow.toFixed(2)} AU`, Math.round(pos.x) - 20, Math.round(pos.y) - planetR - 8);
      }
      if (pb) {
        ctx.fillStyle = '#ffd66e';
        ctx.font = 'bold 8px monospace';
        ctx.fillText(`${Math.min(12, Math.floor(pb.progress) + 1)} 月`, ORBIT_W - 34, 14);
      }
    };

    /* 星球近景 */
    const drawCloseupView = (ctx: CanvasRenderingContext2D, frame: number) => {
      const { star: st, params: pm, playback: pb } = propsRef.current;
      let visual: PlanetVisual = idleVisual();
      if (pb) visual = playbackVisual(pb.result, pb.progress, pm);
      const r = 62;
      const cx = ORBIT_W / 2;
      const cy = ORBIT_H / 2 + 4;

      // 恒星光芒从左侧照入
      ctx.fillStyle = st.glowColor;
      ctx.globalAlpha = 0.1;
      for (let i = 0; i < 26; i++) {
        const a = -0.8 + hash2(i, 3, 8) * 1.6;
        const len = 40 + hash2(i, 5, 8) * 60;
        for (let d = 0; d < len; d += 2) {
          ctx.fillRect(Math.round(Math.cos(a) * d), Math.round(cy + Math.sin(a) * d * 0.4), 1, 1);
        }
      }
      ctx.globalAlpha = 1;

      drawPlanet(ctx, cx, cy, r, { ...visual, phase: pb ? visual.phase : frame * 0.003 });

      if (visual.locked) {
        ctx.fillStyle = '#ffb060';
        ctx.font = 'bold 8px monospace';
        ctx.fillText('潮汐锁定：右侧为永夜面', cx - 52, ORBIT_H - 8);
      }
      ctx.fillStyle = '#7fe8ff';
      ctx.font = 'bold 7px monospace';
      ctx.fillText(`轨道距离 ${pm.distanceAU.toFixed(2)} AU`, 8, ORBIT_H - 8);
      if (pb) {
        const idx = clamp(Math.floor(pb.progress), 0, 11);
        ctx.fillText(`${Math.min(12, idx + 1)} 月 · ${pb.result.months[idx].tempC.toFixed(0)}℃`, ORBIT_W - 76, 12);
      }
    };

    /* 待机视觉（由当前参数实时推导） */
    const idleVisual = (): PlanetVisual => {
      const { star: st, params: pm } = propsRef.current;
      const flux = st.luminosity / (pm.distanceAU * pm.distanceAU);
      const roughTemp = 278.3 * Math.pow(flux * 0.7, 0.25) - 273.15 + pm.greenhouse * 0.35 * (0.35 + 0.65 * pm.atmosphere) * 0.42;
      const tidal = Math.pow(0.16 / Math.max(pm.distanceAU, 0.02), 3) / Math.max(pm.mass, 0.1) >= 0.55;
      const state = previewState({ avgTempC: roughTemp, water: pm.water, atmosphere: pm.atmosphere, tidallyLocked: tidal });
      const liquid = roughTemp > 60 || roughTemp < 0 ? (roughTemp > 60 ? 0.06 : 0.04) : clamp(0.25 + roughTemp / 60, 0.2, 0.9) * (pm.water / 100) * 1.6;
      const ice = clamp((12 - roughTemp) / 52, 0, 1) * (pm.water > 5 ? 1 : 0.25);
      const cloud = clamp(0.08 + Math.max(0, (roughTemp - 5) / 45) * 0.6 * (pm.water / 100) + pm.greenhouse / 260, 0, 0.95);
      const halo = clamp(pm.atmosphere / 1.6, 0, 1);
      return { state, liquid: clamp(liquid, 0, 1), ice, cloud, halo, phase: 0, seed: 2026, locked: tidal };
    };

    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (frame % 2 === 0) draw(); // 约 30fps 上限；内部动画以 8-12fps 步进
      frame++;
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  /* ---------- 拖拽交互 ---------- */
  const toLocal = (e: React.PointerEvent): { x: number; y: number } => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * ORBIT_W,
      y: ((e.clientY - rect.top) / rect.height) * ORBIT_H,
    };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const { interactive: it, playback: pb, view: vw } = propsRef.current;
    if (!it || pb || vw !== 'orbit') return;
    const p = toLocal(e);
    if (hitPlanet(p.x, p.y, planetPosRef.current.x, planetPosRef.current.y)) {
      dragRef.current.dragging = true;
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      e.preventDefault();
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const { interactive: it, playback: pb, star: st, onDistanceChange: cb, view: vw } = propsRef.current;
    if (!it || pb || vw !== 'orbit') return;
    const p = toLocal(e);
    if (dragRef.current.dragging) {
      const geo = orbitGeometry(st);
      const au = Math.round(pxToAu(p.x, p.y, geo) * 100) / 100;
      cb(au);
    } else {
      dragRef.current.showTip = hitPlanet(p.x, p.y, planetPosRef.current.x, planetPosRef.current.y);
    }
  };

  const endDrag = () => {
    dragRef.current.dragging = false;
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const { interactive: it, playback: pb, params: pm, star: st, onDistanceChange: cb, view: vw } = propsRef.current;
    if (!it || pb || vw !== 'orbit') return;
    const geo = orbitGeometry(st);
    const step = (e.shiftKey ? 0.01 : 0.05) * Math.max(geo.viewMaxAU / 4, 0.2);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      cb(Math.round(Math.max(geo.minAU, pm.distanceAU - step) * 100) / 100);
      e.preventDefault();
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      cb(Math.round(Math.min(geo.viewMaxAU, pm.distanceAU + step) * 100) / 100);
      e.preventDefault();
    }
  };

  return (
    <canvas
      ref={canvasRef}
      width={ORBIT_W}
      height={ORBIT_H}
      className="game-canvas"
      tabIndex={0}
      aria-label="轨道视图画布：可拖动行星改变轨道距离"
      style={{ imageRendering: 'pixelated', touchAction: 'none' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={onKeyDown}
    />
  );
}
