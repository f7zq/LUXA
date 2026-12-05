// Bringing the library in from a file (phase 12, the import half of import/export). The page reads the CSV, the
// server decides what a row means: the same call previews without writing, then writes the batch the owner saw.
// Nothing is stored until the owner presses the import button, and a row with a problem is skipped, never guessed at.
import { useCallback, useRef, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { exportLibrary, importLibrary, type ImportReport } from './api';

const COLUMNS = ['slug', 'kind', 'title_ar', 'title_en', 'level', 'minutes', 'published', 'body_ar', 'body_en'] as const;
const BATCH = 200;
const MAX_ROWS = 2000;

/** A CSV file as rows of fields: quotes hold commas and newlines, and a doubled quote is one quote. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((f) => f.trim() !== ''));
}

/** The file's rows as the server's row objects, keyed by the header line. */
export function rowsFromCsv(text: string): { rows: Record<string, string>[]; missing: string[] } {
  const table = parseCsv(text);
  if (table.length === 0) return { rows: [], missing: ['slug', 'title_ar'] };
  const head = table[0].map((h) => h.trim().toLowerCase());
  const missing = ['slug', 'title_ar'].filter((c) => !head.includes(c));
  if (missing.length > 0) return { rows: [], missing };
  const rows = table.slice(1).map((line) => {
    const o: Record<string, string> = {};
    for (const col of COLUMNS) {
      const at = head.indexOf(col);
      if (at >= 0) o[col] = (line[at] ?? '').trim();
    }
    return o;
  });
  return { rows, missing: [] };
}

const empty = (): ImportReport => ({ dry: true, rows: 0, created: 0, updated: 0, failed: 0, errors: [] });

export function Import() {
  const { t } = useSettings();
  const { me } = useAuth();
  const staff = (me?.roles ?? []).some((r) => r === 'owner' || r === 'admin');
  useTitle(t('impTitle'));
  const file = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [rows, setRows] = useState<Record<string, string>[] | null>(null);
  const [preview, setPreview] = useState<ImportReport>(empty);
  const [done, setDone] = useState<ImportReport | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');

  const reset = () => { setRows(null); setPreview(empty()); setDone(null); setName(''); if (file.current) file.current.value = ''; };

  const run = useCallback(async (all: Record<string, string>[], dry: boolean): Promise<ImportReport> => {
    const total = empty();
    total.dry = dry;
    for (let i = 0; i < all.length; i += BATCH) {
      const part = all.slice(i, i + BATCH);
      const r = await importLibrary(part, dry);
      total.rows += r.rows;
      total.created += r.created;
      total.updated += r.updated;
      total.failed += r.failed;
      total.errors = total.errors.concat(r.errors.map((e) => ({ row: e.row + i, code: e.code })));
    }
    return total;
  }, []);

  const pick = async (f: File | null) => {
    setNote('');
    setDone(null);
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) { setNote(t('impTooBig')); return; }
    const text = await f.text();
    const parsed = rowsFromCsv(text);
    if (parsed.missing.length > 0) { setNote(t('impMissing').replace('{c}', parsed.missing.join(', '))); setRows(null); return; }
    if (parsed.rows.length === 0) { setNote(t('impEmpty')); setRows(null); return; }
    if (parsed.rows.length > MAX_ROWS) { setNote(t('impTooMany').replace('{n}', String(MAX_ROWS))); setRows(null); return; }
    setName(f.name);
    setRows(parsed.rows);
    setBusy('preview');
    try { setPreview(await run(parsed.rows, true)); }
    catch { setNote(t('errGeneric')); setRows(null); }
    finally { setBusy(''); }
  };

  const store = async () => {
    if (!rows) return;
    setBusy('import');
    setNote('');
    try {
      const r = await run(rows, false);
      setDone(r);
      setRows(null);
    } catch { setNote(t('errGeneric')); }
    finally { setBusy(''); }
  };

  const template = async () => {
    setBusy('template');
    setNote('');
    try {
      const r = await exportLibrary();
      const url = URL.createObjectURL(new Blob([r.csv], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'luxa-library-' + new Date().toISOString().slice(0, 10) + '.csv';
      a.click();
      URL.revokeObjectURL(url);
      setNote(t('impTemplateDone').replace('{n}', String(r.rows)));
    } catch { setNote(t('errGeneric')); }
    finally { setBusy(''); }
  };

  if (!staff) return <div className="stack"><h1>{t('impTitle')}</h1><p>{t('impOnly')}</p></div>;

  const report = done ?? preview;
  return (
    <div className="stack">
      <h1>{t('impTitle')}</h1>
      <p className="muted">{t('impBody')}</p>

      <div className="card stack">
        <b>{t('impFile')}</b>
        <p className="muted tiny">{t('impColumns')}</p>
        <p className="muted tiny" dir="ltr">{t('impColumnsList')}</p>
        <input ref={file} type="file" accept=".csv,text/csv" className="sr-only" id="imp-file"
          onChange={(e) => void pick(e.target.files?.[0] ?? null)} />
        <div className="row wrap">
          <label className="btn ghost sm" htmlFor="imp-file">{t('impChoose')}</label>
          <button type="button" className="btn ghost sm" disabled={busy === 'template'} onClick={() => void template()}>{t('impTemplate')}</button>
        </div>
        {name ? <span className="muted tiny" dir="ltr">{name}</span> : null}
      </div>

      {note ? <div className="notice" role="status"><span>{note}</span></div> : null}

      {rows && busy === 'preview' ? <div className="skeleton" /> : null}

      {rows && busy !== 'preview' ? (
        <div className="card stack">
          <b>{t('impPreview')}</b>
          <ul className="rows">
            <li><span className="row between"><span>{t('impRows')}</span><b dir="ltr">{preview.rows}</b></span></li>
            <li><span className="row between"><span>{t('impNew')}</span><b dir="ltr">{preview.created}</b></span></li>
            <li><span className="row between"><span>{t('impUpdate')}</span><b dir="ltr">{preview.updated}</b></span></li>
            <li><span className="row between"><span>{t('impBad')}</span><b dir="ltr">{preview.failed}</b></span></li>
          </ul>
          {preview.errors.length > 0 ? (
            <ul className="board">
              {preview.errors.slice(0, 12).map((e) => (
                <li key={e.row} className="row between">
                  <span>{t('impRow') + ' ' + e.row}</span>
                  <span className="muted tiny">{t('impErr_' + e.code)}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <p className="muted tiny">{t('impSkips')}</p>
          <button type="button" className="btn primary" disabled={busy === 'import'} onClick={() => void store()}>
            {busy === 'import' ? t('impWorking') : t('impGo').replace('{n}', String(preview.created + preview.updated))}
          </button>
        </div>
      ) : null}

      {done ? (
        <div className="notice" role="status">
          <span>{t('impDone').replace('{a}', String(done.created)).replace('{b}', String(done.updated)).replace('{c}', String(done.failed))}</span>
        </div>
      ) : null}

      {report.rows > 0 || done ? (
        <div className="row wrap">
          <button type="button" className="btn ghost sm" onClick={reset}>{t('impReset')}</button>
        </div>
      ) : null}

      <div className="panelend" />
    </div>
  );
}
