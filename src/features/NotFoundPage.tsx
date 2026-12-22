import { Link } from 'react-router';
import { Button } from '@/ui/components/button';
import { EmptyState } from '@/ui/components/empty-state';
import { Page } from '@/ui/components/page';

export function NotFoundPage() {
  return (
    <Page title="Nincs ilyen oldal">
      <EmptyState title="A keresett oldal nem létezik" action={<Button asChild><Link to="/">Vissza a kezdőlapra</Link></Button>}>
        Lehet, hogy elírás van a címben, vagy az oldal áthelyezésre került.
      </EmptyState>
    </Page>
  );
}
