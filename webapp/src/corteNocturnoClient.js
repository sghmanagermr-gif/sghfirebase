import { db } from './firebase.js';
import { doc, getDoc } from 'firebase/firestore';
import { normalizarMunicipio } from './geografia.js';

const SESSION_KEY_STORAGE = 'sgh_corte_nocturno_key_b64';

export function formatearFechaCorteLegible(isoStr) {
  if (!isoStr) return 'Corte Nocturno reciente';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return String(isoStr);
  try {
    return d.toLocaleString('es-VE', {
      timeZone: 'America/Caracas',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  } catch (e) {
    return d.toLocaleString();
  }
}

export async function obtenerInfoManifiestoCorteNocturno(forzarRecarga = false) {
  if (!forzarRecarga && window._cacheManifiestoCorteNocturno) {
    return window._cacheManifiestoCorteNocturno;
  }
  const resp = await fetch('/corte_nocturno/manifiesto.json?v=' + Date.now());
  if (!resp.ok) {
    throw new Error(`No se encontró el manifiesto del Corte Nocturno (HTTP ${resp.status}).`);
  }
  const manifiesto = await resp.json();
  window._cacheManifiestoCorteNocturno = manifiesto;
  return manifiesto;
}

async function obtenerCryptoKeyCorteNocturno() {
  if (window._cacheCorteKeyCrypto) {
    return window._cacheCorteKeyCrypto;
  }

  let keyB64 = '';
  try {
    keyB64 = sessionStorage.getItem(SESSION_KEY_STORAGE) || '';
  } catch (e) {}

  if (!keyB64) {
    try {
      const snap = await getDoc(doc(db, 'configuracion', 'corte_nocturno'));
      if (!snap.exists() || !snap.data()?.key_b64) {
        throw new Error('No se pudo validar la llave institucional del Corte Nocturno.');
      }
      keyB64 = String(snap.data().key_b64).trim();
      try {
        sessionStorage.setItem(SESSION_KEY_STORAGE, keyB64);
      } catch (e) {}
    } catch (errFs) {
      const is429 = errFs?.code === 'resource-exhausted' || String(errFs?.message || '').toLowerCase().includes('quota');
      if (is429) {
        throw new Error('La cuota diaria gratuita de lecturas se completó temporalmente por hoy y se restablecerá automáticamente cerca de las 4:00 a. m.');
      }
      throw errFs;
    }
  }

  const binaryStr = atob(keyB64);
  const keyBytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    keyBytes[i] = binaryStr.charCodeAt(i);
  }

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'AES-GCM' },
    false,
    ['decrypt']
  );

  window._cacheCorteKeyCrypto = cryptoKey;
  return cryptoKey;
}

async function cargarYDescifrarArchivoBin(nombreArchivo, cryptoKey, versionTag = '') {
  window._cacheShardsCorteNocturno = window._cacheShardsCorteNocturno || {};
  const cacheKey = `${nombreArchivo}_${versionTag}`;
  if (window._cacheShardsCorteNocturno[cacheKey]) {
    return window._cacheShardsCorteNocturno[cacheKey];
  }

  const resp = await fetch(`/corte_nocturno/${nombreArchivo}?v=${encodeURIComponent(versionTag || Date.now())}`);
  if (!resp.ok) {
    throw new Error(`No se pudo descargar el paquete ${nombreArchivo} (HTTP ${resp.status}).`);
  }
  const encryptedBuf = await resp.arrayBuffer();
  const bytes = new Uint8Array(encryptedBuf);
  if (bytes.length < 29) {
    throw new Error(`Paquete ${nombreArchivo} incompleto o inválido.`);
  }

  const iv = bytes.slice(0, 12);
  const cipherAndTag = bytes.slice(12);

  let gzPlainBuffer;
  try {
    gzPlainBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      cryptoKey,
      cipherAndTag
    );
  } catch (errDec) {
    try { sessionStorage.removeItem(SESSION_KEY_STORAGE); } catch (e) {}
    window._cacheCorteKeyCrypto = null;
    const freshKey = await obtenerCryptoKeyCorteNocturno();
    gzPlainBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      freshKey,
      cipherAndTag
    );
  }

  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Este navegador no soporta descompresión nativa para el Corte Nocturno.');
  }

  const streamDescomprimido = new Blob([gzPlainBuffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  const jsonTexto = await new Response(streamDescomprimido).text();
  const filas = JSON.parse(jsonTexto);

  window._cacheShardsCorteNocturno[cacheKey] = Array.isArray(filas) ? filas : [];
  return window._cacheShardsCorteNocturno[cacheKey];
}

export async function obtenerFilasDesdeCorteNocturno({ municipio = '', plantelCod = null, excluirPlanta = false } = {}) {
  const manifiesto = await obtenerInfoManifiestoCorteNocturno();
  const cryptoKey = await obtenerCryptoKeyCorteNocturno();
  const versionTag = manifiesto.fecha_corte || '';

  const deaFiltro = plantelCod ? String(plantelCod).trim().toUpperCase() : '';
  const munRaw = String(municipio || '').trim().toUpperCase();
  const munNorm = (munRaw === 'TODOS' || munRaw === 'PLANTA_CENTRAL' || munRaw === 'PLANTA CENTRAL')
    ? munRaw
    : normalizarMunicipio(munRaw);

  let archivosObjetivo = [];

  if (deaFiltro && deaFiltro.startsWith('0012')) {
    const entryPlanta = manifiesto.municipios?.['PLANTA CENTRAL'] || manifiesto.municipios?.['PLANTA_CENTRAL'];
    if (entryPlanta?.archivo) archivosObjetivo = [entryPlanta.archivo];
  } else if (munNorm === 'PLANTA_CENTRAL' || munNorm === 'PLANTA CENTRAL') {
    const entryPlanta = manifiesto.municipios?.['PLANTA CENTRAL'] || manifiesto.municipios?.['PLANTA_CENTRAL'];
    if (entryPlanta?.archivo) archivosObjetivo = [entryPlanta.archivo];
  } else if (munNorm === 'TODOS') {
    const setUnicos = new Set();
    Object.values(manifiesto.municipios || {}).forEach(info => {
      if (info?.archivo) setUnicos.add(info.archivo);
    });
    archivosObjetivo = Array.from(setUnicos);
  } else {
    let entryMun = manifiesto.municipios?.[munRaw] || manifiesto.municipios?.[munNorm];
    if (!entryMun && deaFiltro) {
      try {
        let resumen = window._cacheResumenData;
        if (!resumen) {
          const rRes = await fetch('/resumen_estadisticas.json?v=' + encodeURIComponent(versionTag || Date.now()));
          if (rRes.ok) {
            resumen = await rRes.json();
            window._cacheResumenData = resumen;
          }
        }
        if (resumen?.porMunicipio) {
          for (const [mKey, mObj] of Object.entries(resumen.porMunicipio)) {
            const listaPl = mObj?.solvencia?.planteles || mObj?.matricula?.planteles || mObj?.personal_detallado?.planteles || [];
            if (listaPl.some(p => String(p.dea || '').trim().toUpperCase() === deaFiltro)) {
              entryMun = manifiesto.municipios?.[mKey] || manifiesto.municipios?.[normalizarMunicipio(mKey)];
              if (entryMun) break;
            }
          }
        }
      } catch (eLookup) {}
    }
    if (entryMun?.archivo) {
      archivosObjetivo = [entryMun.archivo];
    }
  }

  if (archivosObjetivo.length === 0) {
    throw new Error(`No se encontró paquete del Corte Nocturno para el ámbito "${munRaw || deaFiltro}".`);
  }

  let acumulado = [];
  for (const archivo of archivosObjetivo) {
    const filasShard = await cargarYDescifrarArchivoBin(archivo, cryptoKey, versionTag);
    acumulado = acumulado.concat(filasShard);
  }

  if (deaFiltro) {
    acumulado = acumulado.filter(r => String(r['Código Plantel (DEA)'] || '').trim().toUpperCase() === deaFiltro);
  }

  if (excluirPlanta) {
    acumulado = acumulado.filter(r => !String(r['Código Plantel (DEA)'] || '').trim().toUpperCase().startsWith('0012'));
  }

  acumulado.sort((a, b) => {
    if (munNorm === 'TODOS') {
      const mA = String(a['Municipio'] || '').localeCompare(String(b['Municipio'] || ''));
      if (mA !== 0) return mA;
    }
    const dA = String(a['Código Plantel (DEA)'] || '').localeCompare(String(b['Código Plantel (DEA)'] || ''));
    if (dA !== 0) return dA;
    return String(a['Apellidos y Nombres'] || '').localeCompare(String(b['Apellidos y Nombres'] || ''));
  });

  const filasNumeradas = acumulado.map((fila, idx) => ({
    'N°': idx + 1,
    ...fila
  }));

  return {
    filas: filasNumeradas,
    fechaCorte: manifiesto.fecha_corte || '',
    fechaCorteLegible: formatearFechaCorteLegible(manifiesto.fecha_corte)
  };
}
