//src/lib/utils/format.ts

/** Format a token amount for display. Strips trailing zeros and limits decimals by token type. */
export function formatTokenAmount(amount: string, symbol: string): string {
  const num = parseFloat(amount);
  if (isNaN(num)) return amount;
  if (num === 0) return '0';

  if (['USDT', 'USDC', 'USD', 'DAI', 'BUSD'].includes(symbol)) {
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  if (symbol === 'BTC') return stripTrailingZeros(num.toFixed(6));
  return stripTrailingZeros(num.toFixed(4));
}

/** Format a USD amount with currency symbol and optional sign. */
export function formatUSD(amount: number, showSign: boolean = false): string {
  const formatted = Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  if (showSign && amount > 0) return `+$${formatted}`;
  if (showSign && amount < 0) return `-$${formatted}`;
  return `$${formatted}`;
}

/** Format a USD value for transaction rows with color class. */
export function formatTxUSD(amount: number, type: string): { text: string; class: string } {
  if (type === 'receive') {
    return { text: `+$${Math.abs(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, class: 'change-positive' };
  }
  if (type === 'send' || type === 'withdrawal') {
    return { text: `-$${Math.abs(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, class: 'change-negative' };
  }
  return { text: '—', class: 'change-neutral' };
}

/** Truncate a wallet address for display. */
export function truncateAddress(address: string, startChars: number = 6, endChars: number = 4): string {
  if (!address || address.length <= startChars + endChars + 3) return address;
  return `${address.slice(0, startChars)}...${address.slice(-endChars)}`;
}

/** Format a crypto price for display. */
export function formatPrice(price: number): string {
  if (price >= 1) {
    return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
}

function stripTrailingZeros(value: string): string {
  if (!value.includes('.')) return value;
  return value.replace(/\.?0+$/, '');
}

const AUDIT_LABELS: Record<string, string> = {
  'user.login.success': 'Logged in',
  'user.login.failure': 'Failed login attempt',
  'user.signup': 'Created an account',
  'user.suspend': 'Suspended a user',
  'user.ban': 'Banned a user',
  'user.activate': 'Activated a user',
  'user.approve': 'Approved a user',
  'user.profile.update': 'Updated their profile',
  'user.settings.update': 'Updated settings',
  'user.password.change': 'Changed password',
  'user.2fa.toggle': 'Toggled two-factor auth',
  'transaction.create': 'Created a transaction',
  'transaction.update': 'Edited a transaction',
  'transaction.approve': 'Approved a transaction',
  'transaction.reject': 'Rejected a transaction',
  'transaction.flag': 'Flagged a transaction',
  'withdrawal.create': 'Submitted a withdrawal',
  'withdrawal.approve': 'Approved a withdrawal',
  'withdrawal.reject': 'Rejected a withdrawal',
  'kyc.submit': 'Submitted KYC verification',
  'kyc.approve': 'Approved KYC verification',
  'kyc.reject': 'Rejected KYC verification',
  'admin.kyc_approve': 'Approved KYC verification',
  'admin.kyc_reject': 'Rejected KYC verification',
  'ticket.create': 'Created a support ticket',
  'ticket.reply': 'Replied to a ticket',
  'ticket.assign': 'Assigned a ticket',
  'ticket.status': 'Changed ticket status',
  'ticket.priority': 'Changed ticket priority',
  'stake.create': 'Created a stake position',
  'stake.unstake': 'Initiated unstaking',
  'wallet.generate': 'Configured wallet addresses',
  'approval-rule.create': 'Created an approval rule',
  'approval-rule.toggle': 'Toggled an approval rule',
  'approval-rule.delete': 'Deleted an approval rule'
};

/** Converts a raw audit log action string into a human-readable label. */
export function formatAuditAction(action: string, targetId?: string | null): string {
  const label = AUDIT_LABELS[action] ?? action.replace(/\./g, ' ');
  if (targetId) {
    const shortId = targetId.length > 10 ? targetId.slice(0, 8) : targetId;
    return `${label} #${shortId}`;
  }
  return label;
}

/** Format a Date/ISO string as a readable date. */
export function formatDate(date: Date | string, style: 'short' | 'long' = 'short'): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (style === 'long') {
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  }
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Format a Date/ISO string as a short relative time ("2h ago", "1d ago"). */
export function formatRelativeTime(date: Date | string): string {
  const then = typeof date === 'string' ? new Date(date).getTime() : date.getTime();
  const diff = Date.now() - then;

  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
