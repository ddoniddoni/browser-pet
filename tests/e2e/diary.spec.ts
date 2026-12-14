import { expect, test } from '@playwright/test';
import { enableCat, withExtension } from './browser';

type Stored = { pet: { speciesId: string; name: string }; revision: number; diary?: unknown[] };
declare const chrome: { storage: { local: {
  get(key: string): Promise<Record<string, Stored>>; set(items: Record<string, Stored>): Promise<void>;
} } };

test('돌봄 탭의 다락방 일기는 오늘 한 일을 적고 지난 장을 넘겨 볼 수 있다', async () => {
  await withExtension(async context => {
    const page = context.pages()[0]!;
    await page.goto('http://reading.browser-pet.test:4187/basic');
    const popupUrl = await enableCat(context, page);
    const popup = await context.newPage();
    await popup.goto(popupUrl);
    const diary = popup.getByRole('region', { name: '다락방 일기' });
    await expect(diary).toContainText('오늘 장은 아직 비어 있어요.');
    await expect(diary.getByRole('button', { name: '이전 장' })).toBeDisabled();

    await popup.getByRole('button', { name: '쓰다듬기', exact: true }).click();
    await expect(diary).toContainText('쓰다듬기를 1번 받았다.');
    await expect(diary.getByRole('img', { name: '그날의 도장: 포근' })).toBeVisible();
    await expect(diary).toContainText('조용하고 포근한 하루였다.');

    // 어제 장은 임시 프로필 저장본에 넣어 만든다.
    await popup.evaluate(async () => {
      const key = 'browserPet.state';
      const value = (await chrome.storage.local.get(key))[key]!;
      const date = new Date(); date.setDate(date.getDate() - 1);
      const day = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
      value.diary = [{ day, hats: ['crown'], wishes: 3 }, ...(value.diary ?? [])];
      value.revision += 1;
      await chrome.storage.local.set({ [key]: value });
    });
    await diary.getByRole('button', { name: '이전 장' }).click();
    await expect(diary).toContainText('모자 상자를 열었더니 황금 왕관!');
    await expect(diary).toContainText('오늘의 소원을 모두 들어주었다. 연속 3일째.');
    await expect(diary.getByRole('button', { name: '다음 장' })).toBeEnabled();
    await diary.getByRole('button', { name: '다음 장' }).click();
    await expect(diary).toContainText('오늘');
    await expect(diary).toContainText('쓰다듬기를 1번 받았다.');
  });
});
