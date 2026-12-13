/**
 * ============================================================================
 * LECTOR ASE PWA · CONECTOR LIGERO CON GOOGLE DRIVE (Code.gs)
 * ============================================================================
 * Conecta la PWA con tu carpeta "LECTOR_ASE" y tu historial "LECTOR_ASE_APP_DATA".
 *
 * PUESTA EN MARCHA (una sola vez):
 * 1. Pega este archivo en un proyecto nuevo de https://script.google.com y guarda.
 * 2. Panel izquierdo: Servicios (+) → "Drive API" → Agregar.
 * 3. Elige la función "configurar", pulsa Ejecutar, acepta los permisos y copia
 *    el token que aparece en el registro de ejecución.
 * 4. Implementar → Nueva implementación → Aplicación web.
 *    Ejecutar como: Yo. Quién tiene acceso: Cualquier persona.
 *
 * SEGURIDAD: quien tenga a la vez la URL /exec y el token puede leer la carpeta
 * LECTOR_ASE y tu historial, y guardar reportes. No compartas el token. Para
 * cambiarlo, borra SECRET_TOKEN en Propiedades del script y ejecuta "configurar".
 * ============================================================================
 */

var CARPETA_LECTURAS = 'LECTOR_ASE';
var CARPETA_ESTADO = 'LECTOR_ASE_APP_DATA';
var MIME_GOOGLE_DOC = 'application/vnd.google-apps.document';
var MAX_PUENTES = 8;

/** Ejecútala a mano desde el editor: autoriza Drive, crea el token y comprueba la lectura. */
function configurar() {
  var props = PropertiesService.getScriptProperties();
  var token = props.getProperty('SECRET_TOKEN');
  if (!token) {
    token = Utilities.getUuid().replace(/-/g, '');
    props.setProperty('SECRET_TOKEN', token);
  }
  var listado = listarArchivosCarpeta_(obtenerCarpetaLecturas_());
  if (listado.puentes.length) {
    var doc = listado.puentes[0];
    leerContenidoMarkdown_(doc.fileId, doc.mimeType);
  }
  Logger.log('Lecturas encontradas: ' + listado.readings.map(function (r) { return r.id; }).join(', '));
  Logger.log('TU TOKEN (pégalo en Ajustes de la app y no lo compartas): ' + token);
}

/** GET: solo indica que el conector está vivo. Los datos van por POST, sin token en la URL. */
function doGet() {
  return responderJson_({ ok: true, app: 'Lector ASE', mensaje: 'Conector activo.' });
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
  var carpeta = carpetaViva_(CARPETA_LECTURAS);
  if (!carpeta) {
    throw new Error('No se encontró la carpeta "' + CARPETA_LECTURAS + '" en tu Google Drive.');
  }
  return carpeta;
}

function obtenerCarpetaEstado_(crearSiNoExiste) {
  var carpeta = carpetaViva_(CARPETA_ESTADO);
  if (carpeta) return carpeta;
  return crearSiNoExiste ? DriveApp.createFolder(CARPETA_ESTADO) : null;
}

function carpetaViva_(nombre) {
  var it = DriveApp.getFoldersByName(nombre);
  while (it.hasNext()) {
    var carpeta = it.next();
    if (!carpeta.isTrashed()) return carpeta;
  }
  return null;
}

function archivoVivo_(folder, nombre) {
  var it = folder.getFilesByName(nombre);
  while (it.hasNext()) {
    var archivo = it.next();
    if (!archivo.isTrashed()) return archivo;
  }
  return null;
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
    var detectedId = idLectura_(content, targetRef.title) || targetRef.id;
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
  // El token no da acceso al resto de tu Drive: solo a lo que esté en la carpeta de lecturas.
  if (!estaEnCarpeta_(file, obtenerCarpetaLecturas_().getId())) {
    throw new Error('Ese archivo no está en la carpeta ' + CARPETA_LECTURAS + '.');
  }
  var mime = file.getMimeType();
  var content = leerContenidoMarkdown_(fileId, mime);
  var id = idLectura_(content, file.getName()) || 'ASE-L001';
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

function estaEnCarpeta_(file, folderId) {
  var padres = file.getParents();
  while (padres.hasNext()) {
    if (padres.next().getId() === folderId) return true;
  }
  return false;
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

  // Todas las PUENTE se llaman igual: se identifican por dentro y queda la más nueva de cada número.
  var vistos = {};
  var readings = [];
  puentes.slice(0, MAX_PUENTES).concat(aseDocs).forEach(function (item) {
    if (item.puente) item.id = idDePuente_(item);
    if (vistos[item.id]) return;
    vistos[item.id] = true;
    readings.push(item);
  });

  return {
    puentes: puentes,
    readings: readings.slice(0, 20),
    retroFile: retroFile,
    nodosFile: nodosFile,
  };
}

/** Número de una PUENTE, recordado mientras el documento no cambie (exportar tarda). */
function idDePuente_(item) {
  var props = PropertiesService.getScriptProperties();
  var clave = 'id_' + item.fileId;
  var guardado = String(props.getProperty(clave) || '').split('|');
  if (guardado[0] === item.modifiedTime && guardado[1]) return guardado[1];
  var id = idLectura_(leerContenidoMarkdown_(item.fileId, item.mimeType), item.title) || item.title;
  props.setProperty(clave, item.modifiedTime + '|' + id);
  return id;
}

/** Manda la línea "SECCIÓN 2": la retroalimentación anterior también menciona números de lectura. */
function idLectura_(content, title) {
  var lineas = String(content || '').replace(/\\([=*_#\-\[\]().>!|`~+])/g, '$1').split('\n');
  for (var i = 0; i < lineas.length; i++) {
    if (!/^[^A-Za-z0-9]{0,24}SECCI[ÓO]N\s+2\b/i.test(lineas[i])) continue;
    for (var j = i + 1; j < Math.min(i + 12, lineas.length); j++) {
      var meta = lineas[j].match(/^[^A-Za-z0-9]*ID[*_\s]*:\s*(.+)$/);
      if (meta && extraerIdLectura_('', meta[1])) return extraerIdLectura_('', meta[1]);
    }
    return extraerIdLectura_('', lineas[i]) || extraerIdLectura_(content, title);
  }
  return extraerIdLectura_(content, title);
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
    // Sin respaldo en texto plano: sin Markdown, los subrayados guardados caerían en otro sitio.
    if (res.getResponseCode() !== 200) {
      throw new Error(
        'No se pudo exportar la lectura (HTTP ' + res.getResponseCode() + '). ' +
        'En Apps Script agrega el servicio "Drive API" (Servicios +).'
      );
    }
    return res.getContentText('UTF-8');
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
      var existing = archivoVivo_(folder, safeName);
      if (!existing) {
        folder.createFile(safeName, jsonContent, 'application/json');
        continue;
      }
      // Copia única de cómo estaba antes de que la app lo reescribiera por primera vez.
      if (!archivoVivo_(folder, 'respaldo__' + safeName)) {
        existing.makeCopy('respaldo__' + safeName, folder);
      }
      if (safeName === 'estado__tarjetas.json') {
        jsonContent = unirTarjetas_(existing.getBlob().getDataAsString('UTF-8'), jsonContent);
      }
      existing.setContent(jsonContent);
    }
  } finally {
    lock.releaseLock();
  }
}

/** No se pierden tarjetas: se conservan las que ese dispositivo no conoce; manda la repasada o la más reciente. */
function unirTarjetas_(antes, despues) {
  var viejas, envoltura, nuevas;
  try {
    viejas = JSON.parse(JSON.parse(antes).json);
    envoltura = JSON.parse(despues);
    nuevas = JSON.parse(envoltura.json);
  } catch (err) {
    return despues;
  }
  Object.keys(viejas).forEach(function (id) {
    var v = viejas[id];
    var n = nuevas[id];
    if (!n || (v.seen && !n.seen) || (!!v.seen === !!n.seen && (v.u || 0) > (n.u || 0))) nuevas[id] = v;
  });
  Object.keys(nuevas).forEach(function (id) {
    if (nuevas[id].lect === 'ASE-L000') delete nuevas[id]; // tarjetas de la demostración
  });
  envoltura.json = JSON.stringify(nuevas);
  return JSON.stringify(envoltura);
}

/* ---------- Utilidades y Seguridad ---------- */

function extraerIdLectura_(content, title) {
  var sample = String(title || '') + '\n' + String(content || '').slice(0, 1800);
  var m = sample.match(/ASE[-_ ]?L\s*(\d{1,4})/i);
  if (!m) return '';
  var n = parseInt(m[1], 10);
  return 'ASE-L' + (n < 100 ? ('00' + n).slice(-3) : String(n));
}

function verificarToken_(provided) {
  var expected = String(PropertiesService.getScriptProperties().getProperty('SECRET_TOKEN') || '').trim();
  if (!expected) {
    throw new Error('Falta el token: ejecuta la función "configurar" en Apps Script.');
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
