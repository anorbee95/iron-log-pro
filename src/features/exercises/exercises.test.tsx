import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AppRoot } from '@/app/AppRoot';
import { PreferencesProvider } from '@/app/PreferencesProvider';
import { routes } from '@/app/routes';
import { SEED_EXERCISES } from '@/domain/exercise/seed';
import { validateExercise } from '@/domain/exercise/validate';
import { ExercisePicker } from './ExercisePicker';
import { buildCatalog } from '@/domain/exercise/catalog';
import { validateEquipment } from '@/domain/equipment/validate';

async function at(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<PreferencesProvider><AppRoot gateway={null}><RouterProvider router={router} /></AppRoot></PreferencesProvider>);
  await screen.findByRole('heading', { level: 1 });
  return router;
}

describe('exercise catalog UI', () => {
  it('lists the full catalog offline and filters by search and muscle', async () => {
    await at('/tovabbiak/gyakorlatok');
    expect(await screen.findByText(`${SEED_EXERCISES.length} gyakorlat`)).toBeInTheDocument();
    await userEvent.type(screen.getByRole('searchbox', { name: 'Keresés a gyakorlatok között' }), 'huzodzkodas');
    expect(screen.getByText(/^\d+ gyakorlat$/).textContent).not.toBe(`${SEED_EXERCISES.length} gyakorlat`);
    expect(screen.getByText('Húzódzkodás')).toBeInTheDocument();
    await userEvent.clear(screen.getByRole('searchbox'));
    await userEvent.type(screen.getByRole('searchbox'), 'xyz nincs');
    expect(screen.getByText('Nincs a szűrésnek megfelelő gyakorlat')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Szűrők törlése' }));
    expect(screen.getByText(`${SEED_EXERCISES.length} gyakorlat`)).toBeInTheDocument();
  });

  it('only-my-equipment with an empty inventory explains why the list is short', async () => {
    await at('/tovabbiak/gyakorlatok');
    await userEvent.click(await screen.findByRole('switch', { name: 'Csak a saját eszközeimmel' }));
    const n = Number((screen.getByText(/^\d+ gyakorlat$/).textContent ?? '0').split(' ')[0]);
    expect(n).toBe(SEED_EXERCISES.filter((e) => e.requires.length === 0).length);
  });

  it('saves favourite, exclusion and a rating on the detail page', async () => {
    await at('/tovabbiak/gyakorlatok/pull_up');
    await userEvent.click(await screen.findByRole('switch', { name: 'Kedvenc' }));
    await userEvent.click(screen.getByRole('switch', { name: 'Kizárva' }));
    expect(await screen.findByText(/A tervgenerátor és a csereajánlatok nem javasolják/)).toBeInTheDocument();
    const group = screen.getByRole('radiogroup', { name: 'Kényelmetlenség' });
    await userEvent.click(within(group).getByRole('radio', { name: /^4/ }));
    await waitFor(() => expect(within(group).getByRole('radio', { name: /^4/ })).toHaveAttribute('aria-checked', 'true'));
  });

  it('rapid preference taps never create duplicate rows', async () => {
    const { makeStore } = await import('@/test/idb');
    const { saveExercisePreference } = await import('@/domain/exercise/preferences');
    const { store } = await makeStore();
    await Promise.all([
      saveExercisePreference(store, 'pull_up', { favorite: true }),
      saveExercisePreference(store, 'pull_up', { excluded: true }),
      saveExercisePreference(store, 'pull_up', { rating: 4 }),
    ]);
    const rows = await store.list('exercise_preferences');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ favorite: true, excluded: true, rating: 4 });
  });

  it('creates a custom exercise from a seed copy and opens it', async () => {
    const router = await at('/tovabbiak/gyakorlatok/uj?alap=db_curl');
    const name = await screen.findByLabelText('Név');
    expect(name).toHaveValue('Bicepszhajlítás kézisúlyzóval (saját)');
    await userEvent.click(screen.getByRole('button', { name: 'Mentés' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Bicepszhajlítás kézisúlyzóval (saját)' })).toBeInTheDocument();
    expect(router.state.location.pathname).toMatch(/^\/tovabbiak\/gyakorlatok\/[0-9a-f-]{36}$/);
  });
});

describe('validation', () => {
  it('custom exercise: name, duplicate, https video, primary not secondary', () => {
    const base = { name_hu: 'Saját', primary_muscle: 'chest', secondary_muscles: [], pattern: 'fly', equipment_requirements: [], difficulty: 2, load_mode: 'external' as const, unilateral: false, instructions: '', common_errors: '', video_url: null, variant_group: null, based_on_ref: null, image_ref: null };
    expect(validateExercise(base, [])).toEqual({});
    expect(validateExercise({ ...base, name_hu: 'x' }, []).name_hu).toBeDefined();
    expect(validateExercise({ ...base, name_hu: 'fekvőtámasz' }, ['Fekvőtámasz']).name_hu).toMatch(/Már van/);
    expect(validateExercise({ ...base, video_url: 'javascript:alert(1)' }, []).video_url).toBeDefined();
    expect(validateExercise({ ...base, video_url: 'http://example.com/v' }, []).video_url).toBeDefined();
    expect(validateExercise({ ...base, video_url: 'https://example.com/v' }, []).video_url).toBeUndefined();
    expect(validateExercise({ ...base, secondary_muscles: ['chest'] }, []).secondary_muscles).toBeDefined();
  });

  it('equipment entries', () => {
    const blank = { kind: 'plate' as const, name: '', bar_mass_kg: null, unit_weight_kg: null, quantity: 2, max_load_kg: null, increment_kg: null, supported_modes: [], constraints: null };
    expect(validateEquipment(blank)).toMatch(/súlyt/);
    expect(validateEquipment({ ...blank, unit_weight_kg: 5 })).toBeNull();
    expect(validateEquipment({ ...blank, unit_weight_kg: 5, quantity: 0 })).toMatch(/darabszám/);
    expect(validateEquipment({ ...blank, kind: 'cable', max_load_kg: 50, increment_kg: 5 })).toMatch(/felső, alsó/);
  });
});

describe('equipment page', () => {
  it('adds plates and a bar, then the calculator shows only buildable weights', async () => {
    await at('/tovabbiak/felszereles');
    const add = async (kind: string, fields: Record<string, string>) => {
      await userEvent.click(screen.getByRole('button', { name: 'Eszköz hozzáadása' }));
      await userEvent.selectOptions(screen.getByLabelText('Eszköz típusa'), kind);
      for (const [label, value] of Object.entries(fields)) {
        const input = screen.getByLabelText(label);
        await userEvent.clear(input);
        await userEvent.type(input, value);
      }
      await userEvent.click(screen.getByRole('button', { name: 'Hozzáadás' }));
    };
    await add('barbell', { 'Saját súly (kg)': '20' });
    await add('plate', { 'Tárcsa súlya (kg)': '5', 'Darabszám': '2' });
    await add('plate', { 'Tárcsa súlya (kg)': '2,5', 'Darabszám': '2' });
    expect(await screen.findByText('Tárcsa 2,5 kg × 2')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Célsúly (kg)'), '36');
    const calc = screen.getByRole('region', { name: 'Súlykalkulátor' });
    expect(within(calc).getByText('35 kg')).toBeInTheDocument();
    expect(within(calc).getByText('Oldalanként: 5 + 2,5')).toBeInTheDocument();
    expect(within(calc).queryByText('36 kg')).not.toBeInTheDocument();
  });
});

describe('ExercisePicker', () => {
  it('selects an exercise for the planner', async () => {
    const picked: string[] = [];
    const caps = new Set(['dumbbells', 'bench'] as const);
    render(<ExercisePicker entries={buildCatalog([], [])} caps={caps} onSelect={(e) => picked.push(e.id)} />);
    await userEvent.type(screen.getByRole('searchbox'), 'fekvenyomás kézisúlyzó');
    await userEvent.click(screen.getByRole('button', { name: 'Fekvenyomás kézisúlyzóval kiválasztása' }));
    expect(picked).toEqual(['db_bench_press']);
  });
});
