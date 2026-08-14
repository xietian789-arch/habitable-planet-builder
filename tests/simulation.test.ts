/** simulation.test.ts —— 核心模拟逻辑的因果性测试 */
import { describe, expect, it } from 'vitest';
import { runSimulation } from '../src/game/simulation';
import { STAR_PRESETS } from '../src/game/starPresets';
import { EARTH_LIKE } from '../src/game/levels';
import type { PlanetParams } from '../src/game/types';

const SUN = STAR_PRESETS.yellowDwarf;
const RED = STAR_PRESETS.redDwarf;
const SEED = 12345;

describe('星球年度模拟：因果关系', () => {
  it('地球近似参数：能保留部分液态水，温度适宜', () => {
    const r = runSimulation(SUN, { ...EARTH_LIKE }, SEED);
    expect(r.liquidMonths).toBeGreaterThanOrEqual(6);
    expect(r.avgTempC).toBeGreaterThan(-10);
    expect(r.avgTempC).toBeLessThan(45);
    expect(r.finalRetention).toBeGreaterThan(0.7);
  });

  it('极近轨道：触发高温或海洋蒸发', () => {
    const params: PlanetParams = { ...EARTH_LIKE, distanceAU: 0.12 };
    const r = runSimulation(SUN, params, SEED);
    const hotOrEvaporated = r.avgTempC > 55 || r.runaway || r.fullyEvaporated;
    expect(hotOrEvaporated).toBe(true);
  });

  it('极远轨道：触发全球冰封', () => {
    const params: PlanetParams = { ...EARTH_LIKE, distanceAU: 5.0 };
    const r = runSimulation(SUN, params, SEED);
    expect(r.avgTempC).toBeLessThan(-20);
    expect(r.liquidMonths).toBeLessThanOrEqual(3);
    expect(r.fullyFrozen || r.finalState === 'frozen').toBe(true);
  });

  it('低质量、无磁场：出现明显大气逃逸（相对强磁场高质量情形）', () => {
    const weak: PlanetParams = { ...EARTH_LIKE, mass: 0.35, magneticField: 0, distanceAU: 0.7 };
    const strong: PlanetParams = { ...EARTH_LIKE, mass: 1.2, magneticField: 90, distanceAU: 0.7 };
    const rWeak = runSimulation(SUN, weak, SEED);
    const rStrong = runSimulation(SUN, strong, SEED);
    expect(rWeak.finalRetention).toBeLessThan(rStrong.finalRetention);
    expect(rWeak.finalRetention).toBeLessThan(0.8);
  });

  it('高偏心率：导致明显更大的季节温差', () => {
    const circular = runSimulation(SUN, { ...EARTH_LIKE, eccentricity: 0.01 }, SEED);
    const elliptic = runSimulation(SUN, { ...EARTH_LIKE, eccentricity: 0.55 }, SEED);
    expect(elliptic.seasonSwing).toBeGreaterThan(circular.seasonSwing);
    expect(elliptic.seasonSwing).toBeGreaterThan(20);
  });

  it('红矮星近轨道：拥有更高的潮汐与耀斑风险', () => {
    const nearRed = runSimulation(RED, { ...EARTH_LIKE, distanceAU: 0.09 }, SEED);
    const earth = runSimulation(SUN, { ...EARTH_LIKE }, SEED);
    // 潮汐风险对比
    const rank = { low: 0, moderate: 1, severe: 2 } as const;
    expect(rank[nearRed.tidalPeak]).toBeGreaterThan(rank[earth.tidalPeak]);
    // 耀斑次数对比
    expect(nearRed.totalFlares).toBeGreaterThan(earth.totalFlares);
  });

  it('确定性：相同参数与种子得到相同结果', () => {
    const a = runSimulation(SUN, { ...EARTH_LIKE }, 777);
    const b = runSimulation(SUN, { ...EARTH_LIKE }, 777);
    expect(a.avgTempC).toBe(b.avgTempC);
    expect(a.liquidMonths).toBe(b.liquidMonths);
    expect(a.totalFlares).toBe(b.totalFlares);
    const c = runSimulation(SUN, { ...EARTH_LIKE }, 778);
    // 不同种子允许不同（至少不应抛错，且结构完整）
    expect(c.months.length).toBe(12);
  });
});
