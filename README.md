# Shop

Vue 3 PWA shopping list. Items are stored in `localStorage`.

## Run

This project needs Node.js 20.19+ or 22.12+. If `node -v` still reports an older nvm version, use the system Node:

```bash
export PATH="/usr/bin:$PATH"
npm install
npm run dev
```

**This Week** is the first screen and shows items with quantity greater than 0.\
The **Show Purchased** / **Hide Purchased** button at the bottom includes or hides purchased items in this view.

Marking an item as purchased is a swipe left on mobile, this has a 3 second delay before activation where one can undo with a second swipe left.

 **Full List** is the second screen, where every item can be edited, reordered, have its quantity changed, or have its purchased flag reset.\
**Clear Purchased** sets quantity to 0 and clears the purchased flag for purchased items.

**Manage Items** is the third screen, where items can be added, edited, deleted, or imported and exported as CSV.
