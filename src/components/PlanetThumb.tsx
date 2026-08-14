/** PlanetThumb.tsx —— 小尺寸像素星球缩略图（关卡卡片 / 报告 / 身份证复用） */
import { useEffect, useRef } from 'react';
import { drawPlanet, type PlanetVisual } from '../render/planetRenderer';

interface PlanetThumbProps {
  visual: PlanetVisual;
  size?: number;
  /** 内部低分辨率边长 */
  inner?: number;
  animate?: boolean;
  className?: string;
  bg?: string;
}

export default function PlanetThumb({ visual, size = 120, inner = 96, animate = false, className, bg = '#050a14' }: PlanetThumbProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const visualRef = useRef(visual);
  visualRef.current = visual;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    let raf = 0;
    let frame = 0;
    const draw = () => {
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, inner, inner);
      const v = visualRef.current;
      drawPlanet(ctx, inner / 2, inner / 2, Math.floor(inner * 0.36), animate ? { ...v, phase: frame * 0.004 } : v);
      frame++;
    };
    draw();
    if (animate) {
      const loop = () => {
        raf = requestAnimationFrame(loop);
        if (frame % 3 === 0) draw();
        frame++;
      };
      raf = requestAnimationFrame(loop);
    }
    return () => cancelAnimationFrame(raf);
  }, [inner, animate, bg]);

  return <canvas ref={ref} width={inner} height={inner} className={className} style={{ imageRendering: 'pixelated', width: size, height: size }} />;
}
