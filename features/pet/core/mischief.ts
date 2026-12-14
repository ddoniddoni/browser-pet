import type { PlainMessage } from '../../../shared/i18n';
import type { Point } from './interaction';

// 장난 모드의 쪽지는 펫 생성 시각을 기준으로 어느 탭에서나 같은 때에 놓는다. 놓친 쪽지는 다시 놓지 않는다.
const firstNoteMs = 180_000;
export const noteCycleMs = 600_000;
export const noteWindowMs = 20_000;
export const pawFadeMs = 9_000;
export const maxPaws = 28;

export const noteLines = [
  'noteSnack', 'noteWater', 'noteMySeat', 'noteOneTask', 'noteStretch', 'noteCallMe', 'noteNap', 'noteBlink',
] as const satisfies readonly PlainMessage[];

export type NoteBeat = { index: number; at: number; active: boolean; nextAt: number };

export function noteBeat(createdAt: number, now: number): NoteBeat {
  const start = createdAt + firstNoteMs;
  if (now < start) return { index: -1, at: start, active: false, nextAt: start };
  const index = Math.floor((now - start) / noteCycleMs);
  const at = start + index * noteCycleMs;
  const active = now < at + noteWindowMs;
  return { index, at, active, nextAt: active ? at + noteWindowMs : at + noteCycleMs };
}

export const noteText = (index: number): PlainMessage => noteLines[((index % noteLines.length) + noteLines.length) % noteLines.length]!;

// 발자국은 몸 크기에 비례한 보폭마다 하나씩, 좌우를 번갈아 진행 방향으로 찍는다.
export const pawStride = (size: number) => Math.max(14, size * 0.42);
export const pawSize = (size: number) => Math.max(10, Math.round(size * 0.26));

export function nextPaw(last: Point | undefined, feet: Point, size: number, side: 1 | -1) {
  if (!last) return { anchor: feet };
  const dx = feet.x - last.x, dy = feet.y - last.y;
  const distance = Math.hypot(dx, dy);
  const stride = pawStride(size);
  // 화면 밖으로 순간이동하듯 크게 건너뛰면 발자국을 잇지 않는다.
  if (distance > stride * 6) return { anchor: feet };
  if (distance < stride) return null;
  const angle = Math.atan2(dy, dx);
  const offset = size * 0.08 * side;
  return {
    anchor: feet,
    paw: { x: feet.x - Math.sin(angle) * offset, y: feet.y + Math.cos(angle) * offset, angle: angle * 180 / Math.PI + 90 },
  };
}
