import '../css/FeesCard.css'

function FeeField({ label, fee, onChange, MoneyInput }) {
  const isPercent = fee.mode === 'percent'

  function changeMode(mode) {
    if (fee.mode !== mode) onChange({ mode, value: '' })
  }

  function updateValue(value) {
    onChange({ ...fee, value })
  }

  return (
    <div className="sb-label">
      <span>{label}</span>
      <div className="sb-fee-mode" role="group" aria-label={`${label} input type`}>
        <button
          type="button"
          aria-label="Amount in dollars"
          aria-pressed={!isPercent}
          onClick={() => changeMode('amount')}
        >
          $
        </button>
        <button
          type="button"
          aria-label="Percentage"
          aria-pressed={isPercent}
          onClick={() => changeMode('percent')}
        >
          %
        </button>
      </div>

      <label className="sb-label">
        <span>{isPercent ? `${label} (%)` : `${label} ($)`}</span>
        {isPercent ? (
          <input
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            value={fee.value}
            onChange={(event) => updateValue(event.target.value)}
          />
        ) : (
          <MoneyInput value={fee.value} onChange={updateValue} />
        )}
      </label>
    </div>
  )
}

export default function FeesCard({ tax, tip, onTaxChange, onTipChange, MoneyInput }) {
  return (
    <section className="sb-card">
      <h2 className="black-word">Tax &amp; Tip</h2>
      <div className="sb-fees">
        <FeeField label="Tax" fee={tax} onChange={onTaxChange} MoneyInput={MoneyInput} />
        <FeeField label="Tip" fee={tip} onChange={onTipChange} MoneyInput={MoneyInput} />
      </div>
      <p className="sb-hint">
        Percentages are based on the pre-tax subtotal. Tax and tip are split in proportion to each person’s food cost.
      </p>
    </section>
  )
}
