import { EmptyState } from '@/ui/components/empty-state';
import { Page } from '@/ui/components/page';

interface FeaturePlaceholderProps {
  title: string;
  description: string;
  phase: number;
}

/** Honest placeholder for a destination whose feature is scheduled for a later development phase. */
export function FeaturePlaceholder({ title, description, phase }: FeaturePlaceholderProps) {
  return (
    <Page title={title}>
      <EmptyState title="Ez a rész még fejlesztés alatt áll">
        <p>{description}</p>
        <p className="mt-2">Várható: {phase}. fejlesztési fázis.</p>
      </EmptyState>
    </Page>
  );
}
