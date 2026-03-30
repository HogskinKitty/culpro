import DefaultTheme from 'vitepress/theme'
import './style/index.css'
import './style/particle.css'
import mediumZoom from 'medium-zoom'
import { onMounted, h } from 'vue'
import { useData } from 'vitepress'
import RoadMap from './component/RoadMap.vue'
import Mermaid from './component/Mermaid.vue'
import MNavLinks from "./component/MNavLinks.vue"
import HeroParticle from './component/HeroParticle.vue'
import { useSyncCodeGroups } from './components/SyncCodeGroups'
import './style/sync-code-groups.css'
import 'virtual:group-icons.css'

export default {
  extends: DefaultTheme,

  Layout: () => {
    const props: Record<string, any> = {}
    // 获取 frontmatter
    const { frontmatter } = useData()

    // 只在首页 hero 布局时显示粒子效果
    const slots = frontmatter.value?.layout === 'home'
      ? { 'home-hero-image': () => h(HeroParticle) }
      : {}

    /* 添加自定义 class */
    if (frontmatter.value?.layoutClass) {
      props.class = frontmatter.value.layoutClass
    }

    return h(DefaultTheme.Layout, props, slots)
  },

  enhanceApp({ app }) {
    // 注册自定义全局路书组件
    app.component('RoadMap', RoadMap)
    app.component('Mermaid', Mermaid)
    app.component('MNavLinks', MNavLinks)
  },

  setup() {
    /**
     * 初始化图片缩放功能
     */
    const initZoom = () => {
      mediumZoom('.main img', { background: 'var(--vp-c-bg)' })
    }

    // 初始化
    onMounted(() => {
      initZoom()
    })

    useSyncCodeGroups()
  }
}
