import { Info } from 'lucide-react';
import { Link } from 'react-router';

/** Small info icon that opens the matching knowledge-base article (ILP-09-05). */
export function InfoLink({ slug, label }: { slug: string; label: string }) {
  return (
    <Link to={`/tovabbiak/tudastar/${slug}`} aria-label={`Tudástár: ${label}`} title={label} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:text-text">
      <Info aria-hidden className="size-5" />
    </Link>
  );
}
