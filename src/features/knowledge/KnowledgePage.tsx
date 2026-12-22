import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { articleBySlug, searchArticles } from '@/domain/knowledge/articles';
import { Button } from '@/ui/components/button';
import { Input } from '@/ui/components/field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody } from '@/ui/components/panel';

const NOTE = 'Általános edzéselméleti tájékoztatás, nem egészségügyi tanács vagy diagnózis.';

export function KnowledgePage() {
  const [q, setQ] = useState('');
  const list = searchArticles(q);
  return (
    <Page title="Tudástár" lead={`Rövid magyarázatok a módszertanhoz, forrásokkal. Offline is elérhető. ${NOTE}`}>
      <Input type="search" aria-label="Keresés a tudástárban" placeholder="Keresés, pl. RIR, deload, volumen" value={q} onChange={(e) => setQ(e.target.value)} />
      {list.length === 0 ? <p className="text-sm text-muted">Nincs találat.</p> : (
        <ul className="flex flex-col divide-y divide-line rounded-[var(--radius-panel)] border border-line bg-surface">
          {list.map((a) => (
            <li key={a.slug}>
              <Link to={`/tovabbiak/tudastar/${a.slug}`} className="flex min-h-11 flex-col px-4 py-3 hover:bg-raised/60">
                <span className="font-semibold">{a.title}</span>
                <span className="line-clamp-2 text-sm text-muted">{a.body[0]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

export function ArticlePage() {
  const { slug = '' } = useParams();
  const a = articleBySlug(slug);
  if (!a) return <Page title="Tudástár"><p className="text-muted">A cikk nem található.</p><Button asChild variant="secondary" className="self-start"><Link to="/tovabbiak/tudastar">Vissza a tudástárhoz</Link></Button></Page>;
  return (
    <Page title={a.title}>
      <Panel aria-label="Cikk">
        <PanelBody className="flex flex-col gap-3 text-[15px] leading-relaxed">
          {a.body.map((p) => <p key={p}>{p}</p>)}
          <h2 className="mt-2 text-sm font-semibold">Hogyan használja az alkalmazás?</h2>
          <p className="text-muted">{a.app}</p>
          {a.sources.length ? (
            <>
              <h2 className="mt-2 text-sm font-semibold">Források</h2>
              <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-muted">{a.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer noopener" className="underline underline-offset-2">{s.label}</a></li>)}</ul>
            </>
          ) : null}
          <p className="text-xs text-muted">{NOTE}</p>
        </PanelBody>
      </Panel>
      <Button asChild variant="ghost" className="self-start"><Link to="/tovabbiak/tudastar">Vissza a tudástárhoz</Link></Button>
    </Page>
  );
}
