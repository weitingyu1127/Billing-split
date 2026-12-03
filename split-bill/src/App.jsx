import { useEffect, useRef, useState } from 'react'
import './App.css'
import ParticipantCard from './components/ParticipantCard.jsx'
import ItemsCard from './components/ItemsCard.jsx'
import FeesCard from './components/FeesCard.jsx'

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})

function money(cents) {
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
  const amount = toCents(fee.value, true)

  if (amount === null || fee.mode === 'amount') return amount

  // 例如 8.25% 會轉成 825，再除以 10,000。
  // 加 5,000 後做整數除法，將結果四捨五入到美分。
  return Number((BigInt(subtotalCents) * BigInt(amount) + 5000n) / 10000n)
}
// Allocate whole cents first, then give the remaining cents to the largest
// fractional shares. Equal remainders follow the order of the participants list.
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

  if (tax === null || tip === null) {
    return { error: 'Enter a valid tax and tip amount or percentage with up to two decimal places.' }
  }

  const foodByPerson = new Map(participants.map(({ id }) => [id, 0]))
  const sharedItems = []
  for (const [index, item] of items.entries()) {
    const name = item.name.trim()
    const price = toCents(item.price)
    const diners = participants.filter((person) => item.personIds.includes(person.id))

    if (!name || price === null) {
      return { error: `請填寫第 ${index + 1} 個品項的名稱和價格，價格最多兩位小數。` }
    }
    if (!diners.length) {
      return { error: `請為「${name}」至少勾選一位分攤人員。` }
    }

    const shares = allocateCents(price, diners.map(() => 1))
    diners.forEach(({ id }, personIndex) => {
      foodByPerson.set(id, foodByPerson.get(id) + shares[personIndex])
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
    return { error: '有稅金或小費時，餐費小計須大於 $0.00 才能按比例分攤。' }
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
      food: foodShares[index],
      tax: taxShares[index],
      tip: tipShares[index],
      total: foodShares[index] + taxShares[index] + tipShares[index],
    })),
  }
}

function MoneyInput({ value, onChange, placeholder = '0.00' }) {
  return (
    <span className="sb-money-input">
      <span aria-hidden="true">$</span>
      <input
        type="text"
        inputMode="decimal"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </span>
  )
}

function shareText(result) {
  const lines = result.participants.map(
    ({ name, total, food, tax, tip }) =>
      `${name} ${money(total)}（餐費 ${money(food)}、稅金 ${money(tax)}、小費 ${money(tip)}）`,
  )
  return ['餐廳分帳', `帳單總額 ${money(result.total)}`, ...lines].join('\n')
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
    setparticipants([])
    setItems([])
    setTax({ mode: 'amount', value: '' })
    setTip({ mode: 'amount', value: '' })
    setError('')
    setResult(null)
    setCopyStatus('')
  }

  function submit(event) {
    event.preventDefault()
    const calculation = calculateBill(participants, items, taxCents, tipCents)
    setError(calculation.error ?? '')
    if (calculation.error) return
    setCopyStatus('')
    setResult(calculation)
    window.scrollTo(0, 0)
  }

  async function copyResult() {
    try {
      await navigator.clipboard.writeText(shareText(result))
      setCopyStatus('copied')
    } catch {
      setCopyStatus('manual')
    }
  }

  const subtotal = items.reduce((sum, item) => sum + (toCents(item.price) ?? 0), 0)
  const taxCents = getFeeCents(tax, subtotal)
  const tipCents = getFeeCents(tip, subtotal)
  const total = subtotal + (taxCents ?? 0) + (tipCents ?? 0)

  return (
    <div className="sb-app" lang="zh-Hant">
      <main className="sb-main">
        <header className="sb-top">
          <span className="sb-brand">Split Billing</span>
          <span className="sb-currency">USD</span>
        </header>

        {result ? (
          <>
            <div className="sb-intro">
              <h1 ref={heading} tabIndex={-1}>分帳結果</h1>
              <p>每人應付金額已包含稅金和小費。</p>
            </div>
            <section className="sb-summary" aria-label="帳單總額">
              <div className="sb-summary-label">帳單總額</div>
              <div className="sb-summary-total">{money(result.total)}</div>
              <div className="sb-summary-parts">
                <span>餐費 {money(result.subtotal)}</span>
                <span>稅金 {money(result.tax)}</span>
                <span>小費 {money(result.tip)}</span>
              </div>
            </section>
            <section className="sb-card">
              <h2>每人應付</h2>
              <ul className="sb-results">
                {result.participants.map((person) => (
                  <li key={person.id}>
                    <div>
                      <strong>{person.name}</strong>
                      <p>
                        餐費 {money(person.food)} · 稅金 {money(person.tax)} · 小費 {money(person.tip)}
                      </p>
                    </div>
                    <strong className="sb-amount">{money(person.total)}</strong>
                  </li>
                ))}
              </ul>
            </section>
            {result.sharedItems.length > 0 && (
              <section className="sb-card">
                <h2>共享品項</h2>
                <ul className="sb-results">
                  {result.sharedItems.map((item) => (
                    <li key={item.id}>
                      <div>
                        <strong>{item.name}</strong>
                        <p>{item.diners.map((person) => `${person.name} ${money(person.cents)}`).join(' · ')}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <div className="sb-stack">
              <button className="sb-primary" type="button" onClick={copyResult}>複製分帳明細</button>
              <button className="sb-secondary" type="button" onClick={() => {
                setResult(null)
                setCopyStatus('')
                window.scrollTo(0, 0)
              }}>
                返回修改帳單
              </button>
            </div>
            {copyStatus === 'copied' && <p role="status" className="sb-feedback">已複製，可以貼到群組。</p>}
            {copyStatus === 'manual' && (
              <label className="sb-label">
                請手動選取並複製明細
                <textarea readOnly rows={6} value={shareText(result)} />
              </label>
            )}
          </>
        ) : (
          <>
            <div className="sb-intro">
              <div className="sb-heading">
                <h1 className='black-word'>Input Billing</h1>
                <button className="sb-secondary" type="button" onClick={newBill}>＋ New Bill</button>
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

              <ItemsCard
                items={items}
                participants={participants}
                onAddItem={addItem}
                onRemoveItem={removeItem}
                onChangeItem={changeItem}
                MoneyInput={MoneyInput}
                toCents={toCents}
                money={money}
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
                <strong>{money(total)}</strong>
              </div>
              {error && <p className="sb-error" role="alert">{error}</p>}
              <button className="sb-primary" type="submit">Calculate</button>
            </form>
          </>
        )}
      </main>
    </div>
  )
}
