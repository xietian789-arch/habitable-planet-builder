/** App.tsx —— 页面路由与全局存档状态 */
import { useCallback, useEffect, useState } from 'react';
import type { SaveData, SavedPlanet } from './game/types';
import { loadSave, persistSave, recordResult, savePlanet } from './game/storage';
import { getLevel } from './game/levels';
import { setMuted, sfx } from './game/audio';
import StartScreen from './components/StartScreen';
import LevelSelect from './components/LevelSelect';
import BuildScreen from './components/BuildScreen';
import ScienceCodex from './components/ScienceCodex';

type Screen = 'start' | 'levels' | 'build';

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [screen, setScreen] = useState<Screen>('start');
  const [levelId, setLevelId] = useState(1);
  const [codexOpen, setCodexOpen] = useState(false);

  useEffect(() => {
    persistSave(save);
  }, [save]);

  useEffect(() => {
    setMuted(!save.settings.sound);
  }, [save.settings.sound]);

  const toggleSound = useCallback(() => {
    setSave((s) => ({ ...s, settings: { ...s.settings, sound: !s.settings.sound } }));
  }, []);

  const handleComplete = useCallback(
    (lvId: number) => (score: number, stars: number, pass: boolean) => {
      setSave((s) => recordResult(s, lvId, score, stars, pass));
    },
    []
  );

  const handleSavePlanet = useCallback(
    (lvId: number) => (planet: SavedPlanet) => {
      setSave((s) => savePlanet(s, lvId, planet));
    },
    []
  );

  const level = getLevel(levelId);
  const prog = save.levels[levelId];

  return (
    <>
      {screen === 'start' && (
        <StartScreen
          soundOn={save.settings.sound}
          onStart={() => setScreen('levels')}
          onCodex={() => setCodexOpen(true)}
          onToggleSound={() => {
            toggleSound();
            sfx.click();
          }}
        />
      )}
      {screen === 'levels' && (
        <LevelSelect
          save={save}
          onPick={(id) => {
            setLevelId(id);
            setScreen('build');
          }}
          onBack={() => setScreen('start')}
        />
      )}
      {screen === 'build' && (
        <BuildScreen
          key={levelId}
          level={level}
          showTutorial={!save.settings.tutorialDone}
          bestScore={prog?.bestScore ?? 0}
          onExit={() => {
            sfx.click();
            setScreen('levels');
          }}
          onNextLevel={() => {
            setLevelId((id) => Math.min(5, id + 1));
          }}
          onTutorialDone={() => {
            setSave((s) => ({ ...s, settings: { ...s.settings, tutorialDone: true } }));
          }}
          onComplete={handleComplete(levelId)}
          onSavePlanet={handleSavePlanet(levelId)}
        />
      )}
      {codexOpen && <ScienceCodex onClose={() => setCodexOpen(false)} />}
    </>
  );
}
