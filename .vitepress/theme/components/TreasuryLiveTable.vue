<script setup lang="ts">
import { computed } from 'vue'
import {
  formatInt,
  formatShortAddress,
  formatUsdc,
  formatUtcTimestamp,
  formatWxm,
  getArbitrumBlock,
  getEthereumBlock,
  getWalletExplorerUrl,
  getWalletUsdc,
  getWalletWxm,
  useOnChainStats
} from '../composables/useOnChainStats'

const { stats, loading, error } = useOnChainStats()

const arbitrumBlock = computed(() => getArbitrumBlock(stats.value))
const ethereumBlock = computed(() => getEthereumBlock(stats.value))

const chainClass = (chain: string) => {
  const lower = chain.toLowerCase()
  if (lower.includes('arbitrum')) return 'wxm-chain-arbitrum'
  if (lower.includes('ethereum') || lower === 'eth') return 'wxm-chain-ethereum'
  return 'wxm-chain-default'
}
</script>

<template>
  <div class="wxm-treasury-wrapper">
    <div v-if="loading && !stats" class="wxm-state-box">
      Loading live on-chain treasury balances…
    </div>

    <div v-else-if="error && !stats" class="wxm-state-box wxm-state-error">
      Live treasury balances are temporarily unavailable ({{ error }}).
    </div>

    <template v-else-if="stats">
      <div class="wxm-reserve-summary">
        <div class="wxm-reserve-summary-title">Verified Undistributed Station Rewards</div>
        <div class="wxm-reserve-equation">
          <span class="wxm-eq-term">
            <span class="wxm-eq-label">Vault</span>
            <strong>{{ formatWxm(stats.rewards.vaultBalanceWxm, 0) }}</strong>
          </span>
          <span class="wxm-eq-op">+</span>
          <span class="wxm-eq-term">
            <span class="wxm-eq-label">Multisig</span>
            <strong>{{ formatWxm(stats.rewards.multisigBalanceWxm, 0) }}</strong>
          </span>
          <span class="wxm-eq-op">+</span>
          <span class="wxm-eq-term">
            <span class="wxm-eq-label">Pool</span>
            <strong>{{ formatWxm(stats.rewards.poolBalanceWxm, 0) }}</strong>
          </span>
          <span class="wxm-eq-op">=</span>
          <span class="wxm-eq-term wxm-eq-total">
            <span class="wxm-eq-label">Total Undistributed</span>
            <strong>{{ formatWxm(stats.rewards.totalUndistributedWxm, 0) }} WXM</strong>
          </span>
        </div>
      </div>

      <div class="wxm-table-scroll">
        <table class="wxm-treasury-table">
          <thead>
            <tr>
              <th>Wallet</th>
              <th>Chain</th>
              <th>Type</th>
              <th class="wxm-num">WXM Balance</th>
              <th class="wxm-num">USDC Balance</th>
              <th>Address</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="wallet in stats.wallets" :key="`${wallet.chain}-${wallet.address}`">
              <td>
                <div class="wxm-wallet-name">{{ wallet.name }}</div>
                <span v-if="wallet.ens" class="wxm-ens-badge">{{ wallet.ens }}</span>
              </td>
              <td>
                <span class="wxm-chain-pill" :class="chainClass(wallet.chain)">
                  {{ wallet.chain }}
                </span>
              </td>
              <td>
                <span class="wxm-type-text">{{ wallet.type }}</span>
              </td>
              <td class="wxm-num wxm-mono">
                {{ formatWxm(getWalletWxm(wallet), 0) }} WXM
              </td>
              <td class="wxm-num wxm-mono">
                <template v-if="getWalletUsdc(wallet) > 0">
                  {{ formatUsdc(getWalletUsdc(wallet)) }} USDC
                </template>
                <span v-else class="wxm-muted">—</span>
              </td>
              <td>
                <a
                  class="wxm-address-link"
                  :href="getWalletExplorerUrl(wallet)"
                  target="_blank"
                  rel="noopener noreferrer"
                  :title="wallet.address"
                >
                  {{ formatShortAddress(wallet.address) }} &#8599;
                </a>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="wxm-provenance-bar wxm-provenance-compact">
        <div class="wxm-provenance-meta">
          <span v-if="arbitrumBlock !== null">Arbitrum Block #{{ formatInt(arbitrumBlock) }}</span>
          <span v-if="arbitrumBlock !== null && ethereumBlock !== null"> &middot; </span>
          <span v-if="ethereumBlock !== null">Ethereum Block #{{ formatInt(ethereumBlock) }}</span>
          <span v-if="stats.generatedAt || stats.updatedAt"> &middot; Updated {{ formatUtcTimestamp(stats.generatedAt || stats.updatedAt) }}</span>
        </div>
        <div class="wxm-provenance-links">
          <a href="/data/stats.json" target="_blank" rel="noopener noreferrer">Raw stats.json</a>
        </div>
      </div>
    </template>
  </div>
</template>
