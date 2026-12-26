import { ref, watch } from 'vue'

const STORAGE_KEY = 'shop-items'

function createId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID()
  }
  return `item-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function toQuantity(value) {
  const quantity = Number.parseInt(value, 10)
  if (!Number.isFinite(quantity) || quantity < 0) {
    return 0
  }
  return quantity
}

function normalizeItem(item) {
  if (!item || typeof item !== 'object') {
    return null
  }

  const title = typeof item.title === 'string' ? item.title.trim() : ''
  if (!title) {
    return null
  }

  return {
    id: typeof item.id === 'string' && item.id ? item.id : createId(),
    title,
    subtitle: typeof item.subtitle === 'string' ? item.subtitle : '',
    quantity: toQuantity(item.quantity),
    purchased: Boolean(item.purchased),
  }
}

function defaultItems() {
  return [
    {
      id: createId(),
      title: 'Milk',
      subtitle: '2% gallon',
      quantity: 1,
      purchased: false,
    },
    {
      id: createId(),
      title: 'Bread',
      subtitle: 'Whole wheat',
      quantity: 2,
      purchased: false,
    },
    {
      id: createId(),
      title: 'Eggs',
      subtitle: 'Dozen',
      quantity: 1,
      purchased: true,
    },
    {
      id: createId(),
      title: 'Bananas',
      subtitle: 'Organic',
      quantity: 6,
      purchased: true,
    },
    {
      id: createId(),
      title: 'Coffee',
      subtitle: 'Ground',
      quantity: 0,
      purchased: false,
    },
  ]
}

function loadItems() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw == null) {
      const seeded = defaultItems()
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded))
      return seeded
    }

    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      return []
    }

    return parsed.map(normalizeItem).filter(Boolean)
  } catch {
    return []
  }
}

const items = ref(loadItems())

watch(
  items,
  (value) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
  },
  { deep: true },
)

export function useItems() {
  function addItem({ title, subtitle, quantity }) {
    const item = normalizeItem({
      title,
      subtitle,
      quantity,
      purchased: false,
    })
    if (!item) {
      return false
    }
    items.value = [...items.value, item]
    return true
  }

  function updateItem(id, patch) {
    items.value = items.value.map((item) => {
      if (item.id !== id) {
        return item
      }
      return (
        normalizeItem({
          ...item,
          ...patch,
          id: item.id,
        }) ?? item
      )
    })
  }

  function removeItem(id) {
    items.value = items.value.filter((item) => item.id !== id)
  }

  function togglePurchased(id) {
    items.value = items.value.map((item) =>
      item.id === id ? { ...item, purchased: !item.purchased } : item,
    )
  }

  function resetPurchased(id) {
    items.value = items.value.map((item) =>
      item.id === id ? { ...item, purchased: false } : item,
    )
  }

  function setQuantity(id, quantity) {
    updateItem(id, { quantity })
  }

  function reorderItems(fromId, toId) {
    if (!fromId || !toId || fromId === toId) {
      return
    }

    const next = [...items.value]
    const fromIndex = next.findIndex((item) => item.id === fromId)
    const toIndex = next.findIndex((item) => item.id === toId)
    if (fromIndex < 0 || toIndex < 0) {
      return
    }

    const [moved] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, moved)
    items.value = next
  }

  function clearPurchased() {
    items.value = items.value.map((item) =>
      item.purchased ? { ...item, quantity: 0, purchased: false } : item,
    )
  }

  function replaceItems(nextItems) {
    items.value = nextItems.map(normalizeItem).filter(Boolean)
  }

  return {
    items,
    addItem,
    updateItem,
    removeItem,
    togglePurchased,
    resetPurchased,
    setQuantity,
    reorderItems,
    clearPurchased,
    replaceItems,
  }
}
