// src/lib/tables/types.ts

/** Pagination + total metadata returned from server */
export interface TableMeta {
	total: number;
	page: number;
	perPage: number;
	totalPages: number;
}

/** Current sort state returned from server */
export interface TableSort {
	by: string;
	dir: 'asc' | 'desc';
}

/** Options passed from loadTable to query functions */
export interface TableFetchOpts {
	sortBy: string;
	sortDir: 'asc' | 'desc';
	limit: number;
	offset: number;
}

/** Column definition for DataTable component */
export interface ColumnDef {
	/** Unique key — matches sort param value when sortable */
	key: string;
	/** Display header text */
	header: string;
	/** Column width (CSS value) */
	width?: string;
	/** Whether this column can be sorted */
	sortable?: boolean;
	/** Text alignment */
	align?: 'left' | 'center' | 'right';
}
