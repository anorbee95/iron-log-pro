import type { RouteObject } from 'react-router';
import { AppShell } from '@/app/layout/AppShell';
import { MORE_ITEMS } from '@/app/navigation';
import { HomePage } from '@/features/home/HomePage';
import { MorePage } from '@/features/more/MorePage';
import { NotFoundPage } from '@/features/NotFoundPage';
import { FeaturePlaceholder } from '@/features/placeholder/FeaturePlaceholder';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { DataPage } from '@/features/data/DataPage';
import { CatalogPage } from '@/features/exercises/CatalogPage';
import { ExerciseDetailPage } from '@/features/exercises/ExerciseDetailPage';
import { ExerciseFormPage } from '@/features/exercises/ExerciseFormPage';
import { EquipmentPage } from '@/features/equipment/EquipmentPage';
import { SearchPage } from '@/features/search/SearchPage';
import { PlansPage } from '@/features/plans/PlansPage';
import { PlanEditorPage } from '@/features/plans/PlanEditorPage';
import { ProfilePage } from '@/features/profile/ProfilePage';
import { CyclesPage } from '@/features/cycles/CyclesPage';
import { MethodPage } from '@/features/method/MethodPage';
import { GeneratorPage } from '@/features/generator/GeneratorPage';
import { WorkoutPage } from '@/features/workout/WorkoutPage';
import { SummaryPage } from '@/features/workout/SummaryPage';
import { ProgressPage } from '@/features/progress/ProgressPage';
import { ExerciseStatsPage } from '@/features/progress/ExerciseStatsPage';
import { RecordsPage } from '@/features/progress/RecordsPage';
import { MusclesPage } from '@/features/progress/MusclesPage';
import { ReportsPage } from '@/features/progress/ReportsPage';
import { ExportPage } from '@/features/progress/ExportPage';
import { BodyPage } from '@/features/body/BodyPage';
import { PhotosPage } from '@/features/body/PhotosPage';
import { LifestyleSummaryPage } from '@/features/lifestyle/LifestyleSummaryPage';
import { BreaksPage } from '@/features/lifestyle/BreaksPage';
import { NutritionPage } from '@/features/lifestyle/NutritionPage';
import { CoachPage } from '@/features/coach/CoachPage';
import { InboxPage } from '@/features/notifications/InboxPage';
import { ArticlePage, KnowledgePage } from '@/features/knowledge/KnowledgePage';

const moreRoutes: RouteObject[] = MORE_ITEMS.map((item) => ({
  path: item.to.slice(1),
  element:
    item.slug === 'beallitasok' ? (
      <SettingsPage />
    ) : item.slug === 'adatkezeles' ? (
      <DataPage />
    ) : item.slug === 'gyakorlatok' ? (
      <CatalogPage />
    ) : item.slug === 'felszereles' ? (
      <EquipmentPage />
    ) : item.slug === 'taplalkozas' ? (
      <NutritionPage />
    ) : item.slug === 'iron-coach' ? (
      <CoachPage />
    ) : item.slug === 'tudastar' ? (
      <KnowledgePage />
    ) : (
      <FeaturePlaceholder title={item.label} description={item.description} phase={item.phase ?? 0} />
    ),
}));

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'edzes', element: <WorkoutPage /> },
      { path: 'edzes/:sessionId', element: <SummaryPage /> },
      { path: 'edzesterv', element: <PlansPage /> },
      { path: 'edzesterv/profil', element: <ProfilePage /> },
      { path: 'edzesterv/ciklusok', element: <CyclesPage /> },
      { path: 'edzesterv/modszertan', element: <MethodPage /> },
      { path: 'edzesterv/generalas', element: <GeneratorPage /> },
      { path: 'edzesterv/:programId', element: <PlanEditorPage /> },
      { path: 'fejlodes', element: <ProgressPage /> },
      { path: 'fejlodes/gyakorlatok', element: <ExerciseStatsPage /> },
      { path: 'fejlodes/rekordok', element: <RecordsPage /> },
      { path: 'fejlodes/izmok', element: <MusclesPage /> },
      { path: 'fejlodes/jelentesek', element: <ReportsPage /> },
      { path: 'fejlodes/export', element: <ExportPage /> },
      { path: 'fejlodes/test', element: <BodyPage /> },
      { path: 'fejlodes/fotok', element: <PhotosPage /> },
      { path: 'fejlodes/osszegzes', element: <LifestyleSummaryPage /> },
      { path: 'edzesterv/kihagyasok', element: <BreaksPage /> },
      { path: 'tovabbiak/tudastar/:slug', element: <ArticlePage /> },
      { path: 'ertesitesek', element: <InboxPage /> },
      { path: 'tovabbiak', element: <MorePage /> },
      ...moreRoutes,
      { path: 'tovabbiak/gyakorlatok/uj', element: <ExerciseFormPage /> },
      { path: 'tovabbiak/gyakorlatok/:id', element: <ExerciseDetailPage /> },
      { path: 'tovabbiak/gyakorlatok/:id/szerkesztes', element: <ExerciseFormPage /> },
      { path: 'kereses', element: <SearchPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
