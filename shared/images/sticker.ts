import { decodePetImage, defaultTolerance, type ErasePoint, type ImageLook } from '../contracts/image-pet';
import { drawAccessory } from './photo-accessory-art';
import type { PhotoOutfit } from '../contracts/photo-accessories';

type Background = 'original' | 'transparent' | 'removed' | 'uncertain';
export interface Box { x: number; y: number; width: number; height: number }
export interface Sticker {
  face: HTMLCanvasElement;
  rim?: HTMLCanvasElement;
  background: Background;
  // 보이는 픽셀을 감싼 영역. 여백 자르기를 켰을 때만 있다.
  box?: Box;
}

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// 테두리에서 가장 많이 보이는 색을 찾는다. 이미 투명한 스티커의 외곽은 보존한다.
// erase는 사용자가 직접 누른 자리로, 그 자리의 색과 이어진 영역을 추가로 지운다.
export function removeBackdrop({ width, height, data }: Pick<ImageData, 'width' | 'height' | 'data'>,
  tolerance = defaultTolerance, erase: readonly ErasePoint[] = []): Background {
  const count = width * height;
  const border: number[] = [];
  for (let x = 0; x < width; x++) border.push(x, count - width + x);
  for (let y = 1; y < height - 1; y++) border.push(y * width, y * width + width - 1);
  const votes = new Map<number, number>();
  let winner = 0, highest = 0, transparent = 0;
  for (const pixel of border) {
    const i = 4 * pixel;
    if (data[i + 3]! < 32) transparent++;
    if (data[i + 3]! < 224) continue;
    const color = (data[i]! >> 4) * 256 + (data[i + 1]! >> 4) * 16 + (data[i + 2]! >> 4);
    const total = (votes.get(color) ?? 0) + 1;
    votes.set(color, total);
    if (total > highest) { highest = total; winner = color; }
  }
  let result: Background = transparent > border.length * 0.25 ? 'transparent' : highest < border.length * 0.58 ? 'uncertain' : 'removed';

  // 바깥에 닿은 영역만 지워 눈이나 무늬 안쪽의 같은 색을 남긴다.
  const backdrop = [(winner >> 8) * 16 + 8, ((winner >> 4) & 15) * 16 + 8, (winner & 15) * 16 + 8];
  // seen: 0은 처음 보는 픽셀, 255는 지울 픽셀, 그 밖의 값은 해당 차례에 남기기로 한 픽셀이다.
  const queue = new Int32Array(count), seen = new Uint8Array(count);
  let front = 0, end = 0, turn = 1, matte = backdrop;
  function visit(pixel: number) {
    if (seen[pixel] === 255 || seen[pixel] === turn) return;
    const i = pixel * 4;
    const difference = Math.max(Math.abs(data[i]! - matte[0]!), Math.abs(data[i + 1]! - matte[1]!), Math.abs(data[i + 2]! - matte[2]!));
    if (data[i + 3]! < 16 || difference <= tolerance) { seen[pixel] = 255; queue[end++] = pixel; }
    else seen[pixel] = turn;
  }
  function spread() {
    while (front < end) {
      const pixel = queue[front++]!, x = pixel % width;
      if (x > 0) visit(pixel - 1);
      if (x + 1 < width) visit(pixel + 1);
      if (pixel >= width) visit(pixel - width);
      if (pixel + width < count) visit(pixel + width);
    }
  }
  // 한 번에 거의 전부를 지우려는 차례는 캐릭터까지 번진 것으로 보고 되돌린다.
  function undo(from: number) {
    for (let i = from; i < end; i++) seen[queue[i]!] = turn;
    front = end = from;
  }
  if (result === 'removed') {
    border.forEach(visit);
    spread();
    if (end < count * 0.015 || end > count * 0.995) { undo(0); result = 'uncertain'; }
  }
  const automatic = end;
  for (const [u, v] of erase) {
    const x = Math.min(width - 1, Math.floor(u * width)), y = Math.min(height - 1, Math.floor(v * height));
    const start = y * width + x;
    if (seen[start] === 255 || data[start * 4 + 3]! < 16) continue;
    // 사진의 잡음에 덜 흔들리도록 누른 자리 주변의 평균색을 기준으로 삼는다.
    const sum = [0, 0, 0];
    let samples = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy, i = (ny * width + nx) * 4;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height || data[i + 3]! < 16) continue;
      for (let c = 0; c < 3; c++) sum[c]! += data[i + c]!;
      samples++;
    }
    matte = sum.map(total => total / samples);
    turn = turn % 254 + 1;
    const from = end;
    seen[start] = 255; queue[end++] = start;
    spread();
    if (end > count * 0.995) undo(from);
  }
  if (!end) return result;
  for (let i = 0; i < end; i++) data[queue[i]! * 4 + 3] = 0;
  if (!automatic) return 'removed';
  // 배경색과 섞인 외곽 픽셀은 인접한 실제 윤곽색으로 복원해 밝은 테두리를 줄인다.
  const source = new Uint8ClampedArray(data);
  matte = backdrop;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const index = (y * width + x) * 4;
      if (!source[index + 3]) continue;
      for (const direction of [-4, 4, -width * 4, width * 4]) {
        if (source[index + direction + 3] || source[index - direction + 3] !== 255) continue;
        let dot = 0, squared = 0;
        for (let c = 0; c < 3; c++) {
          const delta = source[index - direction + c]! - matte[c]!;
          dot += (source[index + c]! - matte[c]!) * delta;
          squared += delta * delta;
        }
        const coverage = dot / squared;
        if (squared < 900 || coverage <= 0 || coverage >= 0.98) continue;
        let error = 0;
        for (let c = 0; c < 3; c++) {
          const blended = matte[c]! * (1 - coverage) + source[index - direction + c]! * coverage;
          error = Math.max(error, Math.abs(source[index + c]! - blended));
        }
        if (error > 12) continue;
        for (let c = 0; c < 3; c++) data[index + c] = source[index - direction + c]!;
        data[index + 3] = source[index + 3]! * coverage;
        break;
      }
    }
  }
  return 'removed';
}

// 투명한 외곽선까지의 거리로 둥근 높이 지도를 만들고 왼쪽 위에서 빛을 비춘다.
function lightRelief({ width, height, data }: ImageData) {
  const stride = width + 2;
  const depth = new Float32Array(stride * (height + 2));
  const diagonal = Math.SQRT2;
  for (let y = 1; y <= height; y++) {
    for (let x = 1; x <= width; x++) {
      const i = y * stride + x;
      if (data[((y - 1) * width + x - 1) * 4 + 3]! > 80) {
        depth[i] = Math.min(depth[i - 1]! + 1, depth[i - stride]! + 1,
          depth[i - stride - 1]! + diagonal, depth[i - stride + 1]! + diagonal);
      }
    }
  }
  for (let y = height; y > 0; y--) {
    for (let x = width; x > 0; x--) {
      const i = y * stride + x;
      depth[i] = Math.min(depth[i]!, depth[i + 1]! + 1, depth[i + stride]! + 1,
        depth[i + stride + 1]! + diagonal, depth[i + stride - 1]! + diagonal);
    }
  }

  const radius = Math.max(2, Math.min(width, height) * 0.15);
  const step = Math.max(1, Math.round(radius * 0.13));
  for (let i = 0; i < depth.length; i++) {
    const d = Math.min(1, depth[i]! / radius);
    depth[i] = radius * Math.sqrt(d * (2 - d));
  }
  for (let y = 1; y <= height; y++) {
    const row = y * stride;
    const above = Math.max(0, y - step) * stride, below = Math.min(height + 1, y + step) * stride;
    for (let x = 1; x <= width; x++) {
      const i = ((y - 1) * width + x - 1) * 4;
      if (!data[i + 3]) continue;
      const nx = (depth[row + Math.max(0, x - step)]! - depth[row + Math.min(width + 1, x + step)]!) / (2 * step);
      const ny = (depth[above + x]! - depth[below + x]!) / (2 * step);
      const normal = Math.hypot(nx, ny, 1);
      const diffuse = Math.max(0, (0.72 - 0.46 * nx - 0.52 * ny) / normal);
      const shine = Math.pow(Math.max(0, (0.94 - 0.20 * nx - 0.25 * ny) / normal), 14) * 0.14;
      for (let channel = 0; channel < 3; channel++) {
        const color = data[i + channel]!;
        data[i + channel] = color * (0.64 + 0.46 * diffuse + 0.07 * (1 - y / height)) + (255 - color) * shine;
      }
    }
  }
}

// 흐릿한 가장자리 잔여물은 영역 계산에서 빼 캐릭터가 작아지지 않게 한다.
export function visibleBox({ width, height, data }: Pick<ImageData, 'width' | 'height' | 'data'>): Box | undefined {
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3]! < 24) continue;
    if (x < left) left = x;
    if (x > right) right = x;
    if (y < top) top = y;
    bottom = y;
  }
  return right < 0 ? undefined : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}
export function joinBoxes(boxes: (Box | undefined)[]): Box | undefined {
  const found = boxes.filter(box => !!box);
  if (!found.length) return undefined;
  const x = Math.min(...found.map(b => b.x)), y = Math.min(...found.map(b => b.y));
  return { x, y, width: Math.max(...found.map(b => b.x + b.width)) - x, height: Math.max(...found.map(b => b.y + b.height)) - y };
}

export async function makeSticker(image: string, look: ImageLook): Promise<Sticker> {
  const bitmap = await decodePetImage(image);
  const face = makeCanvas(bitmap.width, bitmap.height);
  const ctx = face.getContext('2d', { willReadFrequently: true });
  try {
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(bitmap, 0, 0);
  } finally { bitmap.close(); }
  if (!look.cutout && !look.relief && !look.trim) return { face, background: 'original' };
  const pixels = ctx.getImageData(0, 0, face.width, face.height);
  const background = look.cutout ? removeBackdrop(pixels, look.tolerance, look.erase) : 'original';
  const box = look.trim ? visibleBox(pixels) : undefined;
  if (look.relief) lightRelief(pixels);
  if (look.cutout || look.relief) ctx.putImageData(pixels, 0, 0);
  if (!look.relief) return { face, background, box };
  const rim = makeCanvas(face.width, face.height);
  const side = rim.getContext('2d');
  if (!side) return { face, background, box };
  side.drawImage(face, 0, 0);
  // 단면은 그림의 평균색을 섞은 한 가지 재질로 만들어 얇은 윤곽이 반복되어 보이지 않게 한다.
  let red = 0, green = 0, blue = 0, samples = 0;
  for (let i = 0; i < pixels.data.length; i += 4) {
    if (pixels.data[i + 3]! < 200) continue;
    red += pixels.data[i]!; green += pixels.data[i + 1]!; blue += pixels.data[i + 2]!; samples++;
  }
  const tone = (sum: number) => Math.round(23 + 0.53 * sum / Math.max(1, samples));
  side.globalCompositeOperation = 'source-in';
  side.fillStyle = `rgb(${tone(red)} ${tone(green)} ${tone(blue)})`;
  side.fillRect(0, 0, rim.width, rim.height);
  return { face, rim, background, box };
}

export function drawSticker(ctx: CanvasRenderingContext2D, {face, rim, box}: Sticker, size: number, angle: number, outfit?: PhotoOutfit) {
  ctx.clearRect(0, 0, size, size);
  const part = box ?? { x: 0, y: 0, width: face.width, height: face.height };
  // 세로로 꽉 찬 사진에도 모자를 씌울 여백을 남긴다.
  const dressed = !!(outfit?.head || outfit?.neck);
  const scale = (dressed ? 0.74 : 0.88) * size / Math.max(part.width, part.height);
  const radians = rim ? angle * Math.PI / 180 : 0;
  const width = part.width * scale * Math.cos(radians), height = part.height * scale;
  const dx = rim ? size * 0.12 * Math.sin(radians) : 0, dy = rim ? size * 0.021 : 0;
  const x = (size - width - dx) / 2;
  const y = (size - height - dy) / 2 + (dressed ? size * 0.08 : 0);
  if (rim) {
    const layers = Math.ceil(Math.max(Math.abs(dx), dy));
    for (let i = layers; i >= 1; i--) ctx.drawImage(rim, part.x, part.y, part.width, part.height, x + dx * i / layers, y + dy * i / layers, width, height);
  }
  ctx.drawImage(face, part.x, part.y, part.width, part.height, x, y, width, height);
  if (outfit?.neck) drawAccessory(ctx, outfit.neck, size, Math.cos(radians), -dx / 2);
  if (outfit?.head) drawAccessory(ctx, outfit.head, size, Math.cos(radians), -dx / 2);
}
