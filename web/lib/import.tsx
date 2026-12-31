'use client';
/** CSV import: download a template, drop a file, preview, import one record at a time through the same checks as the forms. */
import { Download, Upload } from 'lucide-react';
import Papa from 'papaparse';
import { useState } from 'react';
import { FileUpload, type FileUploadItem } from '@/vendor/beui/components/motion/file-upload';
import { exportCsv } from './csv';
import { friendly } from './format';
import { Button, Modal } from './ui';

export type CsvRow = Record<string, string>;
export type Job = { name: string; run: () => Promise<unknown> };
type Props = {
  what: string;                          // "events", "users"…
  columns: string[];
  example: string[][];
  plan: (rows: CsvRow[]) => Job[];       // turns rows into records to create; throws to reject the file
  onDone: () => unknown;
};

export function ImportButton({ what, columns, example, plan, onDone }: Props) {
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState<FileUploadItem[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ done: number; total: number; failed: string[] }>();
  const reset = () => { setFiles([]); setJobs([]); setError(''); setResult(undefined); };

  function read(file: File, id: string) {
    setError(''); setJobs([]); setResult(undefined);
    const mark = (status: 'success' | 'error', message?: string) => setFiles((list) => list.map((f) => (f.id === id ? { ...f, status, progress: 100, error: message } : f)));
    const reject = (message: string) => { setError(message); mark('error', message); };
    if (file.size > 500_000) return reject('The file is too large (500 KB at most).');
    Papa.parse<CsvRow>(file, {
      header: true, skipEmptyLines: true, transformHeader: (h) => h.trim().toLowerCase(), transform: (v) => v.trim(),
      complete: ({ data, meta }) => {
        const missing = columns.filter((c) => !meta.fields?.includes(c));
        if (missing.length) return reject(`Missing columns: ${missing.join(', ')}. Use the template.`);
        if (!data.length || data.length > 200) return reject('The file needs 1 to 200 rows.');
        try { setJobs(plan(data)); mark('success'); } catch (e) { reject(friendly(e)); }
      },
      error: (e) => reject(e.message),
    });
  }

  async function start() {
    const state = { done: 0, total: jobs.length, failed: [] as string[] };
    for (const job of jobs) {
      try { await job.run(); } catch (e) { state.failed.push(`${job.name}: ${friendly(e)}`); }
      state.done++;
      setResult({ ...state, failed: [...state.failed] });
    }
    setJobs([]);
    await onDone();
  }

  return (
    <>
      <button type="button" className="btn s" onClick={() => { reset(); setOpen(true); }}><Upload size={16} aria-hidden /> Import CSV</button>
      {open && <Modal title={`Import ${what}`} onClose={() => setOpen(false)}>
        <button type="button" className="btn s" onClick={() => exportCsv(`${what}-template`, columns, example)}><Download size={16} aria-hidden /> Download template</button>
        <FileUpload accept=".csv,text/csv" multiple={false} maxFiles={1} value={files} title="Drop your CSV here" description="Fill the template, then add it" browseLabel="Choose file"
          onValueChange={(list) => { setFiles(list); if (!list.length) reset(); }}
          onFilesAdded={(items, added) => read(added[0], items[0].id)} />
        {error && <div className="alert" role="alert">{error}</div>}
        {jobs.length > 0 && !result && <>
          <span className="muted">{jobs.length} {what} ready: {jobs.slice(0, 3).map((j) => j.name).join(', ')}{jobs.length > 3 ? '…' : ''}</span>
          <Button onClick={start}>{`Import ${jobs.length}`}</Button>
        </>}
        {result && <>
          <div className="bar" role="progressbar" aria-valuenow={Math.round((result.done / result.total) * 100)} aria-label="Import progress"><div style={{ width: `${(result.done / result.total) * 100}%` }} /></div>
          <strong>{result.done - result.failed.length} added, {result.failed.length} failed ({result.done} of {result.total})</strong>
          {result.failed.slice(0, 8).map((f) => <span key={f} className="muted">{f}</span>)}
        </>}
      </Modal>}
    </>
  );
}
