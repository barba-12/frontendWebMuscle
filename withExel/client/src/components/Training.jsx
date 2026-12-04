function Training({ utente = 'Luca', rawRows = [], onOpenDetail }) {
  const totalLogs = Array.isArray(rawRows) && rawRows.length > 1
    ? rawRows.slice(1).filter((r) => r.some((c) => String(c || '').trim() !== '')).length
    : 0

  return (
    <div
      className="card training-card-center training-card-clickable"
      onClick={onOpenDetail}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpenDetail?.()
        }
      }}
      title="Clicca per inserire e visualizzare i dati dell'allenamento"
    >
      <div className="training-card-header">
        <div>
          <h2 className="card-title">Registro Allenamento</h2>
          <span className="training-subtitle">
            {totalLogs > 0
              ? `${totalLogs} serie registrate per ${utente}`
              : `Inserisci nuove serie per ${utente}`}
          </span>
        </div>
        <span className="user-detail-hint">Registra →</span>
      </div>

      <div className="training-card-footer">
        <span className="stat-pill">Tab: {utente}_DatiRaw</span>
        <span className="profile-meta">Clicca per aprire il form</span>
      </div>
    </div>
  )
}

export default Training