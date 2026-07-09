import { createRouter, createWebHistory } from "vue-router"
import Start from "./pages/Start.vue"
import Review from "./pages/Review.vue"
import Summary from "./pages/Summary.vue"
import Search from "./pages/Search.vue"
import Settings from "./pages/Settings.vue"

const routes = [
  { path: "/", component: Start },
  { path: "/review", component: Review },
  { path: "/summary", component: Summary },
  { path: "/search", component: Search },
  { path: "/settings", component: Settings },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
})
