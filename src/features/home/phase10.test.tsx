import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AppRoot } from '@/app/AppRoot';
import { PreferencesProvider } from '@/app/PreferencesProvider';
import { DEFAULT_PREFERENCES, loadPreferences } from '@/app/preferences';
import { routes } from '@/app/routes';
import { openOwnerDb } from '@/data/local/db';
import { TABLE_NAMES } from '@/data/schema/model';
import { DEFAULT_ORDER, moveCard, resolveHidden, resolveOrder } from '@/domain/home/cards';
import { DEFAULT_NOTIFY, missingNotifications, parseNotify, type Derived } from '@/domain/home/notifications';

async function at(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const view = render(<PreferencesProvider><AppRoot gateway={null}><RouterProvider router={router} /></AppRoot></PreferencesProvider>);
  await screen.findByRole('heading', { level: 1 });
  return { router, view };
}
const cardTitles = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);

describe('ILP-10 units', () => {
  it('card order: next always first, unknown dropped, missing appended; hidden never contains next', () => {
    expect(resolveOrder(null)).toEqual(DEFAULT_ORDER);
    expect(resolveOrder(['coach', 'bogus', 'next', 'coach'])[0]).toBe('next');
    expect(resolveOrder(['coach', 'bogus'])).toEqual(['next', 'coach', ...DEFAULT_ORDER.filter((k) => k !== 'next' && k !== 'coach')]);
    expect(resolveHidden(['next', 'cycle', 'x'])).toEqual(['cycle']);
    expect(moveCard(DEFAULT_ORDER, 'quicklog', -1)).toEqual(DEFAULT_ORDER); // cannot pass "next"
    expect(moveCard(DEFAULT_ORDER, 'week', -1).slice(0, 3)).toEqual(['next', 'week', 'quicklog']);
  });

  it('notifications are written once per key and respect the kind switches', () => {
    const d = (key: string, kind: Derived['kind']): Derived => ({ key, kind, title: key, body: '', link: '/', relatedId: null });
    const derived = [d('a', 'record'), d('a', 'record'), d('b', 'weigh_in'), d('c', 'milestone')];
    expect(missingNotifications(derived, [{ payload: { key: 'c' } }], DEFAULT_NOTIFY).map((x) => x.key)).toEqual(['a', 'b']);
    const off = parseNotify({ notify: { kinds: { weigh_in: false } } });
    expect(off.kinds.record).toBe(true);
    expect(missingNotifications(derived, [], off).map((x) => x.key)).toEqual(['a', 'c']);
    expect(parseNotify(null)).toEqual(DEFAULT_NOTIFY);
  });

  it('local preferences: new flags default safely for older stored values', () => {
    expect(loadPreferences({ getItem: () => JSON.stringify({ version: 1, theme: 'dark' }) })).toEqual({ ...DEFAULT_PREFERENCES, theme: 'dark' });
  });
});

describe('home, quick log, settings, inbox (ILP-10)', () => {
  it('first-steps guide can be skipped without creating any data; cards can be hidden and reordered (persisted)', async () => {
    const first = await at('/');
    const guide = await screen.findByRole('heading', { level: 2, name: 'Első lépések' });
    await userEvent.click(within(guide.closest('section') as HTMLElement).getByRole('button', { name: 'Kihagyás' }));
    await waitFor(() => expect(screen.queryByRole('heading', { level: 2, name: 'Első lépések' })).toBeNull());
    const db = await openOwnerDb('local');
    for (const t of TABLE_NAMES) expect(await db.count(t as never)).toBe(0);
    db.close();
    expect(cardTitles()[0]).toBe('Következő edzés');

    await userEvent.click(screen.getByRole('button', { name: 'Kártyák' }));
    await userEvent.click(screen.getByRole('button', { name: 'Mezociklus elrejtése' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Iron Coach feljebb' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Iron Coach feljebb' }));
    await userEvent.click(screen.getByRole('button', { name: 'Kész' }));
    // Each move is a queued preference save; on slower machines the second one renders later.
    await waitFor(() => expect(cardTitles()).not.toContain('Mezociklus'));
    await waitFor(() => expect(cardTitles().slice(0, 2)).toEqual(['Következő edzés', 'Iron Coach']), { timeout: 5000 });
    first.view.unmount();

    await at('/');
    await waitFor(() => expect(cardTitles().slice(0, 2)).toEqual(['Következő edzés', 'Iron Coach']), { timeout: 5000 });
    expect(cardTitles()).not.toContain('Mezociklus');
    expect(screen.queryByRole('heading', { level: 2, name: 'Első lépések' })).toBeNull();
  }, 30000);

  it('quick log: weight and water in two taps from the header; inbox: weigh-in reminder read/unread; settings without e-mail or key fields', async () => {
    const { router } = await at('/fejlodes/test');
    // Reminder on the current weekday → a weigh-in notification appears in the inbox.
    const weekday = ((new Date().getDay() + 6) % 7) + 1;
    await userEvent.selectOptions(await screen.findByLabelText('Heti emlékeztető (az alkalmazásban)'), String(weekday));
    await waitFor(() => expect(screen.getAllByRole('link', { name: /Értesítések, 1 olvasatlan/ }).length).toBeGreaterThan(0));
    await userEvent.click(screen.getAllByRole('link', { name: /Értesítések, 1 olvasatlan/ })[0]!);
    const item = await screen.findByRole('button', { name: /Heti testsúlymérés.*olvasatlan/ });
    await userEvent.click(item);
    await waitFor(() => expect(router.state.location.pathname).toBe('/fejlodes/test'));
    await waitFor(() => expect(screen.getAllByRole('link', { name: 'Értesítések' }).length).toBeGreaterThan(0));

    await userEvent.click(screen.getAllByRole('button', { name: 'Gyors naplózás' })[0]!);
    const sheet = await screen.findByRole('dialog');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Folyadék +250 ml' }));
    expect(await within(sheet).findByText('Folyadék ma: 250 ml.')).toBeInTheDocument();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Testsúly' }));
    const w = (await screen.findAllByRole('dialog')).at(-1) as HTMLElement;
    await userEvent.type(within(w).getByRole('textbox', { name: /^Testsúly/ }), '80,5');
    await userEvent.click(within(w).getByRole('button', { name: 'Mentés' }));
    expect(await screen.findByText('Testsúly ma: 80,5 kg.')).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await router.navigate('/tovabbiak/beallitasok');
    await screen.findByRole('heading', { level: 1, name: 'Beállítások' });
    expect(document.querySelector('input[type=email]')).toBeNull();
    expect(screen.queryByLabelText(/kulcs|key|url/i)).toBeNull();
    expect(screen.queryByRole('heading', { level: 2, name: 'Haladó' })).toBeNull();
    await userEvent.click(screen.getByRole('switch', { name: 'Haladó beállítások megjelenítése' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Haladó' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('switch', { name: 'Rendszerértesítés is (opcionális)' }));
    expect(await screen.findByText(/nem támogatja a rendszerértesítést/)).toBeInTheDocument();
  }, 30000);
});
