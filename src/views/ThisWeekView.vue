<script setup>
import { onBeforeUnmount, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useItems } from '../composables/useItems'

const SWIPE_THRESHOLD = 64
const ROW_GAP = 8 // matches the .week-list gap in style.css
const MIN_SCROLL_SPEED = 120 // px per second
const MAX_SCROLL_SPEED = 900

const router = useRouter()
const { items, setQuantity, resetPurchased, reorderItems, clearPurchased, updateItem } =
  useItems()
const listEl = ref(null)
const headerEl = ref(null)
const footerEl = ref(null)
const draggingId = ref(null)
const drag = reactive({
  pointerId: null,
  startX: 0,
  startY: 0,
  clientX: 0,
  clientY: 0,
  dx: 0,
  dy: 0,
  fromIndex: 0,
  toIndex: 0,
  rowSpace: 0,
  slotEnds: [],
  startClientY: 0,
  rowTop: 0,
  rowHeight: 0,
  viewTop: 0,
  viewBottom: 0,
  pageHeight: 0,
})
let scrollFrame = 0
let lastFrameTime = null
let scrollCarry = 0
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

// The list keeps its order during a drag and rows only move by transform.
// Reordering mid-drag would move the handle in the DOM and lose pointer capture.
function onPointerDown(event, id) {
  if (draggingId.value || event.button !== 0) {
    return
  }

  const rows = [...listEl.value.children].map((row) => row.getBoundingClientRect())
  const index = items.value.findIndex((item) => item.id === id)
  drag.pointerId = event.pointerId
  drag.startX = event.clientX
  drag.startY = event.clientY + window.scrollY
  drag.clientX = event.clientX
  drag.clientY = event.clientY
  drag.fromIndex = index
  drag.toIndex = index
  drag.dx = 0
  drag.dy = 0
  drag.rowSpace = rows[index].height + ROW_GAP
  drag.slotEnds = rows.map((rect) => rect.bottom + window.scrollY + ROW_GAP / 2)
  drag.startClientY = event.clientY
  drag.rowTop = rows[index].top
  drag.rowHeight = rows[index].height
  drag.viewTop = headerEl.value.getBoundingClientRect().bottom
  drag.viewBottom = footerEl.value.getBoundingClientRect().top
  // Measured now because the lifted row can stretch the page past its real end.
  drag.pageHeight = document.documentElement.scrollHeight
  draggingId.value = id
  event.currentTarget.setPointerCapture(event.pointerId)
  window.addEventListener('scroll', updateDrag, { passive: true })
  lastFrameTime = null
  scrollCarry = 0
  scrollFrame = requestAnimationFrame(autoScroll)
}

// Scrolls while the lifted row overlaps a bar, faster the further it overlaps.
function autoScroll(time) {
  const elapsed = lastFrameTime == null ? 0 : Math.min(time - lastFrameTime, 50)
  lastFrameTime = time
  scrollFrame = requestAnimationFrame(autoScroll)

  const moved = drag.clientY - drag.startClientY
  const top = drag.rowTop + moved
  const above = drag.viewTop - top
  const below = top + drag.rowHeight - drag.viewBottom
  let overlap = 0
  if (moved < 0 && above > 0) {
    overlap = -above
  } else if (moved > 0 && below > 0) {
    overlap = below
  }
  if (overlap === 0) {
    scrollCarry = 0
    return
  }

  const strength = Math.min(Math.abs(overlap) / drag.rowHeight, 1)
  const speed = MIN_SCROLL_SPEED + (MAX_SCROLL_SPEED - MIN_SCROLL_SPEED) * strength
  scrollCarry += (Math.sign(overlap) * speed * elapsed) / 1000
  const step = Math.trunc(scrollCarry)
  scrollCarry -= step

  const maxScroll = Math.max(0, drag.pageHeight - window.innerHeight)
  const target = Math.min(Math.max(window.scrollY + step, 0), maxScroll)
  if (step !== 0 && target !== window.scrollY) {
    window.scrollTo(window.scrollX, target)
    updateDrag()
  }
}

function onPointerMove(event) {
  if (!draggingId.value || event.pointerId !== drag.pointerId) {
    return
  }
  drag.clientX = event.clientX
  drag.clientY = event.clientY
  updateDrag()
}

function updateDrag() {
  const pageY = drag.clientY + window.scrollY
  drag.dx = drag.clientX - drag.startX
  drag.dy = pageY - drag.startY
  // Over a bar, aim for the nearest visible row rather than one hidden behind it.
  const visibleY = Math.min(Math.max(drag.clientY, drag.viewTop), drag.viewBottom)
  const slot = drag.slotEnds.findIndex((end) => visibleY + window.scrollY < end)
  drag.toIndex = slot < 0 ? drag.slotEnds.length - 1 : slot
}

function onPointerUp(event) {
  if (!draggingId.value || event.pointerId !== drag.pointerId) {
    return
  }
  const fromId = draggingId.value
  const toId = items.value[drag.toIndex]?.id
  endDrag()
  reorderItems(fromId, toId)
}

function onPointerCancel(event) {
  if (event.pointerId === drag.pointerId) {
    endDrag()
  }
}

function endDrag() {
  draggingId.value = null
  drag.pointerId = null
  cancelAnimationFrame(scrollFrame)
  window.removeEventListener('scroll', updateDrag)
}

onBeforeUnmount(endDrag)

function rowStyle(index) {
  if (!draggingId.value) {
    return undefined
  }
  const { fromIndex, toIndex, rowSpace, dx, dy } = drag
  if (index === fromIndex) {
    return { transform: `translate(${dx}px, ${dy}px)` }
  }
  if (index > fromIndex && index <= toIndex) {
    return { transform: `translateY(${-rowSpace}px)` }
  }
  if (index < fromIndex && index >= toIndex) {
    return { transform: `translateY(${rowSpace}px)` }
  }
  return undefined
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
    <header ref="headerEl" class="title-bar">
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
      <ul v-else ref="listEl" class="week-list" :class="{ reordering: draggingId }">
        <li
          v-for="(item, index) in items"
          :key="item.id"
          class="week-row"
          :class="{ dragging: draggingId === item.id, purchased: item.purchased }"
          :style="rowStyle(index)"
          :data-item-id="item.id"
        >
          <button
            type="button"
            class="drag-handle"
            aria-label="Drag to reorder"
            @pointerdown="onPointerDown($event, item.id)"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="onPointerCancel"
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

    <footer ref="footerEl" class="bottom-bar">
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
