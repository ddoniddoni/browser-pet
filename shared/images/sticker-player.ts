import { sameOutfit, type PhotoOutfit } from '../contracts/photo-accessories';
import type { ImageLook, PetAnimation } from '../contracts/image-pet';
import { drawSticker, joinBoxes, makeSticker, type Expression, type Sticker } from './sticker';

export type PreviewStatus = Sticker['background'] | 'error';

const blinkCycleMs = 4300, blinkMs = 130;
const expressions: Expression[] = ['open', 'blink', 'happy'];
// 세 번에 한 번은 두 번 연달아 깜빡인다. 다음으로 눈 모양이 바뀌는 시각을 함께 돌려준다.
export function blinkAt(now: number): [Expression, number] {
  const phase = now % blinkCycleMs, start = now - phase;
  const spans = Math.floor(now / blinkCycleMs) % 3 === 0 ? [0, 260] : [0];
  for (const from of spans) {
    if (phase < from) return ['open', start + from];
    if (phase < from + blinkMs) return ['blink', start + from + blinkMs];
  }
  return ['open', start + blinkCycleMs];
}

// React와 웹페이지가 같은 재생기를 쓴다. 모션과 별개로 GIF 원본 프레임의 표시 시간을 따른다.
export function createStickerPlayer(canvas: HTMLCanvasElement, report?: (status: PreviewStatus) => void) {
  const ctx = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let frames: Sticker[] = [], ends: number[] = [], total = 0;
  let size = canvas.width, angle = 0, drawn = -1, still = false, visible = false;
  let generation = 0, timer: number | undefined;
  let outfit: PhotoOutfit | undefined;
  let happy = false;
  // 여러 친구가 한꺼번에 깜빡이지 않도록 재생기마다 시작점을 다르게 둔다.
  const blinkOffset = Math.floor(Math.random() * blinkCycleMs);
  function paint() {
    window.clearTimeout(timer);
    if (!ctx || !frames.length || document.hidden) return;
    const now = Date.now();
    const moving = visible && !still && !motion.matches;
    const playing = frames.length > 1 && moving;
    const phase = playing ? now % total : 0;
    const index = playing ? ends.findIndex(end => end > phase) : 0;
    const sticker = frames[index]!;
    // 움직이는 GIF는 자체 표정이 있으므로 정지 그림만 깜빡인다.
    let expression: Expression = happy && sticker.eyes ? 'happy' : 'open', wake = playing ? ends[index]! - phase : Infinity;
    if (!happy && moving && frames.length === 1 && sticker.eyes) {
      const [shape, until] = blinkAt(now + blinkOffset);
      expression = shape;
      wake = until - blinkOffset - now;
    }
    const key = index * expressions.length + expressions.indexOf(expression);
    if (key !== drawn) {
      if (canvas.width !== size || canvas.height !== size) canvas.width = canvas.height = size;
      drawSticker(ctx, sticker, size, angle, outfit, expression);
      drawn = key;
    }
    if (wake !== Infinity) timer = window.setTimeout(paint, Math.max(1, wake));
  }
  const observer = new IntersectionObserver(([entry]) => { visible = !!entry?.isIntersecting; paint(); });
  observer.observe(canvas);
  motion.addEventListener('change', paint);
  document.addEventListener('visibilitychange', paint);
  return {
    setHappy(next: boolean) {
      if (happy === next) return;
      happy = next; paint();
    },
    setOutfit(next?: PhotoOutfit) {
      if (sameOutfit(outfit, next)) return;
      outfit = next; drawn = -1; paint();
    },
    load(image: string, look: ImageLook, animation?: PetAnimation) {
      const ticket = ++generation;
      window.clearTimeout(timer); frames = []; ends = []; drawn = -1;
      void (async () => {
        const first = await makeSticker(image, look);
        if (ticket !== generation) return;
        frames = [first]; paint(); report?.(first.background);
        if (!animation) return;
        const prepared: Sticker[] = [first], deadlines = [animation.firstMs];
        let duration = animation.firstMs;
        for (const frame of animation.frames) {
          if (ticket !== generation) return;
          prepared.push(await makeSticker(frame.image, look));
          duration += frame.ms; deadlines.push(duration);
        }
        if (ticket !== generation) return;
        // 프레임마다 자른 영역이 다르면 캐릭터가 떨리므로 전체 프레임을 감싼 한 영역을 쓴다.
        const box = joinBoxes(prepared.map(frame => frame.box));
        for (const frame of prepared) frame.box = box;
        frames = prepared; ends = deadlines; total = duration; drawn = -1; paint();
      })().catch(() => { if (ticket === generation) report?.('error'); });
    },
    configure(nextSize: number, nextAngle: number, reduce: boolean) {
      if (size === nextSize && angle === nextAngle && still === reduce) return;
      size = nextSize; angle = nextAngle; still = reduce; drawn = -1; paint();
    },
    dispose() {
      generation++; window.clearTimeout(timer); frames = []; observer.disconnect();
      document.removeEventListener('visibilitychange', paint); motion.removeEventListener('change', paint);
    },
  };
}
