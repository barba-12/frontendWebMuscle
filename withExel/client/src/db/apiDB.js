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
 * Converte una matrice di righe (con intestazioni alla prima riga) in array di oggetti.
 * @param {string[][]} rows
 * @returns {Object[]}
 */
export function rowsToObjects(rows) {
  if (!Array.isArray(rows) || rows.length < 2) return []

  const [headers, ...bodyRows] = rows
  const cleanHeaders = headers.map((h, idx) => String(h || '').trim() || `col_${idx}`)

  return bodyRows.map((row, rowIndex) => {
    const obj = { _rowIndex: rowIndex + 2 } // Riga reale nel foglio (considerando header alla riga 1)
    cleanHeaders.forEach((key, colIndex) => {
      obj[key] = row[colIndex] !== undefined ? String(row[colIndex]).trim() : ''
    })
    return obj
  })
}

/**
 * Filtra le righe raw escludendo quelle completamente vuote.
 * @param {string[][]} rows - Matrice completa (inclusa intestazione) o solo righe dati
 * @param {boolean} [includeHeader=true]
 * @returns {string[][]}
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

/*
 * Legge l'ultimo profilo aggiornato e tutto lo storico peso/foto di un utente dalla tab "Utenti".
 * Colonne: Utente | Peso_Kg | Altezza_Cm | Data_Aggiornamento | URL_Foto_Fisico | Note_Fisico
 */
export async function getProfiloUtente(nomeUtente, webAppUrl = DEFAULT_WEB_APP_URL) {
  const target = String(nomeUtente || '').trim().toLowerCase()
  if (!target) return null

  const { rows } = await fetchTab('Utenti', webAppUrl)
  if (rows.length < 2) return null

  const [, ...dati] = rows
  const righeUtente = dati.filter(
    (r) => String(r[0] || '').trim().toLowerCase() === target
  )

  if (righeUtente.length === 0) return null

  const storico = righeUtente.map((riga, idx) => ({
    id: idx + 1,
    utente: String(riga[0] || '').trim(),
    peso: String(riga[1] || '').trim(),
    altezza: String(riga[2] || '').trim(),
    aggiornamento: String(riga[3] || '').trim(),
    fotoUrl: String(riga[4] || '').trim(),
    note: String(riga[5] || '').trim(),
  }))

  // L'ultima riga nel foglio è l'aggiornamento più recente
  const attuale = storico[storico.length - 1]

  return {
    ...attuale,
    storico,
  }
}

/**
 * Legge la configurazione esercizi per un utente (`[Nome]_Esercizi`).
 * @param {string} nomeUtente
 * @param {string} [webAppUrl]
 * @returns {Promise<{ rows: string[][], headers: string[], esercizi: Object[] }>}
 */
export async function getEserciziUtente(nomeUtente, webAppUrl = DEFAULT_WEB_APP_URL) {
  const utente = String(nomeUtente || '').trim()
  const { rows, headers, records } = await fetchTab(`${utente}_Esercizi`, webAppUrl)

  const esercizi = records
    .filter((rec) => Object.keys(rec).some((k) => k !== '_rowIndex' && rec[k] !== ''))
    .map((rec) => ({
      ...rec,
      pausaSec: parseInt(rec.Pausa_Sec || rec.pausa_sec || rows[0]?.indexOf('Pausa_Sec') >= 0 ? rec[headers[rows[0].indexOf('Pausa_Sec')]] : 0, 10) || 0,
    }))

  return { rows, headers, esercizi }
}

/**
 * Legge i dati raw per un utente (`[Nome]_DatiRaw`), con opzione di rimuovere le righe vuote.
 * @param {string} nomeUtente
 * @param {Object} [options]
 * @param {boolean} [options.includeEmptyRows=true]
 * @param {string} [options.webAppUrl]
 * @returns {Promise<{ rows: string[][], headers: string[], records: Object[] }>}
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

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (payload.action === "addCheckin") {
      const sheet = ss.getSheetByName("Utenti");
      if (!sheet) throw new Error("Tab Utenti non trovata");

      sheet.appendRow([
        payload.utente,
        payload.peso,
        payload.altezza,
        payload.data,
        payload.fotoUrl,
        payload.note
      ]);

      return ContentService
        .createTextOutput(JSON.stringify({ ok: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    throw new Error("Azione non riconosciuta");
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}