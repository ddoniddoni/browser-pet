import { expect, test } from '@playwright/test';
import { enableCat, withExtension } from './browser';

type Stored = { revision: number; newYear?: unknown; hats?: unknown };
declare const chrome: { storage: { local: {
  get(key: string): Promise<Record<string, Stored>>; set(items: Record<string, Stored>): Promise<void>;
} } };

test('새해 주간 밤에는 팝업에 복주머니와 불꽃이 보이고, 연 복주머니의 덕담과 한정 모자를 보여 준다', async () => {
  await withExtension(async context => {
    const page = context.pages()[0]!;
    await page.goto('http://reading.browser-pet.test:4187/basic');
    const popupUrl = await enableCat(context, page);
    const popup = await context.newPage();
    // 팝업의 시계만 12월 31일 밤으로 맞춘다. 저장은 Background가 하므로 연 결과는 저장본으로 넣는다.
    await popup.clock.setFixedTime(new Date(2026, 11, 31, 22, 0));
    await popup.goto(popupUrl);
    const card = popup.getByRole('region', { name: /새해 복주머니/ });
    await expect(card).toContainText('12월 29일부터 1월 4일까지 하루에 한 번 열 수 있어요.');
    await expect(card.getByRole('button', { name: '복주머니 열기' })).toBeVisible();
    await expect(card).toContainText('첫째와 셋째 복주머니에는 새해 한정 모자가 들어 있어요.');
    await expect(popup.locator('.room-sky')).toHaveAttribute('data-drift', 'firework');

    await popup.evaluate(async () => {
      const key = 'browserPet.state';
      const value = (await chrome.storage.local.get(key))[key]!;
      value.newYear = { season: 2027, days: ['2026-12-31'] };
      value.hats = { tickets: 2, spares: 0, owned: { sunrise: 1 } };
      value.revision += 1;
      await chrome.storage.local.set({ [key]: value });
    });
    await expect(card).toContainText('올해 1/7');
    await expect(card).toContainText('덕담');
    await expect(card).toContainText('새해 한정 모자도 들어 있었어요: 해돋이 머리띠.');
    await expect(card).toContainText('내일 또 열 수 있어요.');
    await expect(card.getByRole('button', { name: '복주머니 열기' })).toHaveCount(0);

    await popup.getByRole('tab', { name: '모자', exact: true }).click();
    const hats = popup.getByRole('tabpanel', { name: '모자' });
    await expect(hats.getByRole('button', { name: /해돋이 머리띠/ })).toBeVisible();
    await expect(hats.getByRole('listitem', { name: '새해 복주머니에서만 나오는 모자' })).toHaveCount(1);
  });
});

test('새해 주간이 아니면 복주머니 카드가 없다', async () => {
  await withExtension(async context => {
    const page = context.pages()[0]!;
    await page.goto('http://reading.browser-pet.test:4187/basic');
    const popupUrl = await enableCat(context, page);
    const popup = await context.newPage();
    await popup.clock.setFixedTime(new Date(2026, 11, 15, 12, 0));
    await popup.goto(popupUrl);
    await expect(popup.getByRole('region', { name: '다락방 일기' })).toBeVisible();
    await expect(popup.getByRole('region', { name: /새해 복주머니/ })).toHaveCount(0);
  });
});
