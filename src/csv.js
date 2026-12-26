const HEADERS = ['title', 'subtitle', 'quantity', 'purchased']

function escapeCsv(value) {
  const text = String(value ?? '')
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let inQuotes = false

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    const next = text[i + 1]

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"'
        i += 1
      } else if (char === '"') {
        inQuotes = false
      } else {
        field += char
      }
      continue
    }

    if (char === '"') {
      inQuotes = true
    } else if (char === ',') {
      row.push(field)
      field = ''
    } else if (char === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (char !== '\r') {
      field += char
    }
  }

  if (inQuotes) {
    throw new Error('CSV has an unclosed quote.')
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }

  return rows.filter((entry) => entry.some((value) => value.trim() !== ''))
}

function parsePurchased(value) {
  const text = String(value ?? '')
    .trim()
    .toLowerCase()
  return text === 'true' || text === '1' || text === 'yes'
}

export function itemsToCsv(items) {
  const lines = [HEADERS.join(',')]
  for (const item of items) {
    lines.push(
      [
        escapeCsv(item.title),
        escapeCsv(item.subtitle),
        escapeCsv(item.quantity),
        escapeCsv(item.purchased ? 'true' : 'false'),
      ].join(','),
    )
  }
  return `${lines.join('\n')}\n`
}

export function csvToItems(text) {
  const rows = parseCsv(text.replace(/^\uFEFF/, ''))
  if (rows.length === 0) {
    throw new Error('CSV is empty.')
  }

  const header = rows[0].map((value) => value.trim().toLowerCase())
  const indexes = Object.fromEntries(HEADERS.map((name) => [name, header.indexOf(name)]))
  if (HEADERS.some((name) => indexes[name] < 0)) {
    throw new Error('CSV must include title, subtitle, quantity, and purchased columns.')
  }

  return rows.slice(1).map((row, index) => {
    const title = (row[indexes.title] ?? '').trim()
    if (!title) {
      throw new Error(`Row ${index + 2} is missing a title.`)
    }

    return {
      title,
      subtitle: row[indexes.subtitle] ?? '',
      quantity: row[indexes.quantity] ?? 0,
      purchased: parsePurchased(row[indexes.purchased]),
    }
  })
}
