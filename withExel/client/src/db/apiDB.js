export const DEFAULT_WEB_APP_URL =
  'https://script.google.com/macros/s/AKfycby4ecWDyHYbEQqsoh_kRqTW5P032Ue9JffhdH40pH5V8QFd6wbfl-4La458WWJ_NI6Sjg/exec'

/**
 * Legge una singola tab del Google Sheet tramite Apps Script doGet.
 * @param {string} tabName - Nome esatto della tab (es. "Utenti", "Luca_Esercizi", "Luca_DatiRaw")
 * @param {string} [webAppUrl] - URL del deployment /exec
 * @returns {Promise<{ tab: string, rows: string[][], headers: string[], records: Object[] }>}
 */
export async function fetchTab(tabName, webAppUrl = DEFAULT_WEB_APP_URL) {
  const nomePulito = String(tabName || '').trim()
  if (!nomePulito) {
    throw new Error('Nome tab non valido.')
  }

  const url = `${webAppUrl}?tab=${encodeURIComponent(nomePulito)}`
  const response = await fetch(url)

  if (!response.ok) {
    throw new Error(`Errore HTTP ${response.status} durante la lettura di "${nomePulito}".`)
  }

  const data = await response.json()

  if (data && data.error) {
    throw new Error(data.error)
  }

  const rows = Array.isArray(data.rows) ? data.rows : []
  const headers = rows.length > 0 ? rows[0].map((h) => String(h || '').trim()) : []
  const records = rowsToObjects(rows)

  return {
    tab: data.tab || nomePulito,
    rows,
    headers,
    records,
  }
}

/**
 * Invia una richiesta POST al Web App Google Apps Script.
 * Usa `text/plain;charset=utf-8` per evitare errori di preflight CORS.
 */
async function postToSheet(payload, webAppUrl = DEFAULT_WEB_APP_URL) {
  const response = await fetch(webAppUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw new Error(`Errore HTTP ${response.status} durante il salvataggio.`)
  }

  const data = await response.json().catch(() => ({ ok: true }))
  if (data && data.ok === false) {
    throw new Error(data.error || 'Errore sconosciuto da Google Apps Script.')
  }

  return data
}

/**
 * Converte una matrice di righe (con intestazioni alla prima riga) in array di oggetti.
 */
export function rowsToObjects(rows) {
  if (!Array.isArray(rows) || rows.length < 2) return []

  const [headers, ...bodyRows] = rows
  const cleanHeaders = headers.map((h, idx) => String(h || '').trim() || `col_${idx}`)

  return bodyRows.map((row, rowIndex) => {
    const obj = { _rowIndex: rowIndex + 2 } // Riga reale nel foglio (header = riga 1)
    cleanHeaders.forEach((key, colIndex) => {
      obj[key] = row[colIndex] !== undefined ? String(row[colIndex]).trim() : ''
    })
    return obj
  })
}

/**
 * Filtra le righe raw escludendo quelle completamente vuote.
 */
export function filterNonEmptyRawRows(rows, includeHeader = true) {
  if (!Array.isArray(rows) || rows.length === 0) return []

  if (!includeHeader) {
    return rows.filter((row) => row.some((cell) => String(cell || '').trim() !== ''))
  }

  const [header, ...body] = rows
  const nonEmptyBody = body.filter((row) =>
    row.some((cell) => String(cell || '').trim() !== '')
  )
  return [header, ...nonEmptyBody]
}

/**
 * Legge l'ultimo profilo aggiornato e tutto lo storico peso/foto di un utente dalla tab "Utenti".
 * Colonne: Utente | Peso_Kg | Altezza_Cm | Data_Aggiornamento | URL_Foto_Fisico | Note_Fisico
 */
export async function getProfiloUtente(nomeUtente, webAppUrl = DEFAULT_WEB_APP_URL) {
  const target = String(nomeUtente || '').trim().toLowerCase()
  if (!target) return null

  const { rows } = await fetchTab('Utenti', webAppUrl)
  if (rows.length < 2) return null

  const [, ...dati] = rows
  const storico = []

  dati.forEach((riga, idx) => {
    if (String(riga[0] || '').trim().toLowerCase() === target) {
      storico.push({
        id: storico.length + 1,
        _rowIndex: idx + 2, // Indice riga reale nel foglio Google
        utente: String(riga[0] || '').trim(),
        peso: String(riga[1] || '').trim(),
        altezza: String(riga[2] || '').trim(),
        aggiornamento: String(riga[3] || '').trim(),
        fotoUrl: String(riga[4] || '').trim(),
        note: String(riga[5] || '').trim(),
      })
    }
  })

  if (storico.length === 0) return null

  const attuale = storico[storico.length - 1]
  return {
    ...attuale,
    storico,
  }
}

/**
 * Legge la configurazione esercizi per un utente (`[Nome]_Esercizi`).
 */
export async function getEserciziUtente(nomeUtente, webAppUrl = DEFAULT_WEB_APP_URL) {
  const utente = String(nomeUtente || '').trim()
  const { rows, headers, records } = await fetchTab(`${utente}_Esercizi`, webAppUrl)

  const esercizi = records
    .filter((rec) => Object.keys(rec).some((k) => k !== '_rowIndex' && rec[k] !== ''))
    .map((rec) => ({
      ...rec,
      pausaSec:
        parseInt(
          rec.Pausa_Sec ||
            rec.pausa_sec ||
            (rows[0]?.indexOf('Pausa_Sec') >= 0
              ? rec[headers[rows[0].indexOf('Pausa_Sec')]]
              : 0),
          10
        ) || 0,
    }))

  return { rows, headers, esercizi }
}

/**
 * Legge i dati raw per un utente (`[Nome]_DatiRaw`).
 */
export async function getDatiRawUtente(nomeUtente, options = {}) {
  const utente = String(nomeUtente || '').trim()
  const opts = typeof options === 'boolean'
    ? { includeEmptyRows: options }
    : (options || {})

  const includeEmptyRows = opts.includeEmptyRows !== undefined ? Boolean(opts.includeEmptyRows) : true
  const webAppUrl = opts.webAppUrl || DEFAULT_WEB_APP_URL

  const { rows, headers } = await fetchTab(`${utente}_DatiRaw`, webAppUrl)
  const finalRows = includeEmptyRows ? rows : filterNonEmptyRawRows(rows, true)
  const records = rowsToObjects(finalRows)

  return {
    rows: finalRows,
    headers,
    records,
  }
}

export async function caricaDashboardUtente(nomeUtente, options = {}) {
  const utente = String(nomeUtente || '').trim()
  if (!utente) {
    throw new Error('Inserisci un nome utente valido.')
  }

  const opts = typeof options === 'boolean'
    ? { includeEmptyRawRows: options }
    : (options || {})

  const includeEmptyRawRows = opts.includeEmptyRawRows !== undefined ? Boolean(opts.includeEmptyRawRows) : true
  const webAppUrl = opts.webAppUrl || DEFAULT_WEB_APP_URL

  const [profilo, eserciziData, rawData] = await Promise.all([
    getProfiloUtente(utente, webAppUrl),
    getEserciziUtente(utente, webAppUrl),
    getDatiRawUtente(utente, { includeEmptyRawRows, webAppUrl }),
  ])

  return {
    utente,
    profilo,
    esercizi: eserciziData,
    raw: rawData,
  }
}

/* ============================================================================
   FUNZIONI DI SCRITTURA / MODIFICA (POST verso Google Apps Script)
   ============================================================================ */

/**
 * Aggiunge un nuovo check-in settimanale nella tab "Utenti".
 */
export async function aggiungiCheckinUtente(record, webAppUrl = DEFAULT_WEB_APP_URL) {
  return postToSheet(
    {
      action: 'addCheckin',
      utente: String(record.utente || '').trim(),
      peso: String(record.peso || '').trim(),
      altezza: String(record.altezza || '').trim(),
      data: String(record.data || record.aggiornamento || '').trim(),
      fotoUrl: String(record.fotoUrl || '').trim(),
      note: String(record.note || '').trim(),
    },
    webAppUrl
  )
}

/**
 * Modifica una riga esistente nella tab "Utenti" usando il suo `_rowIndex`.
 */
export async function modificaCheckinUtente(rowIndex, record, webAppUrl = DEFAULT_WEB_APP_URL) {
  if (!rowIndex || rowIndex < 2) {
    throw new Error('Indice riga non valido per la modifica.')
  }

  return postToSheet(
    {
      action: 'updateCheckin',
      rowIndex,
      utente: String(record.utente || '').trim(),
      peso: String(record.peso || '').trim(),
      altezza: String(record.altezza || '').trim(),
      data: String(record.data || record.aggiornamento || '').trim(),
      fotoUrl: String(record.fotoUrl || '').trim(),
      note: String(record.note || '').trim(),
    },
    webAppUrl
  )
}

/**
 * Aggiunge un esercizio nella tab `[Nome]_Esercizi`.
 */
export async function aggiungiEsercizioScheda(nomeUtente, esercizioData, webAppUrl = DEFAULT_WEB_APP_URL) {
  const utente = String(nomeUtente || '').trim()
  return postToSheet(
    {
      action: 'addEsercizio',
      tab: `${utente}_Esercizi`,
      record: esercizioData, // es. { Giorno, Esercizio, Serie, Ripetizioni, Carico, Elastico, Pausa_Sec, URL_Media, Note }
    },
    webAppUrl
  )
}

/**
 * Modifica una riga esistente nella tab `[Nome]_Esercizi` usando il suo `_rowIndex`.
 */
export async function modificaEsercizioScheda(nomeUtente, rowIndex, esercizioData, webAppUrl = DEFAULT_WEB_APP_URL) {
  const utente = String(nomeUtente || '').trim()
  if (!rowIndex || rowIndex < 2) {
    throw new Error('Indice riga esercizio non valido.')
  }

  return postToSheet(
    {
      action: 'updateEsercizio',
      tab: `${utente}_Esercizi`,
      rowIndex,
      record: esercizioData,
    },
    webAppUrl
  )
}

/**
 * Aggiunge una o più serie allenamento nella tab `[Nome]_DatiRaw`.
 * @param {string} nomeUtente
 * @param {Object|Object[]} righeRaw - Singolo oggetto o array di oggetti serie
 */
export async function aggiungiDatiRaw(nomeUtente, righeRaw, webAppUrl = DEFAULT_WEB_APP_URL) {
  const utente = String(nomeUtente || '').trim()
  const lista = Array.isArray(righeRaw) ? righeRaw : [righeRaw]

  return postToSheet(
    {
      action: 'addDatiRaw',
      tab: `${utente}_DatiRaw`,
      records: lista,
    },
    webAppUrl
  )
}

/**
 * Elimina una riga esistente dalla tab `[Nome]_Esercizi` usando il suo `_rowIndex`.
 */
export async function eliminaEsercizioScheda(
  nomeUtente,
  rowIndex,
  webAppUrl = DEFAULT_WEB_APP_URL
) {
  const utente = String(nomeUtente || '').trim()
  if (!rowIndex || rowIndex < 2) {
    throw new Error('Indice riga esercizio non valido per l’eliminazione.')
  }

  return postToSheet(
    {
      action: 'deleteEsercizio',
      tab: `${utente}_Esercizi`,
      rowIndex,
    },
    webAppUrl
  )
}

/**
 * Elimina una riga esistente nella tab "Utenti" usando il suo `_rowIndex`.
 */
export async function eliminaCheckinUtente(rowIndex, webAppUrl = DEFAULT_WEB_APP_URL) {
  if (!rowIndex || rowIndex < 2) {
    throw new Error('Indice riga non valido per l’eliminazione.')
  }

  return postToSheet(
    {
      action: 'deleteCheckin',
      rowIndex,
    },
    webAppUrl
  )
}