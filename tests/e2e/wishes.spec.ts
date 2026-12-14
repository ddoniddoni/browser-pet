import { expect, test } from '@playwright/test';
import { enableCat, withExtension } from './browser';

test('돌봄 탭의 오늘의 소원은 쓰다듬기를 세고 이룬 소원을 알려 준다', async () => {
  await withExtension(async context => {
    const page = context.pages()[0]!;
    await page.goto('http://reading.browser-pet.test:4187/basic');
    const popupUrl = await enableCat(context, page);
    const popup = await context.newPage();
    await popup.goto(popupUrl);
    const card = popup.getByRole('region', { name: '오늘의 소원' });
    await expect(card.getByRole('listitem')).toHaveCount(3);
    const petting = card.getByRole('listitem').filter({ hasText: '쓰다듬어 주기 3번' });
    await expect(petting).toContainText('0/3');
    await expect(card).toContainText('10 XP');
    await popup.getByRole('button', { name: '쓰다듬기', exact: true }).click();
    await expect(petting).toContainText('1/3');
    await expect(popup.locator('.care-feedback')).toHaveText('쓰다듬어 줬어요.');
    // 대기시간 안의 쓰다듬기는 소원에 세지 않는다.
    await popup.getByRole('button', { name: '쓰다듬기', exact: true }).click();
    await expect(popup.locator('.care-feedback')).toContainText('1분에 한 번');
    await expect(petting).toContainText('1/3');
    // 다른 탭을 다녀와도 진행은 저장되어 있다.
    await popup.reload();
    await expect(popup.getByRole('region', { name: '오늘의 소원' }).getByRole('listitem').filter({ hasText: '쓰다듬어 주기 3번' })).toContainText('1/3');
  });
});
