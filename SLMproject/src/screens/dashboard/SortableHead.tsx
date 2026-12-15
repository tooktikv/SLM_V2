import { useT } from '../../i18n';
import { Th } from '../../components/ui';
import type { SortDirection } from './reportSorting';

export type Sort = { column: number; direction: SortDirection };

export function SortableHead({ columns, sort, onSort, actions }: { columns: string[]; sort?: Sort; onSort: (column: number) => void; actions?: boolean }) {
  const t = useT();
  return (
    <thead><tr>
      {columns.map((column, index) => (
        <Th key={column} sort={sort?.column === index ? sort.direction : undefined}>
          <button type="button" onClick={() => onSort(index)} aria-label={`${t('Sort by')}: ${t(column)}`} className="inline-flex items-center gap-1 hover:text-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600">
            {t(column)} <span aria-hidden="true">{sort?.column === index ? (sort.direction === 'ascending' ? '▲' : '▼') : '↕'}</span>
          </button>
        </Th>
      ))}
      {actions && <Th />}
    </tr></thead>
  );
}

export const nextSort = (current: Sort | undefined, column: number): Sort => ({
  column, direction: current?.column === column && current.direction === 'ascending' ? 'descending' : 'ascending',
});
