import type { StarPreset, StarTypeId } from './types';

/** 四种恒星预设 */
export const STAR_PRESETS: Record<StarTypeId, StarPreset> = {
  redDwarf: {
    id: 'redDwarf',
    name: '红矮星 M型',
    luminosity: 0.022,
    surfaceTemp: 3200,
    activity: 0.85,
    stability: 0.35,
    uv: 0.45,
    color: '#e05a3a',
    glowColor: '#ff8a5c',
    pixelRadius: 9,
    tip: '光度很低，宜居带紧贴恒星；但年轻红矮星耀斑频繁，近轨道行星还容易被潮汐锁定。',
  },
  orangeDwarf: {
    id: 'orangeDwarf',
    name: '橙矮星 K型',
    luminosity: 0.28,
    surfaceTemp: 4600,
    activity: 0.35,
    stability: 0.85,
    uv: 0.3,
    color: '#f2a03d',
    glowColor: '#ffc46b',
    pixelRadius: 11,
    tip: '温和而长寿的恒星，宜居带适中，被认为是孕育生命的理想摇篮之一。',
  },
  yellowDwarf: {
    id: 'yellowDwarf',
    name: '黄矮星 G型',
    luminosity: 1.0,
    surfaceTemp: 5778,
    activity: 0.25,
    stability: 0.9,
    uv: 0.4,
    color: '#ffd94d',
    glowColor: '#fff0a0',
    pixelRadius: 12,
    tip: '我们的太阳就是G型黄矮星。能量输出稳定，宜居带大约在0.7—1.5 AU之间。',
  },
  whiteYellow: {
    id: 'whiteYellow',
    name: '白黄星 F型',
    luminosity: 2.6,
    surfaceTemp: 6600,
    activity: 0.32,
    stability: 0.8,
    uv: 0.7,
    color: '#fff3c4',
    glowColor: '#ffffff',
    pixelRadius: 13,
    tip: '光度高、紫外线强，宜居带靠外；行星需要更强的磁场和大气来抵御辐射。',
  },
};

export const STAR_LIST: StarPreset[] = [
  STAR_PRESETS.redDwarf,
  STAR_PRESETS.orangeDwarf,
  STAR_PRESETS.yellowDwarf,
  STAR_PRESETS.whiteYellow,
];

/** 估算某恒星的宜居带范围（AU），仅用于画布绘制环带，不作为唯一答案 */
export function habitableZone(star: StarPreset): { inner: number; outer: number } {
  const l = star.luminosity;
  return { inner: Math.sqrt(l / 1.1), outer: Math.sqrt(l / 0.53) };
}
