import { browserStore } from './browser-store';

/* Colours for each theme are in globals.css. The choice is kept on this device, so a phone can look different. */
export const THEMES = [
  { id: 'auto', name: 'Automatic', about: 'Light or dark, like your device' },
  { id: 'sunshine', name: 'Sunshine', about: 'Bright yellow and white' },
  { id: 'midnight', name: 'Midnight', about: 'Dark with yellow' },
  { id: 'lagoon', name: 'Lagoon', about: 'Clear blue and white' },
  { id: 'blossom', name: 'Blossom', about: 'Soft pink and plum' },
  { id: 'forest', name: 'Forest', about: 'Dark green with lime' },
  { id: 'paper', name: 'Paper', about: 'Calm black on white' },
] as const;
export type Theme = (typeof THEMES)[number]['id'];

const KEY = 'theme';
export const savedTheme = (): Theme => THEMES.find(t => t.id === browserStore.get<string>(KEY))?.id ?? 'auto';

/** The browser's own bar on a phone takes the colour of our top bar. */
export function colorBrowserBar() {
  const color = getComputedStyle(document.documentElement).getPropertyValue('--dark').trim();
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', color);
}

export function setTheme(theme: Theme) {
  if (theme === 'auto') { browserStore.remove(KEY); delete document.documentElement.dataset.theme; }
  else { browserStore.set(KEY, theme); document.documentElement.dataset.theme = theme; }
  colorBrowserBar();
}

/** Runs before the page is drawn, so the saved theme never flashes in late. */
export const THEME_SCRIPT = `try{var t=JSON.parse(localStorage.getItem('dailytracker.${KEY}'));if(t)document.documentElement.dataset.theme=t}catch(e){}`;
