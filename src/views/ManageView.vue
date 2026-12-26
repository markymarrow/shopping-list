<script setup>
import { reactive } from 'vue'
import { useRouter } from 'vue-router'
import { useItems } from '../composables/useItems'

const router = useRouter()
const { items, addItem, updateItem, removeItem } = useItems()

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
</script>

<template>
  <div class="screen">
    <header class="title-bar">
      <button type="button" class="title-bar-button" @click="router.push({ name: 'this-week' })">
        Back
      </button>
      <h1>Items</h1>
    </header>

    <main class="manage-pane">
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
  </div>
</template>
