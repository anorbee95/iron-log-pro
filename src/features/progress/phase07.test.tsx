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

describe('statistics (ILP-07)', () => {
  it('empty dashboard is honest; after a logged spontaneous workout the fixed cards, muscles and export reflect it', async () => {
    const router = await at('/fejlodes');
    expect(await screen.findByText('Még nincs rögzített edzés')).toBeInTheDocument();
    const tile = (label: string) => screen.getByText(label, { selector: 'dt' }).parentElement as HTMLElement;
    expect(within(tile('Tervteljesítés')).getByText('nincs lezárt tervezett nap')).toBeInTheDocument();
    expect(within(tile('Átlagos RIR')).getByText('–')).toBeInTheDocument();

    await router.navigate('/edzes');
    await userEvent.click(await screen.findByRole('button', { name: 'Üres edzés' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Gyakorlat hozzáadása' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByRole('searchbox', { name: 'Keresés a gyakorlatok között' }), 'Fekvőtámasz');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Fekvőtámasz kiválasztása' }));
    const card = await screen.findByRole('region', { name: 'Fekvőtámasz' });
    const set1 = within(card).getByRole('listitem', { name: '1. sorozat' });
    await userEvent.type(within(set1).getByLabelText('Ismétlés'), '12');
    await userEvent.click(within(set1).getByRole('button', { name: '1' }));
    await userEvent.click(within(set1).getByRole('button', { name: '1. sorozat kész' }));
    await userEvent.click(screen.getByRole('button', { name: 'Befejezés' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Mentés' }));
    await screen.findByText(/Első rögzített alkalom/, {}, { timeout: 5000 });

    await router.navigate('/fejlodes');
    await waitFor(() => expect(within(tile('Spontán edzés')).getByText('1')).toBeInTheDocument());
    expect(within(tile('Tervezett edzés')).getByText('0')).toBeInTheDocument();
    expect(within(tile('Munkasorozat')).getByText('1')).toBeInTheDocument();
    expect(within(tile('Átlagos RIR')).getByText('1')).toBeInTheDocument();
    expect(within(tile('Tervteljesítés')).getByText('–')).toBeInTheDocument();

    await router.navigate('/fejlodes/izmok');
    const chest = (await screen.findByText('Mell', { selector: 'span' })).closest('li') as HTMLElement;
    expect(chest).toHaveTextContent('1 közvetlen');
    expect((screen.getByText('Tricepsz', { selector: 'span' }).closest('li') as HTMLElement)).toHaveTextContent('0 közvetlen');

    await router.navigate('/fejlodes/export');
    expect(await screen.findByText(/sor, 1 edzés/)).toHaveTextContent('3 sor, 1 edzés');
    expect(screen.getByRole('button', { name: 'XLSX letöltése' })).toBeInTheDocument();

    await router.navigate('/fejlodes/rekordok');
    expect(await screen.findByText('Ebben a hatókörben még nincs rekord.')).toBeInTheDocument();
  }, 40000);
});
