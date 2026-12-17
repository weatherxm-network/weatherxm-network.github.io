---
outline: deep
---

# WeatherXM Network Association Financials

## Wallets and Contracts Controlled by the Association

This section describes the allocation and custody of the WeatherXM Network Association funds.

### Station Rewards

::: info 55M tokens are allocated for station rewards, with a daily unlock schedule.
See [Station Rewards](/docs/station-rewards.html) for details.
:::

The amount of **total undistributed station rewards** is the sum of `$WXM` balances across three Arbitrum addresses:

- **Rewards Vault**: [`arb:0x93F1A412050BaB0C317844361E4cC801ED5aca72`](https://arbiscan.io/address/0x93F1A412050BaB0C317844361E4cC801ED5aca72)  
  The primary smart contract reserve holding the majority of undistributed station rewards (see live balance below).
- **Rewards Multisig**: [`arb:0xb99401dBBc3576738b6Cd28F62aC35e4cA2Bd03d`](https://arbiscan.io/address/0xb99401dBBc3576738b6Cd28F62aC35e4cA2Bd03d)  
  A Safe multisig (`safe.global`) used to replenish the Rewards Pool and fund reward boosts.
- **Rewards Pool**: [`arb:0x2CDBa04dcFD3999ef3FDa00121b23c693AF4041b`](https://arbiscan.io/address/0x2CDBa04dcFD3999ef3FDa00121b23c693AF4041b)  
  The Rewards Pool smart contract. Station rewards are periodically transferred from the Rewards Vault and Rewards Multisig to the Rewards Pool, where station owners claim their Merkle rewards.

The initial allocation for station rewards was 55,000,000 `$WXM` (daily rewards and beta rewards). Given the fixed daily emission rate, **it holds enough tokens to reward stations until 2034.**
Because commercial data license auctions are settled in `$WXM`, the Association receives `$WXM` tokens back from the market and stores/locks them to sustain rewards beyond 2034.

### Treasury & Operational Wallets

- **Treasury ETH (`treasury.weatherxm.eth`, 5/8 Safe)**: [`eth:0xC506E1f48bC62e5659707c7DC4A5005F71C9EF26`](https://etherscan.io/address/0xC506E1f48bC62e5659707c7DC4A5005F71C9EF26)
- **Treasury ARB**: [`arb:0xe09471Ab9b3f8c45D7EBAdA73eC51F22776AFca3`](https://arbiscan.io/address/0xe09471Ab9b3f8c45D7EBAdA73eC51F22776AFca3)

| Wallet | ENS / Safe Threshold | Address | Type |
|:-|:-|:-|:-|
| Revenue (ETH & ARB) | `revenue.weatherxm.eth` (5/7 Safe) | [`0xFf1AD9961b9D28dB7981CFb19E91AC0cF84Ed326`](https://arbiscan.io/address/0xFf1AD9961b9D28dB7981CFb19E91AC0cF84Ed326) / [ETH](https://etherscan.io/address/0xFf1AD9961b9D28dB7981CFb19E91AC0cF84Ed326) | Liquid |
| Operational ETH | `operations.weatherxm.eth` (2/4 Safe) | [`0x35fe44D65b328245B1877F030eAc812B1F91d09a`](https://etherscan.io/address/0x35fe44D65b328245B1877F030eAc812B1F91d09a) | Liquid |
| Operational ARB | `operations.weatherxm.eth` (2/4 Safe) | [`0x110008A4817bCa2072fc9CeA277c9C73802939C2`](https://arbiscan.io/address/0x110008A4817bCa2072fc9CeA277c9C73802939C2) | Liquid |
| Market Bootstrap (ETH/ARB) | — | [`0xE4b785D9A620aB5A2f7a4e6618f8b3b150797260`](https://etherscan.io/address/0xE4b785D9A620aB5A2f7a4e6618f8b3b150797260) / [ARB](https://arbiscan.io/address/0xE4b785D9A620aB5A2f7a4e6618f8b3b150797260) | Liquid |
| Treasury ETH | `treasury.weatherxm.eth` (5/8 Safe) | [`0xC506E1f48bC62e5659707c7DC4A5005F71C9EF26`](https://etherscan.io/address/0xC506E1f48bC62e5659707c7DC4A5005F71C9EF26) | Vested |
| Treasury ARB | — | [`0xe09471Ab9b3f8c45D7EBAdA73eC51F22776AFca3`](https://arbiscan.io/address/0xe09471Ab9b3f8c45D7EBAdA73eC51F22776AFca3) | Vested |
| Rewards Multisig / Boost | Safe Multisig | [`0xb99401dBBc3576738b6Cd28F62aC35e4cA2Bd03d`](https://arbiscan.io/address/0xb99401dBBc3576738b6Cd28F62aC35e4cA2Bd03d) | Liquid |
| DAO Active Buyback Wallet (ARB) | — | [`0x22EB100addBE655f64a6cbA3b6a4F26021708b3F`](https://arbiscan.io/address/0x22EB100addBE655f64a6cbA3b6a4F26021708b3F) | Liquid |

## Live On-Chain Reserves {#live-on-chain-reserves}

<TreasuryLiveTable />
