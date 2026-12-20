import { KeyboardEvent, ReactNode, useEffect, useId, useRef, useState } from 'react';
import { Icon, IconName } from './Icon';

export interface MenuItem {
  label: string;
  hint?: string;
  icon: IconName;
  onSelect: () => void;
}

interface Props {
  label: string;
  icon: IconName;
  items: MenuItem[];
  className?: string;
  align?: 'left' | 'right';
  heading?: ReactNode;
  disabled?: boolean;
}

/** A button that opens a list of actions. Arrow keys move, Escape closes, a click outside closes. */
export function Menu({ label, icon, items, className = 'btn btn-ghost', align = 'right', heading, disabled = false }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    // move focus into the menu so keyboard users land on the first choice
    root.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  function close() {
    setOpen(false);
    button.current?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!open) return;
    const options = Array.from(root.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
    const index = options.indexOf(document.activeElement as HTMLButtonElement);

    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      options[(index + step + options.length) % options.length]?.focus();
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  }

  return (
    <div className="menu" ref={root} onKeyDown={onKeyDown}>
      <button
        ref={button}
        type="button"
        className={className}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
      >
        <Icon name={icon} size={16} />
        <span className="btn-label">{label}</span>
        <Icon name="chevronDown" size={14} className={`chevron${open ? ' is-open' : ''}`} />
      </button>

      {open && (
        <div id={menuId} role="menu" aria-label={label} className={`menu-popover menu-${align}`}>
          {heading && <div className="menu-heading">{heading}</div>}
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className="menu-item"
              onClick={() => {
                close();
                item.onSelect();
              }}
            >
              <Icon name={item.icon} size={16} />
              <span>{item.label}</span>
              {item.hint && <span className="menu-hint">{item.hint}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
