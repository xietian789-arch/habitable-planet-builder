/** 全局类型定义 */

export type StarTypeId = 'redDwarf' | 'orangeDwarf' | 'yellowDwarf' | 'whiteYellow';

/** 恒星预设 */
export interface StarPreset {
  id: StarTypeId;
  name: string;
  /** 相对太阳光度 L☉ */
  luminosity: number;
  /** 表面温度 K */
  surfaceTemp: number;
  /** 活跃度 0-1（越高耀斑越多） */
  activity: number;
  /** 稳定性 0-1 */
  stability: number;
  /** 紫外强度 0-1 */
  uv: number;
  /** 渲染用主色 */
  color: string;
  glowColor: string;
  /** 像素半径（内部低分辨率画布） */
  pixelRadius: number;
  tip: string;
}

/** 行星参数（玩家可调） */
export interface PlanetParams {
  /** 轨道半长轴 AU */
  distanceAU: number;
  /** 行星质量（地球质量倍数） */
  mass: number;
  /** 大气厚度（地球大气压倍数） */
  atmosphere: number;
  /** 温室气体 0-100 */
  greenhouse: number;
  /** 水资源 0-100 */
  water: number;
  /** 轨道偏心率 0-0.6 */
  eccentricity: number;
  /** 磁场强度 0-100 */
  magneticField: number;
  /** 自转周期（小时），越小越快；999 表示已被潮汐锁定 */
  rotationHours: number;
  /** 轴倾角（度） */
  axialTilt: number;
}

export type ParamKey = keyof PlanetParams;

/** 星球环境状态 */
export type PlanetState =
  | 'frozen' // 冰封世界
  | 'coldOcean' // 寒冷海洋
  | 'temperate' // 温和宜居
  | 'warmGreenhouse' // 湿热温室
  | 'steamWorld' // 蒸汽世界
  | 'bareRock' // 裸岩星球
  | 'atmosphereLost' // 大气逃逸
  | 'tidalLocked' // 潮汐锁定
  | 'extremeSeasons'; // 极端季节

export const PLANET_STATE_LABEL: Record<PlanetState, string> = {
  frozen: '冰封世界',
  coldOcean: '寒冷海洋',
  temperate: '温和宜居',
  warmGreenhouse: '湿热温室',
  steamWorld: '蒸汽世界',
  bareRock: '裸岩星球',
  atmosphereLost: '大气逃逸',
  tidalLocked: '潮汐锁定',
  extremeSeasons: '极端季节',
};

/** 单月模拟结果 */
export interface MonthResult {
  month: number; // 1-12
  /** 当月轨道距离 AU */
  distanceAU: number;
  /** 接收辐射（以地球接收太阳常数为 1） */
  flux: number;
  /** 表面平均温度 ℃ */
  tempC: number;
  /** 液态水占全球水量的比例 0-1 */
  liquidWaterFrac: number;
  /** 冰覆盖率 0-1 */
  iceFrac: number;
  /** 云覆盖率 0-1 */
  cloudFrac: number;
  /** 大气保留率 0-1 */
  atmosphereRetention: number;
  /** 当月耀斑事件数 */
  flareEvents: number;
  /** 耀斑风险等级 */
  flareRisk: RiskLevel;
  /** 潮汐风险等级 */
  tidalRisk: RiskLevel;
  /** 是否发生失控温室 */
  runawayGreenhouse: boolean;
}

export type RiskLevel = 'low' | 'moderate' | 'severe';

export const RISK_LABEL: Record<RiskLevel, string> = {
  low: '低',
  moderate: '中等',
  severe: '严重',
};

/** 一年模拟总结果 */
export interface SimResult {
  months: MonthResult[];
  avgTempC: number;
  maxTempC: number;
  minTempC: number;
  /** 最大季节温差 */
  seasonSwing: number;
  /** 存在液态水的月份数（液态比例>0.15） */
  liquidMonths: number;
  /** 年末大气保留率 */
  finalRetention: number;
  /** 全年耀斑总数 */
  totalFlares: number;
  /** 耀斑峰值风险 */
  flarePeak: RiskLevel;
  /** 潮汐锁定风险 */
  tidalPeak: RiskLevel;
  /** 潮汐锁定是否成立 */
  tidallyLocked: boolean;
  /** 失控温室是否发生 */
  runaway: boolean;
  /** 是否全球冰封过 */
  fullyFrozen: boolean;
  /** 海洋是否完全蒸发过 */
  fullyEvaporated: boolean;
  /** 主要环境状态 */
  finalState: PlanetState;
  /** 季节稳定度 0-1 */
  seasonStability: number;
  /** 辐射安全分 0-1 */
  radiationSafety: number;
  /** 综合评分细分 0-1 */
  scores: {
    liquidStability: number;
    tempFitness: number;
    atmosphere: number;
    radiation: number;
    orbitTidal: number;
  };
  seed: number;
}

/** 因果诊断条目 */
export interface Diagnosis {
  what: string;
  why: string;
  advice: string;
}

/** 关卡判定结果 */
export interface LevelJudgement {
  pass: boolean;
  score: number; // 0-100
  stars: 0 | 1 | 2 | 3;
  failedReasons: string[];
}

/** 关卡定义 */
export interface LevelDef {
  id: number;
  name: string;
  goal: string;
  difficulty: 1 | 2 | 3;
  /** 初始行星参数 */
  initialParams: PlanetParams;
  /** 初始恒星（null=玩家自由选择） */
  initialStar: StarTypeId;
  /** 锁定恒星选择（第三关必须红矮星） */
  lockedStar?: StarTypeId;
  /** 参数锁定（某些关卡隐藏/禁用部分参数） */
  lockedParams?: ParamKey[];
  seed: number;
  /** 判定函数 */
  judge: (result: SimResult, star: StarPreset, params: PlanetParams) => LevelJudgement;
  /** 科普引言 */
  briefing: string;
  /** 提示文本（点击"使用提示"时展示） */
  hint: string;
}

/** 存档进度 */
export interface SaveData {
  /** 每关最佳成绩 */
  levels: Record<number, { unlocked: boolean; bestScore: number; stars: number; attempts: number }>;
  /** 最近创造的星球（用于身份证与关卡回显） */
  lastPlanets: Record<number, SavedPlanet>;
  settings: { sound: boolean; tutorialDone: boolean };
}

export interface SavedPlanet {
  name: string;
  serial: string;
  starId: StarTypeId;
  params: PlanetParams;
  avgTempC: number;
  liquidStability: number;
  atmosphereType: string;
  evaluation: string;
  description: string;
  stars: number;
  date: string;
  seed: number;
}
