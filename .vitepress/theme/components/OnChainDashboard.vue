<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { ECharts } from 'echarts'
import {
  formatCompactWxm,
  formatInt,
  formatUsd,
  formatUsdc,
  formatUtcTimestamp,
  formatWxm,
  getArbitrumBlock,
  getDailyRewardValue,
  getEthereumBlock,
  useOnChainStats
} from '../composables/useOnChainStats'

const { stats, loading, error } = useOnChainStats()

const dailyChartEl = ref<HTMLElement | null>(null)
const allocationChartEl = ref<HTMLElement | null>(null)

let dailyChart: ECharts | null = null
let allocationChart: ECharts | null = null
let echartsModule: typeof import('echarts') | null = null
const isMounted = ref(false)

const arbitrumBlock = computed(() => getArbitrumBlock(stats.value))
const ethereumBlock = computed(() => getEthereumBlock(stats.value))
const updatedTimestamp = computed(() => stats.value?.generatedAt ?? stats.value?.updatedAt)
const treasuryTotalWxm = computed(() => {
  const wallets = stats.value?.wallets ?? []
  return wallets
    .filter((w) => w.name.toLowerCase().includes('treasury'))
    .reduce((sum, w) => sum + Number(w.balanceWxm ?? w.wxmBalance ?? 0), 0)
})
const assocHeldWxm = computed(() => {
  const wallets = stats.value?.wallets ?? []
  return wallets
    .filter((w) => {
      const n = w.name.toLowerCase()
      return n.includes('treasury') || n.includes('revenue') || n.includes('operational')
    })
    .reduce((sum, w) => sum + Number(w.balanceWxm ?? w.wxmBalance ?? 0), 0)
})
const bootstrapHeldWxm = computed(() => {
  const wallets = stats.value?.wallets ?? []
  return wallets
    .filter((w) => w.name.toLowerCase().includes('bootstrap'))
    .reduce((sum, w) => sum + Number(w.balanceWxm ?? w.wxmBalance ?? 0), 0)
})

const avgQodFormatted = computed(() => {
  const val = stats.value?.network?.avgQod
  if (val === undefined || val === null) return '—'
  const pct = val <= 1 ? val * 100 : val
  return pct.toFixed(1)
})

const handleResize = () => {
  dailyChart?.resize()
  allocationChart?.resize()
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

  if (allocationChartEl.value) {
    if (!allocationChart) {
      allocationChart = echartsModule.init(allocationChartEl.value, undefined, { renderer: 'canvas' })
    }
    const rewards = data.rewards
    const wallets = data.wallets ?? []
    const sumWallets = (pred: (name: string) => boolean) =>
      wallets
        .filter((w) => pred(w.name.toLowerCase()))
        .reduce((s, w) => s + Number(w.balanceWxm ?? w.wxmBalance ?? 0), 0)

    const MAX_SUPPLY = 100_000_000
    const REWARDS_GENESIS = 55_000_000

    const vaultWxm = Math.max(0, Number(rewards.vaultBalanceWxm ?? 0))
    const poolWxm = Math.max(0, Number(rewards.poolBalanceWxm ?? 0))
    const multisigWxm = Math.max(0, Number(rewards.multisigBalanceWxm ?? 0))
    const claimedRewardsWxm = Math.max(0, REWARDS_GENESIS - (vaultWxm + poolWxm + multisigWxm))

    const assocTreasuryOpsWxm = sumWallets(
      (n) => n.includes('treasury') || n.includes('revenue') || n.includes('operational')
    )
    const marketBootstrapWxm = sumWallets((n) => n.includes('bootstrap'))
    const buybackWxm = Math.max(0, Number(data.buyback?.activeWalletBalanceWxm ?? 0))

    const accountedWxm =
      vaultWxm +
      poolWxm +
      multisigWxm +
      claimedRewardsWxm +
      assocTreasuryOpsWxm +
      marketBootstrapWxm +
      buybackWxm
    const circulatingSupportersWxm = Math.max(0, MAX_SUPPLY - accountedWxm)

    const outerTokenomicsData = [
      { value: 52_000_000, name: 'Station Rewards (52%)', itemStyle: { color: '#646cff' } },
      { value: 3_000_000, name: 'Beta Testers (3%)', itemStyle: { color: '#38bdf8' } },
      { value: 10_000_000, name: 'Association Treasury (10%)', itemStyle: { color: '#a855f7' } },
      { value: 5_000_000, name: 'Market Supply (5%)', itemStyle: { color: '#f59e0b' } },
      { value: 30_000_000, name: 'Initial Supporters (30%)', itemStyle: { color: '#475569' } }
    ]

    const innerLiveData = [
      { value: vaultWxm, name: 'Rewards Vault (Undistributed)', itemStyle: { color: '#4f46e5' } },
      { value: poolWxm, name: 'Rewards Pool (Claimable)', itemStyle: { color: '#22d3ee' } },
      { value: multisigWxm, name: 'Rewards Multisig', itemStyle: { color: '#818cf8' } },
      { value: claimedRewardsWxm, name: 'Claimed Station Rewards', itemStyle: { color: '#22c55e' } },
      { value: assocTreasuryOpsWxm, name: 'Treasury, Revenue & Ops Held', itemStyle: { color: '#c084fc' } },
      { value: marketBootstrapWxm, name: 'Market Bootstrap Held', itemStyle: { color: '#fbbf24' } },
      { value: circulatingSupportersWxm, name: 'Circulating & Initial Supporters', itemStyle: { color: '#94a3b8' } }
    ]

    allocationChart.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(18, 20, 28, 0.96)',
        borderColor: 'rgba(100, 108, 255, 0.4)',
        textStyle: { color: '#f1f5f9', fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as { seriesName: string; name: string; value: number; percent: number }
          return `<div style="font-size:11px;color:#94a3b8;margin-bottom:2px">${p.seriesName}</div><div style="font-weight:600;margin-bottom:2px">${p.name}</div><div>${formatWxm(p.value, 0)} WXM (${p.percent}%)</div>`
        }
      },
      graphic: [
        {
          type: 'text',
          left: 'center',
          top: '44%',
          style: {
            text: '100M',
            fill: '#f8fafc',
            fontSize: 18,
            fontWeight: 700,
            textAlign: 'center'
          }
        },
        {
          type: 'text',
          left: 'center',
          top: '53%',
          style: {
            text: '$WXM Supply',
            fill: '#94a3b8',
            fontSize: 11,
            fontWeight: 500,
            textAlign: 'center'
          }
        }
      ],
      series: [
        {
          name: 'Inner · Live On-Chain State',
          type: 'pie',
          radius: ['36%', '56%'],
          center: ['50%', '50%'],
          startAngle: 90,
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 4,
            borderColor: '#16161a',
            borderWidth: 2
          },
          label: { show: false },
          emphasis: {
            scale: true,
            scaleSize: 4
          },
          data: innerLiveData
        },
        {
          name: 'Outer · Tokenomics Theory',
          type: 'pie',
          radius: ['64%', '84%'],
          center: ['50%', '50%'],
          startAngle: 90,
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 5,
            borderColor: '#16161a',
            borderWidth: 2
          },
          label: { show: false },
          emphasis: {
            scale: true,
            scaleSize: 4
          },
          data: outerTokenomicsData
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
  allocationChart?.dispose()
  dailyChart = null
  allocationChart = null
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

      <div class="wxm-charts-grid">
        <div class="wxm-chart-panel">
          <div class="wxm-chart-title">30-Day Daily Station Rewards (WXM)</div>
          <div ref="dailyChartEl" class="wxm-chart-canvas"></div>
        </div>

        <div class="wxm-chart-panel">
          <div class="wxm-chart-title">$WXM Tokenomics (Outer) vs. Live On-Chain State (Inner)</div>
          <div class="wxm-chart-subtitle">
            Outer ring: 100M genesis allocation &middot; Inner ring: live Arbitrum &amp; Ethereum balances
          </div>
          <div ref="allocationChartEl" class="wxm-chart-canvas wxm-donut-canvas"></div>
          <div class="wxm-dual-legend">
            <div class="wxm-legend-group">
              <div class="wxm-legend-heading">Outer Ring &middot; Tokenomics (100M)</div>
              <div class="wxm-legend-items">
                <span class="wxm-legend-item"><i style="background:#646cff"></i>Station Rewards <strong>52M</strong></span>
                <span class="wxm-legend-item"><i style="background:#38bdf8"></i>Beta <strong>3M</strong></span>
                <span class="wxm-legend-item"><i style="background:#a855f7"></i>Treasury <strong>10M</strong></span>
                <span class="wxm-legend-item"><i style="background:#f59e0b"></i>Market <strong>5M</strong></span>
                <span class="wxm-legend-item"><i style="background:#475569"></i>Supporters <strong>30M</strong></span>
              </div>
            </div>
            <div class="wxm-legend-group">
              <div class="wxm-legend-heading">Inner Ring &middot; Live On-Chain State</div>
              <div class="wxm-legend-items">
                <span class="wxm-legend-item"><i style="background:#4f46e5"></i>Vault <strong>{{ formatCompactWxm(stats.rewards.vaultBalanceWxm) }}</strong></span>
                <span class="wxm-legend-item"><i style="background:#22d3ee"></i>Pool <strong>{{ formatCompactWxm(stats.rewards.poolBalanceWxm) }}</strong></span>
                <span class="wxm-legend-item"><i style="background:#818cf8"></i>Multisig <strong>{{ formatCompactWxm(stats.rewards.multisigBalanceWxm) }}</strong></span>
                <span class="wxm-legend-item"><i style="background:#22c55e"></i>Claimed <strong>{{ formatCompactWxm(Math.max(0, 55000000 - stats.rewards.totalUndistributedWxm)) }}</strong></span>
                <span class="wxm-legend-item"><i style="background:#c084fc"></i>Treasury &amp; Ops <strong>{{ formatCompactWxm(assocHeldWxm) }}</strong></span>
                <span class="wxm-legend-item"><i style="background:#fbbf24"></i>Bootstrap <strong>{{ formatCompactWxm(bootstrapHeldWxm) }}</strong></span>
                <span class="wxm-legend-item"><i style="background:#94a3b8"></i>Circulating / Supporters</span>
              </div>
            </div>
          </div>
        </div>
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
