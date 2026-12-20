import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RichTextEditor } from './RichTextEditor';

// ProseMirror measures text with these, jsdom has no layout engine
beforeAll(() => {
  const emptyRects = () => ({ length: 0, item: () => null, [Symbol.iterator]: [][Symbol.iterator] }) as unknown as DOMRectList;
  Range.prototype.getClientRects = emptyRects;
  Range.prototype.getBoundingClientRect = () => new DOMRect();
  Element.prototype.getClientRects = emptyRects;
});

describe('RichTextEditor', () => {
  it('shows the initial content and a formatting toolbar', async () => {
    render(<RichTextEditor initialContent="<h2>Plan</h2><p>First <strong>draft</strong></p>" onChange={jest.fn()} />);

    const surface = await screen.findByRole('textbox', { name: 'Note body' });
    expect(surface).toHaveTextContent('PlanFirst draft');
    expect(surface.querySelector('h2')).not.toBeNull();
    expect(screen.getByRole('toolbar', { name: 'Formatting' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('reports html when the formatting changes', async () => {
    const onChange = jest.fn();
    render(<RichTextEditor initialContent="<p>hello</p>" onChange={onChange} />);
    await screen.findByRole('textbox', { name: 'Note body' });

    await userEvent.click(screen.getByRole('button', { name: 'Bulleted list' }));

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    // the editor keeps an empty paragraph after a list so there is somewhere to keep typing
    expect(onChange.mock.calls.at(-1)?.[0]).toContain('<ul><li><p>hello</p></li></ul>');
  });

  it('refuses links that are not http, https or mailto', async () => {
    const onChange = jest.fn();
    const prompt = jest.spyOn(window, 'prompt').mockReturnValue('javascript:alert(1)');
    const alert = jest.spyOn(window, 'alert').mockImplementation(() => undefined);
    render(<RichTextEditor initialContent="<p>hello</p>" onChange={onChange} />);
    await screen.findByRole('textbox', { name: 'Note body' });

    await act(async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Link' }));
    });

    expect(prompt).toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith(expect.stringContaining('http'));
    expect(onChange).not.toHaveBeenCalled();
  });
});
