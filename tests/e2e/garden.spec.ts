import { expect, test } from '@playwright/test';
import { enableCat, withExtension } from './browser';

type Stored = { revision: number; garden?: { pot?: { kind: string; plantedAt: number; watered: string[] } } };
declare const chrome: { storage: { local: {
  get(key: string): Promise<Record<string, Stored>>; set(items: Record<string, Stored>): Promise<void>;
} } };

test('창가 화분에 씨앗을 심고 물을 준 뒤, 다 핀 꽃을 거둔다', async () => {
  await withExtension(async context => {
    const page = context.pages()[0]!;
    await page.goto('http://reading.browser-pet.test:4187/basic');
    const popupUrl = await enableCat(context, page);
    const popup = await context.newPage();
    await popup.goto(popupUrl);
    await expect(popup.locator('.room-pot')).toHaveCount(0);
    await popup.getByRole('button', { name: '화분', exact: true }).click();
    const garden = popup.getByRole('region', { name: '창가 화분' });
    await expect(garden).toContainText('창가 화분이 비어 있어요.');
    await expect(garden.getByRole('button', { name: /딸기/ })).toBeDisabled();
    await expect(garden).toContainText('1번 거두면 열려요');
    await garden.getByRole('button', { name: /데이지/ }).click();

    await expect(garden).toContainText('씨앗이 흙 속에서 잠자고 있어요.');
    await expect(popup.locator('.room-pot')).toHaveCount(1);
    // 오늘 물을 주지 않았다는 점이 화분 버튼에 붙는다.
    await expect(popup.getByRole('button', { name: '화분, 오늘 아직 물을 주지 않았어요' })).toBeVisible();
    await garden.getByRole('button', { name: '물 주기' }).click();
    await expect(garden.getByRole('button', { name: '오늘은 물을 줬어요' })).toBeDisabled();
    await expect(garden).toContainText('새싹이 고개를 내밀었어요.');
    await expect(popup.getByRole('button', { name: '화분', exact: true })).toBeVisible();

    // 사흘을 기다릴 수 없으므로 심은 시각을 앞당긴 저장본을 넣는다.
    await popup.evaluate(async () => {
      const key = 'browserPet.state';
      const value = (await chrome.storage.local.get(key))[key]!;
      value.garden!.pot!.plantedAt -= 3 * 86_400_000;
      value.revision += 1;
      await chrome.storage.local.set({ [key]: value });
    });
    await expect(garden).toContainText('활짝 피었어요!');
    await garden.getByRole('button', { name: '거두기' }).click();
    await expect(garden).toContainText('데이지 수확! 모자 뽑기권 1장을 받았어요.');
    await expect(garden).toContainText('말린 꽃 상자: 데이지 ×1');
    await expect(garden.getByRole('button', { name: /딸기/ })).toBeEnabled();
    await expect(popup.locator('.room-pot')).toHaveCount(0);
    const diary = popup.getByRole('region', { name: '다락방 일기' });
    await expect(diary).toContainText('화분 수확: 데이지!');
    await expect(diary).toContainText('화분에 물을 줬다.');
  });
});
