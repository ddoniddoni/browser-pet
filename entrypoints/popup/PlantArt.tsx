import type { PlantKind, Stage } from '../../shared/contracts/garden';

const line = { stroke: '#5b4334', strokeWidth: 1.4, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
const leaf = '#6fa35a', deep = '#4f8a46';
const buds: Record<PlantKind, string> = { daisy: '#f3f0e4', strawberry: '#f6f1e2', sunflower: '#f2c04a', moonflower: '#f6e9a8' };

// 화분과 식물. 단계마다 줄기가 자라고 마지막에 종류별 꽃이나 열매가 맺힌다. 외부 에셋 없이 그린다.
export function PlantArt({ kind, stage }: { kind?: PlantKind; stage?: Stage }) {
  return <svg className="plant-art" viewBox="0 0 48 64" aria-hidden="true">
    {kind && stage !== undefined && <Sprout kind={kind} stage={stage} />}
    <path d="M10 44h28l-3.5 17h-21z" fill="#c9774f" {...line} />
    <path d="M8 40h32v5H8z" fill="#d98a5f" {...line} />
    <path d="M12 41.5h24" stroke="#6b4a36" strokeWidth={2.2} strokeLinecap="round" />
    {kind && stage === 0 && <ellipse cx="24" cy="39.5" rx="3" ry="1.6" fill="#7a5638" />}
  </svg>;
}

function Sprout({ kind, stage }: { kind: PlantKind; stage: Stage }) {
  if (stage === 0) return null;
  const top = [40, 31, 22, 15, 13][stage]!;
  return <g>
    <path d={`M24 40C24 ${top + 10} 23 ${top + 4} 24 ${top}`} stroke={deep} strokeWidth={2} fill="none" strokeLinecap="round" />
    <path d={`M24 ${top + 6}c-5-4-10-3-11 0 3 3 8 3 11 0z`} fill={leaf} stroke={deep} strokeWidth={1} />
    <path d={`M24 ${top + 6}c5-4 10-3 11 0-3 3-8 3-11 0z`} fill={leaf} stroke={deep} strokeWidth={1} />
    {stage >= 2 && <>
      <path d="M24 33c-6-2-11 0-11 4 4 1 8 0 11-4z" fill={leaf} stroke={deep} strokeWidth={1} />
      <path d="M24 30c6-2 11 0 11 4-4 1-8 0-11-4z" fill={leaf} stroke={deep} strokeWidth={1} />
    </>}
    {stage === 3 && <ellipse cx="24" cy={top} rx="3.2" ry="4.2" fill={buds[kind]} stroke={deep} strokeWidth={1.2} />}
    {stage === 4 && bloom[kind]}
  </g>;
}

const petals = (n: number, r: number, w: number, fill: string, cy = 12) =>
  Array.from({ length: n }, (_, i) => <ellipse key={i} cx="24" cy={cy - r} rx={w} ry={r} fill={fill}
    stroke="#c9b48f" strokeWidth={.6} transform={`rotate(${(360 / n) * i} 24 ${cy})`} />);

const bloom: Record<PlantKind, React.ReactNode> = {
  daisy: <>{petals(12, 5, 1.8, '#fffdf6')}<circle cx="24" cy="12" r="3.4" fill="#f2c04a" stroke="#c28d2c" strokeWidth={.8} /></>,
  sunflower: <>{petals(14, 6.5, 2.3, '#f6c443', 12)}<circle cx="24" cy="12" r="5" fill="#7a4e2c" stroke="#56351f" strokeWidth={.8} />
    <circle cx="22.5" cy="10.5" r=".7" fill="#a8774c" /><circle cx="25.5" cy="13" r=".7" fill="#a8774c" /></>,
  moonflower: <>{petals(5, 6, 4, '#fbf3c4', 12)}<circle cx="24" cy="12" r="2.6" fill="#f3d36b" />
    <path d="M33 4a4 4 0 1 0 3 6 3.2 3.2 0 1 1-3-6z" fill="#f3d36b" /></>,
  strawberry: <>
    <path d="M24 13c-3 0-6 2-5 6 1 4 3 6 5 7 2-1 4-3 5-7 1-4-2-6-5-6z" fill="#e0454c" {...line} strokeWidth={1} />
    <path d="M20 13.5l2-2 2 1.5 2-1.5 2 2" stroke={deep} strokeWidth={1.4} fill="none" strokeLinecap="round" />
    <circle cx="22" cy="17" r=".6" fill="#ffe7a8" /><circle cx="25.5" cy="18.5" r=".6" fill="#ffe7a8" /><circle cx="23.5" cy="21.5" r=".6" fill="#ffe7a8" />
    <circle cx="32" cy="27" r="2.8" fill="#e0454c" stroke="#5b4334" strokeWidth={.8} />
    <circle cx="15" cy="10" r="2.6" fill="#fffdf6" stroke="#c9b48f" strokeWidth={.6} /><circle cx="15" cy="10" r="1" fill="#f2c04a" />
  </>,
};
