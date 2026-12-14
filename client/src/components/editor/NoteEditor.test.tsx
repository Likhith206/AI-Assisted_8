import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeNote } from '../../test/fixtures';
import { NoteEditor, type NoteEditorProps } from './NoteEditor';

function setup(props: Partial<NoteEditorProps> = {}) {
  const onSave = vi.fn<NoteEditorProps['onSave']>().mockResolvedValue(undefined);
  const onClose = vi.fn();
  render(<NoteEditor note={null} allTags={['work', 'home']} onSave={onSave} onClose={onClose} {...props} />);
  return { onSave, onClose, user: userEvent.setup() };
}

describe('NoteEditor', () => {
  it('requires a title before saving', async () => {
    const { onSave, user } = setup();
    await user.type(screen.getByLabelText('Content (Markdown)'), 'body only');
    await user.click(screen.getByRole('button', { name: 'Create note' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Please give your note a title.');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('creates a note with title, content, multiple tags, colour and pin', async () => {
    const { onSave, user } = setup();
    await user.type(screen.getByLabelText('Title'), '  Trip plan  ');
    await user.type(screen.getByLabelText('Content (Markdown)'), '# Day 1');
    const tags = screen.getByLabelText('Tags');
    await user.type(tags, 'Travel{Enter}#Summer,');
    await user.click(screen.getByRole('radio', { name: 'Sky' }));
    await user.click(screen.getByRole('button', { name: 'Pin note' }));
    await user.click(screen.getByRole('button', { name: 'Create note' }));

    expect(onSave).toHaveBeenCalledWith({
      title: 'Trip plan',
      content: '# Day 1',
      tags: ['travel', 'summer'],
      colour: 'sky',
      pinned: true,
    });
  });

  it('switches between Edit and Preview and renders Markdown', async () => {
    const { user } = setup({ note: makeNote({ title: 'MD', content: '## Hello\n\n- item' }) });
    await user.click(screen.getByRole('tab', { name: 'Preview' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Hello' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Content (Markdown)')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Edit' }));
    expect(screen.getByLabelText('Content (Markdown)')).toHaveValue('## Hello\n\n- item');
  });

  it('pre-fills fields when editing and saves with Ctrl+S', async () => {
    const note = makeNote({ title: 'Existing', content: 'v1', tags: ['work'], colour: 'rose' });
    const { onSave, user } = setup({ note, liveNote: note });
    expect(screen.getByLabelText('Title')).toHaveValue('Existing');

    await user.type(screen.getByLabelText('Content (Markdown)'), ' + v2');
    await user.keyboard('{Control>}s{/Control}');
    expect(onSave).toHaveBeenCalledWith({ title: 'Existing', content: 'v1 + v2', tags: ['work'], colour: 'rose', pinned: false });
  });

  it('asks before discarding unsaved changes', async () => {
    const { onClose, user } = setup();
    await user.type(screen.getByLabelText('Title'), 'Draft');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.getByText('Discard unsaved changes?')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Discard' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('closes immediately when nothing changed', async () => {
    const { onClose, user } = setup({ note: makeNote() });
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('warns when the note was changed in another tab and can load the latest version', async () => {
    const note = makeNote({ title: 'Original' });
    const live = { ...note, title: 'Changed elsewhere', updatedAt: '2030-01-01T00:00:00.000Z' };
    const { user } = setup({ note, liveNote: live });

    expect(screen.getByText(/changed in another tab/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /load latest/i }));
    expect(screen.getByLabelText('Title')).toHaveValue('Changed elsewhere');
    expect(screen.queryByText(/changed in another tab/i)).not.toBeInTheDocument();
  });
});
