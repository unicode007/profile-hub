import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnFiltersState,
  type FilterFn,
  type PaginationState,
  type Row,
  type SortingState,
} from "@tanstack/react-table";

export type PortableFilterType = "text" | "select" | "number" | "date" | "dateRange" | "checkbox" | "treeSelect" | "custom";

export interface PortableFilterOption {
  label: string;
  value: string;
  children?: PortableFilterOption[];
}

export interface PortableFilterRenderProps {
  value: unknown;
  onChange: (value: unknown) => void;
}

export interface PortableFilterConfig<TData> {
  id: string;
  label: string;
  type: PortableFilterType;
  columnId?: string;
  placeholder?: string;
  options?: PortableFilterOption[];
  defaultValue?: unknown;
  render?: (props: PortableFilterRenderProps) => ReactNode;
  filterFn?: (row: Row<TData>, columnId: string, value: unknown) => boolean;
}

export interface PortableTableQuery {
  pageIndex: number;
  pageSize: number;
  sorting: SortingState;
  filters: { id: string; value: unknown }[];
  globalFilter: string;
}

export interface PortableDataTableProps<TData extends Record<string, unknown>> {
  data: TData[];
  columns: ColumnDef<TData, any>[];
  filters?: PortableFilterConfig<TData>[];
  processingMode?: "client" | "server";
  manualPagination?: boolean;
  manualSorting?: boolean;
  manualFiltering?: boolean;
  rowCount?: number;
  initialPageSize?: number;
  pageSizes?: number[];
  searchableColumnIds?: string[];
  searchPlaceholder?: string;
  primaryFilterId?: string;
  loading?: boolean;
  emptyMessage?: string;
  onQueryChange?: (query: PortableTableQuery) => void;
  getRowId?: (row: TData) => string;
  caption?: string;
}

const styles: Record<string, React.CSSProperties> = {
  root: { color: "inherit", fontFamily: "inherit", width: "100%" },
  toolbar: { alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", marginBottom: 12 },
  searchGroup: { display: "flex", flex: "1 1 420px", flexWrap: "wrap", gap: 8, minWidth: 240 },
  input: { background: "var(--background, white)", border: "1px solid var(--border, #d1d5db)", borderRadius: 6, color: "inherit", font: "inherit", minHeight: 36, padding: "7px 10px" },
  button: { background: "var(--background, white)", border: "1px solid var(--border, #d1d5db)", borderRadius: 6, color: "inherit", cursor: "pointer", font: "inherit", minHeight: 36, padding: "7px 11px" },
  panel: { background: "var(--background, white)", border: "1px solid var(--border, #d1d5db)", borderRadius: 8, boxShadow: "0 12px 32px rgb(0 0 0 / 14%)", maxHeight: "min(70vh, 560px)", overflowY: "auto", padding: 16, position: "absolute", right: 0, top: "calc(100% + 6px)", width: "min(92vw, 680px)", zIndex: 50 },
  fields: { display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", marginTop: 12 },
  field: { display: "grid", gap: 5, minWidth: 0 },
  label: { fontSize: 12, fontWeight: 600 },
  muted: { color: "var(--muted-foreground, #6b7280)", fontSize: 12 },
  tableWrap: { border: "1px solid var(--border, #d1d5db)", borderRadius: 8, overflow: "auto", width: "100%" },
  table: { borderCollapse: "collapse", minWidth: "100%", textAlign: "left", width: "100%" },
  headCell: { background: "var(--muted, #f3f4f6)", borderBottom: "1px solid var(--border, #d1d5db)", padding: "10px 12px", position: "sticky", top: 0, whiteSpace: "nowrap" },
  cell: { borderBottom: "1px solid var(--border, #e5e7eb)", padding: "9px 12px", verticalAlign: "top" },
  footer: { alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", padding: "10px 2px" },
};

function columnId<TData>(column: ColumnDef<TData, any>): string | undefined {
  if (column.id) return column.id;
  if (typeof column.accessorKey === "string") return column.accessorKey.replace(/\./g, "_");
  return undefined;
}

function leaves(options: PortableFilterOption[] = []): PortableFilterOption[] {
  return options.flatMap((option) => option.children?.length ? leaves(option.children) : [option]);
}

function dateValue(value: unknown): number | undefined {
  if (value == null || value === "") return undefined;
  const parsed = value instanceof Date ? value : new Date(String(value));
  const time = parsed.getTime();
  return Number.isNaN(time) ? undefined : time;
}

function passesConfiguredFilter<TData>(filter: PortableFilterConfig<TData> | undefined, row: Row<TData>, id: string, value: unknown): boolean {
  if (filter?.filterFn) return filter.filterFn(row, id, value);
  const cellValue = row.getValue(id);

  if (filter?.type === "number" || (Array.isArray(value) && value.length === 2)) {
    const [minimum, maximum] = (value as [number | undefined, number | undefined]) || [];
    const number = Number(cellValue);
    return (minimum == null || minimum === "" || number >= Number(minimum)) && (maximum == null || maximum === "" || number <= Number(maximum));
  }

  if (filter?.type === "date") {
    const selected = dateValue(value);
    const current = dateValue(cellValue);
    if (selected == null || current == null) return false;
    const selectedDay = new Date(selected).setHours(0, 0, 0, 0);
    const currentDay = new Date(current).setHours(0, 0, 0, 0);
    return selectedDay === currentDay;
  }

  if (filter?.type === "dateRange") {
    const current = dateValue(cellValue);
    if (current == null) return false;
    const range = value as { from?: unknown; to?: unknown };
    const from = dateValue(range?.from);
    const to = dateValue(range?.to);
    return (from == null || current >= from) && (to == null || current <= to);
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return true;
    return value.map(String).includes(String(cellValue ?? ""));
  }

  return String(cellValue ?? "").toLocaleLowerCase().includes(String(value ?? "").toLocaleLowerCase());
}

export function PortableDataTable<TData extends Record<string, unknown>>({
  data,
  columns,
  filters = [],
  processingMode = "client",
  manualPagination,
  manualSorting,
  manualFiltering,
  rowCount,
  initialPageSize = 10,
  pageSizes = [10, 20, 50, 100],
  searchableColumnIds,
  searchPlaceholder = "Search all columns...",
  primaryFilterId = "category",
  loading = false,
  emptyMessage = "No matching rows.",
  onQueryChange,
  getRowId,
  caption,
}: PortableDataTableProps<TData>) {
  const serverMode = processingMode === "server";
  const usesManualPagination = manualPagination ?? serverMode;
  const usesManualSorting = manualSorting ?? serverMode;
  const usesManualFiltering = manualFiltering ?? serverMode;
  const [globalFilter, setGlobalFilter] = useState("");
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: initialPageSize });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filterValues, setFilterValues] = useState<Record<string, unknown>>(() => Object.fromEntries(filters.filter((filter) => filter.defaultValue !== undefined).map((filter) => [filter.id, filter.defaultValue])));

  const configuredColumns = useMemo(() => columns.map((column) => {
    const id = columnId(column);
    const filter = filters.find((entry) => (entry.columnId || entry.id) === id);
    const meta = column.meta as { searchable?: boolean } | undefined;
    const shouldSearch = searchableColumnIds ? !!id && searchableColumnIds.includes(id) : meta?.searchable !== false;
    return {
      ...column,
      enableGlobalFilter: column.enableGlobalFilter ?? shouldSearch,
      ...(filter ? { filterFn: "portableConfigured" as const } : {}),
    };
  }), [columns, filters, searchableColumnIds]);

  const filterFns = useMemo(() => ({
    portableConfigured: ((row, id, value) => passesConfiguredFilter(filters.find((filter) => (filter.columnId || filter.id) === id), row, id, value)) as FilterFn<TData>,
  }), [filters]);

  const table = useReactTable({
    data,
    columns: configuredColumns,
    filterFns,
    state: { globalFilter, columnFilters, sorting, pagination },
    onGlobalFilterChange: (updater) => {
      setGlobalFilter((current) => {
        const next = typeof updater === "function" ? updater(current) : updater;
        return next;
      });
      setPagination((current) => ({ ...current, pageIndex: 0 }));
    },
    onColumnFiltersChange: (updater) => {
      setColumnFilters((current) => typeof updater === "function" ? updater(current) : updater);
      setPagination((current) => ({ ...current, pageIndex: 0 }));
    },
    onSortingChange: (updater) => {
      setSorting((current) => typeof updater === "function" ? updater(current) : updater);
      setPagination((current) => ({ ...current, pageIndex: 0 }));
    },
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: usesManualFiltering ? undefined : getFilteredRowModel(),
    getSortedRowModel: usesManualSorting ? undefined : getSortedRowModel(),
    getPaginationRowModel: usesManualPagination ? undefined : getPaginationRowModel(),
    getColumnCanGlobalFilter: (column) => searchableColumnIds
      ? searchableColumnIds.includes(column.id)
      : (column.columnDef.meta as { searchable?: boolean } | undefined)?.searchable !== false,
    globalFilterFn: (row, _columnId, value) => {
      const query = String(value ?? "").trim().toLocaleLowerCase();
      if (!query) return true;
      return row.getAllCells().some((cell) => cell.column.getCanGlobalFilter() && String(cell.getValue() ?? "").toLocaleLowerCase().includes(query));
    },
    manualFiltering: usesManualFiltering,
    manualSorting: usesManualSorting,
    manualPagination: usesManualPagination,
    rowCount: usesManualPagination ? rowCount : undefined,
    getRowId,
  });

  const primaryFilter = filters.find((filter) => filter.id === primaryFilterId);
  const advancedFilters = filters.filter((filter) => filter.id !== primaryFilterId);
  const activeFilterCount = Object.values(filterValues).filter((value) => {
    if (Array.isArray(value)) return value.length > 0;
    if (value && typeof value === "object") return Object.values(value as Record<string, unknown>).some((entry) => entry !== undefined && entry !== "");
    return value !== undefined && value !== "";
  }).length;

  const updateFilter = (filter: PortableFilterConfig<TData>, value: unknown) => {
    setFilterValues((current) => ({ ...current, [filter.id]: value }));
    const id = filter.columnId || filter.id;
    if (table.getColumn(id)) table.getColumn(id)?.setFilterValue(value);
  };

  const resetFilters = () => {
    setFilterValues({});
    setColumnFilters([]);
  };

  useEffect(() => {
    onQueryChange?.({
      pageIndex: pagination.pageIndex,
      pageSize: pagination.pageSize,
      sorting,
      filters: columnFilters.map(({ id, value }) => ({ id, value })),
      globalFilter,
    });
  }, [pagination, sorting, columnFilters, globalFilter, onQueryChange]);

  return (
    <div style={styles.root}>
      <div style={styles.toolbar}>
        <div style={styles.searchGroup}>
          <input
            aria-label="Search all columns"
            placeholder={searchPlaceholder}
            value={globalFilter}
            onChange={(event) => table.setGlobalFilter(event.target.value)}
            style={{ ...styles.input, flex: "1 1 260px" }}
          />
          {primaryFilter && <FilterControl filter={primaryFilter} value={filterValues[primaryFilter.id]} onChange={(value) => updateFilter(primaryFilter, value)} primary />}
        </div>
        <div style={{ display: "flex", gap: 8, marginLeft: "auto", position: "relative" }}>
          <button type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)} style={styles.button}>
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
          </button>
          {filtersOpen && (
            <section aria-label="Advanced filters" style={styles.panel}>
              <div style={{ alignItems: "flex-start", display: "flex", gap: 12, justifyContent: "space-between" }}>
                <div>
                  <strong>Advanced filters</strong>
                  <div style={styles.muted}>Add filters through the table configuration.</div>
                </div>
                {activeFilterCount > 0 && <button type="button" onClick={resetFilters} style={styles.button}>Clear all</button>}
              </div>
              {advancedFilters.length > 0 ? (
                <div style={styles.fields}>
                  {advancedFilters.map((filter) => (
                    <FilterControl key={filter.id} filter={filter} value={filterValues[filter.id]} onChange={(value) => updateFilter(filter, value)} />
                  ))}
                </div>
              ) : <p style={styles.muted}>No advanced filters configured.</p>}
            </section>
          )}
        </div>
      </div>

      <div style={styles.tableWrap}>
        <table style={styles.table}>
          {caption && <caption style={{ padding: 10, textAlign: "left" }}>{caption}</caption>}
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  return (
                    <th key={header.id} scope="col" style={{ ...styles.headCell, cursor: header.column.getCanSort() ? "pointer" : undefined }}>
                      {header.isPlaceholder ? null : (
                        <button type="button" onClick={header.column.getToggleSortingHandler()} style={{ background: "none", border: 0, color: "inherit", cursor: "inherit", font: "inherit", padding: 0 }}>
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {sorted === "asc" ? " ↑" : sorted === "desc" ? " ↓" : header.column.getCanSort() ? " ↕" : ""}
                        </button>
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={Math.max(table.getVisibleLeafColumns().length, 1)} style={{ ...styles.cell, padding: 28, textAlign: "center" }}>Loading…</td></tr>
            ) : table.getRowModel().rows.length ? table.getRowModel().rows.map((row) => (
              <tr key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} style={styles.cell}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                ))}
              </tr>
            )) : (
              <tr><td colSpan={Math.max(table.getVisibleLeafColumns().length, 1)} style={{ ...styles.cell, padding: 28, textAlign: "center" }}>{emptyMessage}</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div style={styles.footer}>
        <span style={styles.muted}>{usesManualPagination ? rowCount ?? data.length : table.getFilteredRowModel().rows.length} row(s) · Page {table.getState().pagination.pageIndex + 1} of {Math.max(table.getPageCount(), 1)}</span>
        <div style={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 6 }}>
          <label style={{ ...styles.muted, alignItems: "center", display: "flex", gap: 6 }}>
            Rows
            <select aria-label="Rows per page" value={pagination.pageSize} onChange={(event) => table.setPageSize(Number(event.target.value))} style={styles.input}>
              {pageSizes.map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
          </label>
          <button type="button" aria-label="Previous page" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()} style={styles.button}>Previous</button>
          <button type="button" aria-label="Next page" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()} style={styles.button}>Next</button>
        </div>
      </div>
    </div>
  );
}

function FilterControl<TData>({
  filter,
  value,
  onChange,
  primary = false,
}: {
  filter: PortableFilterConfig<TData>;
  value: unknown;
  onChange: (value: unknown) => void;
  primary?: boolean;
}) {
  if (filter.type === "custom") {
    return filter.render ? <div style={primary ? undefined : styles.field}>{!primary && <label style={styles.label}>{filter.label}</label>}{filter.render({ value, onChange })}</div> : null;
  }

  const options = leaves(filter.options);
  const label = primary ? undefined : <label style={styles.label} htmlFor={`portable-filter-${filter.id}`}>{filter.label}</label>;
  const inputStyle = primary ? { ...styles.input, minWidth: 150 } : styles.input;

  if (filter.type === "select") {
    return <div style={primary ? undefined : styles.field}>{label}<select id={`portable-filter-${filter.id}`} aria-label={filter.label} value={String(value ?? "")} onChange={(event) => onChange(event.target.value || undefined)} style={inputStyle}><option value="">{primary ? `All ${filter.label}` : `All ${filter.label}`}</option>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>;
  }

  if (filter.type === "checkbox" || filter.type === "treeSelect") {
    const selected = Array.isArray(value) ? value.map(String) : [];
    return <div style={primary ? undefined : styles.field}>{label}<select id={`portable-filter-${filter.id}`} aria-label={filter.label} multiple value={selected} onChange={(event) => onChange(Array.from(event.target.selectedOptions, (option) => option.value))} style={{ ...inputStyle, minHeight: primary ? 36 : 86 }} title="Use Ctrl or Command to select multiple values">{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>;
  }

  if (filter.type === "number" || filter.type === "dateRange") {
    const current = (value || []) as [number | string | undefined, number | string | undefined];
    const type = filter.type === "number" ? "number" : "date";
    return <div style={styles.field}>{label}<div style={{ display: "flex", gap: 6 }}><input aria-label={`${filter.label} minimum`} type={type} placeholder="From" value={current[0] ?? ""} onChange={(event) => onChange([event.target.value || undefined, current[1]])} style={{ ...styles.input, minWidth: 0, width: "50%" }} /><input aria-label={`${filter.label} maximum`} type={type} placeholder="To" value={current[1] ?? ""} onChange={(event) => onChange([current[0], event.target.value || undefined])} style={{ ...styles.input, minWidth: 0, width: "50%" }} /></div></div>;
  }

  return <div style={primary ? undefined : styles.field}>{label}<input id={`portable-filter-${filter.id}`} aria-label={filter.label} type={filter.type === "date" ? "date" : "search"} placeholder={filter.placeholder || `Filter ${filter.label}...`} value={String(value ?? "")} onChange={(event) => onChange(event.target.value || undefined)} style={inputStyle} /></div>;
}