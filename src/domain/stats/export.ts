import type { Dataset } from './dataset';

// Export (ILP-07-06, spec 5.31–33): one row per logged set. CSV and XLSX carry exactly the same rows;
// dates are ISO (YYYY-MM-DD), units are in the column names, an unknown value is an empty cell.

export const EXPORT_COLUMNS = [
  'Dátum', 'Edzés', 'Edzés állapota', 'Gyakorlat', 'Gyakorlat azonosító', 'Sorozat', 'Típus', 'Teljesítve', 'Súly (kg)', 'Ismétlés', 'RIR', 'Bukás', 'Pihenő utána (s)', 'Edzésidő (s)',
] as const;

export type Cell = string | number | null;

const STATE_HU = { complete: 'teljes', partial: 'részleges', spontaneous: 'spontán' } as const;
const MODE_SUFFIX = { external: '', bodyweight: ' (saját testsúly)', bodyweight_added: ' (plusz súly)', bodyweight_assisted: ' (rásegítés)' } as const;

export function exportRows(ds: Dataset, range?: { start: string; end: string }): Cell[][] {
  const rows: Cell[][] = [];
  for (const s of ds.sessions) {
    if (range && (s.date < range.start || s.date > range.end)) continue;
    for (const e of s.exercises) for (const x of e.sets) {
      rows.push([
        s.date, s.title, STATE_HU[s.state], `${e.nameHu}${MODE_SUFFIX[e.loadMode]}`, e.exerciseRef, x.index + 1, x.setType === 'work' ? 'munka' : 'bemelegítés',
        x.done ? 'igen' : 'nem', x.done ? x.loadKg : null, x.done ? x.reps : null, x.done && x.rir !== null ? (x.rirLowerBound ? '5+' : x.rir) : null,
        x.done ? (x.failed ? 'igen' : 'nem') : null, x.restSeconds, s.durationSeconds,
      ]);
    }
  }
  return rows;
}

/** Semicolon-separated CSV with decimal comma (opens correctly in Hungarian Excel), UTF-8 with BOM. */
export function toCsv(header: readonly string[], rows: readonly Cell[][]): string {
  const cell = (v: Cell) => {
    if (v === null) return '';
    const s = typeof v === 'number' ? String(v).replace('.', ',') : v;
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\ufeff' + [header, ...rows].map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';
}

export function toJson(ds: Dataset, exportedAt: string): string {
  return JSON.stringify({
    format: 'iron-log-pro-stats', version: 1, exportedAt,
    sessions: ds.sessions.map((s) => ({
      id: s.id, date: s.date, title: s.title, state: s.state, durationSeconds: s.durationSeconds,
      exercises: s.exercises.map((e) => ({ exerciseRef: e.exerciseRef, nameHu: e.nameHu, loadMode: e.loadMode, sets: e.sets.map((x) => ({ index: x.index + 1, type: x.setType, done: x.done, loadKg: x.loadKg, reps: x.reps, rir: x.rirLowerBound ? '5+' : x.rir, failed: x.failed, restSeconds: x.restSeconds })) })),
    })),
  }, null, 2);
}

// ---------------------------------------------------------------- minimal XLSX writer (no dependency)

const enc = new TextEncoder();
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(b: Uint8Array): number { let c = 0xffffffff; for (const x of b) c = (CRC_TABLE[(c ^ x) & 0xff] as number) ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

/** Uncompressed ("stored") ZIP archive. */
export function zipStore(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const local = new Uint8Array(30 + name.length);
    const v = new DataView(local.buffer);
    v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true); v.setUint16(8, 0, true);
    v.setUint32(14, crc, true); v.setUint32(18, f.data.length, true); v.setUint32(22, f.data.length, true); v.setUint16(26, name.length, true);
    local.set(name, 30);
    const c = new Uint8Array(46 + name.length);
    const cv = new DataView(c.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, f.data.length, true); cv.setUint32(24, f.data.length, true); cv.setUint16(28, name.length, true); cv.setUint32(42, offset, true);
    c.set(name, 46);
    parts.push(local, f.data);
    central.push(c);
    offset += local.length + f.data.length;
  }
  const cdSize = central.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true); ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
  const all = [...parts, ...central, end];
  const out = new Uint8Array(all.reduce((n, a) => n + a.length, 0));
  let p = 0;
  for (const a of all) { out.set(a, p); p += a.length; }
  return out;
}

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[^\t\n\r\u0020-\uffff]/g, '');
const colName = (i: number) => { let s = ''; for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };

/** One-sheet XLSX with inline strings and numeric cells; a null is an empty cell. */
export function toXlsx(sheetName: string, header: readonly string[], rows: readonly Cell[][]): Uint8Array {
  const rowXml = [header as readonly Cell[], ...rows].map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => {
    if (v === null) return '';
    const ref = `${colName(ci)}${ri + 1}`;
    return typeof v === 'number' ? `<c r="${ref}"><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
  }).join('')}</row>`).join('');
  const files = {
    '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${xml(sheetName.slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetData>${rowXml}</sheetData></worksheet>`,
  };
  return zipStore(Object.entries(files).map(([name, s]) => ({ name, data: enc.encode(s) })));
}
