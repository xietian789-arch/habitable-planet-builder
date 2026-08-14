/** StarSelector.tsx —— 恒星选择卡片 */
import { STAR_LIST } from '../game/starPresets';
import type { StarTypeId } from '../game/types';
import { sfx } from '../game/audio';

interface StarSelectorProps {
  selected: StarTypeId;
  lockedStar?: StarTypeId;
  onSelect: (id: StarTypeId) => void;
}

function statBar(label: string, v: number): string {
  const n = Math.round(v * 5);
  return `${label} ${'▰'.repeat(n)}${'▱'.repeat(5 - n)}`;
}

export default function StarSelector({ selected, lockedStar, onSelect }: StarSelectorProps) {
  return (
    <div className="pixel-panel">
      <div className="panel-title">恒星选择</div>
      {lockedStar && <div className="param-desc" style={{ marginBottom: 8, color: 'var(--warn)' }}>⚠ 本关任务指定了恒星类型：红矮星。</div>}
      <div className="star-grid">
        {STAR_LIST.map((s) => {
          const disabled = !!lockedStar && s.id !== lockedStar;
          return (
            <div
              key={s.id}
              className={`star-card ${selected === s.id ? 'selected' : ''} ${disabled ? 'disabled' : ''}`}
              role="button"
              tabIndex={disabled ? -1 : 0}
              aria-pressed={selected === s.id}
              onClick={() => {
                if (disabled) {
                  sfx.warn();
                  return;
                }
                sfx.select();
                onSelect(s.id);
              }}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !disabled) onSelect(s.id);
              }}
            >
              <div className="sc-name" style={{ color: s.glowColor }}>
                ● {s.name}
              </div>
              <div className="sc-stats">
                <span>{statBar('光度', Math.min(1, s.luminosity / 2.6))}</span>
                <span>{statBar('活跃', s.activity)}</span>
                <span>{statBar('稳定', s.stability)}</span>
                <span>温度倾向 {s.surfaceTemp}K</span>
              </div>
              <div className="sc-tip">{s.tip}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
