/** PlanetIdCard.tsx —— 行星身份证：Canvas 绘制像素卡片并下载 PNG */
import { useEffect, useRef, useState } from 'react';
import type { PlanetParams, SavedPlanet, SimResult, StarPreset } from '../game/types';
import { PLANET_STATE_LABEL } from '../game/types';
import { previewState } from '../game/planetTypes';
import { STATE_PALETTE } from '../game/planetTypes';
import { drawPlanet } from '../render/planetRenderer';
import { genSerial } from '../game/storage';
import { sfx } from '../game/audio';

const CW = 330;
const CH = 430;

function atmosphereTypeOf(params: PlanetParams, retention: number): string {
  const eff = params.atmosphere * retention;
  if (eff < 0.1) return '几乎无大气';
  if (eff < 0.5) return '稀薄大气';
  if (eff < 1.8) return '适中大气';
  if (eff < 3.2) return '厚重大气';
  return '高压浓密大气';
}

function descriptionOf(star: StarPreset, result: SimResult, params: PlanetParams): string {
  const warm = result.avgTempC > 25 ? '温暖' : result.avgTempC > 0 ? '温和' : '寒冷';
  const oceanTxt = result.liquidMonths >= 8 ? '广阔海洋' : result.liquidMonths >= 4 ? '季节性水域' : '零星水体';
  const seasonTxt = result.seasonSwing < 20 ? '平缓的季节' : result.seasonSwing < 40 ? '分明的四季' : '剧烈的季节震荡';
  const extra = result.tidallyLocked
    ? '它被潮汐锁定，生命若存在，多半聚居在永恒的晨昏线上。'
    : result.totalFlares > 4
      ? '频繁的耀斑不时冲刷它的大气，这里的生命必须学会在风暴中喘息。'
      : params.greenhouse > 55
        ? '浓厚的温室大气让热量久居不散，云层之下是潮湿而朦胧的世界。'
        : '稳定的光照与适中的大气，让这里的每一天都值得被期待。';
  return `这是一颗围绕${star.name.replace(' M型', '').replace(' K型', '').replace(' G型', '').replace(' F型', '')}运行的${warm}${oceanTxt}行星。它拥有${seasonTxt}。${extra}`;
}

interface PlanetIdCardProps {
  star: StarPreset;
  params: PlanetParams;
  result: SimResult;
  stars: number;
  onSave: (planet: SavedPlanet) => void;
  onClose: () => void;
}

export default function PlanetIdCard({ star, params, result, stars, onSave, onClose }: PlanetIdCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [name, setName] = useState('未命名星球');
  const nameRef = useRef(name);
  nameRef.current = name;
  const serial = genSerial(result.seed + Math.round(params.distanceAU * 100));
  const state = previewState({
    avgTempC: result.avgTempC,
    water: params.water,
    atmosphere: params.atmosphere * result.finalRetention,
    tidallyLocked: result.tidallyLocked,
  });

  const drawCard = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    const pal = STATE_PALETTE[state];

    // 背景
    ctx.fillStyle = '#0a1220';
    ctx.fillRect(0, 0, CW, CH);
    ctx.strokeStyle = '#ffd66e';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, CW - 8, CH - 8);
    ctx.strokeStyle = '#1e3a5c';
    ctx.strokeRect(9, 9, CW - 18, CH - 18);

    // 标题栏
    ctx.fillStyle = '#10203a';
    ctx.fillRect(12, 12, CW - 24, 30);
    ctx.fillStyle = '#ffd66e';
    ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
    ctx.fillText('★ 行星身份证 ★', CW / 2 - 58, 32);
    ctx.fillStyle = '#7fe8ff';
    ctx.font = '10px monospace';
    ctx.fillText(serial, 18, 56);
    ctx.fillText(new Date().toLocaleDateString('zh-CN'), CW - 96, 56);

    // 星球
    drawPlanet(ctx, CW / 2, 118, 44, {
      state,
      liquid: result.months[11].liquidWaterFrac,
      ice: result.months[11].iceFrac,
      cloud: result.months[11].cloudFrac,
      halo: Math.min(1, params.atmosphere * result.finalRetention),
      phase: 0.8,
      seed: result.seed,
      locked: result.tidallyLocked,
    });

    // 名称
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px "Microsoft YaHei", sans-serif';
    const displayName = (nameRef.current || '未命名星球').slice(0, 10);
    ctx.fillText(displayName, CW / 2 - ctx.measureText(displayName).width / 2, 188);
    // 星级
    ctx.fillStyle = '#ffd66e';
    ctx.font = '13px sans-serif';
    const starTxt = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    ctx.fillText(starTxt, CW / 2 - 20, 206);

    // 属性栏
    const rows: Array<[string, string]> = [
      ['恒星类型', star.name],
      ['轨道距离', `${params.distanceAU.toFixed(2)} AU`],
      ['行星质量', `${params.mass.toFixed(1)} M⊕`],
      ['平均温度', `${result.avgTempC.toFixed(1)} ℃`],
      ['液态水稳定度', `${Math.round((result.liquidMonths / 12) * 100)}%`],
      ['大气类型', atmosphereTypeOf(params, result.finalRetention)],
      ['环境评价', PLANET_STATE_LABEL[result.finalState]],
    ];
    let y = 224;
    ctx.font = '11px "Microsoft YaHei", sans-serif';
    for (const [k, v] of rows) {
      ctx.fillStyle = '#7d97b4';
      ctx.fillText(k, 24, y);
      ctx.fillStyle = '#7fe8ff';
      ctx.fillText(v, 110, y);
      ctx.fillStyle = '#142a44';
      ctx.fillRect(24, y + 4, CW - 48, 1);
      y += 19;
    }

    // 描述（自动换行）
    const desc = descriptionOf(star, result, params);
    ctx.font = '10px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#c9ddef';
    const maxW = CW - 48;
    let line = '';
    let dy = y + 10;
    for (const ch of desc) {
      if (ctx.measureText(line + ch).width > maxW) {
        ctx.fillText(line, 24, dy);
        line = ch;
        dy += 14;
        if (dy > CH - 34) break;
      } else line += ch;
    }
    if (dy <= CH - 34) ctx.fillText(line, 24, dy);

    // 底部
    ctx.fillStyle = pal.halo;
    ctx.fillRect(12, CH - 22, CW - 24, 2);
    ctx.fillStyle = '#7d97b4';
    ctx.font = '9px "Microsoft YaHei", sans-serif';
    ctx.fillText('宜居·造一颗星球 | 简化模型科普演示', CW / 2 - 92, CH - 12);
  };

  useEffect(() => {
    drawCard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  const downloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // 放大 2 倍导出，保持像素锐利
    const out = document.createElement('canvas');
    out.width = CW * 2;
    out.height = CH * 2;
    const octx = out.getContext('2d');
    if (!octx) return;
    octx.imageSmoothingEnabled = false;
    octx.drawImage(canvas, 0, 0, out.width, out.height);
    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = `${(nameRef.current || 'planet').replace(/\s+/g, '_')}_身份证.png`;
    a.click();
    sfx.select();
  };

  const saveAndClose = () => {
    onSave({
      name: nameRef.current || '未命名星球',
      serial,
      starId: star.id,
      params: { ...params },
      avgTempC: result.avgTempC,
      liquidStability: result.liquidMonths / 12,
      atmosphereType: atmosphereTypeOf(params, result.finalRetention),
      evaluation: PLANET_STATE_LABEL[result.finalState],
      description: descriptionOf(star, result, params),
      stars,
      date: new Date().toLocaleDateString('zh-CN'),
      seed: result.seed,
    });
    sfx.success();
    onClose();
  };

  return (
    <div className="overlay" role="dialog" aria-label="行星身份证">
      <div className="pixel-panel overlay-box">
        <div className="panel-title">行星身份证</div>
        <div className="idcard-wrap">
          <input
            className="idcard-input"
            value={name}
            maxLength={10}
            aria-label="星球名称"
            placeholder="给你的星球起个名字"
            onChange={(e) => setName(e.target.value)}
          />
          <canvas ref={canvasRef} width={CW} height={CH} className="idcard-canvas" aria-label="行星身份证卡片" />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button className="pixel-btn gold" onClick={downloadPng}>⬇ 下载 PNG</button>
            <button className="pixel-btn primary" onClick={saveAndClose}>✔ 保存并返回</button>
            <button className="pixel-btn" onClick={() => { sfx.click(); onClose(); }}>关闭</button>
          </div>
        </div>
      </div>
    </div>
  );
}
