const amountAtEnd = /(?:^|\s)\$?\s*(\d{1,3}(?:,\d{3})+\.\d{2}|\d+\.\d{2})\s*\*?$/
const printedAmount = /(?:^|\s)-?\$\s*(\d{1,3}(?:,\d{3})+\.\d{2}|\d+\.\d{2})(?![\d.])/
const discountLabel = /^(?:\d+(?:\.\d+)?%\s+off\b|discount\b)/i
const taxRate = /\((\d{1,3}(?:\.\d{1,2})?)%\)/
const subtotalLabel = /^(?:sub\s*total|net sales|food subtotal)\b/i
const taxLabel = /^(?:[a-z ]*\btax(?:es)?|[a-z ]*\btransit(?=\s*\(\d))\b/i
const tipLabel = /^(?:actual\s+tip|tip|gratuity|auto(?:matic)?\s+gratuity)\s*:?$/i
const ignoredLabel = /^(?:total\b|grand total\b|amount\b|balance\b|payment\b|change\b|cash(?:\b|\s+app)|credit\b|debit\b|visa\b|mastercard\b|amex\b|discount\b|service charge\b|surcharge\b|fee\b|order\b|date\b|check\b|table\b|server\b|receipt\b|refund\b|rounding\b|approved\b|paid\b|tip\b|gratuity\b|auto(?:matic)?\s+gratuity\b|\d{1,3}%)/i

function readAmount(value) {
  const [whole, fraction] = value.replaceAll(',', '').split('.')
  return Number(whole) * 100 + Number(fraction)
}

export function parseReceipt(text) {
  const items = []
  const taxes = []
  const tips = []
  const discounts = []
  let totalCents = null
  let subtotalCents = null
  let itemsEnded = false
  let pendingQuantity = null
  let suggestedTipSection = false

  for (const line of text.split(/\r?\n/)) {
    const rawRow = line.trim().replace(/\s+/g, ' ')
    if (!rawRow) continue

    const quantityLine = !itemsEnded && rawRow.match(/^(\d{1,3})\s*@\s*\$?\s*(\d+\.\d{2})$/)
    if (quantityLine) {
      pendingQuantity = { count: Number(quantityLine[1]), unitCents: readAmount(quantityLine[2]) }
      continue
    }

    const quantity = pendingQuantity
    pendingQuantity = null

    // Some receipts print a SKU before the name and a tax code after the price.
    const codedItem = !itemsEnded && rawRow.match(/^\d{4,} (.+ \$?\d[\d,]*\.\d{2}) [A-Z]$/)
    const row = codedItem ? codedItem[1] : rawRow
    if (/\b(?:suggested|recommended|tip guide|tip options|tip suggestions)\b/i.test(row)) {
      suggestedTipSection = true
      itemsEnded = true
      continue
    }

    const match = row.match(amountAtEnd) ?? row.match(printedAmount)
    const rawLabel = match ? row.slice(0, match.index).trim() : row
    const label = rawLabel.replace(/[-:]$/, '').trim()
    if (!label || label.endsWith('(')) continue
    const cents = match ? readAmount(match[1]) : null
    if (cents !== null && !Number.isSafeInteger(cents)) continue

    if (cents === null && !(itemsEnded && taxLabel.test(label) && taxRate.test(label))) continue

    if (subtotalLabel.test(label)) {
      subtotalCents = cents
      itemsEnded = true
    } else if (taxLabel.test(label)) {
      const rate = label.match(taxRate)?.[1]
      taxes.push({ label, cents, rate })
      itemsEnded = true
    } else if (tipLabel.test(label)) {
      if (!suggestedTipSection || /^actual\s+tip$/i.test(label)) tips.push(cents)
      itemsEnded = true
    } else if (/^(?:grand\s+)?total\b|^amount due\b/i.test(label)) {
      totalCents ??= cents
      itemsEnded = true
    } else if (!itemsEnded && discountLabel.test(label)) {
      if (items.length > 0) discounts.push({ itemIndex: items.length - 1, cents })
    } else if (!itemsEnded && !ignoredLabel.test(label) && !rawLabel.endsWith('-')
      && !match[0].includes('-') && /[a-z]/i.test(label)) {
      const count = quantity && quantity.count > 1 && quantity.count * quantity.unitCents === cents
        ? quantity.count
        : 1
      items.push({ name: label, cents, count })
    }
  }

  const warnings = []
  const grossSubtotal = items.reduce((sum, item) => sum + item.cents, 0)
  const discountedItems = items.map((item) => ({ ...item }))
  for (const { itemIndex, cents } of discounts) discountedItems[itemIndex].cents -= cents

  if (discounts.length > 0) {
    const netSubtotal = discountedItems.reduce((sum, item) => sum + item.cents, 0)
    if (netSubtotal === subtotalCents && discountedItems.every((item) => item.cents >= 0)) {
      items.splice(0, items.length, ...discountedItems)
    } else {
      warnings.push('Verify the discounts and adjust the affected item prices before splitting.')
    }
  }

  const totalTax = taxes.filter(({ label }) => /^total\s+tax/i.test(label))
  const taxRows = totalTax.length > 0 ? totalTax : taxes
  const tipCents = tips.length === 1 ? tips[0] : null
  let taxCents = null

  if (taxRows.length > 0 && totalTax.length < 2) {
    if (taxRows.every((tax) => tax.cents !== null)) {
      taxCents = taxRows.reduce((sum, tax) => sum + tax.cents, 0)
    } else if (subtotalCents !== null && totalCents !== null && tips.length < 2
      && taxRows.every((tax) => tax.cents !== null || tax.rate !== undefined)) {
      const recoveredTax = taxRows.reduce((sum, tax) => {
        if (tax.cents !== null) return sum + tax.cents
        const rate = readAmount(Number(tax.rate).toFixed(2))
        return sum + Number((BigInt(subtotalCents) * BigInt(rate) + 5000n) / 10000n)
      }, 0)
      if (subtotalCents + recoveredTax + (tipCents ?? 0) === totalCents) {
        taxCents = recoveredTax
        warnings.push('Some tax amounts were recovered from printed rates. Verify the tax before applying.')
      }
    }
  }

  const itemSum = discounts.length ? items.reduce((sum, item) => sum + item.cents, 0) : grossSubtotal
  if (subtotalCents === null) warnings.push('No printed subtotal was found. Compare the items with your receipt.')
  else if (itemSum !== subtotalCents) warnings.push('The items do not match the printed subtotal. Check for missing items, discounts, or recognition errors.')
  if (taxCents === null) warnings.push('Review the tax on your receipt and enter it manually if needed.')
  if (tips.length !== 1) warnings.push('Enter the actual tip. Suggested tips are not imported.')

  const individualItems = items.flatMap(({ name, cents, count }) => {
    const unitCents = Math.floor(cents / count)
    const remainder = cents % count
    return Array.from({ length: count }, (_, index) => ({
      name,
      cents: unitCents + (index < remainder ? 1 : 0),
    }))
  })

  return { items: individualItems, taxCents, tipCents, warnings }
}