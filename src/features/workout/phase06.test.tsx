import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AppRoot } from '@/app/AppRoot';
import { PreferencesProvider } from '@/app/PreferencesProvider';
import { routes } from '@/app/routes';

async function at(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const view = render(<PreferencesProvider><AppRoot gateway={null}><RouterProvider router={router} /></AppRoot></PreferencesProvider>);
  await screen.findByRole('heading', { level: 1 });
  return { router, view };
}

describe('workout flow (ILP-06)', () => {
  it('spontaneous start → log a set → rest bar → resume after restart → finish → summary, same-day edit offered', async () => {
    const first = await at('/edzes');
    await userEvent.click(await screen.findByRole('button', { name: 'Üres edzés' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Gyakorlat hozzáadása' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByRole('searchbox', { name: 'Keresés a gyakorlatok között' }), 'Fekvőtámasz');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Fekvőtámasz kiválasztása' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    const card = await screen.findByRole('region', { name: 'Fekvőtámasz' });
    const set1 = within(card).getByRole('listitem', { name: '1. sorozat' });
    const reps = within(set1).getByLabelText('Ismétlés');
    await userEvent.clear(reps);
    await userEvent.type(reps, '15');
    await userEvent.click(within(set1).getByRole('button', { name: '2' }));
    expect(within(set1).getByRole('button', { name: '2' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(within(set1).getByRole('button', { name: '1. sorozat kész' }));
    expect(await screen.findByRole('timer', { name: 'Pihenőidő' })).toHaveTextContent('2:30');
    expect(screen.getByText('1/3 sorozat')).toBeInTheDocument();
    // No image on the log rows.
    expect(card.querySelector('img')).toBeNull();

    // Restart: the draft is restored from the device, including the logged set and the running timer.
    first.view.unmount();
    await at('/edzes');
    const card2 = await screen.findByRole('region', { name: 'Fekvőtámasz' }, { timeout: 5000 });
    expect(await within(card2).findByText(/saját testsúly × 15 RIR 2/)).toBeInTheDocument();
    expect(screen.getByRole('timer', { name: 'Pihenőidő' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Pihenő vége, indul a következő sorozat' }));
    await waitFor(() => expect(screen.queryByRole('timer')).toBeNull());

    await userEvent.click(screen.getByRole('button', { name: 'Befejezés' }));
    const finish = await screen.findByRole('dialog');
    await userEvent.click(within(finish).getByRole('button', { name: 'Mentés' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Spontán edzés' }, { timeout: 5000 })).toBeInTheDocument();
    expect(await screen.findByText(/Első rögzített alkalom/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sorozatok javítása' })).toBeInTheDocument();
  }, 30000);

  it('one tap on the home card starts the planned day with targets and the previous weight kept apart', async () => {
    const { router } = await at('/edzesterv');
    await userEvent.click(await screen.findByRole('button', { name: 'Upper/Lower sablonból' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Aktiválás' }, { timeout: 5000 }));
    expect(await screen.findByText('Aktív terv')).toBeInTheDocument();
    await router.navigate('/');
    await userEvent.click(await screen.findByRole('button', { name: 'Edzés indítása' }, { timeout: 5000 }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/edzes'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Felsőtest A' }, { timeout: 5000 })).toBeInTheDocument();
    const open = screen.getAllByRole('region').find((r) => within(r).queryByRole('listitem', { name: '1. sorozat' }));
    expect(open).toBeDefined();
    expect(within(open!).getByText(/Előző:/)).toHaveTextContent('nincs adat');
    expect(within(open!).getByText(/^Cél:/)).toBeInTheDocument();
    expect(screen.getByText(/0\/\d+ sorozat/)).toBeInTheDocument();
  }, 30000);
});
