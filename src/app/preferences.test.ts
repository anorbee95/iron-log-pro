import { applyPreferences, DEFAULT_PREFERENCES, loadPreferences, resolveTheme, savePreferences, STORAGE_KEY } from './preferences';

const memoryStorage = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  return { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => { data[k] = v; }, data };
};

describe('preferences', () => {
  it('returns defaults for empty or corrupt storage', () => {
    expect(loadPreferences(memoryStorage())).toEqual(DEFAULT_PREFERENCES);
    expect(loadPreferences(memoryStorage({ [STORAGE_KEY]: '{oops' }))).toEqual(DEFAULT_PREFERENCES);
    expect(loadPreferences(undefined)).toEqual(DEFAULT_PREFERENCES);
  });

  it('keeps valid fields and replaces invalid ones', () => {
    const s = memoryStorage({ [STORAGE_KEY]: JSON.stringify({ theme: 'light', accent: 'pink', motion: 'reduce' }) });
    expect(loadPreferences(s)).toEqual({ ...DEFAULT_PREFERENCES, theme: 'light', motion: 'reduce' });
  });

  it('round-trips the accent and logo concept', () => {
    const s = memoryStorage();
    expect(savePreferences(s, { ...DEFAULT_PREFERENCES, accent: 'orange', logoConcept: 'plate' })).toBe(true);
    expect(loadPreferences(s)).toMatchObject({ accent: 'orange', logoConcept: 'plate' });
  });

  it('reports a failed write instead of pretending it was saved', () => {
    const failing = { setItem: () => { throw new Error('QuotaExceeded'); } };
    expect(savePreferences(failing, DEFAULT_PREFERENCES)).toBe(false);
  });

  it('resolves the system theme', () => {
    expect(resolveTheme('system', true)).toBe('light');
    expect(resolveTheme('system', false)).toBe('dark');
    expect(resolveTheme('dark', true)).toBe('dark');
  });

  it('applies data attributes to the root element', () => {
    const root = document.documentElement;
    applyPreferences(root, { ...DEFAULT_PREFERENCES, theme: 'light', accent: 'cyan', motion: 'reduce' }, false);
    expect(root.dataset).toMatchObject({ theme: 'light', accent: 'cyan', motion: 'reduce' });
  });
});
