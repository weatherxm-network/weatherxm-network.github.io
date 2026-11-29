---
outline: deep
---

# Smart Contracts & Custody Reference

Security and custody reference for the `$WXM` token, protocol reward contracts, and Association Safe multisig wallets.

## Token Contracts

| Network | Asset | Address |
|:-|:-|:-|
| Ethereum | `$WXM` (Canonical ERC-20) | [`0xde654f497A563dd7A121c176a125dD2F11F13a83`](https://etherscan.io/address/0xde654f497A563dd7A121c176a125dD2F11F13a83) |
| Arbitrum | `$WXM` (*Bridged from Ethereum*) | [`0xB6093B61544572Ab42A0E43AF08aBaFD41bf25A6`](https://arbiscan.io/address/0xB6093B61544572Ab42A0E43AF08aBaFD41bf25A6) |
| Solana | `$WXM` (*Bridged from Ethereum*) | [`wxmJYe17a2oGJZJ1wDe6ZyRKUKmrLj2pJsavEdTVhPP`](https://solscan.io/token/wxmJYe17a2oGJZJ1wDe6ZyRKUKmrLj2pJsavEdTVhPP) |
| Base | `$WXM` (*Bridged from Arbitrum*) | [`0xf4bdd7042f4ea505838c2d432c787beb9f603274`](https://basescan.org/token/0xf4bdd7042f4ea505838c2d432c787beb9f603274) |

## Protocol Contracts (Arbitrum)

- **Rewards Vault**: [`0x93F1A412050BaB0C317844361E4cC801ED5aca72`](https://arbiscan.io/address/0x93F1A412050BaB0C317844361E4cC801ED5aca72) — Primary reserve contract holding undistributed station rewards.
- **Rewards Pool**: [`0x2CDBa04dcFD3999ef3FDa00121b23c693AF4041b`](https://arbiscan.io/address/0x2CDBa04dcFD3999ef3FDa00121b23c693AF4041b) — Merkle claim contract from which station owners claim earned `$WXM` rewards.

## Association Safe Multisigs & Custody Wallets

| Role / ENS | Chain | Address | Signer Threshold |
|:-|:-|:-|:-|
| Treasury (`treasury.weatherxm.eth`) | Ethereum | [`0xC506E1f48bC62e5659707c7DC4A5005F71C9EF26`](https://etherscan.io/address/0xC506E1f48bC62e5659707c7DC4A5005F71C9EF26) | 5/8 |
| Revenue (`revenue.weatherxm.eth`) | Ethereum & Arbitrum | [`0xFf1AD9961b9D28dB7981CFb19E91AC0cF84Ed326`](https://arbiscan.io/address/0xFf1AD9961b9D28dB7981CFb19E91AC0cF84Ed326) / [ETH](https://etherscan.io/address/0xFf1AD9961b9D28dB7981CFb19E91AC0cF84Ed326) | 5/7 |
| Operations (`operations.weatherxm.eth`) | Ethereum | [`0x35fe44D65b328245B1877F030eAc812B1F91d09a`](https://etherscan.io/address/0x35fe44D65b328245B1877F030eAc812B1F91d09a) | 2/4 |
| Operations (`operations.weatherxm.eth`) | Arbitrum | [`0x110008A4817bCa2072fc9CeA277c9C73802939C2`](https://arbiscan.io/address/0x110008A4817bCa2072fc9CeA277c9C73802939C2) | 2/4 |
| Rewards Multisig | Arbitrum | [`0xb99401dBBc3576738b6Cd28F62aC35e4cA2Bd03d`](https://arbiscan.io/address/0xb99401dBBc3576738b6Cd28F62aC35e4cA2Bd03d) | Safe Multisig |
| DAO Active Buyback Wallet | Arbitrum | [`0x22EB100addBE655f64a6cbA3b6a4F26021708b3F`](https://arbiscan.io/address/0x22EB100addBE655f64a6cbA3b6a4F26021708b3F) | Buyback Custody |

## Open-Source Repositories

Protocol smart contracts, reward mechanisms, and open-source WeatherXM Network repositories are published on GitHub at [github.com/weatherxm-network](https://github.com/weatherxm-network).
