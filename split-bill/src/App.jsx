import { useEffect, useRef, useState } from 'react'
import './App.css'
import ParticipantCard from './components/ParticipantCard.jsx'
import ItemsCard from './components/ItemsCard.jsx'
import FeesCard from './components/FeesCard.jsx'
import ResultCard from './components/ResultCard.jsx'
import ReceiptScanner from './components/ReceiptScanner.jsx'

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})

function decimalMoney(cents) {
  return currency.format(cents / 100)
}

function toCents(value, optional = false) {
  const text = value.trim()
  if (optional && text === '') return 0
  if (!/^(?:\d{1,6}(?:\.\d{0,2})?|\.\d{1,2})$/.test(text)) return null

  const [dollars, fraction = ''] = text.split('.')
  return Number(dollars || 0) * 100 + Number(fraction.padEnd(2, '0'))
}

function getFeeCents(fee, subtotalCents) {
  if (fee.mode === 'none') return 0

  const amount = toCents(fee.value)

  if (amount === null || amount <= 0) return null
  if (fee.mode === 'amount') return amount

  return Number(
    (BigInt(subtotalCents) * BigInt(amount) + 5000n) / 10000n,
  )
}

function allocateCents(total, weights) {
  const weightTotal = BigInt(weights.reduce((sum, weight) => sum + weight, 0))
  if (weightTotal === 0n) return weights.map(() => 0)

  const shares = weights.map((weight, index) => {
    const weightedAmount = BigInt(total) * BigInt(weight)
    return {
      index,
      cents: Number(weightedAmount / weightTotal),
      remainder: weightedAmount % weightTotal,
    }
  })

  const centsLeft = total - shares.reduce((sum, share) => sum + share.cents, 0)
  const byRemainder = [...shares].sort((a, b) => {
    if (a.remainder === b.remainder) return a.index - b.index
    return a.remainder > b.remainder ? -1 : 1
  })

  for (const share of byRemainder.slice(0, centsLeft)) share.cents += 1
  return shares.map((share) => share.cents)
}

function calculateBill(participants, items, tax, tip) {
  if (participants.length === 0) {
    return { error: 'Add at least one participant.' }
  }

  if (participants.some((person) => !person.name.trim())) {
    return { error: 'Enter a name for each participant.' }
  }

  if (items.length === 0) {
    return { error: 'Add at least one item.' }
  }

  if (tax === null) {
    return {
      error: 'Enter a tax amount or percentage greater than 0, or select None.',
    }
  }

  if (tip === null) {
    return {
      error: 'Enter a tip amount or percentage greater than 0, or select None.',
    }
  }

  const foodByPerson = new Map(participants.map(({ id }) => [id, 0]))
  const itemsByPerson = new Map(participants.map(({ id }) => [id, []]))
  const sharedItems = []

  for (const [index, item] of items.entries()) {
    const name = item.name.trim()
    const price = toCents(item.price)
    const diners = participants.filter((person) =>
      item.personIds.includes(person.id),
    )

    if (!name || price === null) {
      return { error: `Enter a name and valid price for item ${index + 1}.` }
    }

    if (diners.length === 0) {
      return { error: `Select at least one participant for "${name}".` }
    }

    const shares = allocateCents(price, diners.map(() => 1))

    diners.forEach(({ id }, personIndex) => {
      const cents = shares[personIndex]

      foodByPerson.set(id, foodByPerson.get(id) + cents)
      itemsByPerson.get(id).push({
        id: item.id,
        name,
        cents,
      })
    })

    if (diners.length > 1) {
      sharedItems.push({
        id: item.id,
        name,
        diners: diners.map((person, personIndex) => ({
          ...person,
          cents: shares[personIndex],
        })),
      })
    }
  }

  const foodShares = participants.map(({ id }) => foodByPerson.get(id))
  const subtotal = foodShares.reduce((sum, amount) => sum + amount, 0)

  if (subtotal === 0 && (tax > 0 || tip > 0)) {
    return {
      error: 'The food subtotal must be greater than $0.00 to split tax or tip proportionally.',
    }
  }

  const taxShares = allocateCents(tax, foodShares)
  const tipShares = allocateCents(tip, foodShares)

  return {
    subtotal,
    tax,
    tip,
    total: subtotal + tax + tip,
    sharedItems,
    participants: participants.map(({ id, name }, index) => ({
      id,
      name: name.trim(),
      itemShares: itemsByPerson.get(id),
      food: foodShares[index],
      tax: taxShares[index],
      tip: tipShares[index],
      total: foodShares[index] + taxShares[index] + tipShares[index],
    })),
  }
}

function MoneyInput({ value, onChange, placeholder = '0.00', readOnly = false }) {
  return (
    <span className="sb-money-input">
      <span aria-hidden="true">$</span>
      <input
        type="text"
        inputMode="decimal"
        value={value}
        placeholder={placeholder}
        readOnly={readOnly}
        onChange={(event) => onChange(event.target.value)}
      />
    </span>
  )
}

function shareText(result, payment) {
  const lines = result.participants.map(
    ({ name, total, food, tax, tip }) =>
      `${name} ${decimalMoney(total)}（Meals ${decimalMoney(food)}、Taxes ${decimalMoney(tax)}、Tips ${decimalMoney(tip)}）`,
  )
  const account = payment.account.trim()
  const receipt = ['Items', `Total ${decimalMoney(result.total)}`, ...lines]
  if (account) {
    receipt.push('', `Pay via ${payment.method}: ${account}`)
  }
  return receipt.join('\n')
}

export default function App() {
  const [participants, setparticipants] = useState([])
  const [items, setItems] = useState([])
  const [tax, setTax] = useState({ mode: 'amount', value: '' })
  const [tip, setTip] = useState({ mode: 'amount', value: '' })
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [copyStatus, setCopyStatus] = useState('')
  const nextId = useRef(7)
  const heading = useRef(null)
  const receiptCamera = useRef(null)
  const [receiptBusy, setReceiptBusy] = useState(false)
  const [receiptVersion, setReceiptVersion] = useState(0)
  const [payment, setPayment] = useState({ method: 'Zelle', account: '' })

  useEffect(() => {
    if (result) heading.current?.focus()
  }, [result])

  function addPerson() {
    const id = nextId.current++
    setparticipants((current) => [...current, { id, name: '' }])
  }

  function removePerson(id) {
    setparticipants((current) => current.filter((person) => person.id !== id))
    setItems((current) =>
      current.map((item) => ({
        ...item,
        personIds: item.personIds.filter((personId) => personId !== id),
      })),
    )
  }

  function updatePersonName(id, name) {
    setparticipants((current) =>
      current.map((person) =>
        person.id === id ? { ...person, name } : person,
      ),
    )
  }

  function addItem() {
    const id = nextId.current++
    setItems((current) => [...current, { id, name: '', price: '', personIds: [] }])
  }

  function changeItem(id, change) {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...change } : item)),
    )
  }

  function removeItem(itemId) {
    setItems((current) => current.filter((item) => item.id !== itemId))
  }

  function newBill() {
    setReceiptVersion((version) => version + 1)
    setparticipants([])
    setItems([])
    setTax({ mode: 'amount', value: '' })
    setTip({ mode: 'amount', value: '' })
    setError('')
    setResult(null)
    setCopyStatus('')
    setPayment({ method: 'Zelle', account: '' })
  }

  function importReceipt(receipt) {
    if (items.length > 0 && !window.confirm('Replace the current items, tax, and tip with this receipt?')) {
      return false
    }

    function feeFromReceipt(cents) {
      if (cents === null) return { mode: 'amount', value: '' }
      if (cents === 0) return { mode: 'none', value: '0' }
      return { mode: 'amount', value: (cents / 100).toFixed(2) }
    }

    setItems(receipt.items.map((item) => ({
      id: nextId.current++,
      name: item.name,
      price: (item.cents / 100).toFixed(2),
      personIds: [],
    })))
    setTax(feeFromReceipt(receipt.taxCents))
    setTip(feeFromReceipt(receipt.tipCents))
    setError('')
  }

  function submit(event) {
    event.preventDefault()
    if (receiptBusy) return
    const calculation = calculateBill(participants, items, taxCents, tipCents)
    setError(calculation.error ?? '')
    if (calculation.error) return
    setCopyStatus('')
    setResult(calculation)
    window.scrollTo(0, 0)
  }

  async function copyResult() {
    try {
      await navigator.clipboard.writeText(shareText(result, payment))
      setCopyStatus('copied')
    } catch {
      setCopyStatus('manual')
    }
  }

  const subtotal = items.reduce((sum, item) => sum + (toCents(item.price) ?? 0), 0)
  const taxCents = getFeeCents(tax, subtotal)
  const tipCents = getFeeCents(tip, subtotal)
  const total = subtotal + (taxCents ?? 0) + (tipCents ?? 0)

  function editBill() {
    setResult(null)
    setCopyStatus('')
    window.scrollTo(0, 0)
  }

  function updatePayment(change) {
    setPayment((current) => ({ ...current, ...change }))
    setCopyStatus('')
  }

  return (
    <div className="sb-app" lang="zh-Hant">
      <main className="sb-main">
        <header className="sb-top">
          <span className="sb-brand">Split Billing</span>
          <span className="sb-currency">USD</span>
        </header>

        {result ? (
          <ResultCard
            result={result}
            headingRef={heading}
            money={decimalMoney}
            copyStatus={copyStatus}
            manualCopyText={copyStatus === 'manual' ? shareText(result, payment) : ''}
            onCopy={copyResult}
            onEdit={editBill}
            payment={payment}
            onPaymentChange={updatePayment}
          />
        ) : (
          <>
            <div className="sb-intro">
              <div className="sb-heading">
                <h1 className='black-word'>Input Billing</h1>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <button className="sb-secondary" type="button" onClick={newBill} disabled={receiptBusy}>
                    ＋ New Bill
                  </button>
                </div>
              </div>
              <p>Enter each dish, then select the participants splitting it.</p>
            </div>
            <form className="sb-stack" onSubmit={submit} onChange={() => setError('')}>
              <ParticipantCard
                participants={participants}
                onAddPerson={addPerson}
                onRemovePerson={removePerson}
                onNameChange={updatePersonName}
              />

              <ReceiptScanner
                key={receiptVersion}
                cameraRef={receiptCamera}
                onBusyChange={setReceiptBusy}
                onImport={importReceipt}
              />

              <ItemsCard
                items={items}
                participants={participants}
                onAddItem={addItem}
                onRemoveItem={removeItem}
                onChangeItem={changeItem}
                MoneyInput={MoneyInput}
                toCents={toCents}
                money={decimalMoney}
              />

              <FeesCard
                tax={tax}
                tip={tip}
                onTaxChange={setTax}
                onTipChange={setTip}
                MoneyInput={MoneyInput}
              />

              <div className="sb-total">
                <span>Total Billing</span>
                <strong>{decimalMoney(total)}</strong>
              </div>
              {error && <p className="sb-error" role="alert">{error}</p>}
              <button className="sb-primary" type="submit" disabled={receiptBusy}>Calculate</button>
            </form>
          </>
        )}
      </main>
    </div>
  )
}
