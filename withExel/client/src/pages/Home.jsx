import { useState, useEffect, useRef, useCallback } from 'react'
import { caricaDashboardUtente } from '../db/apiDB'
import User from '../components/User'
import UserPage from '../pages/UserPage'
import Training from '../components/Training'
import TrainingPage from '../pages/TrainingPage'
import Plan from '../components/Plan'
import PlanPage from '../pages/PlanPage'

function Home() {
  const [utente, setUtente] = useState('Luca')
  const [mostraRigheVuote, setMostraRigheVuote] = useState(false)
  const [stato, setStato] = useState('Inizializzazione...')
  const [caricamento, setCaricamento] = useState(true)

const [mostraDettaglioUtente, setMostraDettaglioUtente] = useState(false)
const [mostraAllenamento, setMostraAllenamento] = useState(false)
const [mostraDettaglioScheda, setMostraDettaglioScheda] = useState(false)

  const [profilo, setProfilo] = useState(null)
  const [eserciziRows, setEserciziRows] = useState([])
  const [rawRows, setRawRows] = useState([])

  // Timer recupero in secondi
  const [secondiRimasti, setSecondiRimasti] = useState(0)
  const [timerAttivo, setTimerAttivo] = useState(false)
  const intervalRef = useRef(null)

  useEffect(() => {
    if (!timerAttivo) return

    intervalRef.current = setInterval(() => {
      setSecondiRimasti((prev) => {
        if (prev <= 1) {
          clearInterval(intervalRef.current)
          setTimerAttivo(false)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(intervalRef.current)
  }, [timerAttivo])

  useEffect(() => {
    return () => clearInterval(intervalRef.current)
  }, [])

  function avviaTimer(secondi) {
    const sec = parseInt(secondi, 10) || 0
    if (sec <= 0) return
    clearInterval(intervalRef.current)
    setSecondiRimasti(sec)
    setTimerAttivo(true)
  }

  function fermaTimer() {
    clearInterval(intervalRef.current)
    setTimerAttivo(false)
    setSecondiRimasti(0)
  }

  function formattaTempo(totSec) {
    const min = String(Math.floor(totSec / 60)).padStart(2, '0')
    const sec = String(totSec % 60).padStart(2, '0')
    return `${min}:${sec}`
  }

  const caricaDati = useCallback(
    async (nomeTarget = utente) => {
      const nomeUtente = String(nomeTarget || '').trim()
      if (!nomeUtente) return

      setCaricamento(true)
      setStato(`Caricamento dati dal foglio per ${nomeUtente}...`)

      try {
        const data = await caricaDashboardUtente(nomeUtente, {
          includeEmptyRawRows: mostraRigheVuote,
        })

        if (data.profilo) {
          const storico = Array.isArray(data.profilo.storico) ? data.profilo.storico : []
          // Prende il secondo record (indice 1); se non esiste ancora, usa l'ultimo disponibile
          const recordScelto = /*storico[1] || */data.profilo

          setProfilo({
            utente: recordScelto.utente || nomeUtente,
            peso: recordScelto.peso || '-',
            altezza: recordScelto.altezza || data.profilo.altezza || '-',
            aggiornamento: recordScelto.aggiornamento || '-',
            foto: recordScelto.fotoUrl || '',
            note: recordScelto.note || '-',
            storico,
          })
        } else {
          setProfilo(null)
        }

        setEserciziRows(Array.isArray(data.esercizi?.rows) ? data.esercizi.rows : [])
        setRawRows(Array.isArray(data.raw?.rows) ? data.raw.rows : [])

        setStato(`Dati sincronizzati per ${nomeUtente}.`)
      } catch (err) {
        setStato(`Errore di caricamento: ${err.message}`)
      } finally {
        setCaricamento(false)
      }
    },
    [utente, mostraRigheVuote]
  )

  // Caricamento automatico all'avvio della pagina
  useEffect(() => {
    caricaDati('Luca')
  }, [caricaDati])

  return (
    <div className="center-column">
      {caricamento && !profilo ? (
        <div className="card user-card-center">
          <p style={{ margin: 0, color: '#64748b' }}>Caricamento profilo di {utente}...</p>
        </div>
      ) : mostraDettaglioUtente ? (
        <UserPage
          profilo={profilo}
          onBack={() => setMostraDettaglioUtente(false)}
          onProfiloChange={setProfilo}
          onRecordAdded={(nuovoRecord) => {
            setProfilo((prev) => {
              if (!prev) return prev
              const storicoAggiornato = [...(prev.storico || []), nuovoRecord]
              return {
                ...prev,
                peso: nuovoRecord.peso || prev.peso,
                altezza: nuovoRecord.altezza || prev.altezza,
                aggiornamento: nuovoRecord.aggiornamento || prev.aggiornamento,
                foto: nuovoRecord.fotoUrl || prev.foto,
                note: nuovoRecord.note || prev.note,
                storico: storicoAggiornato,
              }
            })
          }}
        />
      ) : mostraAllenamento ? (
        <TrainingPage
          utente={utente}
          eserciziRows={eserciziRows}
          rawRows={rawRows}
          onRawChange={setRawRows}
          onAvviaTimer={avviaTimer}
          onBack={() => setMostraAllenamento(false)}
        />
      ) : mostraDettaglioScheda ? (
        <PlanPage
          utente={utente}
          eserciziRows={eserciziRows}
          onEserciziChange={setEserciziRows}
          onAvviaTimer={avviaTimer}
          onBack={() => setMostraDettaglioScheda(false)}
        />
      ) : (
        <>
          <User
            profilo={profilo}
            onOpenDetail={() => setMostraDettaglioUtente(true)}
          />

          <Training
            utente={utente}
            rawRows={rawRows}
            onOpenDetail={() => setMostraAllenamento(true)}
          />

          {(timerAttivo || secondiRimasti > 0) && (
            <div className="card timer-banner">
              <div>
                <span className="timer-label">Recupero in corso</span>
                <div className="timer-display">{formattaTempo(secondiRimasti)}</div>
              </div>
              <div className="timer-controls">
                <button
                  type="button"
                  className="btn-back"
                  onClick={() => avviaTimer(secondiRimasti + 15)}
                >
                  +15s
                </button>
                <button type="button" className="btn-back" onClick={fermaTimer}>
                  Reset
                </button>
              </div>
            </div>
          )}

          <Plan
            eserciziRows={eserciziRows}
            onAvviaTimer={avviaTimer}
            onOpenDetail={() => setMostraDettaglioScheda(true)}
          />
        </>
      )}

      <div className="status-banner-inline">{stato}</div>
    </div>
  )
}

export default Home