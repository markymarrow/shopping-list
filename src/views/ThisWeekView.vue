<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useItems } from '../composables/useItems'

const SWIPE_THRESHOLD = 64

const router = useRouter()
const { items, setQuantity, resetPurchased, reorderItems, clearPurchased, updateItem } =
  useItems()
const draggingId = ref(null)
const editingId = ref(null)
const swipeOffsets = ref({})
const swipeState = {
  id: null,
  startX: 0,
  startY: 0,
  tracking: false,
  swiping: false,
}
const draft = reactive({
  title: '',
  subtitle: '',
  quantity: 0,
  purchased: false,
})

function changeQuantity(item, delta) {
  setQuantity(item.id, item.quantity + delta)
}

function onQuantityInput(item, event) {
  setQuantity(item.id, event.target.value)
}

function onPointerDown(event, id) {
  draggingId.value = id
  event.currentTarget.setPointerCapture(event.pointerId)
}

function onPointerMove(event) {
  if (!draggingId.value) {
    return
  }

  const target = document.elementFromPoint(event.clientX, event.clientY)
  const row = target?.closest('[data-item-id]')
  const overId = row?.dataset.itemId
  if (overId && overId !== draggingId.value) {
    reorderItems(draggingId.value, overId)
  }
}

function onPointerUp() {
  draggingId.value = null
}

function startEdit(item) {
  editingId.value = item.id
  draft.title = item.title
  draft.subtitle = item.subtitle
  draft.quantity = item.quantity
  draft.purchased = item.purchased
}

function cancelEdit() {
  editingId.value = null
}

function saveEdit() {
  if (!editingId.value) {
    return
  }
  updateItem(editingId.value, {
    title: draft.title,
    subtitle: draft.subtitle,
    quantity: draft.quantity,
    purchased: draft.purchased,
  })
  editingId.value = null
}

function onSwipeDown(event, item) {
  swipeState.id = item.id
  swipeState.startX = event.clientX
  swipeState.startY = event.clientY
  swipeState.tracking = true
  swipeState.swiping = false
  event.currentTarget.setPointerCapture(event.pointerId)
}

function onSwipeMove(event) {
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
    if (Math.abs(dx) < 12) {
      return
    }
    swipeState.swiping = true
  }

  event.preventDefault()
  swipeOffsets.value = {
    ...swipeOffsets.value,
    [swipeState.id]: dx,
  }
}

function onSwipeUp(item) {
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

  if (Math.abs(offset) >= SWIPE_THRESHOLD) {
    startEdit(item)
  }
}
</script>

<template>
  <div class="screen">
    <header class="title-bar">
      <button type="button" class="title-bar-button" @click="router.push({ name: 'list' })">
        Back
      </button>
      <h1>Full List</h1>
      <button type="button" class="title-bar-button" @click="router.push({ name: 'items' })">
        Manage
      </button>
    </header>

    <main class="week-pane">
      <p v-if="items.length === 0" class="empty-state">No items yet.</p>
      <ul v-else class="week-list">
        <li
          v-for="item in items"
          :key="item.id"
          class="week-row"
          :class="{ dragging: draggingId === item.id, purchased: item.purchased }"
          :data-item-id="item.id"
        >
          <button
            type="button"
            class="drag-handle"
            aria-label="Drag to reorder"
            @pointerdown="onPointerDown($event, item.id)"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="onPointerUp"
          >
            ⋮⋮
          </button>
          <span
            class="item-copy swipe-edit"
            :style="{ transform: `translateX(${swipeOffsets[item.id] || 0}px)` }"
            @dblclick="startEdit(item)"
            @pointerdown="onSwipeDown($event, item)"
            @pointermove="onSwipeMove"
            @pointerup="onSwipeUp(item)"
            @pointercancel="onSwipeUp(item)"
          >
            <span class="item-title">{{ item.title }}</span>
            <span class="item-subtitle">{{ item.subtitle }}</span>
          </span>
          <span class="qty-controls">
            <button type="button" class="qty-button" @click="changeQuantity(item, -1)">−</button>
            <input
              class="qty-input"
              type="number"
              min="0"
              step="1"
              :value="item.quantity"
              @change="onQuantityInput(item, $event)"
            />
            <button type="button" class="qty-button" @click="changeQuantity(item, 1)">+</button>
          </span>
          <button
            type="button"
            class="reset-button"
            :disabled="!item.purchased"
            @click="resetPurchased(item.id)"
          >
            Reset
          </button>
        </li>
      </ul>
    </main>

    <footer class="bottom-bar">
      <button type="button" class="primary-button clear-purchased" @click="clearPurchased">
        Clear Purchased
      </button>
    </footer>

    <div v-if="editingId" class="edit-overlay" @click.self="cancelEdit">
      <form class="edit-sheet" @submit.prevent="saveEdit">
        <h2>Edit item</h2>
        <label>
          Title
          <input v-model="draft.title" type="text" required autocomplete="off" />
        </label>
        <label>
          Subtitle
          <input v-model="draft.subtitle" type="text" autocomplete="off" />
        </label>
        <label>
          Quantity
          <input v-model.number="draft.quantity" type="number" min="0" step="1" />
        </label>
        <label class="purchased-toggle">
          <input v-model="draft.purchased" type="checkbox" />
          purchased
        </label>
        <div class="edit-actions">
          <button type="button" class="reset-button" @click="cancelEdit">Cancel</button>
          <button type="submit" class="primary-button">Save</button>
        </div>
      </form>
    </div>
  </div>
</template>
