import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AppRoot } from '@/app/AppRoot';
import { PreferencesProvider } from '@/app/PreferencesProvider';
import { routes } from '@/app/routes';

async function at(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<PreferencesProvider><AppRoot gateway={null}><RouterProvider router={router} /></AppRoot></PreferencesProvider>);
  await screen.findByRole('heading', { level: 1 });
  return router;
}

describe('Iron Coach (ILP-09)', () => {
  it('top 3 with preview; accept creates a plan version and can be undone; dismiss hides; knowledge base is searchable', async () => {
    const router = await at('/edzesterv');
    await userEvent.click(await screen.findByRole('button', { name: 'Upper/Lower sablonból' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Aktiválás' }, { timeout: 5000 }));
    expect(await screen.findByText('Aktív terv')).toBeInTheDocument();

    // Exclude a planned exercise: the safety rule must flag it first and offer a replacement.
    await router.navigate('/tovabbiak/gyakorlatok/barbell_bench_press');
    await userEvent.click(await screen.findByRole('switch', { name: 'Kizárva' }));
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Kizárva' })).toHaveAttribute('aria-checked', 'true'));

    await router.navigate('/tovabbiak/iron-coach');
    const cards = await screen.findAllByRole('article', {}, { timeout: 5000 });
    expect(cards.length).toBeGreaterThanOrEqual(2);
    // No equipment yet: one setup hint, not a flood of per-exercise warnings.
    expect(screen.getAllByText('Még nincs megadva felszerelés')).toHaveLength(1);
    const excluded = cards.find((c) => within(c).queryByText(/Fekvenyomás rúddal: kizárt gyakorlat/))!;
    expect(within(excluded).getByText(/Kiemelt figyelmeztetés/)).toBeInTheDocument();
    expect(within(excluded).getByText(/magas bizonyosság/)).toBeInTheDocument();
    const withPatch = excluded;
    const title = within(withPatch).getByRole('heading', { level: 3 }).textContent ?? '';

    await userEvent.click(within(withPatch).getByRole('button', { name: 'Előnézet és elfogadás' }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByText(/nem biológiai előrejelzések/)).toBeInTheDocument();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Elfogadás' }));
    expect(await screen.findByText(/Elfogadva: a terv 2\. verziója készült/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('heading', { level: 3, name: title })).toBeNull());
    await userEvent.click(screen.getByRole('button', { name: 'Visszavonás' }));
    await waitFor(() => expect(screen.queryByText(/Elfogadva:/)).toBeNull());

    const second = (await screen.findAllByRole('article')).find((c) => within(c).queryByText('Még nincs megadva felszerelés'))!;
    const secondTitle = within(second).getByRole('heading', { level: 3 }).textContent ?? '';
    await userEvent.click(within(second).getByRole('button', { name: 'Elutasítás' }));
    const dlg = await screen.findByRole('dialog');
    await userEvent.type(within(dlg).getByLabelText(/Ok/), 'Nincs rá szükség');
    await userEvent.click(within(dlg).getByRole('button', { name: 'Elutasítás' }));
    await waitFor(() => expect(screen.queryByRole('heading', { level: 3, name: secondTitle })).toBeNull());

    await userEvent.click(screen.getByRole('radio', { name: 'Elfogadottak' }));
    expect(await screen.findByText('Még nincs elfogadott ajánlás.')).toBeInTheDocument(); // the accepted one was undone; dismissals stay internal
    await userEvent.click(screen.getByRole('radio', { name: 'Fejlesztői napló' }));
    expect(await screen.findByText(/dismissed 1/)).toBeInTheDocument();

    await router.navigate('/tovabbiak/tudastar');
    await userEvent.type(await screen.findByRole('searchbox', { name: 'Keresés a tudástárban' }), 'tartalék');
    await userEvent.click(await screen.findByRole('link', { name: /RIR – ismétlés tartalékban/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'RIR – ismétlés tartalékban' })).toBeInTheDocument();
    expect(screen.getByText(/nem egészségügyi tanács/)).toBeInTheDocument();
  }, 40000);
});
