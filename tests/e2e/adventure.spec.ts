import { expect, test } from '@playwright/test';
import { enableCat, withExtension } from './browser';

type Stored = { pet: { speciesId: string }; revision: number; adventure?: unknown };
declare const chrome: { storage: { local: {
  get(key: string): Promise<Record<string, Stored>>; set(items: Record<string, Stored>): Promise<void>;
} } };

test('친구를 모험에 보냈다 불러오고, 돌아온 친구의 기념품을 선반에 올린다', async () => {
  test.setTimeout(60_000);
  await withExtension(async context => {
    const page = context.pages()[0]!;
    await page.goto('http://reading.browser-pet.test:4187/basic');
    const popupUrl = await enableCat(context, page);
    const popup = await context.newPage();
    await popup.goto(popupUrl);
    await popup.getByRole('tab', { name: '모험' }).click();
    const panel = popup.getByRole('tabpanel', { name: '모험' });
    await expect(panel.getByRole('heading', { name: '기념품 선반 0/8' })).toBeVisible();
    await panel.getByRole('button', { name: /30분 산책/ }).click();
    await expect(panel).toContainText('모험 중이에요');
    await expect(panel).toContainText('돌아와요.');
    // 떠날 때 웹페이지의 친구가 인사한다.
    await page.bringToFront();
    await expect(page.locator('browser-pet-overlay .pet-speech')).toHaveText('모험 다녀올게!');
    await popup.bringToFront();
    await panel.getByRole('button', { name: '일찍 불러오기' }).click();
    await expect(panel.getByRole('button', { name: /8시간 여행/ })).toBeVisible();

    // 30분을 기다릴 수 없으므로, 이 임시 프로필에서만 이미 돌아온 모험을 넣는다.
    await popup.evaluate(async () => {
      const key = 'browserPet.state';
      const value = (await chrome.storage.local.get(key))[key]!;
      const endsAt = Date.now() - 1000;
      value.adventure = { id: value.pet.speciesId, trip: 'short', place: 'seaside', startedAt: endsAt - 30 * 60_000, endsAt };
      value.revision += 1;
      await chrome.storage.local.set({ [key]: value });
    });
    await expect(panel.getByRole('heading', { name: '돌아왔어요!' })).toBeVisible();
    await expect(panel).toContainText('바닷가에 다녀왔대요.');
    await page.bringToFront();
    await expect(page.locator('browser-pet-overlay .pet-speech')).toHaveText('다녀왔어! 팝업에서 기념품 받아 줘.');
    await popup.bringToFront();
    await panel.getByRole('button', { name: '기념품 받기' }).click();
    await expect(panel.locator('.adventure-feedback')).toContainText('선반에 올려 두었어요: 분홍 조개껍데기 경험치 +3!');
    await expect(panel.getByRole('heading', { name: '기념품 선반 1/8' })).toBeVisible();
    await expect(panel.getByRole('listitem').filter({ hasText: '분홍 조개껍데기' })).toHaveAttribute('data-found', 'true');
  });
});
