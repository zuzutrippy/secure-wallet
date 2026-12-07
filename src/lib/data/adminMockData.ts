// src/lib/data/adminMockData.ts

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  avatar: string;
  kycTier: 0 | 1 | 2 | 3;
  kycStatus: 'not-started' | 'pending' | 'verified' | 'rejected';
  status: 'active' | 'suspended' | 'banned';
  balanceUSD: number;
  joinDate: string;
  lastActive: string;
  country: string;
  transactionCount: number;
}

export interface AdminTransaction {
  id: string;
  userId: string;
  userName: string;
  type: 'send' | 'receive' | 'swap' | 'withdrawal' | 'deposit' | 'stake';
  amount: number;
  currency: string;
  toAmount?: number;
  toCurrency?: string;
  status: 'completed' | 'pending' | 'failed' | 'pending-review' | 'approved' | 'rejected' | 'flagged';
  flagReason?: string;
  date: string;
  relativeTime: string;
}

export interface AdminTicket {
  id: string;
  userId: string;
  userName: string;
  userAvatar: string;
  subject: string;
  message: string;
  priority: 'low' | 'medium' | 'high';
  status: 'open' | 'in-progress' | 'resolved' | 'closed';
  assignedTo?: string;
  createdAt: string;
  relativeTime: string;
  lastResponse?: string;
  responseCount: number;
}

export interface PlatformStats {
  totalUsers: number;
  activeUsers: number;
  newUsersToday: number;
  newUsersThisWeek: number;
  totalVolume24h: number;
  totalVolumeChange: number;
  totalDeposits24h: number;
  totalWithdrawals24h: number;
  pendingWithdrawals: number;
  pendingKYC: number;
  openTickets: number;
  totalStaked: number;
  platformRevenue24h: number;
}

// ============ Platform Stats ============

export const platformStats: PlatformStats = {
  totalUsers: 12847,
  activeUsers: 3291,
  newUsersToday: 47,
  newUsersThisWeek: 312,
  totalVolume24h: 4825000,
  totalVolumeChange: 12.4,
  totalDeposits24h: 2890000,
  totalWithdrawals24h: 1935000,
  pendingWithdrawals: 23,
  pendingKYC: 156,
  openTickets: 34,
  totalStaked: 18500000,
  platformRevenue24h: 14250
};

// ============ Admin Users ============

export const adminUsers: AdminUser[] = [
  {
    id: 'usr-001',
    name: 'Hanz Golden',
    email: 'hanz.golden@email.com',
    avatar: 'HG',
    kycTier: 2,
    kycStatus: 'verified',
    status: 'active',
    balanceUSD: 6466.10,
    joinDate: '2025-11-15',
    lastActive: '2026-04-12',
    country: 'Germany',
    transactionCount: 47
  },
  {
    id: 'usr-002',
    name: 'Sofia Ramirez',
    email: 'sofia.ramirez@email.com',
    avatar: 'SR',
    kycTier: 3,
    kycStatus: 'verified',
    status: 'active',
    balanceUSD: 312450.80,
    joinDate: '2025-08-22',
    lastActive: '2026-04-12',
    country: 'Spain',
    transactionCount: 234
  },
  {
    id: 'usr-003',
    name: 'James Chen',
    email: 'james.chen@email.com',
    avatar: 'JC',
    kycTier: 2,
    kycStatus: 'verified',
    status: 'active',
    balanceUSD: 89200.50,
    joinDate: '2025-09-10',
    lastActive: '2026-04-11',
    country: 'Singapore',
    transactionCount: 156
  },
  {
    id: 'usr-004',
    name: 'Elena Volkov',
    email: 'elena.volkov@email.com',
    avatar: 'EV',
    kycTier: 1,
    kycStatus: 'pending',
    status: 'active',
    balanceUSD: 2340.00,
    joinDate: '2026-03-01',
    lastActive: '2026-04-10',
    country: 'Ukraine',
    transactionCount: 12
  },
  {
    id: 'usr-005',
    name: 'Marcus Thompson',
    email: 'marcus.t@email.com',
    avatar: 'MT',
    kycTier: 0,
    kycStatus: 'not-started',
    status: 'active',
    balanceUSD: 0,
    joinDate: '2026-04-10',
    lastActive: '2026-04-10',
    country: 'United States',
    transactionCount: 0
  },
  {
    id: 'usr-006',
    name: 'Aisha Okafor',
    email: 'aisha.okafor@email.com',
    avatar: 'AO',
    kycTier: 3,
    kycStatus: 'verified',
    status: 'active',
    balanceUSD: 178900.25,
    joinDate: '2025-07-14',
    lastActive: '2026-04-12',
    country: 'Nigeria',
    transactionCount: 312
  },
  {
    id: 'usr-007',
    name: 'Kenji Tanaka',
    email: 'kenji.t@email.com',
    avatar: 'KT',
    kycTier: 2,
    kycStatus: 'verified',
    status: 'suspended',
    balanceUSD: 45600.00,
    joinDate: '2025-10-05',
    lastActive: '2026-03-28',
    country: 'Japan',
    transactionCount: 89
  },
  {
    id: 'usr-008',
    name: 'Liam O\'Brien',
    email: 'liam.obrien@email.com',
    avatar: 'LO',
    kycTier: 1,
    kycStatus: 'rejected',
    status: 'banned',
    balanceUSD: 120.00,
    joinDate: '2026-01-20',
    lastActive: '2026-02-15',
    country: 'Ireland',
    transactionCount: 3
  },
  {
    id: 'usr-009',
    name: 'Priya Sharma',
    email: 'priya.sharma@email.com',
    avatar: 'PS',
    kycTier: 2,
    kycStatus: 'verified',
    status: 'active',
    balanceUSD: 23890.40,
    joinDate: '2025-12-01',
    lastActive: '2026-04-11',
    country: 'India',
    transactionCount: 67
  },
  {
    id: 'usr-010',
    name: 'Carlos Mendez',
    email: 'carlos.m@email.com',
    avatar: 'CM',
    kycTier: 1,
    kycStatus: 'pending',
    status: 'active',
    balanceUSD: 5100.00,
    joinDate: '2026-02-14',
    lastActive: '2026-04-09',
    country: 'Mexico',
    transactionCount: 28
  },
  {
    id: 'usr-011',
    name: 'Anna Kowalski',
    email: 'anna.k@email.com',
    avatar: 'AK',
    kycTier: 3,
    kycStatus: 'verified',
    status: 'active',
    balanceUSD: 256700.00,
    joinDate: '2025-06-30',
    lastActive: '2026-04-12',
    country: 'Poland',
    transactionCount: 445
  },
  {
    id: 'usr-012',
    name: 'David Kim',
    email: 'david.kim@email.com',
    avatar: 'DK',
    kycTier: 0,
    kycStatus: 'not-started',
    status: 'active',
    balanceUSD: 50.00,
    joinDate: '2026-04-11',
    lastActive: '2026-04-11',
    country: 'South Korea',
    transactionCount: 1
  }
];

// ============ Admin Transactions ============

export const adminTransactions: AdminTransaction[] = [
  {
    id: 'atx-001',
    userId: 'usr-002',
    userName: 'Sofia Ramirez',
    type: 'withdrawal',
    amount: 25000,
    currency: 'USDT',
    status: 'pending-review',
    date: '2026-04-12T14:30:00Z',
    relativeTime: '2 hours ago'
  },
  {
    id: 'atx-002',
    userId: 'usr-006',
    userName: 'Aisha Okafor',
    type: 'swap',
    amount: 2.5,
    currency: 'BTC',
    toAmount: 42500,
    toCurrency: 'USDT',
    status: 'completed',
    date: '2026-04-12T13:15:00Z',
    relativeTime: '3 hours ago'
  },
  {
    id: 'atx-003',
    userId: 'usr-003',
    userName: 'James Chen',
    type: 'deposit',
    amount: 10000,
    currency: 'USDC',
    status: 'completed',
    date: '2026-04-12T12:00:00Z',
    relativeTime: '4 hours ago'
  },
  {
    id: 'atx-004',
    userId: 'usr-007',
    userName: 'Kenji Tanaka',
    type: 'withdrawal',
    amount: 15000,
    currency: 'USDT',
    status: 'flagged',
    flagReason: 'High value withdrawal',
    date: '2026-04-12T11:45:00Z',
    relativeTime: '5 hours ago'
  },
  {
    id: 'atx-005',
    userId: 'usr-001',
    userName: 'Hanz Golden',
    type: 'send',
    amount: 0.05,
    currency: 'BTC',
    status: 'completed',
    date: '2026-04-12T10:30:00Z',
    relativeTime: '6 hours ago'
  },
  {
    id: 'atx-006',
    userId: 'usr-011',
    userName: 'Anna Kowalski',
    type: 'stake',
    amount: 5,
    currency: 'ETH',
    status: 'completed',
    date: '2026-04-12T09:20:00Z',
    relativeTime: '7 hours ago'
  },
  {
    id: 'atx-007',
    userId: 'usr-009',
    userName: 'Priya Sharma',
    type: 'receive',
    amount: 1500,
    currency: 'USDT',
    status: 'completed',
    date: '2026-04-12T08:10:00Z',
    relativeTime: '8 hours ago'
  },
  {
    id: 'atx-008',
    userId: 'usr-008',
    userName: 'Liam O\'Brien',
    type: 'withdrawal',
    amount: 120,
    currency: 'USDT',
    status: 'flagged',
    flagReason: 'Unusual pattern detected',
    date: '2026-04-11T22:30:00Z',
    relativeTime: '18 hours ago'
  },
  {
    id: 'atx-009',
    userId: 'usr-006',
    userName: 'Aisha Okafor',
    type: 'withdrawal',
    amount: 8000,
    currency: 'USDC',
    status: 'pending-review',
    date: '2026-04-11T20:15:00Z',
    relativeTime: '20 hours ago'
  },
  {
    id: 'atx-010',
    userId: 'usr-004',
    userName: 'Elena Volkov',
    type: 'deposit',
    amount: 2340,
    currency: 'USDT',
    status: 'completed',
    date: '2026-04-11T18:00:00Z',
    relativeTime: '22 hours ago'
  },
  {
    id: 'atx-011',
    userId: 'usr-010',
    userName: 'Carlos Mendez',
    type: 'swap',
    amount: 1000,
    currency: 'USDC',
    toAmount: 0.059,
    toCurrency: 'BTC',
    status: 'completed',
    date: '2026-04-11T15:30:00Z',
    relativeTime: '1 day ago'
  },
  {
    id: 'atx-012',
    userId: 'usr-003',
    userName: 'James Chen',
    type: 'send',
    amount: 5,
    currency: 'ETH',
    status: 'completed',
    date: '2026-04-11T12:00:00Z',
    relativeTime: '1 day ago'
  },
  {
    id: 'atx-013',
    userId: 'usr-002',
    userName: 'Sofia Ramirez',
    type: 'stake',
    amount: 10,
    currency: 'ETH',
    status: 'completed',
    date: '2026-04-11T10:00:00Z',
    relativeTime: '1 day ago'
  },
  {
    id: 'atx-014',
    userId: 'usr-007',
    userName: 'Kenji Tanaka',
    type: 'send',
    amount: 500,
    currency: 'USDT',
    status: 'flagged',
    flagReason: 'Multiple failed attempts',
    date: '2026-04-10T23:00:00Z',
    relativeTime: '2 days ago'
  },
  {
    id: 'atx-015',
    userId: 'usr-011',
    userName: 'Anna Kowalski',
    type: 'withdrawal',
    amount: 50000,
    currency: 'USDT',
    status: 'approved',
    date: '2026-04-10T16:30:00Z',
    relativeTime: '2 days ago'
  },
  {
    id: 'atx-016',
    userId: 'usr-009',
    userName: 'Priya Sharma',
    type: 'deposit',
    amount: 3000,
    currency: 'USDC',
    status: 'completed',
    date: '2026-04-10T14:00:00Z',
    relativeTime: '2 days ago'
  },
  {
    id: 'atx-017',
    userId: 'usr-001',
    userName: 'Hanz Golden',
    type: 'swap',
    amount: 0.1,
    currency: 'ETH',
    toAmount: 170,
    toCurrency: 'USDT',
    status: 'completed',
    date: '2026-04-10T11:00:00Z',
    relativeTime: '2 days ago'
  },
  {
    id: 'atx-018',
    userId: 'usr-012',
    userName: 'David Kim',
    type: 'deposit',
    amount: 50,
    currency: 'USDT',
    status: 'completed',
    date: '2026-04-11T09:00:00Z',
    relativeTime: '1 day ago'
  }
];

// ============ Admin Tickets ============

export const adminTickets: AdminTicket[] = [
  // Same 4 from user-facing supportTickets
  {
    id: 'CW-48291',
    userId: 'usr-001',
    userName: 'Hanz Golden',
    userAvatar: 'HG',
    subject: 'Unable to withdraw to bank account',
    message: 'I have been trying to withdraw funds to my Chase bank account but the transaction keeps failing after OTP verification.',
    priority: 'high',
    status: 'in-progress',
    assignedTo: 'Agent Sarah',
    createdAt: '2026-03-28T10:30:00Z',
    relativeTime: '2 weeks ago',
    lastResponse: 'Our team is investigating the issue with your bank integration.',
    responseCount: 2
  },
  {
    id: 'CW-47856',
    userId: 'usr-001',
    userName: 'Hanz Golden',
    userAvatar: 'HG',
    subject: 'KYC verification pending for over a week',
    message: 'I submitted my KYC documents 8 days ago and the status still shows pending. Can you please expedite this?',
    priority: 'medium',
    status: 'open',
    createdAt: '2026-03-25T14:15:00Z',
    relativeTime: '2 weeks ago',
    responseCount: 0
  },
  {
    id: 'CW-46102',
    userId: 'usr-001',
    userName: 'Hanz Golden',
    userAvatar: 'HG',
    subject: 'Question about staking rewards calculation',
    message: 'I would like to understand how the ETH staking APY is calculated and when rewards are distributed.',
    priority: 'low',
    status: 'resolved',
    assignedTo: 'Agent Marcus',
    createdAt: '2026-03-18T09:00:00Z',
    relativeTime: '3 weeks ago',
    lastResponse: 'Staking rewards are calculated daily and distributed every 7 days.',
    responseCount: 3
  },
  {
    id: 'CW-45780',
    userId: 'usr-001',
    userName: 'Hanz Golden',
    userAvatar: 'HG',
    subject: 'Swap transaction stuck in pending',
    message: 'My ETH to USDT swap from March 10th is still showing as pending. Transaction hash: 0x7f4e8d...',
    priority: 'high',
    status: 'closed',
    assignedTo: 'Agent Sarah',
    createdAt: '2026-03-10T16:45:00Z',
    relativeTime: '1 month ago',
    lastResponse: 'The transaction has been resolved and funds credited to your wallet.',
    responseCount: 4
  },
  // Additional admin-only tickets from other users
  {
    id: 'CW-48350',
    userId: 'usr-002',
    userName: 'Sofia Ramirez',
    userAvatar: 'SR',
    subject: 'Large withdrawal taking too long',
    message: 'I requested a $25,000 USDT withdrawal over 24 hours ago and it is still showing as pending review. Please prioritize.',
    priority: 'high',
    status: 'open',
    createdAt: '2026-04-11T16:00:00Z',
    relativeTime: '20 hours ago',
    responseCount: 0
  },
  {
    id: 'CW-48320',
    userId: 'usr-004',
    userName: 'Elena Volkov',
    userAvatar: 'EV',
    subject: 'KYC document upload keeps failing',
    message: 'Every time I try to upload my passport scan, the page shows an error. I have tried different browsers and file formats.',
    priority: 'medium',
    status: 'in-progress',
    assignedTo: 'Agent Marcus',
    createdAt: '2026-04-10T11:30:00Z',
    relativeTime: '2 days ago',
    lastResponse: 'We are looking into the upload issue. Could you try a JPEG under 5MB?',
    responseCount: 1
  },
  {
    id: 'CW-48295',
    userId: 'usr-009',
    userName: 'Priya Sharma',
    userAvatar: 'PS',
    subject: 'Incorrect balance shown after deposit',
    message: 'I deposited 3,000 USDC two days ago and my balance still does not reflect the deposit. The blockchain confirms the transaction.',
    priority: 'high',
    status: 'in-progress',
    assignedTo: 'Agent Sarah',
    createdAt: '2026-04-10T09:00:00Z',
    relativeTime: '2 days ago',
    lastResponse: 'We have identified the issue and are crediting your account manually.',
    responseCount: 3
  },
  {
    id: 'CW-48200',
    userId: 'usr-010',
    userName: 'Carlos Mendez',
    userAvatar: 'CM',
    subject: 'How to enable two-factor authentication?',
    message: 'I cannot find the option to enable 2FA on my account. Is it available for Tier 1 users?',
    priority: 'low',
    status: 'resolved',
    assignedTo: 'Agent Marcus',
    createdAt: '2026-04-08T14:00:00Z',
    relativeTime: '4 days ago',
    lastResponse: '2FA is available under Account > Security & Privacy for all users.',
    responseCount: 2
  },
  {
    id: 'CW-48150',
    userId: 'usr-006',
    userName: 'Aisha Okafor',
    userAvatar: 'AO',
    subject: 'Request to increase withdrawal limit',
    message: 'I have Tier 3 KYC but my daily withdrawal limit seems lower than expected. Can this be reviewed?',
    priority: 'medium',
    status: 'open',
    createdAt: '2026-04-07T10:00:00Z',
    relativeTime: '5 days ago',
    responseCount: 0
  },
  {
    id: 'CW-48100',
    userId: 'usr-003',
    userName: 'James Chen',
    userAvatar: 'JC',
    subject: 'API access for portfolio tracking',
    message: 'Is there an API endpoint I can use to pull my portfolio data into a third-party tracker?',
    priority: 'low',
    status: 'closed',
    assignedTo: 'Agent Sarah',
    createdAt: '2026-04-05T08:30:00Z',
    relativeTime: '1 week ago',
    lastResponse: 'API access is currently in beta. We will notify you when it becomes available.',
    responseCount: 2
  }
];

// ============ Chart Data ============

export const signupData = [
  { day: 'Mon', count: 42 },
  { day: 'Tue', count: 58 },
  { day: 'Wed', count: 35 },
  { day: 'Thu', count: 67 },
  { day: 'Fri', count: 52 },
  { day: 'Sat', count: 31 },
  { day: 'Sun', count: 47 }
];

export const volumeData = [
  { day: 'Mon', volume: 3200000 },
  { day: 'Tue', volume: 4100000 },
  { day: 'Wed', volume: 3800000 },
  { day: 'Thu', volume: 5200000 },
  { day: 'Fri', volume: 4825000 },
  { day: 'Sat', volume: 2900000 },
  { day: 'Sun', volume: 3400000 }
];
