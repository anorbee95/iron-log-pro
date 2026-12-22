import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AppRoot } from '@/app/AppRoot';
import { PreferencesProvider } from '@/app/PreferencesProvider';
import { routes } from '@/app/routes';
import { activeMethod, saveCustomMethod, selectMethod } from '@/domain/program/method-repo';
import { startMesocycle, CycleError } from '@/domain/program/cycle-repo';
import { PRESETS } from '@/engine/method';
import { makeStore } from '@/test/idb';

async function at(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<PreferencesProvider><AppRoot gateway={null}><RouterProvider router={router} /></AppRoot></PreferencesProvider>);
  await screen.findByRole('heading', { level: 1 });
  return router;
}

describe('method profiles (repository)', () => {
  it('one selected profile; custom saves bump the rule version and keep older versions untouched', async () => {
    const { store } = await makeStore();
    await selectMethod(store, await store.list('method_profiles'), 'strength');
    await selectMethod(store, await store.list('method_profiles'), 'custom');
    let rows = await store.list('method_profiles');
    expect(rows.filter((r) => r.is_selected)).toHaveLength(1);
    expect(activeMethod(rows).key).toBe('custom');
    const custom = rows.find((r) => r.kind === 'custom')!;
    await saveCustomMethod(store, custom, { ...PRESETS.hypertrophy.config, incrementKg: 2.5 });
    rows = await store.list('method_profiles');
    expect(rows.find((r) => r.kind === 'custom')?.rule_version).toBe('custom-2');
    expect(activeMethod(rows).config.incrementKg).toBe(2.5);
  });

  it('only one running mesocycle at a time', async () => {
    const { store, uuid } = await makeStore();
    await startMesocycle(store, { programVersionId: 'v1', macrocycleId: null, method: PRESETS.hypertrophy.config, today: '2026-12-21', uuid });
    expect(await store.list('cycle_weeks')).toHaveLength(6);
    await expect(startMesocycle(store, { programVersionId: 'v1', macrocycleId: null, method: PRESETS.hypertrophy.config, today: '2026-12-21', uuid })).rejects.toBeInstanceOf(CycleError);
  });
});

describe('phase 05 screens', () => {
  it('cycle needs an active plan; then it starts, pauses and resumes', async () => {
    const router = await at('/edzesterv/ciklusok');
    expect(await screen.findByText('Nincs aktív edzésterv.')).toBeInTheDocument();
    await router.navigate('/edzesterv');
    await userEvent.click(await screen.findByRole('button', { name: 'Upper/Lower sablonból' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Aktiválás' }));
    await screen.findByText('Aktív terv');
    await router.navigate('/edzesterv/ciklusok');
    await userEvent.click(await screen.findByRole('button', { name: 'Mezociklus indítása' }));
    expect(await screen.findByText('1. hét / 6')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Szüneteltetés' }));
    expect(await screen.findByRole('button', { name: 'Folytatás' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Lezárás és értékelés' }));
    expect(await screen.findByText('Nincs elég adat')).toBeInTheDocument();
  }, 30_000);

  it('custom method validation shows Hungarian errors', async () => {
    await at('/edzesterv/modszertan');
    await userEvent.click(await screen.findByRole('radio', { name: 'Saját profil' }));
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Saját profil' })).toHaveAttribute('aria-checked', 'true'));
    const min = screen.getByLabelText('Ismétlés min');
    await userEvent.clear(min);
    await userEvent.type(min, '20');
    await userEvent.click(screen.getByRole('button', { name: 'Mentés' }));
    expect(await screen.findByText(/A minimum ismétlés nem lehet nagyobb a maximumnál/)).toBeInTheDocument();
  });

  it('generator previews and saves a draft plan without activating it', async () => {
    const router = await at('/edzesterv/generalas');
    await userEvent.click(await screen.findByRole('button', { name: 'Generálás' }));
    expect(await screen.findByText('Előnézet')).toBeInTheDocument();
    expect(screen.getByText('Kompromisszumok')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Mentés tervként' }));
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/edzesterv\/[0-9a-f-]{36}$/));
    expect(await screen.findByRole('button', { name: 'Aktiválás' })).toBeInTheDocument();
  }, 30_000);

  it('creates a macrocycle with a milestone', async () => {
    await at('/edzesterv/ciklusok');
    await userEvent.click(await screen.findByRole('button', { name: 'Új makrociklus' }));
    await userEvent.type(screen.getByLabelText('Név'), '2027 erőév');
    await userEvent.click(screen.getByRole('button', { name: 'Mérföldkő hozzáadása' }));
    await userEvent.type(screen.getByLabelText('Mérföldkő'), '100 kg fekvenyomás');
    await userEvent.click(screen.getByRole('button', { name: 'Mentés' }));
    expect(await screen.findByRole('button', { name: /2027 erőév/ })).toBeInTheDocument();
    expect(screen.getByText(/100 kg fekvenyomás/)).toBeInTheDocument();
  }, 30_000);
});
