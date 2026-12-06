export default function ResultCard({
  result,
  headingRef,
  money: decimalMoney,
  copyStatus,
  manualCopyText,
  onCopy,
  onEdit,
  payment,
  onPaymentChange,
}) {
  return (
    <>
      <div className="sb-intro">
        <h1 ref={headingRef} tabIndex={-1} className="black-word">
          Billing Result
        </h1>
        <p>Every person should pay</p>
      </div>

      <section className="sb-summary" aria-label="Total Billing">
        <div className="sb-summary-label">Total Billing</div>
        <div className="sb-summary-total">{decimalMoney(result.total)}</div>

        <div className="sb-summary-parts">
          <span>Items {decimalMoney(result.subtotal)}</span>
          <span>Taxes {decimalMoney(result.tax)}</span>
          <span>Tips {decimalMoney(result.tip)}</span>
        </div>
      </section>

      <section className="sb-card">
        <h2 className="black-word">Everyone pay</h2>

        <ul className="sb-results">
          {result.participants.map((person) => (
            <li key={person.id}>
              <div>
                <strong>{person.name}</strong>

                {person.itemShares?.length > 0 && (
                  <div className="sb-item-breakdown">
                    {person.itemShares.map((item) => (
                      <div className="sb-item-breakdown-row" key={item.id}>
                        <span>{item.name}</span>
                        <span>{decimalMoney(item.cents)}</span>
                      </div>
                    ))}
                  </div>
                )}

                <p>
                  Meals {decimalMoney(person.food)}
                  {' / '}Taxes {decimalMoney(person.tax)}
                  {' / '}Tips {decimalMoney(person.tip)}
                </p>
              </div>

              <strong className="sb-amount">
                {decimalMoney(person.total)}
              </strong>
            </li>
          ))}
        </ul>
      </section>

      <section className="sb-card">
        <h2 className="black-word">Payment Info</h2>

        <div className="sb-stack">
          <label className="sb-label">
            Payment method
            <select
              className="sb-payment-select"
              value={payment.method}
              onChange={(event) =>
                onPaymentChange({ method: event.target.value, account: '' })
              }
            >
              <option value="Zelle">Zelle</option>
              <option value="Venmo">Venmo</option>
              <option value="Cash App">Cash App</option>
            </select>
          </label>

          <label className="sb-label">
            Recipient phone, email, or username
            <input
              type="text"
              value={payment.account}
              onChange={(event) =>
                onPaymentChange({ account: event.target.value })
              }
              autoCapitalize="none"
              placeholder="Optional"
            />
          </label>
        </div>
      </section>

      <div className="sb-stack">
        <button className="sb-primary" type="button" onClick={onCopy}>
          Copy Billing Receipt
        </button>

        <button className="sb-secondary" type="button" onClick={onEdit}>
          Edit Billing
        </button>
      </div>

      {copyStatus === 'copied' && (
        <p role="status" className="sb-feedback">Copied</p>
      )}

      {copyStatus === 'manual' && (
        <label className="sb-label">
          Couldn’t copy automatically. Please copy the result manually.
          <textarea readOnly rows={6} value={manualCopyText} />
        </label>
      )}
    </>
  )
}
