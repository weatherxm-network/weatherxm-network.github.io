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
    const pieData = [
      { value: rewards.vaultBalanceWxm, name: 'Rewards Vault' },
      { value: rewards.poolBalanceWxm, name: 'Rewards Pool' },
      { value: rewards.multisigBalanceWxm, name: 'Rewards Multisig' },
      { value: rewards.totalAllocatedWxm, name: 'Total Allocated' }
    ]

    allocationChart.setOption({
      backgroundColor: 'transparent',
      color: ['#646cff', '#41d1ff', '#bd34fe', '#22c55e'],
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(18, 20, 28, 0.94)',
        borderColor: 'rgba(100, 108, 255, 0.35)',
        textStyle: { color: '#f1f5f9', fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as { name: string; value: number; percent: number }
          return `<div style="font-weight:600;margin-bottom:2px">${p.name}</div><div>${formatWxm(p.value, 0)} WXM (${p.percent}%)</div>`
        }
      },
      legend: {
        bottom: 0,
        textStyle: { color: '#cbd5e1', fontSize: 11 },
        itemWidth: 10,
        itemHeight: 10
      },
      series: [
        {
          name: 'Reserve Allocation',
          type: 'pie',
          radius: ['46%', '72%'],
          center: ['50%', '44%'],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 6,
            borderColor: '#16161a',
            borderWidth: 2
          },
          label: { show: false },
          emphasis: {
            label: {
              show: true,
              fontSize: 12,
              fontWeight: 600,
              color: '#f8fafc'
            }
          },
          data: pieData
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
          <div class="wxm-chart-title">Station Rewards Reserve Allocation (WXM)</div>
          <div ref="allocationChartEl" class="wxm-chart-canvas"></div>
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
