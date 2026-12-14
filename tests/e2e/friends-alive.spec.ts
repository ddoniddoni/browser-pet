import { expect, test, type Page } from '@playwright/test';
import { enableCat, withExtension } from './browser';

declare const chrome: { storage: { local: { get(): Promise<Record<string, unknown>> } } };
type Stored = { imagePets: Record<string, { name: string; look?: unknown; companion: { settings: { sizePx: number } } }> };
const pets = (page: Page) => page.evaluate(async () => Object.values((Object.values(await chrome.storage.local.get())[0] as Stored).imagePets));

test('첫 만남 안내가 누르기, 옮기기, 마무리 순서로 이어진다', async () => {
  await withExtension(async context => {
    const page = context.pages()[0]!;
    await page.goto('http://reading.browser-pet.test:4187/basic');
    await enableCat(context, page);
    const bubble = page.locator('browser-pet-overlay .pet-speech');
    await expect(bubble).toHaveText('반가워! 나를 한 번 눌러 볼래?');
    const trigger = page.getByRole('button', { name: '누룽 메뉴' });
    await trigger.click();
    await expect(page.getByRole('group', { name: '누룽', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(bubble).toHaveText('이번엔 나를 꾹 잡아서 옮겨 봐.');
    const box = (await trigger.boundingBox())!;
    await page.mouse.move(box.x + 8, box.y + 8);
    await page.mouse.down();
    await page.mouse.move(200, 140, { steps: 4 });
    await page.mouse.up();
    await expect(page.locator('browser-pet-overlay [data-action]').first()).toHaveAttribute('data-action', 'PINNED');
    await expect(bubble).toHaveText('여기서 기다릴게. 메뉴에서 산책 다시 시작을 누르면 또 걸을게.');
  });
});

test('사진 친구의 눈을 찍고 친구 카드로 내보낸 뒤 다시 가져온다', async () => {
  await withExtension(async context => {
    const page = context.pages()[0]!;
    await page.goto('http://reading.browser-pet.test:4187/basic');
    const popupUrl = await enableCat(context, page);
    const options = await context.newPage();
    await options.goto(new URL('/options.html', popupUrl).href);
    await options.getByLabel('캐릭터 추가', { exact: false }).setInputFiles('public/icon/128.png');
    const dialog = options.getByRole('dialog');
    await dialog.getByText('눈 깜빡이기', { exact: true }).click();
    const eyes = dialog.getByRole('application', { name: /눈 위치 고르기/ });
    const box = (await eyes.boundingBox())!;
    await eyes.click({ position: { x: box.width * 0.4, y: box.height * 0.35 } });
    await eyes.click({ position: { x: box.width * 0.6, y: box.height * 0.35 } });
    await eyes.click({ position: { x: box.width * 0.5, y: box.height * 0.8 } });
    await expect(dialog.getByText('2 / 2', { exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: '내 펫으로 등록' }).click();
    await expect(dialog).toBeHidden();
    const [first] = await pets(options);
    expect(first!.look).toMatchObject({ eyes: [[expect.closeTo(0.4, 1), expect.closeTo(0.35, 1)], [expect.closeTo(0.6, 1), expect.closeTo(0.35, 1)]] });

    // 크기를 바꾼 뒤 카드를 저장한다. 내려받기 대신 만들어진 파일을 페이지에서 가로챈다.
    const edit = options.getByRole('button', { name: '128 설정', exact: true });
    await edit.click();
    const editor = options.getByRole('dialog');
    await editor.getByRole('combobox', { name: '크기' }).selectOption({ label: '보통' });
    await editor.getByRole('button', { name: '모습 적용' }).click();
    await expect(editor).toBeHidden();
    await options.evaluate(() => {
      const make = URL.createObjectURL.bind(URL);
      (window as unknown as { cards: Blob[] }).cards = [];
      URL.createObjectURL = (blob: Blob | MediaSource) => { (window as unknown as { cards: Blob[] }).cards.push(blob as Blob); return make(blob); };
      HTMLAnchorElement.prototype.click = function () { /* 내려받기 창을 열지 않는다. */ };
    });
    await edit.click();
    const reopened = options.getByRole('dialog');
    await reopened.getByRole('button', { name: '친구 카드 저장' }).click();
    await expect(reopened.getByText('친구 카드를 저장했어요.', { exact: false })).toBeVisible();
    const bytes = await options.evaluate(async () => {
      const blob = (window as unknown as { cards: Blob[] }).cards.at(-1)!;
      return Array.from(new Uint8Array(await blob.arrayBuffer()));
    });
    expect(bytes.slice(1, 4)).toEqual([80, 78, 71]);
    await reopened.getByRole('button', { name: '취소' }).first().click();
    await expect(reopened).toBeHidden();

    await options.getByLabel('캐릭터 추가', { exact: false }).setInputFiles({ name: '받은 카드.png', mimeType: 'image/png', buffer: Buffer.from(bytes) });
    const imported = options.getByRole('dialog');
    await expect(imported.getByText('친구 카드에서 이름, 모습과 걸음새를 불러왔어요.', { exact: false })).toBeVisible();
    await expect(imported.getByRole('textbox', { name: '이름' })).toHaveValue('128');
    await imported.getByRole('button', { name: '내 펫으로 등록' }).click();
    await expect(imported).toBeHidden();
    await expect.poll(async () => (await pets(options)).length).toBe(2);
    const [, copy] = await pets(options);
    expect(copy).toMatchObject({ name: '128', look: first!.look, companion: { settings: { sizePx: 64 } } });
  });
});

test('팝업 수첩 탭은 방향키로 넘기고 크리스마스 밤에는 다락방 창밖이 바뀐다', async () => {
  await withExtension(async context => {
    const page = context.pages()[0]!;
    await page.goto('http://reading.browser-pet.test:4187/basic');
    const popupUrl = await enableCat(context, page);
    const popup = await context.newPage();
    await popup.clock.setFixedTime(new Date(2026, 11, 25, 22, 0));
    await popup.goto(popupUrl);
    await expect(popup.locator('.room-location')).toHaveText('크리스마스 다락방');
    await expect(popup.locator('.room-scene')).toHaveAttribute('data-part', 'night');
    await expect(popup.locator('.room-sky')).toHaveAttribute('data-drift', 'snow');
    const care = popup.getByRole('tab', { name: '돌봄', exact: true });
    await expect(care).toHaveAttribute('aria-selected', 'true');
    await expect(popup.getByRole('button', { name: '먹이 주기', exact: true })).toBeVisible();
    await care.focus();
    await care.press('ArrowRight');
    await expect(popup.getByRole('tab', { name: '모험', exact: true })).toBeFocused();
    await expect(popup.getByRole('heading', { name: /기념품 선반/ })).toBeVisible();
    await popup.keyboard.press('ArrowRight');
    await expect(popup.getByRole('tab', { name: '모자', exact: true })).toBeFocused();
    await expect(popup.getByRole('heading', { name: /모은 모자/ })).toBeVisible();
    await popup.keyboard.press('ArrowRight');
    await expect(popup.getByRole('tab', { name: '산책길', exact: true })).toBeFocused();
    await expect(popup.getByRole('application', { name: '산책길 도화지' })).toBeVisible();
    await expect(popup.getByRole('button', { name: '먹이 주기', exact: true })).toBeHidden();
    await popup.keyboard.press('End');
    await expect(popup.getByRole('tab', { name: '친구', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(popup.getByRole('button', { name: '누룽 설정', exact: true })).toBeVisible();
  });
});
