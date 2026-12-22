import type { ApiSuccess } from '@erp/shared';

export type PageMeta = ApiSuccess<unknown>['meta'];

export function Pager({ meta, onPage }: { meta: PageMeta; onPage: (page: number) => void }) {
  if (!meta || meta.totalPages <= 1) return null;
  const button = 'min-h-9 px-3 py-1.5 rounded-lg border border-[#7A9F2A]/50 bg-white text-xs font-medium text-[#2B3A0A] hover:bg-[#F5FAE6] disabled:opacity-40';
  return (
    <div className="flex items-center justify-between gap-3 border-t border-[#D9EC9A] px-4 py-3 text-xs text-[#4D6B17]">
      <span>
        Page {meta.page} of {meta.totalPages} ({meta.total} records)
      </span>
      <div className="flex gap-2">
        <button type="button" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)} className={button}>
          Previous
        </button>
        <button type="button" disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)} className={button}>
          Next
        </button>
      </div>
    </div>
  );
}
