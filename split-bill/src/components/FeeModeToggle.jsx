const modes = [
  { value: 'none', text: '❌', label: 'None' },
  { value: 'amount', text: '$', label: 'Amount in dollars' },
  { value: 'percent', text: '%', label: 'Percentage' },
]

export default function FeeModeToggle({ label, mode, onModeChange }) {
  return (
    <div
      className="sb-fee-mode"
      role="group"
      aria-label={`${label} input type`}
    >
      {modes.map(({ value, text, label: optionLabel }) => (
        <button
          key={value}
          type="button"
          aria-label={optionLabel}
          aria-pressed={mode === value}
          onClick={() => onModeChange(value)}
        >
          {text}
        </button>
      ))}
    </div>
  )
}
