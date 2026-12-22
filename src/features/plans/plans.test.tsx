import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AppRoot } from '@/app/AppRoot';
import { PreferencesProvider } from '@/app/PreferencesProvider';
import { routes } from '@/app/routes';
import { validateProfile } from '@/domain/profile/validate';

async function at(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<PreferencesProvider><AppRoot gateway={null}><RouterProvider router={router} /></AppRoot></PreferencesProvider>);
  await screen.findByRole('heading', { level: 1 });
  return router;
}

describe('plan editor flow', () => {
  it('template → edit → save as version 2 → undo → activate → skip advances the next day', async () => {
    const router = await at('/edzesterv');
    expect(await screen.findByText('Nincs aktív edzésterv')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Upper/Lower sablonból' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Upper/Lower' }, { timeout: 5000 })).toBeInTheDocument();
    expect(router.state.location.pathname).toMatch(/^\/edzesterv\/[0-9a-f-]{36}$/);

    const save = screen.getByRole('button', { name: 'Mentés új verzióként' });
    expect(save).toBeDisabled();
    const firstDay = screen.getByRole('region', { name: 'Felsőtest A' });
    const sets = within(firstDay).getAllByLabelText('Munkasorozat')[0]!;
    await userEvent.clear(sets);
    await userEvent.type(sets, '5');
    expect(await screen.findByText(/Mentetlen módosítás/)).toBeInTheDocument();
    await userEvent.click(save);
    await waitFor(() => expect(document.querySelector('[role=status]')?.textContent).toBe('Mentve: 2. verzió.'), { timeout: 8000 });
    await userEvent.click(screen.getByRole('button', { name: /Visszavonás/ }));
    await waitFor(() => expect(document.querySelector('[role=status]')?.textContent).toMatch(/^Visszavonva: 3\. verzió/), { timeout: 8000 });
    await waitFor(() => expect(within(screen.getByRole('region', { name: 'Felsőtest A' })).getAllByLabelText('Munkasorozat')[0]).toHaveValue('3'));

    await userEvent.click(screen.getByRole('button', { name: 'Aktiválás' }));
    expect(await screen.findByText('Aktív terv')).toBeInTheDocument();
    await router.navigate('/edzesterv');
    expect(await screen.findByText('Aktív: Upper/Lower')).toBeInTheDocument();
    expect(screen.getByText('Felsőtest A', { selector: 'p' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Kihagyás/ }));
    await waitFor(() => expect(screen.getByText('Alsótest A', { selector: 'p' })).toBeInTheDocument());

    await router.navigate('/');
    await waitFor(() => expect(screen.getByText('Alsótest A')).toBeInTheDocument());
  }, 30_000);

  it('invalid ranges block saving with a Hungarian message', async () => {
    await at('/edzesterv');
    await userEvent.click(await screen.findByRole('button', { name: 'Új üres terv' }));
    await screen.findByRole('heading', { level: 1, name: 'Új edzésterv' });
    await userEvent.click(screen.getByRole('button', { name: /Gyakorlat hozzáadása/ }));
    await userEvent.click(screen.getByRole('switch', { name: 'Csak a saját eszközeimmel' }));
    await userEvent.type(screen.getByRole('searchbox', { name: 'Keresés a gyakorlatok között' }), 'fekvőtámasz');
    await userEvent.click(screen.getByRole('button', { name: 'Fekvőtámasz kiválasztása' }));
    const min = screen.getAllByLabelText('Ism. min')[0]!;
    await userEvent.clear(min);
    await userEvent.type(min, '20');
    expect(await screen.findByText('A maximum ismétlés nem lehet kisebb a minimumnál.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mentés új verzióként' })).toBeDisabled();
  });
});

describe('profile', () => {
  it('everything optional; values validated', () => {
    const empty = { height_cm: null, birth_year: null, experience: null, goal: null, target_weight_kg: null, target_date: null, weight_milestones: null, limitations: null, avoid_patterns: [], preferred_minutes: null, timezone: 'Europe/Budapest' };
    expect(validateProfile(empty, 2026)).toEqual([]);
    expect(validateProfile({ ...empty, height_cm: 50, preferred_minutes: 5 }, 2026)).toHaveLength(2);
  });

  it('saves the profile and a muscle priority', async () => {
    await at('/edzesterv/profil');
    await userEvent.selectOptions(screen.getByLabelText('Edzéscél'), 'strength');
    await userEvent.click(screen.getByRole('button', { name: 'Csípőhajlítás' }));
    await userEvent.click(screen.getByRole('button', { name: 'Mentés' }));
    expect(await screen.findByText('Profil mentve.')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Oldalsó váll prioritása'), '3');
    await waitFor(() => expect(screen.getByLabelText('Oldalsó váll prioritása')).toHaveValue('3'));
  });
});
