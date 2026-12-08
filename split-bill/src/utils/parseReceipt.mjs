const amountAtEnd = /(?:^|\s)\$?\s*(\d{1,3}(?:,\d{3})+\.\d{2}|\d+\.\d{2})\s*\*?$/
const subtotalLabel = /^(?:sub\s*total|net sales|food subtotal)\b/i
const taxLabel = /^(?:(?:sales|state|local|total) )?tax(?:es)?\b/i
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
  let subtotalCents = null
  let itemsEnded = false
  let suggestedTipSection = false

  for (const line of text.split(/\r?\n/)) {
    const row = line.trim().replace(/\s+/g, ' ')
    if (/\b(?:suggested|recommended|tip guide|tip options|tip suggestions)\b/i.test(row)) {
      suggestedTipSection = true
      itemsEnded = true
      continue
    }

    const match = row.match(amountAtEnd)
    if (!match || match.index === 0) continue
    const label = row.slice(0, match.index).trim().replace(/:$/, '')
    if (label.endsWith('-') || label.endsWith('(')) continue
    const cents = readAmount(match[1])
    if (!Number.isSafeInteger(cents)) continue

    if (subtotalLabel.test(label)) {
      subtotalCents = cents
      itemsEnded = true
    } else if (taxLabel.test(label)) {
      taxes.push({ label, cents })
      itemsEnded = true
    } else if (tipLabel.test(label)) {
      if (!suggestedTipSection || /^actual\s+tip$/i.test(label)) tips.push(cents)
      itemsEnded = true
    } else if (/^(?:grand\s+)?total\b|^amount due\b/i.test(label)) {
      itemsEnded = true
    } else if (!itemsEnded && !ignoredLabel.test(label) && /[a-z]/i.test(label)) {
      items.push({ name: label, cents })
    }
  }

  const totalTax = taxes.filter(({ label }) => /^total\s+tax/i.test(label))
  const taxCents = totalTax.length === 1
    ? totalTax[0].cents
    : totalTax.length > 1 || taxes.length === 0
      ? null
      : taxes.reduce((sum, tax) => sum + tax.cents, 0)

  const itemSum = items.reduce((sum, item) => sum + item.cents, 0)
  const warnings = []
  if (subtotalCents === null) warnings.push('No printed subtotal was found. Compare the items with your receipt.')
  else if (itemSum !== subtotalCents) warnings.push('The items do not match the printed subtotal. Check for missing items, discounts, or recognition errors.')
  if (taxCents === null) warnings.push('Review the tax on your receipt and enter it manually if needed.')
  if (tips.length !== 1) warnings.push('Enter the actual tip. Suggested tips are not imported.')

  return { items, taxCents, tipCents: tips.length === 1 ? tips[0] : null, warnings }
}
