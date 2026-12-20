import { useEffect, useRef } from 'react';

interface Options {
  /** require Ctrl (or Cmd on a Mac) */
  mod?: boolean;
}

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
}

/**
 * Runs the handler when the key is pressed. Plain keys are ignored while the user
 * is typing in a field; shortcuts with a modifier (Ctrl/Cmd+S) work everywhere.
 */
export function useShortcut(key: string, handler: (e: KeyboardEvent) => void, { mod = false }: Options = {}) {
  const latest = useRef(handler);

  useEffect(() => {
    latest.current = handler;
  }, [handler]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== key.toLowerCase() || e.altKey) return;
      const hasMod = e.ctrlKey || e.metaKey;
      if (mod !== hasMod) return;
      if (!mod && isTyping(e.target)) return;
      e.preventDefault();
      latest.current(e);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [key, mod]);
}
