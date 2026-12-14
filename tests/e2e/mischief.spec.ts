import { expect, test } from '@playwright/test';
import { enableCat, withExtension } from './browser';

type Stored = { pet: { createdAt: number }; revision: number };
declare const chrome: { storage: { local: {
  get(key: string): Promise<Record<string, Stored>>; set(items: Record<string, Stored>): Promise<void>;
} } };

test('장난 모드를 켜면 걸어간 자리에 발자국이 남고, 쪽지 차례에는 치울 수 있는 쪽지를 두고 간다', async () => {
  await withExtension(async context => {
    const page = context.pages()[0]!;
    await page.goto('http://reading.browser-pet.test:4187/basic');
    const popupUrl = await enableCat(context, page);
    const options = await context.newPage();
    await options.goto(new URL('/options.html', popupUrl).href);
    await options.getByRole('tab', { name: '모습과 행동' }).click();
    const mode = options.getByRole('group', { name: '장난 모드' });
    await expect(mode.getByRole('radio', { name: '끄기' })).toBeChecked();
    // 쪽지 차례는 펫 생성 3분 뒤에 열린다. 이 테스트의 임시 프로필에서만 생성 시각을 앞당긴다.
    await options.evaluate(async () => {
      const key = 'browserPet.state';
      const value = (await chrome.storage.local.get(key))[key]!;
      value.pet.createdAt = Date.now() - 185_000;
      value.revision += 1;
      await chrome.storage.local.set({ [key]: value });
    });
    await mode.getByRole('radio', { name: '켜기' }).click();
    await expect(mode.getByRole('radio', { name: '켜기' })).toBeChecked();

    await page.bringToFront();
    const overlay = page.locator('browser-pet-overlay');
    await expect(overlay.locator('.pet-paw').first()).toBeAttached({ timeout: 10_000 });
    const note = overlay.getByRole('note');
    await expect(note).toBeVisible({ timeout: 10_000 });
    await expect(note).not.toBeEmpty();
    await note.getByRole('button', { name: '쪽지 치우기' }).click();
    await expect(note).toHaveCount(0);
    // 원래 페이지의 본문에는 아무것도 더하지 않는다.
    expect(await page.evaluate(() => document.body.querySelectorAll('.pet-paw, .pet-note').length)).toBe(0);

    await options.bringToFront();
    await mode.getByRole('radio', { name: '끄기' }).click();
    await page.bringToFront();
    await expect(overlay.locator('.pet-paw')).toHaveCount(0);
  });
});
