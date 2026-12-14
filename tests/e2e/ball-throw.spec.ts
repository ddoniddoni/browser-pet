import { expect, test } from '@playwright/test';
import { enableCat, withExtension } from './browser';

type Play = { tx?: number; ty?: number; at: number };
declare const chrome: { storage: { local: { get(key: string): Promise<Record<string, { scene?: { play?: Play } }>> } } };

test('메뉴에서 공을 꺼내 마우스로 끌어 던지면 그 방향으로 날아가고, Esc로 내려놓거나 키보드로 바로 던진다', async () => {
  test.setTimeout(60_000);
  await withExtension(async context => {
    const page = context.pages()[0]!;
    await page.setViewportSize({ width: 900, height: 600 });
    await page.goto('http://127.0.0.1:4187/basic');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const popupUrl = await enableCat(context, page);
    const trigger = page.getByRole('button', { name: '누룽 메뉴' });
    const menu = page.getByRole('group', { name: '누룽', exact: true });
    const actor = page.locator('browser-pet-overlay [data-action]');
    const aim = page.getByRole('button', { name: /공을 끌어서 던지세요/ });
    const options = await context.newPage();
    await options.goto(new URL('/options.html', popupUrl).href);
    const play = () => options.evaluate(async () => (await chrome.storage.local.get('browserPet.state'))['browserPet.state']!.scene?.play);
    await page.bringToFront();

    // 마우스로 누르면 공을 내려놓고 기다린다. Esc로 내려놓으면 던지지 않는다.
    await trigger.focus();
    await trigger.press('Enter');
    await menu.getByRole('button', { name: '공 던지기' }).click();
    await expect(menu).toBeHidden();
    await expect(aim).toBeFocused();
    await expect(actor).not.toHaveAttribute('data-action', 'WALK');
    await page.keyboard.press('Escape');
    await expect(aim).toHaveCount(0);
    await expect(trigger).toBeFocused();
    expect(await play()).toBeUndefined();

    // 왼쪽 위로 휙 끌어 놓으면 그쪽에 떨어질 자리를 저장하고 펫이 쫓아간다.
    await trigger.press('Enter');
    await menu.getByRole('button', { name: '공 던지기' }).click();
    const box = (await aim.boundingBox())!;
    const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x - 120, from.y - 90, { steps: 3 });
    await page.mouse.move(from.x - 240, from.y - 180, { steps: 3 });
    await page.mouse.up();
    await expect(aim).toHaveCount(0);
    await expect(page.locator('browser-pet-overlay .pet-ball')).toBeVisible();
    await expect.poll(async () => (await play())?.tx).toBeLessThan(from.x / 900);
    const thrown = (await play())!;
    expect(thrown.ty).toBeLessThan(from.y / 600);
    await expect(actor).toHaveAttribute('data-action', /WALK|PLAY_LOOK/);
    await expect(page.locator('browser-pet-overlay .pet-ball')).toBeHidden({ timeout: 10_000 });

    // 키보드로 누르면 공을 내려놓지 않고 바로 던진다.
    await trigger.focus();
    await trigger.press('Enter');
    await menu.getByRole('button', { name: '공 던지기' }).press('Enter');
    await expect(aim).toHaveCount(0);
    await expect.poll(async () => (await play())?.at).toBeGreaterThan(thrown.at);
    expect((await play())?.tx).toBeUndefined();
  });
});
