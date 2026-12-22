import { installGlobalErrorLog } from '@/lib/diagnostics';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import '@/ui/styles/index.css';
import { AppRoot } from '@/app/AppRoot';
import { SupabaseAuthGateway } from '@/app/auth/gateway';
import { PreferencesProvider } from '@/app/PreferencesProvider';
import { routes } from '@/app/routes';
import { UpdatePrompt } from '@/app/UpdatePrompt';
import { getSupabase } from '@/data/remote/supabase';

const router = createBrowserRouter(routes);
const supabase = getSupabase();
const gateway = supabase ? new SupabaseAuthGateway(supabase) : null;
const container = document.getElementById('root');
if (!container) throw new Error('Root element missing');

installGlobalErrorLog();
createRoot(container).render(
  <StrictMode>
    <PreferencesProvider>
      <AppRoot gateway={gateway}>
        <RouterProvider router={router} />
      </AppRoot>
      <UpdatePrompt />
    </PreferencesProvider>
  </StrictMode>,
);
