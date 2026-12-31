<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { ECharts } from 'echarts'
import {
  formatCompactWxm,
  formatInt,
  formatUsd,
  formatUtcTimestamp,
  formatWxm,
  getArbitrumBlock,
  getDailyRewardValue,
  getEthereumBlock,
  useOnChainStats
} from '../composables/useOnChainStats'

const { stats, loading, error } = useOnChainStats()

const dailyChartEl = ref<HTMLElement | null>(null)

let dailyChart: ECharts | null = null
let echartsModule: typeof import('echarts') | null = null
const isMounted = ref(false)

const arbitrumBlock = computed(() => getArbitrumBlock(stats.value))
const ethereumBlock = computed(() => getEthereumBlock(stats.value))
const updatedTimestamp = computed(() => stats.value?.generatedAt ?? stats.value?.updatedAt)

/* ------------------------------------------------------------------ */
/* Tokenomics constants (fixed by the token design, not live balances) */
/* ------------------------------------------------------------------ */
const MAX_SUPPLY = 100_000_000
const REWARDS_ALLOCATION = 55_000_000 // 52M station rewards + 3M beta
const SUPPORTERS_ALLOCATION = 30_000_000
const TREASURY_ALLOCATION = 10_000_000
const MARKET_ALLOCATION = 5_000_000

const TOKEN_LAUNCH = Date.UTC(2024, 4, 30) // 30 May 2024
const REWARDS_END = Date.UTC(2034, 4, 30) // 10-year station rewards runway
const SUPPORTERS_CLIFF = Date.UTC(2025, 4, 30)
const SUPPORTERS_END = Date.UTC(2028, 4, 30)
const TREASURY_END = Date.UTC(2029, 4, 30)
const MS_PER_YEAR = 365.25 * 24 * 3600 * 1000

const COLORS = {
  rewards: '#646cff',
  supporters: '#94a3b8',
  treasury: '#a855f7',
  market: '#f59e0b',
  claimed: '#22c55e',
  pool: '#22d3ee',
  reserve: '#4f46e5',
  unlocked: '#cbd5e1',
  locked: '#334155',
  treasuryUnlocked: '#c084fc',
  treasuryLocked: '#3b2a55',
  deployed: '#fbbf24',
  held: '#78350f'
}

const sumWallets = (pred: (name: string) => boolean) =>
  (stats.value?.wallets ?? [])
    .filter((w) => pred(w.name.toLowerCase()))
    .reduce((s, w) => s + Number(w.balanceWxm ?? w.wxmBalance ?? 0), 0)

const treasuryTotalWxm = computed(() => sumWallets((n) => n.includes('treasury')))
const assocHeldWxm = computed(() =>
  sumWallets((n) => n.includes('treasury') || n.includes('revenue') || n.includes('operational'))
)
const bootstrapHeldWxm = computed(() => sumWallets((n) => n.includes('bootstrap')))

/* "Now" is the snapshot time of stats.json -> identical on SSR and client */
const nowMs = computed(() => {
  const ts = updatedTimestamp.value
  const t = ts ? new Date(ts).getTime() : NaN
  return Number.isNaN(t) ? TOKEN_LAUNCH : t
})
const nowLabel = computed(() =>
  new Date(nowMs.value).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })
)
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const linearProgress = (start: number, end: number) => clamp01((nowMs.value - start) / (end - start))

const yearsSinceLaunch = computed(() => Math.max(0, (nowMs.value - TOKEN_LAUNCH) / MS_PER_YEAR))
const runwayProgress = computed(() => linearProgress(TOKEN_LAUNCH, REWARDS_END))
const runwayYearLabel = computed(() => (Math.floor(yearsSinceLaunch.value * 2) / 2).toFixed(1))

/* Bucket 1 — Station & Beta Rewards (live) */
const rewardsBucket = computed(() => {
  const r = stats.value?.rewards
  const pool = Math.max(0, Number(r?.poolBalanceWxm ?? 0))
  const reserve = Math.max(0, Number(r?.vaultBalanceWxm ?? 0) + Number(r?.multisigBalanceWxm ?? 0))
  const undistributed = Number(r?.totalUndistributedWxm ?? pool + reserve)
  const claimed = Math.max(0, REWARDS_ALLOCATION - undistributed)
  const history = r?.dailyHistory30d ?? []
  const avgDaily = history.length
    ? history.reduce((s, d) => s + getDailyRewardValue(d), 0) / history.length
    : Number(r?.lastRunWxm ?? 0)
  return { claimed, pool, reserve, avgDaily }
})

/* Bucket 2 — Initial Supporters (schedule: 4y linear, 1y cliff) */
const supportersUnlocked = computed(() =>
  nowMs.value < SUPPORTERS_CLIFF ? 0 : SUPPORTERS_ALLOCATION * linearProgress(TOKEN_LAUNCH, SUPPORTERS_END)
)
const supportersPhase = computed(() =>
  nowMs.value < SUPPORTERS_CLIFF ? 'In 1-year cliff' : nowMs.value < SUPPORTERS_END ? 'Linear unlock' : 'Fully unlocked'
)
const supportersLive = computed(() => {
  const s = stats.value?.supporters
  const hedgey = Number(s?.hedgeyTotalWxm ?? 0)
  const safes = Number(s?.vestingsSafeWxm ?? 0) + Number(s?.esopSafeWxm ?? 0)
  const untouched = Number(s?.totalUntouchedWxm ?? hedgey + safes)
  const withdrawn = Number(s?.withdrawnWxm ?? Math.max(0, SUPPORTERS_ALLOCATION - untouched))
  const unlockedStillUnmoved = Math.max(0, supportersUnlocked.value - withdrawn)
  return {
    hasLive: Boolean(s && untouched > 0),
    hedgey,
    safes,
    untouched,
    withdrawn,
    unlockedStillUnmoved,
    hedgeyVestingUrl: s?.hedgeyVestingExplorerUrl,
    hedgeyLockupUrl: s?.hedgeyLockupExplorerUrl
  }
})

/* Bucket 3 — Association Treasury (schedule: 5y linear + live ETH Treasury balance) */
const TREASURY_ETH_ADDRESS = '0xc506e1f48bc62e5659707c7dc4a5005f71c9ef26'
const treasuryUnlocked = computed(() => TREASURY_ALLOCATION * linearProgress(TOKEN_LAUNCH, TREASURY_END))
const treasuryEthWxm = computed(() => {
  const ethWallet = (stats.value?.wallets ?? []).find(
    (w) => w.address?.toLowerCase() === TREASURY_ETH_ADDRESS
  )
  return ethWallet ? Math.max(0, Number(ethWallet.balanceWxm ?? ethWallet.wxmBalance ?? 0)) : TREASURY_ALLOCATION
})
const treasuryDeployed = computed(() => Math.min(TREASURY_ALLOCATION, Math.max(0, TREASURY_ALLOCATION - treasuryEthWxm.value)))
const treasuryUnlockedRemaining = computed(() => Math.max(0, treasuryUnlocked.value - treasuryDeployed.value))
const treasuryLocked = computed(() => Math.max(0, TREASURY_ALLOCATION - treasuryUnlocked.value))

/* Bucket 4 — Market Supply (live) */
const marketHeld = computed(() => Math.min(MARKET_ALLOCATION, bootstrapHeldWxm.value))
const marketDeployed = computed(() => Math.max(0, MARKET_ALLOCATION - marketHeld.value))

/* Conclusion — 100M breakdown: Circulating vs Unlocked-but-Unmoved vs Locked/Reserve */
const supplyConclusion = computed(() => {
  const claimedRewards = rewardsBucket.value.claimed
  const poolRewards = rewardsBucket.value.pool
  const reserveRewards = rewardsBucket.value.reserve

  const supportersWithdrawn = supportersLive.value.hasLive
    ? supportersLive.value.withdrawn
    : supportersUnlocked.value
  const supportersUnlockedUnmoved = supportersLive.value.hasLive
    ? supportersLive.value.unlockedStillUnmoved
    : 0
  const supportersLocked = Math.max(0, SUPPORTERS_ALLOCATION - supportersUnlocked.value)

  const treasuryGranted = treasuryDeployed.value
  const treasuryUnlockedUnmoved = treasuryUnlockedRemaining.value
  const treasuryStillLocked = treasuryLocked.value

  const circulating = claimedRewards + marketDeployed.value + supportersWithdrawn + treasuryGranted
  const unlockedUnmoved =
    poolRewards + supportersUnlockedUnmoved + treasuryUnlockedUnmoved + marketHeld.value
  const lockedReserve = Math.max(0, MAX_SUPPLY - circulating - unlockedUnmoved)

  return {
    circulating,
    unlockedUnmoved,
    lockedReserve,
    claimedRewards,
    marketDeployed: marketDeployed.value,
    supportersWithdrawn,
    treasuryGranted,
    poolRewards,
    supportersUnlockedUnmoved,
    treasuryUnlockedUnmoved,
    marketHeld: marketHeld.value,
    reserveRewards,
    supportersLocked,
    treasuryLocked: treasuryStillLocked
  }
})

const pct = (v: number, total: number) => `${((v / total) * 100).toFixed(2)}%`
const pctLabel = (v: number, total: number) => `${Math.round((v / total) * 100)}%`

const allocationStrip = [
  { key: 'rewards', label: 'Station & Beta Rewards', amount: REWARDS_ALLOCATION, color: COLORS.rewards },
  { key: 'supporters', label: 'Initial Supporters', amount: SUPPORTERS_ALLOCATION, color: COLORS.supporters },
  { key: 'treasury', label: 'Association Treasury', amount: TREASURY_ALLOCATION, color: COLORS.treasury },
  { key: 'market', label: 'Market Supply', amount: MARKET_ALLOCATION, color: COLORS.market }
]

const avgQodFormatted = computed(() => {
  const val = stats.value?.network?.avgQod
  if (val === undefined || val === null) return '—'
  const p = val <= 1 ? val * 100 : val
  return p.toFixed(1)
})

const handleResize = () => {
  dailyChart?.resize()
}

async function renderCharts() {
  if (!isMounted.value || !stats.value) return
  if (!echartsModule) {
    echartsModule = await import('echarts')
  }
  await nextTick()

  const data = stats.value

  if (dailyChartEl.value) {
    if (!dailyChart) {
      dailyChart = echartsModule.init(dailyChartEl.value, undefined, { renderer: 'canvas' })
    }
    const history = data.rewards?.dailyHistory30d ?? []
    const dates = history.map((d) => d.date.slice(5))
    const values = history.map((d) => getDailyRewardValue(d))

    dailyChart.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(18, 20, 28, 0.94)',
        borderColor: 'rgba(100, 108, 255, 0.35)',
        textStyle: { color: '#f1f5f9', fontSize: 12 },
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [params]
          const p = arr[0] as { dataIndex: number; value: number } | undefined
          if (!p) return ''
          const fullDate = history[p.dataIndex]?.date ?? ''
          return `<div style="font-weight:600;margin-bottom:2px">${fullDate}</div><div>${formatWxm(p.value, 0)} WXM</div>`
        }
      },
      grid: { left: 48, right: 16, top: 20, bottom: 28 },
      xAxis: {
        type: 'category',
        data: dates,
        axisLine: { lineStyle: { color: 'rgba(148, 163, 184, 0.2)' } },
        axisTick: { show: false },
        axisLabel: { color: '#94a3b8', fontSize: 11, interval: 'auto' }
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: 'rgba(148, 163, 184, 0.1)' } },
        axisLabel: {
          color: '#94a3b8',
          fontSize: 11,
          formatter: (val: number) => (val >= 1000 ? `${(val / 1000).toFixed(0)}k` : `${val}`)
        }
      },
      series: [
        {
          name: 'Daily Rewards',
          type: 'bar',
          barMaxWidth: 16,
          itemStyle: {
            borderRadius: [4, 4, 0, 0],
            color: new echartsModule.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#41d1ff' },
              { offset: 1, color: '#646cff' }
            ])
          },
          data: values
        }
      ]
    })
  }
}

onMounted(async () => {
  isMounted.value = true
  window.addEventListener('resize', handleResize)
  if (stats.value) {
    await renderCharts()
  }
})

watch(stats, async (val) => {
  if (val && isMounted.value) {
    await renderCharts()
  }
})

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', handleResize)
  }
  dailyChart?.dispose()
  dailyChart = null
})
</script>

<template>
  <section id="on-chain-analytics" class="wxm-dashboard">
    <div class="wxm-section-header">
      <h2>Live On-Chain &amp; Network Transparency</h2>
      <p class="wxm-section-subtitle">
        Direct on-chain balances and network telemetry from Arbitrum, Ethereum, and the WeatherXM Explorer.
      </p>
    </div>

    <div v-if="loading && !stats" class="wxm-state-box">
      Loading live on-chain &amp; network metrics…
    </div>

    <div v-else-if="error && !stats" class="wxm-state-box wxm-state-error">
      Live telemetry is temporarily unavailable ({{ error }}).
    </div>

    <template v-else-if="stats">
      <div class="wxm-kpi-grid">
        <div class="wxm-kpi-card">
          <div class="wxm-kpi-label">Active Stations</div>
          <div class="wxm-kpi-value">{{ formatInt(stats.network.activeStations) }}</div>
          <div class="wxm-kpi-meta">
            {{ formatInt(stats.network.totalStations) }} total &middot;
            {{ formatInt(stats.network.highQualityStations) }} high-QoD &middot;
            avg QoD {{ avgQodFormatted }}%
          </div>
        </div>

        <div class="wxm-kpi-card">
          <div class="wxm-kpi-label">Undistributed Rewards Reserve</div>
          <div class="wxm-kpi-value">{{ formatCompactWxm(stats.rewards.totalUndistributedWxm) }} <span class="wxm-unit">WXM</span></div>
          <div class="wxm-kpi-meta">
            Across Vault + Multisig + Pool
          </div>
        </div>

        <div class="wxm-kpi-card">
          <div class="wxm-kpi-label">Total Rewards Allocated</div>
          <div class="wxm-kpi-value">{{ formatCompactWxm(stats.rewards.totalAllocatedWxm) }} <span class="wxm-unit">WXM</span></div>
          <div class="wxm-kpi-meta">
            Last run {{ formatWxm(stats.rewards.lastRunWxm, 0) }} WXM
          </div>
        </div>

        <div class="wxm-kpi-card">
          <div class="wxm-kpi-label">Association Treasury &amp; Token</div>
          <div class="wxm-kpi-value">
            {{ formatCompactWxm(treasuryTotalWxm) }} <span class="wxm-unit">WXM</span>
          </div>
          <div class="wxm-kpi-meta">
            ETH + ARB Treasury &middot; WXM {{ formatUsd(stats.token.priceUsd, 4) }} &middot;
            Buyback Wallet {{ formatWxm(stats.buyback.activeWalletBalanceWxm, 0) }} WXM
          </div>
        </div>
      </div>

      <!-- ============================================================ -->
      <!-- Where the 100M $WXM go & where we are today                  -->
      <!-- ============================================================ -->
      <div class="wxm-tokenomics">
        <div class="wxm-tk-head">
          <div>
            <div class="wxm-tk-eyebrow">$WXM Tokenomics &middot; Live</div>
            <h3 class="wxm-tk-title">Where the 100M $WXM Go &amp; Where We Are Today</h3>
          </div>
          <div class="wxm-tk-phase-pill">
            <span class="wxm-tk-dot"></span>
            Year {{ runwayYearLabel }} of 10 &middot; {{ nowLabel }}
          </div>
        </div>

        <!-- 1. The split -->
        <div class="wxm-tk-step-label"><span>1</span> The fixed split &middot; {{ formatWxm(MAX_SUPPLY) }} WXM, no new minting</div>
        <div class="wxm-alloc-strip" role="img" aria-label="100M WXM allocation: 55% station and beta rewards, 30% initial supporters, 10% association treasury, 5% market supply">
          <div
            v-for="seg in allocationStrip"
            :key="seg.key"
            class="wxm-alloc-seg"
            :class="`wxm-alloc-${seg.key}`"
            :style="{ width: pct(seg.amount, MAX_SUPPLY), background: seg.color }"
          >
            <span class="wxm-alloc-pct">{{ pctLabel(seg.amount, MAX_SUPPLY) }}</span>
          </div>
        </div>
        <div class="wxm-alloc-legend">
          <div v-for="seg in allocationStrip" :key="seg.key" class="wxm-alloc-legend-item">
            <i :style="{ background: seg.color }"></i>
            <strong>{{ formatCompactWxm(seg.amount).replace('.00', '') }}</strong>
            <span>{{ seg.label }}</span>
          </div>
        </div>

        <!-- 2. Bucket by bucket -->
        <div class="wxm-tk-step-label"><span>2</span> Bucket by bucket &middot; original allocation vs. live status</div>
        <div class="wxm-bucket-grid">
          <!-- Rewards -->
          <div class="wxm-bucket" :style="{ '--wxm-bucket-accent': COLORS.rewards }">
            <div class="wxm-bucket-head">
              <div class="wxm-bucket-name">Station &amp; Beta Rewards</div>
              <div class="wxm-bucket-alloc">55M &middot; 55%</div>
            </div>
            <div class="wxm-bucket-rule">52M station rewards + 3M beta &middot; paid daily to station owners through 2034</div>
            <div class="wxm-bucket-bar">
              <div :style="{ width: pct(rewardsBucket.claimed, REWARDS_ALLOCATION), background: COLORS.claimed }"></div>
              <div :style="{ width: pct(rewardsBucket.pool, REWARDS_ALLOCATION), background: COLORS.pool }"></div>
              <div :style="{ width: pct(rewardsBucket.reserve, REWARDS_ALLOCATION), background: COLORS.reserve }"></div>
            </div>
            <div class="wxm-bucket-rows">
              <div class="wxm-bucket-row"><i :style="{ background: COLORS.claimed }"></i><span>Claimed by station owners</span><strong>{{ formatCompactWxm(rewardsBucket.claimed) }}</strong></div>
              <div class="wxm-bucket-row"><i :style="{ background: COLORS.pool }"></i><span>Earned, claimable in Rewards Pool</span><strong>{{ formatCompactWxm(rewardsBucket.pool) }}</strong></div>
              <div class="wxm-bucket-row"><i :style="{ background: COLORS.reserve }"></i><span>Reserve for future daily rewards</span><strong>{{ formatCompactWxm(rewardsBucket.reserve) }}</strong></div>
            </div>
            <div class="wxm-bucket-status">
              <span class="wxm-status-badge is-live">Live</span>
              {{ pctLabel(rewardsBucket.reserve, REWARDS_ALLOCATION) }} still in reserve (Vault + Multisig) to fund rewards through 2034
            </div>
          </div>

          <!-- Supporters -->
          <div class="wxm-bucket" :style="{ '--wxm-bucket-accent': COLORS.supporters }">
            <div class="wxm-bucket-head">
              <div class="wxm-bucket-name">Initial Supporters</div>
              <div class="wxm-bucket-alloc">30M &middot; 30%</div>
            </div>
            <div class="wxm-bucket-rule">4-year linear vesting, 1-year cliff &middot; May 2024 → May 2028</div>
            <div class="wxm-bucket-bar" v-if="supportersLive.hasLive">
              <div :style="{ width: pct(supportersLive.hedgey, SUPPORTERS_ALLOCATION), background: '#38bdf8' }"></div>
              <div :style="{ width: pct(supportersLive.safes, SUPPORTERS_ALLOCATION), background: '#64748b' }"></div>
              <div :style="{ width: pct(supportersLive.withdrawn, SUPPORTERS_ALLOCATION), background: '#334155' }"></div>
            </div>
            <div class="wxm-bucket-bar" v-else>
              <div :style="{ width: pct(supportersUnlocked, SUPPORTERS_ALLOCATION), background: COLORS.unlocked }"></div>
              <div :style="{ width: pct(SUPPORTERS_ALLOCATION - supportersUnlocked, SUPPORTERS_ALLOCATION), background: COLORS.locked }"></div>
            </div>
            <div class="wxm-bucket-rows" v-if="supportersLive.hasLive">
              <div class="wxm-bucket-row">
                <i style="background:#38bdf8"></i>
                <span>
                  Untouched in
                  <a v-if="supportersLive.hedgeyVestingUrl" :href="supportersLive.hedgeyVestingUrl" target="_blank" rel="noopener noreferrer">Hedgey Finance</a>
                  <template v-else>Hedgey Finance</template>
                  vaults
                </span>
                <strong>{{ formatCompactWxm(supportersLive.hedgey) }}</strong>
              </div>
              <div class="wxm-bucket-row">
                <i style="background:#64748b"></i>
                <span>Held in Vesting &amp; ESOP Safes</span>
                <strong>{{ formatCompactWxm(supportersLive.safes) }}</strong>
              </div>
              <div class="wxm-bucket-row">
                <i style="background:#334155"></i>
                <span>Withdrawn from vesting contracts</span>
                <strong>{{ formatCompactWxm(supportersLive.withdrawn) }}</strong>
              </div>
              <div class="wxm-bucket-row is-highlight">
                <i style="background:#22c55e"></i>
                <span>Unlocked by schedule ({{ formatCompactWxm(supportersUnlocked) }}), still unmoved</span>
                <strong>{{ formatCompactWxm(supportersLive.unlockedStillUnmoved) }}</strong>
              </div>
            </div>
            <div class="wxm-bucket-rows" v-else>
              <div class="wxm-bucket-row"><i :style="{ background: COLORS.unlocked }"></i><span>Unlocked to date</span><strong>{{ formatCompactWxm(supportersUnlocked) }}</strong></div>
              <div class="wxm-bucket-row"><i :style="{ background: COLORS.locked }"></i><span>Still locked</span><strong>{{ formatCompactWxm(SUPPORTERS_ALLOCATION - supportersUnlocked) }}</strong></div>
            </div>
            <div class="wxm-bucket-status" v-if="supportersLive.hasLive">
              <span class="wxm-status-badge is-live">Live</span>
              {{ pctLabel(supportersLive.untouched, SUPPORTERS_ALLOCATION) }} remains untouched on Ethereum despite {{ pctLabel(supportersUnlocked, SUPPORTERS_ALLOCATION) }} being unlocked
            </div>
            <div class="wxm-bucket-status" v-else>
              <span class="wxm-status-badge is-schedule">{{ supportersPhase }}</span>
              Cliff passed May 2025 &middot; fully vested May 2028
            </div>
          </div>

          <!-- Treasury -->
          <div class="wxm-bucket" :style="{ '--wxm-bucket-accent': COLORS.treasury }">
            <div class="wxm-bucket-head">
              <div class="wxm-bucket-name">Association Treasury</div>
              <div class="wxm-bucket-alloc">10M &middot; 10%</div>
            </div>
            <div class="wxm-bucket-rule">5-year linear unlock &middot; May 2024 → May 2029 &middot; ecosystem grants &amp; development</div>
            <div class="wxm-bucket-bar">
              <div v-if="treasuryDeployed > 0" :style="{ width: pct(treasuryDeployed, TREASURY_ALLOCATION), background: '#22c55e' }"></div>
              <div :style="{ width: pct(treasuryUnlockedRemaining, TREASURY_ALLOCATION), background: COLORS.treasuryUnlocked }"></div>
              <div :style="{ width: pct(treasuryLocked, TREASURY_ALLOCATION), background: COLORS.treasuryLocked }"></div>
            </div>
            <div class="wxm-bucket-rows">
              <div v-if="treasuryDeployed > 0" class="wxm-bucket-row">
                <i style="background:#22c55e"></i>
                <span><a href="/news/2027-license-bridge-and-open-source-grant">Granted / deployed</a> (from unlocked)</span>
                <strong>{{ formatCompactWxm(treasuryDeployed) }}</strong>
              </div>
              <div class="wxm-bucket-row"><i :style="{ background: COLORS.treasuryUnlocked }"></i><span>Unlocked, still in Treasury</span><strong>{{ formatCompactWxm(treasuryUnlockedRemaining) }}</strong></div>
              <div class="wxm-bucket-row"><i :style="{ background: COLORS.treasuryLocked }"></i><span>Still locked (through May 2029)</span><strong>{{ formatCompactWxm(treasuryLocked) }}</strong></div>
              <div class="wxm-bucket-row is-highlight"><i :style="{ background: COLORS.treasury }"></i><span>Held on-chain in Association Safes</span><strong>{{ formatCompactWxm(assocHeldWxm) }}</strong></div>
            </div>
            <div class="wxm-bucket-status">
              <span class="wxm-status-badge is-live">Live</span>
              {{ formatCompactWxm(treasuryEthWxm) }} untouched in ETH Treasury &middot; Revenue &amp; Ops Safes live on ETH + ARB
            </div>
          </div>

          <!-- Market -->
          <div class="wxm-bucket" :style="{ '--wxm-bucket-accent': COLORS.market }">
            <div class="wxm-bucket-head">
              <div class="wxm-bucket-name">Market Supply &amp; Liquidity</div>
              <div class="wxm-bucket-alloc">5M &middot; 5%</div>
            </div>
            <div class="wxm-bucket-rule">Exchange listings &amp; liquidity so anyone can access $WXM</div>
            <div class="wxm-bucket-bar">
              <div :style="{ width: pct(marketDeployed, MARKET_ALLOCATION), background: COLORS.deployed }"></div>
              <div :style="{ width: pct(marketHeld, MARKET_ALLOCATION), background: COLORS.held }"></div>
            </div>
            <div class="wxm-bucket-rows">
              <div class="wxm-bucket-row"><i :style="{ background: COLORS.deployed }"></i><span>Deployed to markets &amp; liquidity</span><strong>{{ formatCompactWxm(marketDeployed) }}</strong></div>
              <div class="wxm-bucket-row"><i :style="{ background: COLORS.held }"></i><span>Held in Bootstrap wallets</span><strong>{{ formatCompactWxm(marketHeld) }}</strong></div>
            </div>
            <div class="wxm-bucket-status">
              <span class="wxm-status-badge is-live">Live</span>
              {{ pctLabel(marketDeployed, MARKET_ALLOCATION) }} deployed &middot; remainder held on Arbitrum + Ethereum
            </div>
          </div>
        </div>

        <!-- 3. Conclusion: Circulating vs Unlocked-but-Unmoved vs Locked -->
        <div class="wxm-tk-step-label"><span>3</span> Bottom line &middot; what is actually circulating vs. unlocked &amp; unmoved</div>
        <div class="wxm-conclusion">
          <div class="wxm-alloc-strip wxm-conclusion-strip" role="img" aria-label="100M WXM live supply breakdown: circulating, unlocked but unmoved, and locked reserve">
            <div
              class="wxm-alloc-seg"
              :style="{ width: pct(supplyConclusion.circulating, MAX_SUPPLY), background: '#22c55e' }"
            >
              <span class="wxm-alloc-pct">{{ pctLabel(supplyConclusion.circulating, MAX_SUPPLY) }}</span>
            </div>
            <div
              class="wxm-alloc-seg"
              :style="{ width: pct(supplyConclusion.unlockedUnmoved, MAX_SUPPLY), background: '#38bdf8' }"
            >
              <span class="wxm-alloc-pct">{{ pctLabel(supplyConclusion.unlockedUnmoved, MAX_SUPPLY) }}</span>
            </div>
            <div
              class="wxm-alloc-seg"
              :style="{ width: pct(supplyConclusion.lockedReserve, MAX_SUPPLY), background: '#475569' }"
            >
              <span class="wxm-alloc-pct">{{ pctLabel(supplyConclusion.lockedReserve, MAX_SUPPLY) }}</span>
            </div>
          </div>

          <div class="wxm-conclusion-grid">
            <div class="wxm-conclusion-card is-circulating">
              <div class="wxm-conclusion-label">In Circulation</div>
              <div class="wxm-conclusion-value">
                {{ formatCompactWxm(supplyConclusion.circulating) }} <span class="wxm-unit">WXM</span>
                <span class="wxm-conclusion-pct">{{ pctLabel(supplyConclusion.circulating, MAX_SUPPLY) }}</span>
              </div>
              <div class="wxm-conclusion-desc">
                Actually left protocol vaults &amp; vesting contracts:
                {{ formatCompactWxm(supplyConclusion.claimedRewards) }} claimed station rewards +
                {{ formatCompactWxm(supplyConclusion.marketDeployed) }} market supply +
                {{ formatCompactWxm(supplyConclusion.supportersWithdrawn) }} withdrawn by supporters<template v-if="supplyConclusion.treasuryGranted > 0"> +
                {{ formatCompactWxm(supplyConclusion.treasuryGranted) }} ecosystem grants</template>.
              </div>
            </div>

            <div class="wxm-conclusion-card is-unmoved">
              <div class="wxm-conclusion-label">Unlocked / Claimable, Still Unmoved</div>
              <div class="wxm-conclusion-value">
                {{ formatCompactWxm(supplyConclusion.unlockedUnmoved) }} <span class="wxm-unit">WXM</span>
                <span class="wxm-conclusion-pct">{{ pctLabel(supplyConclusion.unlockedUnmoved, MAX_SUPPLY) }}</span>
              </div>
              <div class="wxm-conclusion-desc">
                Eligible to move today yet untouched on-chain:
                {{ formatCompactWxm(supplyConclusion.supportersUnlockedUnmoved) }} unlocked in Hedgey &amp; vesting Safes +
                {{ formatCompactWxm(supplyConclusion.poolRewards) }} claimable in Rewards Pool +
                {{ formatCompactWxm(supplyConclusion.treasuryUnlockedUnmoved) }} unlocked Treasury +
                {{ formatCompactWxm(supplyConclusion.marketHeld) }} Bootstrap held.
              </div>
            </div>

            <div class="wxm-conclusion-card is-locked">
              <div class="wxm-conclusion-label">Locked &amp; Future Emissions Reserve</div>
              <div class="wxm-conclusion-value">
                {{ formatCompactWxm(supplyConclusion.lockedReserve) }} <span class="wxm-unit">WXM</span>
                <span class="wxm-conclusion-pct">{{ pctLabel(supplyConclusion.lockedReserve, MAX_SUPPLY) }}</span>
              </div>
              <div class="wxm-conclusion-desc">
                Reserved for future distribution:
                {{ formatCompactWxm(supplyConclusion.reserveRewards) }} station rewards through 2034 +
                {{ formatCompactWxm(supplyConclusion.supportersLocked) }} unvested supporters +
                {{ formatCompactWxm(supplyConclusion.treasuryLocked) }} locked treasury.
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="wxm-chart-panel wxm-chart-panel-single">
        <div class="wxm-chart-title">30-Day Daily Station Rewards (WXM)</div>
        <div ref="dailyChartEl" class="wxm-chart-canvas wxm-daily-canvas"></div>
      </div>

      <div class="wxm-provenance-bar">
        <div class="wxm-provenance-meta">
          <span v-if="arbitrumBlock !== null">Arbitrum Block #{{ formatInt(arbitrumBlock) }}</span>
          <span v-if="arbitrumBlock !== null && ethereumBlock !== null"> &middot; </span>
          <span v-if="ethereumBlock !== null">Ethereum Block #{{ formatInt(ethereumBlock) }}</span>
          <span v-if="updatedTimestamp"> &middot; Updated {{ formatUtcTimestamp(updatedTimestamp) }}</span>
        </div>
        <div class="wxm-provenance-links">
          <a
            v-if="stats.sources?.scriptUrl"
            :href="stats.sources.scriptUrl"
            target="_blank"
            rel="noopener noreferrer"
          >
            Verification Script
          </a>
          <a href="/data/stats.json" target="_blank" rel="noopener noreferrer">
            Raw stats.json
          </a>
          <a
            v-if="stats.buyback?.explorerUrl"
            :href="stats.buyback.explorerUrl"
            target="_blank"
            rel="noopener noreferrer"
          >
            Arbiscan Buyback Wallet
          </a>
        </div>
      </div>
    </template>
  </section>
</template>
