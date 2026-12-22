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
const panel = (name: string) => screen.getByRole('heading', { level: 2, name }).closest('section') as HTMLElement;

describe('body and lifestyle (ILP-08)', () => {
  it('weight: save and correct the same date; measurement: partial stays a local draft across a restart', async () => {
    const first = await at('/fejlodes/test');
    const weight = await waitFor(() => panel('Testsúly'));
    const kg = within(weight).getByRole('textbox', { name: /^Testsúly/ });
    await userEvent.type(kg, '82,4');
    await userEvent.click(within(weight).getByRole('button', { name: 'Mentés' }));
    expect(await within(weight).findByText(/mérés rögzítve/)).toBeInTheDocument();
    await userEvent.type(within(weight).getByRole('textbox', { name: /^Testsúly/ }), '82,1');
    await userEvent.click(within(weight).getByRole('button', { name: 'Mentés' }));
    expect(await within(weight).findByText(/mérés javítva/)).toBeInTheDocument();
    expect(within(weight).getAllByRole('button', { name: /javítása$/ })).toHaveLength(1);
    expect(within(weight).getByText('82,1 kg')).toBeInTheDocument();

    const m = panel('Testméretek');
    await userEvent.type(within(m).getByLabelText(/^Derék \(mért\)/), '84');
    await userEvent.type(within(m).getByLabelText(/^Testzsír \(becslés\)/), '18');
    await userEvent.click(within(m).getByRole('button', { name: 'Mérés mentése' }));
    expect(await within(m).findByText(/Részleges mérés piszkozatként mentve.*Hiányzik: mellkas, csípő, kar, comb/)).toBeInTheDocument();
    first.view.unmount();

    await at('/fejlodes/test');
    const m2 = await waitFor(() => panel('Testméretek'));
    expect(within(m2).getByLabelText(/^Derék \(mért\)/)).toHaveValue('84');
    expect(within(m2).getByText('Még nincs teljes mérés.')).toBeInTheDocument();
  }, 30000);

  it('nutrition: own food scaled by amount, daily total; breaks: add and filter', async () => {
    const { router } = await at('/tovabbiak/taplalkozas');
    await userEvent.click(screen.getByRole('radio', { name: 'Ételek' }));
    const foods = await waitFor(() => panel('Saját ételek'));
    await userEvent.type(within(foods).getByLabelText('Név'), 'Zabpehely');
    await userEvent.type(within(foods).getByLabelText('kcal / adag'), '370');
    await userEvent.type(within(foods).getByLabelText('Fehérje (g)'), '13');
    await userEvent.click(within(foods).getByRole('button', { name: 'Étel mentése' }));
    expect(await within(foods).findByText('Étel mentve.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: 'Napló' }));
    const add = await waitFor(() => panel('Bejegyzés hozzáadása'));
    expect(within(panel('Napi összesítő')).getByText(/nincs rögzített étkezés – ez nem jelent nullát/)).toBeInTheDocument();
    await userEvent.selectOptions(within(add).getByLabelText('Étel'), 'Zabpehely (100 g)');
    await userEvent.type(within(add).getByLabelText('Mennyiség (g)'), '150');
    expect(within(add).getByText(/Számolt érték: 555 kcal · F 19,5 g/)).toBeInTheDocument();
    await userEvent.click(within(add).getByRole('button', { name: 'Hozzáadás' }));
    await waitFor(() => expect(within(panel('Napi összesítő')).getByText(/^555 kcal · F 19,5 g/)).toBeInTheDocument());

    await router.navigate('/edzesterv/kihagyasok');
    const br = await waitFor(() => panel('Új időszak'));
    await userEvent.click(within(br).getByRole('radio', { name: 'Szabadság' }));
    await userEvent.type(within(br).getByLabelText(/Megjegyzés/), 'Síelés');
    await userEvent.click(within(br).getByRole('button', { name: 'Mentés' }));
    const list = panel('Korábbi időszakok');
    expect(await within(list).findByText('Síelés')).toBeInTheDocument();
    await userEvent.click(within(list).getByRole('radio', { name: 'Betegség' }));
    expect(within(list).getByText('Nincs rögzített kihagyás.')).toBeInTheDocument();
  }, 30000);
});
