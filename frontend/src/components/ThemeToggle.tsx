export default function ThemeToggle({ theme, onToggle }) {
  return (
    <button
      className="theme-toggle"
      type="button"
      onClick={onToggle}
      aria-label="テーマを切り替える"
    >
      <DesignIcon name={theme === 'dark' ? 'sun' : 'moon'} />
    </button>
  );
}
import DesignIcon from './DesignIcon';
