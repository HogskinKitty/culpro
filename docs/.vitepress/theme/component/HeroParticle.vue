<script setup lang="ts">
import { computed } from 'vue'
import { useData } from 'vitepress'
import ParticleCanvas from './ParticleCanvas.vue'

const { isDark } = useData()

const particleColor = computed(() => isDark.value ? '#c76dd1' : '#da7756')
const invert = computed(() => isDark.value)
</script>

<template>
  <div class="hero-particle">
    <ParticleCanvas
      :width="380"
      :height="380"
      :particle-color="particleColor"
      :invert="invert"
      :particle-size="2.2"
      :particle-spacing="3"
      shape="image"
      image-src="/logo.png"
    />
  </div>
</template>

<style scoped>
.hero-particle {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 380px;
  height: 380px;
  pointer-events: auto;
  z-index: 10;
}

@media (max-width: 960px) {
  .hero-particle {
    position: relative;
    top: auto;
    left: auto;
    transform: none;
    margin: 2rem auto 0;
    width: 280px;
    height: 280px;
  }
}

@media (max-width: 640px) {
  .hero-particle {
    width: 200px;
    height: 200px;
  }
}
</style>
