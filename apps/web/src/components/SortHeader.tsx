interface Props {
  label: string;
  field: string;
  /** The current sort: a field name, or one starting with "-" for descending. Empty means the normal order. */
  sort: string;
  onSort: (sort: string) => void;
  align?: 'left' | 'right';
}

/** A column heading that sorts the list: ascending, then descending, then back to normal. */
export function SortHeader({ label, field, sort, onSort, align = 'left' }: Props) {
  const direction = sort === field ? 'ascending' : sort === `-${field}` ? 'descending' : 'none';
  const next = direction === 'none' ? field : direction === 'ascending' ? `-${field}` : '';
  return (
    <th scope="col" aria-sort={direction} className={`px-4 py-3 ${align === 'right' ? 'text-right' : ''}`}>
      <button type="button" onClick={() => onSort(next)} className="inline-flex items-center gap-1 rounded uppercase font-bold hover:underline">
        {label}
        <span aria-hidden="true" className={direction === 'none' ? 'opacity-35' : ''}>
          {direction === 'ascending' ? '▲' : direction === 'descending' ? '▼' : '↕'}
        </span>
      </button>
    </th>
  );
}
