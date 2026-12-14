import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeNote } from '../test/fixtures';
import { NoteCard } from './NoteCard';

function setup(overrides = {}) {
  const note = makeNote({ title: 'Card title', content: '## Heading\n**Bold** body', tags: ['work', 'ideas'], colour: 'sky', ...overrides });
  const actions = { onOpen: vi.fn(), onTogglePin: vi.fn(), onDelete: vi.fn(), onExportPdf: vi.fn(), onTagClick: vi.fn() };
  render(<NoteCard note={note} {...actions} />);
  return { note, actions, user: userEvent.setup() };
}

describe('NoteCard', () => {
  it('shows title, plain-text preview, tags, date and colour', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'Card title' })).toBeInTheDocument();
    expect(screen.getByText(/Heading\s+Bold body/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '#work' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '#ideas' })).toBeInTheDocument();
    expect(screen.getByText(/^Created /)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Sky colour' })).toBeInTheDocument();
  });

  it('opens the editor when the card is clicked or activated with the keyboard', async () => {
    const { note, actions, user } = setup();
    await user.click(screen.getByRole('heading', { name: 'Card title' }));
    expect(actions.onOpen).toHaveBeenCalledWith(note);

    screen.getByRole('article').focus();
    await user.keyboard('{Enter}');
    expect(actions.onOpen).toHaveBeenCalledTimes(2);
  });

  it('runs actions without also opening the card', async () => {
    const { note, actions, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Pin Card title' }));
    await user.click(screen.getByRole('button', { name: 'Delete Card title' }));
    await user.click(screen.getByRole('button', { name: 'Export Card title as PDF' }));
    await user.click(screen.getByRole('button', { name: '#work' }));

    expect(actions.onTogglePin).toHaveBeenCalledWith(note);
    expect(actions.onDelete).toHaveBeenCalledWith(note);
    expect(actions.onExportPdf).toHaveBeenCalledWith(note);
    expect(actions.onTagClick).toHaveBeenCalledWith('work');
    expect(actions.onOpen).not.toHaveBeenCalled();
  });

  it('reflects pinned state', () => {
    setup({ pinned: true });
    expect(screen.getByRole('button', { name: 'Unpin Card title' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('renders unsafe titles and content as inert text', () => {
    const { container } = render(
      <NoteCard
        note={makeNote({ title: '<img src=x onerror=alert(1)>', content: '<script>alert(1)</script>' })}
        onOpen={vi.fn()}
        onTogglePin={vi.fn()}
        onDelete={vi.fn()}
        onExportPdf={vi.fn()}
        onTagClick={vi.fn()}
      />,
    );
    expect(container.querySelector('script, img')).toBeNull();
    expect(screen.getByText('<script>alert(1)</script>')).toBeInTheDocument();
  });
});
