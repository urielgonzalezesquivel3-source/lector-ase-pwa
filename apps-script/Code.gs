/**
 * ============================================================================
 * LECTOR ASE PWA · CONECTOR LIGERO CON GOOGLE DRIVE (Code.gs)
 * ============================================================================
 * Pega este archivo en https://script.google.com para conectar tu PWA
 * (Safari iPhone y Escritorio) con tu carpeta "LECTOR_ASE" y tu respaldo
 * histórico "LECTOR_ASE_APP_DATA".
 *
 * SEGURIDAD:
 * 1. Define tu token privado en Propiedades del script (clave: SECRET_TOKEN)
 *    o reemplaza el valor de TOKEN_POR_DEFECTO aquí en tu proyecto privado de
 *    Apps Script (NUNCA subas tu token real a GitHub).
 * 2. Al implementar como Aplicación web:
 *    - Ejecutar como: Yo
 *    - Quién tiene acceso: Cualquier persona (necesario para CORS desde Safari;
 *      todas las peticiones exigen tu SECRET_TOKEN).
 * ============================================================================
 */

var TOKEN_POR_DEFECTO = 'CAMBIA_ESTE_TOKEN_PRIVADO';
var CARPETA_LECTURAS = 'LECTOR_ASE';
var CARPETA_ESTADO = 'LECTOR_ASE_APP_DATA';
var MIME_GOOGLE_DOC = 'application/vnd.google-apps.document';

/**
 * GET: Permite consultar la lectura activa PUENTE_VIVO_ASE vía query string
 * (?token=TU_TOKEN&action=latest) con respuesta JSON compatible con CORS.
 */
function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    verificarToken_(params.token || '');
    var action = params.action || 'sync_latest';
    return responderJson_(ejecutarAccion_(action, params));
  } catch (err) {
    return responderJson_({
      ok: false,
      error: String((err && err.message) || err),
    });
  }
}

/**
 * POST: Recibe JSON como text/plain;charset=utf-8 (evita bloqueo preflight OPTIONS en Safari/Chrome).
 * Soporta:
 * - save_session: Crea "RECUERDOS_ASE · <SESION> · <FECHA>" en LECTOR_ASE.
 * - sync_latest / ping / read_file / push_app_data.
 */
function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) || '{}';
    var payload = JSON.parse(raw);
    verificarToken_(payload.token || '');
    var action = payload.action || 'save_session';
    return responderJson_(ejecutarAccion_(action, payload));
  } catch (err) {
    return responderJson_({
      ok: false,
      error: String((err && err.message) || err),
    });
  }
}

/* ---------- Enrutador interno ---------- */

function ejecutarAccion_(action, payload) {
  if (action === 'ping') {
    return accionPing_();
  }
  if (action === 'sync_latest' || action === 'latest') {
    return accionSyncLatest_(payload.includeAppData !== false);
  }
  if (action === 'read_file') {
    return accionReadFile_(payload.fileId);
  }
  if (action === 'save_session') {
    return accionSaveSession_(payload);
  }
  if (action === 'push_app_data') {
    guardarAppData_(payload.appDataUpdates || {});
    return { ok: true };
  }
  throw new Error('Acción no reconocida: ' + action);
}

/* ---------- Operaciones principales en Drive ---------- */

function obtenerCarpetaLecturas_() {
  var it = DriveApp.getFoldersByName(CARPETA_LECTURAS);
  if (!it.hasNext()) {
    throw new Error('No se encontró la carpeta "' + CARPETA_LECTURAS + '" en tu Google Drive.');
  }
  return it.next();
}

function obtenerCarpetaEstado_(crearSiNoExiste) {
  var it = DriveApp.getFoldersByName(CARPETA_ESTADO);
  if (it.hasNext()) return it.next();
  return crearSiNoExiste ? DriveApp.createFolder(CARPETA_ESTADO) : null;
}

function accionPing_() {
  var folder = obtenerCarpetaLecturas_();
  var listado = listarArchivosCarpeta_(folder);
  var estadoFolder = obtenerCarpetaEstado_(false);
  var appDataCount = 0;
  if (estadoFolder) {
    var fit = estadoFolder.getFiles();
    while (fit.hasNext()) {
      var f = fit.next();
      if (f.getName().indexOf('estado__') === 0) appDataCount++;
    }
  }
  return {
    ok: true,
    folderName: folder.getName(),
    folderId: folder.getId(),
    readings: listado.readings,
    appDataCount: appDataCount,
  };
}

function accionSyncLatest_(includeAppData) {
  var folder = obtenerCarpetaLecturas_();
  var listado = listarArchivosCarpeta_(folder);

  // Prioridad 1: archivo más reciente llamado PUENTE_VIVO_ASE.md o Google Doc PUENTE_VIVO_ASE
  var targetRef = listado.puentes.length > 0
    ? listado.puentes[0]
    : (listado.readings.length > 0 ? listado.readings[0] : null);

  var activeReading = null;
  if (targetRef) {
    var content = leerContenidoMarkdown_(targetRef.fileId, targetRef.mimeType);
    var detectedId = extraerIdLectura_(content, targetRef.title) || targetRef.id;
    activeReading = {
      id: detectedId,
      fileId: targetRef.fileId,
      title: targetRef.title,
      content: content,
      modifiedTime: targetRef.modifiedTime,
      viewUrl: targetRef.viewUrl,
      puente: targetRef.puente,
    };
  }

  var retroDoc = null;
  if (listado.retroFile) {
    retroDoc = {
      title: listado.retroFile.title,
      content: leerContenidoMarkdown_(listado.retroFile.fileId, listado.retroFile.mimeType),
      modifiedTime: listado.retroFile.modifiedTime,
      viewUrl: listado.retroFile.viewUrl,
    };
  }

  var nodosDoc = null;
  if (listado.nodosFile) {
    nodosDoc = {
      title: listado.nodosFile.title,
      content: leerContenidoMarkdown_(listado.nodosFile.fileId, listado.nodosFile.mimeType),
    };
  }

  return {
    ok: true,
    folderName: folder.getName(),
    folderId: folder.getId(),
    readings: listado.readings,
    activeReading: activeReading,
    retroDoc: retroDoc,
    nodosDoc: nodosDoc,
    appData: includeAppData ? leerTodoAppData_() : undefined,
  };
}

function accionReadFile_(fileId) {
  if (!fileId) throw new Error('Falta fileId.');
  var file = DriveApp.getFileById(fileId);
  var mime = file.getMimeType();
  var content = leerContenidoMarkdown_(fileId, mime);
  var id = extraerIdLectura_(content, file.getName()) || 'ASE-L001';
  return {
    ok: true,
    activeReading: {
      id: id,
      fileId: file.getId(),
      title: file.getName(),
      content: content,
      modifiedTime: file.getLastUpdated().toISOString(),
      viewUrl: file.getUrl(),
      puente: /^PUENTE_VIVO_ASE/i.test(file.getName()),
    },
    appData: leerTodoAppData_(),
  };
}

function accionSaveSession_(payload) {
  var folder = obtenerCarpetaLecturas_();
  var readingId = String(payload.readingId || payload.session || 'ASE').trim();
  var now = new Date();
  var fecha = Utilities.formatDate(now, Session.getScriptTimeZone() || 'America/Mexico_City', 'yyyy-MM-dd HH-mm');
  var title = String(payload.title || ('RECUERDOS_ASE · ' + readingId + ' · ' + fecha)).trim();
  var content = String(payload.content || payload.report || '');
  if (!content.trim()) {
    throw new Error('El reporte de la sesión está vacío.');
  }

  var saved = crearGoogleDocEnCarpeta_(folder, title, content);

  if (payload.appDataUpdates) {
    guardarAppData_(payload.appDataUpdates);
  }

  return {
    ok: true,
    savedFile: saved,
  };
}

/* ---------- Lectura y exportación Markdown ---------- */

function listarArchivosCarpeta_(folder) {
  var puentes = [];
  var aseDocs = [];
  var retroFile = null;
  var nodosFile = null;

  var it = folder.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    if (f.isTrashed()) continue;
    var name = f.getName();
    var upper = name.toUpperCase();
    var item = {
      id: extraerIdLectura_('', name) || name,
      fileId: f.getId(),
      title: name,
      mimeType: f.getMimeType(),
      modifiedTime: f.getLastUpdated().toISOString(),
      viewUrl: f.getUrl(),
      puente: upper.indexOf('PUENTE_VIVO_ASE') === 0,
    };

    if (upper.indexOf('PUENTE_VIVO_ASE') === 0) {
      puentes.push(item);
    } else if (/^ASE[-_ ]?L\d+/i.test(name)) {
      aseDocs.push(item);
    } else if (upper.indexOf('RETRO_ASE') === 0 && !retroFile) {
      retroFile = item;
    } else if (upper.indexOf('NODOS_ASE_DATA_VIVA') === 0 && !nodosFile) {
      nodosFile = item;
    }
  }

  var byDateDesc = function (a, b) {
    return String(b.modifiedTime).localeCompare(String(a.modifiedTime));
  };
  puentes.sort(byDateDesc);
  aseDocs.sort(byDateDesc);

  var combined = puentes.concat(aseDocs);
  return {
    puentes: puentes,
    readings: combined.slice(0, 20),
    retroFile: retroFile,
    nodosFile: nodosFile,
  };
}

function leerContenidoMarkdown_(fileId, mimeType) {
  if (mimeType === MIME_GOOGLE_DOC) {
    var exportUrl =
      'https://www.googleapis.com/drive/v3/files/' +
      encodeURIComponent(fileId) +
      '/export?mimeType=' +
      encodeURIComponent('text/markdown');
    var res = UrlFetchApp.fetch(exportUrl, {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      muteHttpExceptions: true,
    });
    if (res.getResponseCode() === 200) {
      return res.getContentText('UTF-8');
    }
    return DocumentApp.openById(fileId).getBody().getText();
  }
  return DriveApp.getFileById(fileId).getBlob().getDataAsString('UTF-8');
}

function crearGoogleDocEnCarpeta_(folder, title, textContent) {
  var boundary = '-------aseBoundary' + new Date().getTime();
  var metadata = {
    name: title,
    parents: [folder.getId()],
    mimeType: MIME_GOOGLE_DOC,
  };
  var multipartBody =
    '--' + boundary + '\r\n' +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) + '\r\n' +
    '--' + boundary + '\r\n' +
    'Content-Type: text/plain; charset=UTF-8\r\n\r\n' +
    textContent + '\r\n' +
    '--' + boundary + '--';

  var res = UrlFetchApp.fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
    {
      method: 'post',
      contentType: 'multipart/related; boundary=' + boundary,
      payload: Utilities.newBlob(multipartBody, 'multipart/related; boundary=' + boundary).getBytes(),
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      muteHttpExceptions: true,
    }
  );

  if (res.getResponseCode() >= 200 && res.getResponseCode() < 300) {
    var created = JSON.parse(res.getContentText('UTF-8'));
    return {
      id: created.id,
      title: created.name,
      viewUrl: created.webViewLink || '',
    };
  }

  // Respaldo seguro como .md si la conversión multipart fallara
  var fallback = folder.createFile(title + '.md', textContent, 'text/markdown');
  return {
    id: fallback.getId(),
    title: fallback.getName(),
    viewUrl: fallback.getUrl(),
  };
}

/* ---------- Sincronización con LECTOR_ASE_APP_DATA (sin borrar nada) ---------- */

function leerTodoAppData_() {
  var out = {};
  var folder = obtenerCarpetaEstado_(false);
  if (!folder) return out;
  var it = folder.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    if (f.isTrashed()) continue;
    var name = f.getName();
    if (name.indexOf('estado__') === 0 && name.slice(-5) === '.json') {
      out[name] = f.getBlob().getDataAsString('UTF-8');
    }
  }
  return out;
}

function guardarAppData_(updates) {
  if (!updates || typeof updates !== 'object') return;
  var keys = Object.keys(updates);
  if (!keys.length) return;

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var folder = obtenerCarpetaEstado_(true);
    for (var i = 0; i < keys.length; i++) {
      var safeName = keys[i].replace(/[^A-Za-z0-9_.\-]/g, '_');
      if (safeName.indexOf('estado__') !== 0) continue;
      var jsonContent = String(updates[keys[i]]);
      var existing = folder.getFilesByName(safeName);
      if (existing.hasNext()) {
        existing.next().setContent(jsonContent);
      } else {
        folder.createFile(safeName, jsonContent, 'application/json');
      }
    }
  } finally {
    lock.releaseLock();
  }
}

/* ---------- Utilidades y Seguridad ---------- */

function extraerIdLectura_(content, title) {
  var sample = String(title || '') + '\n' + String(content || '').slice(0, 1800);
  var m = sample.match(/ASE[-_ ]?L\s*(\d{1,4})/i);
  if (!m) return '';
  var n = parseInt(m[1], 10);
  return 'ASE-L' + (n < 100 ? ('00' + n).slice(-3) : String(n));
}

function obtenerSecretToken_() {
  var prop = PropertiesService.getScriptProperties().getProperty('SECRET_TOKEN');
  return String(prop || TOKEN_POR_DEFECTO).trim();
}

function verificarToken_(provided) {
  var expected = obtenerSecretToken_();
  if (!expected || expected === 'CAMBIA_ESTE_TOKEN_PRIVADO') {
    throw new Error(
      'Configura tu SECRET_TOKEN en Propiedades del script (o reemplaza TOKEN_POR_DEFECTO en Code.gs) antes de usar el conector.'
    );
  }
  var a = String(provided || '');
  if (a.length !== expected.length) {
    throw new Error('Token de seguridad inválido.');
  }
  var diff = 0;
  for (var i = 0; i < expected.length; i++) {
    diff |= a.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  if (diff !== 0) {
    throw new Error('Token de seguridad inválido.');
  }
}

function responderJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
