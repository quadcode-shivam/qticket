/** Downloads rows as a CSV file that opens in Excel. */
export function exportCsv(filename: string, header: string[], rows: (string | number)[][]) {
  // text starting with = + - @ could run as a spreadsheet formula, so prefix it
  const safe = (v: string | number) => `"${(typeof v === 'string' ? v.replace(/^[=+\-@]/, "'$&") : String(v)).replace(/"/g, '""')}"`;
  const text = [header, ...rows].map((line) => line.map(safe).join(',')).join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: 'text/csv;charset=utf-8' }));
  link.download = `${filename}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}
