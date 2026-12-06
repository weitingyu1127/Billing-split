import '../css/FeesCard.css'
import FeeModeToggle from './FeeModeToggle.jsx'

function FeeField({ label, fee, onChange, MoneyInput }) {
    const isPercent = fee.mode === 'percent'
    const isNone = fee.mode === 'none'
    
    function changeMode(mode) {
        if (fee.mode === mode) return
        onChange({mode, value: mode === 'none' ? '0' : ''})
    }

    function updateValue(value) {
        onChange({ ...fee, value })
    }

    return (
        <div className="sb-label">
            <span>{label}</span>

            <FeeModeToggle
                label={label}
                mode={fee.mode}
                onModeChange={changeMode}
            />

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
                    <MoneyInput
                    value={isNone ? '0.00' : fee.value}
                    onChange={updateValue}
                    readOnly={isNone}
                    />
                )}
            </label>
        </div>
    )
}

export default function FeesCard({
  tax,
  tip,
  onTaxChange,
  onTipChange,
  MoneyInput,
}) {
  function clearFees() {
    onTaxChange({ mode: 'none', value: '0' })
    onTipChange({ mode: 'none', value: '0' })
  }

  return (
    <section className="sb-card">
      <div className="sb-section-heading">
        <h2 className="black-word">Tax &amp; Tip</h2>

        <button
          type="button"
          className="sb-secondary sb-fees-none"
          aria-label="clear fee"
          onClick={clearFees}
        >
          Clear Tax & Tip
        </button>
      </div>

      <div className="sb-fees">
        <FeeField
          label="Tax"
          fee={tax}
          onChange={onTaxChange}
          MoneyInput={MoneyInput}
        />
        <FeeField
          label="Tip"
          fee={tip}
          onChange={onTipChange}
          MoneyInput={MoneyInput}
        />
      </div>

      <p className="sb-hint">
        Percentages are based on the pre-tax subtotal. Tax and tip are split
        in proportion to each person’s food cost.
      </p>
    </section>
  )
}