import { describe, it } from 'node:test';
import { deepStrictEqual } from 'node:assert';
import { sortReportRows } from './reportSorting.ts';

describe('Dashboard report sorting', () => {
  it('sorts numbers and natural identifiers without mutating the original rows', () => {
    const rows = [{ cells: ['SUP-10', 10] }, { cells: ['SUP-2', 2] }, { cells: ['SUP-1', 20] }];
    deepStrictEqual(sortReportRows(rows, 1, 'ascending').map(row => row.cells[1]), [2, 10, 20]);
    deepStrictEqual(sortReportRows(rows, 0, 'ascending').map(row => row.cells[0]), ['SUP-1', 'SUP-2', 'SUP-10']);
    deepStrictEqual(rows.map(row => row.cells[0]), ['SUP-10', 'SUP-2', 'SUP-1']);
  });

  it('sorts dates chronologically and leaves missing values last in both directions', () => {
    const rows = [{ cells: ['Oct 1, 2024'] }, { cells: ['—'] }, { cells: ['Sep 20, 2024'] }];
    deepStrictEqual(sortReportRows(rows, 0, 'ascending', 'date').map(row => row.cells[0]), ['Sep 20, 2024', 'Oct 1, 2024', '—']);
    deepStrictEqual(sortReportRows(rows, 0, 'descending', 'date').map(row => row.cells[0]), ['Oct 1, 2024', 'Sep 20, 2024', '—']);
  });

  it('sorts relative sync times and report quarters in chronological order', () => {
    const sync = [{ cells: ['Today, 08:00'] }, { cells: ['Yesterday, 18:20'] }, { cells: ['Today, 10:42'] }];
    deepStrictEqual(sortReportRows(sync, 0, 'ascending', 'relativeDate').map(row => row.cells[0]), ['Yesterday, 18:20', 'Today, 08:00', 'Today, 10:42']);
    const quarters = [{ cells: ['Q1 2026'] }, { cells: ['Q4 2025'] }];
    deepStrictEqual(sortReportRows(quarters, 0, 'ascending', 'period').map(row => row.cells[0]), ['Q4 2025', 'Q1 2026']);
    const months = [{ cells: ['Jan 26'] }, { cells: ['Dec 25'] }];
    deepStrictEqual(sortReportRows(months, 0, 'ascending', 'period').map(row => row.cells[0]), ['Dec 25', 'Jan 26']);
  });
});
