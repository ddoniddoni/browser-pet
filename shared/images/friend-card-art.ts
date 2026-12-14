import { photoOutfit } from '../contracts/photo-accessories';
import { originalLook, type ImagePet } from '../contracts/image-pet';
import { formatLocale, t } from '../i18n';
import { writeFriendCard, type FriendCard } from './friend-card';
import { drawSticker, makeSticker } from './sticker';

const width = 600, height = 800, frame = 520;
const font = '"Pretendard", "Apple SD Gothic Neo", "Hiragino Sans", "Noto Sans KR", system-ui, sans-serif';

export function friendCardOf(pet: ImagePet): FriendCard {
  const accessories = photoOutfit(pet);
  return {
    name: pet.name, image: pet.image, movement: pet.companion.movement, sizePx: pet.companion.settings.sizePx,
    ...(pet.animation && { animation: pet.animation }), ...(pet.look && { look: pet.look }),
    ...(accessories && !pet.animation && { accessories }),
  };
}

function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// 다락방 커튼과 같은 분홍 체크 위에 친구를 세우고, 아래에 이름과 만든 날을 적는다.
export async function friendCardFile(pet: ImagePet, at = new Date()): Promise<Blob> {
  const card = friendCardOf(pet);
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.fillStyle = '#fdf6ea';
  rounded(ctx, 0, 0, width, height, 36);
  ctx.fill();
  ctx.save();
  rounded(ctx, 40, 40, frame, frame, 26);
  ctx.clip();
  ctx.fillStyle = '#fbeee6';
  ctx.fillRect(40, 40, frame, frame);
  ctx.fillStyle = 'rgb(224 140 150 / 16%)';
  for (let i = 0; i < frame; i += 40) {
    ctx.fillRect(40 + i, 40, 20, frame);
    ctx.fillRect(40, 40 + i, frame, 20);
  }
  const sticker = await makeSticker(card.image, card.look ?? originalLook);
  const stage = document.createElement('canvas');
  stage.width = stage.height = 480;
  const paint = stage.getContext('2d');
  if (!paint) throw new Error('Canvas unavailable');
  drawSticker(paint, sticker, 480, 0, card.accessories);
  ctx.shadowColor = 'rgb(73 51 40 / 22%)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  ctx.drawImage(stage, 60, 60);
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#c7aa9f';
  rounded(ctx, 40, 40, frame, frame, 26);
  ctx.stroke();
  rounded(ctx, 6, 6, width - 12, height - 12, 32);
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#553c3b';
  ctx.font = `700 50px ${font}`;
  ctx.fillText(card.name, width / 2, 640, width - 80);
  ctx.fillStyle = '#8a6f66';
  ctx.font = `500 22px ${font}`;
  ctx.fillText(t('friendCardCaption', new Intl.DateTimeFormat(formatLocale, { dateStyle: 'long' }).format(at)), width / 2, 686, width - 80);
  ctx.fillStyle = '#93425a';
  ctx.font = `600 20px ${font}`;
  ctx.fillText(t('friendCardHow'), width / 2, 748, width - 60);

  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Card unavailable');
  const bytes = writeFriendCard(new Uint8Array(await blob.arrayBuffer()), card);
  return new Blob([bytes], { type: 'image/png' });
}
