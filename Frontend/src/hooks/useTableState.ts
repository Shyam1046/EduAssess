import { useEffect, useMemo, useState } from "react";
import { useDebouncedValue } from "./useDebouncedValue";

export type SortDir = "asc" | "desc";

export interface TableStateOptions<T, K extends string> {
  rows: T[] | undefined;
  /** Text fields searched (case-insensitive). */
  searchText: (row: T) => string;
  sorters: Record<K, (row: T) => number | string | null | undefined>;
  initialSort: { key: K; dir: SortDir };
  filter?: (row: T) => boolean;
  pageSize?: number;
}

/** Client-side search → filter → sort → paginate. The backend has no paging params. */
export function useTableState<T, K extends string>({ rows, searchText, sorters, initialSort, filter, pageSize = 10 }: TableStateOptions<T, K>) {
  const [query, setQuery] = useState("");
  const debounced = useDebouncedValue(query, 200);
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(1);

  const processed = useMemo(() => {
    const q = debounced.trim().toLowerCase();
    let list = rows ?? [];
    if (filter) list = list.filter(filter);
    if (q) list = list.filter((r) => searchText(r).toLowerCase().includes(q));
    const get = sorters[sort.key];
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      const va = get(a);
      const vb = get(b);
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      return (va < vb ? -1 : va > vb ? 1 : 0) * dir;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, debounced, sort, filter]);

  const pageCount = Math.max(1, Math.ceil(processed.length / pageSize));
  useEffect(() => setPage(1), [debounced, filter]);
  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const pageRows = processed.slice((page - 1) * pageSize, page * pageSize);

  return {
    query,
    setQuery,
    debouncedQuery: debounced,
    sort,
    toggleSort: (key: K) => setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "desc" })),
    page,
    setPage,
    pageCount,
    pageSize,
    total: processed.length,
    pageRows,
    allRows: processed,
  };
}
