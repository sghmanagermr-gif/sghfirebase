import fs from 'fs';
import path from 'path';
import os from 'os';
import zlib from 'zlib';
import crypto from 'crypto';
import { normalizarMunicipio } from '../webapp/src/geografia.js';

const PROJECT_ID = 'sgh-merida';
const OUTPUT_RESUMEN = path.resolve('webapp', 'public', 'resumen_estadisticas.json');
const DIST_RESUMEN = path.resolve('webapp', 'dist', 'resumen_estadisticas.json');
const CORTE_DIR_PUBLIC = path.resolve('webapp', 'public', 'corte_nocturno');
const CORTE_DIR_DIST = path.resolve('webapp', 'dist', 'corte_nocturno');
const CHECKPOINT_DIR = path.resolve('scratch', '.corte_checkpoint');
const MAX_CHECKPOINT_AGE_MS = 8 * 60 * 60 * 1000; // 8 horas de vigencia del separador de libro

const DEPS_OFICIALES = ['NACIONAL', 'ESTADAL', 'MUNICIPAL', 'AUTONOMA', 'SUBVENCIONADA', 'PRIVADA'];

function slugMunicipio(mun) {
  return String(mun || 'SIN_MUNICIPIO')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .toUpperCase();
}

function normalizarDep(raw) {
  const d = String(raw || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();
  if (d.includes('AUTONOM')) return 'AUTONOMA';
  if (d.includes('SUBVENCION')) return 'SUBVENCIONADA';
  if (d.includes('PRIVAD')) return 'PRIVADA';
  if (d.includes('MUNICIPAL')) return 'MUNICIPAL';
  if (d.includes('ESTADAL') && !d.includes('NACIONAL')) return 'ESTADAL';
  return 'NACIONAL';
}

function obtenerEponimoLimpio(p) {
  if (!p) return '';
  const rawEp = p['nombre-plantel']?.['nuevo-eponimo'] ?? p['nombre-plantel']?.nuevo_eponimo ?? p.nuevo_eponimo ?? '';
  const epStr = String(rawEp || '').trim();
  const nomStr = String(p['nombre-plantel']?.nominal || p.nombre_plantel || p.denominacion || p.nombre || '').trim();
  if (epStr && isNaN(Number(epStr)) && !epStr.startsWith('-')) return epStr.toUpperCase();
  return (nomStr || epStr).toUpperCase();
}

function parseFechaIngreso(str) {
  if (!str) return null;
  if (typeof str === 'number') return new Date((str - (25567 + 2)) * 86400 * 1000);
  const parts = String(str).trim().split('/');
  if (parts.length === 3) {
    const d = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const y = parseInt(parts[2], 10);
    return new Date(y, m, d);
  }
  const dt = new Date(str);
  return isNaN(dt.getTime()) ? null : dt;
}

function clasificarNivelRac(nivelRaw) {
  const n = String(nivelRaw || '').trim().toUpperCase();
  if (!n) return 'SIN_NIVEL';
  if (n.includes('ESPECIAL') || n.includes('ADULTO')) return 'ESPECIAL_ADULTO';
  const tieneIP = n.includes('INICIAL') || n.includes('PRIMARIA');
  const tieneMedia = n.includes('MEDIA');
  if (tieneIP && tieneMedia) return 'COMPLEJO';
  if (tieneIP) return 'INICIAL_PRIMARIA';
  if (tieneMedia) return 'MEDIA';
  return 'INICIAL_PRIMARIA';
}

function obtenerColumnasRac(emp) {
  const vacias = {
    'GRADO QUE IMPARTE EL DOCENTE': '',
    'SECCIÓN': '',
    'ESPECIALIDAD QUE IMPARTE EL DOCENTE': '',
    'AÑO': '',
    'SECCIONES': '',
    'MATERIA QUE IMPARTE O ESPECIALIDAD': '',
    'PERIODO O GRUPO': ''
  };
  const atiende = String(emp?.['atiende-matricula'] || emp?.['ATIENDE MATRICUAL'] || '').trim().toUpperCase();
  if (atiende !== 'SI') return vacias;

  const ipGrado = String(emp.rac_ip_grado || emp['GRADO QUE IMPARTE EL DOCENTE'] || '').trim();
  const ipSeccion = String(emp.rac_ip_seccion || emp['SECCIÓN'] || '').trim();
  let mediaEsp = String(emp.rac_media_especialidad || emp['ESPECIALIDAD QUE IMPARTE EL DOCENTE'] || '').trim();
  const mediaAnio = String(emp.rac_media_anio || emp['AÑO'] || '').trim();
  const mediaSecc = String(emp.rac_media_secciones || emp['SECCIONES'] || '').trim();
  let eaMat = String(emp.rac_ea_materia || emp['MATERIA QUE IMPARTE O ESPECIALIDAD'] || '').trim();
  const eaPer = String(emp.rac_ea_periodo_grupo || emp['PERIODO O GRUPO'] || '').trim();

  const etapa = String(emp.rac_etapa_pedagogica || '').trim().toUpperCase();
  const nivRaw = String(emp['nivel-modalidad'] || emp['NIVEL O MODALIDAD'] || '').trim().toUpperCase();
  const espLegado = String(emp['especialidad-imparte'] || '').trim();

  if (!etapa && !ipGrado && !mediaAnio && !eaPer && espLegado && espLegado.toUpperCase() !== 'AULA INTEGRAL') {
    const tipoNiv = clasificarNivelRac(nivRaw);
    if (tipoNiv === 'MEDIA' && !mediaEsp) mediaEsp = espLegado;
    else if (tipoNiv === 'ESPECIAL_ADULTO' && !eaMat) eaMat = espLegado;
  }

  return {
    'GRADO QUE IMPARTE EL DOCENTE': ipGrado,
    'SECCIÓN': ipSeccion,
    'ESPECIALIDAD QUE IMPARTE EL DOCENTE': mediaEsp,
    'AÑO': mediaAnio,
    'SECCIONES': mediaSecc,
    'MATERIA QUE IMPARTE O ESPECIALIDAD': eaMat,
    'PERIODO O GRUPO': eaPer
  };
}

function evaluarPedagogicoRac(emp, esPlanta) {
  if (esPlanta) return { requiere: false, completo: true };
  const atiende = String(emp?.['atiende-matricula'] || emp?.['ATIENDE MATRICUAL'] || '').trim().toUpperCase();
  if (atiende !== 'SI') return { requiere: false, completo: true };

  const ipG = String(emp.rac_ip_grado || emp['GRADO QUE IMPARTE EL DOCENTE'] || '').trim();
  const ipS = String(emp.rac_ip_seccion || emp['SECCIÓN'] || '').trim();
  if (ipG && ipS) return { requiere: true, completo: true };

  const mE = String(emp.rac_media_especialidad || emp['ESPECIALIDAD QUE IMPARTE EL DOCENTE'] || '').trim();
  const mA = String(emp.rac_media_anio || emp['AÑO'] || '').trim();
  const mS = String(emp.rac_media_secciones || emp['SECCIONES'] || '').trim();
  if (mE && mA && mS) return { requiere: true, completo: true };

  const eaM = String(emp.rac_ea_materia || emp['MATERIA QUE IMPARTE O ESPECIALIDAD'] || '').trim();
  const eaP = String(emp.rac_ea_periodo_grupo || emp['PERIODO O GRUPO'] || '').trim();
  if (eaM && eaP) return { requiere: true, completo: true };

  return { requiere: true, completo: false };
}

function evaluarBienestarSocial(emp) {
  const esValido = (val, esTalla = false) => {
    const s = String(val ?? '').trim().toUpperCase();
    if (!s || s === '-' || s === 'PENDIENTE' || s === 'NULL' || s === 'UNDEFINED') return false;
    if (esTalla && (s === '0' || s === 'N/A' || s === 'NA' || s === 'S/T' || s === 'SIN TALLA')) return false;
    return true;
  };
  const camisa = emp?.['talla-camisa'] ?? emp?.talla_camisa ?? emp?.['TALLA DE CAMISA'] ?? '';
  const pantalon = emp?.['talla-pantalon'] ?? emp?.talla_pantalon ?? emp?.['TALLA DE PANTALÓN'] ?? emp?.['TALLA DE PANTALON'] ?? '';
  const zapato = emp?.['talla-zapato'] ?? emp?.talla_zapato ?? emp?.['TALLA DE ZAPATO'] ?? '';
  const actDep = emp?.['actividad-deportiva'] ?? emp?.actividad_deportiva ?? emp?.['ACTIVIDAD DEPORTIVA'] ?? '';
  const actCul = emp?.['actividad-cultural'] ?? emp?.actividad_cultural ?? emp?.['ACTIVIDAD CULTURAL'] ?? '';
  const tipoViv = emp?.['tipo-vivienda'] ?? emp?.tipo_vivienda ?? emp?.['TIPO DE VIVIENDA'] ?? '';
  const condViv = emp?.['condicion-vivienda'] ?? emp?.condicion_vivienda ?? emp?.['CONDICIÓN DE VIVIENDA'] ?? emp?.['CONDICION DE VIVIENDA'] ?? '';
  const matViv = emp?.['tipo-material'] ?? emp?.['material-vivienda'] ?? emp?.tipo_material ?? emp?.['TIPO DE MATERIAL'] ?? '';
  const discap = emp?.discapacidad ?? emp?.['POSEE DISCAPACIDAD'] ?? '';

  const ok =
    esValido(camisa, true) &&
    esValido(pantalon, true) &&
    esValido(zapato, true) &&
    esValido(actDep) &&
    esValido(actCul) &&
    esValido(tipoViv) &&
    esValido(condViv) &&
    esValido(matViv) &&
    esValido(discap);

  return { completo: ok };
}

// --- Autenticación OAuth para Firestore REST (Soporta GitHub Actions Secret, Service Account o Firebase CLI) ---
let _cachedAccessToken = '';
let _cachedAccessTokenExp = 0;
let _skipServiceAccountLocal = false;

async function obtenerAccessTokenFirestore(forzarRefresco = false) {
  if (!forzarRefresco && _cachedAccessToken && Date.now() < _cachedAccessTokenExp - 120000) {
    return _cachedAccessToken;
  }

  // 1. Si hay FIREBASE_REFRESH_TOKEN en variables de entorno (GitHub Actions)
  if (process.env.FIREBASE_REFRESH_TOKEN) {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: process.env.FIREBASE_CLIENT_ID || '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com',
        client_secret: process.env.FIREBASE_CLIENT_SECRET || 'j9iVZfS8kkCEFUPaAeJV0sAi',
        refresh_token: process.env.FIREBASE_REFRESH_TOKEN
      })
    });
    const data = await res.json();
    if (!data.access_token) throw new Error('No se pudo refrescar FIREBASE_REFRESH_TOKEN: ' + JSON.stringify(data));
    _cachedAccessToken = data.access_token;
    _cachedAccessTokenExp = Date.now() + ((data.expires_in || 3500) * 1000);
    return _cachedAccessToken;
  }

  // 2. Si existe FIREBASE_SERVICE_ACCOUNT (JSON en env) o service-account.json válido para Firestore
  if (!_skipServiceAccountLocal) {
    const saRaw = process.env.FIREBASE_SERVICE_ACCOUNT || (fs.existsSync('service-account.json') ? fs.readFileSync('service-account.json', 'utf8') : '');
    if (saRaw) {
      try {
        const creds = JSON.parse(saRaw);
        if (creds.project_id === PROJECT_ID && creds.private_key && process.env.FIREBASE_SERVICE_ACCOUNT) {
          const { GoogleAuth } = await import('google-auth-library');
          const auth = new GoogleAuth({
            credentials: creds,
            scopes: ['https://www.googleapis.com/auth/datastore']
          });
          const client = await auth.getClient();
          const tk = await client.getAccessToken();
          if (tk?.token) {
            _cachedAccessToken = tk.token;
            _cachedAccessTokenExp = Date.now() + 3000000;
            return _cachedAccessToken;
          }
        } else {
          _skipServiceAccountLocal = true;
        }
      } catch (e) {
        _skipServiceAccountLocal = true;
      }
    } else {
      _skipServiceAccountLocal = true;
    }
  }

  // 3. Firebase CLI local (~/.config/configstore/firebase-tools.json)
  const configPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
  if (fs.existsSync(configPath)) {
    const c = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    const now = Date.now();
    if (forzarRefresco || !c.tokens.expires_at || c.tokens.expires_at <= now + 120000) {
      const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          client_id: '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com',
          client_secret: 'j9iVZfS8kkCEFUPaAeJV0sAi',
          refresh_token: c.tokens.refresh_token
        })
      });
      const data = await res.json();
      if (data.access_token) {
        c.tokens.access_token = data.access_token;
        c.tokens.expires_at = Date.now() + (data.expires_in * 1000);
        fs.writeFileSync(configPath, JSON.stringify(c, null, 2), 'utf8');
      }
    }
    _cachedAccessToken = c.tokens.access_token;
    _cachedAccessTokenExp = c.tokens.expires_at || (Date.now() + 3000000);
    return _cachedAccessToken;
  }

  throw new Error('No se encontraron credenciales de Firestore.');
}

function unwrapField(val) {
  if (!val || typeof val !== 'object') return val;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) return (val.arrayValue.values || []).map(unwrapField);
  if ('mapValue' in val) {
    const out = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) out[k] = unwrapField(v);
    return out;
  }
  return val;
}

function wrapFirestoreFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) {
    fields[k] = wrapValue(v);
  }
  return { fields };
}

function wrapValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') {
    return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  }
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(wrapValue) } };
  if (typeof v === 'object') return { mapValue: wrapFirestoreFields(v) };
  return { stringValue: String(v) };
}

function obtenerRutaSeparador(colName) {
  return path.join(CHECKPOINT_DIR, `${colName}.json`);
}

function leerSeparadorColeccion(colName, ignorarSeparador = false) {
  if (ignorarSeparador) return null;
  const ruta = obtenerRutaSeparador(colName);
  if (!fs.existsSync(ruta)) return null;
  try {
    const data = JSON.parse(fs.readFileSync(ruta, 'utf8'));
    const edadMs = Date.now() - Number(data?.updatedAt || data?.startedAt || 0);
    if (!Array.isArray(data?.docs) || edadMs < 0 || edadMs > MAX_CHECKPOINT_AGE_MS) {
      return null;
    }
    return data;
  } catch (e) {
    return null;
  }
}

function guardarSeparadorColeccion(colName, payload) {
  try {
    fs.mkdirSync(CHECKPOINT_DIR, { recursive: true });
    const rutaFinal = obtenerRutaSeparador(colName);
    const rutaTmp = `${rutaFinal}.tmp`;
    fs.writeFileSync(rutaTmp, JSON.stringify(payload), 'utf8');
    fs.renameSync(rutaTmp, rutaFinal);
  } catch (e) {
    console.warn(`⚠️ Aviso guardando separador de libro para ${colName}:`, e.message);
  }
}

function limpiarSeparadoresCorte() {
  for (const col of ['planteles', 'cargos_personal']) {
    try {
      const r = obtenerRutaSeparador(col);
      if (fs.existsSync(r)) fs.unlinkSync(r);
      if (fs.existsSync(`${r}.tmp`)) fs.unlinkSync(`${r}.tmp`);
    } catch (e) {}
  }
}

async function descargarColeccionPaginada(colName, getToken, { ignorarSeparador = false, pageSize = 300 } = {}) {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const previo = leerSeparadorColeccion(colName, ignorarSeparador);

  if (previo?.completed && previo.docs.length > 0) {
    console.log(`🔖 Separador completo encontrado para ${colName}: reutilizando ${previo.docs.length} registros ya descargados (0 lecturas repetidas).`);
    return previo.docs;
  }

  const docsMap = new Map();
  let lastDocName = '';
  const startedAt = previo?.startedAt || Date.now();

  if (previo && previo.docs.length > 0 && previo.lastDocName) {
    for (const d of previo.docs) {
      if (d?._id) docsMap.set(d._id, d);
    }
    lastDocName = previo.lastDocName;
    console.log(`🔖 Separador de libro detectado en ${colName}: retomando desde el registro ${docsMap.size + 1} (ahorrando ${docsMap.size} lecturas)...`);
  }

  const queryUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents:runQuery`;
  let paginasEnEstaCorrida = 0;

  while (true) {
    const structuredQuery = {
      from: [{ collectionId: colName }],
      orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
      limit: pageSize
    };
    if (lastDocName) {
      structuredQuery.startAt = {
        values: [{ referenceValue: lastDocName }],
        before: false
      };
    }

    let rows = null;
    for (let att = 1; att <= 6; att++) {
      try {
        const token = await getToken(att > 1);
        const res = await fetch(queryUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ structuredQuery })
        });
        if (res.status === 429) {
          const bodyTxt = await res.text();
          if (bodyTxt.includes('Quota exceeded') || bodyTxt.includes('RESOURCE_EXHAUSTED')) {
            const err = new Error('QUOTA_EXCEEDED_429');
            err.code = 429;
            throw err;
          }
        }
        if (res.ok) {
          rows = await res.json();
          break;
        }
        if (att === 6) throw new Error(`Error HTTP ${res.status} leyendo ${colName}`);
      } catch (errNet) {
        if (errNet?.code === 429 || errNet?.message === 'QUOTA_EXCEEDED_429') throw errNet;
        if (att === 6) throw errNet;
        console.warn(`⚠️ Reintentando bloque de ${colName} (intento ${att}/6) tras micro-corte de red...`);
      }
      await sleep(1000 * Math.pow(2, att - 1));
    }

    const batchDocs = (Array.isArray(rows) ? rows : []).filter(r => r && r.document);
    if (batchDocs.length === 0) {
      const finalDocs = Array.from(docsMap.values());
      guardarSeparadorColeccion(colName, {
        colName,
        startedAt,
        updatedAt: Date.now(),
        completed: true,
        lastDocName,
        docs: finalDocs
      });
      break;
    }

    for (const r of batchDocs) {
      const d = r.document;
      lastDocName = d.name;
      const item = { _id: d.name.split('/').pop() };
      for (const [k, v] of Object.entries(d.fields || {})) item[k] = unwrapField(v);
      docsMap.set(item._id, item);
    }

    paginasEnEstaCorrida++;
    const esUltimaPagina = batchDocs.length < pageSize;
    const listaParcial = Array.from(docsMap.values());

    guardarSeparadorColeccion(colName, {
      colName,
      startedAt,
      updatedAt: Date.now(),
      completed: esUltimaPagina,
      lastDocName,
      docs: listaParcial
    });

    if (paginasEnEstaCorrida % 10 === 0 || esUltimaPagina) {
      console.log(`   ↳ ${colName}: ${listaParcial.length.toLocaleString('es-VE')} registros asegurados en separador...`);
    }

    if (esUltimaPagina) break;
  }

  return Array.from(docsMap.values());
}

async function obtenerOCrearLlaveCorteNocturno(token, fechaCorte, totalRegistros, guardarEnFirestore) {
  const docUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/configuracion/corte_nocturno`;
  let keyBuf = null;

  if (token) {
    try {
      const r = await fetch(docUrl, { headers: { Authorization: `Bearer ${token}`, Connection: 'close' } });
      if (r.ok) {
        const d = await r.json();
        const existingB64 = d.fields?.key_b64?.stringValue;
        if (existingB64) {
          const cand = Buffer.from(existingB64, 'base64');
          if (cand.length === 32) keyBuf = cand;
        }
      }
    } catch (e) {}
  }

  if (!keyBuf) {
    keyBuf = crypto.randomBytes(32);
  }

  const keyB64 = keyBuf.toString('base64');

  if (token && guardarEnFirestore) {
    const payload = wrapFirestoreFields({
      key_b64: keyB64,
      fecha_corte: fechaCorte,
      total_registros: totalRegistros,
      actualizado_por: 'MOTOR_CORTE_NOCTURNO_SGH'
    });
    const rPut = await fetch(docUrl, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Connection: 'close'
      },
      body: JSON.stringify(payload)
    });
    if (!rPut.ok) {
      console.warn('⚠️ Aviso guardando configuracion/corte_nocturno:', await rPut.text());
    } else {
      console.log('🔐 Llave AES-256 de Corte Nocturno sincronizada en configuracion/corte_nocturno.');
    }
  }

  return keyBuf;
}

function cifrarGzipAesGcm(obj, keyBuf) {
  const jsonBuf = Buffer.from(JSON.stringify(obj), 'utf8');
  const gzBuf = zlib.gzipSync(jsonBuf, { level: 9 });
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', keyBuf, iv);
  const enc = Buffer.concat([cipher.update(gzBuf), cipher.final()]);
  const tag = cipher.getAuthTag(); // 16 bytes
  // Formato compatible nativamente con WebCrypto subtle.decrypt('AES-GCM'): [12B IV][ciphertext][16B AuthTag]
  return Buffer.concat([iv, enc, tag]);
}

async function main() {
  const args = process.argv.slice(2);
  const desdeRespaldo = args.includes('--desde-respaldo');
  const desdeCero = args.includes('--desde-cero');
  const guardarLlave = args.includes('--guardar-llave') || !desdeRespaldo;
  const sincronizarNube = args.includes('--sincronizar-nube') || !desdeRespaldo;

  let token = null;
  try {
    token = await obtenerAccessTokenFirestore();
  } catch (e) {
    if (!desdeRespaldo) throw e;
    console.warn('⚠️ Sin token en línea, operando 100% local:', e.message);
  }

  let plantelesRaw = [];
  let personalRaw = [];

  if (desdeRespaldo) {
    const pPath = fs.existsSync('scratch/respaldo_firestore_2026-12-01/planteles.json')
      ? 'scratch/respaldo_firestore_2026-12-01/planteles.json'
      : 'scratch/corte_oficial_firestore_planteles.json';
    const cPath = fs.existsSync('scratch/respaldo_firestore_2026-12-01/cargos_personal.json')
      ? 'scratch/respaldo_firestore_2026-12-01/cargos_personal.json'
      : 'scratch/corte_oficial_firestore_personal.json';
    console.log(`📂 Cargando respaldo local (${pPath} y ${cPath}) con 0 lecturas a Firestore...`);
    plantelesRaw = JSON.parse(fs.readFileSync(pPath, 'utf8'));
    personalRaw = JSON.parse(fs.readFileSync(cPath, 'utf8'));
  } else {
    console.log('☁️ Extrayendo planteles y cargos_personal en vivo desde Firestore (paginado con separador de libro de 300 en 300)...');
    try {
      plantelesRaw = await descargarColeccionPaginada('planteles', (f) => obtenerAccessTokenFirestore(f), { ignorarSeparador: desdeCero });
      personalRaw = await descargarColeccionPaginada('cargos_personal', (f) => obtenerAccessTokenFirestore(f), { ignorarSeparador: desdeCero });
    } catch (err) {
      if (err.code === 429 || err.message === 'QUOTA_EXCEEDED_429') {
        console.warn('⏳ Cuota diaria de Firestore alcanzada temporalmente. El avance ya leído quedó guardado en el separador de libro y continuará desde ese punto exacto tras el reinicio de cuota.');
        process.exit(42);
      }
      throw err;
    }
  }

  const fechaCorteISO = new Date().toISOString();

  // 1. Indexar planteles válidos (excluyendo DEMO)
  const plantelesMap = new Map();
  for (const p of plantelesRaw) {
    const dea = String(p.codigos?.plantel || p.codigoDEA || p.id || p._id || '').trim().toUpperCase();
    if (!dea || dea.startsWith('DEMO')) continue;
    const eponimo = obtenerEponimoLimpio(p) || dea;
    const nominal = String(p['nombre-plantel']?.nominal || p.nombre_plantel || p.denominacion || eponimo).trim().toUpperCase();
    const esPlanta = Boolean(p.es_planta || p.denominacion === 'SEDE ADMINISTRATIVA' || dea.startsWith('0012'));
    const mun = esPlanta ? 'PLANTA CENTRAL' : normalizarMunicipio(p.municipio || '');
    const parroquia = String(p.parroquia || '').trim().toUpperCase();
    const dep = normalizarDep(p.dependencia);
    const matTot = Number(p['matricula-total'] || p.matriculaTotal || p.matricula?.['total-gen'] || 0);
    const matMas = Number(p['matricula-masculino'] || p['total-gen-mas'] || p.masculino || p.matricula?.['total-gen-mas'] || 0);
    const matFem = Number(p['matricula-femenino'] || p['total-gen-fem'] || p.femenino || p.matricula?.['total-gen-fem'] || 0);
    const cargado = Boolean(p.datos_completados || p.matricula_cargada || (matTot > 0));

    let codDep = p.codigos?.dependencia;
    if (Array.isArray(codDep)) codDep = codDep.join(', ');

    plantelesMap.set(dea, {
      raw: p,
      dea,
      nombre: eponimo,
      nominal,
      denominacion: String(p.denominacion || '').trim().toUpperCase(),
      parroquia,
      estado: String(p.estado || 'MÉRIDA').trim().toUpperCase(),
      codDependencia: codDep || '',
      codEstadistico: p.codigos?.estadistico || '',
      nivel: String(p.nivel || p.modalidad || '').trim().toUpperCase(),
      turnos: String(p['turno-plantel'] || '').trim().toUpperCase(),
      ubicacionGeo: String(p['ubicacion-geografica'] || '').trim().toUpperCase(),
      municipio: mun,
      dependencia: dep,
      esPlanta,
      cargado,
      matricula: { total: matTot, masculino: matMas, femenino: matFem }
    });
  }

  // 2. Filtrar funcionarios activos reales (sin cascarones vacíos ni DEMO)
  const personalValido = [];
  for (const emp of personalRaw) {
    const realKeys = Object.keys(emp).filter(k => !['_id', '_createTime', '_updateTime'].includes(k));
    if (realKeys.length === 0) continue;
    const dea = String(emp['codigo-plantel'] || emp.codigoDEA || emp.codigoPlantel || '').trim().toUpperCase();
    if (dea.startsWith('DEMO')) continue;
    const ced = String(emp['cedula-identidad'] || emp.cedula || emp['CEDULA'] || emp['CÉDULA'] || '').trim();
    const priNombre = emp['primer-nombre'] || emp.primer_nombre || '';
    const segNombre = emp['segundo-nombre'] || emp.segundo_nombre || '';
    const priApellido = emp['primer-apellido'] || emp.primer_apellido || '';
    const segApellido = emp['segundo-apellido'] || emp.segundo_apellido || '';
    let nom = String(emp['nombre-apellido'] || emp['apellidos-nombres'] || emp.nombre || emp.nombres || emp['NOMBRE'] || emp['NOMBRES'] || emp['APELLIDOS Y NOMBRES'] || emp['NOMBRE Y APELLIDO'] || '').trim();
    if (!nom) nom = `${priApellido} ${segApellido} ${priNombre} ${segNombre}`.trim().replace(/\s+/g, ' ');
    if (!nom || nom.length < 2 || !ced || ced === '123' || ced === '12345678' || ced.length < 4) continue;
    personalValido.push({ emp, dea, ced, nom: nom.toUpperCase() });
  }

  console.log(`✅ Planteles válidos: ${plantelesMap.size} | Cargos de personal activos válidos: ${personalValido.length}`);

  const hoy = new Date();
  const fechaLimiteJub = new Date(hoy.getFullYear() + 1, 2, 31);
  fechaLimiteJub.setFullYear(fechaLimiteJub.getFullYear() - 25);

  const plantelesEducativosCount = [...plantelesMap.values()].filter(p => !p.esPlanta).length;

  const global = {
    totalPersonal: personalValido.length,
    totalPlanteles: plantelesEducativosCount,
    docentes: { total: 0, mas: 0, fem: 0 },
    administrativos: { total: 0, mas: 0, fem: 0 },
    obreros: { total: 0, mas: 0, fem: 0 },
    porDependencia: {},
    situacion_laboral: {},
    jubilables: { total: 0, porMunicipio: [] },
    matricula: {
      total: 0,
      masculino: 0,
      femenino: 0,
      plantelesTotal: plantelesEducativosCount,
      cargados: 0,
      pendientes: 0,
      porMunicipio: {}
    },
    solvencia: {
      fecha_corte: fechaCorteISO,
      plantelesTotal: 0,
      plantelesConPersonal: 0,
      plantelesSinPersonal: 0,
      plantelesSolventesAmbos: 0,
      plantelesPendientesCualquiera: 0,
      plantelesPendientesRac: 0,
      plantelesPendientesBienestar: 0,
      totalDocentesAula: 0,
      docentesRacCompletos: 0,
      docentesRacPendientes: 0,
      totalFuncionarios: 0,
      funcionariosBienestarCompletos: 0,
      funcionariosBienestarPendientes: 0
    }
  };

  DEPS_OFICIALES.forEach(dep => {
    global.porDependencia[dep] = {
      total: 0,
      docentes: { total: 0, mas: 0, fem: 0 },
      administrativos: { total: 0, mas: 0, fem: 0 },
      obreros: { total: 0, mas: 0, fem: 0 }
    };
  });

  const porMunicipio = {};
  const personalPorPlantelMap = new Map();
  const solvenciaPorPlantelMap = new Map();
  const filasExcelPorMunicipio = new Map(); // mun -> array of mapped Excel row objects

  function asegurarMunicipio(mun) {
    if (!porMunicipio[mun]) {
      porMunicipio[mun] = {
        totalPersonal: 0,
        totalPlanteles: 0,
        docentes: { total: 0, mas: 0, fem: 0 },
        administrativos: { total: 0, mas: 0, fem: 0 },
        obreros: { total: 0, mas: 0, fem: 0 },
        porDependencia: {},
        situacion_laboral: {},
        jubilables: [],
        matricula: { total: 0, masculino: 0, femenino: 0, plantelesTotal: 0, cargados: 0, pendientes: 0, planteles: [] },
        personal_detallado: {
          total: 0,
          docentes: { total: 0, mas: 0, fem: 0 },
          administrativos: { total: 0, mas: 0, fem: 0 },
          obreros: { total: 0, mas: 0, fem: 0 },
          porDependencia: {},
          planteles: []
        },
        solvencia: {
          municipio: mun,
          plantelesTotal: 0,
          plantelesConPersonal: 0,
          plantelesSinPersonal: 0,
          plantelesSolventesAmbos: 0,
          plantelesPendientesCualquiera: 0,
          plantelesPendientesRac: 0,
          plantelesPendientesBienestar: 0,
          totalDocentesAula: 0,
          docentesRacCompletos: 0,
          docentesRacPendientes: 0,
          totalFuncionarios: 0,
          funcionariosBienestarCompletos: 0,
          funcionariosBienestarPendientes: 0,
          planteles: []
        }
      };
      DEPS_OFICIALES.forEach(d => {
        porMunicipio[mun].porDependencia[d] = { total: 0, docentes: { total: 0, mas: 0, fem: 0 }, administrativos: { total: 0, mas: 0, fem: 0 }, obreros: { total: 0, mas: 0, fem: 0 } };
        porMunicipio[mun].personal_detallado.porDependencia[d] = { total: 0, docentes: { total: 0, mas: 0, fem: 0 }, administrativos: { total: 0, mas: 0, fem: 0 }, obreros: { total: 0, mas: 0, fem: 0 } };
      });
    }
    return porMunicipio[mun];
  }

  plantelesMap.forEach((pl, dea) => {
    asegurarMunicipio(pl.municipio);
    personalPorPlantelMap.set(dea, {
      dea,
      nombre: pl.nombre,
      dependencia: pl.dependencia,
      municipio: pl.municipio,
      total: 0,
      docentes: { total: 0, mas: 0, fem: 0 },
      administrativos: { total: 0, mas: 0, fem: 0 },
      obreros: { total: 0, mas: 0, fem: 0 },
      situacion_laboral: {},
      jubilables: { total: 0, lista: [] }
    });
    solvenciaPorPlantelMap.set(dea, {
      dea,
      nombre: pl.nombre,
      nominal: pl.nominal,
      dependencia: pl.dependencia,
      parroquia: pl.parroquia,
      esPlanta: pl.esPlanta,
      totalPersonal: 0,
      bienCompletos: 0,
      bienPendientes: 0,
      docentesAula: 0,
      racCompletos: 0,
      racPendientes: 0
    });
  });

  // Ordenar personalValido por DEA y Nombre para que las hojas Excel salgan impecablemente ordenadas
  personalValido.sort((a, b) => a.dea.localeCompare(b.dea) || a.nom.localeCompare(b.nom));

  for (const { emp, dea: deaRaw, ced, nom } of personalValido) {
    let dea = deaRaw || 'SIN_DEA';
    const plInfo = plantelesMap.get(dea);
    const esPlantaPers = Boolean(plInfo?.esPlanta || dea.startsWith('0012') || emp.es_planta || emp.denominacion === 'SEDE ADMINISTRATIVA');
    const mun = esPlantaPers ? 'PLANTA CENTRAL' : normalizarMunicipio(plInfo?.municipio || emp.municipio || '');
    if (!mun) continue;

    const mMun = asegurarMunicipio(mun);
    let dep = 'NACIONAL';
    if (plInfo && plInfo.dependencia && plInfo.dependencia !== 'NACIONAL') dep = plInfo.dependencia;
    else if (emp.dependencia) dep = normalizarDep(emp.dependencia);
    else if (plInfo?.dependencia) dep = normalizarDep(plInfo.dependencia);

    const tipo = String(emp.tipo_personal || emp['tipo-personal'] || emp.cargo || '').toUpperCase();
    const gen = String(emp.genero || emp.sexo || '').toUpperCase();
    const esMas = gen.startsWith('M') || gen === '1';

    let targetGrupo = 'docentes';
    if (tipo.includes('ADM') || tipo.includes('TSU') || tipo.includes('SEC') || tipo.includes('ASIST') || tipo.includes('OFICINA') || tipo.includes('PROFESIONAL')) {
      targetGrupo = 'administrativos';
    } else if (tipo.includes('OBR') || tipo.includes('ASEAD') || tipo.includes('VIGIL') || tipo.includes('PORTER') || tipo.includes('COCIN') || tipo.includes('MANTEN') || tipo.includes('CHOFER') || tipo.includes('ALBAÑIL') || tipo.includes('SERVICIOS GENERALES')) {
      targetGrupo = 'obreros';
    }

    mMun.totalPersonal++;
    mMun.personal_detallado.total++;

    global[targetGrupo].total++;
    if (esMas) global[targetGrupo].mas++; else global[targetGrupo].fem++;
    global.porDependencia[dep].total++;
    global.porDependencia[dep][targetGrupo].total++;
    if (esMas) global.porDependencia[dep][targetGrupo].mas++; else global.porDependencia[dep][targetGrupo].fem++;

    mMun[targetGrupo].total++;
    if (esMas) mMun[targetGrupo].mas++; else mMun[targetGrupo].fem++;
    mMun.porDependencia[dep].total++;
    mMun.porDependencia[dep][targetGrupo].total++;
    if (esMas) mMun.porDependencia[dep][targetGrupo].mas++; else mMun.porDependencia[dep][targetGrupo].fem++;

    mMun.personal_detallado[targetGrupo].total++;
    if (esMas) mMun.personal_detallado[targetGrupo].mas++; else mMun.personal_detallado[targetGrupo].fem++;
    mMun.personal_detallado.porDependencia[dep].total++;
    mMun.personal_detallado.porDependencia[dep][targetGrupo].total++;
    if (esMas) mMun.personal_detallado.porDependencia[dep][targetGrupo].mas++; else mMun.personal_detallado.porDependencia[dep][targetGrupo].fem++;

    const sit = String(emp.situacion_laboral || emp['situacion-laboral'] || emp.condicion || 'ACTIVO').trim().toUpperCase();
    global.situacion_laboral[sit] = (global.situacion_laboral[sit] || 0) + 1;
    mMun.situacion_laboral[sit] = (mMun.situacion_laboral[sit] || 0) + 1;

    const dt = parseFechaIngreso(emp.fecha_ingreso || emp['fecha-ingreso']);
    const ant = parseInt(emp.antiguedad || emp.anos_servicio, 10) || 0;
    const esJub = (dt && dt <= fechaLimiteJub) || (ant >= 25);

    if (!personalPorPlantelMap.has(dea)) {
      const nomFallback = String(emp.plantel || emp['ubicacion-fisica'] || dea).trim().toUpperCase();
      personalPorPlantelMap.set(dea, {
        dea,
        nombre: nomFallback,
        dependencia: dep,
        municipio: mun,
        total: 0,
        docentes: { total: 0, mas: 0, fem: 0 },
        administrativos: { total: 0, mas: 0, fem: 0 },
        obreros: { total: 0, mas: 0, fem: 0 },
        situacion_laboral: {},
        jubilables: { total: 0, lista: [] }
      });
      solvenciaPorPlantelMap.set(dea, {
        dea,
        nombre: nomFallback,
        nominal: nomFallback,
        dependencia: dep,
        parroquia: String(emp.parroquia || '').trim().toUpperCase(),
        esPlanta: esPlantaPers,
        totalPersonal: 0,
        bienCompletos: 0,
        bienPendientes: 0,
        docentesAula: 0,
        racCompletos: 0,
        racPendientes: 0
      });
    }

    const pPlant = personalPorPlantelMap.get(dea);
    pPlant.total++;
    pPlant[targetGrupo].total++;
    if (esMas) pPlant[targetGrupo].mas++; else pPlant[targetGrupo].fem++;
    pPlant.situacion_laboral[sit] = (pPlant.situacion_laboral[sit] || 0) + 1;

    if (esJub) {
      global.jubilables.total++;
      pPlant.jubilables.total++;
      pPlant.jubilables.lista.push({ cedula: ced, nombre: nom, tipo: targetGrupo, antiguedad: ant });
    }

    // --- Evaluación de Solvencia RAC Pedagógico y Bienestar Social ---
    const sPlant = solvenciaPorPlantelMap.get(dea);
    sPlant.totalPersonal++;
    const estBien = evaluarBienestarSocial(emp);
    if (estBien.completo) sPlant.bienCompletos++;
    else sPlant.bienPendientes++;

    const estRac = evaluarPedagogicoRac(emp, esPlantaPers);
    if (estRac.requiere) {
      sPlant.docentesAula++;
      if (estRac.completo) sPlant.racCompletos++;
      else sPlant.racPendientes++;
    }

    // --- Construir fila canónica para el Corte Nocturno Excel (idéntica a admin.js + 7 cols RAC) ---
    const nacionalidad = emp['nacionalidad'] || (String(ced).startsWith('E') ? 'E' : 'V');
    const horasAcad = Number(emp['horas-academicas'] || emp['HORAS ACADEMICAS']) || 0;
    const horasAdmin = Number(emp['horas-administrativas'] || emp['HORAS ADMINISTRATIVAS']) || 0;
    const horasRecibo = Number(emp['horas-recibo']) || (horasAcad + horasAdmin);
    const horasProg = Number(emp['horas-por-programar']) || Math.max(0, horasRecibo - (horasAcad + horasAdmin));

    const filaExcel = {
      'Nacionalidad': nacionalidad,
      'Cédula': ced,
      'Apellidos y Nombres': nom,
      'Género': emp['genero'] || emp['GENERO'] || '',
      'Fecha de Nacimiento': emp['fecha-nacimiento'] || emp['FECHA DE NACIMIENTO'] || '',
      'Edad': emp['edad'] || emp['EDAD'] || '',
      'Estado Civil': emp['estado-civil'] || emp['ESTADO CIVIL'] || '',
      'Lugar de Nacimiento': emp['lugar-nacimiento'] || emp['LUGAR DE NACIMIENTO'] || '',
      'Teléfono Habitación': emp['tel-habitacion'] || emp['TELEFONO HABITACION'] || '',
      'Teléfono Celular': emp['tel-celular'] || emp['TELEFONO CELULAR'] || '',
      'Teléfono Oficina': emp['tel-oficina'] || emp['TELEFONO OFICINA'] || '',
      'Correo Electrónico': emp['correo'] || emp['CORREO ELECTRONICO'] || '',
      'Dirección de Habitación': emp['direccion'] || emp['DIRECCION'] || '',
      'Nivel de Instrucción': emp['nivel-instruccion'] || emp['instruccion'] || emp['NIVEL DE INSTRUCCIÓN'] || '',
      'Profesión / Título': emp['profesion'] || emp['PROFESIÓN'] || emp['PROFESION'] || '',
      'Estado': plInfo?.estado || emp['estado'] || 'MÉRIDA',
      'Municipio': esPlantaPers ? 'LIBERTADOR' : mun,
      'Parroquia': plInfo?.parroquia || emp['parroquia'] || '',
      'Denominación': plInfo?.denominacion || '',
      'Nombre Nominal': plInfo?.nominal || emp.plantel || '',
      'Nuevo Epónimo': plInfo?.nombre || '',
      'Código Plantel (DEA)': dea,
      'Cód. Dependencia': plInfo?.codDependencia || '',
      'Cód. Estadístico': plInfo?.codEstadistico || '',
      'Dependencia': dep,
      'Niveles-Modalidades': plInfo?.nivel || '',
      'Turno(s)': plInfo?.turnos || '',
      'Ubicación Geográfica': plInfo?.ubicacionGeo || '',
      'Ubicación Administrativa': emp['ubicacion-administrativa'] || emp['UBICACIÓN ADMINISTRATIVA'] || '',
      'Tipo de Personal': emp['tipo-personal'] || emp['TIPO PERSONAL'] || '',
      'Subcategoría': emp['subcategoria'] || emp['SUB CATEGORIA 1 TP'] || '',
      'Cargo': emp['cargo'] || emp['CARGO'] || '',
      'Código RAC': emp['codigo-rac'] || emp['codigo-cargo'] || emp['CODIGO RAC'] || '',
      'Cargo / Nivel en Planta': emp['cargo-planta'] || emp.cargo_planta || '',
      'Pertenece Estructura Municipal': emp['pertenece-estructura-municipal'] || emp.pertenece_estructura_municipal || (emp['cargo-estructura-municipal'] ? 'SI' : 'NO'),
      'Cargo Estructura Municipal': emp['cargo-estructura-municipal'] || emp.cargo_estructura_municipal || '',
      'Condición': emp['titular'] || emp['TITULAR'] || '',
      'Fecha de Ingreso': emp['fecha-ingreso'] || emp['FECHA DE INGRESO'] || '',
      'Años de Antigüedad': emp['antiguedad'] || emp['ANTIGUEDAD'] || '',
      'Turnos que Atiende': emp['turnos-atiende'] || emp['TURNOS QUE ATIENDE'] || '',
      'Horas Recibo de Pago': horasRecibo,
      'Horas Académicas': horasAcad,
      'Horas Administrativas': horasAdmin,
      'Horas por Programar': horasProg,
      'Atiende Matrícula': emp['atiende-matricula'] || emp['ATIENDE MATRICUAL'] || '',
      'Nivel / Modalidad': emp['nivel-modalidad'] || emp['NIVEL O MODALIDAD'] || '',
      'Especialidad que Imparte': emp['especialidad-imparte'] || emp['ESPECIALIDAD QUE IMPARTE EL DOCENTE'] || '',
      ...obtenerColumnasRac(emp),
      'Situación Laboral': emp['situacion-laboral'] || emp['SITUACIÓN DEL TRABAJADOR'] || '',
      'Observaciones': emp['observaciones'] || emp['OBSERVACIÓN'] || emp['OBSERVACION'] || '',
      'Talla Camisa': emp['talla-camisa'] || emp['TALLA DE CAMISA'] || '',
      'Talla Pantalón': emp['talla-pantalon'] || emp['TALLA DE PANTALÓN'] || '',
      'Talla Zapato': emp['talla-zapato'] || emp['TALLA DE ZAPATO'] || '',
      'Actividad Deportiva': emp['actividad-deportiva'] || emp['ACTIVIDAD DEPORTIVA'] || '',
      'Actividad Cultural': emp['actividad-cultural'] || emp['ACTIVIDAD CULTURAL'] || '',
      'Posee Alguna Enfermedad': emp['tipo-enfermedad'] || emp['posee-enfermedad'] || emp['TIPO DE ENFERMEDAD'] || '',
      'Requiere Medicamento': emp['medicamento'] || emp['requiere-medicamento'] || emp['MEDICAMENTO'] || '',
      'Discapacidad': emp['discapacidad'] || emp['POSEE DISCAPACIDAD'] || '',
      'UBCH': emp['ubch'] || emp['UBCH'] || '',
      'Circuito Comunal': emp['circuito-comunal'] || emp['CIRCUITO COMUNAL'] || '',
      'Centro de Votación': emp['centro-votacion'] || emp['CENTRO DE VOTACION'] || '',
      'Tipo de Vivienda': emp['tipo-vivienda'] || emp['TIPO DE VIVIENDA'] || '',
      'Material de Vivienda': emp['tipo-material'] || emp['material-vivienda'] || emp['TIPO DE MATERIAL'] || '',
      'Condición de Vivienda': emp['condicion-vivienda'] || emp['CONDICIÓN DE VIVIENDA'] || ''
    };

    if (!filasExcelPorMunicipio.has(mun)) filasExcelPorMunicipio.set(mun, []);
    filasExcelPorMunicipio.get(mun).push(filaExcel);
  }

  // 3. Consolidar planteles (matrícula, personal_detallado y solvencia) por Municipio y Global
  plantelesMap.forEach((pl, dea) => {
    const mun = pl.municipio;
    const mMun = asegurarMunicipio(mun);
    mMun.totalPlanteles++;

    if (!pl.esPlanta) {
      mMun.matricula.plantelesTotal++;
      if (pl.cargado) {
        mMun.matricula.cargados++;
        global.matricula.cargados++;
      } else {
        mMun.matricula.pendientes++;
        global.matricula.pendientes++;
      }
      const mTot = pl.matricula.total;
      const mMas = pl.matricula.masculino;
      const mFem = pl.matricula.femenino;
      mMun.matricula.total += mTot;
      mMun.matricula.masculino += mMas;
      mMun.matricula.femenino += mFem;
      global.matricula.total += mTot;
      global.matricula.masculino += mMas;
      global.matricula.femenino += mFem;
      mMun.matricula.planteles.push({
        dea,
        nombre: pl.nombre,
        dependencia: pl.dependencia,
        cargado: pl.cargado,
        total: mTot,
        masculino: mMas,
        femenino: mFem
      });
    }

    const persPlant = personalPorPlantelMap.get(dea) || { total: 0, docentes: { total: 0, mas: 0, fem: 0 }, administrativos: { total: 0, mas: 0, fem: 0 }, obreros: { total: 0, mas: 0, fem: 0 }, jubilables: { total: 0, lista: [] } };
    mMun.personal_detallado.planteles.push({
      dea,
      nombre: pl.nombre,
      dependencia: pl.dependencia,
      total: persPlant.total,
      docentes: persPlant.docentes,
      administrativos: persPlant.administrativos,
      obreros: persPlant.obreros,
      jubilables: persPlant.jubilables
    });
  });

  // Consolidar Solvencia de todos los planteles (incluyendo Planta Central en su jurisdicción, y sumando en Global)
  solvenciaPorPlantelMap.forEach((s) => {
    const plBase = plantelesMap.get(s.dea);
    const mun = s.esPlanta ? 'PLANTA CENTRAL' : normalizarMunicipio(plBase?.municipio || personalPorPlantelMap.get(s.dea)?.municipio || '');
    if (!mun) return;
    const mMun = asegurarMunicipio(mun);

    const sinPersonal = s.totalPersonal === 0;
    const solventeRac = s.esPlanta ? (!sinPersonal) : (!sinPersonal && s.racPendientes === 0);
    const solventeBienestar = !sinPersonal && s.bienPendientes === 0;
    const solventeAmbos = solventeRac && solventeBienestar;

    const itemSolv = {
      dea: s.dea,
      nombre: s.nombre,
      nominal: s.nominal,
      dependencia: s.dependencia,
      parroquia: s.parroquia,
      esPlanta: s.esPlanta,
      sinPersonal,
      totalPersonal: s.totalPersonal,
      bienCompletos: s.bienCompletos,
      bienPendientes: s.bienPendientes,
      docentesAula: s.docentesAula,
      racCompletos: s.racCompletos,
      racPendientes: s.racPendientes,
      solventeRac,
      solventeBienestar,
      solventeAmbos
    };

    mMun.solvencia.planteles.push(itemSolv);
    mMun.solvencia.plantelesTotal++;
    if (sinPersonal) mMun.solvencia.plantelesSinPersonal++;
    else mMun.solvencia.plantelesConPersonal++;

    if (solventeAmbos) mMun.solvencia.plantelesSolventesAmbos++;
    else mMun.solvencia.plantelesPendientesCualquiera++;

    if (!s.esPlanta && (sinPersonal || !solventeRac)) mMun.solvencia.plantelesPendientesRac++;
    if (sinPersonal || !solventeBienestar) mMun.solvencia.plantelesPendientesBienestar++;

    mMun.solvencia.totalDocentesAula += s.docentesAula;
    mMun.solvencia.docentesRacCompletos += s.racCompletos;
    mMun.solvencia.docentesRacPendientes += s.racPendientes;
    mMun.solvencia.totalFuncionarios += s.totalPersonal;
    mMun.solvencia.funcionariosBienestarCompletos += s.bienCompletos;
    mMun.solvencia.funcionariosBienestarPendientes += s.bienPendientes;

    // Acumular en Global Estadal
    global.solvencia.plantelesTotal++;
    if (sinPersonal) global.solvencia.plantelesSinPersonal++;
    else global.solvencia.plantelesConPersonal++;
    if (solventeAmbos) global.solvencia.plantelesSolventesAmbos++;
    else global.solvencia.plantelesPendientesCualquiera++;
    if (!s.esPlanta && (sinPersonal || !solventeRac)) global.solvencia.plantelesPendientesRac++;
    if (sinPersonal || !solventeBienestar) global.solvencia.plantelesPendientesBienestar++;

    global.solvencia.totalDocentesAula += s.docentesAula;
    global.solvencia.docentesRacCompletos += s.racCompletos;
    global.solvencia.docentesRacPendientes += s.racPendientes;
    global.solvencia.totalFuncionarios += s.totalPersonal;
    global.solvencia.funcionariosBienestarCompletos += s.bienCompletos;
    global.solvencia.funcionariosBienestarPendientes += s.bienPendientes;
  });

  Object.keys(porMunicipio).forEach(m => {
    porMunicipio[m].solvencia.planteles.sort((a, b) => a.nombre.localeCompare(b.nombre));
    global.matricula.porMunicipio[m] = {
      total: porMunicipio[m].matricula.total,
      masculino: porMunicipio[m].matricula.masculino,
      femenino: porMunicipio[m].matricula.femenino,
      plantelesTotal: porMunicipio[m].totalPlanteles,
      cargados: porMunicipio[m].matricula.cargados,
      pendientes: porMunicipio[m].matricula.pendientes
    };
  });

  global.totalMatricula = global.matricula.total;
  global.personal_detallado = {
    total: global.totalPersonal,
    docentes: { ...global.docentes },
    administrativos: { ...global.administrativos },
    obreros: { ...global.obreros },
    porDependencia: global.porDependencia
  };

  const aliases = {
    'JULIO CESAR SALAS': 'JULIO CESAR',
    'JULIO CÉSAR SALAS': 'JULIO CESAR',
    'CARACCIOLO PARRA OLMEDO': 'CARACCIOLO PARRA',
    'ANTONIO PINTO SALINAS': 'ANTONIO PINTO SALINA',
    'TULIO FEBRES CORDERO': 'TULIO FEBRES',
    'ANDRÉS BELLO': 'ANDRES BELLO',
    'CAMPO ELÍAS': 'CAMPO ELIAS',
    'ARZOBISPO CHACÓN': 'ARZOBISPO CHACON',
    'RIVAS DÁVILA': 'RIVAS DAVILA',
    'JUSTO BRICENO': 'JUSTO BRICEÑO',
    'PLANTA_CENTRAL': 'PLANTA CENTRAL'
  };

  for (const [alias, canonical] of Object.entries(aliases)) {
    if (porMunicipio[canonical]) {
      porMunicipio[alias] = porMunicipio[canonical];
    }
  }

  const resultadoResumen = {
    fecha_generacion: fechaCorteISO,
    origen: 'Corte Nocturno Oficial SGH Mérida (Zero-Cost)',
    version: '2.38.20',
    fecha_corte: fechaCorteISO,
    descripcion_corte: 'Corte Consolidado SGH Mérida con Solvencia RAC Pedagógico y Bienestar Social',
    global,
    porMunicipio
  };

  fs.mkdirSync(path.dirname(OUTPUT_RESUMEN), { recursive: true });
  fs.writeFileSync(OUTPUT_RESUMEN, JSON.stringify(resultadoResumen), 'utf8');
  if (fs.existsSync(path.dirname(DIST_RESUMEN))) {
    fs.writeFileSync(DIST_RESUMEN, JSON.stringify(resultadoResumen), 'utf8');
  }
  console.log(`📊 resumen_estadisticas.json generado (${(fs.statSync(OUTPUT_RESUMEN).size / 1024).toFixed(1)} KB).`);
  console.log(`   Solvencia Global: ${global.solvencia.plantelesSolventesAmbos}/${global.solvencia.plantelesTotal} instituciones al 100% | RAC docentes: ${global.solvencia.docentesRacCompletos}/${global.solvencia.totalDocentesAula} | Bienestar: ${global.solvencia.funcionariosBienestarCompletos}/${global.solvencia.totalFuncionarios}`);

  // 4. Generar paquetes cifrados AES-256-GCM del Corte Nocturno por Municipio + Manifiesto
  const keyBuf = await obtenerOCrearLlaveCorteNocturno(token, fechaCorteISO, personalValido.length, guardarLlave);

  fs.mkdirSync(CORTE_DIR_PUBLIC, { recursive: true });
  const shardsInfo = {};
  let totalBytesCifrados = 0;

  for (const [mun, filas] of filasExcelPorMunicipio.entries()) {
    const slug = slugMunicipio(mun);
    const encBuf = cifrarGzipAesGcm(filas, keyBuf);
    fs.writeFileSync(path.join(CORTE_DIR_PUBLIC, `${slug}.bin`), encBuf);
    if (fs.existsSync(path.resolve('webapp', 'dist'))) {
      fs.mkdirSync(CORTE_DIR_DIST, { recursive: true });
      fs.writeFileSync(path.join(CORTE_DIR_DIST, `${slug}.bin`), encBuf);
    }
    shardsInfo[mun] = { archivo: `${slug}.bin`, registros: filas.length, bytes: encBuf.length };
    totalBytesCifrados += encBuf.length;
  }

  // Añadir aliases al manifiesto para resolución directa desde cualquier variante municipal
  for (const [alias, canonical] of Object.entries(aliases)) {
    if (shardsInfo[canonical]) {
      shardsInfo[alias] = shardsInfo[canonical];
    }
  }

  const manifiesto = {
    fecha_corte: fechaCorteISO,
    total_registros: personalValido.length,
    algoritmo: 'AES-256-GCM+GZIP',
    municipios: shardsInfo
  };
  fs.writeFileSync(path.join(CORTE_DIR_PUBLIC, 'manifiesto.json'), JSON.stringify(manifiesto, null, 2), 'utf8');
  if (fs.existsSync(CORTE_DIR_DIST)) {
    fs.writeFileSync(path.join(CORTE_DIR_DIST, 'manifiesto.json'), JSON.stringify(manifiesto, null, 2), 'utf8');
  }

  console.log(`🔒 Paquetes cifrados del Corte Nocturno generados en webapp/public/corte_nocturno/ (${filasExcelPorMunicipio.size} paquetes, ${(totalBytesCifrados / (1024 * 1024)).toFixed(2)} MB totales).`);

  // Limpiar separadores de libro temporales una vez asegurados todos los archivos del corte
  if (!desdeRespaldo) {
    limpiarSeparadoresCorte();
  }

  // 5. Si --sincronizar-nube está activo, guardar el resumen compacto de solvencia en configuracion/solvencia_global (<150 KB)
  if (token && sincronizarNube) {
    const solvDocUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/configuracion/solvencia_resumen`;
    const resumenLigeroPorMun = {};
    for (const [m, datosM] of Object.entries(porMunicipio)) {
      if (aliases[m]) continue; // No duplicar aliases en el doc ligero de Firestore
      resumenLigeroPorMun[m] = {
        plantelesTotal: datosM.solvencia.plantelesTotal,
        plantelesSolventesAmbos: datosM.solvencia.plantelesSolventesAmbos,
        plantelesPendientesCualquiera: datosM.solvencia.plantelesPendientesCualquiera,
        plantelesPendientesRac: datosM.solvencia.plantelesPendientesRac,
        plantelesPendientesBienestar: datosM.solvencia.plantelesPendientesBienestar,
        totalDocentesAula: datosM.solvencia.totalDocentesAula,
        docentesRacCompletos: datosM.solvencia.docentesRacCompletos,
        docentesRacPendientes: datosM.solvencia.docentesRacPendientes,
        totalFuncionarios: datosM.solvencia.totalFuncionarios,
        funcionariosBienestarCompletos: datosM.solvencia.funcionariosBienestarCompletos,
        funcionariosBienestarPendientes: datosM.solvencia.funcionariosBienestarPendientes
      };
    }
    const rSolv = await fetch(solvDocUrl, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Connection: 'close' },
      body: JSON.stringify(wrapFirestoreFields({
        fecha_corte: fechaCorteISO,
        global: global.solvencia,
        porMunicipio: resumenLigeroPorMun
      }))
    });
    if (rSolv.ok) {
      console.log('☁️ Resumen ligero de solvencia sincronizado en configuracion/solvencia_resumen.');
    }
  }
}

main().catch(err => {
  console.error('❌ Error en ejecutar_corte_nocturno:', err);
  process.exit(1);
});
