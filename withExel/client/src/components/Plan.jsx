import { useState, useMemo } from 'react'

function Plan({ eserciziRows = [], onAvviaTimer, onOpenDetail }) {
  const [giornoAttivo, setGiornoAttivo] = useState('Tutti')

  const { giorni, eserciziPerGiorno, totaleEsercizi } = useMemo(() => {
    if (!Array.isArray(eserciziRows) || eserciziRows.length < 2) {
      return { giorni: [], eserciziPerGiorno: {}, totaleEsercizi: 0 }
    }

    const [headers, ...body] = eserciziRows
    const cleanHeaders = headers.map((h) => String(h || '').trim().toLowerCase())

    // Trova gli indici delle colonne in modo flessibile
    const idxGiorno = cleanHeaders.findIndex((h) => h === 'giorno' || h === 'day' || h === 'seduta')
    const idxEsercizio = cleanHeaders.findIndex((h) => h === 'esercizio' || h === 'nome')
    const idxSerie = cleanHeaders.findIndex((h) => h === 'serie')
    const idxRip = cleanHeaders.findIndex((h) => h === 'ripetizioni' || h === 'reps')
    const idxCarico = cleanHeaders.findIndex((h) => h === 'carico' || h === 'peso')
    const idxElastico = cleanHeaders.findIndex((h) => h === 'elastico')
    const idxPausa = cleanHeaders.findIndex((h) => h === 'pausa_sec' || h === 'pausa')
    const idxMedia = cleanHeaders.findIndex((h) => h === 'url_media' || h === 'media' || h === 'video')
    const idxNote = cleanHeaders.findIndex((h) => h === 'note')

    const raggruppati = {}
    let count = 0

    body.forEach((riga, index) => {
      const hasContent = riga.some((c) => String(c || '').trim() !== '')
      if (!hasContent) return

      const giorno =
        idxGiorno >= 0 && String(riga[idxGiorno] || '').trim()
          ? String(riga[idxGiorno]).trim()
          : 'Scheda Generale'

      const item = {
        id: index,
        giorno,
        esercizio: String(riga[idxEsercizio >= 0 ? idxEsercizio : 0] || '').trim() || 'Esercizio',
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
      giorni: Object.keys(raggruppati),
      eserciziPerGiorno: raggruppati,
      totaleEsercizi: count,
    }
  }, [eserciziRows])

  if (totaleEsercizi === 0) {
    return (
      <div className="card plan-card-center">
        <h2 className="card-title">Scheda Allenamento</h2>
        <p style={{ margin: 0, color: '#64748b', fontSize: '0.9rem' }}>
          Nessun esercizio caricato.
        </p>
      </div>
    )
  }

  const giorniVisibili =
    giornoAttivo === 'Tutti' || !eserciziPerGiorno[giornoAttivo]
      ? giorni
      : [giornoAttivo]

  return (
    <div className="card plan-card-center">
      <div className="plan-card-header">
        <div>
          <h2 className="card-title">Scheda Allenamento</h2>
          <span className="plan-subtitle">
            {totaleEsercizi} esercizi · {giorni.length}{' '}
            {giorni.length === 1 ? 'giorno' : 'giorni'}
          </span>
        </div>

        {onOpenDetail && (
          <button
            type="button"
            className="plan-detail-btn"
            onClick={onOpenDetail}
          >
            Dettagli →
          </button>
        )}
      </div>

      {/* Filtro rapido per giorno (visibile se ci sono più giorni) */}
      {giorni.length > 1 && (
        <div className="plan-day-tabs">
          <button
            type="button"
            className={`plan-tab ${giornoAttivo === 'Tutti' ? 'active' : ''}`}
            onClick={() => setGiornoAttivo('Tutti')}
          >
            Tutti
          </button>
          {giorni.map((g) => (
            <button
              key={g}
              type="button"
              className={`plan-tab ${giornoAttivo === g ? 'active' : ''}`}
              onClick={() => setGiornoAttivo(g)}
            >
              {g}
            </button>
          ))}
        </div>
      )}

      {/* Elenco esercizi divisi per giorno */}
      <div className="plan-days-container">
        {giorniVisibili.map((giorno) => (
          <div key={giorno} className="plan-day-group">
            <div className="plan-day-title">{giorno}</div>

            <div className="plan-exercise-list">
              {eserciziPerGiorno[giorno].map((ex) => (
                <div key={ex.id} className="plan-exercise-row">
                  <div className="plan-exercise-main">
                    <div className="plan-exercise-name">
                      {ex.esercizio}
                      {ex.urlMedia && ex.urlMedia.startsWith('http') && (
                        <a
                          href={ex.urlMedia}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="plan-media-link"
                          onClick={(e) => e.stopPropagation()}
                        >
                          Media ↗
                        </a>
                      )}
                    </div>

                    <div className="plan-pills">
                      {(ex.serie || ex.ripetizioni) && (
                        <span className="stat-pill">
                          {ex.serie ? `${ex.serie}×` : ''}
                          {ex.ripetizioni || '-'}
                        </span>
                      )}
                      {ex.carico && ex.carico !== '-' && (
                        <span className="plan-pill-neutral">{ex.carico}</span>
                      )}
                      {ex.elastico && ex.elastico !== 'Nessuno' && (
                        <span className="plan-pill-neutral">Elastico: {ex.elastico}</span>
                      )}
                    </div>

                    {ex.note && <div className="plan-exercise-note">{ex.note}</div>}
                  </div>

                  {ex.pausaSec > 0 && onAvviaTimer && (
                    <button
                      type="button"
                      className="plan-timer-btn"
                      onClick={() => onAvviaTimer(ex.pausaSec)}
                      title={`Avvia recupero di ${ex.pausaSec} secondi`}
                    >
                      ⏱ {ex.pausaSec}s
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default Plan