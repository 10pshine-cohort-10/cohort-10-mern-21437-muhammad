import { CSSProperties, ReactNode } from 'react';
import { tagHue } from '../utils/text';

interface Props {
  tag: string;
  children?: ReactNode;
  onClick?: () => void;
  active?: boolean;
  label?: string;
}

/** A coloured tag. Clickable when given onClick (used to filter by that tag). */
export function TagChip({ tag, children, onClick, active = false, label }: Props) {
  const style = { '--tag-hue': tagHue(tag) } as CSSProperties;
  const content = (
    <>
      <span className="tag-dot" aria-hidden="true" />
      {tag}
      {children}
    </>
  );

  if (!onClick) {
    return (
      <span className="tag-chip" style={style}>
        {content}
      </span>
    );
  }

  return (
    <button
      type="button"
      className={`tag-chip is-button${active ? ' is-active' : ''}`}
      style={style}
      aria-pressed={active}
      aria-label={label}
      onClick={onClick}
    >
      {content}
    </button>
  );
}
