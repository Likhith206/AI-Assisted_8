import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { card, createNoteViaApi, createNoteViaUi, openApp, resetNotes } from './helpers';

test.beforeEach(async ({ request }) => {
  await resetNotes(request);
});

test('creates a note with multiple tags, persists it across a reload', async ({ page }) => {
  await openApp(page);
  await expect(page.getByText('Your nest is empty')).toBeVisible();

  await createNoteViaUi(page, { title: 'Persistent note', content: 'Hello **world**', tags: ['Work', 'ideas'] });
  const note = card(page, 'Persistent note');
  await expect(note).toBeVisible();
  await expect(note.getByRole('button', { name: '#work' })).toBeVisible();
  await expect(note.getByRole('button', { name: '#ideas' })).toBeVisible();
  await expect(page.getByText('Note created')).toBeVisible();

  await page.reload();
  await expect(card(page, 'Persistent note')).toBeVisible();
  await expect(card(page, 'Persistent note')).toContainText('Hello world');
});

test('refuses to create a note without a title', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: 'New note' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Content (Markdown)').fill('No title here');
  await dialog.getByRole('button', { name: 'Create note' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Please give your note a title.');
  await expect(dialog).toBeVisible();
});

test('edits an existing note and preserves its creation date', async ({ page, request }) => {
  const created = await createNoteViaApi(request, { title: 'Draft', content: 'v1' });
  await openApp(page);

  await card(page, 'Draft').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Title').fill('Final version');
  await dialog.getByLabel('Content (Markdown)').fill('v2');
  await dialog.getByRole('button', { name: 'Save changes' }).click();

  await expect(card(page, 'Final version')).toContainText('v2');
  const saved = await (await request.get(`/notes/${created.id}`)).json();
  const original = created as unknown as { createdAt: string };
  expect(saved.createdAt).toBe(original.createdAt);
  expect(Date.parse(saved.updatedAt)).toBeGreaterThan(Date.parse(saved.createdAt));
});

test('deletes a note only after confirmation', async ({ page, request }) => {
  await createNoteViaApi(request, { title: 'Delete me' });
  await openApp(page);

  await card(page, 'Delete me').hover();
  await page.getByRole('button', { name: 'Delete Delete me' }).click();
  const confirm = page.getByRole('dialog', { name: 'Delete “Delete me”?' });
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await expect(card(page, 'Delete me')).toBeVisible();

  await card(page, 'Delete me').hover();
  await page.getByRole('button', { name: 'Delete Delete me' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(card(page, 'Delete me')).toHaveCount(0);
  await expect((await request.get('/notes')).json()).resolves.toEqual([]);
});

test('pins and unpins notes; pinned notes appear first', async ({ page, request }) => {
  await createNoteViaApi(request, { title: 'Older' });
  await createNoteViaApi(request, { title: 'Newer' });
  await openApp(page);

  const articles = page.getByRole('article');
  await expect(articles.first()).toHaveAccessibleName('Open note: Newer');

  await card(page, 'Older').hover();
  await page.getByRole('button', { name: 'Pin Older' }).click();
  await expect(page.getByRole('heading', { name: 'Pinned' })).toBeVisible();
  await expect(articles.first()).toHaveAccessibleName('Open note: Older');

  await page.getByRole('button', { name: 'Unpin Older' }).click();
  await expect(page.getByRole('heading', { name: 'Pinned' })).toHaveCount(0);
  await expect(articles.first()).toHaveAccessibleName('Open note: Older'); // most recently updated now
});

test('search, tag filter and pinned filter work together', async ({ page, request }) => {
  await createNoteViaApi(request, { title: 'Team meeting', content: 'Agenda', tags: ['work'], pinned: true });
  await createNoteViaApi(request, { title: 'Shopping list', content: 'Milk for the meeting', tags: ['home'] });
  await createNoteViaApi(request, { title: 'Sprint review', content: 'Demo', tags: ['work'] });
  await openApp(page);
  await expect(page.getByRole('article')).toHaveCount(3);

  // Instant search on title + content
  await page.getByLabel('Search notes by title or content').fill('meeting');
  await expect(page.getByRole('article')).toHaveCount(2);
  await expect(page.getByText('Showing 2 of 3 notes')).toBeVisible();

  // + tag filter from the sidebar
  await page.getByRole('complementary').getByRole('button', { name: /work/ }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(card(page, 'Team meeting')).toBeVisible();

  // clear search: both work notes
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page.getByRole('article')).toHaveCount(2);

  // + pinned only
  await page.getByRole('button', { name: /^Pinned/ }).click();
  await expect(page.getByRole('article')).toHaveCount(1);

  await page.getByRole('button', { name: 'Clear all' }).click();
  await expect(page.getByRole('article')).toHaveCount(3);
});

test('sorts by oldest first', async ({ page, request }) => {
  await createNoteViaApi(request, { title: 'First written' });
  await createNoteViaApi(request, { title: 'Second written' });
  await openApp(page);
  await expect(page.getByRole('article').first()).toHaveAccessibleName('Open note: Second written');
  await page.getByLabel('Sort notes').selectOption('created-asc');
  await expect(page.getByRole('article').first()).toHaveAccessibleName('Open note: First written');
});

test('Markdown preview renders formatting and neutralises unsafe HTML', async ({ page, request }) => {
  let dialogFired = false;
  page.on('dialog', async (d) => {
    dialogFired = true;
    await d.dismiss();
  });

  await createNoteViaApi(request, {
    title: 'Markdown + XSS',
    content: [
      '# Big heading',
      '',
      'Some **bold** and _italic_.',
      '',
      '- bullet',
      '1. numbered',
      '',
      '```',
      'const x = 1;',
      '```',
      '',
      '[bad link](javascript:alert(1))',
      '',
      '<script>alert("xss")</script>',
      '',
      '<img src=x onerror=alert(1)>',
    ].join('\n'),
  });
  await openApp(page);
  await card(page, 'Markdown + XSS').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('tab', { name: 'Preview' }).click();
  const panel = dialog.getByRole('tabpanel');

  await expect(panel.getByRole('heading', { level: 1, name: 'Big heading' })).toBeVisible();
  await expect(panel.locator('strong')).toHaveText('bold');
  await expect(panel.locator('em')).toHaveText('italic');
  await expect(panel.locator('ul li')).toHaveText('bullet');
  await expect(panel.locator('ol li')).toHaveText('numbered');
  await expect(panel.locator('pre code')).toContainText('const x = 1;');

  // Unsafe input is shown as text, never executed
  await expect(panel).toContainText('<script>alert("xss")</script>');
  await expect(panel.locator('script, img, iframe')).toHaveCount(0);
  await expect(panel.locator('a[href^="javascript"]')).toHaveCount(0);
  await page.waitForTimeout(300);
  expect(dialogFired).toBe(false);
});

test('exports a note as PDF and all notes as Markdown', async ({ page, request }) => {
  await createNoteViaApi(request, { title: 'Export me', content: '# Heading\n\n- item', tags: ['work'] });
  await createNoteViaApi(request, { title: 'Another', content: 'Plain **text**' });
  await openApp(page);

  // PDF from the card
  await card(page, 'Export me').hover();
  const pdfDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export Export me as PDF' }).click();
  const pdf = await pdfDownload;
  expect(pdf.suggestedFilename()).toBe('export-me.pdf');
  const pdfBytes = await readFile(await pdf.path());
  expect(pdfBytes.subarray(0, 5).toString()).toBe('%PDF-');

  // Markdown of all notes from the sidebar
  const mdDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export all (.md)' }).click();
  const md = await mdDownload;
  expect(md.suggestedFilename()).toMatch(/^notenest-export-\d{4}-\d{2}-\d{2}\.md$/);
  const text = await readFile(await md.path(), 'utf8');
  expect(text).toContain('## Export me');
  expect(text).toContain('## Another');
  expect(text).toContain('**Tags:** #work');
  expect(text).toContain('# Heading\n\n- item');
  expect(text).toContain('Plain **text**');
});
