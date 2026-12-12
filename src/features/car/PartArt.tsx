import { useEffect, useState } from 'react';
import type { PartId } from '../../types';

/**
 * Technical line drawings of each component, in the spirit of F1 tech illustrations: fine ink lines,
 * the team colour on the surfaces that matter, and a faint drafting grid. Pure SVG, no assets.
 */

const gear = (cx: number, cy: number, r: number, teeth: number) => {
  const pts: string[] = [];
  for (let i = 0; i < teeth * 4; i++) {
    const a = (i / (teeth * 4)) * Math.PI * 2;
    const rr = i % 4 < 2 ? r : r * 0.86;
    pts.push(`${(cx + Math.cos(a) * rr).toFixed(1)},${(cy + Math.sin(a) * rr).toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
};

const ring = (cx: number, cy: number, r: number, n: number, hr: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return <circle key={`${r}-${i}`} cx={cx + Math.cos(a) * r} cy={cy + Math.sin(a) * r} r={hr} />;
  });

function Art({ part, c }: { part: PartId; c: string }) {
  switch (part) {
    case 'frontWing':
      return (
        <g>
          <path d="M112 14 L128 14 L125 62 L115 62 Z" fill={c} />
          <path d="M18 92 Q120 70 222 92 L222 101 Q120 82 18 101 Z" fill={c} />
          {[0, 1, 2].map(i => (
            <g key={i} className="ln2">
              <path d={`M24 ${82 - i * 9} Q66 ${66 - i * 10} 112 ${72 - i * 8}`} />
              <path d={`M216 ${82 - i * 9} Q174 ${66 - i * 10} 128 ${72 - i * 8}`} />
            </g>
          ))}
          <path d="M10 56 L22 54 L24 106 L12 108 Z M230 56 L218 54 L216 106 L228 108 Z" className="fill2" />
          <path d="M115 62 L104 88 M125 62 L136 88" />
          <path d="M60 118 L180 118 M60 114 L60 122 M180 114 L180 122" className="dim" />
        </g>
      );
    case 'rearWing':
      return (
        <g>
          <path d="M28 16 L46 16 L46 124 L28 124 Z M194 16 L212 16 L212 124 L194 124 Z" className="fill2" />
          <path d="M46 44 Q120 34 194 44 L194 58 Q120 48 46 58 Z" fill={c} />
          <path d="M46 26 Q120 18 194 26 L194 35 Q120 28 46 35 Z" fill={c} opacity={0.75} />
          <path d="M46 20 Q120 8 194 20" className="dash" />
          <path d="M58 98 Q120 90 182 98 L182 105 Q120 97 58 105 Z" fill={c} opacity={0.6} />
          <path d="M115 58 L115 132 L125 132 L125 58" />
          <path d="M200 30 a10 10 0 1 1 -4 -18" className="ln2" />
          <path d="M195 13 l2 -5 l4 4" className="ln2" />
        </g>
      );
    case 'floor':
      return (
        <g>
          <path d="M34 34 L200 30 L216 58 L216 98 L200 124 L34 120 L22 98 L22 56 Z" fill={c} opacity={0.18} />
          <path d="M34 34 L200 30 L216 58 L216 98 L200 124 L34 120 L22 98 L22 56 Z" />
          <path d="M44 56 C100 66 150 66 214 54 M44 98 C100 88 150 88 214 100" fill="none" stroke={c} strokeWidth={3} />
          <path d="M44 64 C100 72 150 72 212 66 M44 90 C100 82 150 82 212 88" className="ln2" />
          <path d="M60 42 L64 112 M80 42 L82 112" className="ln2" />
          {[0, 1, 2, 3, 4, 5].map(i => <path key={i} d={`M${186 + i * 5} 60 L${186 + i * 5} 94`} className="ln2" />)}
          <path d="M120 138 L170 138 M164 134 L170 138 L164 142" className="dim" />
        </g>
      );
    case 'ice':
      return (
        <g>
          <rect x={44} y={34} width={140} height={82} rx={10} />
          <rect x={52} y={42} width={124} height={26} rx={8} fill={c} opacity={0.85} />
          <rect x={52} y={82} width={124} height={26} rx={8} fill={c} opacity={0.85} />
          {[72, 114, 156].map(x => (
            <g key={x} className="ln2"><circle cx={x} cy={55} r={9} /><circle cx={x} cy={95} r={9} /></g>
          ))}
          <path d="M44 75 L184 75" className="dash" />
          <path d="M214 75 m-14 0 a14 14 0 1 1 14 14 a9 9 0 1 1 -9 -9 a5 5 0 1 1 5 5" />
          <path d="M184 60 Q196 60 200 66 M184 90 Q196 90 200 84" className="ln2" />
          <path d="M30 60 L44 60 M30 90 L44 90" className="ln2" />
        </g>
      );
    case 'ers':
      return (
        <g>
          <path d="M30 50 L120 50 L136 38 L46 38 Z" className="fill2" />
          <path d="M30 50 L120 50 L120 118 L30 118 Z" fill={c} opacity={0.85} />
          <path d="M120 50 L136 38 L136 106 L120 118" />
          {[0, 1, 2, 3].map(i => <path key={i} d={`M${48 + i * 18} 58 L${48 + i * 18} 110`} className="ln2" />)}
          <path d="M80 64 L70 86 L80 86 L72 106 L94 80 L84 80 L92 64 Z" fill="#fff" />
          <ellipse cx={170} cy={84} rx={10} ry={24} />
          <path d="M170 60 L206 60 M170 108 L206 108" />
          <ellipse cx={206} cy={84} rx={10} ry={24} fill={c} opacity={0.6} />
          <path d="M216 84 L230 84" />
          <path d="M136 72 C150 72 150 84 160 84" className="ln2" />
        </g>
      );
    case 'suspension':
      return (
        <g>
          <path d="M18 30 L58 30 L58 124 L18 124 Z" className="fill2" />
          <path d="M184 22 L222 22 Q230 22 230 30 L230 122 Q230 130 222 130 L184 130 Q176 130 176 122 L176 30 Q176 22 184 22 Z" />
          <path d="M166 40 L174 40 L174 112 L166 112 Z" fill={c} />
          <path d="M58 46 L166 50 M58 58 L166 50" stroke={c} strokeWidth={3} fill="none" />
          <path d="M58 104 L166 106 M58 118 L166 106" stroke={c} strokeWidth={3} fill="none" />
          <path d="M164 104 L66 40" className="ln2" />
          <path d="M28 40 l8 6 l-8 6 l8 6 l-8 6 l8 6 l-8 6" className="ln2" />
          <circle cx={62} cy={40} r={5} />
        </g>
      );
    case 'brakes':
      return (
        <g>
          <circle cx={112} cy={76} r={56} fill={c} opacity={0.12} />
          <circle cx={112} cy={76} r={56} />
          <circle cx={112} cy={76} r={22} />
          <g className="holes">{ring(112, 76, 32, 18, 2.2)}{ring(112, 76, 41, 24, 2.2)}{ring(112, 76, 50, 30, 2)}</g>
          <circle cx={112} cy={76} r={7} fill={c} />
          <path d="M150 26 A62 62 0 0 1 172 60 L156 66 A46 46 0 0 0 140 40 Z" fill={c} />
          <path d="M184 36 L222 20 M196 54 L230 46" className="dim" />
        </g>
      );
    case 'gearbox':
      return (
        <g>
          <path d="M30 40 L200 30 L224 52 L224 104 L200 124 L30 114 Z" className="fill2" />
          <path d={gear(84, 76, 30, 14)} fill={c} opacity={0.85} />
          <path d={gear(134, 70, 20, 10)} />
          <path d={gear(172, 84, 26, 12)} fill={c} opacity={0.5} />
          <circle cx={84} cy={76} r={8} /><circle cx={134} cy={70} r={6} /><circle cx={172} cy={84} r={7} />
          <path d="M20 76 L76 76 M172 84 L232 84" className="ln2" />
          {['1', '2', '3', '4', '5', '6', '7', '8'].map((n, i) => <text key={n} x={40 + i * 22} y={140} className="tiny">{n}</text>)}
        </g>
      );
    case 'cooling':
      return (
        <g>
          <path d="M20 40 Q40 30 70 32 L70 120 Q40 122 20 112 Z" fill={c} opacity={0.85} />
          <rect x={92} y={34} width={84} height={86} />
          {Array.from({ length: 16 }, (_, i) => <path key={i} d={`M${94 + i * 5} 36 L${94 + i * 5} 118`} className="ln2" />)}
          {[50, 76, 102].map(y => <path key={y} d={`M74 ${y} L90 ${y} M86 ${y - 4} L90 ${y} L86 ${y + 4}`} />)}
          {[52, 78, 104].map(y => <path key={y} d={`M186 ${y} q6 -6 12 0 t12 0 t12 0`} className="heat" />)}
        </g>
      );
  }
}

/** The line drawing: shown while the render is made, and kept if WebGL isn't available. */
function Drawing({ part, color, level, label }: { part: PartId; color: string; level: number; label: string }) {
  return (
    <svg className={`part-art part-${part}`} viewBox="0 0 240 150" role="img" aria-label={`${label}, technical drawing`} data-level={level}>
      <defs>
        <pattern id={`grid-${part}`} width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M12 0 L0 0 0 12" fill="none" stroke="currentColor" strokeOpacity={0.07} strokeWidth={0.6} />
        </pattern>
      </defs>
      <rect width="240" height="150" fill={`url(#grid-${part})`} />
      <g className="ink"><Art part={part} c={color} /></g>
    </svg>
  );
}

// Render one part at a time so a screen of nine doesn't stall the main thread in one go.
let queue: Promise<unknown> = Promise.resolve();

/**
 * A 3D render of the component at its current development level (see src/three/parts.ts), made once
 * offscreen and shown as an image. The three.js code loads only when this screen opens.
 */
export function PartArt({ part, color, level, label }: { part: PartId; color: string; level: number; label: string }) {
  const key = `${part}|${level}|${color}`;
  const [img, setImg] = useState<{ key: string; url: string } | null>(null);
  useEffect(() => {
    let live = true;
    const job = queue.then(async () => {
      if (!live) return;
      const { renderPart } = await import('../../three/parts');
      const url = await renderPart(part, level, color);
      if (live) setImg({ key: `${part}|${level}|${color}`, url });
    }).catch(() => { /* no WebGL: the drawing stays */ });
    queue = job;
    return () => { live = false; };
  }, [part, level, color]);
  // keep the previous level's render up until the new one is ready, so the card doesn't flash
  if (!img) return <Drawing part={part} color={color} level={level} label={label} />;
  return (
    <img className={`part-art part-render${img.key === key ? '' : ' stale'}`} src={img.url} width={480} height={300}
      alt={`${label}, development level ${level}`} data-level={level} />
  );
}
