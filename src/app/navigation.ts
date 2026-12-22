import { Apple, BookOpen, ChartNoAxesCombined, ClipboardList, Dumbbell, DatabaseBackup, Ellipsis, House, Library, Settings, Sparkles, Weight, type LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

/** The five primary destinations — order fixed by product decision 8.x. */
export const PRIMARY_NAV: readonly NavItem[] = [
  { to: '/', label: 'Kezdőlap', icon: House, end: true },
  { to: '/edzes', label: 'Edzés', icon: Dumbbell },
  { to: '/edzesterv', label: 'Edzésterv', icon: ClipboardList },
  { to: '/fejlodes', label: 'Fejlődés', icon: ChartNoAxesCombined },
  { to: '/tovabbiak', label: 'Továbbiak', icon: Ellipsis },
];

export interface MoreItem extends NavItem {
  slug: string;
  description: string;
  /** Development phase that delivers the feature; null when already available. */
  phase: number | null;
}

export const MORE_ITEMS: readonly MoreItem[] = [
  { slug: 'iron-coach', to: '/tovabbiak/iron-coach', label: 'Iron Coach', icon: Sparkles, phase: null, description: 'Ajánlások indoklással, csak jóváhagyás után módosít.' },
  { slug: 'taplalkozas', to: '/tovabbiak/taplalkozas', label: 'Táplálkozás és aktivitás', icon: Apple, phase: null, description: 'Kalória, makrók, saját ételek, lépés és folyadék.' },
  { slug: 'gyakorlatok', to: '/tovabbiak/gyakorlatok', label: 'Gyakorlatkatalógus', icon: Library, phase: null, description: '132 gyakorlat leírással, szűrőkkel, saját gyakorlatok.' },
  { slug: 'felszereles', to: '/tovabbiak/felszereles', label: 'Felszerelés', icon: Weight, phase: null, description: 'Felszerelésleltár és súlykalkulátor.' },
  { slug: 'tudastar', to: '/tovabbiak/tudastar', label: 'Tudástár', icon: BookOpen, phase: null, description: 'Kereshető magyarázatok a módszertanhoz.' },
  { slug: 'adatkezeles', to: '/tovabbiak/adatkezeles', label: 'Adatkezelés és mentés', icon: DatabaseBackup, phase: null, description: 'Szinkron állapota, JSON-mentés, visszaállítás, kijelentkezés.' },
  { slug: 'beallitasok', to: '/tovabbiak/beallitasok', label: 'Beállítások', icon: Settings, phase: null, description: 'Megjelenés, edzés, értesítések, adatok, zár; haladó beállítások.' },
];
