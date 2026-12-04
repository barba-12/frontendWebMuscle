import { useState, useMemo, useEffect } from 'react'
import { aggiungiDatiRaw, DEFAULT_WEB_APP_URL } from '../db/apiDB'

function getOggiFormattata() {
  const oggi = new Date()
  const gg = String(oggi.getDate()).padStart(2, '0')
  const mm = String(oggi.getMonth() + 1).padStart(2, '0')
  const aaaa = oggi.getFullYear()
  return `${gg}/${mm}/${aaaa}`
}

function creaSerieCompatta(numero, ripDefault = '') {
  return {
    serie: String(numero),
    ripetizioni: ripDefault,
    note: '',
  }
}

function TrainingPage({
  utente = 'Luca',
  eserciziRows = [],
  rawRows = [],
  onRawChange,
  onAvviaTimer,
  onBack,
  webAppUrl = DEFAULT_WEB_APP_URL,
}) {
  const [dataInput, setDataInput] = useState(getOggiFormattata())
  const [giornoSelezionato, setGiornoSelezionato] = useState('')
  const [sessioneEsercizi, setSessioneEsercizi] = useState([])
  const [salvataggioInCorso, setSalvataggioInCorso] = useState(false)
  const [feedback, setFeedback] = useState(null)

  // Estrae tutti gli esercizi della scheda raggruppati per giorno
  const { giorniDisponibili, eserciziPerGiorno } = useMemo(() => {
    if (!Array.isArray(eserciziRows) || eserciziRows.length < 2) {
      return { giorniDisponibili: [], eserciziPerGiorno: {} }
    }

    const [headers, ...body] = eserciziRows
    const cleanHeaders = headers.map((h) => String(h || '').trim().toLowerCase())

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

    const mappa = {}
    const ordineGiorni = []

    body.forEach((r, idx) => {
      if (!r.some((c) => String(c || '').trim() !== '')) return

      const giorno =
        idxGiorno >= 0 && String(r[idxGiorno] || '').trim()
          ? String(r[idxGiorno]).trim()
          : 'Giorno 1'

      if (!mappa[giorno]) {
        mappa[giorno] = []
        ordineGiorni.push(giorno)
      }

      const nome =
        String(r[idxEsercizio >= 0 ? idxEsercizio : 0] || '').trim() ||
        `Esercizio ${idx + 1}`
      const numSerie = Math.max(
        1,
        parseInt(idxSerie >= 0 ? String(r[idxSerie] || '').trim() : '1', 10) || 1
      )
      const ripDefault = idxRip >= 0 ? String(r[idxRip] || '').trim() : ''
      const caricoDefault =
        idxCarico >= 0 ? String(r[idxCarico] || '').trim() : ''
      const elasticoDefault =
        idxElastico >= 0 && String(r[idxElastico] || '').trim()
          ? String(r[idxElastico]).trim()
          : 'Nessuno'
      const pausaSec = idxPausa >= 0 ? parseInt(r[idxPausa], 10) || 0 : 0

      mappa[giorno].push({
        id: `${giorno}-${idx}-${nome}`,
        giorno,
        esercizio: nome,
        numSerie,
        ripDefault,
        caricoDefault,
        elasticoDefault,
        pausaSec,
      })
    })

    return { giorniDisponibili: ordineGiorni, eserciziPerGiorno: mappa }
  }, [eserciziRows])

  // Imposta il primo giorno disponibile se non ancora scelto o non più presente
  useEffect(() => {
    if (giorniDisponibili.length === 0) {
      setGiornoSelezionato('')
      return
    }
    if (!giornoSelezionato || !eserciziPerGiorno[giornoSelezionato]) {
      setGiornoSelezionato(giorniDisponibili[0])
    }
  }, [giorniDisponibili, eserciziPerGiorno, giornoSelezionato])

  // Ricostruisce le righe di serie quando cambia il giorno selezionato
  useEffect(() => {
    const listaGiorno = eserciziPerGiorno[giornoSelezionato] || []
    setSessioneEsercizi(
      listaGiorno.map((ex) => ({
        id: ex.id,
        giorno: ex.giorno,
        esercizio: ex.esercizio,
        carico: ex.caricoDefault,
        elastico: ex.elasticoDefault,
        ripDefault: ex.ripDefault,
        pausaSec: ex.pausaSec,
        righe: Array.from({ length: ex.numSerie }, (_, i) =>
          creaSerieCompatta(i + 1, ex.ripDefault)
        ),
      }))
    )
  }, [eserciziPerGiorno, giornoSelezionato])

  const { gruppiAllenamento, totaleSerie } = useMemo(() => {
    if (!Array.isArray(rawRows) || rawRows.length < 2) {
      return { gruppiAllenamento: [], totaleSerie: 0 }
    }

    const [headers, ...body] = rawRows
    const cleanHeaders = headers.map((h) => String(h || '').trim().toLowerCase())

    const idxData = cleanHeaders.findIndex(
      (h) => h === 'data' || h === 'giorno_data'
    )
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
    const idxNote = cleanHeaders.findIndex((h) => h === 'note')

    const mappaGruppi = new Map()
    let countSerie = 0

    body.forEach((r, idx) => {
      if (!r.some((c) => String(c || '').trim() !== '')) return
      countSerie++

      const data = idxData >= 0 ? String(r[idxData] || '').trim() : ''
      const giorno = idxGiorno >= 0 ? String(r[idxGiorno] || '').trim() : ''
      const esercizio =
        String(r[idxEsercizio >= 0 ? idxEsercizio : 0] || '').trim() ||
        'Esercizio'
      const serie = idxSerie >= 0 ? String(r[idxSerie] || '').trim() : ''
      const ripetizioni = idxRip >= 0 ? String(r[idxRip] || '').trim() : ''
      const carico = idxCarico >= 0 ? String(r[idxCarico] || '').trim() : ''
      const elastico = idxElastico >= 0 ? String(r[idxElastico] || '').trim() : ''
      const note = idxNote >= 0 ? String(r[idxNote] || '').trim() : ''

      const chiave = `${data.toLowerCase()}__${giorno.toLowerCase()}__${esercizio.toLowerCase()}`

      if (!mappaGruppi.has(chiave)) {
        mappaGruppi.set(chiave, {
          id: chiave,
          data,
          giorno,
          esercizio,
          serieList: [],
          noteList: [],
          ultimoOrdine: idx,
        })
      }

      const gruppo = mappaGruppi.get(chiave)
      gruppo.ultimoOrdine = idx
      gruppo.serieList.push({
        id: `${idx}-${serie || gruppo.serieList.length + 1}`,
        numero: serie || String(gruppo.serieList.length + 1),
        ripetizioni,
        carico,
        elastico,
      })
      if (note) gruppo.noteList.push(note)
    })

    const gruppiOrdinati = Array.from(mappaGruppi.values()).sort(
      (a, b) => b.ultimoOrdine - a.ultimoOrdine
    )

    return { gruppiAllenamento: gruppiOrdinati, totaleSerie: countSerie }
  }, [rawRows])

  function handleEsercizioMetaChange(exId, campo, valore) {
    setSessioneEsercizi((prev) =>
      prev.map((ex) => (ex.id === exId ? { ...ex, [campo]: valore } : ex))
    )
  }

  function handleSerieChange(exId, serieIdx, campo, valore) {
    setSessioneEsercizi((prev) =>
      prev.map((ex) => {
        if (ex.id !== exId) return ex
        const nuoveRighe = ex.righe.map((r, i) =>
          i === serieIdx ? { ...r, [campo]: valore } : r
        )
        return { ...ex, righe: nuoveRighe }
      })
    )
  }

  function handleAggiungiSerie(exId) {
    setSessioneEsercizi((prev) =>
      prev.map((ex) => {
        if (ex.id !== exId) return ex
        return {
          ...ex,
          righe: [
            ...ex.righe,
            creaSerieCompatta(ex.righe.length + 1, ex.ripDefault),
          ],
        }
      })
    )
  }

  function handleRimuoviSerie(exId) {
    setSessioneEsercizi((prev) =>
      prev.map((ex) => {
        if (ex.id !== exId || ex.righe.length <= 1) return ex
        return { ...ex, righe: ex.righe.slice(0, -1) }
      })
    )
  }

  function costruisciRigaRaw(recordObj) {
    const defaultHeaders = [
      'Data',
      'Giorno',
      'Esercizio',
      'Serie',
      'Ripetizioni',
      'Carico',
      'Elastico',
      'Note',
    ]
    const effectiveHeaders =
      Array.isArray(rawRows) && rawRows.length > 0 && rawRows[0].length > 0
        ? rawRows[0]
        : defaultHeaders

    const mappa = {
      data: recordObj.Data,
      giorno_data: recordObj.Data,
      giorno: recordObj.Giorno,
      day: recordObj.Giorno,
      seduta: recordObj.Giorno,
      esercizio: recordObj.Esercizio,
      nome: recordObj.Esercizio,
      serie: recordObj.Serie,
      ripetizioni: recordObj.Ripetizioni,
      reps: recordObj.Ripetizioni,
      carico: recordObj.Carico,
      peso: recordObj.Carico,
      elastico: recordObj.Elastico,
      note: recordObj.Note,
    }

    const row = effectiveHeaders.map((h) => {
      const key = String(h || '').trim().toLowerCase()
      return mappa[key] !== undefined ? mappa[key] : ''
    })

    return { effectiveHeaders, row }
  }

  async function handleSalvaAllenamento(e) {
    e.preventDefault()
    setFeedback(null)

    const dataPulita = String(dataInput || '').trim() || getOggiFormattata()
    const giornoPulito = String(giornoSelezionato || '').trim()
    const recordsDaSalvare = []

    sessioneEsercizi.forEach((ex) => {
      const caricoEsercizio = String(ex.carico || '').trim()
      const elasticoEsercizio = String(ex.elastico || '').trim() || 'Nessuno'

      ex.righe.forEach((r) => {
        const rip = String(r.ripetizioni || '').trim()
        const note = String(r.note || '').trim()

        if (rip || note) {
          recordsDaSalvare.push({
            Data: dataPulita,
            Giorno: giornoPulito,
            Esercizio: ex.esercizio,
            Serie: String(r.serie || '').trim(),
            Ripetizioni: rip,
            Carico: caricoEsercizio,
            Elastico: elasticoEsercizio,
            Note: note,
          })
        }
      })
    })

    if (recordsDaSalvare.length === 0) {
      setFeedback({
        ok: false,
        msg: 'Compila almeno una serie prima di salvare.',
      })
      return
    }

    setSalvataggioInCorso(true)

    try {
      await aggiungiDatiRaw(utente, recordsDaSalvare, webAppUrl)

      const nuoveRigheTabella = recordsDaSalvare.map(
        (rec) => costruisciRigaRaw(rec).row
      )
      const firstHeaders = costruisciRigaRaw(recordsDaSalvare[0]).effectiveHeaders

      if (onRawChange) {
        const baseHeader =
          Array.isArray(rawRows) && rawRows.length > 0
            ? rawRows[0]
            : firstHeaders
        const baseBody =
          Array.isArray(rawRows) && rawRows.length > 1 ? rawRows.slice(1) : []
        await onRawChange([baseHeader, ...baseBody, ...nuoveRigheTabella])
      }

      setFeedback({
        ok: true,
        msg: `Salvate ${recordsDaSalvare.length} serie (${giornoPulito || 'Sessione'}) su ${utente}_DatiRaw.`,
      })
    } catch (err) {
      setFeedback({
        ok: false,
        msg: `Errore salvataggio allenamento: ${err.message}`,
      })
    } finally {
      setSalvataggioInCorso(false)
    }
  }

  return (
    <div className="card training-page-card">
      <div className="user-page-topbar">
        <button type="button" className="btn-back" onClick={onBack}>
          ← Torna alla Home
        </button>
        <span className="user-page-badge">Allenamento · {utente}</span>
      </div>

      <div className="plan-page-hero">
        <h1 className="user-page-title">Registra Allenamento</h1>
        <div className="stats-row">
          {giornoSelezionato && (
            <span className="stat-pill">Giorno: {giornoSelezionato}</span>
          )}
          <span className="stat-pill">Esercizi: {sessioneEsercizi.length}</span>
          <span className="stat-pill">Serie loggate: {totaleSerie}</span>
        </div>
      </div>

      {feedback && (
        <div
          className={`form-feedback ${
            feedback.ok ? 'form-feedback-ok' : 'form-feedback-err'
          }`}
          style={{ marginTop: '14px' }}
        >
          {feedback.msg}
        </div>
      )}

      {giorniDisponibili.length > 0 && (
        <div className="plan-day-tabs" style={{ marginTop: '14px', marginBottom: 0 }}>
          {giorniDisponibili.map((g) => (
            <button
              key={g}
              type="button"
              className={`plan-tab ${giornoSelezionato === g ? 'active' : ''}`}
              onClick={() => {
                setFeedback(null)
                setGiornoSelezionato(g)
              }}
            >
              {g}
            </button>
          ))}
        </div>
      )}

      <form
        className="training-form"
        onSubmit={handleSalvaAllenamento}
        style={{ marginTop: '14px' }}
      >
        <div className="training-session-top">
          <div className="training-form-title" style={{ marginBottom: 0 }}>
            {giornoSelezionato ? `${giornoSelezionato} · ` : ''}
            {utente}_DatiRaw
          </div>

          <label className="form-field training-date-field">
            <span>Data</span>
            <input
              type="text"
              placeholder="GG/MM/AAAA"
              value={dataInput}
              onChange={(e) => setDataInput(e.target.value)}
            />
          </label>
        </div>

        {sessioneEsercizi.length === 0 ? (
          <p className="profile-meta" style={{ marginTop: '12px' }}>
            Nessun esercizio disponibile per questo giorno.
          </p>
        ) : (
          <div className="training-exercises-stack" style={{ marginTop: '12px' }}>
            {sessioneEsercizi.map((ex, exIdx) => (
              <div key={ex.id} className="training-exercise-block">
                <div className="training-exercise-head">
                  <div className="training-exercise-title-wrap">
                    <span className="plan-page-index">#{exIdx + 1}</span>
                    <strong>{ex.esercizio}</strong>
                  </div>

                  <div className="training-exercise-head-actions">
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
                      onClick={() => handleRimuoviSerie(ex.id)}
                      disabled={ex.righe.length <= 1}
                    >
                      -
                    </button>
                    <span className="training-set-count">{ex.righe.length}s</span>
                    <button
                      type="button"
                      className="btn-back"
                      onClick={() => handleAggiungiSerie(ex.id)}
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Carico ed Elastico condivisi per l'esercizio */}
                <div className="training-exercise-shared">
                  <label className="form-field training-shared-input">
                    <span>Carico</span>
                    <input
                      type="text"
                      placeholder="es. 60 kg"
                      value={ex.carico}
                      onChange={(e) =>
                        handleEsercizioMetaChange(
                          ex.id,
                          'carico',
                          e.target.value
                        )
                      }
                    />
                  </label>

                  <label className="form-field training-shared-input">
                    <span>Elastico</span>
                    <input
                      type="text"
                      placeholder="Nessuno"
                      value={ex.elastico}
                      onChange={(e) =>
                        handleEsercizioMetaChange(
                          ex.id,
                          'elastico',
                          e.target.value
                        )
                      }
                    />
                  </label>
                </div>

                {/* Righe compatte per ogni serie */}
                <div className="training-sets-compact">
                  {ex.righe.map((r, sIdx) => (
                    <div key={`${ex.id}-s-${sIdx}`} className="training-set-compact-row">
                      <span className="training-set-badge">S{r.serie}</span>

                      <input
                        type="text"
                        className="training-compact-input training-reps-input"
                        placeholder="Ripetizioni"
                        aria-label={`Ripetizioni serie ${r.serie} di ${ex.esercizio}`}
                        value={r.ripetizioni}
                        onChange={(e) =>
                          handleSerieChange(
                            ex.id,
                            sIdx,
                            'ripetizioni',
                            e.target.value
                          )
                        }
                      />

                      <input
                        type="text"
                        className="training-compact-input training-note-input"
                        placeholder="Note serie..."
                        aria-label={`Note serie ${r.serie} di ${ex.esercizio}`}
                        value={r.note}
                        onChange={(e) =>
                          handleSerieChange(ex.id, sIdx, 'note', e.target.value)
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="training-form-actions">
          <button
            type="submit"
            className="btn-primary-sm"
            disabled={salvataggioInCorso || sessioneEsercizi.length === 0}
          >
            {salvataggioInCorso ? 'Salvataggio...' : 'Salva allenamento'}
          </button>
        </div>
      </form>

      <div className="user-page-section">
        <h2 className="card-title">
          Allenamenti registrati ({gruppiAllenamento.length})
        </h2>

        {gruppiAllenamento.length === 0 ? (
          <p className="profile-meta">Nessuna serie registrata al momento.</p>
        ) : (
          <div className="training-log-list">
            {gruppiAllenamento.map((gruppo) => (
              <div key={gruppo.id} className="training-log-item">
                <div className="training-log-top">
                  <div>
                    <strong>{gruppo.esercizio}</strong>
                    {gruppo.giorno && (
                      <span className="profile-meta" style={{ marginLeft: '8px' }}>
                        · {gruppo.giorno}
                      </span>
                    )}
                    <span className="stat-pill" style={{ marginLeft: '8px' }}>
                      {gruppo.serieList.length}{' '}
                      {gruppo.serieList.length === 1 ? 'serie' : 'serie'}
                    </span>
                  </div>
                  {gruppo.data && (
                    <span className="profile-meta">{gruppo.data}</span>
                  )}
                </div>

                <div className="plan-pills" style={{ marginTop: '8px' }}>
                  {gruppo.serieList.map((s) => (
                    <span key={s.id} className="plan-pill-neutral">
                      S{s.numero}
                      {s.ripetizioni ? `: ${s.ripetizioni} rip` : ''}
                      {s.carico ? ` · ${s.carico}` : ''}
                      {s.elastico && s.elastico !== 'Nessuno'
                        ? ` (${s.elastico})`
                        : ''}
                    </span>
                  ))}
                </div>

                {gruppo.noteList.length > 0 && (
                  <div className="plan-exercise-note">
                    {gruppo.noteList.join(' · ')}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default TrainingPage