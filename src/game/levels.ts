/** levels.ts —— 五个关卡的定义、初始条件与判定规则 */
import type { LevelDef, LevelJudgement, PlanetParams, SimResult, StarPreset } from './types';
import { compositeScore } from './simulation';

export const EARTH_LIKE: PlanetParams = {
  distanceAU: 1.0,
  mass: 1.0,
  atmosphere: 1.0,
  greenhouse: 30,
  water: 60,
  eccentricity: 0.02,
  magneticField: 60,
  rotationHours: 24,
  axialTilt: 23.5,
};

function starsFromScore(score: number): 0 | 1 | 2 | 3 {
  if (score >= 85) return 3;
  if (score >= 65) return 2;
  if (score > 0) return 1;
  return 0;
}

export const LEVELS: LevelDef[] = [
  {
    id: 1,
    name: '第一片海洋',
    goal: '创造一颗一年中大部分时间拥有液态水的行星。',
    difficulty: 1,
    initialStar: 'yellowDwarf',
    initialParams: { ...EARTH_LIKE, distanceAU: 0.5, atmosphere: 0.5, greenhouse: 15, water: 45, magneticField: 40 },
    seed: 20260801,
    briefing:
      '欢迎来到行星工坊。宜居带只是起点——位于宜居带，只代表液态水可能存在，不代表一定存在。先把行星拖到合适的位置，再调好它的大气。',
    hint: '黄矮星的宜居带大致在 0.9—1.4 AU。太近会热、太远会冻；一点大气和温室气体能帮星球留住热量，但别过量。',
    judge: (result: SimResult): LevelJudgement => {
      const failed: string[] = [];
      if (result.liquidMonths < 9) failed.push(`需要至少 9 个月存在液态水，当前为 ${result.liquidMonths} 个月。`);
      if (!(result.avgTempC >= 0 && result.avgTempC <= 50))
        failed.push(`平均温度需在 0℃—50℃，当前为 ${result.avgTempC.toFixed(1)}℃。`);
      if (result.finalRetention < 0.6)
        failed.push(`大气保留率需不低于 60%，当前为 ${(result.finalRetention * 100).toFixed(0)}%。`);
      const score = compositeScore(result);
      return { pass: failed.length === 0, score, stars: failed.length === 0 ? (Math.max(1, starsFromScore(score)) as 1 | 2 | 3) : 0, failedReasons: failed };
    },
  },
  {
    id: 2,
    name: '温和四季',
    goal: '维持液态水，同时避免过大的季节温差。',
    difficulty: 1,
    initialStar: 'orangeDwarf',
    initialParams: { ...EARTH_LIKE, distanceAU: 0.85, eccentricity: 0.42, axialTilt: 48, water: 30, atmosphere: 0.4 },
    seed: 20260802,
    briefing:
      '这颗星球的季节像过山车：轨道太椭圆、自转轴太倾斜。海洋与厚大气是天然的"温度缓冲器"，试着让四季变得温和。',
    hint: '偏心率与轴倾角是季节剧变的元凶；把它们降下来，再用更多的水和更厚的大气缓冲波动。',
    judge: (result: SimResult): LevelJudgement => {
      const failed: string[] = [];
      if (result.liquidMonths < 9) failed.push(`需要至少 9 个月存在液态水，当前为 ${result.liquidMonths} 个月。`);
      if (!(result.avgTempC >= 0 && result.avgTempC <= 50))
        failed.push(`平均温度需在 0℃—50℃，当前为 ${result.avgTempC.toFixed(1)}℃。`);
      if (result.seasonSwing > 35) failed.push(`最高与最低月均温差需不超过 35℃，当前为 ${result.seasonSwing.toFixed(1)}℃。`);
      if (result.fullyFrozen) failed.push('不能出现全球冰封。');
      if (result.fullyEvaporated || result.runaway) failed.push('不能让海洋完全蒸发。');
      if (result.finalRetention < 0.6)
        failed.push(`大气保留率需不低于 60%，当前为 ${(result.finalRetention * 100).toFixed(0)}%。`);
      const score = compositeScore(result);
      return { pass: failed.length === 0, score, stars: failed.length === 0 ? (Math.max(1, starsFromScore(score)) as 1 | 2 | 3) : 0, failedReasons: failed };
    },
  },
  {
    id: 3,
    name: '红星危机',
    goal: '在活跃红矮星附近维持稳定环境，应对潮汐锁定与恒星耀斑。',
    difficulty: 2,
    initialStar: 'redDwarf',
    lockedStar: 'redDwarf',
    initialParams: { ...EARTH_LIKE, distanceAU: 0.09, atmosphere: 0.9, greenhouse: 40, water: 55, magneticField: 20, mass: 1.0 },
    seed: 20260803,
    briefing:
      '红矮星的宜居带紧贴恒星，但那里是风暴前线：耀斑频发，潮汐力试图锁死行星的自转。你必须用磁场与质量守住大气。',
    hint: '离恒星越近，耀斑与潮汐越凶。稍微外移轨道（但仍需留在光照足够的范围）、加强磁场、提高质量，是三条可行路线。',
    judge: (result: SimResult, star: StarPreset): LevelJudgement => {
      const failed: string[] = [];
      if (star.id !== 'redDwarf') failed.push('本关必须使用红矮星。');
      if (result.liquidMonths < 8) failed.push(`需要至少 8 个月存在液态水，当前为 ${result.liquidMonths} 个月。`);
      if (!(result.avgTempC >= -5 && result.avgTempC <= 50))
        failed.push(`平均温度需在 -5℃—50℃，当前为 ${result.avgTempC.toFixed(1)}℃。`);
      if (result.finalRetention < 0.7)
        failed.push(`大气保留率需不低于 70%，当前为 ${(result.finalRetention * 100).toFixed(0)}%。`);
      if (result.flarePeak === 'severe') failed.push('耀斑风险进入了严重状态，需要磁场或更远的轨道来缓解。');
      if (result.tidalPeak === 'severe') failed.push('潮汐风险进入了严重状态，行星面临被锁定的危险。');
      const score = compositeScore(result);
      return { pass: failed.length === 0, score, stars: failed.length === 0 ? (Math.max(1, starsFromScore(score)) as 1 | 2 | 3) : 0, failedReasons: failed };
    },
  },
  {
    id: 4,
    name: '守住天空',
    goal: '拯救一颗正在失去大气的行星，让大气保留率达到 75% 以上。',
    difficulty: 2,
    initialStar: 'yellowDwarf',
    initialParams: { ...EARTH_LIKE, distanceAU: 0.8, mass: 0.4, atmosphere: 0.35, greenhouse: 25, water: 40, magneticField: 5, eccentricity: 0.1 },
    seed: 20260804,
    briefing:
      '这颗小质量行星几乎没有磁场，大气正在被恒星风一层层剥走。质量难以改变，但磁场、大气厚度与轨道距离都在你手里。',
    hint: '磁场是抵御恒星风的盾牌；更厚的大气意味着"损失一些也还有剩"。离恒星远一点，风也会弱一点。',
    judge: (result: SimResult): LevelJudgement => {
      const failed: string[] = [];
      if (result.finalRetention < 0.75)
        failed.push(`一年后大气保留率需达到 75% 以上，当前为 ${(result.finalRetention * 100).toFixed(0)}%。`);
      if (result.liquidMonths < 6) failed.push(`仍需至少 6 个月存在液态水，当前为 ${result.liquidMonths} 个月。`);
      if (!(result.avgTempC >= -10 && result.avgTempC <= 55))
        failed.push(`平均温度需在 -10℃—55℃，当前为 ${result.avgTempC.toFixed(1)}℃。`);
      const score = compositeScore(result);
      return { pass: failed.length === 0, score, stars: failed.length === 0 ? (Math.max(1, starsFromScore(score)) as 1 | 2 | 3) : 0, failedReasons: failed };
    },
  },
  {
    id: 5,
    name: '陌生绿洲',
    goal: '设计一颗"可能存在生命，但不一定像地球"的星球——开放式挑战。',
    difficulty: 3,
    initialStar: 'whiteYellow',
    initialParams: { ...EARTH_LIKE, distanceAU: 2.2, atmosphere: 1.4, greenhouse: 45, water: 50, magneticField: 30, axialTilt: 32 },
    seed: 20260805,
    briefing:
      '生命不一定需要地球式的条件，但需要能量、液态溶剂和稳定的环境。任何恒星、任何轨道都可以——综合评分就是你的考卷。',
    hint: '综合评分看五项：液态水稳定(35)、温度适宜(25)、大气保留(20)、辐射安全(10)、轨道与潮汐稳定(10)。没有唯一答案，只有权衡。',
    judge: (result: SimResult): LevelJudgement => {
      const score = compositeScore(result);
      const failed: string[] = [];
      if (score < 55) failed.push(`综合评分需达到 55 分以上，当前为 ${score.toFixed(1)} 分。`);
      if (result.liquidMonths < 5) failed.push(`至少需要 5 个月存在液态水，当前为 ${result.liquidMonths} 个月。`);
      return { pass: failed.length === 0, score, stars: failed.length === 0 ? (Math.max(1, starsFromScore(score)) as 1 | 2 | 3) : 0, failedReasons: failed };
    },
  },
];

export function getLevel(id: number): LevelDef {
  return LEVELS.find((l) => l.id === id) ?? LEVELS[0];
}
