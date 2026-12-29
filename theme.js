// The light and dark switch, on every page. Pages open light; the reader's choice is remembered.
{
  const root = document.documentElement, button = document.querySelector('.theme');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const dress = () => {
    const dark = root.dataset.theme === 'dark';
    button.setAttribute('aria-pressed', dark);
    document.querySelector('meta[name="theme-color"]').content = dark ? '#07071c' : '#f5e6e9';
  };
  dress();
  button.addEventListener('click', () => {
    const swap = () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.theme = root.dataset.theme; } catch {}
      dress();
      dispatchEvent(new Event('themechange'));
    };
    if (calm.matches || !document.startViewTransition) return swap();
    document.startViewTransition(swap).ready.catch(() => {});   // skipped when pressed twice quickly
  });
}
