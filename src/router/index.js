import { createRouter, createWebHistory } from 'vue-router'
import ListView from '../views/ListView.vue'
import ThisWeekView from '../views/ThisWeekView.vue'
import ManageView from '../views/ManageView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'list', component: ListView },
    { path: '/this-week', name: 'this-week', component: ThisWeekView },
    { path: '/items', name: 'items', component: ManageView },
  ],
})

export default router
