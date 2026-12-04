import { useState, useMemo } from 'react'
import {
  aggiungiEsercizioScheda,
  modificaEsercizioScheda,
  eliminaEsercizioScheda,
  DEFAULT_WEB_APP_URL,
} from '../db/apiDB'

const FORM_VUOTO = {
  giorno: 'Giorno A',
  esercizio: '',
  serie: '3',
  ripetizioni: '',
  carico: 'Corpo libero',
  elastico: 'Nessuno',
  pausaSec: '90',
  urlMedia: '',
  note: '',
}

function PlanPage({
  utente = 'Luca',
  eserciziRows = [],
  onEserciziChange,
  onAvviaTimer,
  onBack,
  webAppUrl = DEFAULT_WEB_APP_URL,
}) {
  const [giornoSelezionato, setGiornoSelezionato] = useState('Tutti')

  // Stato form aggiunta / modifica
  const [mostraForm, setMostraForm] = useState(false)
  const [editingItem, setEditingItem] = useState(null) // null = nuovo, oggetto = modifica
  const [formData, setFormData] = useState(FORM_VUOTO)
  const [salvataggioInCorso, setSalvataggioInCorso] = useState(false)
  const [eliminazioneId, setEliminazioneId] = useState(null)
  const [feedback, setFeedback] = useState(null)

  const { headers, giorni, eserciziPerGiorno, totaleEsercizi } = useMemo(() => {
    if (!Array.isArray(eserciziRows) || eserciziRows.length === 0) {
      return {
        headers: [
          'Giorno',
          'Esercizio',
          'Serie',
          'Ripetizioni',
          'Carico',
          'Elastico',
          'Pausa_Sec',
          'URL_Media',
          'Note',
        ],
        giorni: [],
        eserciziPerGiorno: {},
        totaleEsercizi: 0,
      }
    }

    const [rawHeaders, ...body] = eserciziRows
    const cleanHeaders = rawHeaders.map((h) => String(h || '').trim().toLowerCase())

    const idxGiorno = cleanHeaders.findIndex(
      (h) => h === 'giorno' || h === 'day' || h === 'seduta'
    )
    const idxEsercizio = cleanHeaders.findIndex(
      (h) => h === 'esercizio' || h === 'nome'
    )
    const idxSerie = cleanHeaders.findIndex((h) => h === 'serie')
    const idxRip = cleanHeaders.findIndex(
      (h) => h === 'ripetizioni' || h === 'reps'
    )
    const idxCarico = cleanHeaders.findIndex(
      (h) => h === 'carico' || h === 'peso'
    )
    const idxElastico = cleanHeaders.findIndex((h) => h === 'elastico')
    const idxPausa = cleanHeaders.findIndex(
      (h) => h === 'pausa_sec' || h === 'pausa'
    )
    const idxMedia = cleanHeaders.findIndex(
      (h) => h === 'url_media' || h === 'media' || h === 'video'
    )
    const idxNote = cleanHeaders.findIndex((h) => h === 'note')

    const raggruppati = {}
    let count = 0

    body.forEach((riga, index) => {
      const hasContent = riga.some((c) => String(c || '').trim() !== '')
      if (!hasContent) return

      const rowIndexInSheet = index + 2 // riga 1 = header
      const giorno =
        idxGiorno >= 0 && String(riga[idxGiorno] || '').trim()
          ? String(riga[idxGiorno]).trim()
          : 'Scheda Generale'

      const item = {
        id: `${rowIndexInSheet}-${index}`,
        rowIndex: rowIndexInSheet,
        bodyIndex: index,
        giorno,
        esercizio:
          String(riga[idxEsercizio >= 0 ? idxEsercizio : 0] || '').trim() ||
          'Esercizio',
        serie: String(riga[idxSerie >= 0 ? idxSerie : 1] || '').trim(),
        ripetizioni: String(riga[idxRip >= 0 ? idxRip : 2] || '').trim(),
        carico: String(riga[idxCarico >= 0 ? idxCarico : 3] || '').trim(),
        elastico: String(riga[idxElastico >= 0 ? idxElastico : 4] || '').trim(),
        pausaSec: parseInt(riga[idxPausa >= 0 ? idxPausa : 5], 10) || 0,
        urlMedia: String(riga[idxMedia >= 0 ? idxMedia : 6] || '').trim(),
        note: String(riga[idxNote >= 0 ? idxNote : 7] || '').trim(),
      }

      if (!raggruppati[giorno]) {
        raggruppati[giorno] = []
      }
      raggruppati[giorno].push(item)
      count++
    })

    return {
      headers: rawHeaders,
      giorni: Object.keys(raggruppati),
      eserciziPerGiorno: raggruppati,
      totaleEsercizi: count,
    }
  }, [eserciziRows])

  const giorniVisibili =
    giornoSelezionato === 'Tutti' || !eserciziPerGiorno[giornoSelezionato]
      ? giorni
      : [giornoSelezionato]

  function giornoDefaultPerForm() {
    if (giornoSelezionato && giornoSelezionato !== 'Tutti') {
      return giornoSelezionato
    }
    return giorni[0] || 'Giorno A'
  }

  function apriNuovoEsercizio(giornoPredefinito) {
    setFeedback(null)
    setEditingItem(null)
    setFormData({
      ...FORM_VUOTO,
      giorno: giornoPredefinito || giornoDefaultPerForm(),
    })
    setMostraForm(true)
  }

  function apriModificaEsercizio(ex) {
    setFeedback(null)
    setEditingItem(ex)
    setFormData({
      giorno: ex.giorno || 'Giorno A',
      esercizio: ex.esercizio || '',
      serie: ex.serie || '',
      ripetizioni: ex.ripetizioni || '',
      carico: ex.carico || '',
      elastico: ex.elastico || 'Nessuno',
      pausaSec: ex.pausaSec ? String(ex.pausaSec) : '0',
      urlMedia: ex.urlMedia || '',
      note: ex.note || '',
    })
    setMostraForm(true)
  }

  function chiudiForm() {
    setMostraForm(false)
    setEditingItem(null)
    setFormData(FORM_VUOTO)
  }

  function handleFieldChange(campo, valore) {
    setFormData((prev) => ({ ...prev, [campo]: valore }))
  }

  // Costruisce una riga allineata alle intestazioni del foglio
  function costruisciRigaDaForm(dati) {
    const cleanHeaders = headers.map((h) => String(h || '').trim().toLowerCase())
    const hasGiornoCol = cleanHeaders.some(
      (h) => h === 'giorno' || h === 'day' || h === 'seduta'
    )

    const effectiveHeaders = hasGiornoCol
      ? headers
      : [
          'Giorno',
          ...(headers.length
            ? headers
            : [
                'Esercizio',
                'Serie',
                'Ripetizioni',
                'Carico',
                'Elastico',
                'Pausa_Sec',
                'URL_Media',
                'Note',
              ]),
        ]

    const mappaValori = {
      giorno: dati.giorno.trim() || 'Scheda Generale',
      day: dati.giorno.trim() || 'Scheda Generale',
      seduta: dati.giorno.trim() || 'Scheda Generale',
      esercizio: dati.esercizio.trim(),
      nome: dati.esercizio.trim(),
      serie: dati.serie.trim(),
      ripetizioni: dati.ripetizioni.trim(),
      reps: dati.ripetizioni.trim(),
      carico: dati.carico.trim(),
      peso: dati.carico.trim(),
      elastico: dati.elastico.trim() || 'Nessuno',
      pausa_sec: String(parseInt(dati.pausaSec, 10) || 0),
      pausa: String(parseInt(dati.pausaSec, 10) || 0),
      url_media: dati.urlMedia.trim(),
      media: dati.urlMedia.trim(),
      video: dati.urlMedia.trim(),
      note: dati.note.trim(),
    }

    const row = effectiveHeaders.map((h) => {
      const key = String(h || '').trim().toLowerCase()
      return mappaValori[key] !== undefined ? mappaValori[key] : ''
    })

    return { effectiveHeaders, row }
  }

  async function handleSalvaEsercizio(e) {
    e.preventDefault()
    setFeedback(null)

    const nomeEx = String(formData.esercizio || '').trim()
    if (!nomeEx) {
      setFeedback({ ok: false, msg: 'Inserisci il nome dell’esercizio.' })
      return
    }

    const { effectiveHeaders, row } = costruisciRigaDaForm(formData)
    const recordObj = {}
    effectiveHeaders.forEach((h, i) => {
      const key = String(h || '').trim()
      if (key) recordObj[key] = row[i]
    })

    setSalvataggioInCorso(true)

    try {
      let nuoveRows

      if (editingItem) {
        await modificaEsercizioScheda(
          utente,
          editingItem.rowIndex,
          recordObj,
          webAppUrl
        )

        const baseHeader =
          eserciziRows.length > 0 ? eserciziRows[0] : effectiveHeaders
        const baseBody = eserciziRows.length > 0 ? [...eserciziRows.slice(1)] : []
        if (editingItem.bodyIndex >= 0 && editingItem.bodyIndex < baseBody.length) {
          baseBody[editingItem.bodyIndex] = row
        }
        nuoveRows = [baseHeader, ...baseBody]
      } else {
        await aggiungiEsercizioScheda(utente, recordObj, webAppUrl)

        const baseHeader =
          eserciziRows.length > 0 ? eserciziRows[0] : effectiveHeaders
        const baseBody = eserciziRows.length > 0 ? [...eserciziRows.slice(1)] : []
        nuoveRows = [baseHeader, ...baseBody, row]
      }

      if (onEserciziChange) {
        await onEserciziChange(nuoveRows)
      }

      const giornoSalvato = formData.giorno.trim() || 'Scheda Generale'
      if (giornoSelezionato !== 'Tutti' && giornoSelezionato !== giornoSalvato) {
        setGiornoSelezionato(giornoSalvato)
      }

      chiudiForm()
      setFeedback({
        ok: true,
        msg: editingItem
          ? `Esercizio "${nomeEx}" aggiornato su ${giornoSalvato}.`
          : `Esercizio "${nomeEx}" aggiunto a ${giornoSalvato}.`,
      })
    } catch (err) {
      setFeedback({
        ok: false,
        msg: `Errore salvataggio esercizio: ${err.message}`,
      })
    } finally {
      setSalvataggioInCorso(false)
    }
  }

    async function handleEliminaEsercizio(ex) {
        setFeedback(null)
        setEliminazioneId(ex.id)

        try {
        await eliminaEsercizioScheda(utente, ex.rowIndex, webAppUrl)

        const baseHeader = eserciziRows[0] || headers
        const baseBody = (eserciziRows.slice(1) || []).filter(
            (_, idx) => idx !== ex.bodyIndex
        )
        const nuoveRows = [baseHeader, ...baseBody]

        if (onEserciziChange) {
            await onEserciziChange(nuoveRows)
        }

        if (editingItem?.id === ex.id) {
            chiudiForm()
        }

        setFeedback({
            ok: true,
            msg: `Esercizio "${ex.esercizio}" eliminato da ${ex.giorno}.`,
        })
        } catch (err) {
        setFeedback({
            ok: false,
            msg: `Errore eliminazione: ${err.message}`,
        })
        } finally {
        setEliminazioneId(null)
        }
    }

  return (
    <div className="card plan-page-card">
      <div className="user-page-topbar">
        <button type="button" className="btn-back" onClick={onBack}>
          ← Torna alla Home
        </button>
        <div className="user-page-topbar-right">
          <span className="user-page-badge">Scheda completa · {utente}</span>
          <button
            type="button"
            className="btn-primary-sm"
            onClick={() =>
              mostraForm && !editingItem
                ? chiudiForm()
                : apriNuovoEsercizio()
            }
          >
            {mostraForm && !editingItem ? 'Chiudi form' : '+ Nuovo esercizio'}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`form-feedback ${
            feedback.ok ? 'form-feedback-ok' : 'form-feedback-err'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {mostraForm && (
        <form className="checkin-form" onSubmit={handleSalvaEsercizio}>
          <div className="checkin-form-title">
            {editingItem
              ? `Modifica esercizio · ${editingItem.esercizio}`
              : `Nuovo esercizio · ${utente}`}
          </div>

          <div className="checkin-grid">
            <label className="form-field">
              <span>Giorno / Seduta *</span>
              <input
                type="text"
                list="giorni-esistenti"
                placeholder="es. Giorno A o Lunedì"
                value={formData.giorno}
                onChange={(e) => handleFieldChange('giorno', e.target.value)}
                required
              />
              <datalist id="giorni-esistenti">
                {giorni.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </label>

            <label className="form-field">
              <span>Esercizio *</span>
              <input
                type="text"
                placeholder="es. Trazioni"
                value={formData.esercizio}
                onChange={(e) => handleFieldChange('esercizio', e.target.value)}
                required
              />
            </label>

            <label className="form-field">
              <span>Serie</span>
              <input
                type="text"
                placeholder="es. 3"
                value={formData.serie}
                onChange={(e) => handleFieldChange('serie', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span>Ripetizioni</span>
              <input
                type="text"
                placeholder="es. 6,5,4 o 8-10"
                value={formData.ripetizioni}
                onChange={(e) => handleFieldChange('ripetizioni', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span>Carico</span>
              <input
                type="text"
                placeholder="es. Corpo libero o +10 kg"
                value={formData.carico}
                onChange={(e) => handleFieldChange('carico', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span>Elastico</span>
              <input
                type="text"
                placeholder="Nessuno / Rosso / Verde"
                value={formData.elastico}
                onChange={(e) => handleFieldChange('elastico', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span>Recupero (sec)</span>
              <input
                type="number"
                min="0"
                step="5"
                placeholder="es. 120"
                value={formData.pausaSec}
                onChange={(e) => handleFieldChange('pausaSec', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span>URL Media / Video</span>
              <input
                type="url"
                placeholder="https://..."
                value={formData.urlMedia}
                onChange={(e) => handleFieldChange('urlMedia', e.target.value)}
              />
            </label>
          </div>

          <label className="form-field" style={{ marginTop: '12px' }}>
            <span>Note</span>
            <textarea
              rows={2}
              placeholder="Esecuzione, cedimento, focus tecnico..."
              value={formData.note}
              onChange={(e) => handleFieldChange('note', e.target.value)}
            />
          </label>

          <div className="checkin-actions">
            <button
              type="button"
              className="btn-back"
              onClick={chiudiForm}
              disabled={salvataggioInCorso}
            >
              Annulla
            </button>
            <button
              type="submit"
              className="btn-primary-sm"
              disabled={salvataggioInCorso}
            >
              {salvataggioInCorso
                ? 'Salvataggio...'
                : editingItem
                ? 'Salva modifiche'
                : 'Aggiungi esercizio'}
            </button>
          </div>
        </form>
      )}

      <div className="plan-page-hero">
        <h1 className="user-page-title">Dettaglio Scheda Allenamento</h1>
        <div className="stats-row">
          <span className="stat-pill">Esercizi totali: {totaleEsercizi}</span>
          <span className="stat-pill">
            {giorni.length} {giorni.length === 1 ? 'giorno' : 'giorni'}
          </span>
        </div>
      </div>

      {totaleEsercizi === 0 ? (
        <p className="profile-meta" style={{ marginTop: '16px' }}>
          Nessun esercizio disponibile nella scheda. Aggiungi il primo esercizio con il pulsante in alto.
        </p>
      ) : (
        <>
          {giorni.length > 1 && (
            <div className="plan-day-tabs" style={{ marginTop: '16px' }}>
              <button
                type="button"
                className={`plan-tab ${giornoSelezionato === 'Tutti' ? 'active' : ''}`}
                onClick={() => setGiornoSelezionato('Tutti')}
              >
                Tutti
              </button>
              {giorni.map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`plan-tab ${giornoSelezionato === g ? 'active' : ''}`}
                  onClick={() => setGiornoSelezionato(g)}
                >
                  {g}
                </button>
              ))}
            </div>
          )}

          <div className="plan-days-container" style={{ marginTop: '16px' }}>
            {giorniVisibili.map((giorno) => (
              <div key={giorno} className="plan-day-group">
                <div className="plan-day-group-header">
                  <span className="plan-day-title" style={{ marginBottom: 0 }}>
                    {giorno} ({eserciziPerGiorno[giorno].length})
                  </span>
                  <button
                    type="button"
                    className="btn-back"
                    onClick={() => apriNuovoEsercizio(giorno)}
                  >
                    + Aggiungi a {giorno}
                  </button>
                </div>

                <div className="plan-page-list">
                  {eserciziPerGiorno[giorno].map((ex, idx) => (
                    <div key={ex.id} className="plan-page-item">
                      <div className="plan-page-item-top">
                        <div>
                          <span className="plan-page-index">#{idx + 1}</span>
                          <strong className="plan-page-ex-title">
                            {ex.esercizio}
                          </strong>
                        </div>

                        <div className="plan-page-actions">
                          {ex.urlMedia && ex.urlMedia.startsWith('http') && (
                            <a
                              href={ex.urlMedia}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="plan-media-link"
                            >
                              Apri media ↗
                            </a>
                          )}
                          {ex.pausaSec > 0 && onAvviaTimer && (
                            <button
                              type="button"
                              className="plan-timer-btn"
                              onClick={() => onAvviaTimer(ex.pausaSec)}
                            >
                              ⏱ {ex.pausaSec}s
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn-back"
                            onClick={() => apriModificaEsercizio(ex)}
                          >
                            Modifica
                          </button>
                          <button
                            type="button"
                            className="btn-back"
                            onClick={() => handleEliminaEsercizio(ex)}
                            disabled={eliminazioneId === ex.id}
                          >
                            {eliminazioneId === ex.id ? '...' : 'Elimina'}
                          </button>
                        </div>
                      </div>

                      <div className="plan-page-meta-grid">
                        <div>
                          <span className="plan-meta-label">Serie</span>
                          <div className="plan-meta-value">{ex.serie || '-'}</div>
                        </div>
                        <div>
                          <span className="plan-meta-label">Ripetizioni</span>
                          <div className="plan-meta-value">
                            {ex.ripetizioni || '-'}
                          </div>
                        </div>
                        <div>
                          <span className="plan-meta-label">Carico</span>
                          <div className="plan-meta-value">{ex.carico || '-'}</div>
                        </div>
                        <div>
                          <span className="plan-meta-label">Elastico</span>
                          <div className="plan-meta-value">
                            {ex.elastico || 'Nessuno'}
                          </div>
                        </div>
                        <div>
                          <span className="plan-meta-label">Recupero</span>
                          <div className="plan-meta-value">
                            {ex.pausaSec > 0 ? `${ex.pausaSec} sec` : '-'}
                          </div>
                        </div>
                      </div>

                      {ex.note && (
                        <div className="plan-exercise-note">
                          <strong>Note:</strong> {ex.note}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

export default PlanPage