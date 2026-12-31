'use client';
/**
 * The one table used everywhere. TanStack Table does search, sorting, paging and selection;
 * the markup is ours so that rows turn into cards on phones.
 */
import { flexRender, getCoreRowModel, getFilteredRowModel, getPaginationRowModel, getSortedRowModel, useReactTable, type ColumnDef, type SortingState } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, Check, Download, Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { Checkbox } from '@/vendor/beui/components/motion/checkbox';
import { Pagination } from '@/vendor/beui/components/motion/pagination';
import { exportCsv } from './csv';
import { friendly } from './format';
import { HoldButton, ProgressButton } from './motion';
import { Modal, useToast } from './ui';

export type Column<T> = {
  label: string;
  value: (row: T) => string | number;            // used for search, sort and CSV
  render?: (row: T) => React.ReactNode;          // how it looks on screen
  csvOnly?: boolean;
};
export type Filter<T> = { label: string; options: string[]; match: (row: T, chosen: string) => boolean };
/** Something that can be done to many ticked rows at once. `run` is called once per row. */
export type Bulk<T> = { label: string; icon?: React.ReactNode; danger?: boolean; when?: (row: T) => boolean; run: (row: T) => Promise<unknown> };

const isAction = (label: string) => /^Actions?$/.test(label);

export function DataTable<T>({ rows, columns, filename, rowKey, filters = [], bulk, onBulkDone, placeholder = 'Search', empty = 'Nothing matches.' }:
  { rows: T[]; columns: Column<T>[]; filename: string; rowKey: (row: T) => string; filters?: Filter<T>[]; bulk?: Bulk<T>[]; onBulkDone?: () => unknown; placeholder?: string; empty?: string }) {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [rowSelection, setSelection] = useState<Record<string, boolean>>({});
  const [ask, setAsk] = useState<Bulk<T>>();
  const firstPage = () => setPagination((p) => ({ ...p, pageIndex: 0 }));

  const data = useMemo(() => rows.filter((r) => filters.every((f) => !chosen[f.label] || f.match(r, chosen[f.label]))), [rows, filters, chosen]);
  const defs: ColumnDef<T>[] = columns.map((c, i) => ({
    id: String(i), header: c.label, accessorFn: c.value, cell: ({ row }) => (c.render ? c.render(row.original) : c.value(row.original)),
    enableSorting: !isAction(c.label), sortingFn: 'alphanumeric', sortDescFirst: false,
  }));
  const table = useReactTable({
    data, columns: defs, getRowId: rowKey,
    state: { sorting, pagination, rowSelection, globalFilter: q.trim(), columnVisibility: Object.fromEntries(columns.map((c, i) => [String(i), !c.csvOnly])) },
    onSortingChange: setSorting, onPaginationChange: setPagination, onRowSelectionChange: setSelection,
    globalFilterFn: 'includesString', getColumnCanGlobalFilter: () => true, enableRowSelection: !!bulk, autoResetPageIndex: false,
    getCoreRowModel: getCoreRowModel(), getFilteredRowModel: getFilteredRowModel(), getSortedRowModel: getSortedRowModel(), getPaginationRowModel: getPaginationRowModel(),
  });
  const found = table.getPrePaginationRowModel().rows;
  const pages = Math.max(1, table.getPageCount());
  const at = Math.min(pagination.pageIndex, pages - 1);
  if (at !== pagination.pageIndex) setPagination({ ...pagination, pageIndex: at }); // rows were deleted or filtered away
  const ticked = rows.filter((r) => rowSelection[rowKey(r)]);

  async function apply(action: Bulk<T>) {
    const targets = ticked.filter((r) => !action.when || action.when(r));
    let done = 0, problem = '';
    for (const row of targets) {
      try { await action.run(row); done++; } catch (e) { problem ||= friendly(e); }
    }
    setAsk(undefined); setSelection({});
    if (done) toast.ok(`${action.label}: ${done} done`);
    if (done < targets.length) toast.fail(new Error(`${targets.length - done} skipped. ${problem}`));
    if (!targets.length) toast.fail(new Error('None of the ticked rows can do that.'));
    await onBulkDone?.();
  }

  return (
    <div className="glass datatable">
      <div className="toolbar">
        <label className="searchbox"><Search size={16} aria-hidden /><input value={q} onChange={(e) => { setQ(e.target.value); firstPage(); }} placeholder={placeholder} aria-label={placeholder} /></label>
        {filters.map((f) => (
          <select key={f.label} aria-label={f.label} value={chosen[f.label] ?? ''} onChange={(e) => { setChosen({ ...chosen, [f.label]: e.target.value }); firstPage(); }}>
            <option value="">{f.label}: all</option>
            {f.options.map((o) => <option key={o} value={o}>{o.replace(/_/g, ' ')}</option>)}
          </select>
        ))}
        <select className="mobsort" aria-label="Sort by" value={sorting[0] ? `${sorting[0].id}:${sorting[0].desc ? 0 : 1}` : ''} onChange={(e) => { const [id, up] = e.target.value.split(':'); setSorting(e.target.value ? [{ id, desc: up !== '1' }] : []); }}>
          <option value="">Sort by</option>
          {columns.flatMap((c, i) => c.csvOnly || isAction(c.label) ? [] : [<option key={`${i}u`} value={`${i}:1`}>{c.label}, low to high</option>, <option key={`${i}d`} value={`${i}:0`}>{c.label}, high to low</option>])}
        </select>
        <ProgressButton disabled={!found.length} idle={<><Download size={16} aria-hidden /> Export CSV</>} done={<><Check size={16} aria-hidden /> Downloaded</>}
          run={() => exportCsv(filename, columns.map((c) => c.label).filter((l) => !isAction(l)), found.map((r) => columns.filter((c) => !isAction(c.label)).map((c) => c.value(r.original))))} />
      </div>
      <AnimatePresence initial={false}>
        {!!bulk && ticked.length > 0 && (
          <motion.div className="bulkbar" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            <div className="row">
              <strong>{ticked.length} selected</strong>
              {bulk.map((b) => <button key={b.label} type="button" className={`btn ${b.danger ? 'd' : 's'}`} onClick={() => (b.danger ? setAsk(b) : apply(b))}>{b.icon}{b.label}</button>)}
              <button type="button" className="btn g" onClick={() => setSelection({})}><X size={16} aria-hidden /> Clear</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="table-wrap"><table>
        <thead>{table.getHeaderGroups().map((group) => (
          <tr key={group.id}>
            {!!bulk && <th className="tick"><Checkbox aria-label="Select all rows on this page" checked={table.getIsAllPageRowsSelected()} indeterminate={table.getIsSomePageRowsSelected()} onCheckedChange={(v) => table.toggleAllPageRowsSelected(v)} /></th>}
            {group.headers.map((h) => {
              const sorted = h.column.getIsSorted();
              return (
                <th key={h.id} aria-sort={sorted ? (sorted === 'asc' ? 'ascending' : 'descending') : undefined}>
                  <button type="button" className="sorter" onClick={h.column.getToggleSortingHandler()}>
                    {flexRender(h.column.columnDef.header, h.getContext())} {sorted === 'asc' ? <ArrowUp size={12} aria-hidden /> : sorted === 'desc' ? <ArrowDown size={12} aria-hidden /> : null}
                  </button>
                </th>
              );
            })}
          </tr>
        ))}</thead>
        <tbody>{table.getRowModel().rows.map((row, n) => (
          <motion.tr key={row.id} className={row.getIsSelected() ? 'picked' : ''} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(n, 10) * 0.025 }}>
            {!!bulk && <td className="tick"><Checkbox aria-label="Select row" checked={row.getIsSelected()} onCheckedChange={(v) => row.toggleSelected(v)} /></td>}
            {row.getVisibleCells().map((cell, i) => {
              const label = String(cell.column.columnDef.header);
              const body = flexRender(cell.column.columnDef.cell, cell.getContext());
              return i === 0 ? <th key={cell.id}>{body}</th> : <td key={cell.id} data-label={label}><div>{body}</div></td>;
            })}
          </motion.tr>
        ))}</tbody>
      </table></div>
      {!found.length && <p className="muted center">{empty}</p>}
      <div className="pager">
        <span className="muted">{found.length ? `${at * pagination.pageSize + 1}–${Math.min(found.length, (at + 1) * pagination.pageSize)} of ${found.length}` : '0 rows'}</span>
        <label className="muted">Rows <select value={pagination.pageSize} onChange={(e) => setPagination({ pageIndex: 0, pageSize: Number(e.target.value) })}>{[10, 25, 50, 100].map((n) => <option key={n}>{n}</option>)}</select></label>
        <Pagination totalPages={pages} page={at + 1} onPageChange={(p) => setPagination({ ...pagination, pageIndex: p - 1 })} siblings={0} />
      </div>
      {ask && <Modal title={`${ask.label}: ${ticked.length} selected`} onClose={() => setAsk(undefined)}>
        <span>This runs on every ticked row that allows it. Rows that cannot are skipped and counted.</span>
        <HoldButton onConfirm={() => apply(ask)}>{`Hold to ${ask.label.toLowerCase()}`}</HoldButton>
      </Modal>}
    </div>
  );
}
