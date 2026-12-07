// src/lib/tables/loadTable.server.ts
import type { TableMeta, TableSort, TableFetchOpts } from './types';

interface LoadTableConfig<TRaw, TSerialized> {
	/** Default sort column key */
	defaultSort?: string;
	/** Default sort direction */
	defaultDir?: 'asc' | 'desc';
	/** Rows per page (default 25) */
	perPage?: number;
	/** Fetch function — receives parsed opts, returns rows */
	fetch: (opts: TableFetchOpts) => Promise<TRaw[]>;
	/** Count function — returns total matching rows */
	count: () => Promise<number>;
	/** Serialize a raw DB row for the client */
	serialize: (row: TRaw) => TSerialized;
}

interface LoadTableResult<TSerialized> {
	items: TSerialized[];
	table: TableMeta;
	sort: TableSort;
}

/**
 * Generic server-side table loader.
 *
 * Parses pagination + sort params from the URL, calls the provided
 * fetch/count functions, serializes rows, and returns a standardized
 * shape that DataTable.svelte consumes.
 *
 * Each route passes its own query functions — this helper owns only
 * the URL parsing and response structure.
 */
export async function loadTable<TRaw, TSerialized>(
	url: URL,
	config: LoadTableConfig<TRaw, TSerialized>
): Promise<LoadTableResult<TSerialized>> {
	const perPage = config.perPage ?? 25;
	const page = Math.max(1, Number(url.searchParams.get('page') ?? '1'));
	const sortBy = url.searchParams.get('sort') ?? config.defaultSort ?? 'date';
	const rawDir = url.searchParams.get('dir');
	const sortDir: 'asc' | 'desc' =
		rawDir === 'asc' ? 'asc' : rawDir === 'desc' ? 'desc' : (config.defaultDir ?? 'desc');

	const opts: TableFetchOpts = {
		sortBy,
		sortDir,
		limit: perPage,
		offset: (page - 1) * perPage
	};

	const [rows, total] = await Promise.all([config.fetch(opts), config.count()]);

	const totalPages = Math.max(1, Math.ceil(total / perPage));
	const clampedPage = Math.min(page, totalPages);

	return {
		items: rows.map(config.serialize),
		table: { total, page: clampedPage, perPage, totalPages },
		sort: { by: sortBy, dir: sortDir }
	};
}
