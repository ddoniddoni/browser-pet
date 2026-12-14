import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { momentOf, nextMomentAt, type Moment } from '../../features/pet/core/season';
import type { PlainMessage } from '../../shared/i18n';

// 창틀 안에서만 보이는 바깥 풍경. 계절마다 다른 것이 내리고, 저녁과 밤에는 하늘빛이 바뀐다.
const drifts = { winter: 'snow', spring: 'petal', summer: 'glint', autumn: 'leaf' } as const;
const flakes = Array.from({ length: 12 }, (_, i) => ({
  left: (i * 37 + 11) % 100, top: (i * 53 + 17) % 88, delay: -((i * 1.7) % 9), duration: 7 + (i * 1.3) % 4, size: 0.7 + (i % 3) * 0.25,
}));

export function RoomSky({ moment }: { moment: Moment }) {
  // 새해 주간의 밤에는 창밖에 불꽃이 터진다.
  const kind = moment.part === 'night' && moment.newYearWeek ? 'firework'
    : moment.part === 'night' && moment.season === 'summer' ? 'firefly' : drifts[moment.season];
  return <div className="room-sky" data-part={moment.part} data-drift={kind} aria-hidden="true">
    {moment.part === 'night' && <span className="room-moon" />}
    {flakes.map((f, i) => <span key={i} className="room-drift" style={{
      left: f.left + '%', '--y': f.top + '%', animationDelay: f.delay + 's', animationDuration: f.duration + 's', scale: String(f.size),
    } as CSSProperties} />)}
  </div>;
}

// 팝업이 열려 있는 동안 정시가 지나면 창밖과 방 이름을 바꾼다.
export function useMoment() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setTimeout(() => setNow(Date.now()), Math.max(1000, nextMomentAt(now) - Date.now()));
    return () => window.clearTimeout(id);
  }, [now]);
  return useMemo(() => momentOf(new Date(now)), [now]);
}

const seasonRooms = { winter: 'roomAtticWinter', spring: 'roomAtticSpring', summer: 'roomAttic', autumn: 'roomAtticAutumn' } as const;
export function atticName(moment: Moment): PlainMessage {
  if (moment.occasion) return moment.occasion === 'christmas' ? 'roomAtticChristmas' : 'roomAtticNewYear';
  if (moment.part === 'night') return 'roomAtticNight';
  if (moment.part === 'evening') return 'roomAtticEvening';
  return seasonRooms[moment.season];
}
