/** BuildScreen.tsx —— 核心建造界面：轨道画布 + 参数面板 + 年度模拟 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Diagnosis, LevelDef, LevelJudgement, ParamKey, PlanetParams, SimResult, StarTypeId } from '../game/types';
import { STAR_PRESETS } from '../game/starPresets';
import { runSimulation, generateDiagnoses, describeEnvironment } from '../game/simulation';
import { sfx } from '../game/audio';
import GameCanvas, { type PlaybackState } from './GameCanvas';
import StarSelector from './StarSelector';
import ParameterPanel from './ParameterPanel';
import SimulationTimeline from './SimulationTimeline';
import ResultReport from './ResultReport';
import PlanetIdCard from './PlanetIdCard';
import TutorialOverlay from './TutorialOverlay';
import ScienceCodex from './ScienceCodex';

const PLAY_SECONDS = 10; // 1 倍速下年度模拟时长

interface BuildScreenProps {
  level: LevelDef;
  showTutorial: boolean;
  bestScore: number;
  onExit: () => void;
  onNextLevel: () => void;
  onTutorialDone: () => void;
  onComplete: (score: number, stars: number, pass: boolean) => void;
  onSavePlanet: (p: import('../game/types').SavedPlanet) => void;
}

export default function BuildScreen({
  level,
  showTutorial,
  bestScore,
  onExit,
  onNextLevel,
  onTutorialDone,
  onComplete,
  onSavePlanet,
}: BuildScreenProps) {
  const [starId, setStarId] = useState<StarTypeId>(level.lockedStar ?? level.initialStar);
  const [params, setParams] = useState<PlanetParams>({ ...level.initialParams });
  const [view, setView] = useState<'orbit' | 'closeup'>('orbit');
  const [result, setResult] = useState<SimResult | null>(null);
  const [judgement, setJudgement] = useState<LevelJudgement | null>(null);
  const [diagnoses, setDiagnoses] = useState<Diagnosis[]>([]);
  const [playback, setPlayback] = useState<PlaybackState | null>(null);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [showReport, setShowReport] = useState(false);
  const [showIdCard, setShowIdCard] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const runningRef = useRef(false);
  const progressRef = useRef(0);

  const star = STAR_PRESETS[starId];
  const isRunning = playback !== null;

  /* ---------- 回放推进 ---------- */
  useEffect(() => {
    if (!playback || paused) return;
    const res = playback.result;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      progressRef.current += dt * (12 / PLAY_SECONDS) * speed;
      if (progressRef.current >= 12) {
        setPlayback(null);
        finishRun(res); // 在 updater 之外触发，避免跨组件渲染期更新
        return;
      }
      setPlayback({ progress: progressRef.current, result: res });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playback?.result, paused, speed]);

  /* ---------- 运行一年 ---------- */
  const finishRun = useCallback(
    (res: SimResult) => {
      if (!runningRef.current) return;
      runningRef.current = false;
      const jd = level.judge(res, star, params);
      setJudgement(jd);
      setDiagnoses(generateDiagnoses(res, star, params));
      setShowReport(true);
      onComplete(jd.score, jd.stars, jd.pass);
      if (jd.pass) sfx.success();
      else sfx.fail();
    },
    [level, star, params, onComplete]
  );

  const startRun = () => {
    if (runningRef.current) return; // 防重复点击
    runningRef.current = true;
    sfx.run();
    const res = runSimulation(star, params, level.seed);
    setResult(res);
    setJudgement(null);
    setShowReport(false);
    setPaused(false);
    setSpeed(1);
    progressRef.current = 0;
    setPlayback({ progress: 0, result: res });
  };

  const skipToEnd = () => {
    if (!playback) return;
    finishRun(playback.result);
    setPlayback(null);
  };

  /* ---------- 参数修改 ---------- */
  const setParam = (key: ParamKey, value: number) => {
    setParams((p) => ({ ...p, [key]: value }));
    if (result) {
      // 参数变更后旧结果失效
      setResult(null);
      setJudgement(null);
      setDiagnoses([]);
    }
  };

  const setDistance = useCallback((au: number) => {
    setParams((p) => ({ ...p, distanceAU: au }));
  }, []);

  const resetLevel = () => {
    setStarId(level.lockedStar ?? level.initialStar);
    setParams({ ...level.initialParams });
    setResult(null);
    setJudgement(null);
    setDiagnoses([]);
    setPlayback(null);
    runningRef.current = false;
    setShowReset(false);
    sfx.click();
  };

  const hint = describeEnvironment(star, params);

  return (
    <div className="app">
      {/* 顶栏 */}
      <header className="build-header">
        <span className="lv-name">
          {String(level.id).padStart(2, '0')} · {level.name}
        </span>
        <span className="lv-goal">目标：{level.goal}</span>
        <span style={{ color: 'var(--gold)', fontSize: 12, fontFamily: 'Consolas, monospace' }}>
          最佳 {bestScore > 0 ? bestScore.toFixed(0) : '--'} 分
        </span>
        <div className="header-btns">
          <button className="pixel-btn small" disabled={!isRunning} onClick={() => { sfx.click(); setPaused((p) => !p); }}>
            {paused ? '▶ 继续' : '⏸ 暂停'}
          </button>
          <button className="pixel-btn small" onClick={() => { sfx.click(); setShowReset(true); }}>
            ↺ 重置
          </button>
          <button className="pixel-btn small" onClick={() => { sfx.click(); setShowHelp(true); }}>
            ? 帮助
          </button>
          <button className="pixel-btn small" onClick={() => { sfx.click(); onExit(); }}>
            ✕ 退出
          </button>
        </div>
      </header>

      {/* 主体 */}
      <main className="build-main">
        <div className="left-col">
          <div className="pixel-panel canvas-panel">
            <div className="view-switch">
              <button className={`pixel-btn small ${view === 'orbit' ? 'active' : ''}`} onClick={() => { sfx.click(); setView('orbit'); }}>
                ◉ 轨道视图
              </button>
              <button className={`pixel-btn small ${view === 'closeup' ? 'active' : ''}`} onClick={() => { sfx.click(); setView('closeup'); }}>
                ◎ 星球近景
              </button>
              <span className="param-desc" style={{ alignSelf: 'center' }}>
                {view === 'orbit' ? '拖动行星改变轨道 · 方向键微调' : '星球随参数实时变化'}
              </span>
            </div>
            <GameCanvas
              star={star}
              params={params}
              view={view}
              playback={playback}
              interactive={!isRunning}
              onDistanceChange={setDistance}
            />
          </div>
          <SimulationTimeline result={result} progress={playback ? playback.progress : null} />
          <div className="pixel-panel run-bar">
            <span className="run-hint">◈ {hint}</span>
            {isRunning && (
              <>
                <button className="pixel-btn small" onClick={() => setSpeed(speed === 1 ? 2 : speed === 2 ? 4 : 1)}>
                  ⏩ {speed}x
                </button>
                <button className="pixel-btn small" onClick={skipToEnd}>
                  ⏭ 跳过
                </button>
              </>
            )}
            <button className="pixel-btn primary big" disabled={isRunning} onClick={startRun}>
              {isRunning ? '模拟中…' : '▶ 运行一年'}
            </button>
          </div>
        </div>

        <div className="right-col">
          <StarSelector
            selected={starId}
            lockedStar={level.lockedStar}
            onSelect={(id) => {
              if (isRunning) return;
              setStarId(id);
              if (result) {
                setResult(null);
                setJudgement(null);
                setDiagnoses([]);
              }
            }}
          />
          <ParameterPanel params={params} star={star} lockedParams={level.lockedParams} disabled={isRunning} onChange={setParam} />
          <div className="pixel-panel">
            <div className="panel-title">任务简报</div>
            <div className="param-desc" style={{ fontSize: 12 }}>{level.briefing}</div>
          </div>
        </div>
      </main>

      {/* 弹层 */}
      {showTutorial && <TutorialOverlay onDone={onTutorialDone} />}
      {showHelp && <ScienceCodex onClose={() => setShowHelp(false)} />}
      {showReset && (
        <div className="overlay" role="dialog" aria-label="确认重置">
          <div className="pixel-panel overlay-box" style={{ maxWidth: 380 }}>
            <div className="panel-title">确认重置？</div>
            <p className="param-desc" style={{ margin: '8px 0 14px', fontSize: 13 }}>
              将把本关的恒星与行星参数恢复到初始状态（不影响关卡进度与历史成绩）。
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="pixel-btn danger" onClick={resetLevel}>✔ 确认重置</button>
              <button className="pixel-btn" onClick={() => { sfx.click(); setShowReset(false); }}>取消</button>
            </div>
          </div>
        </div>
      )}
      {showReport && result && judgement && (
        <ResultReport
          level={level}
          star={star}
          params={params}
          result={result}
          judgement={judgement}
          diagnoses={diagnoses}
          hasNextLevel={level.id < 5}
          onAdjust={() => { sfx.click(); setShowReport(false); }}
          onRerun={() => {
            setShowReport(false);
            startRun();
          }}
          onHint={() => undefined}
          onIdCard={() => {
            setShowReport(false);
            setShowIdCard(true);
          }}
          onNextLevel={() => {
            setShowReport(false);
            onNextLevel();
          }}
          onContinue={() => setShowReport(false)}
        />
      )}
      {showIdCard && result && judgement && judgement.pass && (
        <PlanetIdCard
          star={star}
          params={params}
          result={result}
          stars={judgement.stars}
          onSave={onSavePlanet}
          onClose={() => setShowIdCard(false)}
        />
      )}
    </div>
  );
}
