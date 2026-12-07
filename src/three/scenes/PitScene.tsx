import { Stage } from '../Stage';
import { PitStop, type PitStopProps } from '../PitStop';
import { useQuality } from '../quality';

/** The pit box, framed from above the pit wall. Phones get a wider shot so the whole crew fits. */
export default function PitScene(props: Omit<PitStopProps, 'seg'>) {
  const q = useQuality();
  const narrow = typeof window !== 'undefined' && window.innerWidth < 640;
  const k = narrow ? 1.45 : 1;
  return (
    <Stage camera={{ position: [5.2 * k, 6.4 * k, 7.4 * k], fov: 34, target: [0, 0.2, 0] }} shadowScale={14} className="pit-canvas" label="Pit stop">
      <PitStop {...props} seg={q.tier === 'high' ? 36 : 20} />
    </Stage>
  );
}
