//src/lib/data/mockData.ts
export type TransactionStatus =
  | 'confirmed'
  | 'pending'
  | 'failed'
  | 'completed'
  | 'pending-review'
  | 'approved'
  | 'rejected'
  | 'flagged';
export type TransactionType =
  | 'send'
  | 'receive'
  | 'swap'
  | 'stake'
  | 'unstake'
  | 'withdrawal'
  | 'deposit';

export interface Token {
  symbol: string;
  name: string;
  amount: string;
  amountUSD: number;
  price: number;
  change24h: number;
  change7d: number;
  color: string;
  icon: string;
  address: string;
  marketCap: string;
  volume24h: string;
  circulatingSupply: string;
  maxSupply: string;
  ath: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  status: TransactionStatus;
  token: string;
  tokenTo?: string;
  amount: string;
  amountUSD: number;
  amountTo?: string;
  from: string;
  to: string;
  txHash: string;
  fee: string;
  feeUSD: number;
  block?: number;
  confirmations?: number;
  date: string;
  relativeTime: string;
}

export interface StakePosition {
  id: string;
  token: string;
  amount: string;
  amountUSD: number;
  apy: number;
  rewardsEarned: string;
  rewardsUSD: number;
  stakedSince: string;
  lockPeriod: string;
  status: 'active' | 'unstaking' | 'completed';
}

export interface StakeOption {
  token: string;
  apy: number;
  grossAPY?: number;
  commission?: number;
  minStake: string;
  lockPeriod: string;
  available: boolean;
}

export interface BankAccount {
  id: string;
  bankName: string;
  last4: string;
  type: string;
  isDefault: boolean;
}

export interface Withdrawal {
  id: string;
  amount: number;
  currency: string;
  bankAccount: string;
  bankName: string;
  status: TransactionStatus;
  date: string;
  relativeTime: string;
  estimatedArrival?: string;
}

export interface UserProfile {
  name: string;
  email: string;
  avatar: string;
  memberSince: string;
  twoFactorEnabled: boolean;
  recoveryConfigured: boolean;
  lastLogin: string;
  kycVerified: boolean;
}

// ============ User Profile ============

export const userProfile: UserProfile = {
  name: 'Hanz Golden',
  email: 'a.mitchell@protonmail.com',
  avatar: 'AM',
  memberSince: 'January 2025',
  twoFactorEnabled: true,
  recoveryConfigured: true,
  lastLogin: 'Today, 9:41 AM',
  kycVerified: true
};

// ============ Tokens ============

export const tokens: Token[] = [
  {
    symbol: 'BNB',
    name: 'BNB',
    amount: '0.00000000',
    amountUSD: 0.00,
    price: 580.00,
    change24h: 0.5,
    change7d: 1.8,
    color: '#F3BA2F',
    icon: '/crypto-icons/bnb.svg',
    address: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18',
    marketCap: '$89B',
    volume24h: '$1.2B',
    circulatingSupply: '153M',
    maxSupply: '200M',
    ath: '$690'
  },
  {
    symbol: 'BTC',
    name: 'Bitcoin',
    amount: '0.04479752',
    amountUSD: 2997.18,
    price: 64850.00,
    change24h: 1.2,
    change7d: 4.5,
    color: '#F7931A',
    icon: '/crypto-icons/btc.svg',
    address: 'bc1qxm2lqaa7pesvjumy1a0jh3j3sp0fzzecz ehv97',
    marketCap: '$1.27T',
    volume24h: '$28.4B',
    circulatingSupply: '19.6M',
    maxSupply: '21M',
    ath: '$73,750'
  },
  {
    symbol: 'ETH',
    name: 'Ethereum',
    amount: '0.51671041',
    amountUSD: 1007.02,
    price: 1950.00,
    change24h: -0.8,
    change7d: 2.1,
    color: '#627EEA',
    icon: '/crypto-icons/eth.svg',
    address: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18',
    marketCap: '$234B',
    volume24h: '$12.1B',
    circulatingSupply: '120.2M',
    maxSupply: '—',
    ath: '$4,891'
  },
  {
    symbol: 'SOL',
    name: 'Solana',
    amount: '0.00000000',
    amountUSD: 0.00,
    price: 145.00,
    change24h: 3.1,
    change7d: 8.2,
    color: '#9945FF',
    icon: '/crypto-icons/sol.svg',
    address: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
    marketCap: '$63B',
    volume24h: '$3.8B',
    circulatingSupply: '435M',
    maxSupply: '—',
    ath: '$260'
  },
  {
    symbol: 'DOGE',
    name: 'Dogecoin',
    amount: '0.00000000',
    amountUSD: 0.00,
    price: 0.082,
    change24h: 2.3,
    change7d: -1.1,
    color: '#C2A633',
    icon: '/crypto-icons/doge.svg',
    address: '',
    marketCap: '$12B',
    volume24h: '$0.6B',
    circulatingSupply: '143B',
    maxSupply: '—',
    ath: '$0.74'
  },
  {
    symbol: 'TRX',
    name: 'Tron',
    amount: '0.00000000',
    amountUSD: 0.00,
    price: 0.125,
    change24h: 1.1,
    change7d: 3.4,
    color: '#FF0013',
    icon: '/crypto-icons/trx.svg',
    address: '',
    marketCap: '$11B',
    volume24h: '$0.5B',
    circulatingSupply: '88B',
    maxSupply: '—',
    ath: '$0.30'
  },
  {
    symbol: 'XRP',
    name: 'Ripple',
    amount: '0.00000000',
    amountUSD: 0.00,
    price: 0.62,
    change24h: -1.5,
    change7d: -3.2,
    color: '#00AAE4',
    icon: '/crypto-icons/xrp.svg',
    address: 'rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh',
    marketCap: '$34B',
    volume24h: '$1.5B',
    circulatingSupply: '54B',
    maxSupply: '100B',
    ath: '$3.84'
  },
  {
    symbol: 'LTC',
    name: 'Litecoin',
    amount: '0.00000000',
    amountUSD: 0.00,
    price: 68.50,
    change24h: 0.9,
    change7d: 2.7,
    color: '#345D9D',
    icon: '/crypto-icons/ltc.svg',
    address: '',
    marketCap: '$5.1B',
    volume24h: '$0.4B',
    circulatingSupply: '74M',
    maxSupply: '84M',
    ath: '$412'
  },
  {
    symbol: 'ADA',
    name: 'Cardano',
    amount: '0.00000000',
    amountUSD: 0.00,
    price: 0.45,
    change24h: 1.8,
    change7d: 5.4,
    color: '#0033AD',
    icon: '/crypto-icons/ada.svg',
    address: '',
    marketCap: '$16B',
    volume24h: '$0.8B',
    circulatingSupply: '35B',
    maxSupply: '45B',
    ath: '$3.10'
  },
  {
    symbol: 'USDC',
    name: 'USD Coin',
    amount: '0.00000000',
    amountUSD: 0.00,
    price: 1.00,
    change24h: 0.0,
    change7d: 0.0,
    color: '#2775CA',
    icon: '/crypto-icons/usdc.svg',
    address: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18',
    marketCap: '$43B',
    volume24h: '$8.1B',
    circulatingSupply: '43B',
    maxSupply: '—',
    ath: '$1.00'
  },
  {
    symbol: 'USDT',
    name: 'Tether',
    amount: '2462.00000000',
    amountUSD: 2461.90,
    price: 1.00,
    change24h: 0.0,
    change7d: 0.0,
    color: '#26A17B',
    icon: '/crypto-icons/usdt.svg',
    address: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18',
    marketCap: '$104B',
    volume24h: '$45.2B',
    circulatingSupply: '104B',
    maxSupply: '—',
    ath: '$1.00'
  },
  {
    symbol: 'EUR',
    name: 'Euro Wallet',
    amount: '0.00000000',
    amountUSD: 0.00,
    price: 1.08,
    change24h: 0,
    change7d: 0,
    color: '#003399',
    icon: '/crypto-icons/eur.svg',
    address: '',
    marketCap: '—',
    volume24h: '—',
    circulatingSupply: '—',
    maxSupply: '—',
    ath: '—'
  },
  {
    symbol: 'USD',
    name: 'USD Wallet',
    amount: '0.00000000',
    amountUSD: 0.00,
    price: 1.00,
    change24h: 0,
    change7d: 0,
    color: '#2E7D32',
    icon: '/crypto-icons/usd.svg',
    address: '',
    marketCap: '—',
    volume24h: '—',
    circulatingSupply: '—',
    maxSupply: '—',
    ath: '—'
  }
];

// ============ Portfolio Total ============

export const portfolioTotal = {
  totalUSD: 6466.10,
  totalBTC: 0.09964594,
  change24h: 2.4,
  change24hUSD: 155.19
};

// ============ Transactions ============

export const transactions: Transaction[] = [
  {
    id: 'tx-001',
    type: 'receive',
    status: 'pending',
    token: 'BTC',
    amount: '0.01250000',
    amountUSD: 810.63,
    from: 'bc1q9h7pxf2dpnawqg4texvmyf398ry0j6v2n2hzp4',
    to: 'bc1qxm2lqaa7pesvjumy1a0jh3j3sp0fzzecz ehv97',
    txHash: '8a3b1f6e9d4c2a7b5e0f3d8c1a6b9e2d5f8a3c7b0e4d1a6f9c2b5e8d3a7f0c',
    fee: '0.00004200',
    feeUSD: 2.72,
    block: undefined,
    confirmations: 0,
    date: '2026-03-26T09:15:00Z',
    relativeTime: 'Just now'
  },
  {
    id: 'tx-002',
    type: 'send',
    status: 'pending',
    token: 'ETH',
    amount: '0.08500000',
    amountUSD: 165.75,
    from: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18',
    to: '0x1a2B3c4D5e6F7a8B9c0D1e2F3a4B5c6D7e8F9a0B',
    txHash: '0x7f4e8d2a1b5c9e3f6a0d8b2c5e7f1a4d6b9c3e5f8a2d4b7c0e3f6a9d1b4c7e',
    fee: '0.00210000',
    feeUSD: 4.10,
    block: undefined,
    confirmations: 0,
    date: '2026-03-26T08:45:00Z',
    relativeTime: '45m ago'
  },
  {
    id: 'tx-003',
    type: 'swap',
    status: 'confirmed',
    token: 'ETH',
    tokenTo: 'USDT',
    amount: '0.25000000',
    amountUSD: 487.50,
    amountTo: '486.75',
    from: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18',
    to: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18',
    txHash: '0x3a6b9c1e4f7d2a5b8c0e3f6a9d1b4c7e2f5a8d0b3c6e9f1a4d7b0c3e6f9a2d',
    fee: '0.00350000',
    feeUSD: 6.83,
    block: 19284561,
    confirmations: 89,
    date: '2026-03-25T14:20:00Z',
    relativeTime: 'Yesterday'
  },
  {
    id: 'tx-004',
    type: 'receive',
    status: 'confirmed',
    token: 'USDT',
    amount: '1500.00000000',
    amountUSD: 1500.00,
    from: '0x8b3F9a2D1c4E7f0A5b8C2d6E9f1A4d7B0c3E6f9a',
    to: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18',
    txHash: '0x5e8a1d4b7c0f3a6d9b2c5e8f1a4d7b0c3e6f9a2d5b8c1e4f7a0d3b6c9e2f5a',
    fee: '0.00180000',
    feeUSD: 3.51,
    block: 19283102,
    confirmations: 204,
    date: '2026-03-24T10:15:00Z',
    relativeTime: 'Mar 24'
  },
  {
    id: 'tx-005',
    type: 'send',
    status: 'confirmed',
    token: 'BTC',
    amount: '0.00500000',
    amountUSD: 324.25,
    from: 'bc1qxm2lqaa7pesvjumy1a0jh3j3sp0fzzecz ehv97',
    to: 'bc1q5r7t8u9v0w1x2y3z4a5b6c7d8e9f0g1h2j3k4l5',
    txHash: '2d5f8a3c7b0e4d1a6f9c2b5e8d3a7f0c8a3b1f6e9d4c2a7b5e0f3d8c1a6b9e',
    fee: '0.00003800',
    feeUSD: 2.46,
    block: 834398,
    confirmations: 265,
    date: '2026-03-22T16:40:00Z',
    relativeTime: 'Mar 22'
  },
  {
    id: 'tx-006',
    type: 'send',
    status: 'failed',
    token: 'ETH',
    amount: '0.10000000',
    amountUSD: 195.00,
    from: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18',
    to: '0x4c5D6e7F8a9B0c1D2e3F4a5B6c7D8e9F0a1B2c3D',
    txHash: '0x9f2a5d8b1c4e7f0a3d6b9c2e5f8a1d4b7c0e3f6a9d2b5c8e1f4a7d0b3c6e9f',
    fee: '0.00280000',
    feeUSD: 5.46,
    block: undefined,
    confirmations: 0,
    date: '2026-03-20T09:10:00Z',
    relativeTime: 'Mar 20'
  },
  {
    id: 'tx-007',
    type: 'receive',
    status: 'confirmed',
    token: 'BTC',
    amount: '0.02000000',
    amountUSD: 1297.00,
    from: 'bc1q3m5n7p9q1r3s5t7u9v1w3x5y7z9a1b3c5d7e9f',
    to: 'bc1qxm2lqaa7pesvjumy1a0jh3j3sp0fzzecz ehv97',
    txHash: '1a6b9e2d5f8a3c7b0e4d1a6f9c2b5e8d3a7f0c8a3b1f6e9d4c2a7b5e0f3d8c',
    fee: '0.00005100',
    feeUSD: 3.31,
    block: 834102,
    confirmations: 561,
    date: '2026-03-18T11:25:00Z',
    relativeTime: 'Mar 18'
  },
  {
    id: 'tx-008',
    type: 'swap',
    status: 'confirmed',
    token: 'USDT',
    tokenTo: 'ETH',
    amount: '500.00000000',
    amountUSD: 500.00,
    amountTo: '0.25641025',
    from: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18',
    to: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18',
    txHash: '0x6a9d2b5c8e1f4a7d0b3c6e9f2a5d8b1c4e7f0a3d6b9c2e5f8a1d4b7c0e3f6a',
    fee: '0.00310000',
    feeUSD: 6.05,
    block: 19278443,
    confirmations: 892,
    date: '2026-03-14T15:50:00Z',
    relativeTime: 'Mar 14'
  },
  // Parent transaction for the seeded stake position
  {
    id: 'tx-stake-001',
    type: 'stake',
    status: 'confirmed',
    token: 'ETH',
    amount: '0.25600000',
    amountUSD: 499.20,
    from: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18',
    to: 'staking-pool',
    txHash: '',
    fee: '0',
    feeUSD: 0,
    date: '2026-02-15T05:00:00Z',
    relativeTime: 'Feb 15'
  },
  // Parent transactions for the seeded withdrawals
  {
    id: 'tx-wd-001',
    type: 'withdrawal',
    status: 'pending',
    token: 'ETH',
    amount: '0.25641025',
    amountUSD: 500.00,
    from: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18',
    to: '',
    txHash: '',
    fee: '0',
    feeUSD: 0,
    date: '2026-03-25T12:00:00Z',
    relativeTime: 'Processing...'
  },
  {
    id: 'tx-wd-002',
    type: 'withdrawal',
    status: 'confirmed',
    token: 'ETH',
    amount: '0.61538461',
    amountUSD: 1200.00,
    from: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18',
    to: '',
    txHash: '',
    fee: '0',
    feeUSD: 0,
    date: '2026-03-20T10:00:00Z',
    relativeTime: '5 days ago'
  },
  {
    id: 'tx-wd-003',
    type: 'withdrawal',
    status: 'confirmed',
    token: 'ETH',
    amount: '0.41025641',
    amountUSD: 800.00,
    from: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18',
    to: '',
    txHash: '',
    fee: '0',
    feeUSD: 0,
    date: '2026-03-12T14:30:00Z',
    relativeTime: '2 weeks ago'
  }
];

// ============ Staking ============

export const stakePositions: StakePosition[] = [
  {
    id: 'stake-001',
    token: 'ETH',
    amount: '0.256',
    amountUSD: 499.20,
    apy: 4.8,
    rewardsEarned: '0.00636',
    rewardsUSD: 12.40,
    stakedSince: 'Feb 15, 2026',
    lockPeriod: 'Flexible',
    status: 'active'
  }
];

export const stakeOptions: StakeOption[] = [
  { token: 'ETH',  apy: 4.8, grossAPY: 6.4,   commission: 25, minStake: '0.01 ETH',  lockPeriod: 'Flexible', available: true },
  { token: 'SOL',  apy: 6.2, grossAPY: 7.75,  commission: 20, minStake: '1 SOL',     lockPeriod: 'Flexible', available: true },
  { token: 'ADA',  apy: 3.5, grossAPY: 4.375, commission: 20, minStake: '100 ADA',   lockPeriod: '30 Days',  available: true },
  { token: 'AVAX', apy: 7.1, grossAPY: 9.47,  commission: 25, minStake: '1 AVAX',    lockPeriod: 'Flexible', available: true },
  { token: 'BNB',  apy: 2.8, grossAPY: 3.5,   commission: 20, minStake: '0.1 BNB',   lockPeriod: '90 Days',  available: true },
  { token: 'DOT',  apy: 11,  grossAPY: 14.67, commission: 25, minStake: '1 DOT',     lockPeriod: 'Flexible', available: false }
];

// ============ Bank & Withdrawals ============

export const bankAccounts: BankAccount[] = [
  {
    id: 'bank-001',
    bankName: 'Chase Bank',
    last4: '4829',
    type: 'Checking',
    isDefault: true
  }
];

export const withdrawals: Withdrawal[] = [
  {
    id: 'wd-001',
    amount: 500.00,
    currency: 'USD',
    bankAccount: '4829',
    bankName: 'Chase Bank',
    status: 'pending',
    date: '2026-03-25T12:00:00Z',
    relativeTime: 'Processing...',
    estimatedArrival: 'Mar 27, 2026'
  },
  {
    id: 'wd-002',
    amount: 1200.00,
    currency: 'USD',
    bankAccount: '4829',
    bankName: 'Chase Bank',
    status: 'confirmed',
    date: '2026-03-20T10:00:00Z',
    relativeTime: '5 days ago'
  },
  {
    id: 'wd-003',
    amount: 800.00,
    currency: 'USD',
    bankAccount: '4829',
    bankName: 'Chase Bank',
    status: 'confirmed',
    date: '2026-03-12T14:30:00Z',
    relativeTime: '2 weeks ago'
  }
];

export const withdrawalLimits = {
  daily: { used: 10000, limit: 50000 },
  monthly: { used: 35400, limit: 200000 }
};

// ============ Sparkline Generator ============

export function generateSparkline(trend: 'up' | 'down' | 'flat', points: number = 24): number[] {
  const data: number[] = [];
  let value = 50 + Math.random() * 20;

  for (let i = 0; i < points; i++) {
    const noise = (Math.random() - 0.5) * 6;
    let drift = 0;
    if (trend === 'up') drift = 0.4;
    else if (trend === 'down') drift = -0.4;

    value += drift + noise;
    value = Math.max(10, Math.min(90, value));
    data.push(Math.round(value * 100) / 100);
  }

  return data;
}

// ============ Support Tickets ============

export interface SupportTicket {
  id: string;
  subject: string;
  message: string;
  priority: 'low' | 'medium' | 'high';
  status: 'open' | 'in-progress' | 'resolved' | 'closed';
  createdAt: string;
  relativeTime: string;
  lastResponse?: string;
  responseCount: number;
}

export const supportTickets: SupportTicket[] = [
  {
    id: 'CW-48291',
    subject: 'Unable to withdraw to bank account',
    message: 'I have been trying to withdraw funds to my Chase bank account but the transaction keeps failing after OTP verification.',
    priority: 'high',
    status: 'in-progress',
    createdAt: '2026-03-28T10:30:00Z',
    relativeTime: '3 days ago',
    lastResponse: 'Our team is investigating the issue with your bank integration.',
    responseCount: 2
  },
  {
    id: 'CW-47856',
    subject: 'KYC verification pending for over a week',
    message: 'I submitted my KYC documents 8 days ago and the status still shows pending. Can you please expedite this?',
    priority: 'medium',
    status: 'open',
    createdAt: '2026-03-25T14:15:00Z',
    relativeTime: '6 days ago',
    lastResponse: undefined,
    responseCount: 0
  },
  {
    id: 'CW-46102',
    subject: 'Question about staking rewards calculation',
    message: 'I would like to understand how the ETH staking APY is calculated and when rewards are distributed.',
    priority: 'low',
    status: 'resolved',
    createdAt: '2026-03-18T09:00:00Z',
    relativeTime: '2 weeks ago',
    lastResponse: 'Staking rewards are calculated daily and distributed every 7 days.',
    responseCount: 3
  },
  {
    id: 'CW-45780',
    subject: 'Swap transaction stuck in pending',
    message: 'My ETH to USDT swap from March 10th is still showing as pending. Transaction hash: 0x7f4e8d...',
    priority: 'high',
    status: 'closed',
    createdAt: '2026-03-10T16:45:00Z',
    relativeTime: '3 weeks ago',
    lastResponse: 'The transaction has been resolved and funds credited to your wallet.',
    responseCount: 4
  }
];

// ============ KYC ============

export interface KYCData {
  currentTier: number;
  status: 'not-started' | 'pending' | 'verified' | 'rejected';
  submittedAt?: string;
  verifiedAt?: string;
  documents: {
    idFront: 'not-uploaded' | 'uploaded' | 'verified' | 'rejected';
    idBack: 'not-uploaded' | 'uploaded' | 'verified' | 'rejected';
    proofOfAddress: 'not-uploaded' | 'uploaded' | 'verified' | 'rejected';
    selfie: 'not-uploaded' | 'uploaded' | 'verified' | 'rejected';
    bankStatement: 'not-uploaded' | 'uploaded' | 'verified' | 'rejected';
  };
  personalInfo: {
    fullName: string;
    dateOfBirth: string;
    nationality: string;
    address: string;
    completed: boolean;
  };
}

export const kycTiers = [
  {
    tier: 0,
    name: 'Unverified',
    requirements: ['Email registration'],
    limits: {
      dailyWithdrawal: '$0',
      monthlyWithdrawal: '$0',
      fiatOnRamp: false,
      fiatOffRamp: false,
      swap: true,
      staking: false
    }
  },
  {
    tier: 1,
    name: 'Basic',
    requirements: ['Personal information', 'Email verification'],
    limits: {
      dailyWithdrawal: '$1,000',
      monthlyWithdrawal: '$10,000',
      fiatOnRamp: false,
      fiatOffRamp: false,
      swap: true,
      staking: true
    }
  },
  {
    tier: 2,
    name: 'Intermediate',
    requirements: ['Government-issued ID', 'Selfie verification'],
    limits: {
      dailyWithdrawal: '$50,000',
      monthlyWithdrawal: '$200,000',
      fiatOnRamp: true,
      fiatOffRamp: true,
      swap: true,
      staking: true
    }
  },
  {
    tier: 3,
    name: 'Advanced',
    requirements: ['Proof of address', 'Enhanced due diligence'],
    limits: {
      dailyWithdrawal: 'Unlimited',
      monthlyWithdrawal: 'Unlimited',
      fiatOnRamp: true,
      fiatOffRamp: true,
      swap: true,
      staking: true
    }
  }
];

export const kycData: KYCData = {
  currentTier: 2,
  status: 'verified',
  submittedAt: '2026-01-20T10:00:00Z',
  verifiedAt: '2026-01-22T14:30:00Z',
  documents: {
    idFront: 'verified',
    idBack: 'verified',
    proofOfAddress: 'not-uploaded',
    selfie: 'verified',
    bankStatement: 'not-uploaded'
  },
  personalInfo: {
    fullName: 'Alexander Mitchell',
    dateOfBirth: '1988-05-14',
    nationality: 'United States',
    address: '742 Evergreen Terrace, Springfield, IL 62704',
    completed: true
  }
};

// ============ AppNotification ============

export interface AppNotification {
  id: number;
  type: 'transaction' | 'security' | 'system';
  title: string;
  message: string;
  time: string;
  read: boolean;
}

export const appNotification: AppNotification[] = [
  { id: 1, type: 'transaction', title: 'BTC Received', message: '0.0125 BTC has been credited to your wallet', time: '2 hours ago', read: false },
  { id: 2, type: 'security', title: 'New Login Detected', message: 'Login from Chrome on macOS in Tel Aviv, IL', time: '5 hours ago', read: false },
  { id: 3, type: 'system', title: 'KYC Approved', message: 'Your identity verification has been approved. You are now Tier 2.', time: '2 days ago', read: true },
  { id: 4, type: 'transaction', title: 'Swap Completed', message: 'Successfully swapped 0.25 ETH → 486.75 USDT', time: '3 days ago', read: true },
  { id: 5, type: 'system', title: 'Scheduled Maintenance', message: 'System maintenance on April 15, 2026 from 2:00-4:00 AM UTC', time: '5 days ago', read: true }
];

// ============ Market Data ============

export const marketData: Token[] = [...tokens];
