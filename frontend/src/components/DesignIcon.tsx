const icons = import.meta.glob<string>('../assets/design/*.svg', {
  eager: true,
  import: 'default',
  query: '?url',
});

export default function DesignIcon({ name }: { name: string }) {
  const light = icons[`../assets/design/${name}.svg`];
  const dark = icons[`../assets/design/${name}-dark.svg`];
  return (
    <span className="design-icon" aria-hidden="true">
      <img className={dark ? 'icon-light' : 'icon-shared'} src={light} alt="" draggable={false} />
      {dark && <img className="icon-dark" src={dark} alt="" draggable={false} />}
    </span>
  );
}
