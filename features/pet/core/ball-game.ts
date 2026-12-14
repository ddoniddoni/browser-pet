import type { Personality } from '../../../shared/contracts/character';
import type { Point, Viewport } from './interaction';
import type { Facing } from './patrol';

export const playDuration = 2600;
const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(high, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const progress = (n: number, a: number, b: number) => {
  const t = clamp((n - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
// tx, ty는 마우스로 던진 공이 떨어질 중심점이다. 화면 너비와 높이에 대한 비율로 공유한다.
export type PlaySignal = Point & { at: number; tx?: number; ty?: number };

// 공이 날아가 떨어질 자리, 펫이 쫓아갈 자리와 각 장면의 시각을 정한다.
function plan(play: PlaySignal, view: Viewport, personality: Personality) {
  const { size, width, height } = view;
  const roomX = Math.max(0, width - size), roomY = Math.max(0, height - size);
  const start = { x: play.x * roomX, y: play.y * roomY };
  const ground = size * .83;
  const wait = personality === 'calm' ? 760 : 170;
  const lip = (x: number, face: Facing) => x + size * (face === 1 ? .9 : .1);
  if (play.tx === undefined || play.ty === undefined) {
    const dir: Facing = play.x <= .5 ? 1 : -1;
    const aim = { x: start.x + dir * Math.min(roomX * .38, size * 2.45), y: start.y };
    return { start, aim, dir, wait, lip, ground, toss: 500, arc: size * .62, landing: { x: lip(aim.x, dir), y: aim.y + ground },
      contact: personality === 'calm' ? 1460 : 940, end: playDuration };
  }
  const target = { x: play.tx * width, y: play.ty * height };
  const dir: Facing = target.x >= start.x + size / 2 ? 1 : -1;
  const aim = { x: clamp(target.x - size * (dir === 1 ? .9 : .1), 0, roomX), y: clamp(target.y - ground, 0, roomY) };
  const distance = Math.hypot(aim.x - start.x, aim.y - start.y);
  const toss = clamp(distance / (size * 6) * 1000, 450, 900);
  const contact = Math.max(wait + clamp(distance / (size * 3.2) * 1000, 300, 2200), toss + 120);
  const back = clamp(distance / (size * 2.6) * 1000, 660, 2400);
  return { start, aim, dir, wait, lip, ground, toss, arc: clamp(distance * .35, size * .62, size * 1.8),
    landing: { x: lip(aim.x, dir), y: aim.y + ground }, contact, end: contact + 360 + back + 120 };
}

export function playLength(play: PlaySignal, view: Viewport, personality: Personality) {
  return plan(play, view, personality).end;
}

// 펫의 왼쪽 위는 CSS px, 공유된 시작점은 화면 안에서의 비율, 공 위치는 중심점이다.
export function ballFrame(play: PlaySignal, now: number, view: Viewport, home: Point, dog: boolean,
  personality: Personality, reduced: boolean) {
  const age = now - play.at;
  const { start, aim, dir, wait, lip, ground, toss, arc, landing, contact, end } = plan(play, view, personality);
  if (age < 0 || age >= end) return null;
  const { size, width, height } = view;
  const radius = size * .11;
  const launch = { x: lip(start.x, dir), y: start.y + ground };
  const travel = Math.hypot(landing.x - launch.x, landing.y - launch.y);
  const heading = travel ? { x: (landing.x - launch.x) / travel, y: (landing.y - launch.y) / travel } : { x: dir, y: 0 };
  let facing = dir;
  let action: string;
  let x: number, y: number;
  let bx: number, by: number;
  if (reduced) {
    x = home.x; y = home.y;
    bx = lip(x, dir); by = y + size * (dog ? .47 : .84);
    action = dog ? 'FETCH' : 'BAT';
  } else if (age < contact) {
    const thrown = progress(age, 0, toss);
    const chase = progress(age, wait, contact);
    x = mix(start.x, aim.x, chase); y = mix(start.y, aim.y, chase);
    action = age < wait ? 'PLAY_LOOK' : 'WALK';
    bx = mix(launch.x, landing.x, thrown);
    by = mix(launch.y, landing.y, thrown) - Math.sin(thrown * Math.PI) * arc;
  } else {
    const back = progress(age, contact + 360, end - 120);
    x = mix(aim.x, home.x, back); y = mix(aim.y, home.y, back);
    if (age >= contact + 360) facing = (home.x < aim.x) === (dir === 1) ? (dir === 1 ? -1 : 1) : dir;
    if (dog) {
      action = back > 0 && back < 1 ? 'WALK' : 'FETCH';
      // 돌아서는 동안 공도 앞발에서 입으로 옮겨진다.
      bx = mix(landing.x, lip(x, facing), progress(age, contact + 330, contact + 550));
      by = mix(landing.y, y + size * .47, progress(age, contact, contact + 240));
    } else {
      action = back > 0 && back < 1 ? 'WALK' : back === 1 ? 'IDLE' : 'BAT';
      const roll = progress(age, contact, contact + 780);
      bx = landing.x + heading.x * size * .95 * roll;
      by = landing.y + heading.y * size * .95 * roll - Math.sin(roll * Math.PI) * size * .12;
    }
  }
  const motion = action === 'PLAY_LOOK' ? { at: play.at, ms: wait } :
    action === 'BAT' || action === 'FETCH' ? { at: play.at + contact, ms: 360 } : undefined;
  const roll = reduced || !radius ? 0 : dir * (travel * progress(age, 0, toss) +
    (dog ? 0 : size * .95 * progress(age, contact, contact + 780))) / (2 * Math.PI * radius);
  return { motion, roll, point: { x, y }, facing, action, radius, until: play.at + end,
    ball: { x: clamp(bx, radius, width - radius), y: clamp(by, radius, height - radius) } };
}
