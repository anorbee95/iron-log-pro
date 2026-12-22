import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { MORE_ITEMS, PRIMARY_NAV } from '@/app/navigation';
import { PreferencesProvider } from '@/app/PreferencesProvider';
import { AppRoot } from '@/app/AppRoot';
import { STORAGE_KEY } from '@/app/preferences';
import { routes } from '@/app/routes';

async function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <PreferencesProvider>
      <AppRoot gateway={null}>
        <RouterProvider router={router} />
      </AppRoot>
    </PreferencesProvider>,
  );
  await screen.findByRole('heading', { level: 1 });
  return router;
}

describe('application shell', () => {
  it('shows the five primary destinations in the fixed order', async () => {
    await renderAt('/');
    const navs = screen.getAllByRole('navigation', { name: 'Fő navigáció' });
    for (const nav of navs) {
      const labels = within(nav).getAllByRole('link').map((a) => a.textContent);
      expect(labels).toEqual(['Kezdőlap', 'Edzés', 'Edzésterv', 'Fejlődés', 'Továbbiak']);
    }
  });

  it.each([...PRIMARY_NAV.map((n) => n.to), ...MORE_ITEMS.map((m) => m.to)])('route %s renders a heading', async (path) => {
    await renderAt(path);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.queryByText('Nincs ilyen oldal')).not.toBeInTheDocument();
  });

  it('marks the active tab and navigates', async () => {
    const router = await renderAt('/');
    const mobileNav = screen.getAllByRole('navigation', { name: 'Fő navigáció' })[0] as HTMLElement;
    await userEvent.click(within(mobileNav).getByRole('link', { name: 'Edzés' }));
    expect(router.state.location.pathname).toBe('/edzes');
    expect(within(mobileNav).getByRole('link', { name: 'Edzés' })).toHaveAttribute('aria-current', 'page');
  });

  it('shows a Hungarian not-found page for unknown routes', async () => {
    await renderAt('/nincs-ilyen');
    expect(screen.getByRole('heading', { name: 'Nincs ilyen oldal' })).toBeInTheDocument();
  });

  it('home shows no invented data', async () => {
    await renderAt('/');
    expect(screen.getByText('Nincs aktív edzésterv')).toBeInTheDocument();
    expect(await screen.findByText('Még nincs rögzített mérés.')).toBeInTheDocument();
  });
});

describe('settings', () => {
  it('saves theme, accent and logo choice and applies them', async () => {
    await renderAt('/tovabbiak/beallitasok');
    await userEvent.click(screen.getByRole('radio', { name: /Világos/ }));
    await userEvent.click(screen.getByRole('radio', { name: /Narancs/ }));
    await userEvent.click(screen.getByRole('switch', { name: 'Haladó beállítások megjelenítése' }));
    await userEvent.click(await screen.findByRole('radio', { name: /Tárcsa és naplóvonal/ }));
    await userEvent.click(screen.getByRole('radio', { name: 'Csökkentett' }));
    expect(document.documentElement.dataset).toMatchObject({ theme: 'light', accent: 'orange', motion: 'reduce' });
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')).toMatchObject({
      theme: 'light', accent: 'orange', motion: 'reduce', logoConcept: 'plate',
    });
  });
});
