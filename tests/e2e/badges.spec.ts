import { expect, test } from '@playwright/test';
import { enableCat, withExtension } from './browser';

type Stored = { revision: number; diary?: { day: string; wishes?: number }[] };
declare const chrome: { storage: { local: {
  get(key: string): Promise<Record<string, Stored>>; set(items: Record<string, Stored>): Promise<void>;
} } };

test('페이지에서 처음 쓰다듬으면 배지를 받고, 팝업 앨범 탭의 배지판에서 받은 날과 진행도를 본다', async () => {
  await withExtension(async context => {
    const page = context.pages()[0]!;
    await page.setViewportSize({ width: 900, height: 600 });
    await page.goto('http://127.0.0.1:4187/basic');
    const popupUrl = await enableCat(context, page);
    const trigger = page.getByRole('button', { name: '누룽 메뉴' });
    const menu = page.getByRole('group', { name: '누룽', exact: true });
    await trigger.focus();
    await trigger.press('Enter');
    await menu.getByRole('button', { name: '쓰다듬기' }).click();
    await expect(menu.getByRole('status')).toContainText('새 배지: 첫 쓰다듬기!');

    const popup = await context.newPage();
    await popup.goto(popupUrl);
    await popup.getByRole('tab', { name: '앨범' }).click();
    const board = popup.getByRole('region', { name: '배지' });
    await expect(board).toContainText('모은 배지 1 / 18');
    const first = board.locator('[data-badge=firstPet]');
    await expect(first).toHaveAttribute('data-earned', 'true');
    await expect(first).toContainText('새로');
    await expect(first).toContainText('받음');
    await expect(board.locator('[data-badge=petMaster]')).toContainText('1 / 100');
    await expect(board.locator('[data-badge=petMaster]')).toHaveAttribute('data-earned', 'false');
    // 받은 배지가 앞에 온다.
    await expect(board.getByRole('listitem').first()).toHaveAttribute('data-badge', 'firstPet');

    // 팝업이 열린 동안 받은 배지는 어느 탭에서든 알림으로 뜬다. 일기 일곱 장을 채운 저장본으로 바로 확인한다.
    await expect(popup.locator('.badge-news')).toHaveCount(0);
    await popup.evaluate(async () => {
      const key = 'browserPet.state';
      const value = (await chrome.storage.local.get(key))[key]!;
      value.diary = [...Array.from({ length: 7 }, (_, i) => ({ day: `2026-11-0${i + 1}`, wishes: 1 })), ...value.diary ?? []];
      value.revision += 1;
      await chrome.storage.local.set({ [key]: value });
    });
    await expect(board.locator('[data-badge=diarist]')).toContainText('7 / 7');
    await popup.getByRole('tab', { name: '돌봄' }).click();
    await popup.getByRole('button', { name: '먹이 주기', exact: true }).click();
    const news = popup.getByRole('status').filter({ hasText: '새 배지' });
    await expect(news.locator('p')).toHaveText('새 배지: 일기 한 주!');
    await news.getByRole('button', { name: '배지 알림 닫기' }).click();
    await expect(popup.locator('.badge-news')).toHaveCount(0);
    await popup.getByRole('tab', { name: '앨범' }).click();
    await expect(popup.getByRole('region', { name: '배지' })).toContainText('모은 배지 2 / 18');
  });
});
