import { useState, useEffect } from 'react'
import {
  aggiungiCheckinUtente,
  modificaCheckinUtente,
  eliminaCheckinUtente,
  DEFAULT_WEB_APP_URL,
} from '../db/apiDB'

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
  onProfiloChange,
  webAppUrl = DEFAULT_WEB_APP_URL,
}) {
  const [mostraForm, setMostraForm] = useState(false)
  const [editingItem, setEditingItem] = useState(null) // null = nuovo, oggetto = modifica
  const [pesoInput, setPesoInput] = useState('')
  const [altezzaInput, setAltezzaInput] = useState('')
  const [dataInput, setDataInput] = useState(getOggiFormattata())
  const [fotoInput, setFotoInput] = useState('')
  const [noteInput, setNoteInput] = useState('')
  const [invioInCorso, setInvioInCorso] = useState(false)
  const [eliminazioneId, setEliminazioneId] = useState(null)
  const [esitoInvio, setEsitoInvio] = useState(null)

  useEffect(() => {
    if (!editingItem && profilo?.altezza && profilo.altezza !== '-') {
      setAltezzaInput(String(profilo.altezza))
    }
  }, [profilo?.altezza, editingItem])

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

  function apriNuovoForm() {
    setEsitoInvio(null)
    setEditingItem(null)
    setPesoInput('')
    setAltezzaInput(altezza && altezza !== '-' ? String(altezza) : '')
    setDataInput(getOggiFormattata())
    setFotoInput('')
    setNoteInput('')
    setMostraForm(true)
  }

  function apriModificaForm(item) {
    setEsitoInvio(null)
    setEditingItem(item)
    setPesoInput(item.peso || '')
    setAltezzaInput(
      item.altezza || (altezza && altezza !== '-' ? String(altezza) : '')
    )
    setDataInput(item.aggiornamento || getOggiFormattata())
    setFotoInput(item.fotoUrl || '')
    setNoteInput(item.note || '')
    setMostraForm(true)
  }

  function chiudiForm() {
    setMostraForm(false)
    setEditingItem(null)
    setPesoInput('')
    setFotoInput('')
    setNoteInput('')
    setDataInput(getOggiFormattata())
  }

  // Ricostruisce lo stato completo del profilo partendo dal nuovo array storico
  function costruisciProfiloAggiornato(nuovoStorico) {
    const ultimo =
      nuovoStorico.length > 0 ? nuovoStorico[nuovoStorico.length - 1] : null

    return {
      ...profilo,
      peso: ultimo?.peso || '-',
      altezza: ultimo?.altezza || '-',
      aggiornamento: ultimo?.aggiornamento || '-',
      foto: ultimo?.fotoUrl || '',
      note: ultimo?.note || '-',
      storico: nuovoStorico,
    }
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

    setInvioInCorso(true)

    try {
      if (editingItem) {
        if (!editingItem._rowIndex) {
          throw new Error(
            'Ricarica la pagina prima di modificare un record appena inserito.'
          )
        }

        const recordModificato = {
          ...editingItem,
          utente,
          peso: pesoPulito,
          altezza: altezzaPulita,
          aggiornamento: dataPulita,
          fotoUrl: fotoPulita,
          note: notePulita,
        }

        await modificaCheckinUtente(
          editingItem._rowIndex,
          recordModificato,
          webAppUrl
        )

        const nuovoStorico = storico.map((rec) =>
          (rec._rowIndex && rec._rowIndex === editingItem._rowIndex) ||
          rec.id === editingItem.id
            ? recordModificato
            : rec
        )

        if (onProfiloChange) {
          await onProfiloChange(costruisciProfiloAggiornato(nuovoStorico))
        }

        chiudiForm()
        setEsitoInvio({
          ok: true,
          msg: 'Record aggiornato su Google Sheets.',
        })
      } else {
        const nuovoRecord = {
          id: Date.now(),
          utente,
          peso: pesoPulito,
          altezza: altezzaPulita,
          aggiornamento: dataPulita,
          fotoUrl: fotoPulita,
          note: notePulita,
        }

        await aggiungiCheckinUtente(nuovoRecord, webAppUrl)

        if (onProfiloChange) {
          await onProfiloChange(
            costruisciProfiloAggiornato([...storico, nuovoRecord])
          )
        } else if (onRecordAdded) {
          await onRecordAdded(nuovoRecord)
        }

        chiudiForm()
        setEsitoInvio({
          ok: true,
          msg: 'Nuovo record salvato su Google Sheets e aggiunto allo storico.',
        })
      }
    } catch (err) {
      setEsitoInvio({
        ok: false,
        msg: `Errore salvataggio: ${err.message}`,
      })
    } finally {
      setInvioInCorso(false)
    }
  }

  async function handleEliminaRecord(item) {
    setEsitoInvio(null)

    if (!item._rowIndex) {
      setEsitoInvio({
        ok: false,
        msg: 'Ricarica la pagina prima di eliminare un record appena inserito.',
      })
      return
    }

    const keyId = item._rowIndex || item.id
    setEliminazioneId(keyId)

    try {
      await eliminaCheckinUtente(item._rowIndex, webAppUrl)

      // Riallinea anche gli _rowIndex delle righe successive nel foglio Utenti
      const nuovoStorico = storico
        .filter((rec) => rec._rowIndex !== item._rowIndex)
        .map((rec) =>
          rec._rowIndex && rec._rowIndex > item._rowIndex
            ? { ...rec, _rowIndex: rec._rowIndex - 1 }
            : rec
        )

      if (onProfiloChange) {
        await onProfiloChange(costruisciProfiloAggiornato(nuovoStorico))
      }

      if (editingItem?._rowIndex === item._rowIndex) {
        chiudiForm()
      }

      setEsitoInvio({
        ok: true,
        msg: `Record del ${item.aggiornamento || 'check-in'} eliminato.`,
      })
    } catch (err) {
      setEsitoInvio({
        ok: false,
        msg: `Errore eliminazione: ${err.message}`,
      })
    } finally {
      setEliminazioneId(null)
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
            onClick={() =>
              mostraForm && !editingItem ? chiudiForm() : apriNuovoForm()
            }
          >
            {mostraForm && !editingItem ? 'Chiudi form' : '+ Nuovo record'}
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
          <div className="checkin-form-title">
            {editingItem
              ? `Modifica check-in (${editingItem.aggiornamento || 'Record'}) · ${utente}`
              : `Nuovo check-in · ${utente}`}
          </div>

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
              onClick={chiudiForm}
              disabled={invioInCorso}
            >
              Annulla
            </button>
            <button
              type="submit"
              className="btn-primary-sm"
              disabled={invioInCorso}
            >
              {invioInCorso
                ? 'Salvataggio...'
                : editingItem
                ? 'Salva modifiche'
                : 'Salva record'}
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
            {cronologia.map((item, idx) => {
              const keyId = item._rowIndex || item.id || idx
              return (
                <div key={keyId} className="history-item">
                  {item.fotoUrl && (
                    <img
                      src={item.fotoUrl}
                      alt={`Check-in ${item.aggiornamento || idx + 1}`}
                      className="history-thumb"
                    />
                  )}
                  <div className="history-info">
                    <div className="history-item-top">
                      <div className="history-date">
                        {item.aggiornamento || `Record #${cronologia.length - idx}`}
                      </div>
                      <div className="history-actions">
                        <button
                          type="button"
                          className="btn-back"
                          onClick={() => apriModificaForm(item)}
                        >
                          Modifica
                        </button>
                        <button
                          type="button"
                          className="btn-back"
                          onClick={() => handleEliminaRecord(item)}
                          disabled={eliminazioneId === keyId}
                        >
                          {eliminazioneId === keyId ? '...' : 'Elimina'}
                        </button>
                      </div>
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
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default UserPage