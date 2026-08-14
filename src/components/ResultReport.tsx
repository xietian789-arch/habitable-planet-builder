/** ResultReport.tsx —— 年度模拟结果报告弹层 */
import { useState } from 'react';
import type { Diagnosis, LevelDef, LevelJudgement, PlanetParams, SimResult, StarPreset } from '../game/types';
import { PLANET_STATE_LABEL, RISK_LABEL } from '../game/types';
import { previewState } from '../game/planetTypes';
import PlanetThumb from './PlanetThumb';
import { sfx } from '../game/audio';

interface ResultReportProps {
  level: LevelDef;
  star: StarPreset;
  params: PlanetParams;
  result: SimResult;
  judgement: LevelJudgement;
  diagnoses: Diagnosis[];
  hasNextLevel: boolean;
  onAdjust: () => void;
  onRerun: () => void;
  onHint: () => void;
  onIdCard: () => void;
  onNextLevel: () => void;
  onContinue: () => void;
}

export default function ResultReport({
  level,
  params,
  result,
  judgement,
  diagnoses,
  hasNextLevel,
  onAdjust,
  onRerun,
  onHint,
  onIdCard,
  onNextLevel,
  onContinue,
}: ResultReportProps) {
  const [hintShown, setHintShown] = useState(false);
  const last = result.months[11];
  const finalVisual = {
    state: previewState({
      avgTempC: result.avgTempC,
      water: params.water,
      atmosphere: params.atmosphere * result.finalRetention,
      tidallyLocked: result.tidallyLocked,
    }),
    liquid: last.liquidWaterFrac,
    ice: last.iceFrac,
    cloud: last.cloudFrac,
    halo: Math.min(1, params.atmosphere * result.finalRetention),
    phase: 0.6,
    seed: result.seed,
    locked: result.tidallyLocked,
  };

  return (
    <div className="overlay" role="dialog" aria-label="模拟结果报告">
      <div className="pixel-panel overlay-box wide">
        <div className="panel-title">
          {level.name} · 年度模拟报告 {judgement.pass ? '—— 目标达成' : '—— 未达标'}
        </div>
        <div className="report-grid">
          <div>
            <PlanetThumb visual={finalVisual} size={210} inner={140} className="report-planet" />
            <div style={{ textAlign: 'center', marginTop: 8 }}>
              <div className="report-score">{judgement.score.toFixed(1)}</div>
              <div style={{ color: 'var(--text-dim)', fontSize: 11 }}>综合得分 / 100</div>
              <div className="report-stars" aria-label={`${judgement.stars} 星`}>
                {'★'.repeat(judgement.stars)}
                {'☆'.repeat(3 - judgement.stars)}
              </div>
            </div>
          </div>
          <div>
            <div className="report-stats">
              <div><span className="k">平均温度</span><span className="v">{result.avgTempC.toFixed(1)}℃</span></div>
              <div><span className="k">最大季节温差</span><span className="v">{result.seasonSwing.toFixed(1)}℃</span></div>
              <div><span className="k">液态水月份</span><span className="v">{result.liquidMonths} / 12</span></div>
              <div><span className="k">大气保留率</span><span className="v">{(result.finalRetention * 100).toFixed(0)}%</span></div>
              <div><span className="k">耀斑风险</span><span className="v">{RISK_LABEL[result.flarePeak]}（{result.totalFlares} 次）</span></div>
              <div><span className="k">潮汐风险</span><span className="v">{RISK_LABEL[result.tidalPeak]}{result.tidallyLocked ? ' · 已锁定' : ''}</span></div>
              <div><span className="k">主要环境状态</span><span className="v">{PLANET_STATE_LABEL[result.finalState]}</span></div>
              <div><span className="k">随机种子</span><span className="v">{result.seed}</span></div>
            </div>
            {!judgement.pass && (
              <div className="fail-reasons">
                {judgement.failedReasons.map((r, i) => (
                  <div key={i}>✖ {r}</div>
                ))}
              </div>
            )}
            {diagnoses.map((d, i) => (
              <div key={i} className={`diag-item ${judgement.pass ? '' : 'bad'}`}>
                <div className="d-what">◆ {d.what}</div>
                <div className="d-why">原因：{d.why}</div>
                <div className="d-advice">建议：{d.advice}</div>
              </div>
            ))}
            {hintShown && <div className="diag-item" style={{ borderLeftColor: 'var(--gold)' }}>任务提示：{level.hint}</div>}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
          {judgement.pass ? (
            <>
              <button className="pixel-btn gold" onClick={() => { sfx.select(); onIdCard(); }}>✧ 生成行星身份证</button>
              {hasNextLevel && (
                <button className="pixel-btn primary" onClick={() => { sfx.select(); onNextLevel(); }}>▶ 进入下一关</button>
              )}
              <button className="pixel-btn" onClick={() => { sfx.click(); onContinue(); }}>继续优化</button>
            </>
          ) : (
            <>
              <button className="pixel-btn primary" onClick={() => { sfx.click(); onAdjust(); }}>← 返回调整</button>
              <button className="pixel-btn" onClick={() => { sfx.click(); setHintShown(true); onHint(); }}>使用提示</button>
              <button className="pixel-btn" onClick={() => { sfx.run(); onRerun(); }}>重新模拟</button>
            </>
          )}
        </div>
        <div className="foot-note">位于宜居带，只代表液态水可能存在，不代表一定存在生命。</div>
      </div>
    </div>
  );
}
