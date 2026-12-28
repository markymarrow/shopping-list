<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { csvToItems, itemsToCsv } from '../csv'
import { useItems } from '../composables/useItems'

const router = useRouter()
const { items, addItem, updateItem, removeItem, replaceItems } = useItems()
const importInput = ref(null)
const importError = ref('')

const draft = reactive({
  title: '',
  subtitle: '',
  quantity: 1,
})

function onAdd() {
  const added = addItem(draft)
  if (!added) {
    return
  }
  draft.title = ''
  draft.subtitle = ''
  draft.quantity = 1
}

function onField(id, field, event) {
  updateItem(id, { [field]: event.target.value })
}

function onPurchased(id, event) {
  updateItem(id, { purchased: event.target.checked })
}

function exportCsv() {
  const blob = new Blob([itemsToCsv(items.value)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'shop-items.csv'
  link.click()
  URL.revokeObjectURL(url)
}

function openImport() {
  importError.value = ''
  importInput.value?.click()
}

async function onImport(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) {
    return
  }

  try {
    const imported = csvToItems(await file.text())
    const confirmed = window.confirm(
      `Replace the current list with ${imported.length} imported item${imported.length === 1 ? '' : 's'}?`,
    )
    if (!confirmed) {
      return
    }
    replaceItems(imported)
    importError.value = ''
  } catch (error) {
    importError.value = error instanceof Error ? error.message : 'Could not import CSV.'
  }
}
</script>

<template>
  <div class="screen">
    <header class="title-bar">
      <button type="button" class="title-bar-button" @click="router.push({ name: 'this-week' })">
        Back
      </button>
      <h1>Manage Items</h1>
    </header>

    <main class="manage-pane" :class="{ 'has-error': importError }">
      <form class="add-form" @submit.prevent="onAdd">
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
        <button type="submit" class="primary-button">Add item</button>
      </form>

      <p v-if="items.length === 0" class="empty-state">No items yet.</p>
      <ul v-else class="manage-list">
        <li v-for="item in items" :key="item.id" class="manage-card">
          <label>
            Title
            <input
              :value="item.title"
              type="text"
              @change="onField(item.id, 'title', $event)"
            />
          </label>
          <label>
            Subtitle
            <input
              :value="item.subtitle"
              type="text"
              @change="onField(item.id, 'subtitle', $event)"
            />
          </label>
          <div class="manage-row">
            <label>
              Quantity
              <input
                :value="item.quantity"
                type="number"
                min="0"
                step="1"
                @change="onField(item.id, 'quantity', $event)"
              />
            </label>
            <label class="purchased-toggle">
              <input
                :checked="item.purchased"
                type="checkbox"
                @change="onPurchased(item.id, $event)"
              />
              purchased
            </label>
          </div>
          <button type="button" class="danger-button" @click="removeItem(item.id)">
            Delete
          </button>
        </li>
      </ul>
    </main>

    <footer class="bottom-bar csv-actions">
      <p v-if="importError" class="import-error" role="alert">{{ importError }}</p>
      <button type="button" class="primary-button" @click="exportCsv">Export CSV</button>
      <button type="button" class="reset-button" @click="openImport">Import CSV</button>
      <input
        ref="importInput"
        class="csv-input"
        type="file"
        accept=".csv,text/csv"
        @change="onImport"
      />
    </footer>
  </div>
</template>
