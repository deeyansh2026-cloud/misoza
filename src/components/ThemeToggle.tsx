import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../lib/theme.tsx';

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const nextLabel = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={nextLabel}
      title={nextLabel}
      className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-hairline bg-surface hover:bg-surface-muted text-ink transition-colors shrink-0 cursor-pointer"
    >
      <Sun className="w-4 h-4 theme-only-dark" strokeWidth={1.75} aria-hidden="true" />
      <Moon className="w-4 h-4 theme-only-light" strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}
