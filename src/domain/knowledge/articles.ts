import { searchKey } from '@/domain/exercise/catalog';

// Searchable knowledge base (ILP-09-05). Offline (bundled), Hungarian, short. Each article separates
// what the cited literature says from what this app does by default (engineering assumptions).
// No medical diagnosis or treatment advice.

export interface Source { label: string; url: string }
export interface Article { slug: string; title: string; tags: string[]; body: string[]; app: string; sources: Source[] }

const ACSM_2009: Source = { label: 'ACSM (2009): Progression models in resistance training for healthy adults. Med Sci Sports Exerc 41(3):687–708', url: 'https://pubmed.ncbi.nlm.nih.gov/19204579/' };

export const ARTICLES: Article[] = [
  {
    slug: 'rir', title: 'RIR – ismétlés tartalékban', tags: ['rir', 'rpe', 'intenzitás', 'tartalék', 'bukás'],
    body: [
      'A RIR (repetitions in reserve) azt mutatja, hány további szabályos ismétlést tudtál volna még megcsinálni a sorozat végén. RIR 0 = nem ment volna több, RIR 2 = még kettő ment volna.',
      'A RIR-alapú becslés gyakorlattal pontosabb, és közel a bukáshoz jellemzően megbízhatóbb, mint távol tőle. Edzésnaplóban arra jó, hogy a terhelést napról napra a tényleges állapothoz igazítsd.',
    ],
    app: 'Az alkalmazásban a RIR 0–5 és 5+ lehet, a bukás külön jelölés. A RIR üresen maradhat; ilyenkor a progressziós javaslat alacsony bizonyosságú, és a célértéket soha nem írja be tényleges értékként.',
    sources: [
      { label: 'Zourdos és mtsai (2016): Novel resistance training–specific RPE scale measuring repetitions in reserve. J Strength Cond Res 30(1):267–275', url: 'https://pubmed.ncbi.nlm.nih.gov/26049792/' },
      { label: 'Helms és mtsai (2016): Application of the RIR-based RPE scale for resistance training. Strength Cond J 38(4):42–49', url: 'https://ro.ecu.edu.au/ecuworkspost2013/2114' },
    ],
  },
  {
    slug: 'dupla-progresszio', title: 'Dupla progresszió', tags: ['progresszió', 'súlyemelés', 'ismétléstartomány', 'túlterhelés'],
    body: [
      'A progresszív túlterhelés lényege, hogy a terhelés idővel fokozatosan nő. A dupla progresszió ennek egyszerű formája: egy ismétléstartományon belül előbb az ismétlésszám nő, és amikor minden sorozat eléri a tartomány tetejét, a súly emelkedik, az ismétlés pedig újra az alsó határ közelébe kerül.',
    ],
    app: 'Az alkalmazás akkor javasol emelést, ha minden előírt munkasorozat elérte a tartomány tetejét, és a rögzített RIR legalább a cél. Csak olyan súlyt javasol, amelyet a felszerelésed ténylegesen kiad; a szokásosnál nagyobb lépést külön jelez. Semmit nem alkalmaz jóváhagyás nélkül.',
    sources: [ACSM_2009],
  },
  {
    slug: 'mezociklus', title: 'Mezociklus és periodizáció', tags: ['mezociklus', 'ciklus', 'periodizáció', 'makrociklus', 'hét'],
    body: [
      'A periodizáció a terhelés tervezett változtatása időszakokra bontva. A mezociklus néhány hetes blokk (az alkalmazásban alapból 6 hét), a makrociklus hosszabb távú cél mérföldkövekkel.',
    ],
    app: 'A ciklus hete csak akkor lép tovább, ha a hét minden tervezett napja teljesítve vagy kihagyva van; a kihagyás nem teljesítés. A heti RIR-célok csökkennek, az utolsó hét alapból deload.',
    sources: [ACSM_2009],
  },
  {
    slug: 'deload', title: 'Deload és könnyített nap', tags: ['deload', 'regeneráció', 'fáradás', 'könnyített nap', 'pihenő hét'],
    body: [
      'A deload csökkentett edzésterhelésű időszak, amelynek célja a felgyűlt fáradás mérséklése és a további edzésre való felkészülés. Gyakorlati szakértők konszenzusa szerint jellemzően a volumen és/vagy az intenzitás csökkentésével történik; tervezetten vagy a teljesítmény és a közérzet alapján is beiktatható.',
    ],
    app: 'Az alkalmazás tervezett deloadja kevesebb sorozatot és kisebb súlyt jelent (a szorzók a Módszertanban állíthatók). A könnyített nap egyetlen edzésre szól, és csak akkor lép életbe, ha elfogadod.',
    sources: [{ label: 'Bell és mtsai (2023): Integrating deloading into strength and physique sports training programmes – Delphi consensus. Sports Med Open 9:87', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10511399/' }],
  },
  {
    slug: 'volumen', title: 'Heti volumen: közvetlen és közvetett sorozat', tags: ['volumen', 'sorozat', 'izomcsoport', 'heti', 'közvetett'],
    body: [
      'A heti munkasorozatok száma izomcsoportonként az egyik leggyakrabban használt volumenmérő. Metaanalízis szerint a heti sorozatszám növelésével – egy határig – nő az izomnövekedés mértéke; a pontos optimum egyénenként és helyzetenként eltér.',
    ],
    app: 'Az alkalmazás egy munkasorozatot csak a gyakorlat fő célizmának számol közvetlenként. A másodlagos izmok becsült, sorozatonként 0,5-ös közvetett értéke külön mezőben látszik, és nem adódik hozzá a közvetlenhez (mérnöki feltételezés). A heti cél a profilban állítható.',
    sources: [{ label: 'Schoenfeld, Ogborn, Krieger (2017): Dose-response relationship between weekly resistance training volume and increases in muscle mass. J Sports Sci 35(11):1073–1082', url: 'https://doi.org/10.1080/02640414.2016.1210197' }],
  },
  {
    slug: 'becsult-1rm', title: 'Becsült 1RM (Epley)', tags: ['1rm', 'e1rm', 'epley', 'maximális erő', 'becslés'],
    body: [
      'Az 1RM az a legnagyobb súly, amellyel egy szabályos ismétlés elvégezhető. Ismétlésszámból becsülhető; az ilyen képletek az alacsonyabb ismétlésszámoknál pontosabbak, és gyakorlatonként eltérő pontosságúak lehetnek.',
    ],
    app: 'Az alkalmazás az Epley-képletet (súly × (1 + ismétlés / 30)) csak 2–10 ismétléses, nem bukott munkasorozatokra használja, és mindig becslésként, szaggatott vonallal jelöli.',
    sources: [{ label: 'LeSuer és mtsai (1997): The accuracy of prediction equations for estimating 1-RM performance in the bench press, squat, and deadlift. J Strength Cond Res 11(4):211–213', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3761544/' }],
  },
  {
    slug: 'pihenoido', title: 'Pihenőidő a sorozatok között', tags: ['pihenő', 'pihenőidő', 'időzítő', 'timer'],
    body: [
      'Rövidebb pihenő mellett a következő sorozatban jellemzően kisebb súllyal vagy kevesebb ismétléssel lehet dolgozni. Összefoglaló elemzések szerint izomnövekedés szempontjából a nagyjából 60–90 másodpercnél hosszabb pihenőnek lehet kis előnye, efölött a különbség csekély.',
    ],
    app: 'Az alapértelmezett pihenő 150 másodperc, gyakorlatonként és edzésenként felülírható. A tényleges pihenőt az alkalmazás csak a „Stop” vagy „Kezdés” megnyomásakor méri; különben ismeretlenként tárolja.',
    sources: [
      { label: 'Grgic és mtsai (2017): The effects of short versus long inter-set rest intervals on muscle hypertrophy. Eur J Sport Sci 17(8):983–993', url: 'https://pubmed.ncbi.nlm.nih.gov/28641044/' },
      { label: 'Singer és mtsai (2024): Give it a rest – Bayesian meta-analysis on inter-set rest interval duration. Front Sports Act Living 6:1429789', url: 'https://pubmed.ncbi.nlm.nih.gov/39205815/' },
    ],
  },
  {
    slug: 'gyakorisag', title: 'Edzésgyakoriság', tags: ['gyakoriság', 'heti edzés', 'frekvencia'],
    body: [
      'A gyakoriság azt jelenti, hányszor edzel egy izomcsoportot egy héten. Metaanalízis szerint – azonos körülmények mellett – a hetente legalább kétszeri edzésnek kedvezőbb lehet a hatása az izomnövekedésre, mint a heti egyszerinek.',
    ],
    app: 'Az Izomcsoportok nézet az átlagos heti gyakoriságot mutatja: hány edzésen volt legalább egy közvetlen sorozat az adott izomra.',
    sources: [{ label: 'Schoenfeld, Ogborn, Krieger (2016): Effects of resistance training frequency on measures of muscle hypertrophy. Sports Med 46(11):1689–1697', url: 'https://pubmed.ncbi.nlm.nih.gov/27102172/' }],
  },
  {
    slug: 'visszateres', title: 'Visszatérés kihagyás után', tags: ['visszatérés', 'kihagyás', 'betegség', 'szabadság', 'szünet'],
    body: [
      'Hosszabb kihagyás után érdemes fokozatosan visszaépíteni a terhelést. Ha betegség vagy fájdalom miatt maradt ki az edzés, a visszatérésről orvos vagy gyógytornász tud személyre szóló tanácsot adni.',
    ],
    app: 'Az alkalmazás 14 napnál hosszabb szünet után kisebb kezdősúlyt javasol (14–27 nap: kb. −10 %, 28–55 nap: kb. −20 %, 56+ nap: kb. −30 %). Ezek mérnöki kiindulópontok, nem orvosi előírások; a javaslatot te hagyod jóvá.',
    sources: [ACSM_2009],
  },
  {
    slug: 'stagnalas', title: 'Stagnálás és trend', tags: ['stagnálás', 'trend', 'fejlődés', 'plató'],
    body: [
      'Egyetlen gyengébb edzés még nem jelent stagnálást: a teljesítményt napi tényezők (alvás, stressz, étkezés) is befolyásolják. Trendről több, összehasonlítható edzés alapján érdemes beszélni.',
    ],
    app: 'Az alkalmazás csak összehasonlítható edzéseket vet össze (ugyanaz a gyakorlat, deload nélkül). Kevés adatnál nincs jelzés, kevésnél előzetes, alacsony bizonyosságú jelzés, és csak elegendő edzésnél mond trendet. Stagnálásnál cserét vagy deloadot javasolhat, kényszerítés nélkül.',
    sources: [ACSM_2009],
  },
  {
    slug: 'iron-coach', title: 'Hogyan dolgozik az Iron Coach?', tags: ['iron coach', 'ajánlás', 'jóváhagyás', 'bizonyosság', 'prioritás'],
    body: [
      'Az Iron Coach helyi, determinisztikus szabályokkal dolgozik; külső mesterséges intelligenciát nem használ, és az adataid nem hagyják el az eszközt emiatt.',
      'Prioritás: biztonság és felszerelés > regeneráció és deload > adatminőség > progresszió > volumen > ütemezés és hatékonyság. Ütközéskor a magasabb prioritású javaslat nyer, a háttérbe szorultat a részletekben megnevezi.',
      'Minden javaslat jelzi a bizonyosságot (alacsony / közepes / magas), a forrásadatot és az indoklást. Az edzéstervet csak elfogadás után módosítja, új tervverzióként, amely azonnal visszavonható. Az elutasított javaslat új, releváns adat nélkül nem tér vissza.',
    ],
    app: 'A javaslatok kikapcsolhatók a Módszertan oldalon; a korábban elfogadott ajánlások története megmarad.',
    sources: [],
  },
];

export function searchArticles(query: string): Article[] {
  const q = searchKey(query);
  if (!q) return ARTICLES;
  return ARTICLES.filter((a) => searchKey([a.title, ...a.tags, ...a.body, a.app].join(' ')).includes(q));
}

export const articleBySlug = (slug: string) => ARTICLES.find((a) => a.slug === slug) ?? null;
