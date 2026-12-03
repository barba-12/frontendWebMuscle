import { useState, useEffect, useRef, useCallback } from 'react'
import { caricaDashboardUtente } from '../db/apiDB'
import User from '../components/User'

function Home() {
  const [utente, setUtente] = useState('Luca')
  const [mostraRigheVuote, setMostraRigheVuote] = useState(false)
  const [stato, setStato] = useState('Inizializzazione...')
  const [caricamento, setCaricamento] = useState(true)

  const [profilo, setProfilo] = useState(null)
  const [eserciziRows, setEserciziRows] = useState([])
  const [rawRows, setRawRows] = useState([])

  const [timerAttivo, setTimerAttivo] = useState(false)
  const intervalRef = useRef(null)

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
            const recordScelto = storico[1] || data.profilo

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
      ) : (
        <User profilo={profilo} />
      )}
      <div className="status-banner-inline">{stato}</div>
    </div>
  )
}

export default Home