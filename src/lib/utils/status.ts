// src/lib/utils/status.ts

/** Get the display color for a ticket/transaction status */
export function getStatusColor(status: string): string {
  switch (status) {
    case 'open': return '#C9B398';
    case 'in-progress': return '#D4A94B';
    case 'resolved': return '#5B8A72';
    case 'closed': return '#8B9BB4';
    case 'confirmed': return '#5B8A72';
    case 'pending': return '#D4A94B';
    case 'failed': return '#C75B5B';
    case 'pending-review': return '#D4A94B';
    case 'approved': return '#5B8A72';
    case 'rejected': return '#C75B5B';
    case 'flagged': return '#C75B5B';
    case 'active': return '#5B8A72';
    case 'suspended': return '#D4A94B';
    case 'banned': return '#C75B5B';
    default: return '#8B9BB4';
  }
}

/** Get the display label for a status value */
export function getStatusLabel(status: string, context: 'user' | 'admin' = 'user'): string {
  if (context === 'admin') {
    switch (status) {
      case 'pending': return 'Pending';
      case 'pending-review': return 'Pending Review';
      case 'approved': return 'Approved';
      case 'confirmed': return 'Confirmed';
      case 'completed': return 'Completed';
      case 'rejected': return 'Rejected';
      case 'flagged': return 'Flagged';
      case 'failed': return 'Failed';
      case 'open': return 'Open';
      case 'in-progress': return 'In Progress';
      case 'resolved': return 'Resolved';
      case 'closed': return 'Closed';
      case 'active': return 'Active';
      case 'suspended': return 'Suspended';
      case 'banned': return 'Banned';
      case 'not-started': return 'Not Started';
      case 'verified': return 'Verified';
      default: return status.charAt(0).toUpperCase() + status.slice(1);
    }
  }
  switch (status) {
    case 'pending': return 'Processing';
    case 'pending-review': return 'Processing';
    case 'approved': return 'Processing';
    case 'confirmed': return 'Confirmed';
    case 'completed': return 'Confirmed';
    case 'rejected': return 'Declined';
    case 'flagged': return 'Under Review';
    case 'failed': return 'Failed';
    case 'open': return 'Open';
    case 'in-progress': return 'In Progress';
    case 'resolved': return 'Resolved';
    case 'closed': return 'Closed';
    case 'active': return 'Active';
    case 'suspended': return 'Suspended';
    case 'banned': return 'Banned';
    case 'not-started': return 'Not Started';
    case 'verified': return 'Verified';
    default: return status.charAt(0).toUpperCase() + status.slice(1);
  }
}

/** Get the display color for a priority level */
export function getPriorityColor(priority: string): string {
  switch (priority) {
    case 'high': return '#C75B5B';
    case 'medium': return '#D4A94B';
    case 'low': return '#5B8A72';
    default: return '#8B9BB4';
  }
}

/** Get a KYC tier display label */
export function getKYCTierLabel(tier: number): string {
  switch (tier) {
    case 0: return 'Unverified';
    case 1: return 'Basic';
    case 2: return 'Intermediate';
    case 3: return 'Advanced';
    default: return `Tier ${tier}`;
  }
}

// ============ Asset Class ============

const FIAT_CODES = new Set([
  'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'CHF', 'JPY', 'CNY', 'INR', 'BRL',
  'MXN', 'KRW', 'SGD', 'HKD', 'NZD', 'SEK', 'NOK', 'DKK', 'ZAR', 'AED'
]);

export function isFiatToken(token: string): boolean {
  return FIAT_CODES.has(token.toUpperCase());
}

export function getAssetClassLabel(token: string): string {
  return isFiatToken(token) ? 'Fiat' : 'Crypto';
}

export function getAssetClassColor(token: string): string {
  return isFiatToken(token) ? '#D4A94B' : '#5B8A72';
}

// ============ Document Status ============

export function getDocStatusColor(status: string): string {
  switch (status) {
    case 'verified': return '#5B8A72';
    case 'uploaded': return '#D4A94B';
    case 'rejected': return '#C75B5B';
    default: return '#8B9BB4';
  }
}

export function getDocStatusLabel(status: string): string {
  switch (status) {
    case 'verified': return 'Verified';
    case 'uploaded': return 'Under Review';
    case 'rejected': return 'Rejected';
    default: return 'Not Uploaded';
  }
}

// ============ Transaction Type Helpers ============

/**
 * Past-tense type label for user-facing pages.
 * "Sent", "Received", "Swapped", etc.
 */
export function getTypeLabelPast(type: string): string {
  switch (type) {
    case 'receive': return 'Received';
    case 'send': return 'Sent';
    case 'swap': return 'Swapped';
    case 'stake': return 'Staked';
    case 'unstake': return 'Unstaked';
    case 'withdrawal': return 'Withdrawal';
    case 'deposit': return 'Deposit';
    default: return type;
  }
}

/**
 * Present-tense type label for admin pages and filters.
 * "Send", "Receive", "Swap", etc.
 */
export function getTypeLabel(type: string): string {
  switch (type) {
    case 'send': return 'Send';
    case 'receive': return 'Receive';
    case 'swap': return 'Swap';
    case 'withdrawal': return 'Withdrawal';
    case 'deposit': return 'Deposit';
    case 'stake': return 'Stake';
    case 'unstake': return 'Unstake';
    default: return type;
  }
}

/**
 * Color for transaction type badges (admin pages).
 */
export function getTypeColor(type: string): string {
  switch (type) {
    case 'send': return '#C75B5B';
    case 'receive': return '#5B8A72';
    case 'swap': return '#C9B398';
    case 'withdrawal': return '#D4A94B';
    case 'deposit': return '#5B8A72';
    case 'stake': return '#627EEA';
    case 'unstake': return '#627EEA';
    default: return '#8B9BB4';
  }
}
