import { onMounted, ref } from 'vue'

export interface DailyRewardPoint {
  date: string
  dailyWxm?: number
  allocatedWxm?: number
  cumulativeWxm?: number
  amountWxm?: number
  wxm?: number
  amount?: number
  rewardsWxm?: number
}

export interface WalletEntry {
  name: string
  ens?: string
  chain: string
  type: string
  wxmBalance?: number
  balanceWxm?: number
  usdcBalance?: number
  balanceUsdc?: number
  address: string
  explorerUrl?: string
}

export interface OnChainStats {
  generatedAt?: string
  updatedAt?: string
  arbitrumBlock?: number
  ethereumBlock?: number
  blocks?: {
    arbitrum?: number
    ethereum?: number
  }
  network: {
    activeStations: number
    totalStations: number
    highQualityStations: number
    avgQod: number
  }
  rewards: {
    totalUndistributedWxm: number
    vaultBalanceWxm: number
    multisigBalanceWxm: number
    poolBalanceWxm: number
    totalAllocatedWxm: number
    lastRunWxm: number
    last30DaysWxm?: number
    dailyHistory30d: DailyRewardPoint[]
  }
  buyback: {
    activeWalletBalanceWxm: number
    activeWalletBalanceUsdc: number
    explorerUrl: string
  }
  supporters?: {
    allocationWxm: number
    hedgeyVestingWxm: number
    hedgeyLockupWxm: number
    hedgeyTotalWxm: number
    vestingsSafeWxm: number
    esopSafeWxm: number
    totalUntouchedWxm: number
    withdrawnWxm: number
    hedgeyVestingExplorerUrl: string
    hedgeyLockupExplorerUrl: string
  }
  token: {
    priceUsd: number
  }
  wallets: WalletEntry[]
  sources?: {
    scriptUrl?: string
    statsUrl?: string
    rewardsPoolExplorerUrl?: string
    claimUrl?: string
  }
}

let cachedStats: OnChainStats | null = null
let inflightPromise: Promise<OnChainStats> | null = null

const LIVE_STATS_URLS = [
  'https://raw.githubusercontent.com/weatherxm-network/weatherxm-network.github.io/stats-data/stats.json',
  '/data/stats.json'
]

async function fetchStats(): Promise<OnChainStats> {
  if (cachedStats) {
    return cachedStats
  }
  if (!inflightPromise) {
    inflightPromise = (async () => {
      let lastErr: unknown = null
      for (const url of LIVE_STATS_URLS) {
        try {
          const res = await fetch(url, {
            headers: { Accept: 'application/json' }
          })
          if (!res.ok) {
            throw new Error(`Failed to load ${url} (${res.status})`)
          }
          const data = (await res.json()) as OnChainStats
          if (!data || !data.rewards || !data.network) {
            throw new Error(`Invalid stats payload from ${url}`)
          }
          cachedStats = data
          return data
        } catch (err) {
          lastErr = err
        }
      }
      throw lastErr instanceof Error ? lastErr : new Error('Unable to load on-chain stats')
    })().catch((err) => {
      inflightPromise = null
      throw err
    })
  }
  return inflightPromise
}

export function useOnChainStats() {
  const stats = ref<OnChainStats | null>(cachedStats)
  const loading = ref<boolean>(!cachedStats)
  const error = ref<string | null>(null)

  onMounted(async () => {
    if (typeof window === 'undefined') return
    if (cachedStats) {
      stats.value = cachedStats
      loading.value = false
      return
    }
    loading.value = true
    error.value = null
    try {
      stats.value = await fetchStats()
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Unable to load on-chain stats'
    } finally {
      loading.value = false
    }
  })

  return {
    stats,
    loading,
    error
  }
}

export function getDailyRewardValue(point: DailyRewardPoint): number {
  return Number(point.dailyWxm ?? point.allocatedWxm ?? point.amountWxm ?? point.wxm ?? point.rewardsWxm ?? point.amount ?? 0)
}

export function getWalletWxm(wallet: WalletEntry): number {
  return Number(wallet.wxmBalance ?? wallet.balanceWxm ?? 0)
}

export function getWalletUsdc(wallet: WalletEntry): number {
  return Number(wallet.usdcBalance ?? wallet.balanceUsdc ?? 0)
}

export function getWalletExplorerUrl(wallet: WalletEntry): string {
  if (wallet.explorerUrl) return wallet.explorerUrl
  const chainLower = wallet.chain.toLowerCase()
  if (chainLower.includes('eth')) {
    return `https://etherscan.io/address/${wallet.address}`
  }
  return `https://arbiscan.io/address/${wallet.address}`
}

export function getArbitrumBlock(stats: OnChainStats | null): number | null {
  if (!stats) return null
  return stats.blocks?.arbitrum ?? stats.arbitrumBlock ?? null
}

export function getEthereumBlock(stats: OnChainStats | null): number | null {
  if (!stats) return null
  return stats.blocks?.ethereum ?? stats.ethereumBlock ?? null
}

export function formatInt(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value)
}

export function formatWxm(value: number | null | undefined, decimals = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(value)
}

export function formatCompactWxm(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  if (Math.abs(value) >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)}M`
  }
  return formatWxm(value, 0)
}

export function formatUsd(value: number | null | undefined, decimals = 4): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(value)
}

export function formatUsdc(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(value)
}

export function formatShortAddress(address: string): string {
  if (!address || address.length < 12) return address
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

export function formatUtcTimestamp(isoString: string | undefined): string {
  if (!isoString) return '—'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  return date.toISOString().replace('T', ' ').slice(0, 16) + ' UTC'
}
