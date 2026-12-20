import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TagInput } from './TagInput';

function Harness({ initial = [] as string[], max }: { initial?: string[]; max?: number }) {
  const [tags, setTags] = useState(initial);
  const [pending, setPending] = useState('');
  return (
    <>
      <label htmlFor="tags">Tags</label>
      <TagInput id="tags" tags={tags} onChange={setTags} pending={pending} onPendingChange={setPending} max={max} />
      <output>{tags.join('|')}</output>
    </>
  );
}

const value = () => screen.getByRole('status').textContent;

describe('TagInput', () => {
  it('adds a tag on Enter and on comma, lower case and without repeats', async () => {
    render(<Harness />);
    const input = screen.getByLabelText('Tags');

    await userEvent.type(input, 'Work{Enter}ideas,work,');
    expect(value()).toBe('work|ideas');
    expect(input).toHaveValue('');
  });

  it('splits a pasted list', async () => {
    render(<Harness />);
    const input = screen.getByLabelText('Tags');
    await userEvent.click(input);
    await userEvent.paste('a, b, c');

    expect(value()).toBe('a|b');
    expect(input).toHaveValue('c');
  });

  it('removes with the x button and with Backspace', async () => {
    render(<Harness initial={['a', 'b', 'c']} />);

    await userEvent.click(screen.getByRole('button', { name: 'Remove b' }));
    expect(value()).toBe('a|c');

    await userEvent.type(screen.getByLabelText('Tags'), '{Backspace}');
    expect(value()).toBe('a');
  });

  it('keeps what was typed when the field loses focus', async () => {
    render(<Harness />);
    await userEvent.type(screen.getByLabelText('Tags'), 'later');
    await userEvent.tab();
    expect(value()).toBe('later');
  });

  it('stops at the limit', async () => {
    render(<Harness initial={['a']} max={2} />);
    await userEvent.type(screen.getByLabelText('Tags'), 'b{Enter}');
    expect(value()).toBe('a|b');
    expect(screen.getByLabelText('Tags')).toBeDisabled();
  });
});
