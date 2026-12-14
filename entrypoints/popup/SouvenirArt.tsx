import type { PlaceId } from '../../shared/contracts/adventure';

const line = { stroke: '#5b4334', strokeWidth: 1.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

// 모험지마다 하나씩, 선반에 놓일 기념품 그림. 외부 에셋 없이 그린다.
export function SouvenirArt({ place }: { place: PlaceId }) {
  return <svg className="souvenir-art" viewBox="0 0 48 48" aria-hidden="true">{art[place]}</svg>;
}

const art: Record<PlaceId, React.ReactNode> = {
  forest: <>
    <path d="M14 22c0-7 5-11 10-11s10 4 10 11H14z" fill="#8a5a36" {...line} />
    <path d="M17 17h14M19 13.5h10" stroke="#6b4428" strokeWidth={1.2} strokeLinecap="round" />
    <path d="M24 11V7" {...line} fill="none" />
    <path d="M15 22c0 9 4 16 9 16s9-7 9-16z" fill="#d79a55" {...line} />
    <path d="M19 25c1 5 3 8 5 9" stroke="#fff3d6" strokeWidth={2} strokeLinecap="round" fill="none" />
  </>,
  seaside: <>
    <path d="M24 38C14 38 8 30 9 22c4-7 9-11 15-11s11 4 15 11c1 8-5 16-15 16z" fill="#f2b3b7" {...line} />
    <path d="M24 37V13M24 37 15 16M24 37l9-21M24 37 10 24M24 37l14-13" stroke="#c97782" strokeWidth={1.2} fill="none" />
    <path d="M20 38h8l-1 3h-6z" fill="#e79aa3" {...line} />
  </>,
  cloudGarden: <>
    <path d="M13 34c-4 0-6-3-6-6s3-6 6-6c1-5 5-8 10-8 4 0 8 3 9 7 4 0 8 3 8 7s-3 6-7 6z" fill="#f7fbff" {...line} />
    <path d="M14 29c2 1 4 1 6 0M26 26c2 2 5 2 7 0" stroke="#b9cde0" strokeWidth={1.4} strokeLinecap="round" fill="none" />
  </>,
  library: <>
    <path d="M17 7h14v33l-7-5-7 5z" fill="#8fb37b" {...line} />
    <path d="M24 14c-2-3-6-1-4 2 -3 0-3 4 0 4 -2 3 2 5 4 2 2 3 6 1 4-2 3 0 3-4 0-4 2-3-2-5-4-2z" fill="#3f7a46" />
    <path d="M24 22v6" stroke="#3f7a46" strokeWidth={1.4} strokeLinecap="round" />
  </>,
  starStation: <>
    <rect x="7" y="14" width="34" height="20" rx="3" fill="#f1c75a" {...line} />
    <path d="M31 14v20" stroke="#5b4334" strokeWidth={1.2} strokeDasharray="2 2" />
    <path d="M18 19l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill="#fff6d2" stroke="#b08423" strokeWidth={1} strokeLinejoin="round" />
    <path d="M34 20h3M34 24h3M34 28h3" stroke="#a37a1f" strokeWidth={1.4} strokeLinecap="round" />
  </>,
  rainyAlley: <>
    <path d="M8 24C9 14 16 9 24 9s15 5 16 15c-3-2-6-2-8 0-2-2-6-2-8 0-2-2-6-2-8 0-2-2-6-2-8 0z" fill="#7fb069" {...line} />
    <path d="M24 9v15M15 12c3 3 5 7 5 12M33 12c-3 3-5 7-5 12" stroke="#4d7f3d" strokeWidth={1.2} fill="none" />
    <path d="M24 24v12c0 3-4 3-4 0" {...line} fill="none" />
    <path d="M11 33l-1 3M37 31l-1 3M31 37l-1 3" stroke="#7fa7c9" strokeWidth={1.6} strokeLinecap="round" />
  </>,
  strawberryFarm: <>
    <path d="M24 40C15 36 10 27 12 20c2-5 8-6 12-4 4-2 10-1 12 4 2 7-3 16-12 20z" fill="#e0474c" {...line} />
    <path d="M17 15c2-4 5-4 7-2 2-2 5-2 7 2-3 0-5 1-7 3-2-2-4-3-7-3z" fill="#5f9a4b" {...line} />
    <path d="M24 13V8" {...line} fill="none" />
    {[[19, 23], [25, 22], [30, 25], [21, 29], [27, 30], [24, 35]].map(([x, y]) =>
      <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={0.9} ry={1.3} fill="#ffe08a" />)}
  </>,
  snowHill: <>
    <circle cx="24" cy="24" r="14" fill="#3f6fa0" {...line} />
    <circle cx="24" cy="24" r="10" fill="none" stroke="#a9c6e6" strokeWidth={1.2} strokeDasharray="2.4 2.4" />
    {[[20, 20], [28, 20], [20, 28], [28, 28]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={2.2} fill="#e9f2fb" />)}
  </>,
};
