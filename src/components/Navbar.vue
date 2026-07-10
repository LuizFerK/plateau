<script setup lang="ts">
import { useRoute, useRouter } from "vue-router";
import { version } from "../../package.json";
import Button from "./Button.vue";

const route = useRoute();
const router = useRouter();

const navItems = [
  {
    path: "/review",
    label: "Review",
    icon: "i-lucide-file-search",
    shortcut: "E",
  },
  {
    path: "/summary",
    label: "Summary",
    icon: "i-lucide-list-checks",
    shortcut: "D",
  },
];

function navigate(path: string) {
  router.push(path);
}
</script>

<template>
  <aside w-64 bg-gray-950 border-r border-gray-800 flex flex-col flex-shrink-0>
    <!-- Logo area -->
    <div
      px-6
      py-5
      flex
      items-center
      justify-between
      mb-6
      border-b
      border-gray-800
    >
      <div flex items-center gap-2>
        <img src="/logo.png" w-8 rounded="[15%]" shadow-lg shadow-violet="500/20" />
        <span text-white font-semibold italic text-xl>Plateau</span>
      </div>
      <span
        px-1
        pt-0.5
        rounded
        bg-gray-800
        text="[10px]"
        text-gray-400
        border
        border-gray-700
        >v{{ version }}</span
      >
    </div>

    <!-- Navigation Middle -->
    <nav px-4 flex-1 flex flex-col gap-1>
      <Button
        v-for="item in navItems"
        :key="item.path"
        :icon="item.icon + ' text-lg'"
        :variant="route.path === item.path ? 'primary' : 'secondary'"
        @click="navigate(item.path)"
        justify-start
        py-3
      >
        {{ item.label }}
        <div flex-1></div>
        <div flex items-center text-gray-600>
          <span text-sm>⌘</span>
          <span text-xs w-9> + {{ item.shortcut }} </span>
        </div>
      </Button>
    </nav>

    <div flex flex-col gap-4 p-7>
      <div flex>
        <span text-xs text-gray-600>Search text</span>
        <div flex-1></div>
        <div flex items-center text-gray-600 gap-2>
          <span text-sm>⌘</span>
          <span text-xs> + F </span>
        </div>
      </div>
      <div flex>
        <span text-xs text-gray-600>Find file</span>
        <div flex-1></div>
        <span text-xs text-gray-600>Ctrl + P</span>
      </div>
      <div flex>
        <span text-xs text-gray-600>Toggle sidebar</span>
        <div flex-1></div>
        <span text-xs text-gray-600>Ctrl + B</span>
      </div>
    </div>

    <!-- Bottom Actions -->
    <div mt-auto p-4 border-t border-gray="800/50" flex flex-col gap-1>
      <Button
        icon="i-lucide-settings text-lg"
        :variant="route.path === '/settings' ? 'primary' : 'secondary'"
        @click="navigate('/settings')"
        justify-start
        w-full
        px-4
        py-3
      >
        Settings
        <div flex-1></div>
        <div flex items-center text-gray-600>
          <span text-sm>⌘</span>
          <span text-xs w-9> + S </span>
        </div>
      </Button>
      <Button
        icon="i-lucide-folder-open text-lg"
        variant="secondary"
        @click="navigate('/')"
        justify-start
        w-full
        px-4
        py-3
        text-nowrap
      >
        Open project
        <div flex-1></div>
        <div flex items-center text-gray-600>
          <span text-sm>⌘</span>
          <span text-xs w-9> + O </span>
        </div>
      </Button>
    </div>
  </aside>
</template>
