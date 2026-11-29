// https://vitepress.dev/guide/custom-theme
import { h } from 'vue'
import type { EnhanceAppContext, Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import './mixpanel'
import './style.css'
import mixpanel from './mixpanel'
import OnChainDashboard from './components/OnChainDashboard.vue'
import TreasuryLiveTable from './components/TreasuryLiveTable.vue'
import RewardsLiveCharts from './components/RewardsLiveCharts.vue'

export default {
  extends: DefaultTheme,
  Layout: () => {
    return h(DefaultTheme.Layout, null, {
      // https://vitepress.dev/guide/extending-default-theme#layout-slots
    })
  },
  enhanceApp({ app, router, siteData }) {
    app.component('OnChainDashboard', OnChainDashboard)
    app.component('TreasuryLiveTable', TreasuryLiveTable)
    app.component('RewardsLiveCharts', RewardsLiveCharts)
    mixpanel({app, router} as EnhanceAppContext)
  }
} satisfies Theme
