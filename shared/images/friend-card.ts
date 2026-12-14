import { isMovement, type Movement } from '../contracts/companions';
import { validAnimation, validImageLook, validPetImage, type ImageLook, type PetAnimation } from '../contracts/image-pet';
import { validPhotoOutfit, type PhotoOutfit } from '../contracts/photo-accessories';
import { normalizePetName } from '../contracts/state';

// 친구 카드는 보통 PNG 그림이다. 친구 설정은 PNG의 tEXt 조각에 넣어, 메신저가 다시 압축해 설정이 빠져도
// 그림만으로 친구를 다시 만들 수 있게 한다.
const keyword = 'browser-pet-friend';
const format = 'browser-pet-friend';
const version = 1;
export const maxFriendCardBytes = 8 * 1024 * 1024;
const sizes = [32, 64, 96] as const;

export interface FriendCard {
  name: string;
  image: string;
  animation?: PetAnimation;
  look?: ImageLook;
  movement: Movement;
  sizePx: 32 | 64 | 96;
  accessories?: PhotoOutfit;
}

export function validFriendCard(value: unknown): value is FriendCard {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const card = value as Record<string, unknown>;
  const allowed = ['name', 'image', 'animation', 'look', 'movement', 'sizePx', 'accessories'];
  return Object.keys(card).every(key => allowed.includes(key)) &&
    typeof card.name === 'string' && normalizePetName(card.name) === card.name && validPetImage(card.image) &&
    (!Object.hasOwn(card, 'animation') || validAnimation(card.animation, card.image)) &&
    (!Object.hasOwn(card, 'look') || validImageLook(card.look)) && isMovement(card.movement) &&
    sizes.some(size => size === card.sizePx) &&
    (!Object.hasOwn(card, 'accessories') || (!card.animation && validPhotoOutfit(card.accessories)));
}

const signature = [137, 80, 78, 71, 13, 10, 26, 10];
let table: Uint32Array | undefined;
function crc32(bytes: Uint8Array) {
  table ??= Uint32Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  let crc = 0xffffffff;
  for (const byte of bytes) crc = table[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
const isPng = (bytes: Uint8Array) => bytes.length >= 8 && signature.every((byte, i) => bytes[i] === byte);

// UTF-8 JSON을 base64로 바꿔 tEXt가 허용하는 Latin-1 범위 안에 둔다.
function toBase64(text: string) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
function fromBase64(text: string) {
  return new TextDecoder().decode(Uint8Array.from(atob(text), c => c.charCodeAt(0)));
}

export function writeFriendCard(png: Uint8Array, card: FriendCard): Uint8Array<ArrayBuffer> {
  if (!isPng(png)) throw new Error('Not a PNG');
  const body = new TextEncoder().encode(keyword + '\0' + toBase64(JSON.stringify({ format, version, ...card })));
  const chunk = new Uint8Array(12 + body.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, body.length);
  chunk.set([116, 69, 88, 116], 4);
  chunk.set(body, 8);
  view.setUint32(8 + body.length, crc32(chunk.subarray(4, 8 + body.length)));
  // IEND 바로 앞에 넣는다. IEND는 항상 마지막 12바이트다.
  const end = png.length - 12;
  const result = new Uint8Array(png.length + chunk.length);
  result.set(png.subarray(0, end));
  result.set(chunk, end);
  result.set(png.subarray(end), end + chunk.length);
  return result;
}

// 카드 조각이 없거나 손상되었으면 undefined를 돌려준다. 그때는 일반 그림으로 등록한다.
export function readFriendCard(bytes: Uint8Array): FriendCard | undefined {
  if (!isPng(bytes) || bytes.length > maxFriendCardBytes) return undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = 8; at + 12 <= bytes.length;) {
    const length = view.getUint32(at);
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    const end = at + 12 + length;
    if (end > bytes.length) return undefined;
    if (type === 'IEND') return undefined;
    if (type === 'tEXt') {
      const body = bytes.subarray(at + 8, at + 8 + length);
      const split = body.indexOf(0);
      if (split > 0 && new TextDecoder('latin1').decode(body.subarray(0, split)) === keyword &&
          view.getUint32(at + 8 + length) === crc32(bytes.subarray(at + 4, at + 8 + length))) {
        try {
          const data: unknown = JSON.parse(fromBase64(new TextDecoder('latin1').decode(body.subarray(split + 1))));
          if (typeof data !== 'object' || data === null) return undefined;
          const { format: kind, version: revision, ...card } = data as Record<string, unknown>;
          return kind === format && revision === version && validFriendCard(card) ? card : undefined;
        } catch { return undefined; }
      }
    }
    at = end;
  }
  return undefined;
}
