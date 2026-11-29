#!/usr/bin/env node
/**
 * Zero-dependency on-chain & WeatherXM network stats fetcher.
 * Replaces Dune Analytics with direct Arbitrum/Ethereum RPC calls,
 * WeatherXM Network Stats API, and DefiLlama Coins API.
 *
 * Usage: node scripts/fetch-onchain-stats.mjs
 */

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = path.resolve(__dirname, '../public/data/stats.json');

const ARBITRUM_RPCS = [
  'https://arb1.arbitrum.io/rpc',
  'https://arbitrum.llamarpc.com',
  'https://arbitrum-one-rpc.publicnode.com',
];

const ETHEREUM_RPCS = [
  'https://eth.llamarpc.com',
  'https://ethereum-rpc.publicnode.com',
  'https://cloudflare-eth.com',
];

const NETWORK_API = 'https://api.weatherxm.com/api/v1/network/stats';
const WXM_ARB_CONTRACT = '0xB6093B61544572Ab42A0E43AF08aBaFD41bf25A6';
const WXM_ETH_CONTRACT = '0xde654f497A563dd7A121c176a125dD2F11F13a83';
const ARB_USDC_CONTRACT = '0xaf88d065e77c8cC2239327C5EDb3A432268e5831';
const PRICE_API = `https://coins.llama.fi/prices/current/arbitrum:${WXM_ARB_CONTRACT}`;
const SCRIPT_URL =
  'https://github.com/weatherxm-network/weatherxm-network.github.io/blob/main/scripts/fetch-onchain-stats.mjs';

const BALANCE_OF_SELECTOR = '0x70a08231';
const TOTAL_SUPPLY_SELECTOR = '0x18160ddd';

const WXM_DECIMALS = 18;
const USDC_DECIMALS = 6;
const RPC_TIMEOUT_MS = 15_000;
const HTTP_TIMEOUT_MS = 15_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function padAddress(address) {
  return address.toLowerCase().replace(/^0x/, '').padStart(64, '0');
}

function parseTokenAmount(hexValue, decimals) {
  if (!hexValue || hexValue === '0x') return 0;
  const raw = BigInt(hexValue);
  const divisor = 10n ** BigInt(decimals);
  const whole = raw / divisor;
  const frac = raw % divisor;
  return Number(whole) + Number(frac) / Number(divisor);
}

function round(value, digits = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return 0;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

async function fetchWithRetry(url, options = {}, retries = 2, timeoutMs = HTTP_TIMEOUT_MS) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }
      return await response.json();
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await sleep(500 * (attempt + 1));
      }
    }
  }
  throw lastError;
}

async function rpcCall(rpcs, method, params = [], preferredRpc = null) {
  const ordered = preferredRpc
    ? [preferredRpc, ...rpcs.filter((r) => r !== preferredRpc)]
    : rpcs;

  const errors = [];
  for (const rpcUrl of ordered) {
    try {
      const payload = {
        jsonrpc: '2.0',
        id: 1,
        method,
        params,
      };
      const data = await fetchWithRetry(
        rpcUrl,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        },
        1,
        RPC_TIMEOUT_MS
      );
      if (data.error) {
        throw new Error(`RPC error ${data.error.code}: ${data.error.message}`);
      }
      if (typeof data.result !== 'string' || !data.result.startsWith('0x')) {
        throw new Error(`Unexpected RPC result: ${JSON.stringify(data.result)}`);
      }
      return { result: data.result, rpcUrl };
    } catch (err) {
      errors.push(`${rpcUrl}: ${err.message}`);
    }
  }
  throw new Error(`All RPCs failed for ${method}: ${errors.join(' | ')}`);
}

async function getBlockNumber(rpcs, preferredRpc = null) {
  const { result, rpcUrl } = await rpcCall(rpcs, 'eth_blockNumber', [], preferredRpc);
  return { blockNumber: Number.parseInt(result, 16), rpcUrl };
}

async function getErc20Balance(rpcs, tokenAddress, walletAddress, decimals, preferredRpc = null) {
  const data = `${BALANCE_OF_SELECTOR}${padAddress(walletAddress)}`;
  const { result, rpcUrl } = await rpcCall(
    rpcs,
    'eth_call',
    [{ to: tokenAddress, data }, 'latest'],
    preferredRpc
  );
  return { balance: parseTokenAmount(result, decimals), rpcUrl };
}

async function getErc20TotalSupply(rpcs, tokenAddress, decimals, preferredRpc = null) {
  const { result, rpcUrl } = await rpcCall(
    rpcs,
    'eth_call',
    [{ to: tokenAddress, data: TOTAL_SUPPLY_SELECTOR }, 'latest'],
    preferredRpc
  );
  return { supply: parseTokenAmount(result, decimals), rpcUrl };
}

async function fetchWxmPriceUsd() {
  try {
    const data = await fetchWithRetry(PRICE_API, { method: 'GET' }, 2, HTTP_TIMEOUT_MS);
    const key = `arbitrum:${WXM_ARB_CONTRACT}`;
    const price = data?.coins?.[key]?.price;
    return typeof price === 'number' && Number.isFinite(price) ? price : null;
  } catch (err) {
    console.warn(`Warning: Failed to fetch WXM price from DefiLlama (${err.message}). Using null.`);
    return null;
  }
}

const WALLET_DEFS = [
  {
    key: 'rewardsVault',
    name: 'Rewards Vault',
    ens: null,
    chain: 'Arbitrum',
    address: '0x93F1A412050BaB0C317844361E4cC801ED5aca72',
    type: 'Smart Contract',
    purpose: 'Primary reserve for station rewards emissions',
    checkUsdc: false,
  },
  {
    key: 'rewardsPool',
    name: 'Rewards Pool',
    ens: null,
    chain: 'Arbitrum',
    address: '0x2CDBa04dcFD3999ef3FDa00121b23c693AF4041b',
    type: 'Smart Contract',
    purpose: 'Active on-chain pool distributing daily station rewards',
    checkUsdc: false,
  },
  {
    key: 'rewardsMultisig',
    name: 'Rewards Multisig',
    ens: null,
    chain: 'Arbitrum',
    address: '0xb99401dBBc3576738b6Cd28F62aC35e4cA2Bd03d',
    type: 'Safe Multisig',
    purpose: 'Operational multisig managing reward distribution runs',
    checkUsdc: false,
  },
  {
    key: 'treasuryArb',
    name: 'Treasury (Arbitrum)',
    ens: null,
    chain: 'Arbitrum',
    address: '0xe09471Ab9b3f8c45D7EBAdA73eC51F22776AFca3',
    type: 'Vested',
    purpose: 'Vested Arbitrum treasury reserve',
    checkUsdc: false,
  },
  {
    key: 'treasuryEth',
    name: 'Treasury (Ethereum)',
    ens: 'treasury.weatherxm.eth',
    chain: 'Ethereum',
    address: '0xC506E1f48bC62e5659707c7DC4A5005F71C9EF26',
    type: 'Safe 5/8',
    purpose: 'Ethereum DAO treasury multisig',
    checkUsdc: false,
  },
  {
    key: 'revenueArb',
    name: 'Revenue (Arbitrum)',
    ens: 'revenue.weatherxm.eth',
    chain: 'Arbitrum',
    address: '0xFf1AD9961b9D28dB7981CFb19E91AC0cF84Ed326',
    type: 'Safe 5/7',
    purpose: 'Protocol revenue multisig on Arbitrum',
    checkUsdc: true,
  },
  {
    key: 'revenueEth',
    name: 'Revenue (Ethereum)',
    ens: 'revenue.weatherxm.eth',
    chain: 'Ethereum',
    address: '0xFf1AD9961b9D28dB7981CFb19E91AC0cF84Ed326',
    type: 'Safe 5/7',
    purpose: 'Protocol revenue multisig on Ethereum',
    checkUsdc: false,
  },
  {
    key: 'operationalArb',
    name: 'Operational ARB',
    ens: 'operations.weatherxm.eth',
    chain: 'Arbitrum',
    address: '0x110008A4817bCa2072fc9CeA277c9C73802939C2',
    type: 'Safe 2/4',
    purpose: 'Operational multisig on Arbitrum',
    checkUsdc: false,
  },
  {
    key: 'operationalEth',
    name: 'Operational ETH',
    ens: 'operations.weatherxm.eth',
    chain: 'Ethereum',
    address: '0x35fe44D65b328245B1877F030eAc812B1F91d09a',
    type: 'Safe 2/4',
    purpose: 'Operational multisig on Ethereum',
    checkUsdc: false,
  },
  {
    key: 'marketBootstrapArb',
    name: 'Market Bootstrap (Arbitrum)',
    ens: null,
    chain: 'Arbitrum',
    address: '0xE4b785D9A620aB5A2f7a4e6618f8b3b150797260',
    type: 'Multisig / Wallet',
    purpose: 'Liquidity & market bootstrap reserve on Arbitrum',
    checkUsdc: false,
  },
  {
    key: 'marketBootstrapEth',
    name: 'Market Bootstrap (Ethereum)',
    ens: null,
    chain: 'Ethereum',
    address: '0xE4b785D9A620aB5A2f7a4e6618f8b3b150797260',
    type: 'Multisig / Wallet',
    purpose: 'Liquidity & market bootstrap reserve on Ethereum',
    checkUsdc: false,
  },
  {
    key: 'buybackArb',
    name: 'DAO Active Buyback Wallet',
    ens: null,
    chain: 'Arbitrum',
    address: '0x22EB100addBE655f64a6cbA3b6a4F26021708b3F',
    type: 'Smart Contract / Wallet',
    purpose: 'Active DAO buyback wallet holding WXM and Arbitrum USDC',
    checkUsdc: true,
  },
  {
    key: 'hedgeyVestingEth',
    name: 'Hedgey TokenVestingPlans',
    ens: null,
    chain: 'Ethereum',
    address: '0x2CDE9919e81b20B4B33DD562a48a84b54C48F00C',
    type: 'Hedgey Vault',
    purpose: 'Initial Supporters linear vesting plans on Hedgey Finance',
    checkUsdc: false,
  },
  {
    key: 'hedgeyLockupEth',
    name: 'Hedgey TokenLockupPlans',
    ens: null,
    chain: 'Ethereum',
    address: '0x1961A23409CA59EEDCA6a99c97E4087DaD752486',
    type: 'Hedgey Vault',
    purpose: 'Initial Supporters non-revocable lockup plans on Hedgey Finance',
    checkUsdc: false,
  },
  {
    key: 'vestingsSafeEth',
    name: 'Vestings Safe (Ethereum)',
    ens: null,
    chain: 'Ethereum',
    address: '0x450757b5c248a8534cAEB23fEc522583f1f39E36',
    type: 'Safe 4/6',
    purpose: 'Initial Supporters vesting custody multisig',
    checkUsdc: false,
  },
  {
    key: 'esopSafeEth',
    name: 'ESOP Safe (Ethereum)',
    ens: null,
    chain: 'Ethereum',
    address: '0xE807Ba1f114bA2377682584D6EcB2EEbC5756D58',
    type: 'Safe 2/3',
    purpose: 'Team ESOP token custody multisig',
    checkUsdc: false,
  },
];

async function main() {
  console.log('Fetching block numbers...');
  const [arbBlock, ethBlock] = await Promise.all([
    getBlockNumber(ARBITRUM_RPCS),
    getBlockNumber(ETHEREUM_RPCS),
  ]);

  const activeArbRpc = arbBlock.rpcUrl;
  const activeEthRpc = ethBlock.rpcUrl;

  console.log(`Arbitrum block: ${arbBlock.blockNumber} (${activeArbRpc})`);
  console.log(`Ethereum block: ${ethBlock.blockNumber} (${activeEthRpc})`);

  console.log('Fetching WXM Arbitrum totalSupply, network stats, and WXM USD price...');
  const [arbSupplyRes, networkStats, priceUsd] = await Promise.all([
    getErc20TotalSupply(ARBITRUM_RPCS, WXM_ARB_CONTRACT, WXM_DECIMALS, activeArbRpc),
    fetchWithRetry(NETWORK_API, { method: 'GET' }, 2, HTTP_TIMEOUT_MS),
    fetchWxmPriceUsd(),
  ]);

  console.log('Fetching tracked wallet balances...');
  const walletResults = await Promise.all(
    WALLET_DEFS.map(async (def) => {
      const isArb = def.chain === 'Arbitrum';
      const rpcs = isArb ? ARBITRUM_RPCS : ETHEREUM_RPCS;
      const preferredRpc = isArb ? activeArbRpc : activeEthRpc;
      const wxmContract = isArb ? WXM_ARB_CONTRACT : WXM_ETH_CONTRACT;
      const explorerBase = isArb ? 'https://arbiscan.io/address/' : 'https://etherscan.io/address/';

      const [wxmRes, usdcRes] = await Promise.all([
        getErc20Balance(rpcs, wxmContract, def.address, WXM_DECIMALS, preferredRpc),
        def.checkUsdc && isArb
          ? getErc20Balance(rpcs, ARB_USDC_CONTRACT, def.address, USDC_DECIMALS, preferredRpc)
          : Promise.resolve({ balance: 0 }),
      ]);

      return {
        key: def.key,
        entry: {
          name: def.name,
          ens: def.ens,
          chain: def.chain,
          address: def.address,
          type: def.type,
          purpose: def.purpose,
          balanceWxm: round(wxmRes.balance, 2),
          balanceUsdc: round(usdcRes.balance, 2),
          explorerUrl: `${explorerBase}${def.address}`,
        },
      };
    })
  );

  const byKey = Object.fromEntries(walletResults.map((w) => [w.key, w.entry]));
  const wallets = walletResults.map((w) => w.entry);

  const vaultBalanceWxm = byKey.rewardsVault.balanceWxm;
  const multisigBalanceWxm = byKey.rewardsMultisig.balanceWxm;
  const poolBalanceWxm = byKey.rewardsPool.balanceWxm;
  const totalUndistributedWxm = round(vaultBalanceWxm + multisigBalanceWxm + poolBalanceWxm, 2);

  const netHealth = networkStats?.net_health ?? {};
  const netGrowth = networkStats?.net_growth ?? {};
  const netRewards = networkStats?.rewards ?? {};

  const stats = {
    generatedAt: new Date().toISOString(),
    blocks: {
      arbitrum: arbBlock.blockNumber,
      ethereum: ethBlock.blockNumber,
    },
    sources: {
      arbitrumRpc: activeArbRpc,
      ethereumRpc: activeEthRpc,
      networkApi: NETWORK_API,
      priceApi: PRICE_API,
      scriptUrl: SCRIPT_URL,
    },
    token: {
      symbol: 'WXM',
      maxSupply: 100000000,
      priceUsd,
      arbitrumContract: WXM_ARB_CONTRACT,
      ethereumContract: WXM_ETH_CONTRACT,
      arbitrumSupply: round(arbSupplyRes.supply, 2),
    },
    rewards: {
      vaultBalanceWxm,
      multisigBalanceWxm,
      poolBalanceWxm,
      totalUndistributedWxm,
      totalAllocatedWxm: netRewards.total ?? 0,
      lastRunWxm: netRewards.last_run ?? 0,
      last30DaysWxm: netRewards.last_30days ?? 0,
      dailyHistory30d: Array.isArray(netRewards.last_30days_graph)
        ? netRewards.last_30days_graph
            .map((item, idx, arr) => {
              if (idx === 0) return null
              const prev = Number(arr[idx - 1]?.value ?? 0)
              const curr = Number(item?.value ?? 0)
              const delta = Math.max(0, curr - prev)
              return {
                date: String(item.ts).slice(0, 10),
                dailyWxm: round(delta, 2),
                allocatedWxm: round(delta, 2),
                cumulativeWxm: round(curr, 2),
              }
            })
            .filter(Boolean)
        : [],
    },
    buyback: {
      activeWallet: byKey.buybackArb.address,
      activeWalletBalanceWxm: byKey.buybackArb.balanceWxm,
      activeWalletBalanceUsdc: byKey.buybackArb.balanceUsdc,
      explorerUrl: byKey.buybackArb.explorerUrl,
    },
    supporters: (() => {
      const allocationWxm = 30_000_000;
      const hedgeyVestingWxm = round(byKey.hedgeyVestingEth.balanceWxm, 2);
      const hedgeyLockupWxm = round(byKey.hedgeyLockupEth.balanceWxm, 2);
      const hedgeyTotalWxm = round(hedgeyVestingWxm + hedgeyLockupWxm, 2);
      const vestingsSafeWxm = round(byKey.vestingsSafeEth.balanceWxm, 2);
      const esopSafeWxm = round(byKey.esopSafeEth.balanceWxm, 2);
      const totalUntouchedWxm = round(hedgeyTotalWxm + vestingsSafeWxm + esopSafeWxm, 2);
      const withdrawnWxm = round(Math.max(0, allocationWxm - totalUntouchedWxm), 2);
      return {
        allocationWxm,
        hedgeyVestingWxm,
        hedgeyLockupWxm,
        hedgeyTotalWxm,
        vestingsSafeWxm,
        esopSafeWxm,
        totalUntouchedWxm,
        withdrawnWxm,
        hedgeyVestingExplorerUrl: `https://etherscan.io/token/${WXM_ETH_CONTRACT}?a=${byKey.hedgeyVestingEth.address}`,
        hedgeyLockupExplorerUrl: `https://etherscan.io/token/${WXM_ETH_CONTRACT}?a=${byKey.hedgeyLockupEth.address}`,
      };
    })(),
    network: {
      totalStations: netGrowth.network_size ?? 0,
      activeStations: netHealth.active_stations ?? 0,
      highQualityStations: netHealth.high_quality_stations ?? 0,
      avgQod: netHealth.network_avg_qod ?? 0,
      uptimePct: netHealth.network_uptime ?? 0,
      growth30d: Array.isArray(netGrowth.last_30days_graph)
        ? netGrowth.last_30days_graph.map((item) => ({
            date: String(item.ts).slice(0, 10),
            stations: item.value ?? 0,
          }))
        : [],
      health30d: Array.isArray(netHealth.health_30days_graph)
        ? netHealth.health_30days_graph.map((item) => ({
            date: String(item.ts).slice(0, 10),
            uptime: item.value ?? 0,
          }))
        : [],
    },
    wallets,
  };

  await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await writeFile(OUTPUT_PATH, `${JSON.stringify(stats, null, 2)}\n`, 'utf8');
  console.log(`Successfully wrote ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error('Fatal error fetching on-chain stats:', err);
  process.exit(1);
});
