import React, { useEffect } from 'react';
import Scene from './components/Scene';
import HUD from './components/HUD';
import LoadingScreen from './components/LoadingScreen';
import { gameStore } from './state/gameStore';

export default function App() {
  useEffect(() => {
    Promise.all([fetch('/api/telemetry'), fetch('/api/highscores')])
      .then(async ([tRes, hRes]) => {
        const tData = tRes.ok ? await tRes.json() : null;
        const hData = hRes.ok ? await hRes.json() : null;
        gameStore.setState({
          totalOdometerKm: typeof tData?.totalKm === 'number' ? tData.totalKm : 0,
          highscores: Array.isArray(hData?.highscores) ? hData.highscores : [],
        });
      })
      .catch(() => {});
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-slate-950">
      <Scene />
      <HUD />
      <LoadingScreen />
    </main>
  );
}
