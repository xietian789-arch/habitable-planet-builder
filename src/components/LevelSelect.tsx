/** LevelSelect.tsx —— 关卡选择界面 */
import { LEVELS } from '../game/levels';
import type { SaveData } from '../game/types';
import PlanetThumb from './PlanetThumb';
import type { PlanetVisual } from '../render/planetRenderer';
import { sfx } from '../game/audio';

const THUMBS: PlanetVisual[] = [
  { state: 'temperate', liquid: 0.7, ice: 0.25, cloud: 0.4, halo: 0.7, phase: 0.4, seed: 11 },
  { state: 'temperate', liquid: 0.6, ice: 0.35, cloud: 0.55, halo: 0.6, phase: 1.2, seed: 22 },
  { state: 'tidalLocked', liquid: 0.5, ice: 0.3, cloud: 0.35, halo: 0.5, phase: 0, seed: 33, locked: true },
  { state: 'atmosphereLost', liquid: 0.2, ice: 0.1, cloud: 0.1, halo: 0.12, phase: 0.8, seed: 44 },
  { state: 'warmGreenhouse', liquid: 0.55, ice: 0.1, cloud: 0.6, halo: 0.8, phase: 2.1, seed: 55 },
];

interface LevelSelectProps {
  save: SaveData;
  onPick: (levelId: number) => void;
  onBack: () => void;
}

export default function LevelSelect({ save, onPick, onBack }: LevelSelectProps) {
  return (
    <div className="screen-center" style={{ justifyContent: 'flex-start', paddingTop: 40 }}>
      <div className="game-title" style={{ fontSize: 26 }}>
        选择任务
      </div>
      <div className="game-subtitle">按顺序完成关卡，解锁更棘手的星球环境。</div>
      <div className="level-grid">
        {LEVELS.map((lv, i) => {
          const prog = save.levels[lv.id];
          const locked = !prog?.unlocked;
          return (
            <div
              key={lv.id}
              className={`pixel-panel level-card ${locked ? 'locked' : ''}`}
              role="button"
              tabIndex={locked ? -1 : 0}
              aria-disabled={locked}
              onClick={() => {
                if (locked) {
                  sfx.warn();
                  return;
                }
                sfx.select();
                onPick(lv.id);
              }}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !locked) onPick(lv.id);
              }}
            >
              {locked ? (
                <div
                  className="level-thumb"
                  style={{ height: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#44607f', fontSize: 30 }}
                >
                  ▦ 未解锁
                </div>
              ) : (
                <PlanetThumb visual={THUMBS[i]} size={222} inner={96} className="level-thumb" />
              )}
              <div className="level-name">
                {String(lv.id).padStart(2, '0')} · {lv.name}
              </div>
              <div className="level-goal">{lv.goal}</div>
              <div className="level-meta">
                <span>难度 {'◆'.repeat(lv.difficulty)}{'◇'.repeat(3 - lv.difficulty)}</span>
                <span>最高 {prog?.bestScore ? prog.bestScore.toFixed(0) : '--'} 分</span>
              </div>
              <div className="level-meta">
                <span className="level-stars">{prog?.stars ? '★'.repeat(prog.stars) + '☆'.repeat(3 - prog.stars) : '☆☆☆'}</span>
                <span>{locked ? '先通过上一关' : prog?.attempts ? `已尝试 ${prog.attempts} 次` : '未开始'}</span>
              </div>
            </div>
          );
        })}
      </div>
      <button className="pixel-btn" onClick={() => { sfx.click(); onBack(); }}>
        ← 返回标题
      </button>
    </div>
  );
}
