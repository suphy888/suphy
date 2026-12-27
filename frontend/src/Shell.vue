<script setup>
import { onMounted, onUnmounted, ref, watch, computed } from 'vue';
import { ElButton } from 'element-plus';
import { House, Moon, PanelLeftClose, PanelLeftOpen, SlidersHorizontal, Sun, User } from '@lucide/vue';
import { projectIcon } from './icons.js';

// assets/portal/core.js publishes the root projects and the active one; assets/account.js the account label.
const nav = ref(window.suphyNav || { roots: [], active: 'home' });
const account = ref(window.suphyAccount || '登录 / 注册');
const onNav = () => { nav.value = window.suphyNav; };
const onAccount = () => { account.value = window.suphyAccount; };

// Wide screens keep the reader's choice; 721–1120 px always shows the icon rail; 720 px and below a top menu.
const key = 'suphy.shell.compact';
const compactPreference = ref(localStorage.getItem(key) === '1');
watch(compactPreference, value => { try { localStorage.setItem(key, value ? '1' : '0'); } catch {} });
const medium = window.matchMedia('(max-width: 1120px)');
const isMedium = ref(medium.matches);
const onMedium = () => { isMedium.value = medium.matches; };
const compact = computed(() => isMedium.value || compactPreference.value);

// Light/dark switch; assets/theme.js keeps the choice (default light) and applies it before the page paints.
const mode = ref(window.siteColorMode?.get() || 'light');
const onMode = () => { mode.value = window.siteColorMode.get(); };
const toggleMode = () => window.siteColorMode?.set(mode.value === 'dark' ? 'light' : 'dark');

const content = ref(null);
onMounted(() => {
  const main = document.getElementById('portal-main');
  if (main) content.value.append(main);
  window.addEventListener('suphy:nav', onNav);
  window.addEventListener('suphy:account', onAccount);
  window.addEventListener('suphy:color-mode', onMode);
  medium.addEventListener('change', onMedium);
});
onUnmounted(() => {
  window.removeEventListener('suphy:nav', onNav);
  window.removeEventListener('suphy:account', onAccount);
  window.removeEventListener('suphy:color-mode', onMode);
  medium.removeEventListener('change', onMedium);
});
</script>

<template>
  <header class="shell-bar">
    <div class="shell-bar-inner">
      <button type="button" class="shell-brand" data-go="home" aria-label="回到首页 Home" title="首页 Home">
        <span class="shell-logo" aria-hidden="true"><House /></span>
        <span class="shell-brand-text"><span class="shell-brand-name">Super Sophie</span><span class="shell-brand-slogan">Explore Beyond, Win Within</span></span>
      </button>
      <div class="shell-actions">
        <el-button class="shell-mode" aria-label="暗色模式 Dark mode" :aria-pressed="mode === 'dark'" :title="mode === 'dark' ? '切换到浅色 Light' : '切换到暗色 Dark'" @click="toggleMode">
          <component :is="mode === 'dark' ? Sun : Moon" class="shell-icon" aria-hidden="true" /><span class="shell-mode-label">{{ mode === 'dark' ? '浅色' : '暗色' }}</span>
        </el-button>
        <el-button class="shell-account" data-page="account" :title="account + ' · 个人中心'" :aria-current="nav.active === 'account' ? 'page' : undefined"><User class="shell-icon" aria-hidden="true" /><span class="shell-account-label">{{ account }}</span></el-button>
      </div>
    </div>
  </header>
  <div class="shell-layout" :class="{ 'is-compact': compact }">
    <aside class="shell-rail">
      <nav aria-label="主导航 Main navigation">
        <div class="shell-rail-head">
          <p class="shell-caption">学习栏目 <span class="en">Learn</span></p>
          <button type="button" class="shell-rail-toggle" :aria-pressed="compactPreference" :aria-label="compactPreference ? '展开导航' : '收起导航'" :title="compactPreference ? '展开导航' : '收起导航，仅显示图标'" @click="compactPreference = !compactPreference">
            <component :is="compactPreference ? PanelLeftOpen : PanelLeftClose" class="shell-icon" aria-hidden="true" />
          </button>
        </div>
        <button type="button" class="shell-nav-item" data-go="home" title="首页 Home" aria-label="首页 Home" :aria-current="nav.active === 'home' ? 'page' : undefined">
          <House class="shell-icon" aria-hidden="true" /><span class="shell-nav-label">首页<span class="en">Home</span></span>
        </button>
        <button v-for="project in nav.roots" :key="project.id" type="button" class="shell-nav-item" :data-go="'project:' + project.id"
          :title="project.name_zh + ' ' + project.name_en" :aria-label="project.name_zh + ' ' + project.name_en" :aria-current="nav.active === project.id ? 'page' : undefined">
          <component :is="projectIcon(project.icon)" class="shell-icon" aria-hidden="true" /><span class="shell-nav-label">{{ project.name_zh }}<span class="en">{{ project.name_en }}</span></span><img v-if="project.plush" class="shell-nav-plush" :src="'/assets/portal/plush/' + project.plush + '.webp'" alt="" aria-hidden="true" draggable="false">
        </button>
        <button type="button" class="shell-nav-item shell-nav-settings" data-page="settings" title="系统配置 Settings" aria-label="配置 Settings" :aria-current="nav.active === 'settings' ? 'page' : undefined">
          <SlidersHorizontal class="shell-icon" aria-hidden="true" /><span class="shell-nav-label">配置<span class="en">Settings</span></span>
        </button>
      </nav>
    </aside>
    <div ref="content" class="shell-main"></div>
  </div>
</template>
