<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useItems } from '../composables/useItems'

const SWIPE_THRESHOLD = 64
const HIDE_DELAY_MS = 3000

const router = useRouter()
const { items, updateItem } = useItems()
const showPurchased = ref(false)
const pendingHideIds = ref(new Set())
const swipeOffsets = ref({})
const hideTimers = new Map()
const lastPointerType = ref('mouse')
const swipeState = {
  id: null,
  startX: 0,
  startY: 0,
  tracking: false,
  swiping: false,
}

const visibleItems = computed(() =>
  items.value.filter((item) => {
    if (item.quantity <= 0) {
      return false
    }
    if (pendingHideIds.value.has(item.id)) {
      return true
    }
    return showPurchased.value || !item.purchased
  }),
)

function isTouchPointer(pointerType) {
  return pointerType === 'touch' || pointerType === 'pen'
}

function clearHideTimer(id) {
  const timer = hideTimers.get(id)
  if (timer) {
    clearTimeout(timer)
    hideTimers.delete(id)
  }
}

function markPurchasedWithDelay(id) {
  updateItem(id, { purchased: true })
  const nextPending = new Set(pendingHideIds.value)
  nextPending.add(id)
  pendingHideIds.value = nextPending
  clearHideTimer(id)
  hideTimers.set(
    id,
    setTimeout(() => {
      const remaining = new Set(pendingHideIds.value)
      remaining.delete(id)
      pendingHideIds.value = remaining
      hideTimers.delete(id)
    }, HIDE_DELAY_MS),
  )
}

function unmarkPurchased(id) {
  clearHideTimer(id)
  const remaining = new Set(pendingHideIds.value)
  remaining.delete(id)
  pendingHideIds.value = remaining
  updateItem(id, { purchased: false })
}

function onRowClick(event, id) {
  if (event.detail !== 0 && isTouchPointer(lastPointerType.value)) {
    return
  }

  const item = items.value.find((entry) => entry.id === id)
  if (!item) {
    return
  }

  if (item.purchased) {
    unmarkPurchased(id)
    return
  }

  markPurchasedWithDelay(id)
}

function onPointerDown(event, item) {
  lastPointerType.value = event.pointerType || 'mouse'
  if (!isTouchPointer(event.pointerType)) {
    return
  }
  swipeState.id = item.id
  swipeState.startX = event.clientX
  swipeState.startY = event.clientY
  swipeState.tracking = true
  swipeState.swiping = false
  event.currentTarget.setPointerCapture(event.pointerId)
}

function onPointerMove(event) {
  if (!swipeState.tracking || swipeState.id == null) {
    return
  }

  const dx = event.clientX - swipeState.startX
  const dy = event.clientY - swipeState.startY

  if (!swipeState.swiping) {
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
      swipeState.tracking = false
      swipeOffsets.value = { ...swipeOffsets.value, [swipeState.id]: 0 }
      return
    }
    if (dx > -12) {
      return
    }
    swipeState.swiping = true
  }

  event.preventDefault()
  swipeOffsets.value = {
    ...swipeOffsets.value,
    [swipeState.id]: Math.min(0, dx),
  }
}

function onPointerUp() {
  if (!swipeState.tracking || swipeState.id == null) {
    swipeState.tracking = false
    swipeState.swiping = false
    return
  }

  const id = swipeState.id
  const offset = swipeOffsets.value[id] ?? 0
  swipeOffsets.value = { ...swipeOffsets.value, [id]: 0 }
  swipeState.tracking = false
  swipeState.swiping = false
  swipeState.id = null

  if (offset <= -SWIPE_THRESHOLD) {
    const item = items.value.find((entry) => entry.id === id)
    if (!item) {
      return
    }
    if (item.purchased) {
      unmarkPurchased(id)
      return
    }
    markPurchasedWithDelay(id)
  }
}

onBeforeUnmount(() => {
  for (const timer of hideTimers.values()) {
    clearTimeout(timer)
  }
  hideTimers.clear()
})
</script>

<template>
  <div class="screen">
    <header class="title-bar">
      <span class="title-bar-brand">Shop</span>
      <h1>This Week</h1>
      <button type="button" class="title-bar-button" @click="router.push({ name: 'this-week' })">
        Full List
      </button>
    </header>

    <main class="list-pane">
      <p v-if="visibleItems.length === 0" class="empty-state">
        No items to show.
      </p>
      <ul v-else class="item-list">
        <li v-for="item in visibleItems" :key="item.id">
          <button
            type="button"
            class="item-row"
            :class="{
              purchased: item.purchased,
              pending: pendingHideIds.has(item.id),
            }"
            :style="{ transform: `translateX(${swipeOffsets[item.id] || 0}px)` }"
            @click="onRowClick($event, item.id)"
            @pointerdown="onPointerDown($event, item)"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="onPointerUp"
          >
            <span class="item-copy">
              <span class="item-title">{{ item.title }}</span>
              <span class="item-subtitle">{{ item.subtitle }}</span>
            </span>
            <span class="item-qty">{{ item.quantity }}</span>
          </button>
        </li>
      </ul>
    </main>

    <footer class="bottom-bar">
      <button
        type="button"
        class="primary-button toggle-purchased"
        @click="showPurchased = !showPurchased"
      >
        {{ showPurchased ? 'Hide Purchased' : 'Show Purchased' }}
      </button>
    </footer>
  </div>
</template>
