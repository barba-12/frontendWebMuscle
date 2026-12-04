function User({ profilo, onOpenDetail }) {
  if (!profilo) {
    return (
      <div className="card user-card-center">
        <h2 className="card-title">Profilo Utente</h2>
        <p style={{ margin: 0, color: 'var(--muted)' }}>
          Nessun profilo disponibile.
        </p>
      </div>
    )
  }

  const {
    utente = 'Utente',
    peso = '-',
    altezza = '-',
    aggiornamento = '-',
    foto = '',
    note = '-',
  } = profilo

  return (
    <div
      className="card user-card-center user-card-clickable"
      onClick={onOpenDetail}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpenDetail?.()
        }
      }}
      title="Clicca per aprire i dettagli e lo storico utente"
    >
      <div className="user-card-header">
        <h2 className="card-title">Profilo Utente</h2>
        <span className="user-detail-hint">Dettagli →</span>
      </div>

      <div className="profile-content">
        {foto && <img src={foto} alt={`Fisico di ${utente}`} />}
        <div className="profile-details">
          <div className="profile-name">{utente}</div>
          <div className="stats-row">
            <span className="stat-pill">Peso: {peso} kg</span>
            <span className="stat-pill">Altezza: {altezza} cm</span>
          </div>
          <div className="profile-meta">Aggiornamento: {aggiornamento}</div>
          <div className="profile-note">{note}</div>
        </div>
      </div>
    </div>
  )
}

export default User