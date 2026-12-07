<!-- src/lib/tables/DataTable.svelte -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { page as pageStore } from '$app/stores';
  import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-svelte';
  import type { TableMeta, TableSort, ColumnDef } from './types';
  import type { Snippet } from 'svelte';

  let {
    columns,
    items,
    table,
    sort,
    basePath,
    preserveParams = [],
    onRowClick,
    rowClass,
    row,
    mobileCard,
    expandedRow,
    emptyMessage = 'No results found'
  }: {
    columns: ColumnDef[];
    items: any[];
    table: TableMeta;
    sort: TableSort;
    basePath: string;
    preserveParams?: string[];
    onRowClick?: (item: any) => void;
    rowClass?: (item: any) => string;
    row: Snippet<[any]>;
    mobileCard?: Snippet<[any]>;
    expandedRow?: Snippet<[any]>;
    emptyMessage?: string;
  } = $props();

  let expandedId = $state<string | null>(null);

  function buildUrl(overrides: Record<string, string | null>): string {
    const params = new URLSearchParams();
    for (const key of preserveParams) {
      const val = $pageStore.url.searchParams.get(key);
      if (val && val !== 'all') params.set(key, val);
    }
    for (const [key, val] of Object.entries(overrides)) {
      if (val !== null && val !== undefined) {
        params.set(key, val);
      } else {
        params.delete(key);
      }
    }
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  function goToPage(p: number) {
    const url = buildUrl({
      page: p > 1 ? String(p) : null,
      sort: sort.by !== 'date' ? sort.by : null,
      dir: sort.dir !== 'desc' ? sort.dir : null
    });
    goto(url, { keepFocus: true, noScroll: false });
  }

  function toggleSort(key: string) {
    let nextDir: 'asc' | 'desc';
    if (sort.by === key) {
      nextDir = sort.dir === 'desc' ? 'asc' : 'desc';
    } else {
      nextDir = 'desc';
    }
    const url = buildUrl({
      sort: key !== 'date' ? key : null,
      dir: nextDir !== 'desc' ? nextDir : null,
      page: null
    });
    goto(url, { keepFocus: true, noScroll: false });
  }

  function toggleExpand(item: any) {
    if (!expandedRow) return;
    expandedId = expandedId === item.id ? null : item.id;
  }

  const showingFrom = $derived((table.page - 1) * table.perPage + 1);
  const showingTo = $derived(Math.min(table.page * table.perPage, table.total));

  function getPageNumbers(current: number, total: number): (number | 'ellipsis')[] {
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }

    const pages: (number | 'ellipsis')[] = [];
    pages.push(1);

    if (current > 3) {
      pages.push('ellipsis');
    }

    const windowStart = Math.max(2, current - 1);
    const windowEnd = Math.min(total - 1, current + 1);
    for (let i = windowStart; i <= windowEnd; i++) {
      pages.push(i);
    }

    if (current < total - 2) {
      pages.push('ellipsis');
    }

    if (total > 1) {
      pages.push(total);
    }

    return pages;
  }

  const pageNumbers = $derived(getPageNumbers(table.page, table.totalPages));

  function headerAlign(col: ColumnDef): string {
    if (col.align === 'right') return 'text-right';
    if (col.align === 'center') return 'text-center';
    return 'text-left';
  }
</script>

<!-- Desktop Table -->
{#key `${table.page}-${sort.by}-${sort.dir}`}
<div class="glass-card-static overflow-hidden hide-below-md-block animate-table-in">
  <table class="w-full table-fixed">
    {#if columns.some(c => c.width)}
      <colgroup>
        {#each columns as col}
          <col style={col.width ? `width: ${col.width};` : ''} />
        {/each}
      </colgroup>
    {/if}
    <thead>
      <tr class="border-b border-white-5">
        {#each columns as col}
          <th class="py-3 px-2 normal-case text-xs font-semibold text-muted tracking-wider {headerAlign(col)}">
            {#if col.sortable}
              <button
                type="button"
                class="inline-flex items-center gap-1 hover:text-primary transition-colors group"
                onclick={() => toggleSort(col.key)}
              >
                <span>{col.header}</span>
                {#if sort.by === col.key}
                  {#if sort.dir === 'asc'}
                    <ChevronUp size={14} class="text-accent" />
                  {:else}
                    <ChevronDown size={14} class="text-accent" />
                  {/if}
                {:else}
                  <ChevronsUpDown size={12} class="text-dim opacity-0 group-hover:opacity-100 transition-opacity" />
                {/if}
              </button>
            {:else}
              {col.header}
            {/if}
          </th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each items as item (item.id)}
        <tr
          class="border-b border-white-3 hover:bg-accent-3 transition-colors {onRowClick || expandedRow ? 'cursor-pointer' : ''} align-middle {rowClass ? rowClass(item) : ''}"
          onclick={() => { onRowClick?.(item); toggleExpand(item); }}
        >
          {@render row(item)}
        </tr>

        {#if expandedRow && expandedId === item.id}
          <tr>
            <td colspan={columns.length} class="px-4 pb-4 pt-1 bg-navy-800/30 border-b border-white-3">
              {@render expandedRow(item)}
            </td>
          </tr>
        {/if}
      {/each}

      {#if items.length === 0}
        <tr>
          <td colspan={columns.length} class="p-8 text-center text-dim text-sm">{emptyMessage}</td>
        </tr>
      {/if}
    </tbody>
  </table>
</div>
{/key}

<!-- Mobile Cards -->
{#if mobileCard}
  {#key `${table.page}-${sort.by}-${sort.dir}`}
  <div class="glass-card-static overflow-hidden show-below-md-block divide-y divide-white-3 animate-table-in">
    {#each items as item (item.id)}
      <div onclick={() => { onRowClick?.(item); toggleExpand(item); }} role="button" tabindex="0" onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { onRowClick?.(item); toggleExpand(item); } }}>
        {@render mobileCard(item)}
      </div>
      {#if expandedRow && expandedId === item.id}
        <div class="px-4 pb-4 pt-1 border-b border-white-3">
          {@render expandedRow(item)}
        </div>
      {/if}
    {/each}
    {#if items.length === 0}
      <div class="p-8 text-center text-dim text-sm">{emptyMessage}</div>
    {/if}
  </div>
  {/key}
{/if}

<!-- Pagination -->
{#if table.totalPages > 1}
  <div class="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 px-1">
    <p class="text-xs text-dim order-2 sm:order-1">
      Showing <span class="text-muted font-medium">{showingFrom}–{showingTo}</span> of <span class="text-muted font-medium">{table.total.toLocaleString()}</span>
    </p>

    <div class="flex items-center gap-1 order-1 sm:order-2">
      <button
        type="button"
        class="btn-ghost !px-2.5 !py-1.5 text-xs"
        disabled={table.page === 1}
        onclick={() => goToPage(table.page - 1)}
      >
        ← Prev
      </button>

      {#each pageNumbers as p}
        {#if p === 'ellipsis'}
          <span class="px-1 text-dim text-xs select-none">…</span>
        {:else}
          <button
            type="button"
            class="min-w-[2rem] h-[2rem] rounded-lg text-xs font-medium transition-all {p === table.page
              ? 'bg-accent-15 text-accent border border-accent-25'
              : 'text-muted hover:bg-white-4 hover:text-primary'}"
            onclick={() => goToPage(p)}
          >
            {p}
          </button>
        {/if}
      {/each}

      <button
        type="button"
        class="btn-ghost !px-2.5 !py-1.5 text-xs"
        disabled={table.page === table.totalPages}
        onclick={() => goToPage(table.page + 1)}
      >
        Next →
      </button>
    </div>
  </div>
{/if}
