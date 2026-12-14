import { expect, test } from '@playwright/test';
import { card, createNoteViaApi, openApp, resetNotes } from './helpers';

test.beforeEach(async ({ request }) => {
  await resetNotes(request);
  await createNoteViaApi(request, {
    title: 'A very long note title that should wrap nicely on a small phone screen without overflowing',
    content: 'Averyveryveryverylongunbrokenwordthatcouldcauseoverflowifnothandledcorrectly '.repeat(3),
    tags: ['mobile', 'responsive', 'a-rather-long-tag-name'],
  });
  await createNoteViaApi(request, { title: 'Short', pinned: true });
});

test('mobile layout has no horizontal overflow and touch-friendly controls', async ({ page }) => {
  await openApp(page);
  await expect(card(page, 'Short')).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  // Sidebar is hidden behind a menu button on small screens
  await expect(page.getByRole('button', { name: 'All notes' })).not.toBeInViewport();
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByRole('button', { name: 'All notes' })).toBeInViewport();
  await page.getByRole('button', { name: 'Close menu' }).click();

  // Card actions are visible without hover on touch devices, and at least 36px
  const pin = page.getByRole('button', { name: 'Unpin Short' });
  await expect(pin).toBeVisible();
  const box = await pin.boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(36);
  expect(box!.height).toBeGreaterThanOrEqual(36);
});

test('editor is full-screen and usable on mobile', async ({ page }) => {
  await openApp(page);
  await page.getByRole('main').getByRole('button', { name: 'New note' }).click();
  const dialog = page.getByRole('dialog');
  const viewport = page.viewportSize()!;
  // poll: the dialog scales in over ~200ms
  await expect.poll(async () => Math.round((await dialog.boundingBox())!.width)).toBe(viewport.width);

  await dialog.getByLabel('Title').fill('From my phone');
  await dialog.getByRole('button', { name: 'Create note' }).click();
  await expect(card(page, 'From my phone')).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
