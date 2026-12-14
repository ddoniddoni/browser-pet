import { accessoryCatalog, type AccessoryKind, type PhotoAccessory } from '../contracts/photo-accessories';

// 천, 접힌 끝, 털 챙, 방울을 같은 100 × 72 좌표계에 그린다.
const cloth = 'M8 51 Q13 26 34 11 Q46 1 57 4 Q76 7 90 29 L84 35 Q74 28 62 27 Q57 35 66 50 Z';
const fold = 'M46 12 Q58 4 68 13 Q82 23 89 30 L84 36 Q72 27 59 27 Q52 24 46 12 Z';
const trim = 'M7 49 C23 46 48 44 65 46 Q72 47 73 55 L73 59 Q74 64 68 65 C53 64 26 69 12 70 Q5 70 4 64 L3 57 Q2 52 7 49 Z';
const pom = 'M82 29 C85 24 90 25 93 28 Q100 29 98 35 Q100 40 94 43 Q88 47 84 42 Q78 42 79 36 Q77 32 82 29 Z';
type Layer = readonly [fill: string, path: string, stroke?: string];
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
// 화관의 데이지는 가운데를 둘러싼 꽃잎 여덟 장이다.
const daisies = [[14, 30], [32, 22], [50, 19], [68, 22], [86, 30]] as const;
const petals = daisies.map(([x, y]) => Array.from({ length: 8 }, (_, i) =>
  circle(+(x + 5 * Math.cos(i * Math.PI / 4)).toFixed(2), +(y + 5 * Math.sin(i * Math.PI / 4)).toFixed(2), 3.1)).join(' ')).join(' ');
const art: Record<AccessoryKind, readonly Layer[]> = {
  santaHat: [
    ['#c74750', cloth, '#713f3c'], ['#a23645', fold, '#713f3c'],
    ['#fff1d7', trim, '#713f3c'], ['#fff5df', pom, '#713f3c'],
  ],
  apricotBow: [
    // 두 갈래로 갈라진 리본 끝과 접힌 천의 음영.
    ['#c06a58', 'M43 32 Q40 51 26 60 L36 59 42 66 Q52 52 53 37Z M51 33 Q58 55 72 62 L73 55 82 55 Q67 45 61 29Z', '#804d46'],
    ['#f3a28c', 'M47 29 Q23 5 12 6 Q7 8 5 19 Q1 37 10 47 Q18 52 45 39Z M54 28 Q79 4 90 6 Q98 13 97 32 Q97 44 89 48 Q75 49 55 38Z', '#804d46'],
    ['#d67d72', 'M13 20 Q29 21 44 31 Q28 27 17 29Z M58 32 Q73 20 89 19 L84 27 Q71 26 58 33Z'],
    ['#f9c382', 'M45 25 Q51 20 58 25 L59 38 Q55 44 46 41 Q41 35 45 25Z', '#804d46'],
  ],
  sproutClip: [
    ['#e5b66a', 'M16 68 L72 52 Q83 49 86 55 Q89 63 79 67 L24 79 Q15 81 13 76 Q11 71 16 68Z', '#69553e'],
    ['#749662', 'M45 62 Q52 44 50 26 L55 24 Q61 42 51 62Z', '#4d6949'],
    ['#97b87c', 'M50 45 C32 46 12 34 8 14 Q7 9 13 10 C33 10 48 19 50 45Z', '#4d6949'],
    ['#accb87', 'M52 33 C52 11 74 2 91 4 Q94 6 91 11 C81 32 67 37 52 33Z', '#4d6949'],
    ['#769c66', 'M18 17 Q39 25 48 42 Q31 26 18 17Z M56 30 Q70 13 83 10 Q70 19 56 30Z'],
  ],
  starBandana: [
    ['#536881', 'M80 13 Q91 7 98 12 L92 22 98 28 Q88 31 79 24Z', '#39495e'],
    ['#607f99', 'M5 9 Q42 22 88 10 Q87 27 69 42 L52 60 Q46 66 40 59 L14 32 Q4 22 5 9Z', '#39495e'],
    ['#9bb5bf', 'M5 8 Q43 20 89 8 L87 18 Q43 30 7 18Z', '#39495e'],
    ['#f6d181', 'M48 29 L51 37 60 37 53 43 55 51 48 46 41 51 43 42 36 37 45 36Z'],
    ['#e9d8ad', 'M23 29 L25 33 23 36 21 32Z M68 25 L70 29 68 32 66 28Z'],
  ],
  bellCollar: [
    ['#55847c', 'M4 5 Q48 22 96 5 L93 16 Q54 36 8 18Z', '#3c5b55'],
    ['#abd2ba', 'M12 11 Q42 21 63 18 Q46 24 14 16Z'],
    ['#eab75c', 'M46 18 Q49 14 54 18 L55 29 47 30Z', '#79603d'],
    ['#eebf64', 'M35 32 Q35 25 46 24 Q62 21 66 34 Q71 48 57 54 Q46 58 38 51 Q28 44 35 32Z', '#79603d'],
    ['#ffe9ac', 'M37 33 Q40 26 49 27 Q51 29 48 31 Q42 32 40 37 Q36 38 37 33Z'],
    ['#745a3f', 'M34 42 Q49 46 65 39 L65 42 Q58 45 53 46 L54 49 Q53 52 50 51 Q48 50 49 46 Q40 47 34 45Z'],
  ],
  daisyCrown: [
    ['#7d9a5e', 'M3 33 Q50 13 97 33 L96 38 Q50 19 4 38Z', '#4d6949'],
    ['#97b87c', 'M23 31 Q16 22 23 15 Q29 24 23 31Z M77 31 Q84 22 77 15 Q71 24 77 31Z M41 25 Q38 14 45 10 Q47 20 41 25Z M59 25 Q62 14 55 10 Q53 20 59 25Z', '#4d6949'],
    ['#fffaf0', petals, '#b9a88f'],
    ['#f2c14e', daisies.map(([x, y]) => circle(x, y, 3.2)).join(' '), '#a3782f'],
  ],
  plaidBowtie: [
    ['#c9566a', 'M50 25 L12 7 Q3 9 3 25 Q3 41 12 43Z M50 25 L88 7 Q97 9 97 25 Q97 41 88 43Z', '#7a3442'],
    ['#e98b9a', 'M18 11h4v29h-4Z M31 16h3v19h-3Z M66 16h3v19h-3Z M78 11h4v29h-4Z M7 20h86v3H7Z M9 29h82v2H9Z'],
    ['#a8445a', 'M41 16 Q50 12 59 16 L59 34 Q50 38 41 34Z', '#7a3442'],
    ['#d8687b', 'M44 19 Q50 17 56 19 L56 23 Q50 21 44 23Z'],
  ],
  partyHat: [
    ['#8fb3d9', 'M29 72 L50 9 L71 72 Q50 79 29 72Z', '#435a74'],
    ['#f3d37a', 'M35 55 L65 55 L67 62 Q50 66 33 62Z M42 33 L58 33 L60 40 Q50 43 40 40Z'],
    ['#f4a2b5', 'M26 70 Q50 79 74 70 L75 77 Q50 87 25 77Z', '#435a74'],
    ['#f7b9c8', circle(50, 8, 7), '#a55a6c'],
    ['#ffffff', circle(45, 50, 1.6) + circle(56, 46, 1.4) + circle(50, 24, 1.3) + circle(60, 68, 1.5) + circle(39, 67, 1.4)],
  ],
  goldCrown: [
    ['#f2c14e', 'M8 52 L14 15 L32 35 L50 7 L68 35 L86 15 L92 52 Q50 60 8 52Z', '#8a6424'],
    ['#ffe39a', 'M18 23 L30 37 L22 37Z M50 16 L57 30 L50 35 L43 30Z M82 23 L78 37 L70 37Z'],
    ['#e0a93a', 'M9 45 Q50 53 91 45 L92 55 Q50 63 8 55Z', '#8a6424'],
    ['#fbe39a', circle(14, 14, 4.2) + circle(50, 6, 4.4) + circle(86, 14, 4.2), '#8a6424'],
    ['#d0546a', circle(50, 50, 4.6), '#7a3442'],
    ['#5b8fc9', circle(29, 49, 3.4) + circle(71, 49, 3.4), '#3c5b80'],
  ],
};
const paths = new Map<AccessoryKind, Path2D[]>();

// 옷장의 견본과 펫에 씌운 장식이 같은 도안을 사용한다.
export function paintAccessory(ctx: CanvasRenderingContext2D, kind: AccessoryKind) {
  const layers = art[kind];
  let shapes = paths.get(kind);
  if (!shapes) {
    shapes = layers.map(([, path]) => new Path2D(path));
    paths.set(kind, shapes);
  }
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.8;
  layers.forEach(([fill, , stroke], i) => {
    const path = shapes[i]!;
    ctx.fillStyle = fill;
    ctx.fill(path);
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(path); }
  });
}

export function drawAccessory(ctx: CanvasRenderingContext2D, piece: PhotoAccessory, size: number, yawScale: number, offsetX: number) {
  ctx.save();
  ctx.translate(size / 2 + offsetX, size / 2);
  ctx.scale(yawScale, 1);
  ctx.translate(size * (piece.x / 100 - .5), size * (piece.y / 100 - .5));
  ctx.rotate(piece.angle * Math.PI / 180);
  const scale = size * piece.width / 10_000;
  ctx.scale(scale, scale);
  ctx.translate(-50, -accessoryCatalog[piece.kind].height / 2);
  paintAccessory(ctx, piece.kind);
  ctx.restore();
}
