import {defineConfig} from 'vitepress'

// https://vitepress.dev/reference/site-config
export default defineConfig({
  base: "/",
  lang: "en-US",
  title: "WeatherXM Network Association",
  description: "Governance, token, rewards, data licensing and hardware information for the WeatherXM Network Association.",
  srcExclude: ['README.md'],
  sitemap: {
    hostname: "https://weatherxm.network"
  },
  head: [
    ['link', { rel: 'icon', href: '/favicon.png' }],
    ['meta', { property: 'og:site_name', content: 'WeatherXM Network Association' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:title', content: 'WeatherXM Network Association' }],
    ['meta', { property: 'og:description', content: 'Governance, token, rewards, data licensing and hardware information for the WeatherXM Network Association.' }]
  ],
  appearance: 'force-dark',
  themeConfig: {
    // https://vitepress.dev/reference/default-theme-config
    nav: [
      { text: 'Home', link: '/' },
      { text: 'Learn more', link: '/docs/association' },
      { text: 'On-Chain Stats', link: '/#on-chain-analytics' },
      { text: 'News', link: '/news/' },
    ],
    footer: {
      message: '<a href="/terms-of-use.pdf">Terms of Use</a> | <a href="/privacy-policy.pdf">Privacy Policy</a>',
      copyright: `${new Date().getFullYear()} <span style="color: red;">&hearts;</span> WeatherXM Network Association`,
    },
    search: {
      provider: 'local'
    },
    sidebar: [
      {
        text: 'News & Updates',
        items: [
          { text: 'All Updates', link: '/news/' },
          { text: 'Heading into 2027', link: '/news/2027-license-bridge-and-open-source-grant' },
        ]
      },
      {
        text: 'Association',
        items: [
          { text: 'About', link: '/docs/association' },
          { text: 'Governance', link: '/docs/governance' },
          { text: 'Financials', link: '/docs/association-financials' },
          { text: 'Revenue', link: '/docs/association-revenue' },
        ]
      },
      {
        text: 'Token',
        items: [
          { text: 'Tokenomics', link: '/docs/wxm-token' },
          { text: 'Smart Contracts', link: '/docs/smart-contracts' },
          { text: 'Station Rewards', link: '/docs/station-rewards' },
          { text: 'Reward Claiming', link: '/docs/rewards-claim' },
          { text: 'Live On-Chain Reserves', link: '/docs/association-financials#live-on-chain-reserves' },
        ]
      },
      {
        text: 'Weather Data',
        items: [
          { text: 'Data Access', link: '/docs/data-access' },
          { text: 'Data Licensing', link: '/docs/data-licensing' },
        ]
      },
      {
        text: 'Hardware',
        items: [
          { text: 'Weather Stations', link: '/docs/weather-stations' },
          { text: 'Manufacturers', link: '/docs/manufacturers' },
        ]
      },
      {
        text: 'Legal',
        items: [
          { text: 'Terms of Use', link: '/terms-of-use.pdf' },
          { text: 'Privacy Policy', link: '/privacy-policy.pdf' },
        ]
      }
    ],
    socialLinks: [
      { icon: 'github', link: 'https://github.com/weatherxm-network' },
      { icon: 'discord', link: 'https://weatherxm.com/discord' },
      { icon: {svg: '<svg width="1000" height="1000" viewBox="0 0 1000 1000" fill="none" version="1.1" id="svg3" xmlns="http://www.w3.org/2000/svg" xmlns:svg="http://www.w3.org/2000/svg"> <path d="M 256.7885,152.91734 742.222,155.556 739.76611,745.77422 670.609,747.55827 671.111,528.889 h -0.697 C 662.554,441.677 589.258,373.333 500,373.333 c -89.258,0 -162.554,68.344 -170.414,155.556 h -0.697 l -1.61188,217.78953 -69.20657,-1.02678 z" id="path1" /> <path d="m 128.889,253.333 28.889,97.778 h 24.444 v 395.556 c -12.273,0 -22.222,9.949 -22.222,22.222 v 26.667 h -4.444 c -12.273,0 -22.223,9.949 -22.223,22.222 v 26.666 h 248.889 v -26.666 c 0,-12.273 -9.949,-22.222 -22.222,-22.222 h -4.444 v -26.667 c 0,-12.273 -9.95,-22.222 -22.223,-22.222 l -74.9268,-1.63596 0.19759,-490.58029 z" id="path2" /> <path d="m 675.556,746.667 c -12.26435,0.46074 -22.223,9.949 -22.223,22.222 v 26.667 h -4.444 c -12.273,0 -22.222,9.949 -22.222,22.222 v 26.666 h 248.889 v -26.666 c 0,-12.273 -9.95,-22.222 -22.223,-22.222 h -4.444 v -26.667 c 0,-12.273 -9.949,-22.222 -22.222,-22.222 V 351.111 h 24.444 L 880,253.333 l -140.71888,0.22751 0.1552,490.70669 z" id="path3" /> </svg>'}, link: 'https://farcaster.xyz/weatherxm'}
    ]
  },
  vite: {
    ssr: {
      noExternal: ['pdfjs-dist', '@vue-pdf-viewer/viewer']
    }
  }
})
