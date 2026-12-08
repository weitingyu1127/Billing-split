import '../App.css';
export default function ItemsCard({
  items,
  participants,
  onAddItem,
  onRemoveItem,
  onChangeItem,
  MoneyInput,
  toCents,
  money,
}) {
  return (
    <section className="sb-stack">
      <div className="sb-section-heading">
        <h2 className="black-word">Items</h2>
        <span className="sb-count">Total: {items.length} items</span>
      </div>

      {items.map((item, itemIndex) => {
        const priceInCents = toCents(item.price)
        const dinerCount = item.personIds.length
        const allSelected =
          participants.length > 0 &&
          participants.every((person) => item.personIds.includes(person.id))

        return (
          <section
            className="sb-card"
            key={item.id}
          >
            <div className="sb-item-fields">
              <label className="sb-label">
                Item Name
                <input
                  value={item.name}
                  onChange={(event) =>
                    onChangeItem(item.id, { name: event.target.value })
                  }
                />
              </label>

              <label className="sb-label">
                Before Tax
                <MoneyInput
                  value={item.price}
                  onChange={(price) => onChangeItem(item.id, { price })}
                />
              </label>

              {items.length > 1 && (
                <button
                  className="sb-remove"
                  type="button"
                  onClick={() => onRemoveItem(item.id)}
                >
                  ×
                </button>
              )}
            </div>

            <fieldset className="sb-diners">
              <legend>Share Participants</legend>
              <div className="sb-choices">
                {participants.length > 0 && (
                  <label className="sb-choice">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={(event) => {
                        const personIds = event.target.checked
                          ? participants.map((person) => person.id)
                          : []

                        onChangeItem(item.id, { personIds })
                      }}
                    />
                    <span>All</span>
                  </label>
                )}
                {participants.map((person, index) => (
                  <label className="sb-choice" key={person.id}>
                    <input
                      type="checkbox"
                      checked={item.personIds.includes(person.id)}
                      onChange={(event) => {
                        const personIds = event.target.checked
                          ? [...item.personIds, person.id]
                          : item.personIds.filter((id) => id !== person.id)

                        onChangeItem(item.id, { personIds })
                      }}
                    />
                    <span>{person.name.trim() || `Person ${index + 1}`}</span>
                  </label>
                ))}
              </div>

              {dinerCount > 1 && priceInCents !== null && (
                <p className="sb-hint">
                  {priceInCents % dinerCount === 0
                    ? `Total cost ${money(priceInCents / dinerCount)} each person`
                    : 'Any leftover cents are assigned to some participants. Check the results page to see what each person owes.'}
                </p>
              )}
            </fieldset>
          </section>
        )
      })}

      <button
        className="sb-secondary sb-add-item"
        type="button"
        onClick={onAddItem}
      >
        ＋ New Item
      </button>
    </section>
  )
}