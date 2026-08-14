/**
 * simulation.ts —— 星球年度模拟核心（纯函数、确定性）
 *
 * 简化模型，不用于真实天体研究，仅用于科普演示：
 * - 接收能量 ∝ 恒星光度 / 轨道距离²
 * - 平衡温度 Teq = 278.3K × [S(1-反照率)]^0.25
 * - 温室气体与大气厚度抬升温度，过高触发失控温室
 * - 冰雪反照率反馈（迭代求解）
 * - 大气逃逸受恒星风、耀斑、磁场、行星质量共同影响
 * - 潮汐锁定风险随距离缩短急剧上升（∝ 1/d³ 简化）
 * 相同参数 + 相同随机种子 => 完全相同的结果。
 */
import type {
  Diagnosis,
  MonthResult,
  PlanetParams,
  PlanetState,
  RiskLevel,
  SimResult,
  StarPreset,
} from './types';

/* ---------------- 可调节平衡参数 ---------------- */
export const SIM_CONFIG = {
  /** 平衡温度基数 K（S_eff=1 时） */
  teqBase: 278.3,
  /** 温室增温系数：ΔT = ghK × ln(1 + gh × ghPressureWeight) */
  ghK: 9.6,
  ghPressureWeight: 1.0,
  /** 水汽反馈起始温度 ℃ */
  vaporFeedbackTemp: 32,
  /** 水汽反馈增益 ℃/℃ */
  vaporFeedbackGain: 0.55,
  /** 失控温室温度 ℃ */
  runawayTemp: 88,
  /** 冰盖开始形成温度 ℃ */
  iceStartTemp: 12,
  /** 冰雪反照率 */
  iceAlbedo: 0.62,
  oceanAlbedo: 0.08,
  landAlbedo: 0.27,
  cloudAlbedoFactor: 0.24,
  /** 每月基础大气逃逸率 */
  escapeBase: 0.016,
  /** 单次耀斑基础大气损伤 */
  flareDamageBase: 0.055,
  /** 潮汐锁定系数：risk = (tidalAU / d)³ / mass × tidalGain */
  tidalAU: 0.16,
  tidalGain: 1.0,
  /** 季节温差：轴倾角换算系数 */
  tiltSeasonFactor: 0.9,
  /** 液态水可判定的最低比例 */
  liquidThreshold: 0.15,
};

/* ---------------- 工具 ---------------- */
export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/** mulberry32 确定性伪随机 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function riskFromScore(s: number): RiskLevel {
  if (s >= 0.55) return 'severe';
  if (s >= 0.25) return 'moderate';
  return 'low';
}

/* ---------------- 主模拟 ---------------- */
export function runSimulation(star: StarPreset, params: PlanetParams, seed: number): SimResult {
  const cfg = SIM_CONFIG;
  const rng = mulberry32(seed);
  const months: MonthResult[] = [];

  // 行星基础因子
  const massFactor = clamp(Math.pow(Math.max(params.mass, 0.1), 1.4), 0.08, 4); // 保气能力
  const magFactor = 0.35 + 0.65 * (params.magneticField / 100); // 磁场防护
  const tidalScore = clamp(
    Math.pow(cfg.tidalAU / Math.max(params.distanceAU, 0.02), 3) * cfg.tidalGain / massFactor,
    0,
    1
  );
  const tidallyLocked = tidalScore >= 0.55;
  const hzRef = Math.sqrt(star.luminosity); // 参考宜居距离
  const waterReserve = params.water / 100; // 0-1 总水量

  let retention = 1.0; // 大气保留率
  let liquidPool = waterReserve; // 以液态形式存在的水（0-1）
  let vaporPool = 0; // 蒸发到大气中的水
  let runaway = false;
  let totalFlares = 0;
  let fullyFrozen = false;
  let fullyEvaporated = false;
  let prevLiquidFrac = waterReserve > 0 ? 0.5 : 0;

  for (let m = 1; m <= 12; m++) {
    // --- 轨道位置（近日点相位由种子决定，保证确定性） ---
    const phase0 = Math.floor(rng() * 12);
    const theta = (2 * Math.PI * ((m - 1 + phase0) % 12)) / 12;
    const e = params.eccentricity;
    const dist = params.distanceAU * ((1 - e * e) / (1 + e * Math.cos(theta)));

    // --- 耀斑事件 ---
    const proximity = clamp(hzRef / Math.max(dist, 0.01), 0, 2.2);
    const flareProb = clamp(star.activity * (0.18 + 0.5 * proximity), 0, 0.92);
    let flareEvents = 0;
    if (rng() < flareProb) flareEvents += 1;
    if (rng() < flareProb * flareProb * 0.5) flareEvents += 1; // 偶发连续耀斑
    totalFlares += flareEvents;

    // 耀斑对大气的剥离（磁场与质量可抵御）
    const flareDamage =
      flareEvents * cfg.flareDamageBase * star.activity * proximity * ((1.6 - magFactor) / 1.25) / (0.6 + massFactor * 0.4);
    retention = clamp(retention - flareDamage, 0, 1);

    // --- 恒星风持续剥离 ---
    const wind = star.activity * Math.pow(proximity, 1.5);
    let escape = (cfg.escapeBase * wind) / (massFactor * magFactor);
    // 高温热逃逸
    // （温度在本循环后段计算，使用上月温度近似）
    const prevTempApprox = months.length ? months[months.length - 1].tempC : 15;
    if (prevTempApprox > 55) escape *= 1 + (prevTempApprox - 55) / 45;
    // 大气越薄越容易被剥光
    if (params.atmosphere < 0.3) escape *= 1.6;
    retention = clamp(retention - escape, 0, 1);

    // --- 有效大气（原始厚度 × 保留率） ---
    const effAtm = params.atmosphere * retention;

    // --- 冰雪/云反照率反馈：迭代两次求稳定点 ---
    let tempC = 0;
    let iceFrac = 0;
    let cloudFrac = 0;
    let albedo = 0.3;
    let flux = star.luminosity / (dist * dist);

    for (let iter = 0; iter < 3; iter++) {
      const sEff = flux * (1 - albedo);
      let teq = cfg.teqBase * Math.pow(Math.max(sEff, 0.0001), 0.25) - 273.15; // ℃

      // 温室增温
      let ghDelta =
        cfg.ghK * Math.log(1 + params.greenhouse * cfg.ghPressureWeight * (0.35 + 0.65 * effAtm));
      // 水汽反馈：温暖潮湿的大气会进一步保温
      if (tempC > cfg.vaporFeedbackTemp && liquidPool > 0.05) {
        ghDelta += (tempC - cfg.vaporFeedbackTemp) * cfg.vaporFeedbackGain * clamp(vaporPool + 0.3, 0.3, 1.4);
      }
      // 大气过薄 => 保温差
      if (effAtm < 0.15) ghDelta *= 0.3;
      teq += ghDelta;

      // 潮汐锁定：昼夜极端化，平均温度略降
      if (tidallyLocked) teq -= 6;

      // 季节扰动（轴倾角 + 近日点效应）
      const buffer = clamp(0.25 + 0.35 * prevLiquidFrac + 0.25 * clamp(effAtm, 0, 1.5), 0.25, 0.85);
      const tiltAmp = params.axialTilt * cfg.tiltSeasonFactor * (1 - buffer);
      const seasonal = tiltAmp * Math.cos(theta) + (flux - star.luminosity / (params.distanceAU * params.distanceAU)) * 22;
      tempC = teq + seasonal;

      // 冰覆盖率
      const iceTarget = clamp((cfg.iceStartTemp - tempC) / 52, 0, 1);
      iceFrac = waterReserve > 0.02 ? iceTarget * clamp(waterReserve * 2.2, 0.15, 1) : iceTarget * 0.25;

      // 云覆盖率：蒸发越旺云越多；温室气体高也会增厚云层
      const evapDrive = clamp((tempC - 5) / 45, 0, 1);
      cloudFrac = clamp(0.08 + 0.62 * evapDrive * clamp(liquidPool * 2, 0, 1) + params.greenhouse / 260, 0, 0.95);

      // 反照率合成
      const oceanFrac = clamp(liquidPool * 1.6, 0, 1) * (1 - iceFrac);
      const landFrac = clamp(1 - oceanFrac - iceFrac, 0, 1);
      albedo = clamp(
        oceanFrac * cfg.oceanAlbedo + landFrac * cfg.landAlbedo + iceFrac * cfg.iceAlbedo + cloudFrac * cfg.cloudAlbedoFactor,
        0.03,
        0.85
      );
    }

    // --- 失控温室判定 ---
    if (!runaway && (tempC > cfg.runawayTemp || (params.greenhouse > 78 && waterReserve > 0.35 && tempC > 62))) {
      runaway = true;
    }

    // --- 水循环：液态 / 冰 / 水汽 三态转移 ---
    if (waterReserve > 0.001) {
      if (runaway || tempC > 60) {
        // 大量蒸发
        const evap = clamp((tempC - 40) / 80, 0.05, 0.4) * liquidPool;
        liquidPool -= evap;
        vaporPool += evap;
      } else if (tempC < 0) {
        // 结冰
        const freeze = clamp((-tempC) / 55, 0.04, 0.42) * liquidPool;
        liquidPool -= freeze;
      } else {
        // 回暖融化 + 水汽回落
        const melt = clamp(tempC / 40, 0, 0.35);
        const frozenPart = waterReserve - liquidPool - vaporPool;
        liquidPool += Math.max(frozenPart, 0) * melt;
        const condense = vaporPool * clamp((45 - tempC) / 60, 0, 0.5);
        vaporPool -= condense;
        liquidPool += condense;
        liquidPool = clamp(liquidPool, 0, waterReserve);
      }
    }
    const liquidWaterFrac = waterReserve > 0.001 ? clamp(liquidPool / waterReserve, 0, 1) : 0;
    if (liquidWaterFrac <= 0.01 && tempC < -5 && waterReserve > 0.05) fullyFrozen = true;
    if (liquidPool <= 0.002 && waterReserve > 0.05 && (runaway || tempC > 55)) fullyEvaporated = true;

    // 潮汐锁定下液态水只在晨昏带存在，比例打折
    const displayedLiquid = tidallyLocked ? liquidWaterFrac * 0.7 : liquidWaterFrac;

    months.push({
      month: m,
      distanceAU: dist,
      flux,
      tempC,
      liquidWaterFrac: displayedLiquid,
      iceFrac,
      cloudFrac,
      atmosphereRetention: retention,
      flareEvents,
      flareRisk: riskFromScore(flareProb * (1.35 - magFactor) * clamp(proximity, 0.3, 1.6)),
      tidalRisk: riskFromScore(tidalScore),
      runawayGreenhouse: runaway,
    });
    prevLiquidFrac = displayedLiquid;
  }

  /* ---------------- 汇总 ---------------- */
  const temps = months.map((x) => x.tempC);
  const avgTempC = temps.reduce((a, b) => a + b, 0) / 12;
  const maxTempC = Math.max(...temps);
  const minTempC = Math.min(...temps);
  const seasonSwing = maxTempC - minTempC;
  const liquidMonths = months.filter((x) => x.liquidWaterFrac > cfg.liquidThreshold).length;
  const finalRetention = months[11].atmosphereRetention;
  const flarePeakScore = Math.max(...months.map((x) => (x.flareRisk === 'severe' ? 0.9 : x.flareRisk === 'moderate' ? 0.4 : 0.1)));
  const flarePeak = riskFromScore(flarePeakScore + 0.05);
  const tidalPeak = riskFromScore(tidalScore);
  const seasonStability = clamp(1 - seasonSwing / 48, 0, 1);
  const radiationSafety = clamp(1 - totalFlares * 0.09 * (1.5 - magFactor) - star.uv * 0.15, 0, 1);

  const finalState = classifyState({
    avgTempC,
    seasonSwing,
    finalRetention,
    waterReserve,
    tidallyLocked,
    runaway,
    liquidMonths,
  });

  // ---- 综合评分细分（0-1）----
  const liquidStability = clamp(
    (liquidMonths / 12) * 0.7 + (months.reduce((a, x) => a + x.liquidWaterFrac, 0) / 12) * 0.3,
    0,
    1
  );
  const tempFitness = clamp(Math.exp(-Math.pow((avgTempC - 16) / 26, 2)), 0, 1);
  const orbitTidal = clamp(1 - Math.max(params.eccentricity / 0.6, tidalScore) * 0.9 - (seasonSwing > 45 ? 0.2 : 0), 0, 1);

  return {
    months,
    avgTempC,
    maxTempC,
    minTempC,
    seasonSwing,
    liquidMonths,
    finalRetention,
    totalFlares,
    flarePeak,
    tidalPeak,
    tidallyLocked,
    runaway,
    fullyFrozen,
    fullyEvaporated,
    finalState,
    seasonStability,
    radiationSafety,
    scores: {
      liquidStability,
      tempFitness,
      atmosphere: finalRetention,
      radiation: radiationSafety,
      orbitTidal,
    },
    seed,
  };
}

/** 环境状态分类 */
export function classifyState(input: {
  avgTempC: number;
  seasonSwing: number;
  finalRetention: number;
  waterReserve: number;
  tidallyLocked: boolean;
  runaway: boolean;
  liquidMonths: number;
}): PlanetState {
  const { avgTempC, seasonSwing, finalRetention, waterReserve, tidallyLocked, runaway, liquidMonths } = input;
  if (runaway) return 'steamWorld';
  if (finalRetention < 0.28) return 'atmosphereLost';
  if (waterReserve < 0.05) return 'bareRock';
  if (tidallyLocked && liquidMonths < 12) return 'tidalLocked';
  if (seasonSwing > 52) return 'extremeSeasons';
  if (avgTempC < -12) return 'frozen';
  if (avgTempC < 4) return 'coldOcean';
  if (avgTempC < 34) return 'temperate';
  if (avgTempC < 60) return 'warmGreenhouse';
  return 'steamWorld';
}

/* ---------------- 因果诊断 ---------------- */
export function generateDiagnoses(result: SimResult, star: StarPreset, params: PlanetParams): Diagnosis[] {
  const list: Diagnosis[] = [];
  const push = (d: Diagnosis) => {
    if (list.length < 3) list.push(d);
  };

  if (result.runaway || result.fullyEvaporated) {
    push({
      what: '海洋在模拟年中大量蒸发，星球进入蒸汽状态。',
      why: `厚重大气与 ${Math.round(params.greenhouse)} 的温室气体共同抬高了表面温度（年均 ${result.avgTempC.toFixed(1)}℃），水汽本身又是强温室气体，形成正反馈。`,
      advice: '降低温室气体浓度，或把轨道向外移动，减少接收的恒星能量。',
    });
  } else if (result.fullyFrozen || result.avgTempC < -10) {
    push({
      what: `星球陷入冰封，年均温度只有 ${result.avgTempC.toFixed(1)}℃。`,
      why: '接收的恒星能量太少，冰盖扩大又反射了更多阳光（冰雪反照率反馈），让降温自我加强。',
      advice: '把轨道移近恒星，或增厚大气、提高温室气体来保存热量。',
    });
  } else if (result.avgTempC > 42) {
    push({
      what: `星球持续过热，年均 ${result.avgTempC.toFixed(1)}℃，海洋正在缩小。`,
      why: '温室效应过强，热量散不出去；温度越高蒸发越旺，水汽又进一步保温。',
      advice: '削减温室气体，或略微外移轨道；较厚但低碳的大气更稳妥。',
    });
  }

  if (result.finalRetention < 0.6) {
    const weakMag = params.magneticField < 35;
    const lowMass = params.mass < 0.8;
    push({
      what: `大气保留率年末仅剩 ${(result.finalRetention * 100).toFixed(0)}%，全年遭遇 ${result.totalFlares} 次耀斑。`,
      why:
        `${star.name}的恒星风与耀斑不断剥离大气` +
        (lowMass ? '；行星质量偏小，引力难以抓住气体' : '') +
        (weakMag ? '；磁场太弱，无法偏转带电粒子' : '') +
        '。',
      advice: '增强磁场、提高行星质量，或选择更稳定的恒星；离恒星稍远也能减弱恒星风。',
    });
  }

  if (result.tidallyLocked) {
    push({
      what: '行星被潮汐锁定，一面永昼、一面永夜。',
      why: '轨道离恒星太近，潮汐力刹住了自转；昼夜两侧温差极大，液态水只能存在于晨昏带附近。',
      advice: '把轨道稍微外移，或增大行星质量以抵抗潮汐作用；较厚大气可以帮助输送热量。',
    });
  } else if (result.seasonSwing > 40) {
    push({
      what: `季节温差高达 ${result.seasonSwing.toFixed(0)}℃，环境剧烈震荡。`,
      why:
        (params.eccentricity > 0.2 ? '轨道偏心率过大，近日点与远日点接收的能量差异悬殊；' : '') +
        (params.axialTilt > 35 ? '轴倾角过大导致极端季节；' : '') +
        '海洋和大气的缓冲能力不足。',
      advice: '降低偏心率与轴倾角，增加水资源或大气厚度来缓冲温度波动。',
    });
  }

  if (list.length === 0) {
    push({
      what: `全年有 ${result.liquidMonths} 个月存在液态水，年均 ${result.avgTempC.toFixed(1)}℃。`,
      why: '轨道位置、大气与温室效应达到了不错的平衡，海洋—云层—冰盖之间形成了相对稳定的循环。',
      advice: '可以尝试微调参数冲击更高评分，或观察耀斑与潮汐是否仍有隐患。',
    });
  }

  return list.slice(0, 3);
}

/* ---------------- 动态提示文案 ---------------- */
export function describeEnvironment(star: StarPreset, params: PlanetParams): string {
  const hz = { inner: Math.sqrt(star.luminosity / 1.1), outer: Math.sqrt(star.luminosity / 0.53) };
  const d = params.distanceAU;
  if (d < hz.inner * 0.6) return '当前轨道离恒星太近，海洋很可能沸腾——试试向外移动。';
  if (d > hz.outer * 1.6) return '这里非常寒冷，可能需要更厚的大气和温室气体来保温。';
  if (params.greenhouse > 70) return '温室气体浓度很高，小心失控温室效应。';
  if (params.atmosphere < 0.3) return '大气过于稀薄，热量留不住，恒星风也会直接轰击地表。';
  if (params.water < 10) return '水资源太少，就算温度合适也难以形成海洋。';
  if (d < hz.inner) return '看起来偏热，但更厚的大气也许能改变局面——运行试试看。';
  if (d > hz.outer) return '当前环境看起来寒冷，但更厚的大气或许能够保存热量。';
  return '轨道位于宜居带附近，接下来要看大气、温室与水的配合。';
}

/** 综合评分（100 分制，用于第五关与身份证） */
export function compositeScore(result: SimResult): number {
  const s = result.scores;
  return Math.round(
    (s.liquidStability * 35 + s.tempFitness * 25 + s.atmosphere * 20 + s.radiation * 10 + s.orbitTidal * 10) * 10
  ) / 10;
}
