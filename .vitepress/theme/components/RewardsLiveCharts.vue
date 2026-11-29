<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { ECharts } from 'echarts'
import {
  formatCompactWxm,
  formatUtcTimestamp,
  formatWxm,
  getDailyRewardValue,
  getWalletExplorerUrl,
  useOnChainStats
} from '../composables/useOnChainStats'

const props = withDefaults(
  defineProps<{
    mode?: 'rewards' | 'claims'
  }>(),
  {
    mode: 'rewards'
  }
)

const { stats, loading, error } = useOnChainStats()

const chartEl = ref<HTMLElement | null>(null)
let chart: ECharts | null = null
let echartsModule: typeof import('echarts') | null = null
const isMounted = ref(false)

const last30DaysTotal = computed(() => {
  if (!stats.value) return 0
  if (typeof stats.value.rewards.last30DaysWxm === 'number') {
    return stats.value.rewards.last30DaysWxm
  }
  return (stats.value.rewards.dailyHistory30d ?? []).reduce(
    (sum, item) => sum + getDailyRewardValue(item),
    0
  )
})

const rewardsPoolExplorerUrl = computed(() => {
  if (stats.value?.sources?.rewardsPoolExplorerUrl) {
    return stats.value.sources.rewardsPoolExplorerUrl
  }
  const poolWallet = stats.value?.wallets?.find((w) =>
    w.name.toLowerCase().includes('rewards pool') || w.name.toLowerCase().includes('pool')
  )
  if (poolWallet) {
    return getWalletExplorerUrl(poolWallet)
  }
  return 'https://arbiscan.io'
})

const claimPortalUrl = computed(() => {
  return stats.value?.sources?.claimUrl || 'https://claim.weatherxm.com'
})

const handleResize = () => {
  chart?.resize()
}

async function renderChart() {
  if (!isMounted.value || !stats.value) return
  if (!echartsModule) {
    echartsModule = await import('echarts')
  }
  await nextTick()
  if (!chartEl.value) return

  if (!chart) {
    chart = echartsModule.init(chartEl.value, undefined, { renderer: 'canvas' })
  }

  const history = stats.value.rewards?.dailyHistory30d ?? []
  const dates = history.map((d) => d.date.slice(5))
  const values = history.map((d) => getDailyRewardValue(d))

  chart.setOption({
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
        name: 'Daily Station Rewards',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 5,
        lineStyle: { width: 2.5, color: '#41d1ff' },
        itemStyle: { color: '#41d1ff' },
        areaStyle: {
          color: new echartsModule.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(65, 209, 255, 0.32)' },
            { offset: 1, color: 'rgba(100, 108, 255, 0.02)' }
          ])
        },
        data: values
      }
    ]
  })
}

onMounted(async () => {
  isMounted.value = true
  window.addEventListener('resize', handleResize)
  if (stats.value) {
    await renderChart()
  }
})

watch(stats, async (val) => {
  if (val && isMounted.value) {
    await renderChart()
  }
})

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', handleResize)
  }
  chart?.dispose()
  chart = null
})
</script>

<template>
  <div class="wxm-rewards-live">
    <div v-if="loading && !stats" class="wxm-state-box">
      Loading live station rewards telemetry…
    </div>

    <div v-else-if="error && !stats" class="wxm-state-box wxm-state-error">
      Live rewards telemetry is temporarily unavailable ({{ error }}).
    </div>

    <template v-else-if="stats">
      <div class="wxm-kpi-grid wxm-kpi-grid-4">
        <div class="wxm-kpi-card">
          <div class="wxm-kpi-label">Last Daily Run</div>
          <div class="wxm-kpi-value">{{ formatWxm(stats.rewards.lastRunWxm, 0) }} <span class="wxm-unit">WXM</span></div>
        </div>

        <div class="wxm-kpi-card">
          <div class="wxm-kpi-label">Last 30 Days</div>
          <div class="wxm-kpi-value">{{ formatCompactWxm(last30DaysTotal) }} <span class="wxm-unit">WXM</span></div>
        </div>

        <div class="wxm-kpi-card">
          <div class="wxm-kpi-label">Total Allocated</div>
          <div class="wxm-kpi-value">{{ formatCompactWxm(stats.rewards.totalAllocatedWxm) }} <span class="wxm-unit">WXM</span></div>
        </div>

        <div class="wxm-kpi-card">
          <div class="wxm-kpi-label">Undistributed Reserve</div>
          <div class="wxm-kpi-value">{{ formatCompactWxm(stats.rewards.totalUndistributedWxm) }} <span class="wxm-unit">WXM</span></div>
        </div>
      </div>

      <div v-if="props.mode === 'claims'" class="wxm-claims-callout">
        <div class="wxm-claims-balances">
          <div class="wxm-claims-stat">
            <span class="wxm-claims-label">Rewards Pool (Ready to Claim)</span>
            <strong class="wxm-claims-val">{{ formatWxm(stats.rewards.poolBalanceWxm, 0) }} <span class="wxm-unit">WXM</span></strong>
          </div>
          <div class="wxm-claims-divider" aria-hidden="true"></div>
          <div class="wxm-claims-stat">
            <span class="wxm-claims-label">Rewards Vault Reserve</span>
            <strong class="wxm-claims-val">{{ formatWxm(stats.rewards.vaultBalanceWxm, 0) }} <span class="wxm-unit">WXM</span></strong>
          </div>
        </div>
        <div class="wxm-claims-actions">
          <a
            class="wxm-btn wxm-btn-brand"
            :href="claimPortalUrl"
            target="_blank"
            rel="noopener noreferrer"
          >
            Claim on claim.weatherxm.com &#8599;
          </a>
          <a
            class="wxm-btn wxm-btn-alt"
            :href="rewardsPoolExplorerUrl"
            target="_blank"
            rel="noopener noreferrer"
          >
            Rewards Pool on Arbiscan &#8599;
          </a>
        </div>
      </div>

      <div class="wxm-chart-panel wxm-chart-panel-single">
        <div class="wxm-chart-title">30-Day Daily Station Rewards (WXM)</div>
        <div ref="chartEl" class="wxm-chart-canvas"></div>
      </div>

      <div v-if="stats.generatedAt || stats.updatedAt" class="wxm-provenance-bar wxm-provenance-compact">
        <div class="wxm-provenance-meta">
          Updated {{ formatUtcTimestamp(stats.generatedAt || stats.updatedAt) }}
        </div>
        <div class="wxm-provenance-links">
          <a href="/data/stats.json" target="_blank" rel="noopener noreferrer">Raw stats.json</a>
        </div>
      </div>
    </template>
  </div>
</template>
