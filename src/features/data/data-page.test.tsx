import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AppRoot } from '@/app/AppRoot';
import { PreferencesProvider } from '@/app/PreferencesProvider';
import { routes } from '@/app/routes';

async function open() {
  const router = createMemoryRouter(routes, { initialEntries: ['/tovabbiak/adatkezeles'] });
  render(<PreferencesProvider><AppRoot gateway={null}><RouterProvider router={router} /></AppRoot></PreferencesProvider>);
  await screen.findByRole('heading', { level: 1, name: 'Adatkezelés' });
}

describe('data management page', () => {
  it('shows local-only status in Hungarian with a text label', async () => {
    await open();
    expect(screen.getAllByText('Helyi mód: az adatok csak ezen az eszközön vannak.').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Szinkronizálás most' })).not.toBeInTheDocument();
  });

  it('rejects a foreign file without touching data and previews a valid backup', async () => {
    await open();
    const input = screen.getByLabelText('Mentésfájl kiválasztása');
    await userEvent.upload(input, new File(['{"nope":true}'], 'idegen.json', { type: 'application/json' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('nem Iron Log Pro mentés');
    expect(screen.getByText('idegen.json')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Visszaállítás' })).not.toBeInTheDocument();

    const backup = { format: 'iron-log-pro-backup', schemaVersion: 1, appVersion: 'x', exportedAt: '2026-12-21T10:00:00Z', ownerId: 'local', records: {}, photoManifest: [] };
    await userEvent.upload(input, new File([JSON.stringify(backup)], 'mentes.json', { type: 'application/json' }));
    expect(await screen.findByRole('button', { name: 'Visszaállítás' })).toBeInTheDocument();
  });

  it('local mode has no sign-out (no account)', async () => {
    await open();
    const account = screen.getByRole('region', { name: 'Fiók' });
    expect(within(account).queryByRole('button', { name: 'Kijelentkezés' })).not.toBeInTheDocument();
  });
});
