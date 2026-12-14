import { expect, test, type Locator } from '@playwright/test';
import { enableCat, withExtension } from './browser';

declare const chrome: { storage: { local: { get(): Promise<Record<string, unknown>> } } };

const alphaAt = (canvas: Locator, u: number, v: number) => canvas.evaluate((el, [x, y]) => {
  const surface = el as HTMLCanvasElement;
  return surface.getContext('2d')!.getImageData(Math.floor(x! * surface.width), Math.floor(y! * surface.height), 1, 1).data[3];
}, [u, v]);

test('이미지 펫의 닫힌 배경을 눌러 지우고 여백을 잘라 저장한다', async () => {
  await withExtension(async context => {
    const tab = context.pages()[0]!;
    await tab.goto('http://reading.browser-pet.test:4187/basic');
    const popupUrl = await enableCat(context, tab);
    const options = await context.newPage();
    await options.goto(new URL('/options.html', popupUrl).href);
    // 흰 배경의 왼쪽 위에 치우친 빨간 고리. 고리 안쪽은 자동 제거가 닿지 않는 흰색이다.
    const png = await options.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 200;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 200, 200);
      ctx.fillStyle = '#c81e1e'; ctx.fillRect(40, 40, 80, 80);
      ctx.fillStyle = '#fff'; ctx.fillRect(65, 65, 30, 30);
      return canvas.toDataURL('image/png').split(',')[1]!;
    });
    await options.getByLabel('캐릭터 추가', { exact: false }).setInputFiles({ name: '고리.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    const dialog = options.getByRole('dialog');
    await expect(dialog.getByLabel('여백을 잘라 크게 보기')).toBeChecked();
    await dialog.getByText('남은 배경 직접 지우기', { exact: true }).click();
    const touchUp = dialog.getByRole('application');
    await expect(touchUp).toBeVisible();
    await expect.poll(() => alphaAt(touchUp, 0.05, 0.05)).toBe(0);
    expect(await alphaAt(touchUp, 0.36, 0.44)).toBe(255);

    // 누른 자리에는 표시가 그려지므로 같은 구멍의 다른 픽셀로 확인한다.
    const box = (await touchUp.boundingBox())!;
    await touchUp.click({ position: { x: box.width * 0.4, y: box.height * 0.4 } });
    await expect(dialog.getByText('1 / 8', { exact: true })).toBeVisible();
    await expect.poll(() => alphaAt(touchUp, 0.36, 0.44)).toBe(0);
    await dialog.getByRole('button', { name: '마지막 자리 취소' }).click();
    await expect.poll(() => alphaAt(touchUp, 0.36, 0.44)).toBe(255);
    // 키보드로도 같은 자리를 지운다. 십자 표시는 마지막으로 누른 자리에 있다.
    await touchUp.focus();
    await touchUp.press('Enter');
    await expect(dialog.getByText('1 / 8', { exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: '내 펫으로 등록' }).click();
    await expect(dialog).toBeHidden();

    const looks = await options.evaluate(async () => {
      const state = Object.values(await chrome.storage.local.get())[0] as { imagePets: Record<string, { look: unknown }> };
      return Object.values(state.imagePets).map(pet => pet.look);
    });
    expect(looks).toEqual([{ cutout: true, relief: false, trim: true, erase: [[expect.closeTo(0.4, 1), expect.closeTo(0.4, 1)]] }]);
    // 목록의 얼굴 카드는 웹페이지와 같은 그리기 코드를 쓴다. 고리가 칸을 채우고 가운데는 비어 있어야 한다.
    const portrait = options.locator('.pet-tile-grid canvas').first();
    await expect.poll(() => alphaAt(portrait, 0.5, 0.5)).toBe(0);
    await expect.poll(() => alphaAt(portrait, 0.5, 0.16)).toBe(255);
    await expect.poll(() => alphaAt(portrait, 0.1, 0.5)).toBe(255);
    expect(await alphaAt(portrait, 0.02, 0.5)).toBe(0);
  });
});
