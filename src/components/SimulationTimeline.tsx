/** SimulationTimeline.tsx —— 12 个月模拟时间轴：温度曲线 + 关键指标 */
import { useEffect, useRef } from 'react';
import type { SimResult } from '../game/types';
import { RISK_LABEL } from '../game/types';

const W = 352;
const H = 96;

interface SimulationTimelineProps {
  result: SimResult | null;
  /** 回放进度 0-12；null 表示不在播放 */
  progress: number | null;
}

export default function SimulationTimeline({ result, progress }: SimulationTimelineProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = '#081020';
    ctx.fillRect(0, 0, W, H);

    if (!result) {
      ctx.fillStyle = '#44607f';
      ctx.font = 'bold 8px monospace';
      ctx.fillText('点击「运行一年」开始 12 个月的环境演化', 60, H / 2);
      return;
    }

    const temps = result.months.map((m) => m.tempC);
    const minT = Math.min(...temps, -20);
    const maxT = Math.max(...temps, 60);
    const range = Math.max(maxT - minT, 10);
    const padY = 12;
    const yOf = (t: number) => H - padY - ((t - minT) / range) * (H - padY * 2);
    const xOf = (i: number) => 14 + (i / 11) * (W - 28);

    // 网格与参考线
    ctx.fillStyle = '#142a44';
    for (let i = 0; i < 12; i++) ctx.fillRect(Math.round(xOf(i)), 6, 1, H - 12);
    const zeroY = Math.round(yOf(0));
    if (zeroY > 4 && zeroY < H - 4) {
      ctx.fillStyle = '#3d6f9e';
      for (let x = 10; x < W - 10; x += 4) ctx.fillRect(x, zeroY, 2, 1);
      ctx.fillStyle = '#7d97b4';
      ctx.font = '7px monospace';
      ctx.fillText('0℃', 2, zeroY - 2);
    }
    const boilY = Math.round(yOf(60));
    if (boilY > 4 && boilY < H - 4) {
      ctx.fillStyle = '#7a4a3a';
      for (let x = 10; x < W - 10; x += 4) ctx.fillRect(x, boilY, 2, 1);
    }

    // 温度曲线（像素阶梯线）
    const limit = progress !== null ? Math.min(progress, 12) : 12;
    for (let i = 0; i < 11; i++) {
      if (i >= limit) break;
      const x0 = Math.round(xOf(i));
      const y0 = Math.round(yOf(temps[i]));
      const x1 = Math.round(xOf(i + 1));
      const y1 = Math.round(yOf(temps[Math.min(i + 1, Math.floor(limit))]));
      ctx.fillStyle = temps[i] > 55 ? '#ff6a5c' : temps[i] < 0 ? '#7fe8ff' : '#38d6be';
      // 阶梯化：先横后竖
      const steps = Math.abs(x1 - x0);
      for (let s = 0; s <= steps; s++) {
        const t = steps === 0 ? 1 : s / steps;
        ctx.fillRect(x0 + Math.round((x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), 1, 1);
      }
      // 月份数据点
      ctx.fillStyle = result.months[i].liquidWaterFrac > 0.15 ? '#4ee6a8' : '#ff6a5c';
      ctx.fillRect(x0 - 1, y0 - 1, 3, 3);
    }
    // 当前回放游标
    if (progress !== null && progress < 12) {
      const cx = Math.round(xOf(Math.min(progress, 11)));
      ctx.fillStyle = '#ffd66e';
      ctx.fillRect(cx, 4, 1, H - 8);
    }
  }, [result, progress]);

  return (
    <div className="pixel-panel timeline-panel">
      <div className="panel-title">年度模拟 · 环境演化</div>
      <canvas ref={ref} width={W} height={H} className="timeline-canvas" aria-label="12个月温度曲线" />
      {result && (
        <div className="tl-metrics">
          <div className="tl-metric">
            <div className="m-label">月份</div>
            <div className="m-value">{progress !== null ? `${Math.min(12, Math.floor(progress) + 1)} / 12` : '12 / 12'}</div>
          </div>
          <div className={`tl-metric ${result.liquidMonths >= 9 ? 'good' : result.liquidMonths >= 5 ? '' : 'bad'}`}>
            <div className="m-label">液态水月份</div>
            <div className="m-value">{result.liquidMonths} 个月</div>
          </div>
          <div className={`tl-metric ${result.finalRetention >= 0.6 ? 'good' : 'bad'}`}>
            <div className="m-label">大气保留率</div>
            <div className="m-value">{(result.finalRetention * 100).toFixed(0)}%</div>
          </div>
          <div className={`tl-metric ${result.flarePeak === 'severe' ? 'bad' : result.flarePeak === 'moderate' ? '' : 'good'}`}>
            <div className="m-label">耀斑风险（{result.totalFlares} 次）</div>
            <div className="m-value">{RISK_LABEL[result.flarePeak]}</div>
          </div>
          <div className={`tl-metric ${result.tidalPeak === 'severe' ? 'bad' : result.tidalPeak === 'moderate' ? '' : 'good'}`}>
            <div className="m-label">潮汐风险</div>
            <div className="m-value">{RISK_LABEL[result.tidalPeak]}{result.tidallyLocked ? '·已锁定' : ''}</div>
          </div>
          <div className={`tl-metric ${result.seasonSwing <= 35 ? 'good' : result.seasonSwing <= 50 ? '' : 'bad'}`}>
            <div className="m-label">季节稳定度</div>
            <div className="m-value">温差 {result.seasonSwing.toFixed(0)}℃</div>
          </div>
        </div>
      )}
      {result && (
        <div style={{ marginTop: 10 }}>
          <div className="param-desc" style={{ marginBottom: 3 }}>液态水月份分布（绿=存在）</div>
          <div className="seg-bar" aria-label="液态水月份分布">
            {result.months.map((m) => (
              <span key={m.month} className={m.liquidWaterFrac > 0.15 ? 'on' : 'bad'} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
