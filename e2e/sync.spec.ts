import { expect, test } from '@playwright/test';
import { card, createNoteViaApi, createNoteViaUi, openApp, resetNotes } from './helpers';

test.beforeEach(async ({ request }) => {
  await resetNotes(request);
});

/**
 * The lab's real-time scenario, step by step, with two real browser tabs
 * (two independent contexts, so nothing is shared except the server).
 */
test('two tabs stay in sync: create in A, edit in B, delete in A', async ({ browser }) => {
  const tabA = await (await browser.newContext()).newPage();
  const tabB = await (await browser.newContext()).newPage();
  await openApp(tabA);
  await openApp(tabB);

  // 3-4. Create in Tab A -> appears in Tab B without a refresh
  await createNoteViaUi(tabA, { title: 'Synced note', content: 'from tab A', tags: ['live'] });
  await expect(card(tabB, 'Synced note')).toBeVisible();
  await expect(card(tabB, 'Synced note')).toContainText('from tab A');
  await expect(tabB.getByText('“Synced note” was added in another tab')).toBeVisible();
  // ...and Tab A shows it exactly once (no duplicate from the socket echo)
  await expect(card(tabA, 'Synced note')).toHaveCount(1);

  // 5-6. Edit in Tab B -> Tab A updates
  await card(tabB, 'Synced note').click();
  const editor = tabB.getByRole('dialog');
  await editor.getByLabel('Content (Markdown)').fill('edited in tab B');
  await editor.getByRole('button', { name: 'Save changes' }).click();
  await expect(card(tabA, 'Synced note')).toContainText('edited in tab B');

  // 7-8. Delete in Tab A -> disappears from Tab B
  await card(tabA, 'Synced note').hover();
  await tabA.getByRole('button', { name: 'Delete Synced note' }).click();
  await tabA.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(card(tabB, 'Synced note')).toHaveCount(0);
  await expect(tabB.getByText('“Synced note” was deleted in another tab')).toBeVisible();
});

test('pinning in one tab reorders the other', async ({ browser, request }) => {
  await createNoteViaApi(request, { title: 'Alpha' });
  await createNoteViaApi(request, { title: 'Beta' });
  const tabA = await (await browser.newContext()).newPage();
  const tabB = await (await browser.newContext()).newPage();
  await openApp(tabA);
  await openApp(tabB);

  await card(tabA, 'Alpha').hover();
  await tabA.getByRole('button', { name: 'Pin Alpha' }).click();
  await expect(tabB.getByRole('article').first()).toHaveAccessibleName('Open note: Alpha');
  await expect(tabB.getByRole('button', { name: 'Unpin Alpha' })).toBeVisible();
});

test('an editor open in one tab closes when the note is deleted elsewhere', async ({ page, request }) => {
  const note = await createNoteViaApi(request, { title: 'Being edited' });
  await openApp(page);
  await card(page, 'Being edited').click();
  await expect(page.getByRole('dialog')).toBeVisible();

  await request.delete(`/notes/${note.id}`);
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByText('The note you were editing was deleted in another tab.')).toBeVisible();
});

test('a tab that was offline catches up after reconnecting', async ({ browser, request }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await openApp(page);

  await context.setOffline(true);
  await expect(page.getByRole('status').filter({ hasText: /Offline|Connecting/ }).first()).toBeAttached({ timeout: 15_000 });

  // Changes happen while this tab can't hear them.
  await createNoteViaApi(request, { title: 'Made while offline' });

  await context.setOffline(false);
  await expect(page.getByRole('status').filter({ hasText: 'Live sync on' }).first()).toBeAttached({ timeout: 15_000 });
  await expect(card(page, 'Made while offline')).toBeVisible();
});
