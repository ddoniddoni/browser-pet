import { expect, test } from '@playwright/test';
import { enableCat, withExtension } from './browser';

test('돌봄으로 레벨이 오르면 보상을 알리고, 열리지 않은 방석과 장식은 레벨을 안내한다', async () => {
  await withExtension(async context => {
    const page = context.pages()[0]!;
    await page.goto('http://reading.browser-pet.test:4187/basic');
    const popupUrl = await enableCat(context, page);
    const popup = await context.newPage();
    await popup.goto(popupUrl);
    await expect(popup.locator('.level-badge')).toHaveText('Lv.1');
    await expect(popup.locator('.level-next')).toContainText('다음 보상: 태엽 쥐 놀이');
    await popup.getByRole('button', { name: '먹이 주기', exact: true }).click();
    await expect(popup.locator('.care-feedback')).not.toBeEmpty();
    await popup.getByRole('button', { name: '쓰다듬기', exact: true }).click();
    await expect(popup.locator('.care-feedback')).toContainText('Lv.2 달성! 새 보상: 태엽 쥐 놀이');
    await expect(popup.locator('.level-badge')).toHaveText('Lv.2');
    await popup.getByText('레벨 보상 보기', { exact: true }).click();
    await expect(popup.locator('.reward-ladder li[data-open]')).toHaveCount(1);

    await popup.getByRole('button', { name: '방 꾸미기' }).click();
    const strawberry = popup.getByRole('radio', { name: /딸기 방석/ });
    await expect(strawberry).toBeDisabled();
    await expect(strawberry).toHaveAccessibleDescription('Lv.3에 열려요');
    await expect(popup.getByRole('radio', { name: /살구/ })).toBeEnabled();

    const options = await context.newPage();
    await options.goto(new URL('/options.html', popupUrl).href);
    await options.getByLabel('캐릭터 추가', { exact: false }).setInputFiles('public/icon/128.png');
    await options.getByRole('dialog').getByRole('button', { name: '내 펫으로 등록' }).click();
    await options.getByRole('tab', { name: '옷장' }).click();
    await options.getByRole('combobox', { name: '옷 입힐 친구' }).selectOption({ label: '128' });
    const crown = options.getByRole('button', { name: /데이지 화관/ });
    await expect(crown).toHaveAttribute('aria-disabled', 'true');
    await expect(crown).toContainText('Lv.2에 열려요');
    // Playwright waits on aria-disabled buttons, so force a real click to prove the guard ignores it.
    await crown.click({ force: true });
    await expect(crown).toHaveAttribute('aria-pressed', 'false');
    await options.getByRole('button', { name: '살구 리본', exact: true }).click();
    await expect(options.getByRole('button', { name: '살구 리본', exact: true })).toHaveAttribute('aria-pressed', 'true');
  });
});
