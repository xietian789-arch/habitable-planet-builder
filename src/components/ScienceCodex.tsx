/** ScienceCodex.tsx —— 科普图鉴弹层 */
import { sfx } from '../game/audio';

const ENTRIES = [
  {
    title: '什么是宜居带',
    text: '宜居带是恒星周围"不冷不热"的环形区域：距离合适时，行星表面温度允许液态水存在。但注意——位于宜居带，只代表液态水可能存在，不代表一定存在生命。',
  },
  {
    title: '为什么液态水重要',
    text: '液态水是极好的溶剂，能携带生命所需的化学物质参与反应。地球生命离不开水，因此寻找液态水成为寻找地外生命的第一条线索。',
  },
  {
    title: '大气层如何保温',
    text: '大气像一层保温毯：它允许阳光进入，却阻碍地表热量散逸。没有大气的月球，昼夜温差可达三百摄氏度。',
  },
  {
    title: '温室效应：必要又危险',
    text: '适量温室气体（CO₂、水汽等）让地球从 -18℃ 升到宜人的 15℃。但过量会触发正反馈：温度升高→海洋蒸发→水汽本身就是强温室气体→继续升温，直至失控。',
  },
  {
    title: '质量为什么影响大气',
    text: '行星质量决定引力强弱。质量太小的星球抓不住气体分子，大气会慢慢逃逸到太空——火星就是前车之鉴。',
  },
  {
    title: '磁场如何抵抗恒星风',
    text: '恒星不断喷射带电粒子流（恒星风）。行星磁场像隐形盾牌偏转这些粒子，保护大气不被一层层剥走。',
  },
  {
    title: '红矮星的挑战',
    text: '红矮星暗淡，宜居带紧贴恒星；但近轨道意味着更强的耀斑轰击、更猛的恒星风，以及容易被潮汐锁定（一面永昼、一面永夜）。宜居带内的红矮星行星仍面临重重考验。',
  },
  {
    title: '冰雪反照率反馈',
    text: '冰雪反射阳光的能力远强于海洋和陆地。一旦冰盖扩张，星球吸收的能量减少，变得更冷，冰盖进一步扩张——这是会自我加强的降温循环。',
  },
];

interface ScienceCodexProps {
  onClose: () => void;
}

export default function ScienceCodex({ onClose }: ScienceCodexProps) {
  return (
    <div className="overlay" role="dialog" aria-label="科普图鉴">
      <div className="pixel-panel overlay-box wide">
        <div className="panel-title">科普图鉴 · 像素天文台资料库</div>
        <div className="codex-grid">
          {ENTRIES.map((e) => (
            <div key={e.title} className="codex-card">
              <h4>◈ {e.title}</h4>
              <p>{e.text}</p>
            </div>
          ))}
        </div>
        <div className="codex-note">
          ★ 位于宜居带，只代表液态水可能存在，不代表一定存在生命。<br />
          ★ 本游戏使用简化模型进行科普演示，不用于真实天体研究。
        </div>
        <div style={{ textAlign: 'center', marginTop: 12 }}>
          <button className="pixel-btn primary" onClick={() => { sfx.click(); onClose(); }}>
            关闭图鉴
          </button>
        </div>
      </div>
    </div>
  );
}
