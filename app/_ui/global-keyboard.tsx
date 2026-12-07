'use client';

import { useEffect } from 'react';

// Global `/` shortcut. Focuses the page's search field if it has one (home scope check,
// scope lookup); otherwise opens the command palette, which searches programs by the same
// ?q=. On /programs the KeyboardNav still handles j/k/Enter.
export function GlobalKeyboard() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/') return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const inField = tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable;
      if (inField) return;
      e.preventDefault();
      const input = document.querySelector<HTMLInputElement>('input[type=search]');
      if (input) {
        input.focus();
        return;
      }
      window.dispatchEvent(new CustomEvent('palette:open'));
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return null;
}
