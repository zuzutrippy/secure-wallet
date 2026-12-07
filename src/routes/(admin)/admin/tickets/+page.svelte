<!-- src/routes/(admin)/admin/tickets/+page.svelte -->
<script lang="ts">
  import { getStatusColor, getStatusLabel, getPriorityColor } from '$lib/utils/status';
  import { addToast } from '$lib/stores/toastStore';
  import { goto, invalidateAll } from '$app/navigation';
  import { deserialize } from '$app/forms';
  import { Search, ArrowLeft, ChevronRight, Send } from 'lucide-svelte';
  import { formatRelativeTime } from '$lib/utils/format';
  import DataTable from '$lib/tables/DataTable.svelte';
  import type { ColumnDef } from '$lib/tables/types';

  interface AdminTicket {
    id: string;
    displayId: string;
    userId: string;
    userName: string;
    userAvatar: string;
    subject: string;
    message: string;
    priority: 'low' | 'medium' | 'high';
    status: 'open' | 'in-progress' | 'resolved' | 'closed';
    assignedTo: string | null;
    lastResponse: string | null;
    responseCount: number;
    createdAt: string;
  }

  let { data } = $props();

  const selectedTicket = $derived(data.activeTicket as AdminTicket | null);
  const view = $derived<'list' | 'detail'>(selectedTicket ? 'detail' : 'list');

  // --- Filter state (URL-driven) ---
  let searchQuery = $state(data.filters.q);
  let statusFilter = $state(data.filters.status);
  let priorityFilter = $state(data.filters.priority);
  let assignedFilter = $state(data.filters.assigned);
  let debounceTimer: ReturnType<typeof setTimeout>;

  function applyFilters() {
    const params = new URLSearchParams();
    if (searchQuery) params.set('q', searchQuery);
    if (statusFilter && statusFilter !== 'all') params.set('status', statusFilter);
    if (priorityFilter && priorityFilter !== 'all') params.set('priority', priorityFilter);
    if (assignedFilter && assignedFilter !== 'all') params.set('assigned', assignedFilter);
    const qs = params.toString();
    goto(qs ? `/admin/tickets?${qs}` : '/admin/tickets', { keepFocus: true, noScroll: true, replaceState: true });
  }

  function onFilterChange() { applyFilters(); }
  function onSearchInput() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(applyFilters, 300);
  }

  // --- Detail view state ---
  let editStatus = $state('');
  let editPriority = $state('');
  let editAssigned = $state('');
  let replyMessage = $state('');
  let closeAfterReply = $state(false);
  let sendingReply = $state(false);

  $effect(() => {
    if (selectedTicket) {
      editStatus = selectedTicket.status;
      editPriority = selectedTicket.priority;
      editAssigned = selectedTicket.assignedTo ?? '';
    }
  });

  const columns: ColumnDef[] = [
    { key: 'ticket', header: 'Ticket', width: '22%' },
    { key: 'user', header: 'User', width: '16%', sortable: true },
    { key: 'messages', header: 'Messages', width: '10%', align: 'center' },
    { key: 'priority', header: 'Priority', width: '12%', sortable: true, align: 'center' },
    { key: 'status', header: 'Status', width: '12%', sortable: true, align: 'center' },
    { key: 'assigned', header: 'Assigned', width: '12%', align: 'center' },
    { key: 'date', header: 'Date', width: '16%', sortable: true, align: 'right' }
  ];

  function openTicket(ticket: AdminTicket) {
    replyMessage = '';
    closeAfterReply = false;
    goto(`/admin/tickets?id=${ticket.id}`, { invalidateAll: true });
  }

  function backToList() {
    goto('/admin/tickets', { invalidateAll: true });
  }

  function isHighPriorityOpen(ticket: { priority: string; status: string }): boolean {
    return ticket.priority === 'high' && (ticket.status === 'open' || ticket.status === 'in-progress');
  }

  async function callAction(action: string, payload: Record<string, string>) {
    const body = new FormData();
    for (const [k, v] of Object.entries(payload)) body.set(k, v);
    const response = await fetch(`/admin/tickets?/${action}`, { method: 'POST', body });
    const result = deserialize(await response.text());
    if (result.type === 'success') { await invalidateAll(); return true; }
    const data = result.type === 'failure' ? (result.data as { error?: string } | undefined) : undefined;
    addToast(data?.error ?? 'Action failed', 'error');
    return false;
  }

  async function updateStatus() {
    if (!selectedTicket) return;
    if (await callAction('changeStatus', { id: selectedTicket.id, status: editStatus })) {
      addToast(`Ticket status changed to ${getStatusLabel(editStatus)}`, 'success');
    }
  }

  async function updatePriority() {
    if (!selectedTicket) return;
    if (await callAction('changePriority', { id: selectedTicket.id, priority: editPriority })) {
      addToast(`Ticket priority changed to ${editPriority}`, 'success');
    }
  }

  async function updateAssignment() {
    if (!selectedTicket) return;
    if (await callAction('assignTicket', { id: selectedTicket.id, assignedTo: editAssigned })) {
      addToast(editAssigned ? `Ticket assigned to ${editAssigned}` : 'Ticket unassigned', 'info');
    }
  }

  async function sendReply() {
    if (!selectedTicket || !replyMessage.trim() || sendingReply) return;
    sendingReply = true;
    const ok = await callAction('adminReply', {
      id: selectedTicket.id,
      message: replyMessage,
      close: String(closeAfterReply)
    });
    sendingReply = false;
    if (ok) {
      addToast('Reply sent successfully', 'success');
      if (closeAfterReply) addToast('Ticket resolved', 'info');
      replyMessage = '';
      closeAfterReply = false;
    }
  }
</script>

{#if view === 'list'}
  <!-- ==================== LIST VIEW ==================== -->
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="font-display text-2xl font-bold text-primary hide-mobile-block">Support Tickets</h1>
      <p class="text-sm text-muted">{data.table.total.toLocaleString()} tickets</p>
    </div>

    <!-- Summary Cards -->
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
      <div class="glass-card-static p-4">
        <p class="stat-label">Open</p>
        <p class="stat-value font-mono mt-1 text-accent">{data.summary.open}</p>
      </div>
      <div class="glass-card-static p-4">
        <p class="stat-label">In Progress</p>
        <p class="stat-value font-mono mt-1 text-warn">{data.summary.inProgress}</p>
      </div>
      <div class="glass-card-static p-4">
        <p class="stat-label">High Priority</p>
        <p class="stat-value font-mono mt-1 text-danger">{data.summary.highPriorityActive}</p>
      </div>
      <div class="glass-card-static p-4">
        <p class="stat-label">Resolved</p>
        <p class="stat-value font-mono mt-1 text-success">{data.summary.resolved}</p>
      </div>
    </div>

    <!-- Filters -->
    <div class="flex flex-wrap gap-3">
      <div class="relative flex-1 min-w-[200px]">
        <Search size={16} class="absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" />
        <input type="text" class="input-dark text-sm search-field-padding w-full" placeholder="Search by subject, user, or ticket ID..." bind:value={searchQuery} oninput={onSearchInput} />
      </div>

      <select class="input-dark text-sm w-auto" bind:value={statusFilter} onchange={onFilterChange}>
        <option value="all">All Statuses</option>
        <option value="open">Open</option>
        <option value="in-progress">In Progress</option>
        <option value="resolved">Resolved</option>
        <option value="closed">Closed</option>
      </select>

      <select class="input-dark text-sm w-auto" bind:value={priorityFilter} onchange={onFilterChange}>
        <option value="all">All Priorities</option>
        <option value="high">High</option>
        <option value="medium">Medium</option>
        <option value="low">Low</option>
      </select>

      <select class="input-dark text-sm w-auto" bind:value={assignedFilter} onchange={onFilterChange}>
        <option value="all">All Agents</option>
        <option value="unassigned">Unassigned</option>
      </select>
    </div>

    <!-- DataTable -->
    <DataTable
      {columns}
      items={data.items}
      table={data.table}
      sort={data.sort}
      basePath="/admin/tickets"
      preserveParams={['q', 'status', 'priority', 'assigned']}
      onRowClick={openTicket}
      rowClass={(t) => isHighPriorityOpen(t) ? 'bg-danger-3 border-l-[3px] border-l-danger' : ''}
      emptyMessage="No tickets match your filters"
    >
      {#snippet row(ticket)}
        <td class="px-4 py-3">
          <div>
            <p class="text-sm font-medium text-primary truncate">{ticket.subject}</p>
            <p class="font-mono text-xs text-dim mt-0.5">#{ticket.displayId}</p>
          </div>
        </td>
        <td class="px-4 py-3">
          <div class="flex items-center gap-2">
            <div class="w-6 h-6 rounded-full bg-elevated flex items-center justify-center text-primary text-[0.625rem] font-semibold flex-shrink-0">
              {ticket.userAvatar || ticket.userName.split(' ').map((p: string) => p[0]).join('').slice(0, 2).toUpperCase()}
            </div>
            <span class="text-sm text-primary truncate">{ticket.userName}</span>
          </div>
        </td>
        <td class="px-4 py-3">
          <p class="text-sm text-muted truncate">{ticket.responseCount} messages</p>
        </td>
        <td class="px-4 py-3 text-center">
          <span class="text-xs font-semibold px-2.5 py-1 rounded-full capitalize"
            style="background: {getPriorityColor(ticket.priority)}15; color: {getPriorityColor(ticket.priority)};">
            {ticket.priority}
          </span>
        </td>
        <td class="px-4 py-3 text-center">
          <div class="flex items-center justify-center gap-1.5">
            <span class="w-2 h-2 rounded-full" style="background: {getStatusColor(ticket.status)};"></span>
            <span class="text-xs" style="color: {getStatusColor(ticket.status)};">{getStatusLabel(ticket.status)}</span>
          </div>
        </td>
        <td class="px-4 py-3 text-center text-xs text-muted">{ticket.assignedTo ?? '—'}</td>
        <td class="px-4 py-3 text-right text-xs text-dim">{formatRelativeTime(ticket.createdAt)}</td>
      {/snippet}

      {#snippet mobileCard(ticket)}
        <div class="px-4 py-3 {isHighPriorityOpen(ticket) ? 'border-l-[3px] border-l-danger' : ''}">
          <div class="flex items-start justify-between mb-2">
            <div class="min-w-0 flex-1">
              <p class="text-sm font-medium text-primary truncate">{ticket.subject}</p>
              <div class="flex items-center gap-2 mt-0.5">
                <p class="font-mono text-xs text-dim">#{ticket.displayId}</p>
                <span class="text-xs text-muted">• {ticket.userName}</span>
              </div>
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

{:else if view === 'detail' && selectedTicket}
  <!-- ==================== DETAIL VIEW ==================== -->
  <div class="space-y-6">
    <!-- Back Button -->
    <button type="button" class="flex items-center gap-2 text-sm text-accent hover:text-accent-light transition-colors" onclick={backToList}>
      <ArrowLeft size={16} />
      Back to Tickets
    </button>

    <!-- Ticket Header -->
    <div class="glass-card p-6">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 class="text-lg font-semibold text-primary">{selectedTicket.subject}</h2>
          <p class="font-mono text-xs text-dim mt-1">#{selectedTicket.displayId} &bull; {selectedTicket.userName} &bull; Opened {formatRelativeTime(selectedTicket.createdAt)}</p>
        </div>
        <div class="flex items-center gap-2 flex-shrink-0">
          <span class="text-xs font-semibold px-2.5 py-1 rounded-full capitalize"
            style="background: {getPriorityColor(selectedTicket.priority)}15; color: {getPriorityColor(selectedTicket.priority)};">
            {selectedTicket.priority}
          </span>
          <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full" style="background: {getStatusColor(selectedTicket.status)}15;">
            <span class="w-2 h-2 rounded-full" style="background: {getStatusColor(selectedTicket.status)};"></span>
            <span class="text-xs font-semibold" style="color: {getStatusColor(selectedTicket.status)};">{getStatusLabel(selectedTicket.status)}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Admin Controls -->
    <div class="glass-card p-4">
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex items-center gap-2">
          <label for="ticket-status" class="text-xs text-muted">Status:</label>
          <select id="ticket-status" class="input-dark text-sm w-auto" bind:value={editStatus} onchange={() => updateStatus()}>
            <option value="open">Open</option>
            <option value="in-progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
        </div>

        <div class="flex items-center gap-2">
          <label for="ticket-priority" class="text-xs text-muted">Priority:</label>
          <select id="ticket-priority" class="input-dark text-sm w-auto" bind:value={editPriority} onchange={() => updatePriority()}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>

        <div class="flex items-center gap-2">
          <label for="ticket-agent" class="text-xs text-muted">Assign:</label>
          <select id="ticket-agent" class="input-dark text-sm w-auto" bind:value={editAssigned} onchange={() => updateAssignment()}>
            <option value="">Unassigned</option>
            <option value="Agent Sarah">Agent Sarah</option>
            <option value="Agent Marcus">Agent Marcus</option>
            <option value="Agent David">Agent David</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Conversation Thread -->
    <div class="glass-card p-6 space-y-5">
      <h3 class="text-base font-semibold text-primary">Conversation ({data.messages.length})</h3>
      <div class="divider"></div>

      <div class="space-y-3">
        {#each data.messages as msg (msg.id)}
          {@const isAdmin = msg.authorRole !== 'user'}
          <div class="flex gap-3 rounded-lg p-3 {isAdmin ? 'bg-accent-4 border-l-[3px] border-l-accent' : 'bg-navy-800-40'}">
            <div class="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0 {isAdmin ? 'bg-accent-15 text-accent' : 'bg-elevated text-primary'}">
              {isAdmin ? 'You' : selectedTicket.userAvatar}
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2 mb-1">
                <span class="text-sm font-semibold {isAdmin ? 'text-accent' : 'text-primary'}">
                  {isAdmin ? 'Admin' : selectedTicket.userName}
                </span>
                <span class="text-xs text-dim">{formatRelativeTime(msg.createdAt)}</span>
              </div>
              <p class="text-sm text-muted leading-relaxed whitespace-pre-line">{msg.message}</p>
            </div>
          </div>
        {:else}
          <p class="text-sm text-dim text-center py-4">No messages yet.</p>
        {/each}
      </div>

      <!-- Admin Reply Box -->
      <div class="divider"></div>
      <div>
        <label for="admin-reply" class="stat-label block mb-2">Admin Reply</label>
        <textarea id="admin-reply" class="input-dark w-full min-h-[120px] resize-y text-sm" placeholder="Write a response to the user..." bind:value={replyMessage}></textarea>
        <div class="flex items-center justify-between mt-3">
          <div class="flex items-center gap-2">
            <input type="checkbox" id="close-after" class="rounded" bind:checked={closeAfterReply} />
            <label for="close-after" class="text-xs text-muted">Close ticket after sending</label>
          </div>
          <button type="button" class="btn-gold text-sm flex items-center gap-1.5" onclick={sendReply} disabled={!replyMessage.trim() || sendingReply}>
            <Send size={14} />
            {sendingReply ? 'Sending…' : 'Send Reply'}
          </button>
        </div>
      </div>
    </div>
  </div>
{/if}
