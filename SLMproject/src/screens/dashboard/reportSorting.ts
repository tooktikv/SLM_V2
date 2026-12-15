export type SortDirection = 'ascending' | 'descending';
export type SortMode = 'value' | 'date' | 'period' | 'relativeDate';

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

function sortValue(value: string | number, mode: SortMode): string | number | undefined {
  if (typeof value === 'number') return Number.isNaN(value) ? undefined : value;
  const text = value.trim();
  if (!text || text === '—' || text === '-') return undefined;
  if (mode === 'relativeDate') {
    const match = /^(Today|Yesterday),\s*(\d{1,2}):(\d{2})$/i.exec(text);
    if (match) return (match[1].toLowerCase() === 'today' ? 1440 : 0) + Number(match[2]) * 60 + Number(match[3]);
  }
  if (mode === 'period') {
    const quarter = /^Q([1-4]) (\d{4})$/.exec(text);
    if (quarter) return Number(quarter[2]) * 12 + (Number(quarter[1]) - 1) * 3;
    if (/^\d{4}$/.test(text)) return Number(text) * 12;
    const month = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{2})$/.exec(text);
    if (month) return (2000 + Number(month[2])) * 12 + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].indexOf(month[1]);
  }
  if (mode === 'date' || mode === 'period') {
    const date = Date.parse(text);
    if (!Number.isNaN(date)) return date;
  }
  if (/^[+-]?\d+(?:\.\d+)?%?$/.test(text)) return Number(text.replace('%', ''));
  return text;
}

export function sortReportRows<T extends { cells: (string | number)[] }>(
  rows: T[], column: number, direction: SortDirection, mode: SortMode = 'value',
): T[] {
  return [...rows].sort((a, b) => {
    const left = sortValue(a.cells[column] ?? '', mode);
    const right = sortValue(b.cells[column] ?? '', mode);
    if (left === undefined || right === undefined) return left === right ? 0 : left === undefined ? 1 : -1;
    const comparison = typeof left === 'number' && typeof right === 'number'
      ? left - right
      : collator.compare(String(left), String(right));
    return direction === 'ascending' ? comparison : -comparison;
  });
}
