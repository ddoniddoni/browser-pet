import type { HatId } from '../../shared/contracts/hats';

const line = { stroke: '#5b4334', strokeWidth: 1.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

// 모자장에 놓일 모자 그림. 친구 모형에 씌우는 모자와 같은 색으로 외부 에셋 없이 그린다.
export function HatArt({ hat }: { hat: HatId }) {
  return <svg className="hat-art" viewBox="0 0 48 48" aria-hidden="true">{art[hat]}</svg>;
}

const art: Record<HatId, React.ReactNode> = {
  acorn: <>
    <path d="M10 31c0-9 6-15 14-15s14 6 14 15z" fill="#92613a" {...line} />
    <path d="M14 24h20M12 28h24M18 19l12 12M30 19 18 31" stroke="#704828" strokeWidth={1.1} fill="none" />
    <path d="M24 16c0-4 2-6 5-7" {...line} fill="none" />
  </>,
  beanie: <>
    <path d="M11 32c0-11 6-17 13-17s13 6 13 17z" fill="#d66e4a" {...line} />
    <path d="M17 31c0-7 2-12 4-15M24 31V15M31 31c0-7-2-12-4-15" stroke="#b9583c" strokeWidth={1.2} fill="none" />
    <rect x="9" y="30" width="30" height="7" rx="3.5" fill="#ec9c68" {...line} />
    <circle cx="24" cy="13" r="4" fill="#faeed6" {...line} />
  </>,
  straw: <>
    <ellipse cx="24" cy="31" rx="19" ry="6" fill="#eac67a" {...line} />
    <path d="M14 30c0-8 4-13 10-13s10 5 10 13z" fill="#eac67a" {...line} />
    <path d="M14.5 26.5c6 2 13 2 19 0v3c-6 2-13 2-19 0z" fill="#be4840" />
    <path d="M9 31c4 2 9 3 15 3s11-1 15-3" stroke="#d6ae62" strokeWidth={1.1} fill="none" />
  </>,
  beret: <>
    <path d="M7 27c2-8 10-12 19-11 9 1 15 5 15 10-4 4-12 5-20 5-7 0-12-1-14-4z" fill="#3e4a70" {...line} />
    <path d="M27 16c0-2 1-4 2-5" {...line} fill="none" />
    <path d="M12 28c5 1 14 1 22-1" stroke="#56628c" strokeWidth={1.2} fill="none" />
  </>,
  frog: <>
    <path d="M9 35c0-11 7-17 15-17s15 6 15 17z" fill="#76ab5c" {...line} />
    <circle cx="16" cy="18" r="5.5" fill="#76ab5c" {...line} />
    <circle cx="32" cy="18" r="5.5" fill="#76ab5c" {...line} />
    <circle cx="16" cy="18" r="3" fill="#fbf8ec" /><circle cx="32" cy="18" r="3" fill="#fbf8ec" />
    <circle cx="16.5" cy="18.5" r="1.5" fill="#342824" /><circle cx="32.5" cy="18.5" r="1.5" fill="#342824" />
    <path d="M19 29c3 2 7 2 10 0" stroke="#4c7a3c" strokeWidth={1.4} strokeLinecap="round" fill="none" />
  </>,
  mushroom: <>
    <path d="M6 29c0-10 8-17 18-17s18 7 18 17c-6 3-12 4-18 4S12 32 6 29z" fill="#c43c3a" {...line} />
    <circle cx="24" cy="17" r="3" fill="#faeed6" /><circle cx="14" cy="23" r="2.5" fill="#faeed6" />
    <circle cx="34" cy="23" r="2.5" fill="#faeed6" /><circle cx="22" cy="27" r="2" fill="#faeed6" />
    <path d="M15 33h18l-2 5H17z" fill="#f0dec4" {...line} />
  </>,
  wizard: <>
    <path d="M14 36 23 8c1-3 4-3 5 0l2 6 4 22z" fill="#5c4696" {...line} />
    <path d="M17.5 27h14.5M20 20h10" stroke="#eeba55" strokeWidth={2} fill="none" />
    <ellipse cx="24" cy="37" rx="17" ry="4" fill="#4e3a82" {...line} />
    <circle cx="26" cy="7" r="2" fill="#eeba55" />
  </>,
  tophat: <>
    <rect x="15" y="10" width="18" height="24" rx="2" fill="#322d36" {...line} />
    <rect x="15" y="27" width="18" height="4" fill="#96344a" />
    <ellipse cx="24" cy="35" rx="16" ry="3.5" fill="#322d36" {...line} />
  </>,
  cloud: <>
    <path d="M9 28a15 15 0 0 1 30 0" stroke="#e2605c" strokeWidth={3} fill="none" />
    <path d="M12.5 28a11.5 11.5 0 0 1 23 0" stroke="#f0c45c" strokeWidth={3} fill="none" />
    <path d="M16 28a8 8 0 0 1 16 0" stroke="#6eb078" strokeWidth={3} fill="none" />
    <path d="M19.5 28a4.5 4.5 0 0 1 9 0" stroke="#6894d6" strokeWidth={3} fill="none" />
    <path d="M11 38c-3 0-5-2-5-4.5S8 29 11 29c1-3 3-4 6-4 2 0 4 1 5 3 1-1 2-1 3-1 3 0 5 2 5 4 1-1 2-1 3-1 3 0 5 2 5 4.5S36 38 33 38z" fill="#fafbff" {...line} />
  </>,
  crown: <>
    <path d="M9 34 8 16l9 8 7-12 7 12 9-8-1 18z" fill="#eeba55" {...line} />
    <rect x="9" y="32" width="30" height="5" rx="1.5" fill="#cd923a" {...line} />
    <circle cx="8" cy="15" r="2" fill="#eeba55" /><circle cx="24" cy="11" r="2" fill="#eeba55" /><circle cx="40" cy="15" r="2" fill="#eeba55" />
    <circle cx="24" cy="27" r="2.5" fill="#c83446" /><circle cx="16" cy="28" r="1.8" fill="#4678c8" /><circle cx="32" cy="28" r="1.8" fill="#4678c8" />
  </>,
  sunrise: <>
    <path d="M24 9v-3M15 12l-2-2M33 12l2-2M11 19H8M37 19h3" stroke="#f4be52" strokeWidth={1.8} strokeLinecap="round" />
    <circle cx="24" cy="20" r="9" fill="#e84834" stroke="#f4be52" strokeWidth={2} />
    <path d="M14 30c0-3 2-5 5-5 1-2 3-3 5-3s4 1 5 3c3 0 5 2 5 5z" fill="#fcfaf6" {...line} />
    <path d="M7 40c4-7 10-10 17-10s13 3 17 10" stroke="#d6403a" strokeWidth={3} fill="none" strokeLinecap="round" />
  </>,
  jobawi: <>
    <path d="M8 36c0-12 7-20 16-20s16 8 16 20l-4 1c0-9-5-15-12-15s-12 6-12 15z" fill="#383052" {...line} />
    <path d="M9 33c1-7 4-11 8-13M39 33c-1-7-4-11-8-13" stroke="#c63e46" strokeWidth={2} fill="none" />
    <path d="M24 16c-2 3-2 6 0 9" stroke="#c63e46" strokeWidth={1.6} fill="none" />
    <circle cx="24" cy="27" r="3" fill="#e87060" {...line} />
    <circle cx="18" cy="26" r="1.8" fill="#60aa8c" /><circle cx="30" cy="26" r="1.8" fill="#60aa8c" />
    <path d="M24 30v8M22 38h4" stroke="#c63e46" strokeWidth={1.6} strokeLinecap="round" />
  </>,
};
