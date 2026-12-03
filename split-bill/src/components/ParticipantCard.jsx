import '../App.css';
export default function ParticipantCard({
  participants,
  onAddPerson,
  onRemovePerson,
  onNameChange,
}) {
  return (
    <section className="sb-card">
      <div className="sb-section-heading">
        <h2 className="black-word">Participants</h2>
        <button
          className="sb-secondary"
          type="button"
          onClick={onAddPerson}
        >
          ＋ New Participants
        </button>
      </div>

      <div className="sb-participants">
        {participants.map((person, index) => (
          <div className="sb-person" key={person.id}>
            <input
              value={person.name}
              onChange={(event) => onNameChange(person.id, event.target.value)}
            />

            {participants.length > 1 && (
              <button
                className="sb-remove"
                type="button"
                onClick={() => onRemovePerson(person.id)}
              >
                ×
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}