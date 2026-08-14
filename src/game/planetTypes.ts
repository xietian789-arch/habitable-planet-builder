/** planetTypes.ts —— 星球状态与渲染配色映射（像素调色板） */
import type { PlanetState } from './types';

export interface PlanetPalette {
  /** 岩石/陆地色阶（暗→亮） */
  land: string[];
  /** 海洋色阶 */
  ocean: string[];
  /** 冰色 */
  ice: string;
  /** 云色 */
  cloud: string;
  /** 大气光圈色 */
  halo: string;
  /** 夜面/阴影色 */
  shadow: string;
}

export const STATE_PALETTE: Record<PlanetState, PlanetPalette> = {
  frozen: {
    land: ['#9db8d2', '#c3d8ea', '#e8f4fb'],
    ocean: ['#7fa8c9', '#9cc4de'],
    ice: '#f4fbff',
    cloud: '#e6f1f8',
    halo: 'rgba(150,200,255,0.5)',
    shadow: '#3a4a66',
  },
  coldOcean: {
    land: ['#5d7a8c', '#7d99a8', '#a8c0c8'],
    ocean: ['#2a6f8f', '#3a8fb0', '#5ab0cc'],
    ice: '#e6f4fa',
    cloud: '#d8e8f0',
    halo: 'rgba(120,190,230,0.5)',
    shadow: '#22303f',
  },
  temperate: {
    land: ['#3f7a3a', '#5a9a4a', '#7ab85a'],
    ocean: ['#1a5fa8', '#2a7fc8', '#4aa0e0'],
    ice: '#eef7fc',
    cloud: '#f2f8fc',
    halo: 'rgba(110,180,255,0.55)',
    shadow: '#1a2a44',
  },
  warmGreenhouse: {
    land: ['#8a7a3a', '#a8954a', '#c8b05a'],
    ocean: ['#2a7f9f', '#3a95b0'],
    ice: '#f0ead8',
    cloud: '#f0e8c8',
    halo: 'rgba(230,210,120,0.5)',
    shadow: '#3a3020',
  },
  steamWorld: {
    land: ['#a88a4a', '#c8a85a'],
    ocean: ['#d0b060', '#e0c870'],
    ice: '#f8f0d0',
    cloud: '#f8f0c0',
    halo: 'rgba(250,220,110,0.65)',
    shadow: '#4a3a18',
  },
  bareRock: {
    land: ['#5a5048', '#786c60', '#96887a'],
    ocean: ['#4a4238', '#5a5048'],
    ice: '#b0a898',
    cloud: '#8a8078',
    halo: 'rgba(140,130,120,0.25)',
    shadow: '#2a2520',
  },
  atmosphereLost: {
    land: ['#4a4540', '#686258', '#847c70'],
    ocean: ['#3a3630', '#4a4540'],
    ice: '#a09888',
    cloud: '#706860',
    halo: 'rgba(100,95,90,0.12)',
    shadow: '#1c1a18',
  },
  tidalLocked: {
    land: ['#6a5a4a', '#8a7a5a', '#b09a6a'],
    ocean: ['#2a5f7f', '#3a7f9f'],
    ice: '#e8f0f6',
    cloud: '#e0e8ee',
    halo: 'rgba(160,180,210,0.4)',
    shadow: '#12100e',
  },
  extremeSeasons: {
    land: ['#7a6a3a', '#9a8a4a', '#b8a85a'],
    ocean: ['#2a6f9f', '#3a8fb8'],
    ice: '#eef4f8',
    cloud: '#e8e4d0',
    halo: 'rgba(200,190,140,0.45)',
    shadow: '#302a18',
  },
};

/** 根据当前参数实时估算星球状态（用于预览，与模拟解耦但逻辑一致） */
export function previewState(input: {
  avgTempC: number;
  water: number;
  atmosphere: number;
  tidallyLocked: boolean;
}): PlanetState {
  const { avgTempC, water, atmosphere, tidallyLocked } = input;
  if (atmosphere < 0.08) return 'atmosphereLost';
  if (water < 6) return 'bareRock';
  if (avgTempC > 85) return 'steamWorld';
  if (avgTempC > 55) return 'warmGreenhouse';
  if (avgTempC > 30) return tidallyLocked ? 'tidalLocked' : 'warmGreenhouse';
  if (avgTempC > 2) return tidallyLocked ? 'tidalLocked' : 'temperate';
  if (avgTempC > -15) return 'coldOcean';
  return 'frozen';
}
