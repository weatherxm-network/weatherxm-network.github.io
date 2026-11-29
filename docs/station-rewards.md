# Station Rewards Allocation

WeatherXM Network's weather stations are rewarded with `$WXM` tokens based on the data they contribute on a daily basis. `$WXM` tokens also offer [governance](/docs/governance) participation.

<RewardsLiveCharts mode="rewards" />

## Algorithm

The Rewards Allocation Algorithm describes how rewards are distributed between station owners.

Every day, the reward algorithm assesses the performance of all weather stations and creates a Merkle tree containing the rewards every station owner can claim. The root hash is submitted to the Rewards Pool smart contract. The total amount of claimable tokens (including past unclaimed amounts) becomes available in the Rewards Pool.

Users can claim their rewards using the Merkle proof. They do not have to claim their rewards on a daily basis and at any point in time they can claim all, or part of them.

## Daily Rewards Allocation Algorithm

The network uses [Reward Mechanism v2.0](https://docs.weatherxm.com/reward-mechanism#reward-mechanism-v20).

### Reward Mechanism v2.0 & Station Photo Verification (WIP-004)

Live since February 19, 2026, [WIP-004](https://snapshot.box/#/s:weatherxm.eth/proposal/0x12f2a954126c1ce10816843162354539dd684f5e902ea463aa0b05bc221e566d) applies Quality of Data (QoD) weighting together with a linear Station Photo Verification (SPV) multiplier. This mechanism aligns daily `$WXM` rewards with verified, well-deployed stations that consistently deliver reliable meteorological observations.

## Historical: Beta Rewards (Completed July 2025)

::: info Beta Rewards Completed
Stations began receiving `$WXM` rewards on **Arbitrum One** mainnet on May 30, 2024. The 425-day Beta Rewards distribution concluded in July 2025, delivering ≈3.2M `$WXM` (updated from the original 3.0M allocation) to eligible beta stations. [Read more on our blog](https://blog.weatherxm.com/a-fix-for-beta-rewards-dilution-493f1a81a28d).

The Beta Rewards Table (BRT) was calculated using all station data up to May 27, 2024, which marked the end of the project's beta phase. You can find the final BRT [here](beta-rewards-allocation-table).
:::

According to the [Token Allocation](/docs/wxm-token#token-allocation) table, 3,000,000 `$WXM` were initially reserved to reward stations that participated in the network before the [Token Launch Day](/docs/wxm-token#token-launch-day) ("Beta period"), later adjusted to ≈3.2M `$WXM` to prevent dilution.

The Beta Rewards distribution lasted 425 days, starting on Token Launch Day (May 30, 2024) and completing in July 2025.

### Beta Rewards Calculation

The following values were calculated for each station `s` on the day before Token Launch:

1. `RewardableBetaHours[s]`  
   The total number of hours the station provided valid data during the Beta period (an hour during which the station sent at least one valid weather data point).
2. `StationBetaRewards[s] = 3000000 * RewardableBetaHours[s] / Sum(RewardableBetaHours of all stations)`  
   The share of the beta allocation corresponding to the rewardable hours the station provided.
3. `DailyBetaRewards[s] = StationBetaRewards[s] / 365`  
   The beta rewards allocated daily to the station.

Stations were required to have a wallet defined to be included in the Beta Rewards allocation.

### Beta Rewards Claim

During the 425-day Beta Rewards period following Token Launch, stations were rewarded according to the following formula, allowing beta rewards and daily rewards to be claimed together:

`Rewards = DailyRewards[s] + ( DailyBetaRewards[s] * QoD_Score )`
