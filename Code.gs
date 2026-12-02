/**
 * ============================================================================
 *  PIXEL ARTE · Servidor de registros (Google Apps Script)
 * ============================================================================
 *  Este archivo se instala UNA SOLA VEZ y ya no se cambia.
 *  La página de tus clientes y tu panel viven en el index.html de GitHub:
 *  para actualizar cualquier cosa, solo reemplazas ese archivo.
 *
 *  Qué hace:
 *   - Guarda los registros en la hoja "Registros Pixel Arte", una pestaña por
 *     trámite. Si la página manda un trámite o un campo nuevo, crea la pestaña
 *     o la columna solo.
 *   - Guarda fotos y archivos en tu Drive (carpeta "Pixel Arte - Registros").
 *   - Le pasa a la página las listas (Escuelas, Carreras…) y tus ajustes.
 *   - Atiende tu panel cuando entras con PIN.
 *
 *  Seguridad y confiabilidad (versión 5):
 *   - Los registros se guardan de uno en uno (sin folios repetidos) y, si el
 *     celular reintenta, no se duplican.
 *   - Si muchos clientes envían a la vez, la página reintenta sola.
 *   - Las fotos de tus clientes solo las ves tú; la página solo muestra tus
 *     textos predeterminados.
 *   - Al eliminar un registro se borran sus fotos y archivos de tu carpeta
 *     (por completo si activas "Drive API" en Servicios; si no, a la papelera).
 *   - Tras 15 PIN incorrectos el panel se bloquea 10 minutos.
 *
 *  CÓMO INSTALARLO (mejor en computadora):
 *   1. script.google.com > "Nuevo proyecto". Borra lo que trae, pega TODO
 *      este archivo y guarda (💾).
 *   2. Arriba elige la función "instalar" y toca "Ejecutar".
 *      Revisar permisos > tu cuenta > "Configuración avanzada" > "Ir a…" > Permitir.
 *   3. "Implementar" > "Nueva implementación" > engrane > "Aplicación web".
 *      Ejecutar como: Yo.   Quién tiene acceso: Cualquier persona.   > Implementar.
 *   4. Copia la URL que termina en /exec y pégala en config.js de tu GitHub.
 *
 *  PARA BORRAR ARCHIVOS POR COMPLETO (sin pasar por la papelera):
 *   En el editor, a la izquierda: "Servicios" (+) > "Drive API" > Agregar.
 *
 *  SI YA LO TENÍAS INSTALADO: pega este archivo encima del anterior, guarda y
 *  haz "Implementar" > "Gestionar implementaciones" > lápiz > Versión:
 *  "Nueva versión" > Implementar. El link no cambia.
 * ============================================================================
 */

const VERSION_SERVIDOR = 6;
const NOMBRE_HOJA = 'Registros Pixel Arte';
const NOMBRE_CARPETA = 'Pixel Arte - Registros';
const CARPETA_TEXTOS = 'Textos predeterminados';
const CARPETA_VISTAS = 'Vistas previas (automático)';
const CARPETA_VISTAS_TEXTOS = 'Vistas de textos (automático)';
const CARPETA_TEMP = 'Subidas en curso (automático)';
const ESTADOS = ['Pendiente', 'Listo', 'Entregado'];
const ESPECIALES = ['Ajustes', 'Listas'];
const FIJAS = ['Folio', 'Fecha', 'Archivos', 'Estado', 'ID'];
const MIME_OK = /^image\/|pdf|msword|officedocument|^application\/octet-stream$/;

// Límites de protección (por si alguien abusa del link público)
const LIMITE_ENVIOS_MIN = 120;     // registros por minuto
const LIMITE_SUBIDAS_MIN = 300;    // archivos por minuto
const MAX_PESTANAS = 60;           // pestañas en la hoja
const MAX_SUBCARPETAS = 60;        // carpetas dentro de "Pixel Arte - Registros"
const MAX_FALLOS_PIN = 15;         // PIN incorrectos antes de bloquear 10 minutos
const MAX_TEXTOS_MB = 12;          // tamaño total de las imágenes de textos predeterminados (acción vieja)
const TROZO_SUBIDA = 9 * 1024 * 1024;     // cada parte de una subida grande (en base64)
const TROZO_DESCARGA = 6 * 1024 * 1024;   // cada parte de una descarga (bytes)
const MAX_VISTA_B64 = 3.5 * 1024 * 1024;   // vista previa (base64)

const AJUSTES_INICIALES = [
  ['Nombre del negocio', 'Pixel Arte'],
  ['PIN del panel', '1234'],
  ['Link de textos predeterminados (opcional)', ''],
  ['Link para clientes (QR)', ''],
  ['Versión listas (no cambiar)', '2']
];
const LISTAS_INICIALES = {
  'Escuelas': ["Centro de Actualización del Magisterio","Centro de Estudios de Posgrado","Centro de Estudios Profesionales Bonampak","Centro de Estudios Profesionales de Chiapas Fray Bartolomé de las Casas","Centro de Estudios Superiores Benemérito de las Américas","Centro de Estudios Superiores de Tapachula","Centro de Estudios Superiores Frailesca","Centro de Estudios Universitarios del Estado de Chiapas","Centro de Estudios Universitarios Siglo XXI","Centro de Investigaciones y Estudios Superiores en Antropología Social","Centro Profesional Universitario","Centro Universitario Chiapas \"Dr. Manuel Velasco Suárez\"","Centro Universitario Cultural del Soconusco","Centro Universitario del Valle de Chiapas","Centro Universitario en Formación Artística","Centro Universitario Interamericano del Pacífico","Centro Universitario Mesoamericano","Cocina+Arte Universidad","Colegio Libre de Chiapas","El Colegio de la Frontera Sur","Escuela Bancaria y Comercial","Escuela de Enfermería del Estado","Escuela de Estudios Superiores de Tuxtla","Escuela de Medicina Alternativa","Escuela de Terapia Física DIF","Escuela Gestalt de Arte y Diseño de Tuxtla","Escuela Normal de Ignacio Manuel Altamirano","Escuela Normal de Licenciatura en Educación Física de Tapachula","Escuela Normal de Licenciatura en Educación Física Pedro Reynol Ozuna Henning","Escuela Normal de Licenciatura en Educación Preescolar Lic. Manuel Larráinzar","Escuela Normal de Licenciatura en Educación Preescolar Rosario Castellanos","Escuela Normal de Licenciatura en Educación Primaria de Villaflores","Escuela Normal de Licenciatura en Educación Primaria del Estado de Tuxtla Gutiérrez","Escuela Normal de Licenciatura en Educación Primaria Dr. Manuel Velasco Suárez","Escuela Normal de Licenciatura en Educación Primaria Fray Matías de Córdoba","Escuela Normal de Licenciatura en Educación Rural Mactumactzá","Escuela Normal Superior de Chiapas","Escuela Superior de Educación Física de San Cristóbal de las Casas","Escuela Superior de Tapachula","Escuela Superior de Trabajo Social Jesús Aquino Juan","Instituto de Administración Pública de Chiapas","Instituto de Ciencias y Especialidades de Chiapas","Instituto de Educación Superior en Gastronomía y Arte Culinario de Tuxtla","Instituto de Especialización para la Competitividad","Instituto de Estudios Superiores Aduanales (Universidad SEUAT)","Instituto de Estudios Superiores de Chiapas","Instituto de Estudios Superiores de Mezcalapa","Instituto de Estudios Superiores del Sureste","Instituto de Estudios Superiores Frontera Sur","Instituto de Estudios Superiores Isima","Instituto de Estudios Superiores Manuel José de Rojas","Instituto de Estudios Superiores Sor Juana Inés de la Cruz","Instituto de Estudios Superiores Tomás de Aquino","Instituto de Posgrados en Educación de Chiapas","Instituto Nacional de Estudios Fiscales","Instituto para el Desarrollo y Actualización de Profesionales","Instituto Tecnológico de Comitán","Instituto Tecnológico de Frontera Comalapa","Instituto Tecnológico de la Construcción","Instituto Tecnológico de Tapachula","Instituto Tecnológico de Tuxtla Gutiérrez","Instituto Tecnológico Superior de Cintalapa","Instituto Tecnológico y de Estudios Superiores de Monterrey","Instituto Universitario de México","Universidad Autónoma Chapingo","Universidad Autónoma de Chiapas","Universidad CEPROG","Universidad CEUSS","Universidad de Chiapas","Universidad de Ciencia y Tecnología Descartes","Universidad de Ciencias y Artes de Chiapas","Universidad de Los Altos de Chiapas","Universidad del Pacífico de Chiapas","Universidad del Soconusco","Universidad del Sur","Universidad del Sureste de México","Universidad del Tacaná","Universidad del Valle de México","Universidad IEU","Universidad Interamericana para el Desarrollo","Universidad Intercultural de Chiapas","Universidad Linda Vista","Universidad Maya","Universidad Mesoamericana","Universidad Pablo Guardado Chávez","Universidad para el Bienestar Benito Juárez García","Universidad Pedagógica Nacional","Universidad Politécnica de Chiapas","Universidad Politécnica de Tapachula","Universidad Privada del Sur de México","Universidad San Marcos","Universidad Tecnológica de la Selva","Universidad Valle del Grijalva"],
  'Carreras': ["Licenciatura en Médico Cirujano","Licenciatura en Enfermería","Licenciatura en Cirujano Dentista / Odontología","Licenciatura en Químico Farmacobiólogo (QFB)","Licenciatura en Psicología (Clínica, Educativa e Infantil)","Licenciatura en Nutrición / Nutriología","Licenciatura en Fisioterapia y Rehabilitación","Licenciatura en Medicina Veterinaria y Zootecnia","Licenciatura en Trabajo Social","Licenciatura en Gerontología","Licenciatura en Salud Intercultural","Licenciatura en Medicina Integral y Salud Comunitaria","Licenciatura en Biología","Ingeniería Biomédica","Licenciatura en Cosmetología y Cosmiatría","Licenciatura en Derecho / Ciencias Jurídicas","Licenciatura en Criminología y Criminalística","Licenciatura en Ciencias de la Comunicación","Licenciatura en Relaciones Internacionales","Licenciatura en Sociología","Licenciatura en Antropología Social","Licenciatura en Historia","Licenciatura en Filosofía","Licenciatura en Lengua y Literatura Hispanoamericanas","Licenciatura en Enseñanza del Inglés / Idiomas","Licenciatura en Derechos Humanos","Licenciatura en Comunicación Intercultural","Licenciatura en Lengua y Cultura","Licenciatura en Arqueología","Licenciatura en Desarrollo Municipal y Gobernabilidad","Licenciatura en Ciencias Políticas y Administración Pública","Licenciatura en Periodismo","Licenciatura en Gestión para el Desarrollo y la Diversidad","Licenciatura en Justicia Social","Licenciatura en Bienestar Humano y Comunitario","Licenciatura en Educación Primaria","Licenciatura en Pedagogía","Licenciatura en Educación Preescolar","Licenciatura en Educación Física y Deportes","Licenciatura en Educación Especial / Inclusiva","Licenciatura en Educación Secundaria (diversas especialidades)","Licenciatura en Educación Bilingüe Intercultural","Licenciatura en Puericultura y Desarrollo Infantil","Licenciatura en Formación e Innovación Docente","Licenciatura en Tecnologías de la Información Aplicadas a la Educación","Licenciatura en Administración de Empresas","Licenciatura en Contaduría Pública / Finanzas","Licenciatura en Comercio e Internacionalización / Comercio Exterior","Licenciatura en Marketing Digital y Mercadotecnia","Ingeniería en Gestión Empresarial","Licenciatura en Economía","Licenciatura en Administración Turística","Ingeniería en Logística y Cadena de Suministro","Licenciatura en Finanzas y Banca","Licenciatura en Gestión de la MiPyME","Licenciatura en Publicidad y Relaciones Públicas","Licenciatura en Mercadotecnia e Innovación Comercial","Licenciatura en Negocios Digitales","Licenciatura en Gerencia Social","Licenciatura en Administración de Empresas Turísticas","Licenciatura en Desarrollo Socioeconómico","Licenciatura en Auditoría e Impuestos","Licenciatura en Comercio Electrónico","Ingeniería en Sistemas Computacionales","Ingeniería Industrial","Ingeniería en Desarrollo y Tecnologías de Software","Ingeniería Mecatrónica","Ingeniería Electrónica","Ingeniería Eléctrica","Ingeniería Mecánica","Ingeniería en Inteligencia Artificial y Ciencia de Datos","Ingeniería Informática","Ingeniería en Telecomunicaciones","Ingeniería en Ciberseguridad","Ingeniería en Manufactura Avanzada","Ingeniería en Nanotecnología","Ingeniería Ferroviaria","Ingeniería en Semiconductores","Arquitectura de Sistemas con IA Generativa","Ingeniería Química","Licenciatura en Arquitectura","Ingeniería Civil","Ingeniería Topográfica e Hidrología","Ingeniería Geomática","Licenciatura en Ciencias de la Tierra","Licenciatura en Diseño de Interiores y Urbanismo","Ingeniería en Infraestructura y Desarrollo Comunitario","Ingeniería en Geología / Geofísica","Ingeniería Agrónoma (Fitotecnia, Zootecnia, Horticultura)","Ingeniería Ambiental y Ecología","Ingeniería en Energías Renovables / Desarrollo Sostenible","Ingeniería Biotecnológica / Bioquímica","Ingeniería Agroindustrial / Industrias Alimentarias","Ingeniería Forestal","Ingeniería en Innovación Agrícola Sustentable","Licenciatura en Gastronomía / Culinaria","Licenciatura en Turismo Sustentable / Turismo Alternativo","Licenciatura en Artes Visuales y Plásticas","Licenciatura en Música / Jazz y Música Popular","Licenciatura en Artes Escénicas y Teatro"]
};

/* ---------------------------------------------------------------------------
   Ejecuta esta función UNA vez desde el editor (crea la hoja y las carpetas)
   --------------------------------------------------------------------------- */
function instalar() {
  const ss = libro_();
  const carpeta = carpetaPrincipal_();
  subcarpeta_(CARPETA_TEXTOS);
  olvidarConfig_();
  Logger.log('Listo ✓  Hoja de cálculo: ' + ss.getUrl());
  Logger.log('Carpeta de archivos: ' + carpeta.getUrl());
  Logger.log('Ahora: Implementar > Nueva implementación > Aplicación web.');
}

/* ---------------------------------------------------------------------------
   Entradas de la aplicación web
   --------------------------------------------------------------------------- */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.accion) {
    try {
      if (p.accion === 'config') return json_(Object.assign({ ok: true }, config_()));
      if (p.accion === 'imagenes') return json_({ ok: true, imagenes: imagenes_() });
      if (p.accion === 'ping') return json_({ ok: true, version: VERSION_SERVIDOR });
      // Muy rápido (no abre la hoja): el panel lo consulta seguido para saber si hay registros nuevos
      if (p.accion === 'cambios') return json_({ ok: true, c: PropertiesService.getScriptProperties().getProperty('CAMBIOS') || '0', version: VERSION_SERVIDOR });
      if (p.accion === 'textos') return json_(Object.assign({ ok: true }, textos_()));
      if (p.accion === 'texto') return json_(Object.assign({ ok: true }, imagenTexto_(p)));
      return json_({ ok: false, error: 'Acción desconocida' });
    } catch (err) {
      return json_(respuestaError_(err));
    }
  }
  // Alguien abrió el link del servidor directo: le damos el link de la página de registro
  let link = '';
  try { link = valorAjuste_('link para clientes'); } catch (err) {}
  const boton = /^https:\/\//.test(link) && !/script\.google\.com/.test(link)
    ? '<p><a href="' + html_(link) + '" target="_top" style="display:inline-block;background:#4b2bd0;color:#fff;padding:14px 22px;border-radius:14px;text-decoration:none;font-weight:700">Abrir la página de registro</a></p>'
    : '';
  return HtmlService.createHtmlOutput(
    '<div style="font-family:system-ui,sans-serif;padding:28px 18px;text-align:center;color:#1d1730">' +
    '<h2 style="margin:0 0 8px">Pixel Arte</h2><p style="color:#6c6680">El servidor está funcionando ✓</p>' + boton + '</div>')
    .setTitle('Pixel Arte')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

const ACCIONES_POST = {
  subir: function (d) { return subir_(d); },
  enviar: function (d) { return enviar_(d); },
  entrar: function (d) { return entrar_(d); },
  listar: function (d) { return listar_(d); },
  estado: function (d) { return estado_(d); },
  eliminar: function (d) { return eliminar_(d); },
  ajuste: function (d) { return guardarAjuste_(d); },
  listas: function (d) { return guardarListas_(d); },
  eliminarEstado: function (d) { return eliminarEstado_(d); },
  vistas: function (d) { return vistas_(d); },
  guardarVista: function (d) { return guardarVistaPin_(d); },
  archivo: function (d) { return archivo_(d); }
};

function doPost(e) {
  try {
    let d;
    try { d = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
    catch (err) { throw error_('Los datos llegaron incompletos. Intenta de nuevo.', 'datos', true); }
    if (!d || typeof d !== 'object') throw error_('Datos inválidos', 'datos');
    const f = ACCIONES_POST.hasOwnProperty(d.accion) ? ACCIONES_POST[d.accion] : null;
    if (!f) throw new Error('Acción desconocida');
    return json_(Object.assign({ ok: true }, f(d) || {}));
  } catch (err) {
    return json_(respuestaError_(err));
  }
}

/* ---------------------------------------------------------------------------
   Para la página de clientes
   --------------------------------------------------------------------------- */
function config_() {
  const cache = CacheService.getScriptCache();
  const guardado = cache.get('config_v4');
  if (guardado) { try { return JSON.parse(guardado); } catch (err) {} }
  const ajustes = {};
  filasAjustes_().forEach(function (r) { if (!/^pin/i.test(r[0])) ajustes[r[0]] = r[1]; });
  let textos = 0;
  try { textos = imagenesDe_(carpetaTextos_()).length; } catch (err) {}
  const c = { version: VERSION_SERVIDOR, ajustes: ajustes, listas: listas_(), textos: textos };
  try { const t = JSON.stringify(c); if (t.length < 90000) cache.put('config_v4', t, 120); } catch (err) {}
  return c;
}
function olvidarConfig_() { try { CacheService.getScriptCache().remove('config_v4'); } catch (err) {} }

// Solo las imágenes de "Textos predeterminados" (nunca las fotos de los clientes)
function imagenes_() {
  const out = [];
  let total = 0;
  imagenesDe_(carpetaTextos_()).forEach(function (f) {
    if (out.length >= 15) return;
    const peso = f.getSize();
    if (peso > 4 * 1024 * 1024 || total + peso > MAX_TEXTOS_MB * 1024 * 1024) return;
    total += peso;
    const b = f.getBlob();
    out.push({ nombre: f.getName(), src: 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()) });
  });
  return out;
}

// Sube un archivo tal cual (calidad original, sin comprimir).
// Los archivos grandes llegan por partes: cada parte se guarda un momento en "Subidas en curso" y al llegar
// la última se arma el archivo completo. Si el celular reintenta una parte, se reemplaza (no se duplica).
function subir_(d) {
  limitar_('subir', LIMITE_SUBIDAS_MIN);
  const uid = limpiar_(d.uid, 60);
  const cache = CacheService.getScriptCache();
  if (uid) { const ya = cache.get('up_' + uid); if (ya) return { url: ya, duplicado: true }; }
  const mime = limpiar_(d.mime, 120) || 'application/octet-stream';
  if (!MIME_OK.test(mime)) throw new Error('Tipo de archivo no permitido');
  const partes = Math.max(1, Math.min(30, Math.floor(Number(d.partes) || 1)));
  const parte = Math.max(0, Math.min(partes - 1, Math.floor(Number(d.parte) || 0)));
  const data = String(d.data || '');
  if (!data) throw new Error('El archivo llegó vacío. Intenta de nuevo.');
  if (data.length > (partes > 1 ? TROZO_SUBIDA : 28 * 1024 * 1024)) throw new Error('El archivo es demasiado grande');
  if (partes > 1 && !uid) throw new Error('Falta el identificador de la subida');
  if (partes > 1 && parte < partes - 1) {
    const temp = subcarpeta_(CARPETA_TEMP), nombreParte = uid + '.' + parte;
    const viejas = temp.getFilesByName(nombreParte);
    while (viejas.hasNext()) borrarArchivo_(viejas.next());
    temp.createFile(Utilities.newBlob(data, 'text/plain', nombreParte));
    return { parte: parte };
  }
  let completo = data;
  const temporales = [];
  if (partes > 1) {
    const temp = subcarpeta_(CARPETA_TEMP), trozos = [];
    for (let i = 0; i < partes - 1; i++) {
      const it = temp.getFilesByName(uid + '.' + i);
      if (!it.hasNext()) throw error_('Se perdió una parte del archivo. Se volverá a enviar completo.', 'parte');
      const t = it.next();
      temporales.push(t);
      trozos.push(t.getBlob().getDataAsString());
    }
    trozos.push(data);
    completo = trozos.join('');
    if (completo.length > 42 * 1024 * 1024) throw new Error('El archivo es demasiado grande (máximo 30 MB)');
  }
  let bytes;
  try { bytes = Utilities.base64Decode(completo); }
  catch (err) { throw error_('El archivo llegó incompleto. Intenta de nuevo.', partes > 1 ? 'parte' : 'datos', partes === 1); }
  completo = null;
  const nombre = limpiarArchivo_(d.nombre) || 'archivo';
  const archivo = carpetaSubida_(d.carpeta).createFile(Utilities.newBlob(bytes, mime, nombre));
  bytes = null;
  const url = archivo.getUrl();
  if (uid) cache.put('up_' + uid, url, 21600);
  temporales.forEach(function (t) { try { borrarArchivo_(t); } catch (err) {} });
  // Vista previa liviana: sirve para ver las fotos en el panel sin descargar la original
  if (d.vista && /^image\//.test(mime)) { try { guardarVista_(archivo.getId(), String(d.vista)); } catch (err) {} }
  if (partes > 1) { try { limpiarTemporales_(); } catch (err) {} }
  return { url: url };
}

function guardarVista_(id, b64, carpeta) {
  if (!b64 || b64.length > MAX_VISTA_B64) return false;
  carpeta = carpeta || carpetaVistas_(true);
  const nombre = id + '.jpg';
  const viejas = carpeta.getFilesByName(nombre);
  while (viejas.hasNext()) borrarArchivo_(viejas.next());
  carpeta.createFile(Utilities.newBlob(Utilities.base64Decode(b64), 'image/jpeg', nombre));
  return true;
}

// Partes de subidas que nunca se terminaron (más de un día): se borran
function limpiarTemporales_() {
  const it = carpetaPrincipal_().getFoldersByName(CARPETA_TEMP);
  if (!it.hasNext()) return;
  const files = it.next().getFiles(), limite = Date.now() - 24 * 3600 * 1000;
  let n = 0;
  while (files.hasNext() && n < 25) {
    const f = files.next();
    if (f.getDateCreated().getTime() < limite) { borrarArchivo_(f); n++; }
  }
}

function enviar_(d) {
  limitar_('enviar', LIMITE_ENVIOS_MIN);
  const tramite = limpiarHoja_(d.tramite);
  if (!tramite || esEspecial_(tramite)) throw new Error('Trámite inválido');
  const fijas = FIJAS.map(function (x) { return x.toLowerCase(); });
  const vistos = {};
  const campos = (Array.isArray(d.campos) ? d.campos : []).map(function (c) {
    return { k: limpiar_(c && c.k, 80), v: limpiarValor_(c && c.v, 3000) };
  }).filter(function (c) {
    const kl = c.k.toLowerCase();
    if (!c.k || fijas.indexOf(kl) >= 0 || vistos[kl]) return false;
    vistos[kl] = 1; return true;
  }).slice(0, 60);
  if (!campos.length) throw new Error('No llegaron datos');
  const archivos = (Array.isArray(d.archivos) ? d.archivos : []).map(String)
    .filter(function (u) { return /^https:\/\/(drive|docs)\.google\.com\/[-\w\/?=&.%]+$/.test(u); }).slice(0, 10);
  const id = limpiar_(d.id, 60) || Utilities.getUuid();

  const ss = libro_();
  return conLock_(function () {
    const claves = campos.map(function (c) { return c.k; });
    let sh = hojaPorNombre_(ss, tramite);
    if (!sh && ss.getSheets().length >= MAX_PESTANAS) throw new Error('La hoja llegó al máximo de pestañas. Avísale al negocio.');
    if (!sh) sh = hojaTramite_(ss, tramite, claves, archivos.length > 0);
    let head = encabezados_(sh);
    const faltan = claves.filter(function (k) { return head.indexOf(k) < 0; });
    if (archivos.length && head.indexOf('Archivos') < 0) faltan.push('Archivos');
    ['Folio', 'Fecha', 'Estado', 'ID'].forEach(function (k) { if (head.indexOf(k) < 0) faltan.push(k); });
    if (faltan.length) { asegurarColumnas_(sh, faltan); head = encabezados_(sh); }

    // Si el celular reintentó el envío, no se duplica
    const idCol = head.indexOf('ID') + 1, folioCol = head.indexOf('Folio') + 1;
    if (sh.getLastRow() > 1) {
      const ids = sh.getRange(2, idCol, sh.getLastRow() - 1, 1).getDisplayValues();
      for (let i = ids.length - 1; i >= 0; i--) {
        if (ids[i][0] === id) return { folio: sh.getRange(i + 2, folioCol).getDisplayValue(), duplicado: true };
      }
    }
    const folio = siguienteFolio_(ss);
    const fecha = Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone() || Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
    // Links separados por espacio: la fila queda de una sola línea (antes, 5 fotos = fila de 5 renglones)
    const valores = { Folio: folio, Fecha: fecha, Estado: 'Pendiente', ID: id, Archivos: archivos.join(' ') };
    campos.forEach(function (c) { valores[c.k] = c.v; });
    sh.appendRow(head.map(function (h) { return texto_(valores[h]); }));
    try { sh.getRange(sh.getLastRow(), head.indexOf('Estado') + 1).setDataValidation(reglaEstado_()); } catch (err) {}
    marcarCambio_();
    return { folio: folio };
  });
}

/* ---------------------------------------------------------------------------
   Para el panel con PIN
   --------------------------------------------------------------------------- */
function entrar_(d) {
  revisarPin_(d.pin);
  return { negocio: valorAjuste_('nombre') || 'Pixel Arte', libro: libro_().getUrl(), carpeta: carpetaPrincipal_().getUrl(), version: VERSION_SERVIDOR };
}

function listar_(d) {
  revisarPin_(d.pin);
  const ss = libro_();
  const tablas = ss.getSheets()
    .filter(function (s) { return !esEspecial_(s.getName()) && s.getLastRow() >= 1; })
    .map(function (s) { return { nombre: s.getName(), filas: s.getDataRange().getDisplayValues() }; });
  return { tablas: tablas, ajustes: filasAjustes_(), listas: listas_(), libro: ss.getUrl(), carpeta: carpetaPrincipal_().getUrl(), version: VERSION_SERVIDOR,
    drive: driveAvanzado_(), cambios: PropertiesService.getScriptProperties().getProperty('CAMBIOS') || '0' };
}

function estado_(d) {
  revisarPin_(d.pin);
  if (ESTADOS.indexOf(d.estado) < 0) throw new Error('Estado inválido');
  return conLock_(function () {
    const ub = ubicar_(d.hoja, d.id, d.fila, d.folio);
    if (!ub.cols.Estado) throw new Error('Falta la columna Estado en ' + d.hoja);
    ub.sh.getRange(ub.fila, ub.cols.Estado).setValue(d.estado);
    marcarCambio_();
    return {};
  });
}

function eliminar_(d) {
  revisarPin_(d.pin);
  const texto = conLock_(function () {
    const ub = ubicar_(d.hoja, d.id, d.fila, d.folio);
    const t = ub.cols.Archivos ? String(ub.sh.getRange(ub.fila, ub.cols.Archivos).getDisplayValue() || '') : '';
    ub.sh.deleteRow(ub.fila);
    marcarCambio_();
    return t;
  });
  const r = borrarArchivosDe_(texto, carpetaPrincipal_().getId(), carpetaVistas_(false));
  return { borrados: r.borrados, papelera: r.papelera };
}

// Elimina todos los registros con un estado (por ejemplo, todos los "Entregado") y sus archivos.
// Si son muchos, hace lo que alcanza en ~3 minutos y avisa cuántos faltan: la página vuelve a llamar.
function eliminarEstado_(d) {
  revisarPin_(d.pin);
  const estado = String(d.estado || '');
  if (ESTADOS.indexOf(estado) < 0) throw new Error('Estado inválido');
  const inicio = Date.now(), PRESUPUESTO = 180000;
  const ss = libro_(), raiz = carpetaPrincipal_().getId(), vistas = carpetaVistas_(false);
  const objetivos = [];
  ss.getSheets().forEach(function (sh) {
    if (esEspecial_(sh.getName()) || sh.getLastRow() < 2) return;
    const vals = sh.getDataRange().getDisplayValues(), head = vals[0].map(function (h) { return String(h).trim(); });
    const e = head.indexOf('Estado'), idc = head.indexOf('ID'), fc = head.indexOf('Folio'), ac = head.indexOf('Archivos');
    if (e < 0) return;
    for (let i = 1; i < vals.length; i++) {
      if (vals[i][e] === estado) objetivos.push({ hoja: sh.getName(), id: idc >= 0 ? vals[i][idc] : '', folio: fc >= 0 ? vals[i][fc] : '', fila: i + 1, archivos: ac >= 0 ? vals[i][ac] : '' });
    }
  });
  const hechos = [];
  let papelera = 0, borrados = 0;
  for (let k = 0; k < objetivos.length; k++) {
    if (Date.now() - inicio > PRESUPUESTO) break;
    const r = borrarArchivosDe_(objetivos[k].archivos, raiz, vistas);
    papelera += r.papelera; borrados += r.borrados;
    hechos.push(objetivos[k]);
  }
  if (hechos.length) conLock_(function () {
    const porHoja = {};
    hechos.forEach(function (o) { (porHoja[o.hoja] = porHoja[o.hoja] || []).push(o); });
    Object.keys(porHoja).forEach(function (nombre) {
      const sh = hojaPorNombre_(ss, nombre);
      if (!sh || sh.getLastRow() < 2) return;
      const vals = sh.getDataRange().getDisplayValues(), head = vals[0].map(function (h) { return String(h).trim(); });
      const e = head.indexOf('Estado'), idc = head.indexOf('ID'), fc = head.indexOf('Folio');
      const filas = [];
      porHoja[nombre].forEach(function (o) {
        for (let i = 1; i < vals.length; i++) {
          const mismo = o.id ? (idc >= 0 && vals[i][idc] === o.id) : (fc >= 0 && vals[i][fc] === o.folio && i + 1 === o.fila);
          if (mismo && vals[i][e] === estado) { filas.push(i + 1); break; }
        }
      });
      filas.sort(function (a, b) { return b - a; });
      // filas seguidas se borran de un jalón
      let k = 0;
      while (k < filas.length) {
        const fin = filas[k]; let ini = fin; k++;
        while (k < filas.length && filas[k] === ini - 1) { ini = filas[k]; k++; }
        sh.deleteRows(ini, fin - ini + 1);
      }
    });
    marcarCambio_();
  });
  return { eliminados: hechos.length, restantes: objetivos.length - hechos.length, archivos: borrados, papelera: papelera };
}

// Vistas previas de fotos para el panel (livianas). Para documentos solo regresa nombre y tamaño.
// La página pide una foto por llamada (varias al mismo tiempo): así aparecen una por una, sin esperar a todas.
// Si una foto no tiene vista previa (subida antes), regresa una miniatura y "falta": la página la prepara y la guarda.
function vistas_(d) {
  revisarPin_(d.pin);
  const ids = (Array.isArray(d.ids) ? d.ids : []).map(String).filter(function (x) { return /^[-\w]{20,}$/.test(x); }).slice(0, 12);
  const raiz = carpetaPrincipal_().getId(), carpeta = carpetaVistasRapida_(), MAX = 9 * 1024 * 1024;
  let total = 0;
  return { vistas: ids.map(function (id) {
    try {
      const f = DriveApp.getFileById(id);
      if (f.isTrashed() || !dentroDe_(f, raiz)) return { id: id, error: 'Ya no está en Drive', final: true };
      const info = { id: id, nombre: f.getName(), mime: f.getMimeType(), peso: f.getSize() };
      if (!/^image\//.test(info.mime)) return info;
      let blob = null, tipo = '';
      if (carpeta) { const it = carpeta.getFilesByName(id + '.jpg'); if (it.hasNext()) { blob = it.next().getBlob(); tipo = 'vista'; } }
      if (!blob) {
        info.falta = true;
        if (info.peso <= 1.5 * 1024 * 1024) { blob = f.getBlob(); tipo = 'original'; }
        else { try { const t = f.getThumbnail(); if (t) { blob = t; tipo = 'mini'; } } catch (err) {} }
      }
      if (blob) {
        const bytes = blob.getBytes();
        if (total + bytes.length <= MAX) {
          total += bytes.length;
          info.src = 'data:' + (blob.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(bytes);
          info.tipo = tipo;
        } else info.pendiente = true;
      }
      return info;
    } catch (err) { return { id: id, error: mensaje_(err) }; }
  }) };
}
// La página manda la vista previa que hizo de una foto vieja (o de un texto predeterminado) y aquí se guarda
function guardarVistaPin_(d) {
  revisarPin_(d.pin);
  const id = String(d.id || ''), b64 = String(d.vista || '');
  if (!/^[-\w]{20,}$/.test(id)) throw new Error('Archivo inválido');
  if (!b64 || b64.length > MAX_VISTA_B64) throw new Error('Vista previa inválida');
  const f = DriveApp.getFileById(id);
  if (f.isTrashed() || !/^image\//.test(f.getMimeType())) throw new Error('No es una imagen');
  if (d.texto) {
    const t = carpetaTextos_();
    if (!t || !esHijoDe_(f, t.getId())) throw new Error('Ese texto no está en tu carpeta de textos');
    guardarVista_(id, b64, carpetaVistasTextos_(true));
    try { CacheService.getScriptCache().remove('textos_lista'); } catch (err) {}
  } else {
    if (!dentroDe_(f, carpetaPrincipal_().getId())) throw new Error('Ese archivo ya no está en tus registros');
    guardarVista_(id, b64);
  }
  return { guardada: true };
}

// Descarga de un archivo en su calidad original, por partes (la página las junta)
function archivo_(d) {
  revisarPin_(d.pin);
  const id = String(d.id || '');
  if (!/^[-\w]{20,}$/.test(id)) throw new Error('Archivo inválido');
  const f = DriveApp.getFileById(id);
  if (f.isTrashed() || !dentroDe_(f, carpetaPrincipal_().getId())) throw new Error('Ese archivo ya no está en tus registros');
  const bytes = f.getBlob().getBytes();
  const desde = Math.max(0, Math.floor(Number(d.desde) || 0)), hasta = Math.min(bytes.length, desde + TROZO_DESCARGA);
  return { nombre: f.getName(), mime: f.getMimeType(), peso: bytes.length, desde: desde, hasta: hasta,
    data: Utilities.base64Encode(bytes.slice(desde, hasta)) };
}

// Textos predeterminados: lista (sin imágenes) y cada imagen por separado (así abren rápido).
// La lista se guarda 2 minutos en memoria. Cada imagen se manda en versión liviana si ya se preparó.
function textos_() {
  const cache = CacheService.getScriptCache(), guardada = cache.get('textos_lista');
  if (guardada) { try { return JSON.parse(guardada); } catch (err) {} }
  const carpeta = carpetaTextos_(), vistas = carpetaVistasTextos_(false), hay = {};
  if (vistas) { const it = vistas.getFiles(); while (it.hasNext()) { const v = it.next(); if (!v.isTrashed()) hay[v.getName()] = v; } }
  const todas = imagenesDe_(carpeta).map(function (f) { const n = f.getId() + '.jpg', v = !!hay[n]; delete hay[n]; return { id: f.getId(), nombre: f.getName(), vista: v }; });
  const out = { textos: todas.slice(0, 60), link: valorAjuste_('link de textos') || '' };
  // Vistas de textos que ya quitaste de la carpeta: se borran (no se quedan ocupando Drive)
  Object.keys(hay).slice(0, 10).forEach(function (n) { try { borrarArchivo_(hay[n]); } catch (err) {} });
  try { const t = JSON.stringify(out); if (t.length < 90000) cache.put('textos_lista', t, 120); } catch (err) {}
  return out;
}
function imagenTexto_(p) {
  const id = String((p && p.id) || '');
  if (!/^[-\w]{20,}$/.test(id)) throw new Error('Imagen inválida');
  if (!p.original) {
    const vistas = carpetaVistasTextos_(false);
    if (vistas) {
      const it = vistas.getFilesByName(id + '.jpg');
      if (it.hasNext()) { const b = it.next().getBlob(); return { id: id, tipo: 'vista', src: 'data:image/jpeg;base64,' + Utilities.base64Encode(b.getBytes()) }; }
    }
  }
  const carpeta = carpetaTextos_();
  if (!carpeta) throw new Error('No hay textos predeterminados');
  const f = DriveApp.getFileById(id);
  if (!esHijoDe_(f, carpeta.getId()) || f.isTrashed() || !/^image\//.test(f.getMimeType())) throw new Error('Imagen no disponible');
  if (f.getSize() > 15 * 1024 * 1024) throw new Error('La imagen es demasiado grande');
  const b = f.getBlob();
  return { id: id, nombre: f.getName(), tipo: 'original', src: 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()) };
}
function esHijoDe_(f, carpetaId) {
  const ps = f.getParents();
  while (ps.hasNext()) if (ps.next().getId() === carpetaId) return true;
  return false;
}

function guardarAjuste_(d) {
  revisarPin_(d.pin);
  const clave = limpiar_(d.clave, 80), valor = limpiar_(d.valor, 500);
  if (!clave) throw new Error('Falta el nombre del ajuste');
  if (/^pin/i.test(clave) && !/^\d{4,8}$/.test(valor)) throw new Error('El PIN debe tener de 4 a 8 números');
  return conLock_(function () {
    const sh = hojaAjustes_();
    const pref = clave.toLowerCase().split(' (')[0];
    const vals = sh.getLastRow() > 0 ? sh.getRange(1, 1, sh.getLastRow(), 2).getDisplayValues() : [];
    let hecho = false;
    for (let i = 1; i < vals.length && !hecho; i++) {
      if (String(vals[i][0]).trim().toLowerCase().indexOf(pref) === 0) { sh.getRange(i + 1, 2).setValue(texto_(valor)); hecho = true; }
    }
    if (!hecho) sh.appendRow([clave, texto_(valor)]);
    AJUSTES_ = null;
    olvidarConfig_();
    try { const c = CacheService.getScriptCache(); c.remove('textos_id'); c.remove('textos_lista'); c.remove('pin_v'); } catch (err) {}
    marcarCambio_();
    return {};
  });
}

function guardarListas_(d) {
  revisarPin_(d.pin);
  const listas = (d.listas && typeof d.listas === 'object') ? d.listas : {};
  const nombres = Object.keys(listas).map(function (n) { return limpiar_(n, 60); }).filter(String).slice(0, 20);
  if (!nombres.length) throw new Error('No llegaron listas');
  const columnas = nombres.map(function (n) {
    const seen = {};
    return (Array.isArray(listas[n]) ? listas[n] : []).map(function (x) { return limpiar_(x, 200); })
      .filter(function (x) { if (!x || seen[x]) return false; seen[x] = 1; return true; }).slice(0, 2000);
  });
  if (columnas.some(function (c) { return !c.length; })) throw new Error('Las listas no pueden quedar vacías.');
  const filas = Math.max.apply(null, columnas.map(function (c) { return c.length; })) + 1;
  const m = [];
  for (let i = 0; i < filas; i++) m.push(nombres.map(function (n, j) { return i === 0 ? n : texto_(columnas[j][i - 1] || ''); }));
  return conLock_(function () {
    const ss = libro_();
    let sh = ss.getSheetByName('Listas');
    if (!sh) sh = ss.insertSheet('Listas');
    sh.clearContents();
    sh.getRange(1, 1, m.length, nombres.length).setValues(m);
    estiloEncabezado_(sh.getRange(1, 1, 1, nombres.length));
    sh.setFrozenRows(1);
    olvidarConfig_();
    marcarCambio_();
    return {};
  });
}

/* ---------------------------------------------------------------------------
   Seguridad y confiabilidad
   --------------------------------------------------------------------------- */
function revisarPin_(pin) {
  const cache = CacheService.getScriptCache();
  const fallos = Number(cache.get('fallos_pin') || 0);
  if (fallos >= MAX_FALLOS_PIN) throw error_('Demasiados intentos con PIN incorrecto. Espera 10 minutos.', 'bloqueo');
  const dado = String(pin || '');
  // El PIN se guarda unos minutos en la memoria del servidor: así cada foto no tiene que abrir la hoja.
  // Si no coincide, se vuelve a leer de la hoja (por si lo cambiaste a mano).
  if (dado && dado === pinGuardado_(false)) return;
  if (dado !== pinGuardado_(true)) {
    cache.put('fallos_pin', String(fallos + 1), 600);
    Utilities.sleep(300);
    throw error_('PIN incorrecto', 'pin');
  }
}

// Memoria de esta llamada: la hoja, la carpeta y los ajustes se abren una sola vez (más rápido)
let LIBRO_ = null, CARPETA_ = null, AJUSTES_ = null;

// Un solo registro a la vez en la hoja: evita folios repetidos y filas encimadas
let LOCK_ACTIVO_ = false;
function conLock_(fn) {
  if (LOCK_ACTIVO_) return fn();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) throw error_('El sistema está ocupado. Intenta de nuevo en unos segundos.', 'ocupado', true);
  LOCK_ACTIVO_ = true;
  try {
    const r = fn();
    SpreadsheetApp.flush();
    return r;
  } finally {
    LOCK_ACTIVO_ = false;
    lock.releaseLock();
  }
}

function limitar_(tipo, max) {
  const cache = CacheService.getScriptCache();
  const k = 'rl_' + tipo + '_' + Math.floor(Date.now() / 60000);
  const n = Number(cache.get(k) || 0) + 1;
  cache.put(k, String(n), 120);
  if (n > max) throw error_('Hay muchos registros al mismo tiempo. Intenta de nuevo en un minuto.', 'limite', true);
}

function error_(msg, codigo, reintentar) {
  const e = new Error(msg);
  e.codigo = codigo || '';
  e.reintentar = !!reintentar;
  return e;
}

function respuestaError_(err) {
  const original = mensaje_(err);
  const r = { ok: false, error: amigable_(original) };
  if (err && err.codigo) r.codigo = err.codigo;
  if ((err && err.reintentar) || transitorio_(original)) r.reintentar = true;
  return r;
}
// Fallas de Google que se arreglan solas reintentando
function transitorio_(m) {
  return /lock|timed? ?out|tiempo de espera|too many|invoked too many|demasiadas veces|service unavailable|no disponible|temporar|backend error|internal error|error interno|try again|vuelve a intentarlo|rate limit|address unavailable/i.test(m)
    && !/quota|cuota|storage|almacenamiento/i.test(m);
}
function amigable_(m) {
  if (/invoked too many|too many simultaneous|demasiadas veces/i.test(m)) return 'El sistema está recibiendo muchos registros a la vez. Intenta de nuevo.';
  if (/lock|timed? ?out|tiempo de espera/i.test(m)) return 'El sistema está ocupado. Intenta de nuevo en unos segundos.';
  if (/storage|almacenamiento/i.test(m)) return 'Se llenó el espacio de Google Drive del negocio. Avísale al negocio.';
  return m;
}

/* ---------------------------------------------------------------------------
   Ayudantes
   --------------------------------------------------------------------------- */
function esEspecial_(nombre) {
  const n = String(nombre || '').trim().toLowerCase();
  return ESPECIALES.some(function (x) { return x.toLowerCase() === n; });
}

function hojaPorNombre_(ss, nombre) {
  const n = String(nombre).trim().toLowerCase();
  return ss.getSheets().filter(function (s) { return s.getName().trim().toLowerCase() === n; })[0] || null;
}

function ubicar_(hoja, id, fila, folio) {
  const nombre = limpiarHoja_(hoja);
  if (!nombre || esEspecial_(nombre)) throw new Error('Pestaña inválida');
  const sh = hojaPorNombre_(libro_(), nombre);
  if (!sh) throw new Error('No existe la pestaña ' + nombre + '. Toca Actualizar.');
  const head = encabezados_(sh), cols = {};
  head.forEach(function (h, j) { if (h) cols[h] = j + 1; });
  let f = 0;
  if (id && cols.ID && sh.getLastRow() > 1) {
    const ids = sh.getRange(2, cols.ID, sh.getLastRow() - 1, 1).getDisplayValues();
    for (let i = 0; i < ids.length; i++) if (ids[i][0] === String(id)) { f = i + 2; break; }
  } else if (fila && !id) {
    f = Number(fila);
    // Sin ID (filas escritas a mano): se confirma con el folio que sea el mismo registro
    if (f >= 2 && f <= sh.getLastRow() && folio && cols.Folio && String(sh.getRange(f, cols.Folio).getDisplayValue()) !== String(folio)) f = 0;
  }
  if (!f || f < 2 || f > sh.getLastRow()) throw new Error('No encontré ese registro (quizá lo borraron o cambió). Toca Actualizar.');
  return { sh: sh, fila: f, cols: cols };
}

function hojaTramite_(ss, nombre, claves, conArchivos) {
  let sh = hojaPorNombre_(ss, nombre);
  if (sh) return sh;
  const nombresHojas = ss.getSheets().map(function (s) { return s.getName(); });
  const antesDe = nombresHojas.indexOf('Ajustes');
  sh = ss.insertSheet(nombre, antesDe >= 0 ? antesDe : nombresHojas.length);
  const head = ['Folio', 'Fecha'].concat(claves).concat(conArchivos ? ['Archivos'] : []).concat(['Estado', 'ID']);
  sh.getRange(1, 1, 1, head.length).setValues([head]);
  estiloEncabezado_(sh.getRange(1, 1, 1, head.length));
  sh.setFrozenRows(1);
  const n = head.indexOf('Nombre completo');
  if (n >= 0) sh.setColumnWidth(n + 1, 260);
  sh.hideColumns(head.length);
  return sh;
}

// Agrega columnas nuevas antes de "Archivos"/"Estado", para que las fijas queden al final
function asegurarColumnas_(sh, nombres) {
  nombres.forEach(function (n) {
    const head = encabezados_(sh);
    if (head.indexOf(n) >= 0) return;
    const a = head.indexOf('Archivos'), e = head.indexOf('Estado');
    let pos;
    if (n === 'Folio' || n === 'Fecha') pos = 1;
    else if (n === 'Estado' || n === 'ID') pos = head.length + 1;
    else if (n === 'Archivos') pos = e >= 0 ? e + 1 : head.length + 1;
    else pos = a >= 0 ? a + 1 : (e >= 0 ? e + 1 : head.length + 1);
    if (pos <= head.length) sh.insertColumnBefore(pos);
    const celda = sh.getRange(1, pos);
    celda.setValue(n);
    estiloEncabezado_(celda);
    if (n === 'ID') sh.hideColumns(pos);
  });
}

function encabezados_(sh) {
  const n = sh.getLastColumn();
  if (!n) return [];
  return sh.getRange(1, 1, 1, n).getDisplayValues()[0].map(function (h) { return String(h).trim(); });
}

function siguienteFolio_(ss) {
  const props = PropertiesService.getScriptProperties();
  let n = Number(props.getProperty('FOLIO') || 0);
  if (!n) n = maxFolio_(ss);
  n += 1;
  props.setProperty('FOLIO', String(n));
  return n < 10000 ? ('000' + n).slice(-4) : String(n);
}

function maxFolio_(ss) {
  let max = 0;
  ss.getSheets().forEach(function (s) {
    if (esEspecial_(s.getName()) || s.getLastRow() < 2) return;
    const c = encabezados_(s).indexOf('Folio');
    if (c < 0) return;
    s.getRange(2, c + 1, s.getLastRow() - 1, 1).getDisplayValues().forEach(function (r) { max = Math.max(max, Number(r[0]) || 0); });
  });
  return max;
}

function hojaAjustes_() {
  const ss = libro_();
  let sh = ss.getSheetByName('Ajustes');
  if (!sh) {
    sh = ss.insertSheet('Ajustes');
    sh.getRange(1, 1, AJUSTES_INICIALES.length + 1, 2).setValues([['Ajuste', 'Valor']].concat(AJUSTES_INICIALES.map(function (r) { return [r[0], texto_(r[1])]; })));
    estiloEncabezado_(sh.getRange(1, 1, 1, 2));
  }
  return sh;
}

function pinGuardado_(fresco) {
  const cache = CacheService.getScriptCache();
  if (!fresco) { const c = cache.get('pin_v'); if (c) return c; }
  const v = String(valorAjuste_('pin') || '1234');
  try { cache.put('pin_v', v, 300); } catch (err) {}
  return v;
}
function filasAjustes_() {
  if (AJUSTES_) return AJUSTES_;
  const sh = hojaAjustes_();
  if (sh.getLastRow() < 2) return (AJUSTES_ = []);
  return AJUSTES_ = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues()
    .map(function (r) { return [String(r[0]).trim(), String(r[1]).trim()]; })
    .filter(function (r) { return r[0]; });
}

function valorAjuste_(prefijo) {
  const p = String(prefijo).toLowerCase();
  const fila = filasAjustes_().filter(function (r) { return r[0].toLowerCase().indexOf(p) === 0; })[0];
  return fila ? fila[1] : '';
}

function listas_() {
  const sh = libro_().getSheetByName('Listas');
  if (!sh || sh.getLastRow() < 1) return LISTAS_INICIALES;
  const vals = sh.getDataRange().getDisplayValues();
  const out = {};
  vals[0].forEach(function (h, j) {
    h = String(h).trim();
    if (!h) return;
    const seen = {};
    out[h] = vals.slice(1).map(function (r) { return String(r[j] || '').trim(); })
      .filter(function (x) { if (!x || seen[x] || /^no se encuentra/i.test(x)) return false; seen[x] = 1; return true; });
  });
  return out;
}

function imagenesDe_(carpeta) {
  if (!carpeta) return [];
  const files = carpeta.getFiles(), out = [];
  while (files.hasNext()) {
    const f = files.next();
    if (!f.isTrashed() && /^image\//.test(f.getMimeType())) out.push(f);
  }
  out.sort(function (a, b) { return a.getName().localeCompare(b.getName(), 'es', { numeric: true }); });
  return out;
}

// ¿Está activado "Drive API" en Servicios? Con eso los archivos se borran por completo (sin papelera)
function driveAvanzado_() {
  try { return typeof Drive !== 'undefined' && !!(Drive && Drive.Files && Drive.Files.remove); } catch (err) { return false; }
}
function borrarArchivo_(f) {
  if (driveAvanzado_()) { try { Drive.Files.remove(f.getId()); return 'borrado'; } catch (err) {} }
  try { f.setTrashed(true); return 'papelera'; } catch (err) { return 'error'; }
}
// Borra los archivos de una celda "Archivos" (solo si están dentro de tu carpeta) y sus vistas previas
function borrarArchivosDe_(texto, raizId, vistas) {
  const r = { borrados: 0, papelera: 0 };
  String(texto || '').split(/\s+/).forEach(function (u) {
    const m = /[-\w]{25,}/.exec(u);
    if (!m) return;
    let f;
    try { f = DriveApp.getFileById(m[0]); } catch (err) { return; }
    try {
      if (f.isTrashed() && !driveAvanzado_()) return;
      if (!dentroDe_(f, raizId)) return;
      const res = borrarArchivo_(f);
      if (res === 'borrado') r.borrados++; else if (res === 'papelera') r.papelera++;
      if (vistas) { const it = vistas.getFilesByName(m[0] + '.jpg'); while (it.hasNext()) borrarArchivo_(it.next()); }
    } catch (err) {}
  });
  return r;
}
function carpetaVistas_(crear) {
  const it = carpetaPrincipal_().getFoldersByName(CARPETA_VISTAS);
  if (it.hasNext()) return it.next();
  return crear ? subcarpeta_(CARPETA_VISTAS) : null;
}
// Igual, pero recuerda la carpeta unos minutos (cada foto del panel la usa)
function carpetaVistasRapida_() {
  const cache = CacheService.getScriptCache(), id = cache.get('vistas_id');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (err) {} }
  const c = carpetaVistas_(false);
  if (c) { try { cache.put('vistas_id', c.getId(), 1800); } catch (err) {} }
  return c;
}
function carpetaVistasTextos_(crear) {
  const it = carpetaPrincipal_().getFoldersByName(CARPETA_VISTAS_TEXTOS);
  if (it.hasNext()) return it.next();
  return crear ? subcarpeta_(CARPETA_VISTAS_TEXTOS) : null;
}
// Carpeta de textos predeterminados: la de tu link (Ajustes) o, si no hay, "Textos predeterminados"
function carpetaTextos_() {
  const cache = CacheService.getScriptCache(), guardada = cache.get('textos_id');
  if (guardada) { try { const f = DriveApp.getFolderById(guardada); if (!f.isTrashed()) return f; } catch (err) {} }
  let carpeta = null;
  const link = String(valorAjuste_('link de textos') || '');
  const m = /folders\/([-\w]{20,})/.exec(link) || /[?&]id=([-\w]{20,})/.exec(link);
  if (m) { try { const f = DriveApp.getFolderById(m[1]); if (!f.isTrashed()) carpeta = f; } catch (err) {} }
  if (!carpeta) { const it = carpetaPrincipal_().getFoldersByName(CARPETA_TEXTOS); carpeta = it.hasNext() ? it.next() : null; }
  if (carpeta) { try { cache.put('textos_id', carpeta.getId(), 600); } catch (err) {} }
  return carpeta;
}
// Marca de "algo cambió": el panel la revisa seguido y solo recarga cuando cambia
function marcarCambio_() {
  try { PropertiesService.getScriptProperties().setProperty('CAMBIOS', String(Date.now())); } catch (err) {}
}

function dentroDe_(archivo, raizId) {
  const padres = archivo.getParents();
  while (padres.hasNext()) {
    const p = padres.next();
    if (p.getId() === raizId) return true;
    const abuelos = p.getParents();
    while (abuelos.hasNext()) if (abuelos.next().getId() === raizId) return true;
  }
  return false;
}

function reglaEstado_() {
  return SpreadsheetApp.newDataValidation().requireValueInList(ESTADOS, true).setAllowInvalid(false).build();
}

function estiloEncabezado_(rango) {
  rango.setFontWeight('bold').setBackground('#24135f').setFontColor('#ffffff');
}

function libro_() {
  if (!LIBRO_) LIBRO_ = abrirOCrearLibro_();
  return LIBRO_;
}
function abrirOCrearLibro_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('LIBRO_ID');
  if (id) { const ss = abrirLibro_(id); if (ss) return ss; }
  return conLock_(function () {
    const id2 = props.getProperty('LIBRO_ID');
    if (id2) { const ss = abrirLibro_(id2); if (ss) return ss; }
    // Si ya existe (por ejemplo, la creó el APK), se usa esa
    const it = DriveApp.getFilesByName(NOMBRE_HOJA);
    while (it.hasNext()) {
      const f = it.next();
      if (f.getMimeType() === MimeType.GOOGLE_SHEETS && !f.isTrashed() && esMio_(f)) {
        props.setProperty('LIBRO_ID', f.getId());
        return SpreadsheetApp.openById(f.getId());
      }
    }
    const ss = SpreadsheetApp.create(NOMBRE_HOJA);
    prepararLibro_(ss);
    props.setProperty('LIBRO_ID', ss.getId());
    try { DriveApp.getFileById(ss.getId()).moveTo(carpetaPrincipal_()); } catch (err) {}
    return ss;
  });
}

// Abre la hoja guardada. Si Google falla un momento NO se crea otra hoja (así no se "pierden" registros)
function abrirLibro_(id) {
  for (let i = 0; i < 2; i++) {
    try { return SpreadsheetApp.openById(id); } catch (err) { if (i === 0) Utilities.sleep(700); }
  }
  let existe = false;
  try { existe = !DriveApp.getFileById(id).isTrashed(); } catch (err) {}
  if (existe) throw error_('Google no respondió al abrir tu hoja. Intenta de nuevo en un momento.', 'temporal', true);
  return null;
}

function prepararLibro_(ss) {
  const aj = ss.getSheets()[0];
  aj.setName('Ajustes');
  aj.getRange(1, 1, AJUSTES_INICIALES.length + 1, 2).setValues([['Ajuste', 'Valor']].concat(AJUSTES_INICIALES.map(function (r) { return [r[0], texto_(r[1])]; })));
  estiloEncabezado_(aj.getRange(1, 1, 1, 2));
  aj.setColumnWidth(1, 300);
  aj.setColumnWidth(2, 340);
  const li = ss.insertSheet('Listas');
  const nombres = Object.keys(LISTAS_INICIALES);
  const n = Math.max.apply(null, nombres.map(function (k) { return LISTAS_INICIALES[k].length; }));
  const filas = [nombres];
  for (let i = 0; i < n; i++) filas.push(nombres.map(function (k) { return texto_(LISTAS_INICIALES[k][i] || ''); }));
  li.getRange(1, 1, filas.length, nombres.length).setValues(filas);
  estiloEncabezado_(li.getRange(1, 1, 1, nombres.length));
  li.setFrozenRows(1);
  nombres.forEach(function (k, j) { li.setColumnWidth(j + 1, 380); });
}

function esMio_(f) {
  try { const o = f.getOwner(); return !o || o.getEmail() === Session.getEffectiveUser().getEmail(); } catch (err) { return true; }
}

function carpetaPrincipal_() {
  if (!CARPETA_) CARPETA_ = buscarCarpeta_();
  return CARPETA_;
}
function buscarCarpeta_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('CARPETA_ID');
  if (id) {
    for (let i = 0; i < 2; i++) {
      try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; break; } catch (err) { if (i === 0) Utilities.sleep(500); }
    }
  }
  return conLock_(function () {
    const it = DriveApp.getFoldersByName(NOMBRE_CARPETA);
    while (it.hasNext()) {
      const c = it.next();
      if (!c.isTrashed() && esMio_(c)) { props.setProperty('CARPETA_ID', c.getId()); return c; }
    }
    const f = DriveApp.createFolder(NOMBRE_CARPETA);
    props.setProperty('CARPETA_ID', f.getId());
    return f;
  });
}

function subcarpeta_(nombre) {
  const padre = carpetaPrincipal_();
  const it = padre.getFoldersByName(nombre);
  if (it.hasNext()) return it.next();
  return conLock_(function () {
    const it2 = padre.getFoldersByName(nombre);
    return it2.hasNext() ? it2.next() : padre.createFolder(nombre);
  });
}

// Carpeta para una subida: la del trámite, o "Otros" si el nombre no es válido o ya hay demasiadas
function carpetaSubida_(nombre) {
  let n = limpiarHoja_(nombre) || 'Otros';
  if (esEspecial_(n) || [CARPETA_TEXTOS, CARPETA_VISTAS, CARPETA_VISTAS_TEXTOS, CARPETA_TEMP].some(function (x) { return x.toLowerCase() === n.toLowerCase(); })) n = 'Otros';
  const padre = carpetaPrincipal_();
  const it = padre.getFoldersByName(n);
  if (it.hasNext()) return it.next();
  let cuenta = 0;
  const todas = padre.getFolders();
  while (todas.hasNext() && cuenta < MAX_SUBCARPETAS) { todas.next(); cuenta++; }
  return subcarpeta_(cuenta >= MAX_SUBCARPETAS ? 'Otros' : n);
}

// Evita que Sheets cambie "0584" por 584, o que un texto que empieza con "=" se vuelva fórmula
function texto_(v) {
  const s = String(v == null ? '' : v).trim();
  return /^[0-9=+\-@]/.test(s) ? "'" + s : s;
}
function limpiar_(s, max) { return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 200); }
function limpiarValor_(s, max) { return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').slice(0, max || 3000); }
function limpiarHoja_(s) { return limpiar_(s, 90).replace(/[:\\\/?*\[\]']/g, '').trim(); }
function limpiarArchivo_(s) { return limpiar_(s, 150).replace(/[\\\/:*?"<>|#%]+/g, '').trim(); }
function html_(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function mensaje_(err) { return String((err && err.message) || err).replace(/^Exception:\s*/, ''); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
