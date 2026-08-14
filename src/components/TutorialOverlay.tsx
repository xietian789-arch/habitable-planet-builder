/** TutorialOverlay.tsx —— 3 步新手引导 */
import { useState } from 'react';
import { sfx } from '../game/audio';

const STEPS = [
  {
    icon: '✥',
    title: '第 1 步 · 拖动行星',
    text: '在左侧星图上按住行星并拖动，改变它与恒星的轨道距离（单位 AU）。画布上的青色环带是宜居带——但带内不代表万事大吉。',
  },
  {
    icon: '⚙',
    title: '第 2 步 · 调整环境',
    text: '在右侧面板选择恒星，并调节质量、大气、温室气体、水资源等参数。星球预览会立刻反馈：变冷会结冰，过热会蒸腾，大气变薄天空会变暗。',
  },
  {
    icon: '▶',
    title: '第 3 步 · 运行一年',
    text: '点击底部「运行一年」，观看 12 个月的演化。结束后会生成报告与因果诊断，根据建议继续调整，直到达成关卡目标。',
  },
];

interface TutorialOverlayProps {
  onDone: () => void;
}

export default function TutorialOverlay({ onDone }: TutorialOverlayProps) {
  const [step, setStep] = useState(0);
  const s = STEPS[step];
  return (
    <div className="overlay" role="dialog" aria-label="新手引导">
      <div className="pixel-panel overlay-box" style={{ maxWidth: 480 }}>
        <div className="tutorial-step">
          <div className="t-icon">{s.icon}</div>
          <div className="panel-title" style={{ justifyContent: 'center' }}>{s.title}</div>
          <div className="t-text">{s.text}</div>
          <div className="tutorial-dots">
            {STEPS.map((_, i) => (
              <span key={i} className={i === step ? 'on' : ''} />
            ))}
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            {step > 0 && (
              <button className="pixel-btn small" onClick={() => { sfx.click(); setStep(step - 1); }}>
                ← 上一步
              </button>
            )}
            {step < STEPS.length - 1 ? (
              <button className="pixel-btn primary small" onClick={() => { sfx.click(); setStep(step + 1); }}>
                下一步 →
              </button>
            ) : (
              <button className="pixel-btn gold small" onClick={() => { sfx.select(); onDone(); }}>
                ✔ 开始建造
              </button>
            )}
            <button className="pixel-btn small" onClick={() => { sfx.click(); onDone(); }}>
              跳过
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
