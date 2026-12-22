import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { useCatalog } from '@/app/data/useTable';
import { Button } from '@/ui/components/button';
import { Page } from '@/ui/components/page';
import { ExerciseList } from './ExerciseList';

export function CatalogPage() {
  const catalog = useCatalog();
  return (
    <Page
      title="Gyakorlatok"
      actions={<Button asChild variant="secondary" size="icon" aria-label="Saját gyakorlat"><Link to="/tovabbiak/gyakorlatok/uj"><Plus /></Link></Button>}
    >
      {catalog ? (
        <ExerciseList entries={catalog.entries} caps={catalog.caps} renderItem={(e, content) => <Link to={`/tovabbiak/gyakorlatok/${e.id}`} className="flex hover:bg-raised/60">{content}</Link>} />
      ) : null}
    </Page>
  );
}
