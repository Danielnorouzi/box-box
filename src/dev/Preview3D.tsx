import { PartArt } from '../features/car/PartArt';
import { Stage } from '../three/Stage';
import { Car } from '../three/Car';
import { DriverFigure } from '../three/DriverFigure';
import { Trophy } from '../three/Trophy';
import type { Helmet } from '../types';
import { Podium } from '../three/Podium';
import { Cabinet } from '../three/Cabinet';
import { PitStop, type PitPhase } from '../three/PitStop';

const H: Helmet = { primary: '#f3f3f3', secondary: '#1a5fd0', accent: '#ffd23f', pattern: 'stripe' };
export default function Preview3D() {
  const view = location.hash.slice(1).split('@')[0];
  const at = parseFloat(location.hash.split('@')[1] ?? '');
  const cam = new URLSearchParams(location.search).get('cam') ?? '';
  const seg = Number(new URLSearchParams(location.search).get('seg') ?? 40);
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#0d0f12' }}>
      {view === 'car' && <Stage camera={{ position: [5.6, 2.4, 6.2], fov: 30, target: [0, 0.35, 0] }} className="full"><group position={[0.2, 0, 0]}><Car primary="#1a5fd0" secondary="#7fd1ff" number={23} helmet={H} tyre="soft" /></group></Stage>}
      {view.startsWith('car-') && view !== 'car-top' && (() => {
        const seg = Number(new URLSearchParams(location.search).get('seg') ?? 40);
        const cams: Record<string, [number, number, number]> = { 'car-side': [0.01, 0.6, 7.5], 'car-front': [7.5, 0.7, 0.01], 'car-rear': [-5.2, 1.6, 3.4], 'car-low': [3.2, 0.5, 3.6] };
        const c = cams[view];
        return c ? <Stage camera={{ position: c, fov: 30, target: [0, 0.4, 0] }} className="full"><Car primary="#1a5fd0" secondary="#7fd1ff" number={23} helmet={H} tyre="soft" seg={seg} /></Stage> : null;
      })()}
      {view === 'parts' && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 240px)', gap: 6, padding: 6, background: '#111317' }}>
        {(['frontWing', 'rearWing', 'floor', 'ice', 'ers', 'suspension', 'brakes', 'gearbox', 'cooling'] as const).flatMap(p => [0, 4, 7, 10].map(l => <PartArt key={p + l} part={p} level={l} color="#1a5fd0" label={`${p} ${l}`} />))}
      </div>}
      {view === 'car-top' && <Stage camera={{ position: [0.01, 7, 0.01], fov: 40 }} className="full"><Car primary="#e8102c" secondary="#f5d33c" number={16} helmet={H} /></Stage>}
      {view === 'driver' && <Stage camera={{ position: [0, 1.3, 3.6], fov: 32, target: [0, 1, 0] }} className="full"><group position={[-0.5, 0, 0]}><DriverFigure primary="#ff8a1f" secondary="#1b1f27" number={81} helmet={{ ...H, primary: '#ff8a1f', secondary: '#1b1f27', pattern: 'chevron' }} seg={seg} /></group><group position={[0.6, 0, 0]} rotation={[0, -0.6, 0]}><DriverFigure primary="#1a5fd0" secondary="#7fd1ff" number={23} helmet={H} seg={seg} /></group></Stage>}
      {view === 'driver-hands' && <Stage camera={{ position: [0.9, 0.9, 1.5], fov: 30, target: [0.15, 0.8, 0] }} className="full"><DriverFigure primary="#1a5fd0" secondary="#7fd1ff" number={23} helmet={H} seg={seg} idle={false} /></Stage>}
      {view === 'driver-front' && <Stage camera={{ position: [0, 1.0, 4.6], fov: 28, target: [0, 0.95, 0] }} className="full"><DriverFigure primary="#1a5fd0" secondary="#7fd1ff" number={23} helmet={H} seg={seg} idle={false} /></Stage>}
      {view === 'driver-side' && <Stage camera={{ position: [4.6, 1.0, 0], fov: 28, target: [0, 0.95, 0] }} className="full"><DriverFigure primary="#1a5fd0" secondary="#7fd1ff" number={23} helmet={H} seg={seg} idle={false} /></Stage>}
      {view === 'driver-feet' && <Stage camera={{ position: [0.7, 0.45, 1.1], fov: 30, target: [0, 0.15, 0] }} className="full"><DriverFigure primary="#ff8a1f" secondary="#1b1f27" number={81} helmet={{ ...H, primary: '#ff8a1f', secondary: '#1b1f27', pattern: 'chevron' }} seg={seg} idle={false} /></Stage>}
      {view === 'trophy' && <Stage camera={{ position: [0, 0.7, 3.4], fov: 32, target: [0, 0.4, 0] }} warm className="full">{['2026-qatar', '2026-monaco', '2026-italy', '2026-japan', '2026-britain'].map((k, i) => <group key={k} position={[(i - 2) * 0.75, 0.1, 0]}><Trophy shapeKey={k} position={((i % 3) + 1) as 1 | 2 | 3} scale={0.9} lines={['Qatar GP', 'P1 · 2026']} /></group>)}</Stage>}
      {view.startsWith('pit-') && <Stage camera={{ position: cam === 'top' ? [0.01, 11, 0.01] : cam === 'side' ? [0, 1.6, 7.5] : [5.2, 6.4, 7.4], fov: 34, target: [0, 0.4, 0] }} shadowScale={14} className="full">
        <PitStop phase={view.slice(4) as PitPhase} phaseStartedAt={performance.now()} freezeAt={Number.isFinite(at) ? at : undefined} oldTyre="soft" newTyre="hard" team="#1a5fd0" team2="#7fd1ff" number={9} helmet={H} seg={36} reduce={false} onPhaseEnd={() => {}} />
      </Stage>}
      {view === 'podium' && <Stage camera={{ position: [0, 2.1, 5.6], fov: 34, target: [0, 1.2, 0] }} warm shadowScale={10} className="full"><Podium reduce={false} drivers={[
        { primary: '#c8743c', secondary: '#f3e6d4', number: 9, helmet: H, you: true },
        { primary: '#ff8a1f', secondary: '#1b1f27', number: 1, helmet: { ...H, primary: '#ff8a1f' }, you: false },
        { primary: '#e8102c', secondary: '#f5d33c', number: 16, helmet: { ...H, primary: '#e8102c', pattern: 'halo' }, you: false }]} /></Stage>}
      {view === 'podium-close' && <Stage camera={{ position: [0, 2.4, 3.6], fov: 30, target: [0, 1.9, 0] }} warm shadowScale={10} className="full"><Podium reduce={false} drivers={[
        { primary: '#c8743c', secondary: '#f3e6d4', number: 9, helmet: H, you: true },
        { primary: '#ff8a1f', secondary: '#1b1f27', number: 1, helmet: { ...H, primary: '#ff8a1f' }, you: false },
        { primary: '#e8102c', secondary: '#f5d33c', number: 16, helmet: { ...H, primary: '#e8102c', pattern: 'halo' }, you: false }]} /></Stage>}
      {view === 'cabinet' && <Stage camera={{ position: [0, 0.2, 5.4], fov: 34 }} warm shadowY={-1.5} className="full"><Cabinet reduce={false} selected="a3" onSelect={() => {}} items={['2026-qatar','2026-monaco','2026-italy','2026-japan','2026-britain','2026-brazil'].map((r, i) => ({ id: 'a' + i, kind: 'podium' as const, position: ((i % 3) + 1) as 1 | 2 | 3, result: { roundId: r } as never })).concat([{ id: 'c', kind: 'champion', position: 1, season: 1 } as never])} /></Stage>}
    </div>
  );
}
