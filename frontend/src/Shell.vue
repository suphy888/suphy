<script setup>
import { onMounted, onUnmounted, ref, watch, computed } from 'vue';
import { ElButton } from 'element-plus';
import { ChevronRight, House, Moon, PanelLeftClose, PanelLeftOpen, SlidersHorizontal, Sun, User } from '@lucide/vue';
import { projectIcon } from './icons.js';

// assets/portal/core.js publishes the navigation tree; assets/account.js publishes the account label.
const nav = ref(window.suphyNav || { roots: [], active: 'home' });
const account = ref(window.suphyAccount || '登录 / 注册');
const onNav = () => { nav.value = window.suphyNav; };
const onAccount = () => { account.value = window.suphyAccount; };

const settingsItem = { id: 'settings', page: 'settings' };
const navItems = computed(() => [
  ...nav.value.roots.filter(project => project.id !== 'games'),
  settingsItem,
  ...nav.value.roots.filter(project => project.id === 'games')
]);
const expanded = ref(new Set());
watch(() => nav.value.active, active => {
  if (nav.value.roots.some(project => project.id === active && project.children?.length)) expanded.value.add(active);
}, { immediate: true });
function toggleSection(id) {
  if (expanded.value.has(id)) expanded.value.delete(id);
  else expanded.value.add(id);
}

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
          <span class="shell-nav-symbol" aria-hidden="true"><House class="shell-icon" /></span><span class="shell-nav-label">首页<span class="en">Home</span></span>
        </button>
        <div v-for="project in navItems" :key="project.page || 'project:' + project.id" class="shell-nav-group">
          <div class="shell-nav-row">
            <button v-if="project.page === 'settings'" type="button" class="shell-nav-item shell-nav-settings" data-page="settings"
              title="系统配置 Settings" aria-label="配置 Settings" :aria-current="nav.active === 'settings' ? 'page' : undefined">
              <span class="shell-nav-symbol" aria-hidden="true"><SlidersHorizontal class="shell-icon" /></span>
              <span class="shell-nav-label">配置<span class="en">Settings</span></span>
            </button>
            <button v-else type="button" class="shell-nav-item" :class="{ 'is-active': nav.active === project.id }"
              :data-go="'project:' + project.id"
              :title="project.name_zh + ' ' + project.name_en" :aria-label="project.name_zh + ' ' + project.name_en"
              :aria-current="nav.projectId === project.id ? 'page' : undefined">
              <img v-if="project.plush" class="shell-nav-plush" :src="'/assets/portal/plush/' + project.plush + '.webp'" alt="" draggable="false">
              <span v-else class="shell-nav-symbol" aria-hidden="true"><component :is="projectIcon(project.icon)" class="shell-icon" /></span>
              <span class="shell-nav-label">{{ project.name_zh }}<span class="en">{{ project.name_en }}</span></span>
            </button>
            <button v-if="project.children?.length" type="button" class="shell-nav-expand"
              :aria-controls="'shell-children-' + project.id" :aria-expanded="expanded.has(project.id)"
              :aria-label="(expanded.has(project.id) ? '收起' : '展开') + project.name_zh + '二级菜单'"
              @click="toggleSection(project.id)">
              <ChevronRight class="shell-icon" aria-hidden="true" />
            </button>
          </div>
          <div v-if="project.children?.length" v-show="expanded.has(project.id)" :id="'shell-children-' + project.id" class="shell-nav-children">
            <button v-for="child in project.children" :key="child.id" type="button" class="shell-nav-item"
              :data-page="child.page" :data-go="child.page ? undefined : 'project:' + child.id"
              :title="child.name_zh + ' ' + child.name_en" :aria-label="child.name_zh + ' ' + child.name_en"
              :aria-current="nav.projectId === child.id ? 'page' : undefined">
              <img v-if="child.plush" class="shell-nav-plush" :src="'/assets/portal/plush/' + child.plush + '.webp'" alt="" draggable="false">
              <component v-else :is="projectIcon(child.icon)" class="shell-icon" aria-hidden="true" />
              <span class="shell-nav-label">{{ child.name_zh }}<span class="en">{{ child.name_en }}</span></span>
            </button>
          </div>
        </div>
      </nav>
    </aside>
    <div ref="content" class="shell-main"></div>
  </div>
</template>
