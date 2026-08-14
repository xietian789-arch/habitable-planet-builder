/** StartScreen.tsx —— 开场界面 */
import PlanetThumb from './PlanetThumb';
import type { PlanetVisual } from '../render/planetRenderer';
import { sfx } from '../game/audio';

const HERO_VISUAL: PlanetVisual = {
  state: 'temperate',
  liquid: 0.75,
  ice: 0.22,
  cloud: 0.42,
  halo: 0.75,
  phase: 0,
  seed: 88,
};

interface StartScreenProps {
  soundOn: boolean;
  onStart: () => void;
  onCodex: () => void;
  onToggleSound: () => void;
}

export default function StartScreen({ soundOn, onStart, onCodex, onToggleSound }: StartScreenProps) {
  return (
    <div className="screen-center">
      <div className="game-title">宜居 · 造一颗星球</div>
      <div className="game-subtitle">调整恒星、轨道与行星环境，寻找液态水长期存在的可能。</div>
      <PlanetThumb visual={HERO_VISUAL} size={230} inner={150} animate className="start-canvas" />
      <div className="tagline">“宜居带只是起点，真正的宜居来自漫长的动态平衡。”</div>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button
          className="pixel-btn primary big"
          onClick={() => {
            sfx.select();
            onStart();
          }}
        >
          ▶ 开始建造
        </button>
        <button
          className="pixel-btn big"
          onClick={() => {
            sfx.click();
            onCodex();
          }}
        >
          ✦ 科普图鉴
        </button>
        <button
          className="pixel-btn big"
          aria-label="声音开关"
          onClick={() => {
            onToggleSound();
            sfx.click();
          }}
        >
          {soundOn ? '♪ 声音：开' : '✕ 声音：关'}
        </button>
      </div>
      <div className="foot-note">像素天文台 · 科研控制台 · 本游戏使用简化模型进行科普演示，不用于真实天体研究</div>
    </div>
  );
}
