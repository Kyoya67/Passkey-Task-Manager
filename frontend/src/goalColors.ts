export const goalColors = [
  { value: '#eea644', label: 'アプリコット', token: 'apricot', legacy: '#f4d76a' },
  { value: '#918be0', label: 'ラベンダー', token: 'lavender', legacy: '#c3b5f4' },
  { value: '#4db7a4', label: 'ミント', token: 'mint', legacy: '#8cdeb2' },
  { value: '#de819c', label: 'ローズ', token: 'rose', legacy: '#f4b8d1' },
];

export function goalPalette(color?: string) {
  return goalColors.find(({ value, legacy }) => value === color || legacy === color);
}

export function goalStyle(color?: string): React.CSSProperties {
  const palette = goalPalette(color);
  return {
    '--goal': palette ? `var(--${palette.token})` : color || 'var(--lavender)',
    '--goal-ink': palette ? `var(--${palette.token}-ink)` : 'var(--ink)',
    '--goal-wash': palette
      ? `var(--${palette.token}-wash)`
      : 'color-mix(in srgb, var(--goal) 20%, var(--card))',
  } as React.CSSProperties;
}
