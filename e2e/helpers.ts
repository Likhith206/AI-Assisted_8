import { expect, type APIRequestContext, type Page } from '@playwright/test';

/** Empties the isolated e2e database through the public API. */
export async function resetNotes(request: APIRequestContext) {
  const res = await request.get('/notes');
  const notes = (await res.json()) as Array<{ id: string }>;
  for (const note of notes) await request.delete(`/notes/${note.id}`);
}

export async function createNoteViaApi(request: APIRequestContext, body: Record<string, unknown>) {
  const res = await request.post('/notes', { data: body });
  expect(res.status()).toBe(201);
  return (await res.json()) as { id: string; title: string };
}

/** Opens the app and waits until the socket reports "Live sync on". */
export async function openApp(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('status').filter({ hasText: 'Live sync on' }).first()).toBeAttached();
}

export function card(page: Page, title: string) {
  return page.getByRole('article', { name: `Open note: ${title}` });
}

export async function createNoteViaUi(page: Page, { title, content = '', tags = [] as string[] }) {
  await page.getByRole('button', { name: 'New note' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Title').fill(title);
  if (content) await dialog.getByLabel('Content (Markdown)').fill(content);
  for (const tag of tags) {
    await dialog.getByLabel('Tags').fill(tag);
    await dialog.getByLabel('Tags').press('Enter');
  }
  await dialog.getByRole('button', { name: 'Create note' }).click();
  await expect(dialog).toBeHidden();
}
