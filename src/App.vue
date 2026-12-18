<!-- @author AiKiFan -->
<script setup>
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { language, toggleLanguage } from '@/utils/i18n'

function isEditableTarget(target) {
  if (!target || typeof target !== 'object') {
    return false
  }

  const tagName = typeof target.tagName === 'string' ? target.tagName.toLowerCase() : ''
  return tagName === 'input' || tagName === 'textarea' || tagName === 'select' || target.isContentEditable === true
}

const pageKey = computed(() => `page-${language.value}`)

function handleGlobalLanguageShortcut(event) {
  if (typeof window === 'undefined') {
    return
  }

  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
    return
  }

  if (event.key?.toLowerCase() !== 's') {
    return
  }

  if (isEditableTarget(event.target)) {
    return
  }

  const nextLang = toggleLanguage()
  uni.showToast({
    title: nextLang === 'en-US' ? 'Switched to English' : '切换到中文',
    icon: 'none',
  })

}

onMounted(() => {
  if (typeof window === 'undefined') {
    return
  }

  window.addEventListener('keydown', handleGlobalLanguageShortcut)
})

onBeforeUnmount(() => {
  if (typeof window === 'undefined') {
    return
  }

  window.removeEventListener('keydown', handleGlobalLanguageShortcut)
})
</script>

<template>
  <page :key="pageKey" />
</template>

<style lang="scss">
@import './uni.scss';

page {
  background-color: $color-bg-page;
  color: $color-text-primary;
  font-family: $outdoor-font;
  line-height: 1.5;
}

button,
input,
textarea {
  font-family: $outdoor-font;
}

/* #ifdef H5 */
uni-page-head {
  background-color: $color-bg-page !important;
}

uni-page-head .uni-page-head__title {
  color: $color-text-primary !important;
  font-size: 16px !important;
  font-weight: 600 !important;
  letter-spacing: 0;
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    scroll-behavior: auto !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
/* #endif */
</style>
