import { useTheme } from '../context/themeContext';
import { Icon } from './Icon';

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';

  return (
    <button
      type="button"
      className="icon-btn theme-toggle"
      onClick={toggle}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
    >
      {/* both icons stay in the DOM so the swap can animate */}
      <Icon name="sun" className={theme === 'dark' ? 'is-shown' : ''} />
      <Icon name="moon" className={theme === 'light' ? 'is-shown' : ''} />
    </button>
  );
}
