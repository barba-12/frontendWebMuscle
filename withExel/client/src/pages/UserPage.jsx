import { useState, useEffect } from 'react'
import { aggiungiCheckinUtente, DEFAULT_WEB_APP_URL } from '../db/apiDB'

function getOggiFormattata() {
  const oggi = new Date()
  const gg = String(oggi.getDate()).padStart(2, '0')
  const mm = String(oggi.getMonth() + 1).padStart(2, '0')
  const aaaa = oggi.getFullYear()
  return `${gg}/${mm}/${aaaa}`
}

function UserPage({
  profilo,
  onBack,
  onRecordAdded,
  webAppUrl = DEFAULT_WEB_APP_URL,
}) {
  const [mostraForm, setMostraForm] = useState(false)
  const [pesoInput, setPesoInput] = useState('')
  const [altezzaInput, setAltezzaInput] = useState('')
  const [dataInput, setDataInput] = useState(getOggiFormattata())
  const [fotoInput, setFotoInput] = useState('')
  const [noteInput, setNoteInput] = useState('')
  const [invioInCorso, setInvioInCorso] = useState(false)
  const [esitoInvio, setEsitoInvio] = useState(null)

  useEffect(() => {
    if (profilo?.altezza && profilo.altezza !== '-') {
      setAltezzaInput(String(profilo.altezza))
    }
  }, [profilo?.altezza])

  if (!profilo) {
    return (
      <div className="card user-page-card">
        <button type="button" className="btn-back" onClick={onBack}>
          ← Torna alla Home
        </button>
        <p style={{ margin: '16px 0 0', color: 'var(--muted)' }}>
          Nessun dato utente trovato.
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
    storico = [],
  } = profilo

  // Dal più recente al più vecchio per la cronologia
  const cronologia = [...storico].reverse()

  function apriForm() {
    setEsitoInvio(null)
    if (!altezzaInput && altezza && altezza !== '-') {
      setAltezzaInput(String(altezza))
    }
    if (!dataInput) {
      setDataInput(getOggiFormattata())
    }
    setMostraForm((prev) => !prev)
  }

  async function handleSubmitRecord(e) {
    e.preventDefault()
    setEsitoInvio(null)

    const pesoPulito = String(pesoInput || '').trim().replace(',', '.')
    const altezzaPulita = String(
      altezzaInput || (altezza !== '-' ? altezza : '')
    ).trim()
    const dataPulita = String(dataInput || '').trim() || getOggiFormattata()
    const fotoPulita = String(fotoInput || '').trim()
    const notePulita = String(noteInput || '').trim()

    if (!pesoPulito) {
      setEsitoInvio({ ok: false, msg: 'Inserisci il peso in kg.' })
      return
    }

    const nuovoRecord = {
      id: Date.now(),
      utente,
      peso: pesoPulito,
      altezza: altezzaPulita,
      aggiornamento: dataPulita,
      fotoUrl: fotoPulita,
      note: notePulita,
    }

    setInvioInCorso(true)

    try {
      await aggiungiCheckinUtente(nuovoRecord, webAppUrl)

      if (onRecordAdded) {
        await onRecordAdded(nuovoRecord)
      }

      setPesoInput('')
      setFotoInput('')
      setNoteInput('')
      setDataInput(getOggiFormattata())
      setMostraForm(false)
      setEsitoInvio({
        ok: true,
        msg: 'Nuovo record salvato su Google Sheets e aggiunto allo storico.',
      })
    } catch (err) {
      setEsitoInvio({
        ok: false,
        msg: `Errore salvataggio: ${err.message}`,
      })
    } finally {
      setInvioInCorso(false)
    }
  }

  return (
    <div className="card user-page-card">
      <div className="user-page-topbar">
        <button type="button" className="btn-back" onClick={onBack}>
          ← Torna alla Home
        </button>
        <div className="user-page-topbar-right">
          <span className="user-page-badge">Scheda completa</span>
          <button
            type="button"
            className="btn-primary-sm"
            onClick={apriForm}
          >
            {mostraForm ? 'Chiudi form' : '+ Nuovo record'}
          </button>
        </div>
      </div>

      {esitoInvio && (
        <div
          className={`form-feedback ${
            esitoInvio.ok ? 'form-feedback-ok' : 'form-feedback-err'
          }`}
        >
          {esitoInvio.msg}
        </div>
      )}

      {mostraForm && (
        <form className="checkin-form" onSubmit={handleSubmitRecord}>
          <div className="checkin-form-title">Nuovo check-in · {utente}</div>

          <div className="checkin-grid">
            <label className="form-field">
              <span>Peso (kg) *</span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="es. 74.2"
                value={pesoInput}
                onChange={(e) => setPesoInput(e.target.value)}
                required
              />
            </label>

            <label className="form-field">
              <span>Altezza (cm)</span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="es. 178"
                value={altezzaInput}
                onChange={(e) => setAltezzaInput(e.target.value)}
              />
            </label>

            <label className="form-field">
              <span>Data aggiornamento</span>
              <input
                type="text"
                placeholder="GG/MM/AAAA"
                value={dataInput}
                onChange={(e) => setDataInput(e.target.value)}
              />
            </label>

            <label className="form-field">
              <span>URL Foto fisico</span>
              <input
                type="url"
                placeholder="https://..."
                value={fotoInput}
                onChange={(e) => setFotoInput(e.target.value)}
              />
            </label>
          </div>

          <label className="form-field" style={{ marginTop: '12px' }}>
            <span>Note</span>
            <textarea
              rows={2}
              placeholder="Come sta andando la settimana, forma, sensazioni..."
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
            />
          </label>

          <div className="checkin-actions">
            <button
              type="button"
              className="btn-back"
              onClick={() => setMostraForm(false)}
              disabled={invioInCorso}
            >
              Annulla
            </button>
            <button
              type="submit"
              className="btn-primary-sm"
              disabled={invioInCorso}
            >
              {invioInCorso ? 'Salvataggio...' : 'Salva record'}
            </button>
          </div>
        </form>
      )}

      <div className="user-page-hero">
        {foto && (
          <img
            src={foto}
            alt={`Fisico attuale di ${utente}`}
            className="user-page-avatar"
          />
        )}
        <div className="profile-details">
          <h1 className="user-page-title">{utente}</h1>
          <div className="stats-row">
            <span className="stat-pill">Peso attuale: {peso} kg</span>
            <span className="stat-pill">Altezza: {altezza} cm</span>
            <span className="stat-pill">Aggiornamento: {aggiornamento}</span>
          </div>
          <div className="profile-note" style={{ marginTop: '8px' }}>
            <strong>Note attuali:</strong> {note}
          </div>
        </div>
      </div>

      <div className="user-page-section">
        <h2 className="card-title">Storico check-in ({cronologia.length})</h2>

        {cronologia.length === 0 ? (
          <p className="profile-meta">Nessuna registrazione storica disponibile.</p>
        ) : (
          <div className="history-list">
            {cronologia.map((item, idx) => (
              <div key={item.id ?? idx} className="history-item">
                {item.fotoUrl && (
                  <img
                    src={item.fotoUrl}
                    alt={`Check-in ${item.aggiornamento || idx + 1}`}
                    className="history-thumb"
                  />
                )}
                <div className="history-info">
                  <div className="history-date">
                    {item.aggiornamento || `Record #${cronologia.length - idx}`}
                  </div>
                  <div className="stats-row">
                    <span className="stat-pill">Peso: {item.peso || '-'} kg</span>
                    {item.altezza && (
                      <span className="stat-pill">Altezza: {item.altezza} cm</span>
                    )}
                  </div>
                  <div className="profile-note">{item.note || 'Nessuna nota'}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default UserPage