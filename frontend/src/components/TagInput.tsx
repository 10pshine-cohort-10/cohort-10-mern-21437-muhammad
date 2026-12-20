import { KeyboardEvent, useState } from 'react';
import { mergeTags } from '../utils/text';
import { Icon } from './Icon';
import { TagChip } from './TagChip';

interface Props {
  id: string;
  tags: string[];
  onChange: (tags: string[]) => void;
  /** text typed but not yet turned into a chip, so saving doesn't lose it */
  pending: string;
  onPendingChange: (text: string) => void;
  invalid?: boolean;
  max?: number;
}

/** Type a tag and press Enter or comma to add it. Backspace on an empty field removes the last one. */
export function TagInput({ id, tags, onChange, pending, onPendingChange, invalid = false, max = 10 }: Props) {
  const [focused, setFocused] = useState(false);

  function commit(text: string) {
    const next = mergeTags(tags, text).slice(0, max);
    if (next.length !== tags.length) onChange(next);
    onPendingChange('');
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      commit(pending);
    } else if (e.key === 'Backspace' && pending === '' && tags.length > 0) {
      onChange(tags.slice(0, -1));
    }
  }

  return (
    <div className={`tag-input${focused ? ' is-focused' : ''}${invalid ? ' is-invalid' : ''}`}>
      {tags.map((tag) => (
        <TagChip key={tag} tag={tag}>
          <button type="button" className="tag-remove" aria-label={`Remove ${tag}`} onClick={() => onChange(tags.filter((t) => t !== tag))}>
            <Icon name="x" size={12} />
          </button>
        </TagChip>
      ))}
      <input
        id={id}
        value={pending}
        placeholder={tags.length ? '' : 'work, ideas, reading'}
        disabled={tags.length >= max}
        onChange={(e) => {
          // pasting "a, b, c" or typing a comma turns everything before it into chips
          const value = e.target.value;
          if (value.includes(',')) {
            const parts = value.split(',');
            const rest = parts.pop() ?? '';
            onChange(mergeTags(tags, parts.join(',')).slice(0, max));
            onPendingChange(rest.trimStart());
          } else {
            onPendingChange(value);
          }
        }}
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          if (pending.trim()) commit(pending);
        }}
        aria-invalid={invalid}
      />
    </div>
  );
}
