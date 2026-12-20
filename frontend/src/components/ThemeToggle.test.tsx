import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '../context/ThemeProvider';
import { THEME_STORAGE_KEY, useTheme } from '../context/themeContext';
import { ThemeToggle } from './ThemeToggle';

function mockSystemDark(dark: boolean) {
  const listeners: (() => void)[] = [];
  const query = {
    matches: dark,
    addEventListener: (_: string, fn: () => void) => listeners.push(fn),
    removeEventListener: jest.fn(),
  };
  window.matchMedia = jest.fn(() => query) as unknown as typeof window.matchMedia;
  return {
    change(next: boolean) {
      query.matches = next;
      listeners.forEach((fn) => fn());
    },
  };
}

function Preference() {
  const { preference, setPreference } = useTheme();
  return (
    <button type="button" onClick={() => setPreference('system')}>
      preference: {preference}
    </button>
  );
}

function renderToggle() {
  return render(
    <ThemeProvider>
      <ThemeToggle />
      <Preference />
    </ThemeProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe('ThemeToggle', () => {
  it('follows the system theme until the user picks one', () => {
    mockSystemDark(true);
    renderToggle();

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeInTheDocument();
  });

  it('switches theme on click and remembers the choice', async () => {
    mockSystemDark(false);
    renderToggle();

    await userEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }));

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeInTheDocument();
  });

  it('uses the stored choice over the system setting', () => {
    mockSystemDark(true);
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    renderToggle();

    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('goes back to following the system when set to system', async () => {
    const system = mockSystemDark(false);
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    renderToggle();

    await userEvent.click(screen.getByRole('button', { name: 'preference: dark' }));
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(document.documentElement.dataset.theme).toBe('light');

    // reacting to the OS switching
    act(() => system.change(true));
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
