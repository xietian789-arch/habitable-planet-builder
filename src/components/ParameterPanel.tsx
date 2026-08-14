/** ParameterPanel.tsx —— 行星参数滑杆面板（数值 + 单位 + 状态文字 + 危险闪烁） */
import type { PlanetParams, ParamKey, StarPreset } from '../game/types';
import { habitableZone } from '../game/starPresets';
import { sfx } from '../game/audio';

type Status = { level: 'ok' | 'warn' | 'danger'; text: string };

interface SliderDef {
  key: ParamKey;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  desc: string;
  format: (v: number) => string;
  status: (v: number, star: StarPreset, p: PlanetParams) => Status;
}

const BASIC: SliderDef[] = [
  {
    key: 'distanceAU',
    label: '轨道距离',
    min: 0.03,
    max: 7,
    step: 0.01,
    unit: 'AU',
    desc: '与恒星的平均距离，决定接收多少光与热。',
    format: (v) => v.toFixed(2),
    status: (v, star) => {
      const hz = habitableZone(star);
      if (v >= hz.inner && v <= hz.outer) return { level: 'ok', text: '位于宜居带内' };
      if (v < hz.inner * 0.5) return { level: 'danger', text: '⚠ 过近·酷热' };
      if (v > hz.outer * 1.8) return { level: 'danger', text: '⚠ 过远·极寒' };
      return v < hz.inner ? { level: 'warn', text: '偏热侧' } : { level: 'warn', text: '偏冷侧' };
    },
  },
  {
    key: 'mass',
    label: '行星质量',
    min: 0.3,
    max: 5,
    step: 0.1,
    unit: 'M⊕',
    desc: '质量决定引力：太小留不住大气，太大则地表高压。',
    format: (v) => v.toFixed(1),
    status: (v) => {
      if (v < 0.6) return { level: 'warn', text: '引力弱·大气易逃逸' };
      if (v > 3.2) return { level: 'warn', text: '高压厚重世界' };
      return { level: 'ok', text: '引力适中' };
    },
  },
  {
    key: 'atmosphere',
    label: '大气厚度',
    min: 0,
    max: 5,
    step: 0.05,
    unit: 'atm',
    desc: '大气是保温毯，也是盾牌——但太厚会变成高压锅。',
    format: (v) => v.toFixed(2),
    status: (v) => {
      if (v < 0.25) return { level: 'danger', text: '⚠ 近乎真空' };
      if (v > 3) return { level: 'warn', text: '高压环境' };
      return { level: 'ok', text: '厚度尚可' };
    },
  },
  {
    key: 'greenhouse',
    label: '温室气体',
    min: 0,
    max: 100,
    step: 1,
    unit: '',
    desc: '温室效应既必要又危险：留住热量，也可能失控。',
    format: (v) => v.toFixed(0),
    status: (v) => {
      if (v > 72) return { level: 'danger', text: '⚠ 失控温室风险' };
      if (v > 52) return { level: 'warn', text: '偏强' };
      if (v < 8) return { level: 'warn', text: '保温不足' };
      return { level: 'ok', text: '温和保温' };
    },
  },
  {
    key: 'water',
    label: '水资源',
    min: 0,
    max: 100,
    step: 1,
    unit: '',
    desc: '海洋是温度的缓冲器，也是生命的摇篮。',
    format: (v) => v.toFixed(0),
    status: (v) => {
      if (v < 10) return { level: 'warn', text: '水源稀缺' };
      if (v > 90) return { level: 'warn', text: '水世界' };
      return { level: 'ok', text: '水量适中' };
    },
  },
];

const ADVANCED: SliderDef[] = [
  {
    key: 'eccentricity',
    label: '轨道偏心率',
    min: 0,
    max: 0.6,
    step: 0.01,
    unit: '',
    desc: '越椭圆，近日点与远日点的温差越剧烈。',
    format: (v) => v.toFixed(2),
    status: (v) => {
      if (v > 0.35) return { level: 'danger', text: '⚠ 极端季节' };
      if (v > 0.18) return { level: 'warn', text: '波动明显' };
      return { level: 'ok', text: '接近圆形' };
    },
  },
  {
    key: 'magneticField',
    label: '磁场强度',
    min: 0,
    max: 100,
    step: 1,
    unit: '',
    desc: '磁场偏转恒星风与耀斑粒子，守护大气层。',
    format: (v) => v.toFixed(0),
    status: (v) => {
      if (v < 20) return { level: 'warn', text: '屏障薄弱' };
      return { level: 'ok', text: '屏障有效' };
    },
  },
  {
    key: 'rotationHours',
    label: '自转周期',
    min: 6,
    max: 240,
    step: 2,
    unit: 'h',
    desc: '自转影响昼夜温差；太慢的自转更容易被潮汐锁定。',
    format: (v) => v.toFixed(0),
    status: (v) => {
      if (v > 120) return { level: 'warn', text: '昼夜漫长' };
      return { level: 'ok', text: '昼夜规律' };
    },
  },
  {
    key: 'axialTilt',
    label: '轴倾角',
    min: 0,
    max: 60,
    step: 0.5,
    unit: '°',
    desc: '倾角带来四季；过大的倾角带来灾难性的季节。',
    format: (v) => v.toFixed(1),
    status: (v) => {
      if (v > 42) return { level: 'danger', text: '⚠ 极端季节' };
      if (v > 30) return { level: 'warn', text: '季节剧烈' };
      return { level: 'ok', text: '四季分明' };
    },
  },
];

interface ParameterPanelProps {
  params: PlanetParams;
  star: StarPreset;
  lockedParams?: ParamKey[];
  disabled: boolean;
  onChange: (key: ParamKey, value: number) => void;
}

function SliderRow({ def, params, star, locked, disabled, onChange }: {
  def: SliderDef;
  params: PlanetParams;
  star: StarPreset;
  locked: boolean;
  disabled: boolean;
  onChange: (key: ParamKey, value: number) => void;
}) {
  const v = params[def.key];
  const st = def.status(v, star, params);
  return (
    <div className="param-row">
      <div className="param-head">
        <span className="param-label">
          {def.label}
          <span className={`param-status ${st.level}`}>
            {st.level === 'ok' ? '·' : st.level === 'warn' ? '▲' : '✖'} {st.text}
          </span>
        </span>
        <span className="param-value">
          {def.format(v)} {def.unit}
        </span>
      </div>
      <input
        type="range"
        className={`pixel-range ${st.level === 'danger' ? 'range-danger' : st.level === 'warn' ? 'range-warn' : ''}`}
        min={def.min}
        max={def.max}
        step={def.step}
        value={v}
        disabled={disabled || locked}
        aria-label={`${def.label}，${def.desc}`}
        onChange={(e) => {
          onChange(def.key, Number(e.target.value));
        }}
        onPointerUp={() => sfx.tick()}
      />
      <div className="param-desc">{locked ? '⚿ 本关该参数受任务约束' : def.desc}</div>
    </div>
  );
}

export default function ParameterPanel({ params, star, lockedParams, disabled, onChange }: ParameterPanelProps) {
  const isLocked = (k: ParamKey) => !!lockedParams?.includes(k);
  return (
    <div className="pixel-panel">
      <div className="panel-title">行星参数</div>
      {BASIC.map((d) => (
        <SliderRow key={d.key} def={d} params={params} star={star} locked={isLocked(d.key)} disabled={disabled} onChange={onChange} />
      ))}
      <details className="pixel-details">
        <summary>▸ 高级参数（偏心率 / 磁场 / 自转 / 轴倾角）</summary>
        {ADVANCED.map((d) => (
          <SliderRow key={d.key} def={d} params={params} star={star} locked={isLocked(d.key)} disabled={disabled} onChange={onChange} />
        ))}
      </details>
    </div>
  );
}
