<!-- src/routes/(app)/support/+page.svelte -->
<script lang="ts">
  import { Plus, Search, ArrowLeft, Send, ChevronRight } from 'lucide-svelte';
  import { PUBLIC_APP_NAME } from '$env/static/public';
  import { getStatusColor, getStatusLabel, getPriorityColor } from '$lib/utils/status';
  import { formatRelativeTime } from '$lib/utils/format';
  import { goto } from '$app/navigation';
  import { enhance } from '$app/forms';
  import { page as pageStore } from '$app/stores';
  import DataTable from '$lib/tables/DataTable.svelte';
  import type { ColumnDef } from '$lib/tables/types';

  let { data } = $props();

  let view = $state<'list' | 'create' | 'detail'>(data.activeTicket ? 'detail' : 'list');

  let searchQuery = $state(data.filters.q);
  let debounceTimer: ReturnType<typeof setTimeout>;

  function applySearch() {
    const params = new URLSearchParams();
    if (searchQuery) params.set('q', searchQuery);
    const qs = params.toString();
    goto(qs ? `/support?${qs}` : '/support', { keepFocus: true, noScroll: true, replaceState: true });
  }

  function onSearchInput() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(applySearch, 300);
  }

  let subject = $state('');
  let priority = $state<'low' | 'medium' | 'high'>('medium');
  let message = $state('');
  let reply = $state('');
  let submitting = $state(false);

  function openTicket(ticket: { id: string }) {
    goto(`/support?id=${ticket.id}`, { invalidateAll: true });
  }

  function backToList() {
    view = 'list';
    goto('/support', { invalidateAll: true });
  }

  $effect(() => {
    view = data.activeTicket ? 'detail' : $pageStore.url.searchParams.get('create') === '1' ? 'create' : 'list';
  });

  const columns: ColumnDef[] = [
    { key: 'ticket', header: 'Ticket', width: '15%' },
    { key: 'subject', header: 'Subject', width: '35%', sortable: true },
    { key: 'priority', header: 'Priority', width: '15%', sortable: true, align: 'center' },
    { key: 'status', header: 'Status', width: '15%', sortable: true, align: 'center' },
    { key: 'date', header: 'Date', width: '20%', sortable: true, align: 'right' }
  ];
</script>

{#if view === 'list'}
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="font-display text-2xl font-bold text-primary hide-mobile-block">Support</h1>
      <button type="button" class="btn-gold text-sm flex items-center gap-1.5" onclick={() => view = 'create'}>
        <Plus size={16} />
        New Ticket
      </button>
    </div>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
      <div class="glass-card p-4">
        <p class="stat-label">Open</p>
        <p class="stat-value">{data.summary.open}</p>
      </div>
      <div class="glass-card p-4">
        <p class="stat-label">In Progress</p>
        <p class="stat-value">{data.summary.inProgress}</p>
      </div>
      <div class="glass-card p-4">
        <p class="stat-label">Resolved</p>
        <p class="stat-value">{data.summary.resolved}</p>
      </div>
      <div class="glass-card p-4">
        <p class="stat-label">Total</p>
        <p class="stat-value">{data.summary.total}</p>
      </div>
    </div>

    <div class="flex gap-3">
      <div class="relative flex-1">
        <Search size={16} class="absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" />
        <input
          type="text"
          class="input-dark search-field-padding text-sm pl-11 w-full"
          placeholder="Search tickets by subject or ID..."
          bind:value={searchQuery}
          oninput={onSearchInput}
        />
      </div>
    </div>

    <DataTable
      {columns}
      items={data.items}
      table={data.table}
      sort={data.sort}
      basePath="/support"
      preserveParams={['q']}
      onRowClick={openTicket}
      emptyMessage="No tickets yet"
    >
      {#snippet row(ticket)}
        <td class="py-4 px-4">
          <span class="font-mono text-xs text-muted">#{ticket.displayId}</span>
        </td>
        <td class="py-4 px-4">
          <p class="text-sm font-medium text-primary">{ticket.subject}</p>
          <p class="text-xs text-dim mt-0.5">{ticket.responseCount} messages</p>
        </td>
        <td class="py-4 px-4 text-center">
          <span class="text-xs font-semibold px-2.5 py-1 rounded-full capitalize"
            style="background: {getPriorityColor(ticket.priority)}15; color: {getPriorityColor(ticket.priority)};">
            {ticket.priority}
          </span>
        </td>
        <td class="py-4 px-4 text-center">
          <div class="flex items-center justify-center gap-1.5">
            <span class="w-2 h-2 rounded-full" style="background: {getStatusColor(ticket.status)};"></span>
            <span class="text-xs text-primary">{getStatusLabel(ticket.status)}</span>
          </div>
        </td>
        <td class="py-4 px-4 text-right text-xs text-dim">{formatRelativeTime(ticket.createdAt)}</td>
      {/snippet}

      {#snippet mobileCard(ticket)}
        <div class="px-4 py-3">
          <div class="flex items-start justify-between mb-2">
            <div class="min-w-0 flex-1">
              <p class="text-sm font-medium text-primary truncate">{ticket.subject}</p>
              <p class="font-mono text-xs text-dim mt-0.5">#{ticket.displayId}</p>
            </div>
            <ChevronRight size={16} class="text-dim flex-shrink-0 ml-2" />
          </div>
          <div class="flex items-center gap-3 mt-2">
            <span class="text-xs font-semibold px-2 py-0.5 rounded-full capitalize"
              style="background: {getPriorityColor(ticket.priority)}15; color: {getPriorityColor(ticket.priority)};">
              {ticket.priority}
            </span>
            <div class="flex items-center gap-1">
              <span class="w-2 h-2 rounded-full" style="background: {getStatusColor(ticket.status)};"></span>
              <span class="text-xs text-muted">{getStatusLabel(ticket.status)}</span>
            </div>
            <span class="text-xs text-dim">{formatRelativeTime(ticket.createdAt)}</span>
          </div>
        </div>
      {/snippet}
    </DataTable>
  </div>

{:else if view === 'detail' && data.activeTicket}
  {@const t = data.activeTicket}
  <div class="space-y-6">
    <button type="button" class="flex items-center gap-2 text-sm text-accent hover:text-accent-light transition-colors" onclick={backToList}>
      <ArrowLeft size={16} />
      Back to Tickets
    </button>

    <div class="glass-card p-6 space-y-5">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 class="text-lg font-semibold text-primary">{t.subject}</h2>
          <p class="font-mono text-xs text-dim mt-1">#{t.displayId} &bull; Opened {formatRelativeTime(t.createdAt)}</p>
        </div>
        <div class="flex items-center gap-2 flex-shrink-0">
          <span class="text-xs font-semibold px-2.5 py-1 rounded-full capitalize"
            style="background: {getPriorityColor(t.priority)}15; color: {getPriorityColor(t.priority)};">
            {t.priority}
          </span>
          <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full" style="background: {getStatusColor(t.status)}15;">
            <span class="w-2 h-2 rounded-full" style="background: {getStatusColor(t.status)};"></span>
            <span class="text-xs font-semibold" style="color: {getStatusColor(t.status)};">{getStatusLabel(t.status)}</span>
          </div>
        </div>
      </div>

      <div class="divider"></div>

      <div class="space-y-3">
        {#each data.messages as msg (msg.id)}
          {@const isAdmin = msg.authorRole !== 'user'}
          <div class="flex gap-3 rounded-lg p-3 {isAdmin ? 'bg-accent-4 border-l-[3px] border-l-accent' : 'bg-navy-800-40'}">
            <div class="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0 {isAdmin ? 'bg-accent-15 text-accent' : 'bg-elevated text-primary'}">
              {isAdmin ? 'CS' : 'You'}
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2 mb-1">
                <span class="text-sm font-semibold {isAdmin ? 'text-accent' : 'text-primary'}">
                  {isAdmin ? `${PUBLIC_APP_NAME || 'App Name'}. Support` : 'You'}
                </span>
                <span class="text-xs text-dim">{formatRelativeTime(msg.createdAt)}</span>
              </div>
              <p class="text-sm text-muted leading-relaxed whitespace-pre-line">{msg.message}</p>
            </div>
          </div>
        {/each}
      </div>

      {#if t.status === 'open' || t.status === 'in-progress'}
        <div class="divider"></div>
        <form
          method="POST"
          action="?/addMessage"
          use:enhance={() => {
            submitting = true;
            return async ({ result, update }) => {
              await update({ reset: false });
              submitting = false;
              if (result.type === 'success') {
                reply = '';
              }
            };
          }}
          class="space-y-3"
        >
          <input type="hidden" name="ticketId" value={t.id} />
          <textarea
            name="message"
            class="input-dark w-full min-h-[100px] resize-y text-sm"
            placeholder="Write a reply..."
            bind:value={reply}
            required
          ></textarea>
          <div class="flex justify-end">
            <button type="submit" class="btn-gold text-sm flex items-center gap-1.5" disabled={!reply.trim() || submitting}>
              <Send size={14} />
              {submitting ? 'Sending…' : 'Send Reply'}
            </button>
          </div>
        </form>
      {/if}
    </div>
  </div>

{:else if view === 'create'}
  <div class="space-y-6">
    <button type="button" class="flex items-center gap-2 text-sm text-accent hover:text-accent-light transition-colors" onclick={() => view = 'list'}>
      <ArrowLeft size={16} />
      Back to Tickets
    </button>

    <div class="max-w-2xl">
      <form method="POST" action="?/createTicket" class="glass-card p-6 space-y-6">
        <h2 class="text-lg font-semibold text-primary">Create New Ticket</h2>

        <div>
          <label for="subject" class="stat-label block mb-2">Subject</label>
          <input id="subject" name="subject" type="text" class="input-dark text-sm w-full" placeholder="Brief description of your issue" bind:value={subject} required />
        </div>

        <div>
          <p id="priority-label" class="stat-label block mb-3">Priority</p>
          <input type="hidden" name="priority" bind:value={priority} />
          <div class="flex gap-3" role="group" aria-labelledby="priority-label">
            {#each [{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }] as p}
              <button
                type="button"
                class="flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold transition-all border"
                style={priority === p.value
                  ? `background: ${getPriorityColor(p.value)}15; border-color: ${getPriorityColor(p.value)}4D; color: ${getPriorityColor(p.value)};`
                  : ''}
                class:border-white-5={priority !== p.value}
                class:text-muted={priority !== p.value}
                onclick={() => priority = p.value as 'low' | 'medium' | 'high'}
              >
                {p.label}
              </button>
            {/each}
          </div>
        </div>

        <div>
          <label for="msg-input" class="stat-label block mb-2">Message</label>
          <textarea id="msg-input" name="message" class="input-dark w-full min-h-[200px] resize-y" placeholder="Describe your issue in detail..." bind:value={message} required></textarea>
        </div>

        <button type="submit" class="btn-gold w-full py-3 text-base flex items-center justify-center gap-2" disabled={!subject.trim() || !message.trim() || submitting}>
          <Send size={18} />
          {submitting ? 'Submitting…' : 'Submit Ticket'}
        </button>
      </form>
    </div>
  </div>
{/if}
