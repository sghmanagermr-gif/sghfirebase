import { safeSetDoc, safeUpdateDoc, safeAddDoc } from './dbUtils.js';
import { doc, getDoc, getDocFromServer, setDoc, updateDoc, collection, query, where, getCountFromServer, getDocs, getDocsFromServer, onSnapshot, deleteDoc, deleteField } from 'firebase/firestore';
import * as XLSX from 'xlsx';
import { showToast, showAlert } from './uiUtils.js';
import { getMunicipios, getParroquias, normalizarMunicipio, getVariantesMunicipio } from './geografia.js';
import { sonTurnosCoincidentes, obtenerColumnasExcelRacPedagogico } from './personalWizard.js';
import { obtenerFilasDesdeCorteNocturno, obtenerInfoManifiestoCorteNocturno, formatearFechaCorteLegible } from './corteNocturnoClient.js';

function normTextoAlerta(valor) {
  return String(valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
}

function normalizarDep(raw) {
  const d = normTextoAlerta(raw);
  if (d.includes('AUTONOM')) return 'AUTONOMA';
  if (d.includes('SUBVENCION')) return 'SUBVENCIONADA';
  if (d.includes('PRIVAD')) return 'PRIVADA';
  if (d.includes('MUNICIPAL')) return 'MUNICIPAL';
  if (d.includes('ESTADAL') && !d.includes('NACIONAL')) return 'ESTADAL';
  return 'NACIONAL';
}

function clasificarTipoPersonalAlerta(rawTipo) {
  const t = normTextoAlerta(rawTipo);
  if (t.includes('DOCENTE')) return 'DOCENTE';
  if (t.includes('OBRERO')) return 'OBRERO';
  if (t.includes('ADMINISTRATIVO')) return 'ADMINISTRATIVO';
  return 'OTRO';
}

function esCargoAutorizadoPlanta(cargoNorm, codRacNorm, cargoPlantaNorm = '') {
  if (cargoPlantaNorm === 'JEFE DE ZONA' || cargoPlantaNorm === 'JEFE DE DIVISION' || cargoPlantaNorm === 'COORDINADOR') {
    return true;
  }
  if (cargoPlantaNorm === 'OTROS') {
    return false;
  }
  if (codRacNorm === '210LNR' || codRacNorm === '240LNR' || codRacNorm === '140LNR') return true;
  return /(JEFE DE ZONA|JEFE DE DIVISION|JEFA DE DIVISION|JEFE DIVISION|JEFA DIVISION|COORDINADOR|COORDINADORA|ASISTENTE EJECUTIVO|DIRECTOR|DIRECTORA|SUPERVISOR|SUPERVISORA|RESPONSABLE|ENCARGADURIA|ENCARGADO|ENCARGADA|ALTO NIVEL)/.test(cargoNorm);
}

/**
 * Motor centralizado de las 5 Alertas Rojas normativas por cédula (SGH Mérida).
 * Evalúa pluricargos, tope legal docente (54h), cabalgamiento de turnos,
 * incompatibilidad de dependencia Nacional y docentes en Planta sin encargaduría.
 */
export function evaluarAlertasRojasFuncionario(cedula, docs = [], resolverDatosPlantel = null) {
  const registros = (docs || []).map((d) => {
    const infoP = typeof resolverDatosPlantel === 'function'
      ? resolverDatosPlantel(d)
      : {
          dea: d['codigo-plantel'] || d['codigoDEA'] || d['codigoPlantel'] || d['CODIGO DEL PLANTEL'] || 'S/D',
          escuela: d['ubicacion-fisica'] || d.plantel || d['UBICACIÓN FÍSICA'] || 'Plantel Registrado',
          municipio: d.municipio || 'N/R',
          parroquia: d.parroquia || 'N/R',
          esPlantaPlantel: false,
          nivelPlantel: '',
          dependenciaPlantel: '',
          denominacionPlantel: ''
        };

    const tipoRaw = d['tipo-personal'] || d['TIPO PERSONAL'] || 'N/E';
    const tipo = clasificarTipoPersonalAlerta(tipoRaw);
    const horasAcad = Number(d['horas-academicas'] ?? d['HORAS ACADEMICAS'] ?? 0) || 0;
    const horasAdmin = Number(d['horas-administrativas'] ?? d['HORAS ADMINISTRATIVAS'] ?? 0) || 0;
    const horasRecibo = Number(d['horas-recibo'] ?? d['HORAS RECIBO DE PAGO'] ?? 0) || 0;
    const horasEfectivas = Number(Math.max(horasRecibo, horasAcad + horasAdmin).toFixed(2));
    const turnosRaw = d['turnos-atiende'] || d['TURNOS QUE ATIENDE'] || '';
    const turnosDisplay = Array.isArray(turnosRaw) ? turnosRaw.join(', ') : String(turnosRaw || '').trim();
    const nivelProp = normTextoAlerta(d['nivel-modalidad'] || d['NIVEL O MODALIDAD'] || '');
    const nivelPlantelNorm = normTextoAlerta(infoP.nivelPlantel || '');
    const nivelDoc = nivelProp || nivelPlantelNorm;
    const depRaw = normTextoAlerta(d.dependencia || d['DEPENDENCIA'] || infoP.dependenciaPlantel || '');
    const cargoNombre = normTextoAlerta(d.cargo || d['nombre-cargo'] || d['denominacion-cargo'] || d['CARGO'] || '');
    const cargoPlantaNorm = normTextoAlerta(d['cargo-planta'] || d.cargo_planta || '');
    const cargoEstMunNorm = normTextoAlerta(d['cargo-estructura-municipal'] || d.cargo_estructura_municipal || '');
    const codRac = normTextoAlerta(d['codigo-rac'] || d['codigo-cargo'] || d['CODIGO RAC'] || '');
    const ubicAdmin = normTextoAlerta(d['ubicacion-administrativa'] || d['UBICACIÓN ADMINISTRATIVA'] || '');
    const oficinaNorm = normTextoAlerta(d.oficina || '');
    const deaNorm = normTextoAlerta(infoP.dea || '');
    const escuelaNorm = normTextoAlerta(infoP.escuela || '');
    const denomNorm = normTextoAlerta(infoP.denominacionPlantel || d.denominacion || '');

    return {
      doc: d,
      infoP,
      dea: infoP.dea || 'S/D',
      escuela: infoP.escuela || 'Plantel Registrado',
      municipio: infoP.municipio || 'N/R',
      parroquia: infoP.parroquia || 'N/R',
      tipoRaw,
      tipo,
      horasAcad,
      horasAdmin,
      horasRecibo,
      horasEfectivas,
      turnosRaw,
      turnosDisplay: turnosDisplay || 'N/R',
      nivelDoc,
      depRaw,
      cargoNombre,
      cargoPlanta: cargoPlantaNorm,
      cargoEstructuraMunicipal: cargoEstMunNorm,
      codRac,
      ubicAdmin,
      oficinaNorm,
      deaNorm,
      escuelaNorm,
      denomNorm
    };
  });

  const alertas = [];
  const totalHoras = Number(registros.reduce((acc, r) => acc + r.horasEfectivas, 0).toFixed(2));
  const tieneDocente = registros.some(r => r.tipo === 'DOCENTE');

  // ALERTA 1: Doble Destino Ilegal (Obrero/Adm con >= 2 cargos o > 2 cargos fuera de Media/Adultos legal)
  if (registros.length >= 2) {
    const tieneAdmObrero = registros.some(r => r.tipo === 'OBRERO' || r.tipo === 'ADMINISTRATIVO');
    const esFraccionadoMediaAdultosLegal = registros.every(r =>
      r.tipo === 'DOCENTE' && /(MEDIA|ADULTO|TECNICA|NOCTURN)/.test(`${r.nivelDoc} ${normTextoAlerta(r.turnosDisplay)}`)
    ) && totalHoras <= 54.01;

    if (tieneAdmObrero || (registros.length > 2 && !esFraccionadoMediaAdultosLegal)) {
      const detalleTipos = registros.map(r => `${r.dea} (${r.tipo})`).join(' + ');
      const motivoA1 = tieneAdmObrero
        ? 'Presencia de cargo Administrativo u Obrero en duplicidad multi-plantel (infracción Art. 148 CRBV incluso en turnos o dependencias distintas).'
        : `Más de 2 destinos activos (${registros.length} planteles) fuera del supuesto fraccionado legal de Media/Adultos ≤ 54 hrs.`;
      alertas.push({
        codigo: 'ALERTA_1',
        titulo: '1. Doble Destino Ilegal',
        severidad: 'CRITICA',
        detalle: `${motivoA1} Registros: ${detalleTipos}.`
      });
    }
  }

  // ALERTA 2: Exceso de Tope Legal Docente (> 54 hrs/semana)
  if ((registros.length >= 2 || tieneDocente) && totalHoras > 54.01) {
    const desgloseHoras = registros.map(r => `${r.dea}: ${r.horasEfectivas}h`).join(' + ');
    alertas.push({
      codigo: 'ALERTA_2',
      titulo: '2. Exceso de Carga Horaria (> 54 hrs)',
      severidad: 'CRITICA',
      detalle: `Suma consolidada de ${totalHoras} hrs/semana, excediendo el tope máximo permitido de 54 hrs (${desgloseHoras}).`
    });
  }

  // ALERTA 3: Cabalgamiento de Horario / Choque de Turno
  if (registros.length >= 2) {
    const choques = [];
    for (let i = 0; i < registros.length; i++) {
      for (let j = i + 1; j < registros.length; j++) {
        const a = registros[i];
        const b = registros[j];
        if (sonTurnosCoincidentes(a.turnosRaw, b.turnosRaw)) {
          choques.push(`${a.dea} [${a.turnosDisplay}] ↔ ${b.dea} [${b.turnosDisplay}]`);
        }
      }
    }
    if (choques.length > 0) {
      alertas.push({
        codigo: 'ALERTA_3',
        titulo: '3. Cabalgamiento de Turno',
        severidad: 'CRITICA',
        detalle: `Coincidencia horaria física imposible detectada entre planteles: ${choques.join('; ')}.`
      });
    }
  }

  // ALERTA 4: Incompatibilidad de Dependencia Nacional (Básica + Media/Adultos o Doble Básica Nacional)
  const docentesNacionales = registros.filter(r => r.tipo === 'DOCENTE' && r.depRaw.includes('NACIONAL'));
  if (docentesNacionales.length >= 2) {
    let basicaNacSolo = 0;
    let mediaAdultosNac = 0;
    let mixtoBasicaYMedia = 0;
    docentesNacionales.forEach((r) => {
      const esMediaOAdultos = /(MEDIA|ADULTO|NOCTURN|TECNICA)/.test(`${r.nivelDoc} ${normTextoAlerta(r.turnosDisplay)}`);
      const esBasica = /(INICIAL|PREESCOLAR|PRIMARIA|BASICA)/.test(r.nivelDoc);
      if (esBasica && esMediaOAdultos) mixtoBasicaYMedia++;
      else if (esMediaOAdultos) mediaAdultosNac++;
      else if (esBasica) basicaNacSolo++;
    });

    const combinaBasicaYMedia = (basicaNacSolo > 0 && (mediaAdultosNac > 0 || mixtoBasicaYMedia > 0)) || (mixtoBasicaYMedia >= 2);
    const dobleBasicaNacional = (basicaNacSolo + mixtoBasicaYMedia) >= 2 && mediaAdultosNac === 0;
    if (combinaBasicaYMedia || dobleBasicaNacional) {
      const detalleNac = docentesNacionales.map(r => `${r.dea} (${r.nivelDoc || 'SIN NIVEL'})`).join(' + ');
      alertas.push({
        codigo: 'ALERTA_4',
        titulo: '4. Incompatibilidad Dependencia Nacional',
        severidad: 'CRITICA',
        detalle: `Código docente en dependencia Nacional incompatible entre niveles Básica/Inicial/Primaria y Media/Adultos o doble Básica Nacional: ${detalleNac}.`
      });
    }
  }

  // ALERTA 5: Docentes en Planta Central / Sedes Administrativas sin Cargo de Alto Nivel / Encargaduría (evalúa incluso registro único)
  const docentesPlantaIrregulares = registros.filter((r) => {
    if (r.tipo !== 'DOCENTE') return false;
    const esUbicacionPlanta = Boolean(r.doc?.es_planta === true)
      || Boolean(r.oficinaNorm)
      || Boolean(r.infoP?.esPlantaPlantel)
      || r.deaNorm.startsWith('0012')
      || r.denomNorm === 'SEDE ADMINISTRATIVA'
      || /(PLANTA|ZONA EDUCATIVA|SEDE ADMINISTRATIVA|\bCDCE\b)/.test(`${r.deaNorm} ${r.escuelaNorm} ${r.ubicAdmin}`);

    if (!esUbicacionPlanta) return false;
    const cargoEval = `${r.cargoNombre} ${r.codRac}`;
    return !esCargoAutorizadoPlanta(cargoEval, r.codRac, r.cargoPlanta);
  });

  if (docentesPlantaIrregulares.length > 0) {
    const detallePlanta = docentesPlantaIrregulares
      .map(r => `${r.dea} - Cargo: ${r.cargoNombre || 'S/E'}${r.codRac ? ` (RAC: ${r.codRac})` : ''}${r.cargoPlanta ? ` [Nivel Planta: ${r.cargoPlanta}]` : ''}`)
      .join('; ');
    alertas.push({
      codigo: 'ALERTA_5',
      titulo: '5. Docente en Planta sin Cargo de Alto Nivel / Encargaduría',
      severidad: 'CRITICA',
      detalle: `Personal docente adscrito a Planta/Zona Educativa/Sede Administrativa sin rango de Jefatura, Coordinación nominal, Dirección, Supervisión o código 210LNR: ${detallePlanta}.`
    });
  }

  return {
    cedula,
    alertas,
    codigos: alertas.map(a => a.codigo),
    tieneAlertas: alertas.length > 0,
    totalHoras,
    totalCargos: registros.length,
    registros
  };
}

// Helper de identificación inequívoca de sedes administrativas / Planta Central (Zona Educativa)
export function esPlantaCentralPlantel(p) {
  if (!p) return false;
  if (p.es_planta === true || p.es_sede_administrativa === true) return true;
  if (p.denominacion === 'SEDE ADMINISTRATIVA') return true;
  const dea = String(p.codigos?.plantel || p.codigoDEA || p.id || p._id || '').trim().toUpperCase();
  if (dea.startsWith('0012')) return true;
  return false;
}

// Helper de extracción de datos municipales con soporte multi-alias y blindaje de Planta Central
function getDatosMunicipio(resumenData, munInput) {
  if (!resumenData || !resumenData.porMunicipio) return null;
  const clean = (munInput || '').trim().toUpperCase();
  const norm = normalizarMunicipio(clean);
  let datos = resumenData.porMunicipio[clean]
      || resumenData.porMunicipio[norm]
      || (munInput ? resumenData.porMunicipio[munInput] : null);

  if (!datos) return null;

  // Blindaje estricto para Libertador: garantizar exclusión de Planta Central / Zona Educativa (0012)
  if (norm === 'LIBERTADOR' || clean === 'LIBERTADOR') {
    const tieneSedes = (datos.matricula?.planteles || []).some(p => (p.dea || p.id || '').startsWith('0012') || p.nombre === 'SEDE ADMINISTRATIVA')
      || (datos.personal_detallado?.planteles || []).some(p => (p.dea || p.id || '').startsWith('0012') || p.nombre === 'SEDE ADMINISTRATIVA');

    if (tieneSedes) {
      const plantelesMatLimpios = (datos.matricula?.planteles || []).filter(p => !((p.dea || p.id || '').startsWith('0012') || p.nombre === 'SEDE ADMINISTRATIVA'));
      const cargados = plantelesMatLimpios.filter(p => p.cargado).length;
      const pendientes = plantelesMatLimpios.filter(p => !p.cargado).length;

      let personalSedes = 0;
      let docSedes = 0, admSedes = 0, obrSedes = 0;
      const plantelesPersLimpios = (datos.personal_detallado?.planteles || []).filter(p => {
        const esSede = (p.dea || p.id || '').startsWith('0012') || p.nombre === 'SEDE ADMINISTRATIVA';
        if (esSede) {
          personalSedes += (p.total || 0);
          docSedes += (p.docentes?.total || p.docentes || 0);
          admSedes += (p.administrativos?.total || p.administrativos || 0);
          obrSedes += (p.obreros?.total || p.obreros || 0);
        }
        return !esSede;
      });

      datos = {
        ...datos,
        totalPlanteles: plantelesMatLimpios.length,
        totalPersonal: Math.max(0, (datos.totalPersonal || 0) - personalSedes),
        docentes: typeof datos.docentes === 'object' && datos.docentes !== null
          ? { ...datos.docentes, total: Math.max(0, (datos.docentes.total || 0) - docSedes) }
          : Math.max(0, (datos.docentes || 0) - docSedes),
        administrativos: typeof datos.administrativos === 'object' && datos.administrativos !== null
          ? { ...datos.administrativos, total: Math.max(0, (datos.administrativos.total || 0) - admSedes) }
          : Math.max(0, (datos.administrativos || 0) - admSedes),
        obreros: typeof datos.obreros === 'object' && datos.obreros !== null
          ? { ...datos.obreros, total: Math.max(0, (datos.obreros.total || 0) - obrSedes) }
          : Math.max(0, (datos.obreros || 0) - obrSedes),
        matricula: {
          ...datos.matricula,
          plantelesTotal: plantelesMatLimpios.length,
          cargados,
          pendientes,
          planteles: plantelesMatLimpios
        },
        personal_detallado: datos.personal_detallado ? {
          ...datos.personal_detallado,
          total: Math.max(0, (datos.personal_detallado.total || 0) - personalSedes),
          planteles: plantelesPersLimpios
        } : datos.personal_detallado
      };
    }
  }

  return datos;
}

let isInitialized = false;
let db = null;
let userData = null;

// --- SANEAMIENTO HISTÓRICO: CORRECCIÓN DE EPÓNIMOS Y DATOS INSTITUCIONALES ---
export const CORRECCIONES_EPONIMOS_EXCEL = {
  'OD14841420': { eponimo: '24 DE JUNIO DE 1821', nominal: 'ESCUELA BOLIVARIANA 24 DE JUNIO' },
  'S2183D1401': { eponimo: '12 DE FEBRERO DE 1814', nominal: 'U.E. 12 DE FEBRERO' },
  'OD17241401': { eponimo: '19 DE ABRIL DE 1810', nominal: 'LICEO BOLIVARIANO 19 DE ABRIL' },
  'OD01331406': { eponimo: '19 DE ABRIL DE 1810', nominal: 'ESCUELA 19 DE ABRIL' },
  'OD11311405': { eponimo: '22 DE OCTUBRE DE 1818', nominal: 'E.E. LA QUEBRADA' },
  'OD03171401': { eponimo: '1 DE MAYO', nominal: 'U.E.B. 1ERO DE MAYO' },
  'OD02671401': { eponimo: '23 DE ENERO', nominal: 'ESCUELA BASICA 23 DE ENERO' },
  'OD12311410': { eponimo: '23 DE ENERO DE 1958', nominal: 'C.E. 23 DE ENERO DE 1958' },
  'OD04011401': { eponimo: '12 DE OCTUBRE', nominal: 'E.B. 12 DE OCTUBRE' },
  'ON10031401': { eponimo: '12 DE OCTUBRE', nominal: 'E.P.E. 12 DE OCTUBRE' },
  'OD11461406': { eponimo: '12 DE OCTUBRE', nominal: 'P.E. RURAL ESCOLAR 530' },
  'OD17171412': { eponimo: '5 DE JULIO', nominal: 'J.I. 5 DE JULIO' },
  'OD11451405': { eponimo: '23 DE MAYO', nominal: 'E.E. SORTIFRAN ARRIBA' },
  'OD03621407': {
    eponimo: 'RICARDO RAMIREZ MORENO',
    nominal: 'ESCUELA ESTADAL EL RINCON',
    municipio: 'CARACCIOLO PARRA',
    parroquia: 'TUCANI',
    dependencia: 'ESTADAL',
    nivel: 'INICIAL - PRIMARIA'
  }
};

export function normalizarPlantelConCorrecciones(p) {
  if (!p) return p;
  const dea = (p.codigos?.plantel || p.codigoDEA || p.codigo_plantel || p.id || '').trim().toUpperCase();
  const correc = CORRECCIONES_EPONIMOS_EXCEL[dea];
  if (correc) {
    if (!p.municipio || p.municipio === 'N/A') p.municipio = correc.municipio;
    if (!p.parroquia || p.parroquia === 'N/A') p.parroquia = correc.parroquia;
    if (!p.nivel || p.nivel === 'N/A') p.nivel = correc.nivel;
    if (!p.dependencia || p.dependencia === 'N/A') p.dependencia = correc.dependencia;
    if (!p['nombre-plantel']) p['nombre-plantel'] = {};
    if (!p['nombre-plantel'].nominal && correc.nominal) p['nombre-plantel'].nominal = correc.nominal;
    if ((!p['nombre-plantel']['nuevo-eponimo'] || p['nombre-plantel']['nuevo-eponimo'] === 'SIN NOMBRE') && correc.eponimo) {
      p['nombre-plantel']['nuevo-eponimo'] = correc.eponimo;
      p['nombre-plantel'].nuevo_eponimo = correc.eponimo;
    }
    if (p.nuevo_eponimo === 'SIN NOMBRE' || !p.nuevo_eponimo) {
      p.nuevo_eponimo = correc.eponimo;
    }
    if (!p.codigos) p.codigos = {};
    if (!p.codigos.plantel) p.codigos.plantel = dea;
  }
  return p;
}

export function obtenerEponimoLimpioPlantel(p) {
  if (!p) return '';
  const dea = (p.codigos?.plantel || p.codigoDEA || p.codigo_plantel || p.id || '').trim().toUpperCase();
  if (CORRECCIONES_EPONIMOS_EXCEL[dea]) {
    return CORRECCIONES_EPONIMOS_EXCEL[dea].eponimo;
  }
  const ep = (p['nombre-plantel']?.['nuevo-eponimo'] || p['nombre-plantel']?.nuevo_eponimo || p.nuevo_eponimo || '').trim();
  if (ep && (!isNaN(Number(ep)) || ep.startsWith('-') || /^-?\d+$/.test(ep))) {
    return (p['nombre-plantel']?.nominal || p.denominacion || p.nombre_plantel || ep).trim();
  }
  return ep || (p['nombre-plantel']?.nominal || p.nombre_plantel || p.denominacion || '').trim();
}

// --- ESCUDO ZERO-COST: GESTOR DE CACHÉ DE PLANTELES MUNICIPALES ---
export function obtenerPlantelesMunCache(mun) {
  if (!mun) return null;
  const key = mun.trim().toUpperCase();
  if (window._cachePlantelesMun && Array.isArray(window._cachePlantelesMun[key]) && window._cachePlantelesMun[key].length > 0) {
    window._cachePlantelesMun[key].forEach(normalizarPlantelConCorrecciones);
    return window._cachePlantelesMun[key];
  }
  try {
    const raw = sessionStorage.getItem('sgh_cache_planteles_' + key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        parsed.forEach(normalizarPlantelConCorrecciones);
        window._cachePlantelesMun = window._cachePlantelesMun || {};
        window._cachePlantelesMun[key] = parsed;
        return parsed;
      }
    }
  } catch (e) {}
  return null;
}

export function guardarPlantelesMunCache(mun, list) {
  if (!mun || !Array.isArray(list)) return;
  const key = mun.trim().toUpperCase();
  window._cachePlantelesMun = window._cachePlantelesMun || {};
  window._cachePlantelesMun[key] = list;
  try {
    sessionStorage.setItem('sgh_cache_planteles_' + key, JSON.stringify(list));
  } catch (e) {}
}

export function limpiarPlantelesMunCache(mun) {
  if (!mun) return;
  const key = mun.trim().toUpperCase();
  if (window._cachePlantelesMun) delete window._cachePlantelesMun[key];
  try {
    sessionStorage.removeItem('sgh_cache_planteles_' + key);
  } catch (e) {}
}

export function obtenerPlantelesEstadalCache() {
  if (window._cachePlantelesEstadal && Array.isArray(window._cachePlantelesEstadal) && window._cachePlantelesEstadal.length > 0) {
    window._cachePlantelesEstadal.forEach(normalizarPlantelConCorrecciones);
    return window._cachePlantelesEstadal;
  }
  try {
    const raw = sessionStorage.getItem('sgh_cache_planteles_ESTADAL');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        parsed.forEach(normalizarPlantelConCorrecciones);
        window._cachePlantelesEstadal = parsed;
        return parsed;
      }
    }
  } catch (e) {}
  return null;
}

export function guardarPlantelesEstadalCache(list) {
  if (!Array.isArray(list) || list.length === 0) return;
  window._cachePlantelesEstadal = list;
  try {
    sessionStorage.setItem('sgh_cache_planteles_ESTADAL', JSON.stringify(list));
  } catch (e) {}
}

export function limpiarPlantelesEstadalCache() {
  delete window._cachePlantelesEstadal;
  try {
    sessionStorage.removeItem('sgh_cache_planteles_ESTADAL');
  } catch (e) {}
}

// --- ESCUDO ZERO-COST: GESTOR DE CACHÉ DE MATRÍCULA ESTADAL ---
export function obtenerMatriculaEstadalCache() {
  if (window._cacheMatriculaEstadal && Array.isArray(window._cacheMatriculaEstadal.arrCargados)) {
    return window._cacheMatriculaEstadal;
  }
  try {
    const raw = sessionStorage.getItem('sgh_cache_matricula_estadal');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.arrCargados)) {
        window._cacheMatriculaEstadal = parsed;
        return parsed;
      }
    }
  } catch (e) {}
  return null;
}

export function guardarMatriculaEstadalCache(data) {
  if (!data) return;
  window._cacheMatriculaEstadal = data;
  try {
    sessionStorage.setItem('sgh_cache_matricula_estadal', JSON.stringify(data));
  } catch (e) {}
}

export function limpiarMatriculaEstadalCache() {
  delete window._cacheMatriculaEstadal;
  try {
    sessionStorage.removeItem('sgh_cache_matricula_estadal');
  } catch (e) {}
}

export function verificarPlantelTieneMatricula(p) {
  if (!p || p.es_demo || p.id?.startsWith('DEMO') || p.codigos?.plantel?.startsWith('DEMO')) return { tiene: false, total: 0 };
  if (p.matricula) {
    const mat = p.matricula;
    const totGen = parseInt(mat['total-gen'] || mat.total_gen || 0, 10);
    if (!isNaN(totGen) && totGen > 0) return { tiene: true, total: totGen };

    // Detección directa en modalidades Especial y Adulto
    if (mat.modalidades?.especial) {
      const esp = mat.modalidades.especial;
      const tEsp = parseInt(esp['total-especial'] || 0, 10);
      if (!isNaN(tEsp) && tEsp > 0) return { tiene: true, total: tEsp };
      if (esp.grupos && typeof esp.grupos === 'object') {
        let sEsp = 0;
        Object.values(esp.grupos).forEach(g => {
          sEsp += (parseInt(g.fem || 0, 10) + parseInt(g.mas || 0, 10));
        });
        if (sEsp > 0) return { tiene: true, total: sEsp };
      }
    }
    if (mat.modalidades?.adulto) {
      const adu = mat.modalidades.adulto;
      const tAdu = parseInt(adu['total-adulto'] || 0, 10);
      if (!isNaN(tAdu) && tAdu > 0) return { tiene: true, total: tAdu };
      if (adu.grupos && typeof adu.grupos === 'object') {
        let sAdu = 0;
        Object.values(adu.grupos).forEach(g => {
          sAdu += (parseInt(g.fem || 0, 10) + parseInt(g.mas || 0, 10));
        });
        if (sAdu > 0) return { tiene: true, total: sAdu };
      }
    }

    let suma = 0;
    if (typeof mat === 'object') {
      const sumarRecursivo = (obj) => {
        for (const k in obj) {
          const kLower = k.toLowerCase();
          if (kLower === 'materna' && obj.maternal) continue;
          if (kLower.includes('vacante') || kLower.startsWith('vac_')) continue;
          const val = obj[k];
          if (typeof val === 'number' && val > 0) {
            if (!k.startsWith('total-') && !k.startsWith('tot-')) suma += val;
          } else if (typeof val === 'string' && !isNaN(parseInt(val, 10)) && parseInt(val, 10) > 0) {
            if (!k.startsWith('total-') && !k.startsWith('tot-')) suma += parseInt(val, 10);
          } else if (typeof val === 'object' && val !== null) {
            sumarRecursivo(val);
          }
        }
      };
      sumarRecursivo(mat);
    }
    if (suma > 0) return { tiene: true, total: suma };
  }
  if (p['matricula-total']) {
    const t = parseInt(p['matricula-total'], 10);
    if (!isNaN(t) && t > 0) return { tiene: true, total: t };
  }
  return { tiene: false, total: 0 };
}

export function initAdminDashboard(dbInstance, user) {
  db = dbInstance;
  userData = user;

  // Auto-corrección / reconciliación de cuenta municipal de Santos Marquina si quedó registrada como zonadmin
  if (userData?.email === 'sghcdcez14019@gmail.com' && userData?.rol === 'zonadmin') {
    console.log("[Reconciliación] Ajustando cuenta Santos Marquina a rol munadmin...");
    userData.rol = 'munadmin';
    if (!userData.jerarquia) userData.jerarquia = { estado: 'MERIDA' };
    userData.jerarquia.municipio = 'SANTOS MARQUINA';
    userData.municipio = 'SANTOS MARQUINA';
    try {
      safeUpdateDoc(doc(db, 'usuarios', userData.uid), {
        rol: 'munadmin',
        'jerarquia.municipio': 'SANTOS MARQUINA',
        municipio: 'SANTOS MARQUINA'
      }).catch(e => console.warn("Error persistiendo corrección de rol Santos Marquina:", e));
    } catch (e) {
      console.warn("Error en corrección automática de usuario:", e);
    }
  }

  // Declaraciones principales de estado y elementos DOM de Planteles (Evita TDZ)
  let currentPlanteles = [];
  const gridPlanteles = document.getElementById('grid-planteles') || document.getElementById('tbody-planteles');
  const tbodyPlanteles = gridPlanteles;
  const inpBuscarPlantel = document.getElementById('inp-buscar-plantel');
  const btnLimpiarBuscarPlantel = document.getElementById('btn-limpiar-buscar-plantel');
  const selFiltroMunicipio = document.getElementById('filtro-municipio-plantel');
  const selFiltroParroquia = document.getElementById('filtro-parroquia-plantel');
  const modalPlantel = document.getElementById('modal-plantel');
  const formPlantel = document.getElementById('form-plantel');
  const btnDescargarNominaMun = document.getElementById('btn-descargar-nomina-mun');
  const btnDescargarPlanteles = document.getElementById('btn-descargar-planteles');

  const isMunAdmin = userData?.rol === 'munadmin';
  const isZonAdmin = userData?.rol === 'zonadmin';
  const isSuperAdmin = userData?.rol === 'superadmin' || userData?.rol === 'admin';

  function configurarInterfazPorRol() {
    const isMunAdmin = userData?.rol === 'munadmin';
    const isZonAdmin = userData?.rol === 'zonadmin';
    const isSuperAdmin = userData?.rol === 'superadmin' || userData?.rol === 'admin';
    const mun = normalizarMunicipio(userData.jerarquia?.municipio || userData.municipio || '');

    // Control de visibilidad del selector de municipios en la Pizarra (Superadmin y Zonadmin)
    const containerFiltroPizarra = document.getElementById('container-filtro-pizarra-mun');
    const selFiltroPizarra = document.getElementById('sel-filtro-pizarra-mun');
    if (containerFiltroPizarra && selFiltroPizarra) {
      if (isSuperAdmin || isZonAdmin) {
        containerFiltroPizarra.style.display = 'flex';
        if (selFiltroPizarra.options.length <= 1) {
          selFiltroPizarra.innerHTML = '<option value="ESTADAL">Todo el Estado Mérida (Consolidado)</option><option value="PLANTA CENTRAL">🏛️ Planta Central (Zona Educativa)</option>';
          getMunicipios().forEach(m => {
            const opt = document.createElement('option');
            opt.value = m;
            opt.textContent = m;
            selFiltroPizarra.appendChild(opt);
          });
        }
        if (!selFiltroPizarra._hasListener) {
          selFiltroPizarra._hasListener = true;
          selFiltroPizarra.addEventListener('change', (e) => {
            loadEstadisticas(false, e.target.value);
          });
        }
      } else {
        containerFiltroPizarra.style.display = 'none';
      }
    }
    const permisos = (isZonAdmin && userData?.permisos) ? userData.permisos : null;

    // Helper de evaluación de permisos modulares (Llavero)
    const tienePermiso = (modulo, defecto = true) => {
      if (isSuperAdmin) return true;
      if (isMunAdmin) {
        if (modulo === 'estadisticas' || modulo === 'validacion' || modulo === 'planteles' || modulo === 'nomina') return true;
        return false;
      }
      if (isZonAdmin) {
        if (permisos) {
          return permisos[modulo] === true;
        }
        // Retrocompatibilidad para zonadmin sin permisos configurados aún (todo excepto despliegue)
        return modulo !== 'despliegue';
      }
      return defecto;
    };

    // 1. Botones de nivel superior: Estadísticas, Validación, Auditor de Cédula y Despliegue
    const btnHeaderPizarra = document.getElementById('btn-header-pizarra');
    const cardUsuarios = document.getElementById('card-pizarra-usuarios');
    const cardPlanteles = document.getElementById('card-pizarra-planteles');
    const cardAuditorCedula = document.getElementById('card-pizarra-auditor-cedula');
    const cardDespliegue = document.getElementById('card-pizarra-despliegue');
    const cardAspiradora = document.getElementById('card-pizarra-aspiradora');
    const cardCorteSheets = document.getElementById('card-pizarra-corte-sheets');
    const cardSolvencia = document.getElementById('card-pizarra-solvencia');
    const mostrarModuloSolvencia = true;

    if (btnHeaderPizarra) btnHeaderPizarra.style.cursor = tienePermiso('estadisticas') ? 'pointer' : 'default';
    if (cardUsuarios) cardUsuarios.style.cursor = tienePermiso('validacion') ? 'pointer' : 'default';
    if (cardPlanteles) cardPlanteles.style.cursor = tienePermiso('planteles') ? 'pointer' : 'default';
    if (cardCorteSheets) cardCorteSheets.style.display = isSuperAdmin ? 'flex' : 'none';
    if (cardSolvencia) cardSolvencia.style.display = (mostrarModuloSolvencia && (isSuperAdmin || isZonAdmin || userData?.rol === 'munadmin' || tienePermiso('estadisticas', true))) ? 'flex' : 'none';
    const btnSyncSolvGlobal = document.getElementById('btn-actualizar-solvencia-vivo');
    const btnSyncSolvMun = document.getElementById('btn-actualizar-solvencia-mun-vivo');
    if (btnSyncSolvGlobal) btnSyncSolvGlobal.style.display = (isSuperAdmin || isZonAdmin) ? 'inline-flex' : 'none';
    if (btnSyncSolvMun) btnSyncSolvMun.style.display = (isSuperAdmin || isZonAdmin) ? 'inline-flex' : 'none';
    if (cardAuditorCedula) cardAuditorCedula.style.display = (isSuperAdmin || isZonAdmin || userData?.rol === 'munadmin' || tienePermiso('planteles', true)) ? 'flex' : 'none';
    const btnModoEscanerAlertas = document.getElementById('btn-modo-auditor-escaner');
    if (btnModoEscanerAlertas) {
      const puedeVerEscaner = isSuperAdmin || isZonAdmin;
      btnModoEscanerAlertas.style.display = puedeVerEscaner ? 'inline-flex' : 'none';
      if (!puedeVerEscaner) {
        const secInd = document.getElementById('seccion-auditor-individual');
        const secEsc = document.getElementById('seccion-auditor-escaner');
        const btnInd = document.getElementById('btn-modo-auditor-individual');
        if (secInd) secInd.style.display = 'block';
        if (secEsc) secEsc.style.display = 'none';
        if (btnInd) btnInd.click();
      }
    }
    if (cardDespliegue) cardDespliegue.style.display = tienePermiso('despliegue', false) ? 'flex' : 'none';
    if (cardAspiradora) cardAspiradora.style.display = isSuperAdmin ? 'flex' : 'none';

    // 2. Gestor de BD / Base de datos (Pantalla de Tarjetas) y sus opciones
    const cardPizarraBd = document.getElementById('card-pizarra-bd');
    const tabBdGrid = document.getElementById('admin-tab-bd');
    let algunSubItemVisible = false;

    if (tabBdGrid) {
      tabBdGrid.querySelectorAll('.bd-card-item').forEach(btn => {
        const target = btn.getAttribute('data-target');
        let visible = false;

        if (target === 'admin-tab-planteles') {
          visible = tienePermiso('planteles');
        } else if (btn.id === 'btn-sidebar-descargar-planteles') {
          visible = tienePermiso('planteles');
        } else if (btn.id === 'btn-sidebar-descargar-nomina-mun') {
          visible = tienePermiso('nomina');
        } else if (target === 'admin-tab-planes') {
          visible = tienePermiso('planes');
        } else if (target === 'admin-tab-listas') {
          const lista = btn.getAttribute('data-lista');
          let permKey = null;
          if (lista === 'dependencia') permKey = 'cat_dependencia';
          else if (lista === 'modalidades') permKey = 'cat_modalidades';
          else if (lista === 'niveles_educativos') permKey = 'cat_niveles_educativos';
          else if (lista === 'municipios') permKey = 'cat_municipios';
          else if (lista === 'situacion_laboral') permKey = 'cat_situacion_laboral';
          else if (lista === 'instruccion') permKey = 'cat_instruccion';
          else if (lista === 'tipo_vivienda' || lista === 'condicion_vivienda') permKey = 'cat_vivienda';
          else if (lista === 'estado_civil') permKey = 'cat_estado_civil';

          if (isZonAdmin && userData?.permisos && permKey && typeof userData.permisos[permKey] !== 'undefined') {
            visible = userData.permisos[permKey] === true;
          } else {
            visible = tienePermiso('listas');
          }
        }

        btn.style.display = visible ? 'flex' : 'none';
        if (visible) algunSubItemVisible = true;
      });
    }

    if (cardPizarraBd) {
      cardPizarraBd.style.display = algunSubItemVisible ? 'flex' : 'none';
    }

    // 2.1. Control de visibilidad del botón 'Nuevo Plantel' (exclusivo para superadmin y zonadmin)
    const btnNuevoPlantel = document.getElementById('btn-nuevo-plantel');
    if (btnNuevoPlantel) {
      btnNuevoPlantel.style.display = (isSuperAdmin || isZonAdmin) ? 'flex' : 'none';
    }

    // 2.2. Control de visibilidad del selector de roles y selector de municipios en Validación de Usuarios
    const containerFilterRol = document.getElementById('container-filter-rol-usuario');
    if (containerFilterRol) {
      containerFilterRol.style.display = (isSuperAdmin || isZonAdmin) ? 'block' : 'none';
      if (isZonAdmin) {
        const optZon = filterRolUsuario?.querySelector('option[value="zonadmin"]');
        if (optZon) optZon.style.display = 'none';
      }
    }
    const containerFilterMun = document.getElementById('container-filter-municipio-usuario');
    const filterMunUsuario = document.getElementById('filter-municipio-usuario');
    if (containerFilterMun) {
      containerFilterMun.style.display = (isSuperAdmin || isZonAdmin) ? 'block' : 'none';
    }
    if (filterMunUsuario && (isSuperAdmin || isZonAdmin)) {
      const municipios = getMunicipios();
      filterMunUsuario.innerHTML = '<option value="TODOS">🏢 Todos los municipios (23)</option>' +
        municipios.map(m => `<option value="${m}">🏢 ${m}</option>`).join('');
    }
    const valDescEl = document.getElementById('admin-validacion-desc');
    if (valDescEl) {
      if (isMunAdmin) {
        valDescEl.textContent = `Gestiona los accesos de los directores de planteles del municipio ${mun}.`;
      } else if (isZonAdmin) {
        valDescEl.textContent = 'Gestiona los accesos de coordinadores municipales y directores de planteles.';
      } else {
        valDescEl.textContent = 'Gestiona y clasifica accesos de coordinadores zonales, municipales y directores.';
      }
    }

    // 3. Encabezado y Títulos Contextuales
    const adminNameEl = document.getElementById('admin-user-name');
    const adminAvatarEl = document.getElementById('admin-user-avatar') || adminNameEl?.previousElementSibling;
    const statsTitleEl = document.getElementById('admin-stats-title');
    const statsDescEl = document.getElementById('admin-stats-desc');

    if (adminNameEl) {
      adminNameEl.style.display = 'block';
      let nombreTexto = '';
      if (isMunAdmin) {
        nombreTexto = userData.nombre ? `${userData.nombre} (${mun})` : `Coordinador (${mun})`;
        if (adminAvatarEl) adminAvatarEl.textContent = 'CM';
        if (statsTitleEl) statsTitleEl.textContent = `Pizarra Municipal - ${mun}`;
        if (statsDescEl) statsDescEl.textContent = `Resumen del municipio ${mun} en tiempo real.`;
      } else if (isZonAdmin) {
        nombreTexto = userData.nombre || 'Pizarra Estadal';
        if (adminAvatarEl) adminAvatarEl.textContent = 'ZA';
        if (statsTitleEl) statsTitleEl.textContent = 'Pizarra Estadal';
        if (statsDescEl) statsDescEl.textContent = 'Resumen consolidado del estado Mérida.';
      } else {
        nombreTexto = userData.nombre || 'Administrador';
        if (adminAvatarEl) adminAvatarEl.textContent = 'SA';
        if (statsTitleEl) statsTitleEl.textContent = 'Pizarra Estadal';
        if (statsDescEl) statsDescEl.textContent = 'Resumen del sistema en tiempo real.';
      }

      adminNameEl.textContent = nombreTexto;
      adminNameEl.title = nombreTexto; // Tooltip completo al pasar o tocar

      // Reducción dinámica de tamaño según longitud para evitar desbordes en móviles
      const len = nombreTexto.length;
      if (len > 35) {
        adminNameEl.style.fontSize = '0.68rem';
        adminNameEl.style.lineHeight = '1.1';
        adminNameEl.style.maxWidth = '150px';
      } else if (len > 25) {
        adminNameEl.style.fontSize = '0.74rem';
        adminNameEl.style.lineHeight = '1.15';
        adminNameEl.style.maxWidth = '180px';
      } else if (len > 18) {
        adminNameEl.style.fontSize = '0.78rem';
        adminNameEl.style.maxWidth = '210px';
      } else {
        adminNameEl.style.fontSize = '0.85rem';
        adminNameEl.style.maxWidth = '250px';
      }
    }

    // 3.1 Subnav Superior Institucional para Usuarios Administrativos (superadmin, zonadmin, munadmin)
    const badgeSubnav = document.getElementById('subnav-admin-badge-rol');
    const btnSubnavPizarra = document.getElementById('admin-subnav-pizarra');
    const btnSubnavPlanteles = document.getElementById('admin-subnav-planteles');
    const btnSubnavPersonal = document.getElementById('admin-subnav-personal');
    const btnSubnavMatricula = document.getElementById('admin-subnav-matricula');
    const btnSubnavUsuarios = document.getElementById('admin-subnav-usuarios');
    const btnSubnavAuditor = document.getElementById('admin-subnav-auditor');
    const btnSubnavSolvencia = document.getElementById('admin-subnav-solvencia');
    const btnSubnavBd = document.getElementById('admin-subnav-bd');

    if (badgeSubnav) {
      if (isSuperAdmin) {
        badgeSubnav.textContent = '👑 Súper Administrador';
        badgeSubnav.style.background = '#fdf4ff';
        badgeSubnav.style.color = '#9333ea';
        badgeSubnav.style.borderColor = '#f0abfc';
      } else if (isZonAdmin) {
        badgeSubnav.textContent = '🏛️ Zona Educativa Mérida';
        badgeSubnav.style.background = '#eff6ff';
        badgeSubnav.style.color = '#1d4ed8';
        badgeSubnav.style.borderColor = '#bfdbfe';
      } else if (isMunAdmin) {
        badgeSubnav.textContent = `📍 Coordinación: ${mun || 'Municipal'}`;
        badgeSubnav.style.background = '#f0fdf4';
        badgeSubnav.style.color = '#166534';
        badgeSubnav.style.borderColor = '#bbf7d0';
      }
    }

    if (btnSubnavPizarra) btnSubnavPizarra.style.display = tienePermiso('estadisticas') ? 'inline-flex' : 'none';
    if (btnSubnavPlanteles) btnSubnavPlanteles.style.display = tienePermiso('planteles') ? 'inline-flex' : 'none';
    if (btnSubnavPersonal) btnSubnavPersonal.style.display = tienePermiso('estadisticas') ? 'inline-flex' : 'none';
    if (btnSubnavMatricula) btnSubnavMatricula.style.display = tienePermiso('estadisticas') ? 'inline-flex' : 'none';
    if (btnSubnavUsuarios) btnSubnavUsuarios.style.display = tienePermiso('validacion') ? 'inline-flex' : 'none';
    if (btnSubnavAuditor) btnSubnavAuditor.style.display = (isSuperAdmin || isZonAdmin || isMunAdmin || tienePermiso('planteles', true)) ? 'inline-flex' : 'none';
    if (btnSubnavSolvencia) btnSubnavSolvencia.style.display = (mostrarModuloSolvencia && (isSuperAdmin || isZonAdmin || isMunAdmin || tienePermiso('estadisticas', true))) ? 'inline-flex' : 'none';
    if (btnSubnavBd) btnSubnavBd.style.display = (isSuperAdmin || (isZonAdmin && algunSubItemVisible)) ? 'inline-flex' : 'none';

    // 4. Determinar la primera pestaña activa permitida
    document.querySelectorAll('.sidebar-btn').forEach(b => {
      if (!b.classList.contains('accordion-btn')) b.classList.remove('active');
    });
    document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));

    if (tienePermiso('estadisticas')) {
      const tabEst = document.getElementById('admin-tab-estadisticas');
      if (tabEst) tabEst.classList.add('active');
    } else if (tienePermiso('validacion')) {
      const tabVal = document.getElementById('admin-tab-validacion');
      if (tabVal) tabVal.classList.add('active');
    } else if (tienePermiso('planteles')) {
      const tabPlanteles = document.getElementById('admin-tab-planteles');
      if (tabPlanteles) tabPlanteles.classList.add('active');
      loadPlanteles();
    } else if (algunSubItemVisible) {
      const tabBd = document.getElementById('admin-tab-bd');
      if (tabBd) tabBd.classList.add('active');
    } else {
      // Buscar el primer botón visible del sidebar
      const primerBotonVisible = Array.from(document.querySelectorAll('#admin-sidebar .sidebar-btn:not(.accordion-btn)'))
        .find(b => b.style.display !== 'none' && b.id !== 'btn-sidebar-logout');
      if (primerBotonVisible) {
        primerBotonVisible.classList.add('active');
        const tgt = primerBotonVisible.getAttribute('data-target');
        const tabEl = tgt ? document.getElementById(tgt) : null;
        if (tabEl) tabEl.classList.add('active');
      }
    }

    const activeTabInicial = document.querySelector('.admin-tab.active');
    if (activeTabInicial) {
      actualizarAdminSubnavActivo(activeTabInicial.id);
    }
  }

  function actualizarAdminSubnavActivo(targetTabId) {
    const container = document.getElementById('subnav-admin-container');
    if (!container) return;

    const btns = container.querySelectorAll('.user-subnav-btn');
    btns.forEach(b => b.classList.remove('active'));

    let activeBtnId = null;
    if (targetTabId === 'admin-tab-estadisticas') {
      activeBtnId = 'admin-subnav-pizarra';
    } else if (targetTabId === 'admin-tab-planteles') {
      activeBtnId = 'admin-subnav-planteles';
    } else if (targetTabId === 'admin-tab-discriminacion-personal' || targetTabId === 'admin-tab-personal-municipio') {
      activeBtnId = 'admin-subnav-personal';
    } else if (targetTabId === 'admin-tab-estatus-matricula' || targetTabId === 'admin-tab-matricula-municipio') {
      activeBtnId = 'admin-subnav-matricula';
    } else if (targetTabId === 'admin-tab-validacion') {
      activeBtnId = 'admin-subnav-usuarios';
    } else if (targetTabId === 'admin-tab-auditor-cedula') {
      activeBtnId = 'admin-subnav-auditor';
    } else if (targetTabId === 'admin-tab-solvencia' || targetTabId === 'admin-tab-solvencia-municipio') {
      activeBtnId = 'admin-subnav-solvencia';
    } else if (['admin-tab-bd', 'admin-tab-planes', 'admin-tab-listas', 'admin-tab-aspiradora', 'admin-tab-despliegue'].includes(targetTabId)) {
      activeBtnId = 'admin-subnav-bd';
    }

    if (activeBtnId) {
      const btn = document.getElementById(activeBtnId);
      if (btn) btn.classList.add('active');
    }
  }
  window.actualizarAdminSubnavActivo = actualizarAdminSubnavActivo;

  window.cambiarAdminTab = function(targetTabId) {
    const activeUser = window.sgh_user_data || userData;
    const isSuper = activeUser?.rol === 'superadmin' || activeUser?.rol === 'admin';
    const isMun = activeUser?.rol === 'munadmin';
    const isZon = activeUser?.rol === 'zonadmin';
    const p = isZon && activeUser?.permisos ? activeUser.permisos : null;

    if (isMun && targetTabId === 'admin-tab-bd') {
      showToast("No tiene permisos para acceder a Base de Datos.", "warning");
      return;
    }
    if (isZon && p) {
      if (targetTabId === 'admin-tab-estadisticas' && !p.estadisticas) {
        showToast("No tiene permisos para acceder a Métricas.", "warning");
        return;
      }
      if (targetTabId === 'admin-tab-validacion' && !p.validacion) {
        showToast("No tiene permisos para acceder a Validación de Usuarios.", "warning");
        return;
      }
      if (targetTabId === 'admin-tab-planteles' && !p.planteles) {
        showToast("No tiene permisos para acceder a Planteles.", "warning");
        return;
      }
    }

    if (targetTabId === 'admin-tab-solvencia' && isMun) {
      const munAsignado = normalizarMunicipio(activeUser?.jerarquia?.municipio || activeUser?.municipio || '');
      if (munAsignado && window._cacheResumenData) {
        abrirDetalleSolvenciaMunicipio(munAsignado, window._cacheResumenData);
        return;
      }
    }

    document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
    const targetElem = document.getElementById(targetTabId);
    if (targetElem) targetElem.classList.add('active');

    actualizarAdminSubnavActivo(targetTabId);

    if (targetTabId === 'admin-tab-planteles' && typeof loadPlanteles === 'function') {
      loadPlanteles();
    } else if (targetTabId === 'admin-tab-discriminacion-personal' && window._cacheResumenData && typeof renderDiscriminacionPersonalCompleta === 'function') {
      renderDiscriminacionPersonalCompleta(window._cacheResumenData);
    } else if (targetTabId === 'admin-tab-estatus-matricula' && window._cacheResumenData && typeof renderEstatusMatriculaCompleto === 'function') {
      renderEstatusMatriculaCompleto(window._cacheResumenData);
    } else if (targetTabId === 'admin-tab-solvencia' && window._cacheResumenData && typeof renderSolvenciaCompleta === 'function') {
      renderSolvenciaCompleta(window._cacheResumenData);
    } else if (targetTabId === 'admin-tab-auditor-cedula') {
      setTimeout(() => document.getElementById('inp-auditor-cedula')?.focus(), 100);
    } else if (targetTabId === 'admin-tab-despliegue' && typeof loadConfig === 'function') {
      loadConfig();
    }

    const adminMain = document.getElementById('admin-main');
    if (adminMain) adminMain.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (isInitialized) {
     // Si ya se inicializó el DOM, solo recargamos los datos para el nuevo usuario
     currentPlanteles = [];
     configurarInterfazPorRol();
     loadEstadisticas();
     const activeTab = document.querySelector('.admin-tab.active');
     if (activeTab && activeTab.id === 'admin-tab-planteles') {
        loadPlanteles();
     }
     return;
  }
  isInitialized = true;
  // Lógica de Pestañas (Sidebar)
  document.querySelectorAll('.sidebar-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const button = e.target.closest('.sidebar-btn');
      if(!button) return;

      // Logica de Acordeon
      if (button.classList.contains('accordion-btn')) {
         button.classList.toggle('open');
         const content = button.nextElementSibling;
         if (content && content.classList.contains('accordion-content')) {
            if (content.style.display === 'flex') {
               content.style.display = 'none';
               button.querySelector('.arrow').style.transform = 'rotate(0deg)';
            } else {
               content.style.display = 'flex';
               button.querySelector('.arrow').style.transform = 'rotate(-180deg)';
            }
         }
         return; // No navegar ni cerrar el sidebar
      }

      // Descarga de Planteles en Excel
      if (button.id === 'btn-sidebar-descargar-planteles') {
         abrirModalSeleccionarPlanteles();
         if(typeof window.closeSidebar === 'function') window.closeSidebar();
         return;
      }

      // Descarga de Nómina en Excel
      if (button.id === 'btn-sidebar-descargar-nomina-mun') {
         abrirModalSeleccionarNomina();
         if(typeof window.closeSidebar === 'function') window.closeSidebar();
         return;
      }

      // Navegacion normal
      const targetId = button.getAttribute('data-target');
      if (userData?.rol === 'munadmin') {
         if (targetId !== 'admin-tab-estadisticas' && 
             targetId !== 'admin-tab-validacion' && 
             targetId !== 'admin-tab-planteles' &&
             targetId !== 'admin-tab-auditor-cedula' &&
             targetId !== 'admin-tab-bd') {
            return;
         }
      }
      if (userData?.rol === 'zonadmin' && userData?.permisos) {
         const p = userData.permisos;
         if (targetId === 'admin-tab-estadisticas' && !p.estadisticas) {
            showToast("No tiene permisos para acceder a Métricas.", "warning");
            return;
         }
         if (targetId === 'admin-tab-validacion' && !p.validacion) {
            showToast("No tiene permisos para acceder a Validación de Usuarios.", "warning");
            return;
         }
         if (targetId === 'admin-tab-planteles' && !p.planteles) {
            showToast("No tiene permisos para acceder a Planteles.", "warning");
            return;
         }
         if (targetId === 'admin-tab-planes' && !p.planes) {
            showToast("No tiene permisos para acceder a Planes de Estudio.", "warning");
            return;
         }
          if (targetId === 'admin-tab-listas') {
             const lista = button.getAttribute('data-lista');
             let permKey = null;
             if (lista === 'dependencia') permKey = 'cat_dependencia';
             else if (lista === 'modalidades') permKey = 'cat_modalidades';
             else if (lista === 'niveles_educativos') permKey = 'cat_niveles_educativos';
             else if (lista === 'municipios') permKey = 'cat_municipios';
             else if (lista === 'situacion_laboral') permKey = 'cat_situacion_laboral';
             else if (lista === 'instruccion') permKey = 'cat_instruccion';
             else if (lista === 'tipo_vivienda' || lista === 'condicion_vivienda') permKey = 'cat_vivienda';
             else if (lista === 'estado_civil') permKey = 'cat_estado_civil';

             const permitido = (permKey && typeof p[permKey] !== 'undefined') ? p[permKey] : p.listas;
             if (!permitido) {
                showToast(`No tiene permisos para acceder a este catálogo.`, "warning");
                return;
             }
          }
          if (targetId === 'admin-tab-aspiradora' && !isSuperAdmin) {
            showToast("El mantenimiento de base de datos está reservado exclusivamente para el usuario Superadmin.", "warning");
            return;
          }
          if (targetId === 'admin-tab-despliegue' && !p.despliegue) {
            showToast("No tiene permisos para acceder a Despliegue.", "warning");
            return;
          }
      }

      document.querySelectorAll('.sidebar-btn').forEach(b => {
         if(!b.classList.contains('accordion-btn')) b.classList.remove('active');
      });
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      
      button.classList.add('active');
      if(targetId) {
         const targetElem = document.getElementById(targetId);
         if (targetElem) targetElem.classList.add('active');
         if (targetId === 'admin-tab-planteles') { loadPlanteles(); }
         if (targetId === 'admin-tab-despliegue') { loadConfig(); }
         if (targetId === 'admin-tab-planes' && typeof catalogosGlobal !== 'undefined' && (!catalogosGlobal['planes-estudio'] || Object.keys(catalogosGlobal['planes-estudio']).length === 0)) { loadCatalogos(); }
         if (targetId === 'admin-tab-listas') { 
            const lista = button.getAttribute('data-lista');
            const tipo = button.getAttribute('data-tipo');
            if(typeof window.loadListasMaestras === 'function') window.loadListasMaestras(lista, tipo); 
         }
         if (targetId === 'admin-tab-auditor-cedula') {
            setTimeout(() => {
               document.getElementById('inp-auditor-cedula')?.focus();
            }, 100);
         }
      }
      
      if(typeof window.closeSidebar === 'function') window.closeSidebar();
    });
  });

  // Tarjeta "Usuarios del Sistema" en la Pizarra -> Navegación directa a Validación de Usuarios
  const cardPizarraUsuarios = document.getElementById('card-pizarra-usuarios');
  if (cardPizarraUsuarios && !cardPizarraUsuarios._hasNavListener) {
    cardPizarraUsuarios._hasNavListener = true;
    cardPizarraUsuarios.addEventListener('click', () => {
      const activeUser = window.sgh_user_data || userData;
      if (activeUser?.rol === 'zonadmin' && activeUser?.permisos && !activeUser.permisos.validacion) {
        showToast("No tiene permisos para acceder a Validación de Usuarios.", "warning");
        return;
      }
      document.querySelectorAll('.sidebar-btn').forEach(b => {
        if (!b.classList.contains('accordion-btn')) b.classList.remove('active');
      });
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      const tabVal = document.getElementById('admin-tab-validacion');
      if (tabVal) tabVal.classList.add('active');
      actualizarAdminSubnavActivo('admin-tab-validacion');
      const adminMain = document.getElementById('admin-main');
      if (adminMain) adminMain.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Tarjeta "Planteles" en la Pizarra -> Navegación directa a Planteles
  const cardPizarraPlanteles = document.getElementById('card-pizarra-planteles');
  if (cardPizarraPlanteles && !cardPizarraPlanteles._hasNavListener) {
    cardPizarraPlanteles._hasNavListener = true;
    cardPizarraPlanteles.addEventListener('click', () => {
      const activeUser = window.sgh_user_data || userData;
      if (activeUser?.rol === 'zonadmin' && activeUser?.permisos && !activeUser.permisos.planteles) {
        showToast("No tiene permisos para acceder a Planteles.", "warning");
        return;
      }
      document.querySelectorAll('.sidebar-btn').forEach(b => {
        if (!b.classList.contains('accordion-btn')) b.classList.remove('active');
      });
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      const tabPlanteles = document.getElementById('admin-tab-planteles');
      if (tabPlanteles) tabPlanteles.classList.add('active');
      actualizarAdminSubnavActivo('admin-tab-planteles');
      loadPlanteles();
      const adminMain = document.getElementById('admin-main');
      if (adminMain) adminMain.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Tarjeta "Personal Registrado" en la Pizarra -> Navegación directa a Discriminación de Personal
  const cardPizarraPersonal = document.getElementById('card-pizarra-personal');
  if (cardPizarraPersonal && !cardPizarraPersonal._hasNavListener) {
    cardPizarraPersonal._hasNavListener = true;
    cardPizarraPersonal.addEventListener('click', () => {
      document.querySelectorAll('.sidebar-btn').forEach(b => {
        if (!b.classList.contains('accordion-btn')) b.classList.remove('active');
      });
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      const tabDiscPersonal = document.getElementById('admin-tab-discriminacion-personal');
      if (tabDiscPersonal) tabDiscPersonal.classList.add('active');
      actualizarAdminSubnavActivo('admin-tab-discriminacion-personal');
      if (window._cacheResumenData) {
        renderDiscriminacionPersonalCompleta(window._cacheResumenData);
      }
      const adminMain = document.getElementById('admin-main');
      if (adminMain) adminMain.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Botón "Volver a Municipios" desde la pantalla de detalle de personal por municipio
  const btnVolverMunicipiosPersonal = document.getElementById('btn-volver-a-municipios-personal');
  if (btnVolverMunicipiosPersonal && !btnVolverMunicipiosPersonal._hasListener) {
    btnVolverMunicipiosPersonal._hasListener = true;
    btnVolverMunicipiosPersonal.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      const tabDiscPersonal = document.getElementById('admin-tab-discriminacion-personal');
      if (tabDiscPersonal) tabDiscPersonal.classList.add('active');
      actualizarAdminSubnavActivo('admin-tab-discriminacion-personal');
      if (window._cacheResumenData) {
        renderDiscriminacionPersonalCompleta(window._cacheResumenData);
      }
      const adminMain = document.getElementById('admin-main');
      if (adminMain) adminMain.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Tarjeta "Matrícula" en la Pizarra -> Navegación directa a Estatus de Matrícula
  const cardPizarraMatricula = document.getElementById('card-pizarra-matricula');
  if (cardPizarraMatricula && !cardPizarraMatricula._hasNavListener) {
    cardPizarraMatricula._hasNavListener = true;
    cardPizarraMatricula.addEventListener('click', () => {
      document.querySelectorAll('.sidebar-btn').forEach(b => {
        if (!b.classList.contains('accordion-btn')) b.classList.remove('active');
      });
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      const tabEstatusMatricula = document.getElementById('admin-tab-estatus-matricula');
      if (tabEstatusMatricula) tabEstatusMatricula.classList.add('active');
      actualizarAdminSubnavActivo('admin-tab-estatus-matricula');
      if (window._cacheResumenData) {
        renderEstatusMatriculaCompleto(window._cacheResumenData);
      }
      const adminMain = document.getElementById('admin-main');
      if (adminMain) adminMain.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Botón "Volver a Municipios" desde la pantalla de detalle de municipio
  const btnVolverMunicipios = document.getElementById('btn-volver-a-municipios');
  if (btnVolverMunicipios && !btnVolverMunicipios._hasListener) {
    btnVolverMunicipios._hasListener = true;
    btnVolverMunicipios.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      const tabEstatusMatricula = document.getElementById('admin-tab-estatus-matricula');
      if (tabEstatusMatricula) tabEstatusMatricula.classList.add('active');
      actualizarAdminSubnavActivo('admin-tab-estatus-matricula');
      if (window._cacheResumenData) {
        renderEstatusMatriculaCompleto(window._cacheResumenData);
      }
      const adminMain = document.getElementById('admin-main');
      if (adminMain) adminMain.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Tarjeta "Auditoría de Cédulas" en la Pizarra -> Navegación directa a Auditoría de Cédulas
  const cardPizarraAuditorCedula = document.getElementById('card-pizarra-auditor-cedula');
  if (cardPizarraAuditorCedula && !cardPizarraAuditorCedula._hasNavListener) {
    cardPizarraAuditorCedula._hasNavListener = true;
    cardPizarraAuditorCedula.addEventListener('click', () => {
      document.querySelectorAll('.sidebar-btn').forEach(b => {
        if (!b.classList.contains('accordion-btn')) b.classList.remove('active');
      });
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      const tabAuditor = document.getElementById('admin-tab-auditor-cedula');
      if (tabAuditor) tabAuditor.classList.add('active');
      actualizarAdminSubnavActivo('admin-tab-auditor-cedula');
      const adminMain = document.getElementById('admin-main');
      if (adminMain) adminMain.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => {
        document.getElementById('inp-auditor-cedula')?.focus();
      }, 100);
    });
  }

  // Logo y título "SGH Panel" en encabezado -> Navegación directa a la Pizarra
  const btnHeaderPizarra = document.getElementById('btn-header-pizarra');
  if (btnHeaderPizarra && !btnHeaderPizarra._hasNavListener) {
    btnHeaderPizarra._hasNavListener = true;
    btnHeaderPizarra.addEventListener('click', () => {
      const activeUser = window.sgh_user_data || userData;
      if (activeUser?.rol === 'zonadmin' && activeUser?.permisos && !activeUser.permisos.estadisticas) {
        showToast("No tiene permisos para acceder a Métricas.", "warning");
        return;
      }
      document.querySelectorAll('.sidebar-btn').forEach(b => {
        if (!b.classList.contains('accordion-btn')) b.classList.remove('active');
      });
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      const tabEst = document.getElementById('admin-tab-estadisticas');
      if (tabEst) tabEst.classList.add('active');
      actualizarAdminSubnavActivo('admin-tab-estadisticas');
      if (typeof window.closeSidebar === 'function') window.closeSidebar();
      const adminMain = document.getElementById('admin-main');
      if (adminMain) adminMain.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Tarjeta "Despliegue" en la Pizarra -> Navegación directa a Modos de Despliegue
  const cardPizarraDespliegue = document.getElementById('card-pizarra-despliegue');
  if (cardPizarraDespliegue && !cardPizarraDespliegue._hasNavListener) {
    cardPizarraDespliegue._hasNavListener = true;
    cardPizarraDespliegue.addEventListener('click', () => {
      const activeUser = window.sgh_user_data || userData;
      const esSuper = activeUser?.rol === 'superadmin' || activeUser?.rol === 'admin';
      const puedeDespliegue = esSuper || (activeUser?.rol === 'zonadmin' && activeUser?.permisos?.despliegue === true);
      if (!puedeDespliegue) {
        showToast("No tiene permisos para acceder a Despliegue.", "warning");
        return;
      }
      document.querySelectorAll('.sidebar-btn').forEach(b => {
        if (!b.classList.contains('accordion-btn')) b.classList.remove('active');
      });
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      const tabDesp = document.getElementById('admin-tab-despliegue');
      if (tabDesp) tabDesp.classList.add('active');
      actualizarAdminSubnavActivo('admin-tab-despliegue');
      loadConfig();
      const adminMain = document.getElementById('admin-main');
      if (adminMain) adminMain.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Tarjeta "Base de datos" en la Pizarra -> Navegación directa a pantalla Base de datos / Gestor de BD
  const cardPizarraBd = document.getElementById('card-pizarra-bd');
  if (cardPizarraBd && !cardPizarraBd._hasNavListener) {
    cardPizarraBd._hasNavListener = true;
    cardPizarraBd.addEventListener('click', () => {
      document.querySelectorAll('.sidebar-btn').forEach(b => {
        if (!b.classList.contains('accordion-btn')) b.classList.remove('active');
      });
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      const tabBd = document.getElementById('admin-tab-bd');
      if (tabBd) tabBd.classList.add('active');
      actualizarAdminSubnavActivo('admin-tab-bd');
      const adminMain = document.getElementById('admin-main');
      if (adminMain) adminMain.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Tarjeta "Solvencia RAC y Bienestar" (8va Tarjeta en la Pizarra)
  const cardPizarraSolvencia = document.getElementById('card-pizarra-solvencia');
  if (cardPizarraSolvencia && !cardPizarraSolvencia._hasNavListener) {
    cardPizarraSolvencia._hasNavListener = true;
    cardPizarraSolvencia.addEventListener('click', () => {
      document.querySelectorAll('.sidebar-btn').forEach(b => {
        if (!b.classList.contains('accordion-btn')) b.classList.remove('active');
      });
      if (typeof window.cambiarAdminTab === 'function') {
        window.cambiarAdminTab('admin-tab-solvencia');
      }
    });
  }

  const btnVolverMunicipiosSolvencia = document.getElementById('btn-volver-municipios-solvencia');
  if (btnVolverMunicipiosSolvencia && !btnVolverMunicipiosSolvencia._hasListener) {
    btnVolverMunicipiosSolvencia._hasListener = true;
    btnVolverMunicipiosSolvencia.addEventListener('click', () => {
      const activeUser = window.sgh_user_data || userData;
      if (activeUser?.rol === 'munadmin') return;
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      const tabSolv = document.getElementById('admin-tab-solvencia');
      if (tabSolv) tabSolv.classList.add('active');
      actualizarAdminSubnavActivo('admin-tab-solvencia');
      if (window._cacheResumenData) {
        renderSolvenciaCompleta(window._cacheResumenData);
      }
      const adminMain = document.getElementById('admin-main');
      if (adminMain) adminMain.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  const btnActualizarSolvVivo = document.getElementById('btn-actualizar-solvencia-vivo');
  if (btnActualizarSolvVivo && !btnActualizarSolvVivo._hasListener) {
    btnActualizarSolvVivo._hasListener = true;
    btnActualizarSolvVivo.addEventListener('click', () => {
      actualizarSolvenciaEnVivo(null);
    });
  }

  const btnActualizarSolvMunVivo = document.getElementById('btn-actualizar-solvencia-mun-vivo');
  if (btnActualizarSolvMunVivo && !btnActualizarSolvMunVivo._hasListener) {
    btnActualizarSolvMunVivo._hasListener = true;
    btnActualizarSolvMunVivo.addEventListener('click', () => {
      if (window._munActualSolvencia) {
        actualizarSolvenciaEnVivo(window._munActualSolvencia);
      }
    });
  }

  const btnCopiarWhatsappSolv = document.getElementById('btn-copiar-whatsapp-solvencia');
  if (btnCopiarWhatsappSolv && !btnCopiarWhatsappSolv._hasListener) {
    btnCopiarWhatsappSolv._hasListener = true;
    btnCopiarWhatsappSolv.addEventListener('click', () => {
      copiarReporteWhatsappSolvenciaActual();
    });
  }

  // Tarjeta "Mantenimiento de base de datos" en la Pizarra -> Navegación directa a Mantenimiento BD
  const cardPizarraAspiradora = document.getElementById('card-pizarra-aspiradora');
  if (cardPizarraAspiradora && !cardPizarraAspiradora._hasNavListener) {
    cardPizarraAspiradora._hasNavListener = true;
    cardPizarraAspiradora.addEventListener('click', () => {
      const activeUser = window.sgh_user_data || userData;
      const esSuper = activeUser?.rol === 'superadmin' || activeUser?.rol === 'admin';
      if (!esSuper) {
        showToast('El mantenimiento de base de datos está reservado exclusivamente para el usuario Superadmin.', 'warning');
        return;
      }
      document.querySelectorAll('.sidebar-btn').forEach(b => {
        if (!b.classList.contains('accordion-btn')) b.classList.remove('active');
      });
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      const tabAspiradora = document.getElementById('admin-tab-aspiradora');
      if (tabAspiradora) tabAspiradora.classList.add('active');
      actualizarAdminSubnavActivo('admin-tab-aspiradora');
      const adminMain = document.getElementById('admin-main');
      if (adminMain) adminMain.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Tarjeta "Corte Oficial Google Sheets" en la Pizarra -> Abre el modal de Corte Oficial
  const cardPizarraCorteSheets = document.getElementById('card-pizarra-corte-sheets');
  const modalCorteSheets = document.getElementById('modal-corte-google-sheets');
  const btnCerrarModalCorte = document.getElementById('btn-cerrar-modal-corte');
  const btnEjecutarSyncSheets = document.getElementById('btn-ejecutar-sincronizacion-sheets');
  const statusSyncMsg = document.getElementById('status-sync-corte-msg');

  if (cardPizarraCorteSheets && !cardPizarraCorteSheets._hasNavListener) {
    cardPizarraCorteSheets._hasNavListener = true;
    cardPizarraCorteSheets.addEventListener('click', () => {
      const activeUser = window.sgh_user_data || userData;
      const esSuper = activeUser?.rol === 'superadmin' || activeUser?.rol === 'admin';
      if (!esSuper) {
        showToast('La sincronización del Corte Oficial está reservada exclusivamente para el usuario Superadmin.', 'warning');
        return;
      }
      if (modalCorteSheets) modalCorteSheets.style.display = 'flex';
      if (statusSyncMsg) statusSyncMsg.style.display = 'none';
    });
  }

  if (btnCerrarModalCorte && !btnCerrarModalCorte._hasListener) {
    btnCerrarModalCorte._hasListener = true;
    btnCerrarModalCorte.addEventListener('click', () => {
      if (modalCorteSheets) modalCorteSheets.style.display = 'none';
    });
  }

  if (btnEjecutarSyncSheets && !btnEjecutarSyncSheets._hasListener) {
    btnEjecutarSyncSheets._hasListener = true;
    btnEjecutarSyncSheets.addEventListener('click', async () => {
      if (!confirm('¿Deseas verificar y preparar la sincronización del Corte Oficial hacia Google Sheets?\n\nEl documento vinculado es: rac_actualizado.')) return;

      btnEjecutarSyncSheets.disabled = true;
      btnEjecutarSyncSheets.textContent = '⏳ Verificando estado de cuota en Google Cloud...';
      if (statusSyncMsg) {
        statusSyncMsg.style.display = 'block';
        statusSyncMsg.style.background = '#fef3c7';
        statusSyncMsg.style.color = '#92400e';
        statusSyncMsg.style.border = '1px solid #fde68a';
        statusSyncMsg.innerHTML = 'Verificando contador de lecturas en Firestore...';
      }

      try {
        const snapTest = await getDocs(query(collection(db, 'planteles'), limit(1)));
        if (statusSyncMsg) {
          statusSyncMsg.style.background = '#eff6ff';
          statusSyncMsg.style.color = '#1e40af';
          statusSyncMsg.style.border = '1px solid #bfdbfe';
          statusSyncMsg.innerHTML = '✓ Conexión con Firestore activa y disponible. El motor de sincronización ejecutará la extracción completa hacia Google Sheets.';
        }
        showToast('Conexión con Firebase establecida exitosamente.', 'success');
      } catch (err) {
        const is429 = err?.message?.includes('quota') || err?.code === 'resource-exhausted';
        if (statusSyncMsg) {
          statusSyncMsg.style.background = '#fef2f2';
          statusSyncMsg.style.color = '#991b1b';
          statusSyncMsg.style.border = '1px solid #fecaca';
          statusSyncMsg.innerHTML = is429
            ? '⚠️ Cuota diaria de Firestore temporalmente completada. El contador de Google Cloud se restablece automáticamente a las ~3:30 - 4:00 a.m. para el volcado oficial.'
            : 'Estado de conexión: ' + (err.message || 'Error de verificación.');
        }
        showToast(is429 ? 'Cuota diaria de Firestore temporalmente alcanzada.' : 'Estado de conexión verificado.', 'warning');
      } finally {
        btnEjecutarSyncSheets.disabled = false;
        btnEjecutarSyncSheets.innerHTML = '<span>🔄</span> Sincronizar Corte Oficial desde Firebase';
      }
    });
  }

  // Tarjetas dentro de "Gestor de BD" (#admin-tab-bd)
  document.querySelectorAll('#admin-tab-bd .bd-card-item').forEach(card => {
    if (card._hasBdListener) return;
    card._hasBdListener = true;
    card.addEventListener('click', () => {
      const activeUser = window.sgh_user_data || userData;
      const isMun = activeUser?.rol === 'munadmin';
      const isZon = activeUser?.rol === 'zonadmin';
      const p = isZon ? activeUser?.permisos : null;

      if (card.id === 'btn-sidebar-descargar-planteles') {
        if (isZon && p && !p.planteles) {
          showToast("No tiene permisos para acceder a Planteles.", "warning");
          return;
        }
        abrirModalSeleccionarPlanteles();
        return;
      }

      if (card.id === 'btn-sidebar-descargar-nomina-mun') {
        if (isZon && p && !p.nomina) {
          showToast("No tiene permisos para descargar Nómina Municipal.", "warning");
          return;
        }
        abrirModalSeleccionarNomina();
        return;
      }

      const targetId = card.getAttribute('data-target');
      if (isMun) {
        showToast("No tiene permisos para acceder a este módulo.", "warning");
        return;
      }
      if (isZon && p) {
        if (targetId === 'admin-tab-planes' && !p.planes) {
          showToast("No tiene permisos para acceder a Planes de Estudio.", "warning");
          return;
        }
        if (targetId === 'admin-tab-listas') {
          const lista = card.getAttribute('data-lista');
          let permKey = null;
          if (lista === 'dependencia') permKey = 'cat_dependencia';
          else if (lista === 'modalidades') permKey = 'cat_modalidades';
          else if (lista === 'niveles_educativos') permKey = 'cat_niveles_educativos';
          else if (lista === 'municipios') permKey = 'cat_municipios';
          else if (lista === 'situacion_laboral') permKey = 'cat_situacion_laboral';
          else if (lista === 'instruccion') permKey = 'cat_instruccion';
          else if (lista === 'tipo_vivienda' || lista === 'condicion_vivienda') permKey = 'cat_vivienda';
          else if (lista === 'estado_civil') permKey = 'cat_estado_civil';

          const permitido = (permKey && typeof p[permKey] !== 'undefined') ? p[permKey] : p.listas;
          if (!permitido) {
            showToast("No tiene permisos para acceder a este catálogo.", "warning");
            return;
          }
        }
      }

      document.querySelectorAll('.sidebar-btn').forEach(b => {
        if (!b.classList.contains('accordion-btn')) b.classList.remove('active');
      });
      const btnBd = document.getElementById('btn-sidebar-bd');
      if (btnBd) btnBd.classList.add('active');

      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      if (targetId) {
        const targetElem = document.getElementById(targetId);
        if (targetElem) targetElem.classList.add('active');
        if (targetId === 'admin-tab-planes' && typeof catalogosGlobal !== 'undefined' && (!catalogosGlobal['planes-estudio'] || Object.keys(catalogosGlobal['planes-estudio']).length === 0)) {
          loadCatalogos();
        }
        if (targetId === 'admin-tab-listas') {
          const lista = card.getAttribute('data-lista');
          const tipo = card.getAttribute('data-tipo');
          if (typeof window.loadListasMaestras === 'function') window.loadListasMaestras(lista, tipo);
        }
      }
      const adminMain = document.getElementById('admin-main');
      if (adminMain) adminMain.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  // Botón "⬅️ Volver a Gestor de BD" desde Planes de Estudio y Catálogos
  document.querySelectorAll('.btn-volver-gestor-bd').forEach(btn => {
    if (btn._hasBackBdListener) return;
    btn._hasBackBdListener = true;
    btn.addEventListener('click', () => {
      document.querySelectorAll('.sidebar-btn').forEach(b => {
        if (!b.classList.contains('accordion-btn')) b.classList.remove('active');
      });
      const btnBd = document.getElementById('btn-sidebar-bd');
      if (btnBd) btnBd.classList.add('active');
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      const tabBd = document.getElementById('admin-tab-bd');
      if (tabBd) tabBd.classList.add('active');
      const adminMain = document.getElementById('admin-main');
      if (adminMain) adminMain.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  // Helper para formatear números o mostrar mensaje modesto "En cálculo..."
  function renderStatValue(el, val) {
    if (!el) return;
    if (val === 'En mantenimiento') {
      el.classList.add('badge-mantenimiento');
      el.textContent = 'En mantenimiento';
      return;
    }
    if (val === 'En cálculo...' || val === null || val === undefined || val === '') {
      el.classList.remove('badge-mantenimiento');
      el.innerHTML = '<span style="font-size: 1.1rem; font-weight: 600; color: #64748b;">En cálculo...</span>';
      return;
    }
    const num = Number(val);
    if (!isNaN(num)) {
      el.classList.remove('badge-mantenimiento');
      el.textContent = num.toLocaleString();
    } else {
      el.classList.remove('badge-mantenimiento');
      el.textContent = String(val);
    }
  }

  // --- MOTOR VISUAL DE ESTATUS DE MATRÍCULA Y TARJETAS MUNICIPALES (Zero-Cost) ---
  function renderEstatusMatriculaCompleto(resumenData, filtroMun = null) {
    if (!resumenData) return;
    window._cacheResumenData = resumenData;

    const activeUser = window.sgh_user_data || userData;
    const esMunAdminStrict = (activeUser?.rol === 'munadmin');
    const munAsignado = normalizarMunicipio(activeUser?.jerarquia?.municipio || activeUser?.municipio || '');
    if (esMunAdminStrict && munAsignado) {
      filtroMun = munAsignado;
    }

    const matLoading = document.getElementById('stat-mat-loading');
    const seccionMun = document.getElementById('seccion-matricula-municipios');
    if (matLoading) matLoading.style.display = 'none';
    if (seccionMun) seccionMun.style.display = 'block';

    const lblAmbito = document.getElementById('lbl-mat-total-ambito');
    const elTotal = document.getElementById('stat-mat-total-estatal');
    const elAvance = document.getElementById('stat-mat-avance-estatal');
    const elMas = document.getElementById('stat-mat-mas-estatal');
    const elMasPorc = document.getElementById('stat-mat-mas-porc');
    const elFem = document.getElementById('stat-mat-fem-estatal');
    const elFemPorc = document.getElementById('stat-mat-fem-porc');

    const esMun = Boolean(filtroMun);
    const munData = esMun ? (getDatosMunicipio(resumenData, filtroMun)?.matricula || resumenData.porMunicipio?.[filtroMun]?.matricula) : null;
    const matFuente = munData || resumenData.global?.matricula || { totalEstudiantes: 0, total: 0, masculino: 0, femenino: 0, cargados: 0, pendientes: 0, plantelesTotal: 0 };

    const totVal = Number(matFuente.totalEstudiantes !== undefined ? matFuente.totalEstudiantes : (matFuente.total || 0));
    const masVal = Number(matFuente.masculino || 0);
    const femVal = Number(matFuente.femenino || 0);
    const cargadosVal = Number(matFuente.cargados || 0);
    const pendientesVal = Number(matFuente.pendientes || 0);
    const plantelesTotalVal = Number(matFuente.plantelesTotal || (cargadosVal + pendientesVal));

    if (lblAmbito) lblAmbito.textContent = esMun ? `Matrícula Total - Municipio ${filtroMun}` : 'Matrícula Total del Estado';
    if (elTotal) elTotal.textContent = totVal.toLocaleString();
    if (elAvance) elAvance.textContent = `${cargadosVal.toLocaleString()} planteles cargados · ${pendientesVal.toLocaleString()} pendientes (${plantelesTotalVal.toLocaleString()} planteles en total)`;

    const porcMas = totVal > 0 ? ((masVal / totVal) * 100).toFixed(1) : 0;
    const porcFem = totVal > 0 ? ((femVal / totVal) * 100).toFixed(1) : 0;

    if (elMas) elMas.textContent = masVal.toLocaleString();
    if (elMasPorc) elMasPorc.textContent = `${porcMas}%`;
    if (elFem) elFem.textContent = femVal.toLocaleString();
    if (elFemPorc) elFemPorc.textContent = `${porcFem}%`;

    const secMatHeader = document.querySelector('#seccion-matricula-municipios h3');
    const secMatDesc = document.querySelector('#seccion-matricula-municipios p');
    const inpBuscarMatMun = document.getElementById('inp-buscar-mun-matricula');
    if (secMatHeader) {
      secMatHeader.textContent = esMunAdminStrict ? `Matrícula del Municipio ${filtroMun}` : 'Matrícula por Municipio';
    }
    if (secMatDesc) {
      secMatDesc.textContent = esMunAdminStrict ? `Detalle escolar y planteles del municipio ${filtroMun}.` : 'Selecciona un municipio para consultar el detalle de sus planteles.';
    }
    if (inpBuscarMatMun && inpBuscarMatMun.parentElement) {
      inpBuscarMatMun.parentElement.style.display = esMunAdminStrict ? 'none' : 'block';
    }

    // Renderizar Cuadrícula de Tarjetas de Municipios (Estadal: 23 municipios, Munadmin: su municipio)
    const gridMun = document.getElementById('grid-mat-municipios');
    if (gridMun) {
      gridMun.innerHTML = '';
      const municipiosLista = (esMunAdminStrict && filtroMun)
        ? [filtroMun]
        : (filtroMun ? [filtroMun] : getMunicipios());

      municipiosLista.forEach(m => {
        const dMun = getDatosMunicipio(resumenData, m)?.matricula || resumenData.porMunicipio?.[m]?.matricula || { total: 0, masculino: 0, femenino: 0, cargados: 0, pendientes: 0, plantelesTotal: 0, planteles: [] };
        const mTot = Number(dMun.total || 0);
        const mMas = Number(dMun.masculino || 0);
        const mFem = Number(dMun.femenino || 0);
        const mCarg = Number(dMun.cargados || 0);
        const mTotalPlanteles = Number(dMun.plantelesTotal || (dMun.planteles ? dMun.planteles.length : (mCarg + Number(dMun.pendientes || 0))));

        const card = document.createElement('div');
        card.className = 'glass-panel card-mun-mat';
        card.dataset.municipio = m;
        card.style.cssText = 'padding: 18px 20px; border-radius: 12px; cursor: pointer; transition: all 0.2s ease; border-top: 4px solid #ea580c; display: flex; flex-direction: column; justify-content: space-between; background: #ffffff; box-shadow: 0 2px 8px rgba(0,0,0,0.04);';

        card.innerHTML = `
          <div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <h4 style="margin: 0; font-size: 1.05rem; font-weight: 700; color: #1e293b;">${m}</h4>
              <span style="font-size: 0.72rem; font-weight: 700; padding: 3px 8px; border-radius: 12px; background: ${dMun.pendientes === 0 ? '#f0fdf4' : '#fff7ed'}; color: ${dMun.pendientes === 0 ? '#16a34a' : '#c2410c'}; border: 1px solid ${dMun.pendientes === 0 ? '#bbf7d0' : '#fed7aa'}; white-space: nowrap;">
                ${mCarg}/${mTotalPlanteles} planteles
              </span>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: baseline; margin: 10px 0 8px;">
              <span style="font-size: 0.82rem; color: #64748b; font-weight: 600;">Matrícula:</span>
              <span style="font-size: 1.35rem; font-weight: 800; color: #ea580c;">${mTot.toLocaleString()}</span>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 8px 12px; background: #f8fafc; border-radius: 8px; border: 1px solid #f1f5f9; font-size: 0.8rem;">
              <span style="color: #2563eb; font-weight: 600;">👦 Mas: <strong>${mMas.toLocaleString()}</strong></span>
              <span style="color: #db2777; font-weight: 600;">👧 Fem: <strong>${mFem.toLocaleString()}</strong></span>
            </div>
          </div>
          <div style="margin-top: 14px; padding-top: 10px; border-top: 1px dashed #e2e8f0; display: flex; justify-content: flex-end; align-items: center;">
            <span style="font-size: 0.78rem; font-weight: 700; color: #2563eb; display: flex; align-items: center; gap: 4px;">
              Ver planteles <span>➔</span>
            </span>
          </div>
        `;

        card.addEventListener('mouseenter', () => {
          card.style.transform = 'translateY(-3px)';
          card.style.boxShadow = '0 8px 20px rgba(0,0,0,0.08)';
          card.style.borderColor = '#ea580c';
        });
        card.addEventListener('mouseleave', () => {
          card.style.transform = 'translateY(0)';
          card.style.boxShadow = '0 2px 8px rgba(0,0,0,0.04)';
        });

        card.addEventListener('click', () => {
          abrirDetalleMatriculaMunicipio(m, resumenData);
        });

        gridMun.appendChild(card);
      });

      // Filtro en vivo de municipios
      const inpBuscarMun = document.getElementById('inp-buscar-mun-matricula');
      if (inpBuscarMun && !inpBuscarMun._hasFilterListener) {
        inpBuscarMun._hasFilterListener = true;
        inpBuscarMun.addEventListener('input', (e) => {
          const query = (e.target.value || '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
          const cards = gridMun.querySelectorAll('.card-mun-mat');
          cards.forEach(c => {
            const mName = (c.dataset.municipio || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
            c.style.display = mName.includes(query) ? 'flex' : 'none';
          });
        });
      }
    }
  }

  function abrirDetalleMatriculaMunicipio(munNombre, resumenData) {
    if (!resumenData) resumenData = window._cacheResumenData;
    if (!resumenData) return;
    const activeUser = window.sgh_user_data || userData;
    const esMunAdminStrict = (activeUser?.rol === 'munadmin');
    const munAsignado = normalizarMunicipio(activeUser?.jerarquia?.municipio || activeUser?.municipio || '');
    if (esMunAdminStrict && munAsignado) {
      munNombre = munAsignado;
    }
    const munNorm = normalizarMunicipio(munNombre);
    const munData = getDatosMunicipio(resumenData, munNombre)?.matricula || resumenData.porMunicipio?.[munNombre]?.matricula || resumenData.porMunicipio?.[munNorm]?.matricula || { total: 0, masculino: 0, femenino: 0, cargados: 0, pendientes: 0, plantelesTotal: 0, planteles: [] };

    document.querySelectorAll('.sidebar-btn').forEach(b => {
      if (!b.classList.contains('accordion-btn')) b.classList.remove('active');
    });
    document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
    const tabMun = document.getElementById('admin-tab-matricula-municipio');
    if (tabMun) tabMun.classList.add('active');
    actualizarAdminSubnavActivo('admin-tab-matricula-municipio');
    const adminMain = document.getElementById('admin-main');
    if (adminMain) adminMain.scrollTo({ top: 0, behavior: 'smooth' });

    const elTitulo = document.getElementById('titulo-matricula-municipio-detalle');
    const elSubtitulo = document.getElementById('subtitulo-matricula-municipio-detalle');
    const elTotal = document.getElementById('stat-mun-sel-total');
    const elAvance = document.getElementById('stat-mun-sel-avance');
    const elMas = document.getElementById('stat-mun-sel-mas');
    const elFem = document.getElementById('stat-mun-sel-fem');

    const mTot = Number(munData.total || 0);
    const mMas = Number(munData.masculino || 0);
    const mFem = Number(munData.femenino || 0);
    const mCarg = Number(munData.cargados || 0);
    const mPend = Number(munData.pendientes || 0);
    const mTotPlanteles = Number(munData.plantelesTotal || (munData.planteles ? munData.planteles.length : (mCarg + mPend)));

    if (elTitulo) elTitulo.textContent = `Municipio ${munNorm}`;
    if (elSubtitulo) elSubtitulo.textContent = `${mCarg} planteles han registrado matrícula escolar de ${mTotPlanteles} planteles en total.`;
    if (elTotal) elTotal.textContent = mTot.toLocaleString();
    if (elAvance) elAvance.textContent = `${mCarg} planteles cargados · ${mPend} pendientes`;
    if (elMas) elMas.textContent = mMas.toLocaleString();
    if (elFem) elFem.textContent = mFem.toLocaleString();

    const gridPlanteles = document.getElementById('grid-planteles-matricula-mun');
    const inpBuscar = document.getElementById('inp-buscar-plantel-matricula');
    const selFiltro = document.getElementById('sel-filtro-estado-plantel-matricula');
    if (inpBuscar) inpBuscar.value = '';
    if (selFiltro) selFiltro.value = 'TODOS';

    const planteles = Array.isArray(munData.planteles) ? munData.planteles : [];

    function renderTarjetasPlanteles(arr) {
      if (!gridPlanteles) return;
      gridPlanteles.innerHTML = '';

      if (arr.length === 0) {
        gridPlanteles.innerHTML = `
          <div style="grid-column: 1 / -1; text-align: center; padding: 40px 20px; color: #64748b; background: white; border-radius: 12px; border: 1px dashed #cbd5e1;">
            <div style="font-size: 2rem; margin-bottom: 8px;">🏫</div>
            <div style="font-weight: 700; color: #475569; font-size: 1rem;">No se encontraron planteles</div>
            <div style="font-size: 0.85rem; color: #94a3b8; margin-top: 4px;">Intenta con otro término de búsqueda o cambia el filtro de estatus.</div>
          </div>
        `;
        return;
      }

      arr.forEach(p => {
        const card = document.createElement('div');
        card.className = 'glass-panel card-plantel-item';
        card.dataset.dea = p.dea || '';
        card.dataset.nombre = p.nombre || '';
        card.dataset.cargado = p.cargado ? 'true' : 'false';
        card.style.cssText = `padding: 16px; border-radius: 12px; display: flex; flex-direction: column; justify-content: space-between; border-top: 3px solid ${p.cargado ? '#16a34a' : '#ef4444'}; background: #ffffff; box-shadow: 0 2px 6px rgba(0,0,0,0.03);`;

        const pMas = Number(p.masculino !== undefined ? p.masculino : (p.mas !== undefined ? p.mas : (p['total-gen-mas'] || 0)));
        const pFem = Number(p.femenino !== undefined ? p.femenino : (p.fem !== undefined ? p.fem : (p['total-gen-fem'] || 0)));

        card.innerHTML = `
          <div>
            <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 8px;">
              <span style="font-family: monospace; font-size: 0.72rem; font-weight: 700; color: #475569; background: #f1f5f9; padding: 2px 6px; border-radius: 4px; border: 1px solid #e2e8f0;">${p.dea || 'SIN DEA'}</span>
              <span style="font-size: 0.68rem; font-weight: 700; padding: 2px 8px; border-radius: 10px; background: ${p.cargado ? '#f0fdf4' : '#fef2f2'}; color: ${p.cargado ? '#16a34a' : '#ef4444'}; border: 1px solid ${p.cargado ? '#bbf7d0' : '#fecaca'}; white-space: nowrap;">
                ${p.cargado ? '✅ Cargado' : '🔴 Pendiente'}
              </span>
            </div>
            <h4 style="margin: 0 0 10px 0; font-size: 0.95rem; font-weight: 700; color: #1e293b; line-height: 1.35;" title="${p.nombre}">
              ${p.nombre}
            </h4>
          </div>

          <div style="background: #f8fafc; border-radius: 8px; padding: 10px 12px; border: 1px solid #e2e8f0; margin-top: 8px;">
            <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 6px;">
              <span style="font-size: 0.78rem; font-weight: 600; color: #64748b;">Matrícula Total:</span>
              <span style="font-size: 1.25rem; font-weight: 800; color: ${p.cargado ? '#1e293b' : '#94a3b8'};">
                ${p.cargado ? Number(p.total || 0).toLocaleString() : '0'}
              </span>
            </div>
            <div style="display: flex; justify-content: space-between; border-top: 1px solid #e2e8f0; padding-top: 6px; font-size: 0.78rem;">
              <span style="color: #2563eb; font-weight: 600;">👦 Mas: <strong>${pMas.toLocaleString()}</strong></span>
              <span style="color: #db2777; font-weight: 600;">👧 Fem: <strong>${pFem.toLocaleString()}</strong></span>
            </div>
          </div>
        `;
        gridPlanteles.appendChild(card);
      });
    }

    renderTarjetasPlanteles(planteles);

    function aplicarFiltrosPlanteles() {
      const q = (inpBuscar?.value || '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const st = selFiltro?.value || 'TODOS';

      const filtrados = planteles.filter(p => {
        const matchQ = !q || (p.nombre && p.nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(q))
                          || (p.dea && p.dea.toLowerCase().includes(q));
        let matchSt = true;
        if (st === 'CARGADOS') matchSt = Boolean(p.cargado);
        if (st === 'PENDIENTES') matchSt = !p.cargado;
        return matchQ && matchSt;
      });
      renderTarjetasPlanteles(filtrados);
    }

    if (inpBuscar && !inpBuscar._hasListener) {
      inpBuscar._hasListener = true;
      inpBuscar.addEventListener('input', aplicarFiltrosPlanteles);
    }
    if (selFiltro && !selFiltro._hasListener) {
      selFiltro._hasListener = true;
      selFiltro.addEventListener('change', aplicarFiltrosPlanteles);
    }
  }

  // --- MOTOR VISUAL DE SOLVENCIA RAC PEDAGÓGICO Y BIENESTAR SOCIAL (Zero-Cost + Sello en Vivo) ---
  function obtenerColorDependenciaBadge(depRaw) {
    const d = normalizarDep(depRaw);
    if (d === 'ESTADAL') return { bg: '#fef3c7', text: '#92400e', border: '#fcd34d' };
    if (d === 'MUNICIPAL') return { bg: '#e0e7ff', text: '#3730a3', border: '#c7d2fe' };
    if (d === 'AUTONOMA') return { bg: '#f3e8ff', text: '#6b21a8', border: '#d8b4fe' };
    if (d === 'SUBVENCIONADA') return { bg: '#fce7f3', text: '#9d174d', border: '#fbcfe8' };
    if (d === 'PRIVADA') return { bg: '#f1f5f9', text: '#334155', border: '#cbd5e1' };
    return { bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe' };
  }

  function obtenerDatosSolvenciaJurisdiccion(resumenData, munInput) {
    if (!resumenData?.porMunicipio) return null;
    const clean = String(munInput || '').trim().toUpperCase();
    if (clean === 'PLANTA CENTRAL' || clean === 'PLANTA_CENTRAL') {
      return resumenData.porMunicipio['PLANTA CENTRAL']?.solvencia || resumenData.porMunicipio['PLANTA_CENTRAL']?.solvencia || null;
    }
    const dMun = getDatosMunicipio(resumenData, clean);
    return dMun?.solvencia || resumenData.porMunicipio[clean]?.solvencia || resumenData.porMunicipio[normalizarMunicipio(clean)]?.solvencia || null;
  }

  function actualizarTarjetaPizarraSolvencia(resumenData, filtroMun = null) {
    const elNum = document.getElementById('stat-solvencia');
    const elDesc = document.getElementById('stat-solvencia-desc');
    if (!elNum) return;

    const solv = filtroMun
      ? obtenerDatosSolvenciaJurisdiccion(resumenData, filtroMun)
      : resumenData?.global?.solvencia;

    if (!solv || !solv.plantelesTotal) {
      elNum.textContent = 'Consultar';
      if (elDesc) elDesc.textContent = 'Avance pedagógico y social';
      return;
    }

    const tot = Number(solv.plantelesTotal || 0);
    const ok = Number(solv.plantelesSolventesAmbos || 0);
    const porc = tot > 0 ? ((ok / tot) * 100).toFixed(1) : '0.0';
    elNum.textContent = `${porc}%`;
    elNum.style.color = (ok === tot && tot > 0) ? '#059669' : '#d97706';
    if (elDesc) {
      elDesc.textContent = `${ok} de ${tot} al 100% (RAC y Bienestar)`;
    }
  }

  function recalcularTotalesSolvenciaResumen(resumenData) {
    if (!resumenData?.porMunicipio) return;

    const listaJurisdiccionesCanonica = [...getMunicipios(), 'PLANTA CENTRAL'];
    const nuevoGlobal = {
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
    };

    listaJurisdiccionesCanonica.forEach(munKey => {
      const mObj = resumenData.porMunicipio[munKey];
      if (!mObj?.solvencia) return;
      const arr = Array.isArray(mObj.solvencia.planteles) ? mObj.solvencia.planteles : [];
      arr.sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || '')));

      const sMun = {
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
        planteles: arr
      };

      arr.forEach(p => {
        sMun.plantelesTotal++;
        if (p.sinPersonal) sMun.plantelesSinPersonal++;
        else sMun.plantelesConPersonal++;

        if (p.solventeAmbos) sMun.plantelesSolventesAmbos++;
        else sMun.plantelesPendientesCualquiera++;

        if (!p.esPlanta && (p.sinPersonal || !p.solventeRac)) sMun.plantelesPendientesRac++;
        if (p.sinPersonal || !p.solventeBienestar) sMun.plantelesPendientesBienestar++;

        sMun.totalDocentesAula += Number(p.docentesAula || 0);
        sMun.docentesRacCompletos += Number(p.racCompletos || 0);
        sMun.docentesRacPendientes += Number(p.racPendientes || 0);
        sMun.totalFuncionarios += Number(p.totalPersonal || 0);
        sMun.funcionariosBienestarCompletos += Number(p.bienCompletos || 0);
        sMun.funcionariosBienestarPendientes += Number(p.bienPendientes || 0);
      });

      mObj.solvencia = sMun;

      nuevoGlobal.plantelesTotal += sMun.plantelesTotal;
      nuevoGlobal.plantelesConPersonal += sMun.plantelesConPersonal;
      nuevoGlobal.plantelesSinPersonal += sMun.plantelesSinPersonal;
      nuevoGlobal.plantelesSolventesAmbos += sMun.plantelesSolventesAmbos;
      nuevoGlobal.plantelesPendientesCualquiera += sMun.plantelesPendientesCualquiera;
      nuevoGlobal.plantelesPendientesRac += sMun.plantelesPendientesRac;
      nuevoGlobal.plantelesPendientesBienestar += sMun.plantelesPendientesBienestar;
      nuevoGlobal.totalDocentesAula += sMun.totalDocentesAula;
      nuevoGlobal.docentesRacCompletos += sMun.docentesRacCompletos;
      nuevoGlobal.docentesRacPendientes += sMun.docentesRacPendientes;
      nuevoGlobal.totalFuncionarios += sMun.totalFuncionarios;
      nuevoGlobal.funcionariosBienestarCompletos += sMun.funcionariosBienestarCompletos;
      nuevoGlobal.funcionariosBienestarPendientes += sMun.funcionariosBienestarPendientes;
    });

    if (resumenData.global) {
      resumenData.global.solvencia = nuevoGlobal;
    }

    const aliasesSolvencia = {
      'ANDRÉS BELLO': 'ANDRES BELLO',
      'ANTONIO PINTO SALINAS': 'ANTONIO PINTO SALINA',
      'CARACCIOLO PARRA OLMEDO': 'CARACCIOLO PARRA',
      'JULIO CÉSAR SALAS': 'JULIO CESAR',
      'JULIO CESAR SALAS': 'JULIO CESAR',
      'TULIO FEBRES CORDERO': 'TULIO FEBRES',
      'CAMPO ELÍAS': 'CAMPO ELIAS',
      'ARZOBISPO CHACÓN': 'ARZOBISPO CHACON',
      'RIVAS DÁVILA': 'RIVAS DAVILA',
      'JUSTO BRICENO': 'JUSTO BRICEÑO',
      'PLANTA_CENTRAL': 'PLANTA CENTRAL'
    };
    Object.entries(aliasesSolvencia).forEach(([aliasKey, canonKey]) => {
      if (resumenData.porMunicipio[canonKey]?.solvencia && resumenData.porMunicipio[aliasKey]) {
        resumenData.porMunicipio[aliasKey].solvencia = resumenData.porMunicipio[canonKey].solvencia;
      }
    });
  }

  const SOLVENCIA_VIVO_SESSION_KEY = 'sgh_solvencia_vivo_cache_v1';

  function guardarSolvenciaVivoEnSesion(resumenData) {
    if (!resumenData?._ultimaSyncVivo || !resumenData?.porMunicipio) return;
    try {
      const porMun = {};
      [...getMunicipios(), 'PLANTA CENTRAL'].forEach(m => {
        if (resumenData.porMunicipio[m]?.solvencia) {
          porMun[m] = resumenData.porMunicipio[m].solvencia;
        }
      });
      sessionStorage.setItem(SOLVENCIA_VIVO_SESSION_KEY, JSON.stringify({
        _ultimaSyncVivo: resumenData._ultimaSyncVivo,
        fechaBaseArchivo: resumenData.fecha_corte || resumenData.fecha_generacion || '',
        globalSolvencia: resumenData.global?.solvencia || null,
        porMun
      }));
    } catch (e) {}
  }

  function aplicarSolvenciaMasReciente(resumenArchivo) {
    if (!resumenArchivo?.porMunicipio) return resumenArchivo;
    const tsArchivo = new Date(resumenArchivo.fecha_corte || resumenArchivo.fecha_generacion || 0).getTime() || 0;

    let fuenteVivo = null;
    const mem = window._cacheResumenData;
    if (mem?._ultimaSyncVivo && mem?.porMunicipio) {
      const tsMem = new Date(mem._ultimaSyncVivo).getTime() || 0;
      if (tsMem > tsArchivo) {
        const porMun = {};
        [...getMunicipios(), 'PLANTA CENTRAL'].forEach(m => {
          if (mem.porMunicipio[m]?.solvencia) porMun[m] = mem.porMunicipio[m].solvencia;
        });
        fuenteVivo = {
          _ultimaSyncVivo: mem._ultimaSyncVivo,
          globalSolvencia: mem.global?.solvencia || null,
          porMun
        };
      }
    }

    if (!fuenteVivo) {
      try {
        const raw = sessionStorage.getItem(SOLVENCIA_VIVO_SESSION_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          const tsSes = new Date(parsed?._ultimaSyncVivo || 0).getTime() || 0;
          if (tsSes > tsArchivo && parsed?.porMun) {
            fuenteVivo = parsed;
          } else if (tsArchivo >= tsSes) {
            sessionStorage.removeItem(SOLVENCIA_VIVO_SESSION_KEY);
          }
        }
      } catch (e) {}
    }

    if (fuenteVivo) {
      Object.entries(fuenteVivo.porMun || {}).forEach(([m, solvObj]) => {
        if (resumenArchivo.porMunicipio[m]) {
          resumenArchivo.porMunicipio[m].solvencia = solvObj;
        }
      });
      recalcularTotalesSolvenciaResumen(resumenArchivo);
      resumenArchivo._ultimaSyncVivo = fuenteVivo._ultimaSyncVivo;
    }

    return resumenArchivo;
  }

  function renderSolvenciaCompleta(resumenData, filtroMun = null) {
    if (!resumenData) return;
    if (!resumenData._ultimaSyncVivo) aplicarSolvenciaMasReciente(resumenData);
    window._cacheResumenData = resumenData;

    const activeUser = window.sgh_user_data || userData;
    const esMunAdminStrict = (activeUser?.rol === 'munadmin');
    const esZonaOSuper = (activeUser?.rol === 'superadmin' || activeUser?.rol === 'admin' || activeUser?.rol === 'zonadmin');
    const munAsignado = normalizarMunicipio(activeUser?.jerarquia?.municipio || activeUser?.municipio || '');
    if (esMunAdminStrict && munAsignado) {
      filtroMun = munAsignado;
    }

    const btnVivoGlobal = document.getElementById('btn-actualizar-solvencia-vivo');
    if (btnVivoGlobal) btnVivoGlobal.style.display = esZonaOSuper ? 'inline-flex' : 'none';

    const badgeOrigen = document.getElementById('badge-origen-solvencia-global');
    if (badgeOrigen) {
      if (resumenData._ultimaSyncVivo) {
        badgeOrigen.style.background = '#e0f2fe';
        badgeOrigen.style.color = '#0369a1';
        badgeOrigen.style.borderColor = '#bae6fd';
        badgeOrigen.textContent = `⚡ Actualizado en Vivo: ${formatearFechaCorteLegible(resumenData._ultimaSyncVivo)}`;
      } else {
        badgeOrigen.style.background = '#f0fdf4';
        badgeOrigen.style.color = '#166534';
        badgeOrigen.style.borderColor = '#bbf7d0';
        badgeOrigen.textContent = `🌙 Corte Nocturno: ${formatearFechaCorteLegible(resumenData.fecha_corte || resumenData.fecha_generacion)}`;
      }
    }

    const solvFuente = (filtroMun ? obtenerDatosSolvenciaJurisdiccion(resumenData, filtroMun) : resumenData.global?.solvencia) || {
      plantelesTotal: 0,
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
    };

    const totPl = Number(solvFuente.plantelesTotal || 0);
    const solvPl = Number(solvFuente.plantelesSolventesAmbos || 0);
    const pendPl = Number(solvFuente.plantelesPendientesCualquiera || Math.max(0, totPl - solvPl));
    const porcAmbos = totPl > 0 ? ((solvPl / totPl) * 100).toFixed(1) : '0.0';

    const totDoc = Number(solvFuente.totalDocentesAula || 0);
    const compDoc = Number(solvFuente.docentesRacCompletos || 0);
    const pendDoc = Number(solvFuente.docentesRacPendientes || Math.max(0, totDoc - compDoc));
    const porcRac = totDoc > 0 ? ((compDoc / totDoc) * 100).toFixed(1) : '0.0';

    const totFunc = Number(solvFuente.totalFuncionarios || 0);
    const compBien = Number(solvFuente.funcionariosBienestarCompletos || 0);
    const pendBien = Number(solvFuente.funcionariosBienestarPendientes || Math.max(0, totFunc - compBien));
    const porcBien = totFunc > 0 ? ((compBien / totFunc) * 100).toFixed(1) : '0.0';

    const elDescHeader = document.getElementById('admin-solvencia-desc');
    if (elDescHeader) {
      elDescHeader.textContent = filtroMun
        ? `Avance del Detalle Pedagógico RAC y Datos de Bienestar Social en ${filtroMun}.`
        : 'Control consolidado del Detalle Pedagógico RAC y Datos de Bienestar Social en los 23 municipios y Planta Central.';
    }

    const setTxt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
    setTxt('stat-solv-ambos-num', `${solvPl.toLocaleString()} / ${totPl.toLocaleString()}`);
    setTxt('stat-solv-ambos-porc', `${porcAmbos}%`);
    setTxt('stat-solv-ambos-sub', `${pendPl.toLocaleString()} instituciones con registros pendientes`);

    setTxt('stat-solv-rac-porc', `${porcRac}%`);
    setTxt('stat-solv-rac-conteo', `${compDoc.toLocaleString()} de ${totDoc.toLocaleString()} docentes`);
    setTxt('stat-solv-rac-sub', `Faltan ${pendDoc.toLocaleString()} docentes en ${Number(solvFuente.plantelesPendientesRac || 0).toLocaleString()} escuelas`);

    setTxt('stat-solv-bien-porc', `${porcBien}%`);
    setTxt('stat-solv-bien-conteo', `${compBien.toLocaleString()} de ${totFunc.toLocaleString()} trabajadores`);
    setTxt('stat-solv-bien-sub', `Faltan ${pendBien.toLocaleString()} trabajadores en ${Number(solvFuente.plantelesPendientesBienestar || 0).toLocaleString()} instituciones`);

    const gridMun = document.getElementById('grid-solvencia-municipios');
    if (!gridMun) return;

    const listaJurisdicciones = (esMunAdminStrict && filtroMun)
      ? [filtroMun]
      : (filtroMun ? [filtroMun] : [...getMunicipios(), ...(resumenData.porMunicipio?.['PLANTA CENTRAL'] ? ['PLANTA CENTRAL'] : [])]);

    window._filtroEstadoMunSolvencia = window._filtroEstadoMunSolvencia || 'TODOS';

    function pintarTarjetasMunicipiosSolvencia() {
      gridMun.innerHTML = '';
      const q = (document.getElementById('inp-buscar-mun-solvencia')?.value || '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const estadoFiltro = window._filtroEstadoMunSolvencia || 'TODOS';
      let visibles = 0;

      listaJurisdicciones.forEach(m => {
        const dSolv = obtenerDatosSolvenciaJurisdiccion(resumenData, m) || {
          plantelesTotal: 0,
          plantelesSolventesAmbos: 0,
          plantelesPendientesCualquiera: 0,
          plantelesPendientesRac: 0,
          plantelesPendientesBienestar: 0,
          totalDocentesAula: 0,
          docentesRacCompletos: 0,
          totalFuncionarios: 0,
          funcionariosBienestarCompletos: 0
        };

        const mTotPl = Number(dSolv.plantelesTotal || 0);
        const mSolvPl = Number(dSolv.plantelesSolventesAmbos || 0);
        const mPendPl = Math.max(0, mTotPl - mSolvPl);
        const es100 = (mTotPl > 0 && mPendPl === 0);
        const esPlantaJur = (m === 'PLANTA CENTRAL');

        if (estadoFiltro === 'PENDIENTES' && es100) return;
        if (estadoFiltro === 'SOLVENTES' && !es100) return;

        const mSearch = m.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        if (q && !mSearch.includes(q)) return;

        visibles++;

        const mDocTot = Number(dSolv.totalDocentesAula || 0);
        const mDocOk = Number(dSolv.docentesRacCompletos || 0);
        const mPorcRac = mDocTot > 0 ? Math.round((mDocOk / mDocTot) * 100) : (esPlantaJur ? 100 : 0);

        const mFuncTot = Number(dSolv.totalFuncionarios || 0);
        const mFuncOk = Number(dSolv.funcionariosBienestarCompletos || 0);
        const mPorcBien = mFuncTot > 0 ? Math.round((mFuncOk / mFuncTot) * 100) : 0;

        const card = document.createElement('div');
        card.className = 'glass-panel card-mun-solvencia';
        card.dataset.municipio = m;
        card.style.cssText = `padding: 18px 20px; border-radius: 12px; cursor: pointer; transition: all 0.2s ease; border-top: 4px solid ${es100 ? '#059669' : (esPlantaJur ? '#7c3aed' : '#d97706')}; display: flex; flex-direction: column; justify-content: space-between; background: #ffffff; box-shadow: 0 2px 8px rgba(0,0,0,0.04);`;

        card.innerHTML = `
          <div>
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 12px;">
              <h4 style="margin: 0; font-size: 1.02rem; font-weight: 800; color: #1e293b;">
                ${esPlantaJur ? '🏛️ PLANTA CENTRAL' : m}
              </h4>
              <span style="font-size: 0.72rem; font-weight: 800; padding: 3px 9px; border-radius: 12px; background: ${es100 ? '#ecfdf5' : '#fffbeb'}; color: ${es100 ? '#059669' : '#b45309'}; border: 1px solid ${es100 ? '#a7f3d0' : '#fde68a'}; white-space: nowrap;">
                ${mSolvPl}/${mTotPl} al 100%
              </span>
            </div>

            <!-- Barra RAC Pedagógico -->
            <div style="margin-bottom: 10px;">
              <div style="display: flex; justify-content: space-between; font-size: 0.77rem; margin-bottom: 4px;">
                <span style="font-weight: 700; color: #92400e;">📚 RAC Pedagógico</span>
                <span style="font-weight: 700; color: #334155;">
                  ${esPlantaJur ? 'Sede Administrativa' : `${mPorcRac}% (${mDocOk}/${mDocTot})`}
                </span>
              </div>
              <div style="width: 100%; height: 7px; background: #f1f5f9; border-radius: 99px; overflow: hidden;">
                <div style="width: ${Math.min(100, Math.max(0, mPorcRac))}%; height: 100%; background: ${mPorcRac === 100 ? '#059669' : '#d97706'}; border-radius: 99px;"></div>
              </div>
            </div>

            <!-- Barra Bienestar Social -->
            <div>
              <div style="display: flex; justify-content: space-between; font-size: 0.77rem; margin-bottom: 4px;">
                <span style="font-weight: 700; color: #0369a1;">👕 Bienestar Social</span>
                <span style="font-weight: 700; color: #334155;">${mPorcBien}% (${mFuncOk}/${mFuncTot})</span>
              </div>
              <div style="width: 100%; height: 7px; background: #f1f5f9; border-radius: 99px; overflow: hidden;">
                <div style="width: ${Math.min(100, Math.max(0, mPorcBien))}%; height: 100%; background: ${mPorcBien === 100 ? '#059669' : '#0284c7'}; border-radius: 99px;"></div>
              </div>
            </div>
          </div>

          <div style="margin-top: 14px; padding-top: 10px; border-top: 1px dashed #e2e8f0; display: flex; justify-content: space-between; align-items: center;">
            <span style="font-size: 0.76rem; font-weight: 700; color: ${mPendPl === 0 ? '#059669' : '#dc2626'};">
              ${mPendPl === 0 ? '✅ Sin pendientes' : `⚠️ ${mPendPl} con pendientes`}
            </span>
            <span style="font-size: 0.78rem; font-weight: 800; color: #2563eb;">
              Ver planteles ➔
            </span>
          </div>
        `;

        card.addEventListener('mouseenter', () => {
          card.style.transform = 'translateY(-3px)';
          card.style.boxShadow = '0 8px 20px rgba(0,0,0,0.08)';
        });
        card.addEventListener('mouseleave', () => {
          card.style.transform = 'translateY(0)';
          card.style.boxShadow = '0 2px 8px rgba(0,0,0,0.04)';
        });
        card.addEventListener('click', () => {
          abrirDetalleSolvenciaMunicipio(m, resumenData);
        });

        gridMun.appendChild(card);
      });

      if (visibles === 0) {
        gridMun.innerHTML = `
          <div style="grid-column: 1 / -1; text-align: center; padding: 36px 20px; background: #ffffff; border: 1px dashed #cbd5e1; border-radius: 12px; color: #64748b;">
            <div style="font-size: 1.8rem; margin-bottom: 6px;">📋</div>
            <div style="font-weight: 700; color: #334155;">No hay municipios que coincidan con el filtro seleccionado</div>
          </div>
        `;
      }
    }

    pintarTarjetasMunicipiosSolvencia();

    const inpBuscarMun = document.getElementById('inp-buscar-mun-solvencia');
    if (inpBuscarMun) {
      inpBuscarMun.oninput = pintarTarjetasMunicipiosSolvencia;
    }

    document.querySelectorAll('[data-filtro-mun-solv]').forEach(btn => {
      btn.onclick = () => {
        window._filtroEstadoMunSolvencia = btn.getAttribute('data-filtro-mun-solv') || 'TODOS';
        document.querySelectorAll('[data-filtro-mun-solv]').forEach(b => {
          b.classList.remove('active', 'active-warn');
        });
        if (window._filtroEstadoMunSolvencia === 'PENDIENTES') btn.classList.add('active-warn');
        else btn.classList.add('active');
        pintarTarjetasMunicipiosSolvencia();
      };
    });
  }

  function abrirDetalleSolvenciaMunicipio(munNombre, resumenData, opcionesPreservar = null) {
    if (!resumenData) resumenData = window._cacheResumenData;
    if (!resumenData) return;
    if (!resumenData._ultimaSyncVivo) aplicarSolvenciaMasReciente(resumenData);

    const activeUser = window.sgh_user_data || userData;
    const esMunAdminStrict = (activeUser?.rol === 'munadmin');
    const esZonaOSuper = (activeUser?.rol === 'superadmin' || activeUser?.rol === 'admin' || activeUser?.rol === 'zonadmin');
    const munAsignado = normalizarMunicipio(activeUser?.jerarquia?.municipio || activeUser?.municipio || '');
    if (esMunAdminStrict && munAsignado) {
      munNombre = munAsignado;
    }

    const cleanRaw = String(munNombre || '').trim().toUpperCase();
    const esPlantaJur = (cleanRaw === 'PLANTA CENTRAL' || cleanRaw === 'PLANTA_CENTRAL');
    const munKey = esPlantaJur ? 'PLANTA CENTRAL' : normalizarMunicipio(cleanRaw);
    window._munActualSolvencia = munKey;

    const btnVolver = document.getElementById('btn-volver-municipios-solvencia');
    if (btnVolver) btnVolver.style.display = esMunAdminStrict ? 'none' : 'inline-flex';

    const btnVivoMun = document.getElementById('btn-actualizar-solvencia-mun-vivo');
    if (btnVivoMun) btnVivoMun.style.display = esZonaOSuper ? 'inline-flex' : 'none';

    document.querySelectorAll('.sidebar-btn').forEach(b => {
      if (!b.classList.contains('accordion-btn')) b.classList.remove('active');
    });
    document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
    const tabMun = document.getElementById('admin-tab-solvencia-municipio');
    if (tabMun) tabMun.classList.add('active');
    actualizarAdminSubnavActivo('admin-tab-solvencia-municipio');
    if (!opcionesPreservar) {
      const adminMain = document.getElementById('admin-main');
      if (adminMain) adminMain.scrollTo({ top: 0, behavior: 'smooth' });
    }

    const munSolv = obtenerDatosSolvenciaJurisdiccion(resumenData, munKey) || {
      plantelesTotal: 0,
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
    };

    const planteles = Array.isArray(munSolv.planteles) ? munSolv.planteles : [];
    const totPl = Number(munSolv.plantelesTotal || planteles.length);
    const solvPl = Number(munSolv.plantelesSolventesAmbos || 0);
    const pendCualquiera = Number(munSolv.plantelesPendientesCualquiera || Math.max(0, totPl - solvPl));
    const faltaRacCount = planteles.filter(p => !p.esPlanta && (p.sinPersonal || !p.solventeRac)).length;
    const faltaBienCount = planteles.filter(p => p.sinPersonal || !p.solventeBienestar).length;

    const setTxt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
    setTxt('titulo-solvencia-mun-detalle', esPlantaJur ? 'Planta Central (Zona Educativa)' : `Municipio ${munKey}`);
    setTxt('subtitulo-solvencia-mun-detalle', `${solvPl} instituciones al 100% · ${pendCualquiera} instituciones con carga pendiente (de ${totPl} en total).`);

    const fechaOrigenTexto = resumenData._ultimaSyncVivo
      ? `⚡ Actualizado en Vivo: ${formatearFechaCorteLegible(resumenData._ultimaSyncVivo)}`
      : `🌙 Corte Nocturno: ${formatearFechaCorteLegible(resumenData.fecha_corte || resumenData.fecha_generacion)}`;
    setTxt('badge-origen-solvencia-mun', fechaOrigenTexto);
    setTxt('stat-solv-mun-resumen-principal', `${solvPl} de ${totPl} instituciones al 100% en ambos`);
    setTxt('stat-solv-mun-resumen-detalle', esPlantaJur
      ? `Falta Bienestar Social en ${faltaBienCount} despachos`
      : `Falta RAC Pedagógico en ${faltaRacCount} escuelas · Falta Bienestar Social en ${faltaBienCount} escuelas`);
    setTxt('stat-solv-mun-rac-num', esPlantaJur ? 'N/A' : `${Number(munSolv.docentesRacCompletos || 0)} / ${Number(munSolv.totalDocentesAula || 0)}`);
    setTxt('stat-solv-mun-bien-num', `${Number(munSolv.funcionariosBienestarCompletos || 0)} / ${Number(munSolv.totalFuncionarios || 0)}`);

    setTxt('cnt-solv-pl-pend-cualquiera', String(pendCualquiera));
    setTxt('cnt-solv-pl-falta-rac', String(faltaRacCount));
    setTxt('cnt-solv-pl-falta-bien', String(faltaBienCount));
    setTxt('cnt-solv-pl-solventes', String(solvPl));
    setTxt('cnt-solv-pl-todos', String(totPl));

    const inpBuscar = document.getElementById('inp-buscar-plantel-solvencia');
    const selDep = document.getElementById('sel-dep-solvencia-mun');
    if (inpBuscar) inpBuscar.value = opcionesPreservar?.busqueda || '';
    if (selDep) selDep.value = opcionesPreservar?.dependencia || 'TODAS';

    let filtroActivo = opcionesPreservar?.filtro || (pendCualquiera > 0 ? 'PENDIENTES_CUALQUIERA' : 'SOLVENTES_AMBOS');
    window._filtroPlantelSolvenciaActual = filtroActivo;

    function actualizarEstiloBotonesFiltroPlantel() {
      document.querySelectorAll('[data-filtro-pl-solv]').forEach(b => {
        b.classList.remove('active', 'active-warn', 'active-danger');
        const spanCnt = b.querySelector('span');
        if (spanCnt) {
          spanCnt.style.background = '#f1f5f9';
          spanCnt.style.color = '#334155';
        }
        const f = b.getAttribute('data-filtro-pl-solv');
        if (f === filtroActivo) {
          if (f === 'PENDIENTES_CUALQUIERA') b.classList.add('active-danger');
          else if (f === 'FALTA_RAC' || f === 'FALTA_BIENESTAR') b.classList.add('active-warn');
          else b.classList.add('active');
          if (spanCnt) {
            spanCnt.style.background = 'rgba(255,255,255,0.24)';
            spanCnt.style.color = '#ffffff';
          }
        }
      });
    }

    function obtenerPlantelesFiltradosActuales() {
      const q = (inpBuscar?.value || '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const depSel = selDep?.value || 'TODAS';

      return planteles.filter(p => {
        if (depSel !== 'TODAS' && normalizarDep(p.dependencia) !== depSel) return false;

        if (filtroActivo === 'PENDIENTES_CUALQUIERA' && p.solventeAmbos) return false;
        if (filtroActivo === 'FALTA_RAC' && (p.esPlanta || (!p.sinPersonal && p.solventeRac))) return false;
        if (filtroActivo === 'FALTA_BIENESTAR' && (!p.sinPersonal && p.solventeBienestar)) return false;
        if (filtroActivo === 'SOLVENTES_AMBOS' && !p.solventeAmbos) return false;

        if (q) {
          const nomNorm = String(p.nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
          const parNorm = String(p.parroquia || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
          const deaNorm = String(p.dea || '').toLowerCase();
          if (!nomNorm.includes(q) && !parNorm.includes(q) && !deaNorm.includes(q)) return false;
        }
        return true;
      });
    }

    function pintarPlantelesSolvencia() {
      const gridPl = document.getElementById('grid-planteles-solvencia-mun');
      if (!gridPl) return;
      gridPl.innerHTML = '';

      const arr = obtenerPlantelesFiltradosActuales();
      window._listaPlantelesSolvenciaVistaActual = arr;

      if (arr.length === 0) {
        gridPl.innerHTML = `
          <div style="grid-column: 1 / -1; text-align: center; padding: 42px 20px; background: #ffffff; border-radius: 12px; border: 1px dashed #cbd5e1; color: #64748b;">
            <div style="font-size: 2rem; margin-bottom: 8px;">✅</div>
            <div style="font-weight: 800; color: #334155; font-size: 1rem;">No hay instituciones en esta categoría</div>
            <div style="font-size: 0.85rem; color: #94a3b8; margin-top: 4px;">Pruebe con otro botón de filtro o cambie el criterio de búsqueda.</div>
          </div>
        `;
        return;
      }

      arr.forEach(p => {
        const depCol = obtenerColorDependenciaBadge(p.dependencia);
        const depNorm = normalizarDep(p.dependencia);
        const borderTopColor = p.solventeAmbos ? '#059669' : (p.sinPersonal ? '#dc2626' : '#d97706');

        let htmlRacBox = '';
        if (p.esPlanta) {
          htmlRacBox = `<div style="display: flex; justify-content: space-between; align-items: center; padding: 7px 10px; border-radius: 7px; background: #f8fafc; border: 1px solid #e2e8f0; font-size: 0.79rem;">
            <span style="font-weight: 700; color: #475569;">📚 RAC Pedagógico:</span>
            <span style="color: #64748b; font-weight: 600;">No aplica (Sede Adm.)</span>
          </div>`;
        } else if (p.sinPersonal) {
          htmlRacBox = `<div style="display: flex; justify-content: space-between; align-items: center; padding: 7px 10px; border-radius: 7px; background: #fef2f2; border: 1px solid #fecaca; font-size: 0.79rem;">
            <span style="font-weight: 700; color: #991b1b;">📚 RAC Pedagógico:</span>
            <span style="color: #dc2626; font-weight: 800;">🔴 Sin nómina cargada</span>
          </div>`;
        } else if (Number(p.docentesAula || 0) === 0) {
          htmlRacBox = `<div style="display: flex; justify-content: space-between; align-items: center; padding: 7px 10px; border-radius: 7px; background: #f0fdf4; border: 1px solid #bbf7d0; font-size: 0.79rem;">
            <span style="font-weight: 700; color: #166534;">📚 RAC Pedagógico:</span>
            <span style="color: #15803d; font-weight: 700;">✅ 0 doc. aula pendientes</span>
          </div>`;
        } else if (p.solventeRac) {
          htmlRacBox = `<div style="display: flex; justify-content: space-between; align-items: center; padding: 7px 10px; border-radius: 7px; background: #f0fdf4; border: 1px solid #bbf7d0; font-size: 0.79rem;">
            <span style="font-weight: 700; color: #166534;">📚 RAC Pedagógico:</span>
            <span style="color: #15803d; font-weight: 800;">✅ ${p.racCompletos}/${p.docentesAula} docentes</span>
          </div>`;
        } else {
          htmlRacBox = `<div style="display: flex; justify-content: space-between; align-items: center; padding: 7px 10px; border-radius: 7px; background: #fffbeb; border: 1px solid #fcd34d; font-size: 0.79rem;">
            <span style="font-weight: 700; color: #92400e;">📚 RAC Pedagógico:</span>
            <span style="color: #b45309; font-weight: 800;">⚠️ Faltan ${p.racPendientes} de ${p.docentesAula} doc.</span>
          </div>`;
        }

        let htmlBienBox = '';
        if (p.sinPersonal) {
          htmlBienBox = `<div style="display: flex; justify-content: space-between; align-items: center; padding: 7px 10px; border-radius: 7px; background: #fef2f2; border: 1px solid #fecaca; font-size: 0.79rem;">
            <span style="font-weight: 700; color: #991b1b;">👕 Bienestar Social:</span>
            <span style="color: #dc2626; font-weight: 800;">🔴 Sin nómina cargada</span>
          </div>`;
        } else if (p.solventeBienestar) {
          htmlBienBox = `<div style="display: flex; justify-content: space-between; align-items: center; padding: 7px 10px; border-radius: 7px; background: #f0fdf4; border: 1px solid #bbf7d0; font-size: 0.79rem;">
            <span style="font-weight: 700; color: #166534;">👕 Bienestar Social:</span>
            <span style="color: #15803d; font-weight: 800;">✅ ${p.bienCompletos}/${p.totalPersonal} trabajadores</span>
          </div>`;
        } else {
          htmlBienBox = `<div style="display: flex; justify-content: space-between; align-items: center; padding: 7px 10px; border-radius: 7px; background: #fff7ed; border: 1px solid #fdba74; font-size: 0.79rem;">
            <span style="font-weight: 700; color: #9a3412;">👕 Bienestar Social:</span>
            <span style="color: #c2410c; font-weight: 800;">⚠️ Faltan ${p.bienPendientes} de ${p.totalPersonal} trab.</span>
          </div>`;
        }

        const card = document.createElement('div');
        card.className = 'glass-panel';
        card.style.cssText = `padding: 16px; border-radius: 12px; display: flex; flex-direction: column; justify-content: space-between; border-top: 4px solid ${borderTopColor}; background: #ffffff; box-shadow: 0 2px 6px rgba(0,0,0,0.03);`;

        card.innerHTML = `
          <div>
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 8px;">
              <div style="display: flex; align-items: center; gap: 5px; flex-wrap: wrap;">
                <span style="font-family: monospace; font-size: 0.72rem; font-weight: 800; color: #334155; background: #f1f5f9; padding: 2px 6px; border-radius: 4px; border: 1px solid #cbd5e1;">${p.dea || 'S/D'}</span>
                <span style="font-size: 0.67rem; font-weight: 800; padding: 2px 7px; border-radius: 6px; background: ${depCol.bg}; color: ${depCol.text}; border: 1px solid ${depCol.border};">${depNorm}</span>
                ${p.actualizadoEnVivo ? '<span style="font-size: 0.66rem; font-weight: 800; padding: 2px 6px; border-radius: 6px; background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd;">⚡ Hoy</span>' : ''}
              </div>
              <span style="font-size: 0.68rem; font-weight: 800; padding: 2px 8px; border-radius: 10px; background: ${p.solventeAmbos ? '#ecfdf5' : (p.sinPersonal ? '#fef2f2' : '#fffbeb')}; color: ${p.solventeAmbos ? '#059669' : (p.sinPersonal ? '#dc2626' : '#b45309')}; border: 1px solid ${p.solventeAmbos ? '#a7f3d0' : (p.sinPersonal ? '#fecaca' : '#fde68a')}; white-space: nowrap;">
                ${p.solventeAmbos ? '✅ 100% Solvente' : (p.sinPersonal ? '🔴 Sin personal' : '⚠️ Pendiente')}
              </span>
            </div>
            <h4 style="margin: 0 0 4px; font-size: 0.94rem; font-weight: 800; color: #0f172a; line-height: 1.32;">${p.nombre || p.dea}</h4>
            ${p.parroquia ? `<div style="font-size: 0.75rem; color: #64748b; margin-bottom: 10px;">📍 Parroquia: ${p.parroquia}</div>` : '<div style="margin-bottom: 10px;"></div>'}
          </div>
          <div style="display: flex; flex-direction: column; gap: 6px;">
            ${htmlRacBox}
            ${htmlBienBox}
          </div>
        `;

        gridPl.appendChild(card);
      });
    }

    actualizarEstiloBotonesFiltroPlantel();
    pintarPlantelesSolvencia();

    document.querySelectorAll('[data-filtro-pl-solv]').forEach(btn => {
      btn.onclick = () => {
        filtroActivo = btn.getAttribute('data-filtro-pl-solv') || 'PENDIENTES_CUALQUIERA';
        window._filtroPlantelSolvenciaActual = filtroActivo;
        actualizarEstiloBotonesFiltroPlantel();
        pintarPlantelesSolvencia();
      };
    });

    if (inpBuscar) inpBuscar.oninput = pintarPlantelesSolvencia;
    if (selDep) selDep.onchange = pintarPlantelesSolvencia;
  }

  async function actualizarSolvenciaEnVivo(munObjetivo = null) {
    const activeUser = window.sgh_user_data || userData;
    const esZonaOSuper = (activeUser?.rol === 'superadmin' || activeUser?.rol === 'admin' || activeUser?.rol === 'zonadmin');
    if (!esZonaOSuper) {
      showToast("La actualización en vivo está reservada para Zona Educativa y Superadmin.", "warning");
      return;
    }

    const resumenData = window._cacheResumenData;
    if (!resumenData?.porMunicipio) {
      showToast("Aún se está cargando el resumen base del sistema.", "info");
      return;
    }

    const btn = munObjetivo
      ? document.getElementById('btn-actualizar-solvencia-mun-vivo')
      : document.getElementById('btn-actualizar-solvencia-vivo');
    const txtOriginal = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '⏳ Consultando portadas en vivo...';
    }

    try {
      let snapP;
      if (munObjetivo) {
        if (munObjetivo === 'PLANTA CENTRAL') {
          snapP = await getDocs(query(collection(db, 'planteles'), where('denominacion', '==', 'SEDE ADMINISTRATIVA')));
        } else {
          const variantes = getVariantesMunicipio(munObjetivo);
          snapP = variantes.length > 1
            ? await getDocs(query(collection(db, 'planteles'), where('municipio', 'in', variantes)))
            : await getDocs(query(collection(db, 'planteles'), where('municipio', '==', munObjetivo)));
        }
      } else {
        snapP = await getDocs(collection(db, 'planteles'));
      }

      let sellosAplicados = 0;
      const docsLeidos = [];
      snapP.forEach(docSnap => {
        const p = { id: docSnap.id, ...docSnap.data() };
        docsLeidos.push(p);

        const dea = String(p.codigos?.plantel || p.codigoDEA || p.id || '').trim().toUpperCase();
        if (!dea || dea.startsWith('DEMO')) return;

        const esPlanta = Boolean(p.es_planta || p.denominacion === 'SEDE ADMINISTRATIVA' || dea.startsWith('0012'));
        const munKey = esPlanta ? 'PLANTA CENTRAL' : normalizarMunicipio(p.municipio || '');
        if (!munKey || !resumenData.porMunicipio[munKey]?.solvencia) return;

        const arrPlanteles = resumenData.porMunicipio[munKey].solvencia.planteles || [];
        let targetItem = arrPlanteles.find(item => String(item.dea || '').trim().toUpperCase() === dea);

        if (!targetItem) {
          targetItem = {
            dea,
            nombre: obtenerEponimoLimpioPlantel(p) || dea,
            nominal: String(p['nombre-plantel']?.nominal || p.denominacion || dea).trim().toUpperCase(),
            dependencia: normalizarDep(p.dependencia),
            parroquia: String(p.parroquia || '').trim().toUpperCase(),
            esPlanta,
            sinPersonal: true,
            totalPersonal: 0,
            bienCompletos: 0,
            bienPendientes: 0,
            docentesAula: 0,
            racCompletos: 0,
            racPendientes: 0,
            solventeRac: false,
            solventeBienestar: false,
            solventeAmbos: false
          };
          arrPlanteles.push(targetItem);
        }

        if (p.solvencia_resumen && typeof p.solvencia_resumen === 'object') {
          const sr = p.solvencia_resumen;
          const totPers = Number(sr.totalPersonal || 0);
          const sinPers = totPers === 0;
          const racPend = Number(sr.racPendientes || 0);
          const bienPend = Number(sr.bienPendientes || 0);
          const solvRac = esPlanta ? (!sinPers) : (!sinPers && racPend === 0);
          const solvBien = !sinPers && bienPend === 0;

          targetItem.totalPersonal = totPers;
          targetItem.bienCompletos = Number(sr.bienCompletos || 0);
          targetItem.bienPendientes = bienPend;
          targetItem.docentesAula = Number(sr.docentesAula || 0);
          targetItem.racCompletos = Number(sr.racCompletos || 0);
          targetItem.racPendientes = racPend;
          targetItem.sinPersonal = sinPers;
          targetItem.solventeRac = solvRac;
          targetItem.solventeBienestar = solvBien;
          targetItem.solventeAmbos = solvRac && solvBien;
          targetItem.actualizadoEnVivo = true;
          sellosAplicados++;
        }
      });

      if (!munObjetivo && docsLeidos.length > 0 && (!Array.isArray(currentPlanteles) || currentPlanteles.length === 0)) {
        currentPlanteles = docsLeidos;
      }

      recalcularTotalesSolvenciaResumen(resumenData);
      resumenData._ultimaSyncVivo = new Date().toISOString();
      window._cacheResumenData = resumenData;
      guardarSolvenciaVivoEnSesion(resumenData);

      const selPizarraMun = document.getElementById('sel-filtro-pizarra-mun');
      const munPizarra = (selPizarraMun && selPizarraMun.value && selPizarraMun.value !== 'ESTADAL')
        ? normalizarMunicipio(selPizarraMun.value)
        : null;
      actualizarTarjetaPizarraSolvencia(resumenData, munPizarra);

      if (munObjetivo) {
        const opcionesActuales = {
          filtro: window._filtroPlantelSolvenciaActual || 'PENDIENTES_CUALQUIERA',
          dependencia: document.getElementById('sel-dep-solvencia-mun')?.value || 'TODAS',
          busqueda: document.getElementById('inp-buscar-plantel-solvencia')?.value || ''
        };
        abrirDetalleSolvenciaMunicipio(munObjetivo, resumenData, opcionesActuales);
        showToast(`Municipio ${munObjetivo} actualizado en vivo (${docsLeidos.length} portadas verificadas, ${sellosAplicados} con sello reciente).`, "success", 4500);
      } else {
        renderSolvenciaCompleta(resumenData);
        showToast(`Solvencia estadal actualizada en vivo (${docsLeidos.length} portadas verificadas, ${sellosAplicados} con sello reciente).`, "success", 4500);
      }
    } catch (err) {
      console.error("Error actualizando solvencia en vivo:", err);
      const is429 = err?.code === 'resource-exhausted' || String(err?.message || '').toLowerCase().includes('quota');
      if (is429) {
        showAlert("Cuota Diaria Completada", "La cuota gratuita de lecturas en vivo de hoy se completó temporalmente. Puede seguir consultando todas las estadísticas del Corte Nocturno sin costo.", "warning");
      } else {
        showToast("No se pudo completar la consulta en vivo: " + (err?.message || 'Error de red'), "warning");
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = txtOriginal;
      }
    }
  }

  async function copiarReporteWhatsappSolvenciaActual() {
    const munKey = window._munActualSolvencia;
    const resumenData = window._cacheResumenData;
    if (!munKey || !resumenData) return;

    const munSolv = obtenerDatosSolvenciaJurisdiccion(resumenData, munKey);
    if (!munSolv) return;

    const depSel = document.getElementById('sel-dep-solvencia-mun')?.value || 'TODAS';
    const filtroVista = window._filtroPlantelSolvenciaActual || 'PENDIENTES_CUALQUIERA';

    let tituloModo = 'PENDIENTES EN RAC PEDAGÓGICO O BIENESTAR SOCIAL';
    let plantelesObjetivo = (munSolv.planteles || []).filter(p => {
      if (depSel !== 'TODAS' && normalizarDep(p.dependencia) !== depSel) return false;
      if (filtroVista === 'FALTA_RAC') {
        tituloModo = 'PENDIENTES EN DETALLE PEDAGÓGICO RAC';
        return !p.esPlanta && (p.sinPersonal || !p.solventeRac);
      }
      if (filtroVista === 'FALTA_BIENESTAR') {
        tituloModo = 'PENDIENTES EN DATOS DE BIENESTAR SOCIAL';
        return p.sinPersonal || !p.solventeBienestar;
      }
      return !p.solventeAmbos;
    });

    if (plantelesObjetivo.length === 0) {
      showToast(`¡Excelente! No hay instituciones pendientes en ${munKey} para el criterio actual.`, "success");
      return;
    }

    const fechaTexto = resumenData._ultimaSyncVivo
      ? `${formatearFechaCorteLegible(resumenData._ultimaSyncVivo)} (En Vivo)`
      : `${formatearFechaCorteLegible(resumenData.fecha_corte || resumenData.fecha_generacion)} (Corte Nocturno)`;

    const lineas = [];
    lineas.push(`📋 *SGH MÉRIDA — REPORTE DE SOLVENCIA*`);
    lineas.push(`📍 *Jurisdicción:* ${munKey}`);
    if (depSel !== 'TODAS') lineas.push(`🏛️ *Dependencia:* ${depSel}`);
    lineas.push(`🔎 *Filtro:* ${tituloModo}`);
    lineas.push(`🕒 *Corte:* ${fechaTexto}`);
    lineas.push(`⚠️ *Instituciones pendientes:* ${plantelesObjetivo.length} de ${munSolv.plantelesTotal}`);
    lineas.push('');

    const ordenDeps = ['NACIONAL', 'ESTADAL', 'MUNICIPAL', 'AUTONOMA', 'SUBVENCIONADA', 'PRIVADA'];
    ordenDeps.forEach(dep => {
      const grupo = plantelesObjetivo.filter(p => normalizarDep(p.dependencia) === dep);
      if (grupo.length === 0) return;

      lineas.push(`🏛️ *DEPENDENCIA ${dep} (${grupo.length}):*`);
      grupo.forEach(p => {
        const detalles = [];
        if (p.sinPersonal) {
          detalles.push('Sin nómina cargada');
        } else {
          if (!p.esPlanta && !p.solventeRac && filtroVista !== 'FALTA_BIENESTAR') {
            detalles.push(`Falta RAC: ${p.racPendientes}/${p.docentesAula} doc.`);
          }
          if (!p.solventeBienestar && filtroVista !== 'FALTA_RAC') {
            detalles.push(`Falta Bienestar: ${p.bienPendientes}/${p.totalPersonal} trab.`);
          }
        }
        lineas.push(`• *${p.nombre}* (${p.dea}) — ${detalles.join(' | ')}`);
      });
      lineas.push('');
    });

    const textoFinal = lineas.join('\n').trim();

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(textoFinal);
      } else {
        const ta = document.createElement('textarea');
        ta.value = textoFinal;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      showToast(`📲 Listado de ${plantelesObjetivo.length} instituciones copiado. Ya puede pegarlo en WhatsApp.`, "success", 4500);
    } catch (errCopy) {
      console.error("Error copiando listado para WhatsApp:", errCopy);
      showAlert("Aviso", "No se pudo acceder automáticamente al portapapeles del navegador.", "warning");
    }
  }

  // --- MOTOR VISUAL DE DISCRIMINACIÓN DE PERSONAL Y TARJETAS MUNICIPALES (Zero-Cost) ---
  function renderDiscriminacionPersonalCompleta(resumenData, filtroMun = null) {
    if (!resumenData) return;
    window._cacheResumenData = resumenData;

    const activeUser = window.sgh_user_data || userData;
    const esMunAdminStrict = (activeUser?.rol === 'munadmin');
    const munAsignado = normalizarMunicipio(activeUser?.jerarquia?.municipio || activeUser?.municipio || '');
    if (esMunAdminStrict && munAsignado) {
      filtroMun = munAsignado;
    }

    const discLoading = document.getElementById('stat-disc-loading');
    const seccionMun = document.getElementById('seccion-personal-municipios');
    if (discLoading) discLoading.style.display = 'none';
    if (seccionMun) seccionMun.style.display = 'block';

    const lblAmbito = document.getElementById('lbl-personal-total-ambito');
    const elTotal = document.getElementById('stat-personal-total-estatal');
    const elAvance = document.getElementById('stat-personal-avance-estatal');

    const elDocTot = document.getElementById('stat-disc-doc-total');
    const elDocMas = document.getElementById('stat-disc-doc-mas');
    const elDocFem = document.getElementById('stat-disc-doc-fem');

    const elAdmTot = document.getElementById('stat-disc-adm-total');
    const elAdmMas = document.getElementById('stat-disc-adm-mas');
    const elAdmFem = document.getElementById('stat-disc-adm-fem');

    const elObrTot = document.getElementById('stat-disc-obr-total');
    const elObrMas = document.getElementById('stat-disc-obr-mas');
    const elObrFem = document.getElementById('stat-disc-obr-fem');

    const esMun = Boolean(filtroMun);
    const munData = esMun ? (getDatosMunicipio(resumenData, filtroMun)?.personal_detallado || resumenData.porMunicipio?.[filtroMun]?.personal_detallado) : null;
    const pFuente = munData || resumenData.global?.personal_detallado || {
      total: resumenData.global?.totalPersonal || 0,
      docentes: { total: resumenData.global?.docentes || 0, mas: 0, fem: 0 },
      administrativos: { total: resumenData.global?.administrativos || 0, mas: 0, fem: 0 },
      obreros: { total: resumenData.global?.obreros || 0, mas: 0, fem: 0 },
      porDependencia: resumenData.global?.porDependencia || {}
    };

    const totVal = Number(pFuente.total || 0);
    const docTot = Number(pFuente.docentes?.total || 0);
    const docMas = Number(pFuente.docentes?.mas ?? pFuente.docentes?.masculino ?? 0);
    const docFem = Number(pFuente.docentes?.fem ?? pFuente.docentes?.femenino ?? 0);

    const admTot = Number(pFuente.administrativos?.total || 0);
    const admMas = Number(pFuente.administrativos?.mas ?? pFuente.administrativos?.masculino ?? 0);
    const admFem = Number(pFuente.administrativos?.fem ?? pFuente.administrativos?.femenino ?? 0);

    const obrTot = Number(pFuente.obreros?.total || 0);
    const obrMas = Number(pFuente.obreros?.mas ?? pFuente.obreros?.masculino ?? 0);
    const obrFem = Number(pFuente.obreros?.fem ?? pFuente.obreros?.femenino ?? 0);

    if (lblAmbito) lblAmbito.textContent = esMun ? `Personal Total - Municipio ${filtroMun}` : 'Personal Total del Estado';
    if (elTotal) elTotal.textContent = totVal.toLocaleString();
    if (elAvance) elAvance.textContent = esMun ? `Nómina activa consolidada de ${filtroMun}` : 'Nómina activa consolidada en los 23 municipios';

    if (elDocTot) elDocTot.textContent = docTot.toLocaleString();
    if (elDocMas) elDocMas.textContent = docMas.toLocaleString();
    if (elDocFem) elDocFem.textContent = docFem.toLocaleString();

    if (elAdmTot) elAdmTot.textContent = admTot.toLocaleString();
    if (elAdmMas) elAdmMas.textContent = admMas.toLocaleString();
    if (elAdmFem) elAdmFem.textContent = admFem.toLocaleString();

    if (elObrTot) elObrTot.textContent = obrTot.toLocaleString();
    if (elObrMas) elObrMas.textContent = obrMas.toLocaleString();
    if (elObrFem) elObrFem.textContent = obrFem.toLocaleString();

    // Renderizar Desglose por las 6 Dependencias Oficiales en la Tarjeta Superior
    const gridDepsEstado = document.getElementById('grid-personal-dependencias-estado');
    const dependenciasLista = ['NACIONAL', 'ESTADAL', 'MUNICIPAL', 'AUTONOMA', 'SUBVENCIONADA', 'PRIVADA'];
    const depMeta = {
      NACIONAL: { color: '#2563eb', bg: 'rgba(37,99,235,0.06)', border: 'rgba(37,99,235,0.2)', icon: '🏛️' },
      ESTADAL: { color: '#059669', bg: 'rgba(16,185,129,0.06)', border: 'rgba(16,185,129,0.2)', icon: '🏢' },
      MUNICIPAL: { color: '#7c3aed', bg: 'rgba(124,58,237,0.06)', border: 'rgba(124,58,237,0.2)', icon: '🏛️' },
      AUTONOMA: { color: '#d97706', bg: 'rgba(217,119,6,0.06)', border: 'rgba(217,119,6,0.2)', icon: '⚡' },
      SUBVENCIONADA: { color: '#0891b2', bg: 'rgba(8,145,178,0.06)', border: 'rgba(8,145,178,0.2)', icon: '🤝' },
      PRIVADA: { color: '#e11d48', bg: 'rgba(225,29,72,0.06)', border: 'rgba(225,29,72,0.2)', icon: '🏫' }
    };

    if (gridDepsEstado) {
      gridDepsEstado.innerHTML = '';
      const depsFuente = pFuente.porDependencia || {};

      dependenciasLista.forEach(depKey => {
        const dVal = depsFuente[depKey] || { total: 0, docentes: { total: 0, mas: 0, fem: 0 }, administrativos: { total: 0, mas: 0, fem: 0 }, obreros: { total: 0, mas: 0, fem: 0 } };
        const cfg = depMeta[depKey] || { color: '#64748b', bg: '#f8fafc', border: '#e2e8f0', icon: '📁' };

        const dTot = Number(dVal.total || 0);
        const dDoc = Number(dVal.docentes?.total || 0);
        const dDocM = Number(dVal.docentes?.mas ?? dVal.docentes?.masculino ?? 0);
        const dDocF = Number(dVal.docentes?.fem ?? dVal.docentes?.femenino ?? 0);

        const dAdm = Number(dVal.administrativos?.total || 0);
        const dAdmM = Number(dVal.administrativos?.mas ?? dVal.administrativos?.masculino ?? 0);
        const dAdmF = Number(dVal.administrativos?.fem ?? dVal.administrativos?.femenino ?? 0);

        const dObr = Number(dVal.obreros?.total || 0);
        const dObrM = Number(dVal.obreros?.mas ?? dVal.obreros?.masculino ?? 0);
        const dObrF = Number(dVal.obreros?.fem ?? dVal.obreros?.femenino ?? 0);

        const cardDep = document.createElement('div');
        cardDep.style.cssText = `background: ${cfg.bg}; border: 1px solid ${cfg.border}; border-radius: 12px; padding: 14px 16px; display: flex; flex-direction: column; justify-content: space-between;`;
        cardDep.innerHTML = `
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; border-bottom: 1px solid ${cfg.border}; padding-bottom: 8px;">
            <span style="font-size: 0.85rem; font-weight: 800; color: ${cfg.color}; letter-spacing: 0.5px;">${cfg.icon} ${depKey}</span>
            <span style="font-size: 1.25rem; font-weight: 800; color: #1e293b;">${dTot.toLocaleString()}</span>
          </div>
          <div style="display: flex; flex-direction: column; gap: 6px; font-size: 0.78rem;">
            <div style="display: flex; justify-content: space-between; align-items: center; background: rgba(255,255,255,0.7); padding: 4px 8px; border-radius: 6px;">
              <span style="color: #334155; font-weight: 700;">📚 Docentes: <strong>${dDoc.toLocaleString()}</strong></span>
              <span style="color: #64748b; font-size: 0.74rem;">👦 ${dDocM.toLocaleString()} · 👧 ${dDocF.toLocaleString()}</span>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; background: rgba(255,255,255,0.7); padding: 4px 8px; border-radius: 6px;">
              <span style="color: #334155; font-weight: 700;">💼 Admin: <strong>${dAdm.toLocaleString()}</strong></span>
              <span style="color: #64748b; font-size: 0.74rem;">👦 ${dAdmM.toLocaleString()} · 👧 ${dAdmF.toLocaleString()}</span>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; background: rgba(255,255,255,0.7); padding: 4px 8px; border-radius: 6px;">
              <span style="color: #334155; font-weight: 700;">🛠️ Obreros: <strong>${dObr.toLocaleString()}</strong></span>
              <span style="color: #64748b; font-size: 0.74rem;">👦 ${dObrM.toLocaleString()} · 👧 ${dObrF.toLocaleString()}</span>
            </div>
          </div>
        `;
        gridDepsEstado.appendChild(cardDep);
      });
    }

    const secMunHeader = document.querySelector('#seccion-personal-municipios h3');
    const secMunDesc = document.querySelector('#seccion-personal-municipios p');
    const inpBuscarMun = document.getElementById('inp-buscar-mun-personal');
    if (secMunHeader) {
      secMunHeader.textContent = esMunAdminStrict ? `Personal del Municipio ${filtroMun}` : 'Personal por Municipio';
    }
    if (secMunDesc) {
      secMunDesc.textContent = esMunAdminStrict ? `Detalle consolidado y planteles del municipio ${filtroMun}.` : 'Selecciona un municipio para consultar el detalle de su personal por plantel.';
    }
    if (inpBuscarMun && inpBuscarMun.parentElement) {
      inpBuscarMun.parentElement.style.display = esMunAdminStrict ? 'none' : 'block';
    }

    // Renderizar Cuadrícula de Tarjetas de Municipios (Estadal: 23 municipios, Munadmin: su municipio)
    const gridMun = document.getElementById('grid-personal-municipios');
    if (gridMun) {
      gridMun.innerHTML = '';
      const municipiosLista = (esMunAdminStrict && filtroMun)
        ? [filtroMun]
        : (filtroMun ? [filtroMun] : getMunicipios());

      municipiosLista.forEach(m => {
        const dMun = getDatosMunicipio(resumenData, m)?.personal_detallado || resumenData.porMunicipio?.[m]?.personal_detallado || {
          total: 0,
          docentes: { total: 0, mas: 0, fem: 0 },
          administrativos: { total: 0, mas: 0, fem: 0 },
          obreros: { total: 0, mas: 0, fem: 0 },
          porDependencia: {},
          planteles: []
        };

        const mTot = Number(dMun.total || 0);
        const mDocTot = Number(dMun.docentes?.total || 0);
        const mDocMas = Number(dMun.docentes?.mas ?? dMun.docentes?.masculino ?? 0);
        const mDocFem = Number(dMun.docentes?.fem ?? dMun.docentes?.femenino ?? 0);

        const mAdmTot = Number(dMun.administrativos?.total || 0);
        const mAdmMas = Number(dMun.administrativos?.mas ?? dMun.administrativos?.masculino ?? 0);
        const mAdmFem = Number(dMun.administrativos?.fem ?? dMun.administrativos?.femenino ?? 0);

        const mObrTot = Number(dMun.obreros?.total || 0);
        const mObrMas = Number(dMun.obreros?.mas ?? dMun.obreros?.masculino ?? 0);
        const mObrFem = Number(dMun.obreros?.fem ?? dMun.obreros?.femenino ?? 0);

        const plantelesCount = Array.isArray(dMun.planteles) ? dMun.planteles.length : 0;
        const depsMun = dMun.porDependencia || {};

        // Construir desglose de dependencias del municipio
        let htmlDepsMun = '';
        const depsConPersonal = [];
        const depsCero = [];

        dependenciasLista.forEach(depKey => {
          const dVal = depsMun[depKey] || { total: 0, docentes: { total: 0, mas: 0, fem: 0 }, administrativos: { total: 0, mas: 0, fem: 0 }, obreros: { total: 0, mas: 0, fem: 0 } };
          const dt = Number(dVal.total || 0);
          const cfg = depMeta[depKey] || { color: '#64748b' };
          const dDoc = Number(dVal.docentes?.total || 0);
          const dDocM = Number(dVal.docentes?.mas ?? dVal.docentes?.masculino ?? 0);
          const dDocF = Number(dVal.docentes?.fem ?? dVal.docentes?.femenino ?? 0);
          const dAdm = Number(dVal.administrativos?.total || 0);
          const dAdmM = Number(dVal.administrativos?.mas ?? dVal.administrativos?.masculino ?? 0);
          const dAdmF = Number(dVal.administrativos?.fem ?? dVal.administrativos?.femenino ?? 0);
          const dObr = Number(dVal.obreros?.total || 0);
          const dObrM = Number(dVal.obreros?.mas ?? dVal.obreros?.masculino ?? 0);
          const dObrF = Number(dVal.obreros?.fem ?? dVal.obreros?.femenino ?? 0);

          if (dt > 0) {
            depsConPersonal.push(`
              <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 7px 10px; margin-bottom: 5px;">
                <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 3px;">
                  <span style="font-size: 0.76rem; font-weight: 800; color: ${cfg.color};">${depKey}</span>
                  <span style="font-size: 0.85rem; font-weight: 800; color: #1e293b;">${dt.toLocaleString()} pers.</span>
                </div>
                <div style="display: grid; grid-template-columns: 1fr; gap: 2px; font-size: 0.72rem; color: #475569;">
                  <div>📚 Doc: <strong>${dDoc.toLocaleString()}</strong> (👦 ${dDocM} · 👧 ${dDocF})</div>
                  <div>💼 Adm: <strong>${dAdm.toLocaleString()}</strong> (👦 ${dAdmM} · 👧 ${dAdmF})</div>
                  <div>🛠️ Obr: <strong>${dObr.toLocaleString()}</strong> (👦 ${dObrM} · 👧 ${dObrF})</div>
                </div>
              </div>
            `);
          } else {
            depsCero.push(depKey);
          }
        });

        htmlDepsMun = depsConPersonal.join('');
        if (depsCero.length > 0) {
          htmlDepsMun += `
            <div style="padding: 4px 8px; background: #f8fafc; border-radius: 6px; border: 1px dashed #e2e8f0; font-size: 0.68rem; color: #94a3b8; margin-top: 4px;">
              ⚪ Otras dep. (0 pers.): ${depsCero.join(', ')}
            </div>
          `;
        }

        const card = document.createElement('div');
        card.className = 'glass-panel card-mun-personal';
        card.dataset.municipio = m;
        card.style.cssText = 'padding: 18px 20px; border-radius: 12px; cursor: pointer; transition: all 0.2s ease; border-top: 4px solid var(--primary-color); display: flex; flex-direction: column; justify-content: space-between; background: #ffffff; box-shadow: 0 2px 8px rgba(0,0,0,0.04);';

        card.innerHTML = `
          <div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <h4 style="margin: 0; font-size: 1.05rem; font-weight: 700; color: #1e293b;">${m}</h4>
              <span style="font-size: 0.72rem; font-weight: 700; padding: 3px 8px; border-radius: 12px; background: #eff6ff; color: #2563eb; border: 1px solid #bfdbfe; white-space: nowrap;">
                ${plantelesCount} planteles
              </span>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: baseline; margin: 8px 0 10px;">
              <span style="font-size: 0.82rem; color: #64748b; font-weight: 600;">Personal Total:</span>
              <span style="font-size: 1.35rem; font-weight: 800; color: var(--primary-color);">${mTot.toLocaleString()}</span>
            </div>

            <!-- Discriminación por Tipo de Personal (Mas y Fem) -->
            <div style="display: flex; flex-direction: column; gap: 4px; padding: 8px 10px; background: #f8fafc; border-radius: 8px; border: 1px solid #f1f5f9; font-size: 0.75rem; margin-bottom: 10px;">
              <div style="display: flex; justify-content: space-between;">
                <span style="color: #2563eb; font-weight: 700;">📚 Docentes: <strong>${mDocTot.toLocaleString()}</strong></span>
                <span style="color: #64748b;">👦 ${mDocMas.toLocaleString()} · 👧 ${mDocFem.toLocaleString()}</span>
              </div>
              <div style="display: flex; justify-content: space-between;">
                <span style="color: #d97706; font-weight: 700;">💼 Admin: <strong>${mAdmTot.toLocaleString()}</strong></span>
                <span style="color: #64748b;">👦 ${mAdmMas.toLocaleString()} · 👧 ${mAdmFem.toLocaleString()}</span>
              </div>
              <div style="display: flex; justify-content: space-between;">
                <span style="color: #059669; font-weight: 700;">🛠️ Obreros: <strong>${mObrTot.toLocaleString()}</strong></span>
                <span style="color: #64748b;">👦 ${mObrMas.toLocaleString()} · 👧 ${mObrFem.toLocaleString()}</span>
              </div>
            </div>

            <!-- Discriminación por Dependencias Oficiales -->
            <div style="margin-top: 6px;">
              <div style="font-size: 0.72rem; font-weight: 700; color: #64748b; margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.3px;">
                Discriminado por Dependencia:
              </div>
              ${htmlDepsMun}
            </div>
          </div>

          <div style="margin-top: 14px; padding-top: 10px; border-top: 1px dashed #e2e8f0; display: flex; justify-content: flex-end; align-items: center;">
            <span style="font-size: 0.78rem; font-weight: 700; color: var(--primary-color); display: flex; align-items: center; gap: 4px;">
              Ver planteles <span>➔</span>
            </span>
          </div>
        `;

        card.addEventListener('mouseenter', () => {
          card.style.transform = 'translateY(-3px)';
          card.style.boxShadow = '0 8px 20px rgba(0,0,0,0.08)';
          card.style.borderColor = 'var(--primary-color)';
        });
        card.addEventListener('mouseleave', () => {
          card.style.transform = 'translateY(0)';
          card.style.boxShadow = '0 2px 8px rgba(0,0,0,0.04)';
        });

        card.addEventListener('click', () => {
          abrirDetallePersonalMunicipio(m, resumenData);
        });

        gridMun.appendChild(card);
      });

      // Filtro en vivo de municipios para discriminación de personal
      const inpBuscarMun = document.getElementById('inp-buscar-mun-personal');
      if (inpBuscarMun && !inpBuscarMun._hasFilterListener) {
        inpBuscarMun._hasFilterListener = true;
        inpBuscarMun.addEventListener('input', (e) => {
          const query = (e.target.value || '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
          const cards = gridMun.querySelectorAll('.card-mun-personal');
          cards.forEach(c => {
            const mName = (c.dataset.municipio || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
            c.style.display = mName.includes(query) ? 'flex' : 'none';
          });
        });
      }
    }

    // Renderizar Situación Laboral (Debajo de id="seccion-personal-municipios")
    const containerSit = document.getElementById('stat-situacion-laboral');
    const lblSitAmbito = document.getElementById('lbl-situacion-laboral-ambito');
    if (containerSit) {
      containerSit.innerHTML = '';
      const sitFuente = (esMun ? (getDatosMunicipio(resumenData, filtroMun)?.situacion_laboral || resumenData.porMunicipio?.[filtroMun]?.situacion_laboral) : resumenData.global?.situacion_laboral) || {};
      const sitArr = Object.entries(sitFuente).sort((a, b) => b[1] - a[1]);

      if (lblSitAmbito) {
        lblSitAmbito.textContent = esMun 
          ? `Distribución del personal del municipio ${filtroMun} según condición administrativa activa.`
          : 'Distribución consolidada de los 26.215 funcionarios del estado Mérida según condición administrativa activa.';
      }

      if (sitArr.length === 0) {
        containerSit.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; color: #94a3b8; font-size: 0.9rem; padding: 25px;">Sin registros de situación laboral.</div>';
      } else {
        sitArr.forEach(([s, count]) => {
          const item = document.createElement('div');
          item.style.cssText = 'background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 14px; display: flex; justify-content: space-between; align-items: center; transition: all 0.2s ease;';
          item.innerHTML = `
            <span style="color: #334155; font-size: 0.82rem; font-weight: 600; line-height: 1.25;">${s}</span>
            <span style="font-weight: 800; color: #1e293b; font-size: 0.95rem; background: #ffffff; padding: 3px 8px; border-radius: 6px; border: 1px solid #cbd5e1; margin-left: 8px; white-space: nowrap;">
              ${Number(count).toLocaleString()}
            </span>
          `;
          containerSit.appendChild(item);
        });
      }
    }

    // Renderizar Personal por Jubilarse (Debajo de Situación Laboral)
    const tbodyJub = document.getElementById('tbody-jubilables');
    const badgeTotJub = document.getElementById('badge-total-jubilables');
    const lblJubAmbito = document.getElementById('lbl-jubilables-ambito');
    const thPlantel = document.getElementById('th-jubilables-col1') || document.querySelector('#panel-jubilables-personal table th');

    if (tbodyJub) {
      tbodyJub.innerHTML = '';
      let jubList = [];
      let totJubCount = 0;

      if (esMun) {
        if (thPlantel) thPlantel.textContent = 'Plantel (DEA)';
        const dMun = getDatosMunicipio(resumenData, filtroMun) || resumenData.porMunicipio?.[filtroMun] || {};
        jubList = Array.isArray(dMun.jubilables) ? dMun.jubilables : (dMun.jubilables ? Object.values(dMun.jubilables) : []);
        totJubCount = jubList.reduce((acc, item) => acc + (Number(item.count) || 0), 0);
        if (lblJubAmbito) lblJubAmbito.textContent = `Personal del municipio ${filtroMun} con 25 años o más de servicio acumulados a Marzo.`;
      } else {
        if (thPlantel) thPlantel.textContent = 'Municipio';
        jubList = (resumenData.global?.jubilables?.porMunicipio) || [];
        totJubCount = Number(resumenData.global?.jubilables?.total || jubList.reduce((acc, item) => acc + (Number(item.count) || 0), 0));
        if (lblJubAmbito) lblJubAmbito.textContent = 'Consolidado estadal de personal con 25 años o más de servicio acumulados a Marzo.';
      }

      if (badgeTotJub) {
        badgeTotJub.textContent = `Total: ${totJubCount.toLocaleString()} por jubilarse`;
      }

      if (!jubList || jubList.length === 0) {
        tbodyJub.innerHTML = '<tr><td colspan="2" style="text-align: center; padding: 25px; color: #94a3b8;">No hay personal por jubilarse proyectado en este ámbito.</td></tr>';
      } else {
        jubList.forEach(item => {
          const nombre = item.nombre || item.clave;
          const subtitle = (esMun && item.clave && item.clave !== item.nombre) ? '<br><span style="color:#64748b; font-size: 0.75rem; font-family: monospace;">DEA: ' + item.clave + '</span>' : '';
          tbodyJub.innerHTML += '<tr>' +
            '<td style="padding: 10px 14px; border-bottom: 1px solid #e2e8f0; color: #334155; font-size: 0.85rem;"><strong>' + nombre + '</strong>' + subtitle + '</td>' +
            '<td style="padding: 10px 14px; border-bottom: 1px solid #e2e8f0; color: #0f172a; text-align: center; font-weight: 700; font-size: 0.95rem;">' + Number(item.count || 0).toLocaleString() + '</td>' +
          '</tr>';
        });
      }
    }
  }

  function abrirDetallePersonalMunicipio(munNombre, resumenData) {
    if (!resumenData) resumenData = window._cacheResumenData;
    if (!resumenData) return;
    const activeUser = window.sgh_user_data || userData;
    const esMunAdminStrict = (activeUser?.rol === 'munadmin');
    const munAsignado = normalizarMunicipio(activeUser?.jerarquia?.municipio || activeUser?.municipio || '');
    if (esMunAdminStrict && munAsignado) {
      munNombre = munAsignado;
    }
    const munNorm = normalizarMunicipio(munNombre);
    const munData = getDatosMunicipio(resumenData, munNombre)?.personal_detallado
                 || resumenData.porMunicipio?.[munNombre]?.personal_detallado
                 || resumenData.porMunicipio?.[munNorm]?.personal_detallado
                 || { total: 0, docentes: { total: 0, mas: 0, fem: 0 }, administrativos: { total: 0, mas: 0, fem: 0 }, obreros: { total: 0, mas: 0, fem: 0 }, porDependencia: {}, planteles: [] };

    document.querySelectorAll('.sidebar-btn').forEach(b => {
      if (!b.classList.contains('accordion-btn')) b.classList.remove('active');
    });
    document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
    const tabMun = document.getElementById('admin-tab-personal-municipio');
    if (tabMun) tabMun.classList.add('active');
    actualizarAdminSubnavActivo('admin-tab-personal-municipio');
    const adminMain = document.getElementById('admin-main');
    if (adminMain) adminMain.scrollTo({ top: 0, behavior: 'smooth' });

    const elTitulo = document.getElementById('titulo-personal-municipio-detalle');
    const elSubtitulo = document.getElementById('subtitulo-personal-municipio-detalle');
    const elTotal = document.getElementById('stat-mun-sel-personal-total');
    const elAvance = document.getElementById('stat-mun-sel-personal-avance');

    const elDocTot = document.getElementById('stat-mun-sel-doc-total');
    const elDocMas = document.getElementById('stat-mun-sel-doc-mas');
    const elDocFem = document.getElementById('stat-mun-sel-doc-fem');

    const elAdmTot = document.getElementById('stat-mun-sel-adm-total');
    const elAdmMas = document.getElementById('stat-mun-sel-adm-mas');
    const elAdmFem = document.getElementById('stat-mun-sel-adm-fem');

    const elObrTot = document.getElementById('stat-mun-sel-obr-total');
    const elObrMas = document.getElementById('stat-mun-sel-obr-mas');
    const elObrFem = document.getElementById('stat-mun-sel-obr-fem');

    const mTot = Number(munData.total || 0);
    const mDocTot = Number(munData.docentes?.total || 0);
    const mDocMas = Number(munData.docentes?.mas ?? munData.docentes?.masculino ?? 0);
    const mDocFem = Number(munData.docentes?.fem ?? munData.docentes?.femenino ?? 0);

    const mAdmTot = Number(munData.administrativos?.total || 0);
    const mAdmMas = Number(munData.administrativos?.mas ?? munData.administrativos?.masculino ?? 0);
    const mAdmFem = Number(munData.administrativos?.fem ?? munData.administrativos?.femenino ?? 0);

    const mObrTot = Number(munData.obreros?.total || 0);
    const mObrMas = Number(munData.obreros?.mas ?? munData.obreros?.masculino ?? 0);
    const mObrFem = Number(munData.obreros?.fem ?? munData.obreros?.femenino ?? 0);

    const planteles = Array.isArray(munData.planteles) ? munData.planteles : [];

    // Normalizar dependencias de planteles en memoria y resolver faltantes
    planteles.forEach(p => {
      const liveP = (Array.isArray(currentPlanteles) && currentPlanteles.find(x => (x.codigos?.plantel || x.codigoDEA || x.id) === p.dea));
      p.dependencia = normalizarDep(p.dependencia || liveP?.dependencia || 'NACIONAL');
    });

    if (elTitulo) elTitulo.textContent = `Municipio ${munNorm}`;
    if (elSubtitulo) elSubtitulo.textContent = `${planteles.length} planteles con personal registrado en nómina activa.`;
    if (elTotal) elTotal.textContent = mTot.toLocaleString();
    if (elAvance) elAvance.textContent = `Nómina activa consolidada (${planteles.length} planteles)`;

    if (elDocTot) elDocTot.textContent = mDocTot.toLocaleString();
    if (elDocMas) elDocMas.textContent = mDocMas.toLocaleString();
    if (elDocFem) elDocFem.textContent = mDocFem.toLocaleString();

    if (elAdmTot) elAdmTot.textContent = mAdmTot.toLocaleString();
    if (elAdmMas) elAdmMas.textContent = mAdmMas.toLocaleString();
    if (elAdmFem) elAdmFem.textContent = mAdmFem.toLocaleString();

    if (elObrTot) elObrTot.textContent = mObrTot.toLocaleString();
    if (elObrMas) elObrMas.textContent = mObrMas.toLocaleString();
    if (elObrFem) elObrFem.textContent = mObrFem.toLocaleString();

    // Renderizar Desglose por las 6 Dependencias en la Tarjeta Resumen del Municipio
    const gridDepsMun = document.getElementById('grid-personal-dependencias-mun');
    const dependenciasLista = ['NACIONAL', 'ESTADAL', 'MUNICIPAL', 'AUTONOMA', 'SUBVENCIONADA', 'PRIVADA'];
    const depMeta = {
      NACIONAL: { color: '#2563eb', bg: 'rgba(37,99,235,0.06)', border: 'rgba(37,99,235,0.2)', icon: '🏛️' },
      ESTADAL: { color: '#059669', bg: 'rgba(16,185,129,0.06)', border: 'rgba(16,185,129,0.2)', icon: '🏢' },
      MUNICIPAL: { color: '#7c3aed', bg: 'rgba(124,58,237,0.06)', border: 'rgba(124,58,237,0.2)', icon: '🏛️' },
      AUTONOMA: { color: '#d97706', bg: 'rgba(217,119,6,0.06)', border: 'rgba(217,119,6,0.2)', icon: '⚡' },
      SUBVENCIONADA: { color: '#0891b2', bg: 'rgba(8,145,178,0.06)', border: 'rgba(8,145,178,0.2)', icon: '🤝' },
      PRIVADA: { color: '#e11d48', bg: 'rgba(225,29,72,0.06)', border: 'rgba(225,29,72,0.2)', icon: '🏫' }
    };

    // Escudo dinámico: Consolidar totales reales por dependencia sumando todos los planteles del municipio
    const depTotalesCalculados = {};
    dependenciasLista.forEach(dk => {
      depTotalesCalculados[dk] = { total: 0, docentes: { total: 0, mas: 0, fem: 0 }, administrativos: { total: 0, mas: 0, fem: 0 }, obreros: { total: 0, mas: 0, fem: 0 } };
    });

    planteles.forEach(p => {
      const dKey = normalizarDep(p.dependencia || 'NACIONAL');
      if (depTotalesCalculados[dKey]) {
        const pTot = Number(p.total || 0);
        const pDoc = Number(p.docentes?.total || 0);
        const pDocM = Number(p.docentes?.mas ?? p.docentes?.masculino ?? 0);
        const pDocF = Number(p.docentes?.fem ?? p.docentes?.femenino ?? 0);

        const pAdm = Number(p.administrativos?.total || 0);
        const pAdmM = Number(p.administrativos?.mas ?? p.administrativos?.masculino ?? 0);
        const pAdmF = Number(p.administrativos?.fem ?? p.administrativos?.femenino ?? 0);

        const pObr = Number(p.obreros?.total || 0);
        const pObrM = Number(p.obreros?.mas ?? p.obreros?.masculino ?? 0);
        const pObrF = Number(p.obreros?.fem ?? p.obreros?.femenino ?? 0);

        depTotalesCalculados[dKey].total += pTot;
        depTotalesCalculados[dKey].docentes.total += pDoc;
        depTotalesCalculados[dKey].docentes.mas += pDocM;
        depTotalesCalculados[dKey].docentes.fem += pDocF;

        depTotalesCalculados[dKey].administrativos.total += pAdm;
        depTotalesCalculados[dKey].administrativos.mas += pAdmM;
        depTotalesCalculados[dKey].administrativos.fem += pAdmF;

        depTotalesCalculados[dKey].obreros.total += pObr;
        depTotalesCalculados[dKey].obreros.mas += pObrM;
        depTotalesCalculados[dKey].obreros.fem += pObrF;
      }
    });

    if (gridDepsMun) {
      gridDepsMun.innerHTML = '';
      const depsFuente = munData.porDependencia || {};

      dependenciasLista.forEach(depKey => {
        const dCalc = depTotalesCalculados[depKey] || { total: 0, docentes: { total: 0, mas: 0, fem: 0 }, administrativos: { total: 0, mas: 0, fem: 0 }, obreros: { total: 0, mas: 0, fem: 0 } };
        const dFte = depsFuente[depKey] || { total: 0, docentes: { total: 0, mas: 0, fem: 0 }, administrativos: { total: 0, mas: 0, fem: 0 }, obreros: { total: 0, mas: 0, fem: 0 } };

        // Prioridad al cómputo más completo y actualizado
        const dVal = (dCalc.total > 0 && dCalc.total >= Number(dFte.total || 0)) ? dCalc : dFte;
        const cfg = depMeta[depKey] || { color: '#64748b', bg: '#f8fafc', border: '#e2e8f0', icon: '📁' };

        const dTot = Number(dVal.total || 0);
        const dDoc = Number(dVal.docentes?.total || 0);
        const dDocM = Number(dVal.docentes?.mas ?? dVal.docentes?.masculino ?? 0);
        const dDocF = Number(dVal.docentes?.fem ?? dVal.docentes?.femenino ?? 0);

        const dAdm = Number(dVal.administrativos?.total || 0);
        const dAdmM = Number(dVal.administrativos?.mas ?? dVal.administrativos?.masculino ?? 0);
        const dAdmF = Number(dVal.administrativos?.fem ?? dVal.administrativos?.femenino ?? 0);

        const dObr = Number(dVal.obreros?.total || 0);
        const dObrM = Number(dVal.obreros?.mas ?? dVal.obreros?.masculino ?? 0);
        const dObrF = Number(dVal.obreros?.fem ?? dVal.obreros?.femenino ?? 0);

        const cardDep = document.createElement('div');
        cardDep.style.cssText = `background: ${cfg.bg}; border: 1px solid ${cfg.border}; border-radius: 10px; padding: 10px 12px; display: flex; flex-direction: column; justify-content: space-between;`;
        cardDep.innerHTML = `
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; border-bottom: 1px solid ${cfg.border}; padding-bottom: 4px;">
            <span style="font-size: 0.78rem; font-weight: 800; color: ${cfg.color};">${cfg.icon} ${depKey}</span>
            <span style="font-size: 1rem; font-weight: 800; color: #1e293b;">${dTot.toLocaleString()}</span>
          </div>
          <div style="display: flex; flex-direction: column; gap: 3px; font-size: 0.72rem;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span style="color: #334155; font-weight: 600;">📚 Doc: <strong>${dDoc.toLocaleString()}</strong></span>
              <span style="color: #64748b; font-size: 0.7rem;">👦 ${dDocM} · 👧 ${dDocF}</span>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span style="color: #334155; font-weight: 600;">💼 Adm: <strong>${dAdm.toLocaleString()}</strong></span>
              <span style="color: #64748b; font-size: 0.7rem;">👦 ${dAdmM} · 👧 ${dAdmF}</span>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span style="color: #334155; font-weight: 600;">🛠️ Obr: <strong>${dObr.toLocaleString()}</strong></span>
              <span style="color: #64748b; font-size: 0.7rem;">👦 ${dObrM} · 👧 ${dObrF}</span>
            </div>
          </div>
        `;
        gridDepsMun.appendChild(cardDep);
      });
    }

    // Renderizar Cuadrícula de Tarjetas de Planteles
    const gridPlanteles = document.getElementById('grid-planteles-personal-mun');
    const inpBuscar = document.getElementById('inp-buscar-plantel-personal');
    const selFiltro = document.getElementById('sel-filtro-dep-plantel-personal');
    if (inpBuscar) inpBuscar.value = '';
    if (selFiltro) selFiltro.value = 'TODAS';

    let selectedPlantelDea = null;

    function renderTarjetasPlantelesPersonal(arr) {
      if (!gridPlanteles) return;
      gridPlanteles.innerHTML = '';

      if (arr.length === 0) {
        gridPlanteles.innerHTML = `
          <div style="grid-column: 1 / -1; text-align: center; padding: 40px 20px; color: #64748b; background: white; border-radius: 12px; border: 1px dashed #cbd5e1;">
            <div style="font-size: 2rem; margin-bottom: 8px;">🏫</div>
            <div style="font-weight: 700; color: #475569; font-size: 1rem;">No se encontraron planteles con ese criterio</div>
            <div style="font-size: 0.85rem; color: #94a3b8; margin-top: 4px;">Intenta con otro término de búsqueda o cambia el filtro de dependencia.</div>
          </div>
        `;
        return;
      }

      arr.forEach(p => {
        const depPlantel = normalizarDep(p.dependencia || 'NACIONAL');
        const cfg = depMeta[depPlantel] || { color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' };

        const pTot = Number(p.total || 0);
        const pDocTot = Number(p.docentes?.total || 0);
        const pDocMas = Number(p.docentes?.mas ?? p.docentes?.masculino ?? 0);
        const pDocFem = Number(p.docentes?.fem ?? p.docentes?.femenino ?? 0);

        const pAdmTot = Number(p.administrativos?.total || 0);
        const pAdmMas = Number(p.administrativos?.mas ?? p.administrativos?.masculino ?? 0);
        const pAdmFem = Number(p.administrativos?.fem ?? p.administrativos?.femenino ?? 0);

        const pObrTot = Number(p.obreros?.total || 0);
        const pObrMas = Number(p.obreros?.mas ?? p.obreros?.masculino ?? 0);
        const pObrFem = Number(p.obreros?.fem ?? p.obreros?.femenino ?? 0);

        const isSelected = (selectedPlantelDea && p.dea === selectedPlantelDea);

        const card = document.createElement('div');
        card.className = 'glass-panel card-plantel-personal-item';
        card.dataset.dea = p.dea || '';
        card.dataset.nombre = p.nombre || '';
        card.dataset.dependencia = depPlantel;
        card.style.cssText = `padding: 16px; border-radius: 12px; display: flex; flex-direction: column; justify-content: space-between; border-top: 4px solid ${cfg.color}; background: ${isSelected ? '#f0f7ff' : '#ffffff'}; box-shadow: ${isSelected ? '0 0 0 2px #2563eb, 0 4px 12px rgba(37,99,235,0.15)' : '0 2px 6px rgba(0,0,0,0.03)'}; cursor: pointer; transition: all 0.2s ease;`;

        card.innerHTML = `
          <div>
            <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 8px;">
              <span style="font-family: monospace; font-size: 0.72rem; font-weight: 700; color: #475569; background: #f1f5f9; padding: 2px 6px; border-radius: 4px; border: 1px solid #e2e8f0;">${p.dea || 'SIN DEA'}</span>
              <span style="font-size: 0.68rem; font-weight: 700; padding: 2px 8px; border-radius: 10px; background: ${cfg.bg}; color: ${cfg.color}; border: 1px solid ${cfg.border}; white-space: nowrap;">
                ${depPlantel}
              </span>
            </div>
            <h4 style="margin: 0 0 10px 0; font-size: 0.95rem; font-weight: 700; color: #1e293b; line-height: 1.35;" title="${p.nombre}">
              ${p.nombre}
            </h4>
          </div>

          <div>
            <div style="background: #f8fafc; border-radius: 8px; padding: 10px 12px; border: 1px solid #e2e8f0; margin-top: 8px;">
              <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">
                <span style="font-size: 0.78rem; font-weight: 700; color: #64748b;">Personal Total:</span>
                <span style="font-size: 1.25rem; font-weight: 800; color: #1e293b;">
                  ${pTot.toLocaleString()}
                </span>
              </div>
              <div style="display: flex; flex-direction: column; gap: 4px; font-size: 0.75rem;">
                <div style="display: flex; justify-content: space-between;">
                  <span style="color: #2563eb; font-weight: 700;">📚 Docentes: <strong>${pDocTot.toLocaleString()}</strong></span>
                  <span style="color: #64748b;">👦 ${pDocMas} · 👧 ${pDocFem}</span>
                </div>
                <div style="display: flex; justify-content: space-between;">
                  <span style="color: #d97706; font-weight: 700;">💼 Admin: <strong>${pAdmTot.toLocaleString()}</strong></span>
                  <span style="color: #64748b;">👦 ${pAdmMas} · 👧 ${pAdmFem}</span>
                </div>
                <div style="display: flex; justify-content: space-between;">
                  <span style="color: #059669; font-weight: 700;">🛠️ Obreros: <strong>${pObrTot.toLocaleString()}</strong></span>
                  <span style="color: #64748b;">👦 ${pObrMas} · 👧 ${pObrFem}</span>
                </div>
              </div>
            </div>

            <!-- Detalle por Dependencia del Plantel -->
            <div style="margin-top: 8px; padding-top: 6px; border-top: 1px dashed #e2e8f0; font-size: 0.72rem; color: #64748b; display: flex; justify-content: space-between; align-items: center;">
              <span>Dependencia: <strong style="color: ${cfg.color}; font-weight: 800;">${depPlantel}</strong></span>
              <span style="font-weight: 600;">Doc: ${pDocTot} · Adm: ${pAdmTot} · Obr: ${pObrTot}</span>
            </div>

            <!-- Indicador visual interactivo -->
            <div style="margin-top: 8px; text-align: center; font-size: 0.72rem; font-weight: 700; color: ${isSelected ? '#2563eb' : '#64748b'}; background: ${isSelected ? '#dbeafe' : '#f1f5f9'}; padding: 4px 8px; border-radius: 6px; border: 1px dashed ${isSelected ? '#93c5fd' : '#cbd5e1'};">
              ${isSelected ? '✓ Plantel seleccionado (viendo detalle abajo)' : '👆 Clic para consultar situación y jubilaciones'}
            </div>
          </div>
        `;

        card.addEventListener('mouseenter', () => {
          if (selectedPlantelDea !== p.dea) {
            card.style.transform = 'translateY(-2px)';
            card.style.boxShadow = '0 6px 16px rgba(0,0,0,0.06)';
          }
        });
        card.addEventListener('mouseleave', () => {
          if (selectedPlantelDea !== p.dea) {
            card.style.transform = 'translateY(0)';
            card.style.boxShadow = '0 2px 6px rgba(0,0,0,0.03)';
          }
        });

        card.addEventListener('click', () => {
          if (selectedPlantelDea === p.dea) {
            limpiarSeleccionPlantel();
          } else {
            seleccionarPlantel(p);
          }
        });

        gridPlanteles.appendChild(card);
      });
    }

    function actualizarEstilosTarjetas() {
      const cards = gridPlanteles?.querySelectorAll('.card-plantel-personal-item') || [];
      cards.forEach(card => {
        const isSel = (selectedPlantelDea && card.dataset.dea === selectedPlantelDea);
        const depPlantel = card.dataset.dependencia || 'NACIONAL';
        const cfg = depMeta[depPlantel] || { color: '#64748b', bg: '#f8fafc', border: '#e2e8f0' };
        card.style.background = isSel ? '#f0f7ff' : '#ffffff';
        card.style.boxShadow = isSel ? '0 0 0 2px #2563eb, 0 4px 12px rgba(37,99,235,0.15)' : '0 2px 6px rgba(0,0,0,0.03)';
        const hint = card.lastElementChild?.lastElementChild;
        if (hint) {
          hint.style.color = isSel ? '#2563eb' : '#64748b';
          hint.style.background = isSel ? '#dbeafe' : '#f1f5f9';
          hint.style.borderColor = isSel ? '#93c5fd' : '#cbd5e1';
          hint.textContent = isSel ? '✓ Plantel seleccionado (viendo detalle abajo)' : '👆 Clic para consultar situación y jubilaciones';
        }
      });
    }

    function renderSituacionLaboralMun(sitMap, tituloNombre, deaOpcional, total) {
      const container = document.getElementById('stat-situacion-laboral-mun');
      const titulo = document.getElementById('titulo-situacion-laboral-mun');
      const subtitulo = document.getElementById('subtitulo-situacion-laboral-mun');
      const badge = document.getElementById('badge-total-sit-mun');
      if (!container) return;

      container.innerHTML = '';
      const sitArr = Object.entries(sitMap || {}).sort((a, b) => b[1] - a[1]);
      const totFunc = sitArr.reduce((acc, [, val]) => acc + (Number(val) || 0), 0) || Number(total || 0);

      if (deaOpcional) {
        if (titulo) titulo.innerHTML = `<span>💼</span> Situación Laboral — ${tituloNombre}`;
        if (subtitulo) subtitulo.textContent = `Distribución del personal del plantel (${deaOpcional}) según condición administrativa activa.`;
      } else {
        if (titulo) titulo.innerHTML = `<span>💼</span> Situación Laboral — Municipio ${tituloNombre}`;
        if (subtitulo) subtitulo.textContent = `Distribución consolidada del personal del municipio ${tituloNombre} según condición administrativa activa.`;
      }

      if (badge) badge.textContent = `${totFunc.toLocaleString()} funcionarios`;

      if (sitArr.length === 0) {
        container.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; color: #94a3b8; font-size: 0.9rem; padding: 25px;">Sin registros de situación laboral para este ámbito.</div>';
        return;
      }

      sitArr.forEach(([s, count]) => {
        const item = document.createElement('div');
        item.style.cssText = 'background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 14px; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 1px 3px rgba(0,0,0,0.02); transition: all 0.2s ease;';
        item.innerHTML = `
          <span style="color: #334155; font-size: 0.82rem; font-weight: 600; line-height: 1.25;">${s}</span>
          <span style="font-weight: 800; color: #1e293b; font-size: 0.95rem; background: #f8fafc; padding: 3px 8px; border-radius: 6px; border: 1px solid #cbd5e1; margin-left: 8px; white-space: nowrap;">
            ${Number(count).toLocaleString()}
          </span>
        `;
        container.appendChild(item);
      });
    }

    function renderJubilablesMun(jubData, esPlantel, nombreContexto) {
      const tbody = document.getElementById('tbody-jubilables-mun');
      const titulo = document.getElementById('titulo-jubilables-mun');
      const subtitulo = document.getElementById('subtitulo-jubilables-mun');
      const badge = document.getElementById('badge-total-jubilables-mun');
      const thCol1 = document.getElementById('th-jubilables-mun-col1');
      const thCol2 = document.getElementById('th-jubilables-mun-col2');
      if (!tbody) return;

      tbody.innerHTML = '';

      if (esPlantel) {
        if (titulo) titulo.innerHTML = `<span>⏳</span> Personal por Jubilarse (Próximo Año) — ${nombreContexto}`;
        if (subtitulo) subtitulo.textContent = `Personal proyectado con 25 años o más de servicio acumulados en este plantel.`;
        if (thCol1) thCol1.textContent = 'Funcionario (Cédula y Nombre)';
        if (thCol2) thCol2.textContent = 'Cargo / Años de Servicio';

        const lista = Array.isArray(jubData?.lista) ? jubData.lista : [];
        const tot = Number(jubData?.total ?? lista.length);
        if (badge) badge.textContent = `${tot.toLocaleString()} por jubilarse`;

        if (lista.length === 0) {
          tbody.innerHTML = '<tr><td colspan="2" style="text-align: center; padding: 25px; color: #94a3b8; font-size: 0.9rem;">Este plantel no cuenta con personal proyectado para jubilación el próximo año.</td></tr>';
          return;
        }

        lista.forEach(func => {
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td style="padding: 10px 14px; border-bottom: 1px solid #f1f5f9;">
              <div style="font-weight: 700; color: #1e293b; font-size: 0.9rem;">${func.nombre || 'SIN NOMBRE'}</div>
              <div style="font-size: 0.75rem; color: #64748b; font-family: monospace; margin-top: 2px;">C.I. V-${func.cedula || 'S/C'}</div>
            </td>
            <td style="padding: 10px 14px; border-bottom: 1px solid #f1f5f9; text-align: center;">
              <span style="font-weight: 700; color: #b45309; background: #fef3c7; padding: 2px 8px; border-radius: 6px; font-size: 0.78rem; border: 1px solid #fde68a; display: inline-block;">
                ${func.antiguedad || 25} años de servicio
              </span>
              <div style="font-size: 0.72rem; color: #475569; margin-top: 3px; font-weight: 600;">${func.cargo || 'DOCENTE'}</div>
            </td>
          `;
          tbody.appendChild(tr);
        });
      } else {
        if (titulo) titulo.innerHTML = `<span>⏳</span> Personal por Jubilarse (Próximo Año) — Municipio ${nombreContexto}`;
        if (subtitulo) subtitulo.textContent = `Planteles del municipio ${nombreContexto} con personal proyectado con 25 años o más de servicio.`;
        if (thCol1) thCol1.textContent = 'Plantel (Nombre y DEA)';
        if (thCol2) thCol2.textContent = 'Cantidad';

        const arr = Array.isArray(jubData) ? jubData : [];
        const tot = arr.reduce((acc, item) => acc + (Number(item.count) || 0), 0);
        if (badge) badge.textContent = `${tot.toLocaleString()} por jubilarse`;

        if (arr.length === 0) {
          tbody.innerHTML = '<tr><td colspan="2" style="text-align: center; padding: 25px; color: #94a3b8; font-size: 0.9rem;">No hay personal por jubilarse proyectado en este municipio.</td></tr>';
          return;
        }

        arr.forEach(item => {
          const tr = document.createElement('tr');
          tr.style.cursor = 'pointer';
          tr.title = 'Clic para ver los funcionarios de este plantel';
          tr.innerHTML = `
            <td style="padding: 10px 14px; border-bottom: 1px solid #f1f5f9;">
              <div style="font-weight: 700; color: #1e293b; font-size: 0.9rem;">${item.nombre || item.clave}</div>
              ${item.clave ? `<span style="font-size: 0.72rem; color: #64748b; font-family: monospace; background: #f1f5f9; padding: 2px 6px; border-radius: 4px; border: 1px solid #e2e8f0; display: inline-block; margin-top: 3px;">${item.clave}</span>` : ''}
            </td>
            <td style="padding: 10px 14px; border-bottom: 1px solid #f1f5f9; text-align: center;">
              <span style="font-weight: 800; color: #b45309; background: #fef3c7; padding: 3px 10px; border-radius: 12px; font-size: 0.85rem; border: 1px solid #fde68a;">
                ${Number(item.count).toLocaleString()}
              </span>
            </td>
          `;
          tr.addEventListener('mouseenter', () => { tr.style.background = '#f8fafc'; });
          tr.addEventListener('mouseleave', () => { tr.style.background = 'transparent'; });
          tr.addEventListener('click', () => {
            const plantelObj = planteles.find(p => (p.dea && p.dea === item.clave) || (p.nombre && p.nombre.toUpperCase() === (item.nombre || '').toUpperCase()));
            if (plantelObj) {
              seleccionarPlantel(plantelObj);
            }
          });
          tbody.appendChild(tr);
        });
      }
    }

    function seleccionarPlantel(p) {
      selectedPlantelDea = p.dea;
      actualizarEstilosTarjetas();

      const banner = document.getElementById('banner-contexto-seleccion-plantel');
      const lblNombre = document.getElementById('lbl-nombre-plantel-seleccionado');
      const lblDea = document.getElementById('lbl-dea-plantel-seleccionado');
      if (banner) banner.style.display = 'flex';
      if (lblNombre) lblNombre.textContent = p.nombre || 'Plantel seleccionado';
      if (lblDea) lblDea.textContent = p.dea || 'SIN DEA';

      renderSituacionLaboralMun(p.situacion_laboral || {}, p.nombre, p.dea, p.total);
      renderJubilablesMun(p.jubilables, true, p.nombre);

      if (banner) {
        banner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    function limpiarSeleccionPlantel() {
      selectedPlantelDea = null;
      actualizarEstilosTarjetas();

      const banner = document.getElementById('banner-contexto-seleccion-plantel');
      if (banner) banner.style.display = 'none';

      const dMunFull = getDatosMunicipio(resumenData, munNombre) || resumenData.porMunicipio?.[munNombre] || resumenData.porMunicipio?.[munNorm] || {};
      const sitMun = dMunFull.situacion_laboral || {};
      const jubMun = dMunFull.jubilables || [];

      renderSituacionLaboralMun(sitMun, munNorm, null, mTot);
      renderJubilablesMun(jubMun, false, munNorm);
    }

    const btnLimpiar = document.getElementById('btn-limpiar-seleccion-plantel');
    if (btnLimpiar && !btnLimpiar._hasListener) {
      btnLimpiar._hasListener = true;
      btnLimpiar.addEventListener('click', limpiarSeleccionPlantel);
    }

    // Inicializar paneles de situación laboral y jubilables con los datos municipales
    limpiarSeleccionPlantel();

    renderTarjetasPlantelesPersonal(planteles);

    function aplicarFiltrosPlantelesPersonal() {
      const q = (inpBuscar?.value || '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const depSel = selFiltro?.value || 'TODAS';

      const filtrados = planteles.filter(p => {
        const matchQ = !q || (p.nombre && p.nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(q))
                          || (p.dea && p.dea.toLowerCase().includes(q));
        let matchDep = true;
        if (depSel !== 'TODAS') {
          matchDep = (normalizarDep(p.dependencia || 'NACIONAL') === normalizarDep(depSel));
        }
        return matchQ && matchDep;
      });
      renderTarjetasPlantelesPersonal(filtrados);
    }

    if (inpBuscar && !inpBuscar._hasListener) {
      inpBuscar._hasListener = true;
      inpBuscar.addEventListener('input', aplicarFiltrosPlantelesPersonal);
    }
    if (selFiltro && !selFiltro._hasListener) {
      selFiltro._hasListener = true;
      selFiltro.addEventListener('change', aplicarFiltrosPlantelesPersonal);
    }
  }

  // Cargar Estadísticas (Tab por Defecto - Arquitectura Zero-Cost con Ficha Resumen)
  async function loadEstadisticas(forzarSync = false, munOverride = null) {
    try {
      const isMunAdmin = (userData?.rol === 'munadmin');
      const isZonAdmin = (userData?.rol === 'zonadmin');
      const isSuperAdmin = (userData?.rol === 'superadmin' || userData?.rol === 'admin');
      const isEstadalUser = isZonAdmin || isSuperAdmin;

      const selPizarraMun = document.getElementById('sel-filtro-pizarra-mun');
      let munFiltro = null;
      if (munOverride !== null) {
        munFiltro = munOverride;
      } else if (selPizarraMun && selPizarraMun.value) {
        munFiltro = selPizarraMun.value;
      }

      // Determinar si la vista actual es municipal o estadal consolidada
      const esVistaMunicipal = isMunAdmin || (isEstadalUser && munFiltro && munFiltro !== 'ESTADAL');
      const munRaw = isMunAdmin
        ? (userData.jerarquia?.municipio || userData.municipio || '')
        : (esVistaMunicipal ? munFiltro : '');
      const mun = normalizarMunicipio(munRaw);
      const munNombreVisual = (munRaw ? munRaw.trim().toUpperCase() : mun) || 'MUNICIPAL';

      // Actualizar títulos de la pizarra si cambiamos el filtro
      const statsTitleEl = document.getElementById('admin-stats-title');
      const statsDescEl = document.getElementById('admin-stats-desc');
      if (statsTitleEl && statsDescEl) {
        if (esVistaMunicipal) {
          statsTitleEl.textContent = `Pizarra Municipal - ${munNombreVisual}`;
          statsDescEl.textContent = `Resumen del municipio ${munNombreVisual} en tiempo real.`;
        } else {
          statsTitleEl.textContent = 'Pizarra Estadal';
          statsDescEl.textContent = isZonAdmin ? 'Resumen consolidado del estado Mérida.' : 'Resumen del sistema en tiempo real.';
        }
      }

      const elUsuarios = document.getElementById('stat-usuarios');
      const elPersonal = document.getElementById('stat-personal');
      const elPlanteles = document.getElementById('stat-planteles');
      const elPlantelesTitle = document.getElementById('stat-planteles-title');
      const elPlantelesDesc = document.getElementById('stat-planteles-desc');
      const elPersonalDesc = document.getElementById('stat-personal-desc');
      const elUsuariosDesc = document.getElementById('stat-usuarios-desc');
      const elMatricula = document.getElementById('stat-matricula');
      const elMatriculaTitle = document.getElementById('stat-matricula-title');
      const elMatriculaDesc = document.getElementById('stat-matricula-desc');
      const elDiscPersonalDesc = document.getElementById('admin-disc-personal-desc');
      const elEstatusMatriculaDesc = document.getElementById('admin-estatus-matricula-desc');

      if (esVistaMunicipal) {
        if (elPlantelesTitle) elPlantelesTitle.textContent = isMunAdmin ? 'Planteles del Municipio' : `Planteles de ${mun}`;
        if (elPlantelesDesc) elPlantelesDesc.textContent = `Total escuelas en ${mun}`;
        if (elPersonalDesc) elPersonalDesc.textContent = `Nómina activa en ${mun}`;
        if (elUsuariosDesc) elUsuariosDesc.textContent = isMunAdmin ? 'Directores con cuenta de acceso' : `Directores en ${mun}`;
        if (elMatriculaTitle) elMatriculaTitle.textContent = 'Matrícula Municipal';
        if (elMatriculaDesc) elMatriculaDesc.textContent = `Estudiantes en ${mun}`;
        if (elDiscPersonalDesc) elDiscPersonalDesc.textContent = mun ? `Distribución de personal activo en ${mun}.` : 'Distribución municipal de personal activo.';
        if (elEstatusMatriculaDesc) elEstatusMatriculaDesc.textContent = mun ? `Seguimiento de carga de matrícula en ${mun}.` : 'Seguimiento municipal de carga de matrícula.';
      } else if (isZonAdmin) {
        if (elPlantelesTitle) elPlantelesTitle.textContent = 'Planteles del Estado';
        if (elPlantelesDesc) elPlantelesDesc.textContent = 'Total escuelas del estado';
        if (elPersonalDesc) elPersonalDesc.textContent = 'Nómina estadal activa';
        if (elUsuariosDesc) elUsuariosDesc.textContent = 'Coordinadores municipales';
        if (elMatriculaTitle) elMatriculaTitle.textContent = 'Matrícula Estadal';
        if (elMatriculaDesc) elMatriculaDesc.textContent = 'Estudiantes en el estado';
        if (elDiscPersonalDesc) elDiscPersonalDesc.textContent = 'Distribución consolidada del personal en el estado Mérida.';
        if (elEstatusMatriculaDesc) elEstatusMatriculaDesc.textContent = 'Seguimiento consolidado de carga de matrícula en el estado Mérida.';
      } else {
        if (elPlantelesTitle) elPlantelesTitle.textContent = 'Planteles del Estado';
        if (elPlantelesDesc) elPlantelesDesc.textContent = 'Total escuelas del estado';
        if (elPersonalDesc) elPersonalDesc.textContent = 'Nómina estadal activa';
        if (elUsuariosDesc) elUsuariosDesc.textContent = 'Cuentas de acceso activas';
        if (elMatriculaTitle) elMatriculaTitle.textContent = 'Matrícula Estadal';
        if (elMatriculaDesc) elMatriculaDesc.textContent = 'Estudiantes en el estado';
        if (elDiscPersonalDesc) elDiscPersonalDesc.textContent = 'Distribución consolidada del personal en el estado Mérida.';
        if (elEstatusMatriculaDesc) elEstatusMatriculaDesc.textContent = 'Seguimiento consolidado de carga de matrícula en el estado Mérida.';
      }

      // 1. Contador ligero de usuarios con soporte para variantes de municipio
      let qUsuarios = collection(db, 'usuarios');
      if (esVistaMunicipal && mun) {
        const variantesMun = getVariantesMunicipio(mun);
        if (variantesMun.length > 1) {
          qUsuarios = query(collection(db, 'usuarios'), where('rol', '==', 'plaadmin'), where('jerarquia.municipio', 'in', variantesMun));
        } else {
          qUsuarios = query(collection(db, 'usuarios'), where('rol', '==', 'plaadmin'), where('jerarquia.municipio', '==', mun));
        }
      } else if (isZonAdmin) {
        qUsuarios = query(collection(db, 'usuarios'), where('rol', '==', 'munadmin'));
      }
      try {
        if (Array.isArray(usuariosLocales) && usuariosLocales.length > 0) {
          const countUsuarios = isZonAdmin
            ? usuariosLocales.filter(x => x.rol === 'munadmin').length
            : (esVistaMunicipal ? usuariosLocales.filter(x => x.rol === 'plaadmin').length : usuariosLocales.length);
          renderStatValue(elUsuarios, countUsuarios);
        } else {
          const snapU = await getCountFromServer(qUsuarios);
          renderStatValue(elUsuarios, snapU.data().count);
        }
      } catch (eU) {
        renderStatValue(elUsuarios, usuariosLocales.length > 0 ? usuariosLocales.length : '-');
      }

      // 2. Cargar Ficha Resumen (Zero-Cost: Prioridad estricta a la última actualización de resumen_estadisticas.json con 0 lecturas)
      let resumenData = null;

      // Intento A: Carga fresca sin caché del navegador del corte estático compilado (0 lecturas, 0 costo)
      try {
        const resp = await fetch('/resumen_estadisticas.json?v=' + Date.now(), { cache: 'no-store' });
        if (resp.ok) {
          resumenData = await resp.json();
        }
      } catch (errFetch) {
        console.warn("[Zero-Cost Shield] Error al cargar resumen estático local:", errFetch);
      }

      // Intento B: Solo como respaldo de emergencia si el archivo estático no respondió
      if (!resumenData) {
        try {
          const snapRes = await getDoc(doc(db, 'estadisticas', 'resumen_global'));
          if (snapRes.exists()) {
            resumenData = snapRes.data();
          }
        } catch (errDb) {
          console.warn("[Zero-Cost Shield] Lectura Firestore inaccesible o cuota alcanzada.");
        }
      }

      if (!resumenData) {
        renderStatValue(elPersonal, 'En mantenimiento');
        renderStatValue(elPlanteles, 'En mantenimiento');
        renderStatValue(elMatricula, 'En mantenimiento');
        return;
      }

      // Conservar sincronización en vivo únicamente si su marca de tiempo es posterior a la fecha de resumen_estadisticas.json;
      // si resumen_estadisticas.json es más reciente, prevalece siempre resumen_estadisticas.json.
      resumenData = aplicarSolvenciaMasReciente(resumenData);
      window._cacheResumenData = resumenData;
      actualizarTarjetaPizarraSolvencia(resumenData, (esVistaMunicipal && mun) ? mun : null);

      // 3. Segmentar información (Estadal vs Municipal) con Escudo Anti-Desbordamiento
      const datosMun = getDatosMunicipio(resumenData, munRaw || mun);
      const datosActivos = esVistaMunicipal
        ? (datosMun || {
            totalPersonal: 0,
            totalPlanteles: 0,
            docentes: 0,
            administrativos: 0,
            obreros: 0,
            porDependencia: {},
            situacion_laboral: {},
            jubilables: [],
            matricula: { cargados: 0, pendientes: 0, arrCargados: [], arrPendientes: [] }
          })
        : (resumenData.global || resumenData);

      // Renderizar tarjetas maestras
      renderStatValue(elPersonal, datosActivos.totalPersonal || 0);
      renderStatValue(elPlanteles, datosActivos.totalPlanteles || 0);

      const valMatricula = datosActivos.totalMatricula ?? datosActivos.matricula?.totalEstudiantes;
      if (valMatricula !== undefined) {
        renderStatValue(elMatricula, valMatricula);
      } else {
        renderStatValue(elMatricula, 'En cálculo...');
      }

      // 4. Extensión Munadmin y Zonadmin
      const extCont = document.getElementById('extended-stats-container');
      if ((esVistaMunicipal && mun) || isEstadalUser) {
        if (extCont) extCont.style.display = 'block';

        const discLoading = document.getElementById('stat-disc-loading');
        const discContent = document.getElementById('stat-disc-content');
        const matLoading = document.getElementById('stat-mat-loading');
        const matContent = document.getElementById('stat-mat-content');
        const containerSit = document.getElementById('stat-situacion-laboral');
        const tbodyJub = document.getElementById('tbody-jubilables');

        // Renderizar Discriminación de Personal
        const elDocentes = document.getElementById('stat-docentes');
        const elAdministrativos = document.getElementById('stat-administrativos');
        const elObreros = document.getElementById('stat-obreros');
        if (elDocentes) elDocentes.textContent = Number(datosActivos.docentes || 0).toLocaleString();
        if (elAdministrativos) elAdministrativos.textContent = Number(datosActivos.administrativos || 0).toLocaleString();
        if (elObreros) elObreros.textContent = Number(datosActivos.obreros || 0).toLocaleString();

        const porDep = datosActivos.porDependencia || {};
        const mapaDeps = [
          { key: 'NACIONAL', numId: 'stat-dep-nacional', detId: 'stat-dep-nacional-detalle' },
          { key: 'ESTADAL', numId: 'stat-dep-estadal', detId: 'stat-dep-estadal-detalle' },
          { key: 'MUNICIPAL', numId: 'stat-dep-municipal', detId: 'stat-dep-municipal-detalle' },
          { key: 'AUTONOMA', numId: 'stat-dep-autonoma', detId: 'stat-dep-autonoma-detalle' },
          { key: 'SUBVENCIONADA', numId: 'stat-dep-subvencionada', detId: 'stat-dep-subvencionada-detalle' },
          { key: 'PRIVADA', numId: 'stat-dep-privada', detId: 'stat-dep-privada-detalle' }
        ];
        mapaDeps.forEach(({ key, numId, detId }) => {
          const dVal = porDep[key] || { total: 0, docentes: 0, administrativos: 0, obreros: 0 };
          const dDoc = Number(dVal.docentes || 0);
          const dAdm = Number(dVal.administrativos || 0);
          const dObr = Number(dVal.obreros || 0);
          const dTotal = Number(dVal.total !== undefined ? dVal.total : (dDoc + dAdm + dObr));
          const elNum = document.getElementById(numId);
          const elDet = document.getElementById(detId);
          if (elNum) elNum.textContent = dTotal.toLocaleString();
          if (elDet) elDet.textContent = `Doc: ${dDoc.toLocaleString()} · Adm: ${dAdm.toLocaleString()} · Obr: ${dObr.toLocaleString()}`;
        });

        if (discLoading) discLoading.style.display = 'none';
        if (discContent) discContent.style.display = 'flex';
        renderDiscriminacionPersonalCompleta(resumenData, (esVistaMunicipal && mun) ? mun : null);

        // Renderizar Estatus de Matrícula
        let matInfo = datosActivos.matricula || { cargados: 0, pendientes: datosActivos.totalPlanteles || 0 };
        const elMatCargada = document.getElementById('stat-mat-cargada');
        const elMatPendiente = document.getElementById('stat-mat-pendiente');
        const elMatLista = document.getElementById('stat-mat-lista');
        const btnSyncMat = document.getElementById('btn-sync-matricula-mun');

        // Sincronización real con Escudo de Memoria Zero-Cost para Munadmin y Autoridades Estadales
        if (btnSyncMat) {
          btnSyncMat.style.display = 'inline-flex';
          if (!btnSyncMat._hasListener) {
            btnSyncMat._hasListener = true;
            btnSyncMat.addEventListener('click', async (e) => {
              e.preventDefault();
              e.stopPropagation();
              btnSyncMat.disabled = true;
              btnSyncMat.innerHTML = '⏳ Sincronizando...';

              if (esVistaMunicipal && mun) {
                limpiarPlantelesMunCache(mun);
                if (isMunAdmin) currentPlanteles = [];
              } else {
                limpiarMatriculaEstadalCache();
                currentPlanteles = [];
              }

              await loadEstadisticas(true);

              btnSyncMat.innerHTML = '🔄 Sincronizar';
              btnSyncMat.disabled = false;
              showToast('Estatus de matrícula sincronizado con éxito.', 'success');
            });
          }
        }

        if (esVistaMunicipal && mun) {
          let plantelesMun = forzarSync ? null : obtenerPlantelesMunCache(mun);
          if (!forzarSync && !plantelesMun && Array.isArray(currentPlanteles) && currentPlanteles.length > 0) {
            const filt = currentPlanteles.filter(p => {
              if (normalizarMunicipio(p.municipio || '') !== mun) return false;
              if (mun === 'LIBERTADOR' && esPlantaCentralPlantel(p)) return false;
              return true;
            });
            if (filt.length > 0) {
              plantelesMun = filt;
              guardarPlantelesMunCache(mun, plantelesMun);
            }
          }

          if (!plantelesMun) {
            try {
              const variantesMun = getVariantesMunicipio(mun);
              let snapP;
              if (variantesMun.length > 1) {
                snapP = await getDocs(query(collection(db, "planteles"), where("municipio", "in", variantesMun)));
              } else {
                snapP = await getDocs(query(collection(db, "planteles"), where("municipio", "==", mun)));
              }
              plantelesMun = [];
              snapP.forEach(docSnap => {
                const pData = docSnap.data();
                if (mun === 'LIBERTADOR' && (docSnap.id.startsWith('0012') || pData.es_planta || pData.denominacion === 'SEDE ADMINISTRATIVA')) return;
                plantelesMun.push({ id: docSnap.id, ...pData });
              });
              guardarPlantelesMunCache(mun, plantelesMun);
              if (isMunAdmin) currentPlanteles = plantelesMun;
            } catch (errP) {
              console.warn("[Zero-Cost Shield] Error al consultar planteles municipales:", errP);
            }
          }

          if (plantelesMun && plantelesMun.length > 0) {
            const arrCargados = [];
            const arrPendientes = [];
            let totalMatriculaMun = 0;

            plantelesMun.forEach(p => {
              const eponimo = (obtenerEponimoLimpioPlantel(p) || p.codigos?.plantel || p.codigoDEA || p.id || 'Plantel').trim().toUpperCase();
              const { tiene, total } = verificarPlantelTieneMatricula(p);
              if (tiene) {
                arrCargados.push({ nombre: eponimo, total });
                totalMatriculaMun += (total || 0);
              } else {
                arrPendientes.push({ nombre: eponimo });
              }
            });

            arrCargados.sort((a, b) => a.nombre.localeCompare(b.nombre));
            arrPendientes.sort((a, b) => a.nombre.localeCompare(b.nombre));

            matInfo = {
              cargados: arrCargados.length,
              pendientes: arrPendientes.length,
              arrCargados,
              arrPendientes,
              totalEstudiantes: totalMatriculaMun
            };

            renderStatValue(elMatricula, totalMatriculaMun);
          }
        } else if (isEstadalUser) {
          // --- NIVEL ESTADAL: SUPERADMIN Y ZONADMIN (Zero-Cost Shield) ---
          let estCache = forzarSync ? null : obtenerMatriculaEstadalCache();

          // Intento 1: Si ya están cargados los planteles en memoria (0 lecturas)
          if (!forzarSync && !estCache && Array.isArray(currentPlanteles) && currentPlanteles.length > 0) {
            const arrCargados = [];
            let totalMatriculaEst = 0;
            const porMun = JSON.parse(JSON.stringify(datosActivos.matricula?.porMunicipio || {}));

            currentPlanteles.forEach(p => {
              const eponimo = (obtenerEponimoLimpioPlantel(p) || p.codigos?.plantel || p.codigoDEA || p.id || 'Plantel').trim().toUpperCase();
              const munP = (p.municipio || '').trim().toUpperCase();
              const { tiene, total } = verificarPlantelTieneMatricula(p);
              if (tiene) {
                arrCargados.push({ nombre: eponimo, municipio: munP, total });
                totalMatriculaEst += (total || 0);
                if (munP && porMun[munP]) {
                  porMun[munP].cargados = (porMun[munP].cargados || 0) + 1;
                  porMun[munP].pendientes = Math.max(0, (porMun[munP].pendientes || 0) - 1);
                }
              }
            });

            arrCargados.sort((a, b) => a.nombre.localeCompare(b.nombre));
            const totPlanteles = Number(datosActivos.totalPlanteles || 1221);
            estCache = {
              cargados: arrCargados.length,
              pendientes: Math.max(0, totPlanteles - arrCargados.length),
              arrCargados,
              porMunicipio: porMun,
              totalEstudiantes: totalMatriculaEst
            };
            guardarMatriculaEstadalCache(estCache);
          }

          // Intento 2: Si no está en memoria, consultar ÚNICAMENTE los planteles completados (Zero-Cost: solo lee los registros existentes)
          if (!estCache) {
            try {
              let plantelesCargados = [];
              const snapP = await getDocs(query(collection(db, "planteles"), where("datos_completados", "==", true)));
              snapP.forEach(docSnap => {
                plantelesCargados.push({ id: docSnap.id, ...docSnap.data() });
              });

              // Respaldo de seguridad por si hubo registros guardados previamente sin bandera
              if (plantelesCargados.length === 0) {
                const snapM = await getDocs(query(collection(db, "planteles"), where("matricula-total", ">", 0)));
                snapM.forEach(docSnap => {
                  plantelesCargados.push({ id: docSnap.id, ...docSnap.data() });
                });
              }

              const arrCargados = [];
              let totalMatriculaEst = 0;
              const porMun = JSON.parse(JSON.stringify(datosActivos.matricula?.porMunicipio || {}));

              plantelesCargados.forEach(p => {
                const eponimo = (obtenerEponimoLimpioPlantel(p) || p.codigos?.plantel || p.codigoDEA || p.id || 'Plantel').trim().toUpperCase();
                const munP = (p.municipio || '').trim().toUpperCase();
                const { tiene, total } = verificarPlantelTieneMatricula(p);
                if (tiene) {
                  arrCargados.push({ nombre: eponimo, municipio: munP, total });
                  totalMatriculaEst += (total || 0);
                  if (munP && porMun[munP]) {
                    porMun[munP].cargados = (porMun[munP].cargados || 0) + 1;
                    porMun[munP].pendientes = Math.max(0, (porMun[munP].pendientes || 0) - 1);
                  }
                }
              });

              arrCargados.sort((a, b) => a.nombre.localeCompare(b.nombre));
              const totPlanteles = Number(datosActivos.totalPlanteles || 1221);
              estCache = {
                cargados: arrCargados.length,
                pendientes: Math.max(0, totPlanteles - arrCargados.length),
                arrCargados,
                porMunicipio: porMun,
                totalEstudiantes: totalMatriculaEst
              };
              guardarMatriculaEstadalCache(estCache);
            } catch (errP) {
              console.warn("[Zero-Cost Shield] Error al consultar planteles completados a nivel estadal:", errP);
            }
          }

          if (estCache) {
            matInfo = estCache;
            renderStatValue(elMatricula, estCache.totalEstudiantes);

            // Sincronización transparente de ficha resumen en Firestore para Superadmin
            if (userData?.rol === 'superadmin' || userData?.rol === 'admin') {
              try {
                safeUpdateDoc(doc(db, 'estadisticas', 'resumen_global'), {
                  totalMatricula: estCache.totalEstudiantes,
                  'matricula.cargados': estCache.cargados,
                  'matricula.pendientes': estCache.pendientes,
                  'matricula.totalEstudiantes': estCache.totalEstudiantes,
                  'matricula.porMunicipio': estCache.porMunicipio
                }).catch(() => {});
              } catch (eUp) {}
            }
          }
        }

        const esMatriculaEnCalculo = !matInfo || (matInfo.cargados === undefined);

        if (esMatriculaEnCalculo) {
          if (elMatCargada) elMatCargada.innerHTML = '<span style="font-size: 0.95rem; font-weight: 600; color: #64748b;">En cálculo...</span>';
          if (elMatPendiente) elMatPendiente.innerHTML = '<span style="font-size: 0.95rem; font-weight: 600; color: #64748b;">En cálculo...</span>';

          if (elMatLista) {
            elMatLista.innerHTML = `
              <div style="text-align: center; padding: 25px 15px; color: #64748b; font-size: 0.85rem; background: #f8fafc; border-radius: 8px; border: 1px dashed #cbd5e1;">
                <div style="font-size: 1.3rem; margin-bottom: 6px;">⏱️</div>
                <strong style="color: #475569;">Estatus de matrícula en cálculo...</strong>
                <div style="font-size: 0.75rem; color: #94a3b8; margin-top: 4px; line-height: 1.4;">
                  El consolidado de carga escolar se sincronizará al normalizarse las consultas con el servidor.
                </div>
              </div>`;
          }
        } else {
          if (elMatCargada) elMatCargada.textContent = Number(matInfo.cargados).toLocaleString();
          if (elMatPendiente) elMatPendiente.textContent = Number(matInfo.pendientes).toLocaleString();

          if (elMatLista) {
            let htmlLista = '';
            if (esVistaMunicipal) {
              const arrP = matInfo.arrPendientes || [];
              const arrC = matInfo.arrCargados || [];

              htmlLista = `
                <div style="display: flex; gap: 4px; margin-bottom: 8px; border-bottom: 1px solid #f1f5f9; padding-bottom: 6px;">
                  <button type="button" class="btn-filtro-mat-tab active" data-filtro="todos" style="flex: 1; padding: 3px 6px; font-size: 0.72rem; border-radius: 4px; border: 1px solid #3b82f6; background: #3b82f6; color: white; cursor: pointer; font-weight: 600;">Todos (${arrC.length + arrP.length})</button>
                  <button type="button" class="btn-filtro-mat-tab" data-filtro="pendientes" style="flex: 1; padding: 3px 6px; font-size: 0.72rem; border-radius: 4px; border: 1px solid #cbd5e1; background: #fff; color: #dc2626; cursor: pointer; font-weight: 600;">Pendientes (${arrP.length})</button>
                  <button type="button" class="btn-filtro-mat-tab" data-filtro="cargados" style="flex: 1; padding: 3px 6px; font-size: 0.72rem; border-radius: 4px; border: 1px solid #cbd5e1; background: #fff; color: #16a34a; cursor: pointer; font-weight: 600;">Cargados (${arrC.length})</button>
                </div>
                <div id="stat-mat-items-container">
              `;

              arrP.forEach(item => {
                const nombre = typeof item === 'object' ? item.nombre : item;
                htmlLista += `
                  <div class="item-mat-row item-mat-pendiente" style="padding: 5px 4px; border-bottom: 1px solid #f8fafc; color: #dc2626; display: flex; justify-content: space-between; align-items: center; font-size: 0.78rem;" title="${nombre}">
                    <span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 78%;">🔴 ${nombre}</span>
                    <span style="font-size: 0.68rem; color: #ef4444; font-weight: 600; background: #fef2f2; padding: 1px 6px; border-radius: 4px; border: 1px solid #fecaca; white-space: nowrap;">Pendiente</span>
                  </div>`;
              });

              arrC.forEach(item => {
                const nombre = typeof item === 'object' ? item.nombre : item;
                const totalText = (typeof item === 'object' && item.total > 0) ? `${item.total} est.` : 'Cargado';
                htmlLista += `
                  <div class="item-mat-row item-mat-cargado" style="padding: 5px 4px; border-bottom: 1px solid #f8fafc; color: #15803d; display: flex; justify-content: space-between; align-items: center; font-size: 0.78rem;" title="${nombre}">
                    <span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 78%;">✅ ${nombre}</span>
                    <span style="font-size: 0.68rem; color: #16a34a; font-weight: 600; background: #f0fdf4; padding: 1px 6px; border-radius: 4px; border: 1px solid #bbf7d0; white-space: nowrap;">${totalText}</span>
                  </div>`;
              });

              htmlLista += `</div>`;
              elMatLista.innerHTML = htmlLista;

              // Manejador de clics para los botones de filtro municipal
              const btnFiltros = elMatLista.querySelectorAll('.btn-filtro-mat-tab');
              btnFiltros.forEach(b => {
                b.addEventListener('click', (ev) => {
                  ev.preventDefault();
                  btnFiltros.forEach(x => {
                    x.style.background = '#fff';
                    x.style.color = x.dataset.filtro === 'pendientes' ? '#dc2626' : (x.dataset.filtro === 'cargados' ? '#16a34a' : '#64748b');
                    x.style.borderColor = '#cbd5e1';
                  });
                  b.style.background = b.dataset.filtro === 'pendientes' ? '#ef4444' : (b.dataset.filtro === 'cargados' ? '#16a34a' : '#3b82f6');
                  b.style.color = '#fff';
                  b.style.borderColor = 'transparent';

                  const filtro = b.dataset.filtro;
                  const filasPend = elMatLista.querySelectorAll('.item-mat-pendiente');
                  const filasCarg = elMatLista.querySelectorAll('.item-mat-cargado');

                  if (filtro === 'todos') {
                    filasPend.forEach(r => r.style.display = 'flex');
                    filasCarg.forEach(r => r.style.display = 'flex');
                  } else if (filtro === 'pendientes') {
                    filasPend.forEach(r => r.style.display = 'flex');
                    filasCarg.forEach(r => r.style.display = 'none');
                  } else if (filtro === 'cargados') {
                    filasPend.forEach(r => r.style.display = 'none');
                    filasCarg.forEach(r => r.style.display = 'flex');
                  }
                });
              });
            } else if (isEstadalUser) {
              const arrC = matInfo.arrCargados || [];
              const munMap = matInfo.porMunicipio || {};
              const munKeys = Object.keys(munMap).sort();

              htmlLista = `
                <div style="display: flex; gap: 4px; margin-bottom: 8px; border-bottom: 1px solid #f1f5f9; padding-bottom: 6px;">
                  <button type="button" class="btn-filtro-mat-tab active" data-filtro="cargados" style="flex: 1; padding: 3px 6px; font-size: 0.72rem; border-radius: 4px; border: 1px solid #16a34a; background: #16a34a; color: white; cursor: pointer; font-weight: 600;">Planteles Cargados (${arrC.length})</button>
                  <button type="button" class="btn-filtro-mat-tab" data-filtro="municipios" style="flex: 1; padding: 3px 6px; font-size: 0.72rem; border-radius: 4px; border: 1px solid #cbd5e1; background: #fff; color: #64748b; cursor: pointer; font-weight: 600;">Por Municipios (${munKeys.length})</button>
                </div>
                <div id="stat-mat-items-cargados">
              `;

              if (arrC.length === 0) {
                htmlLista += `<div style="text-align: center; padding: 25px 15px; color: #64748b; font-size: 0.85rem;">No hay planteles con matrícula registrada aún en el estado.</div>`;
              } else {
                arrC.forEach(item => {
                  const munBadge = item.municipio ? ` <small style="color: #64748b; font-size: 0.7rem; font-weight: normal;">(${item.municipio})</small>` : '';
                  const totalText = (item.total > 0) ? `${item.total} est.` : 'Cargado';
                  htmlLista += `
                    <div class="item-mat-row item-mat-cargado" style="padding: 5px 4px; border-bottom: 1px solid #f8fafc; color: #15803d; display: flex; justify-content: space-between; align-items: center; font-size: 0.78rem;" title="${item.nombre}">
                      <span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 78%;">✅ ${item.nombre}${munBadge}</span>
                      <span style="font-size: 0.68rem; color: #16a34a; font-weight: 600; background: #f0fdf4; padding: 1px 6px; border-radius: 4px; border: 1px solid #bbf7d0; white-space: nowrap;">${totalText}</span>
                    </div>`;
                });
              }
              htmlLista += `</div><div id="stat-mat-items-municipios" style="display: none;">`;

              munKeys.forEach(m => {
                const c = munMap[m];
                let icon = '🔴';
                if (c.cargados > 0 && c.pendientes === 0) icon = '✅';
                else if (c.cargados > 0 && c.pendientes > 0) icon = '🟡';
                htmlLista += '<div style="padding: 6px 4px; border-bottom: 1px solid #f1f5f9; color: #334155; font-size: 0.78rem; display: flex; justify-content: space-between; align-items: center;" title="' + m + '"><span>' + icon + ' <strong>' + m + '</strong></span><span style="font-size: 0.72rem; color: #64748b;"><strong>' + c.cargados + '</strong> cargados / <strong>' + c.pendientes + '</strong> pend.</span></div>';
              });
              htmlLista += `</div>`;
              elMatLista.innerHTML = htmlLista;

              // Manejador de clics para los botones de filtro estadal
              const btnFiltrosEst = elMatLista.querySelectorAll('.btn-filtro-mat-tab');
              const contCarg = document.getElementById('stat-mat-items-cargados');
              const contMun = document.getElementById('stat-mat-items-municipios');
              btnFiltrosEst.forEach(b => {
                b.addEventListener('click', (ev) => {
                  ev.preventDefault();
                  btnFiltrosEst.forEach(x => {
                    x.style.background = '#fff';
                    x.style.color = '#64748b';
                    x.style.borderColor = '#cbd5e1';
                  });
                  b.style.background = b.dataset.filtro === 'cargados' ? '#16a34a' : '#3b82f6';
                  b.style.color = '#fff';
                  b.style.borderColor = 'transparent';

                  if (b.dataset.filtro === 'cargados') {
                    if (contCarg) contCarg.style.display = 'block';
                    if (contMun) contMun.style.display = 'none';
                  } else {
                    if (contCarg) contCarg.style.display = 'none';
                    if (contMun) contMun.style.display = 'block';
                  }
                });
              });
            } else {
              const munMap = matInfo.porMunicipio || {};
              const munKeys = Object.keys(munMap).sort();
              munKeys.forEach(m => {
                const c = munMap[m];
                let icon = '🔴';
                if (c.cargados > 0 && c.pendientes === 0) icon = '✅';
                else if (c.cargados > 0 && c.pendientes > 0) icon = '🟡';
                htmlLista += '<div style="padding: 6px 0; border-bottom: 1px solid #f1f5f9; color: #334155; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="' + m + '">' + icon + ' <strong>' + m + '</strong>: ' + c.cargados + ' Cargados, ' + c.pendientes + ' Pendientes</div>';
              });
              elMatLista.innerHTML = htmlLista;
            }
          }
        }
        if (matLoading) matLoading.style.display = 'none';
        if (matContent) matContent.style.display = 'flex';
        renderEstatusMatriculaCompleto(resumenData, (esVistaMunicipal && mun) ? mun : null);
        renderSolvenciaCompleta(resumenData, (esVistaMunicipal && mun) ? mun : null);

        // Renderizar Situación Laboral
        if (containerSit) {
          containerSit.innerHTML = '';
          const sitMap = datosActivos.situacion_laboral || {};
          const sitArr = Object.entries(sitMap).sort((a,b) => b[1] - a[1]);
          const lblSitAmbito = document.getElementById('lbl-situacion-laboral-ambito');
          if (lblSitAmbito) {
            lblSitAmbito.textContent = (esVistaMunicipal && mun)
              ? `Distribución del personal del municipio ${mun} según condición administrativa activa.`
              : 'Distribución consolidada de los 26.215 funcionarios del estado Mérida según condición administrativa activa.';
          }
          if (sitArr.length === 0) {
            containerSit.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; color: #94a3b8; font-size: 0.9rem; padding: 25px;">Sin registros de situación laboral.</div>';
          } else {
            for (const [s, count] of sitArr) {
              const item = document.createElement('div');
              item.style.cssText = 'background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 14px; display: flex; justify-content: space-between; align-items: center; transition: all 0.2s ease;';
              item.innerHTML = `
                <span style="color: #334155; font-size: 0.82rem; font-weight: 600; line-height: 1.25;">${s}</span>
                <span style="font-weight: 800; color: #1e293b; font-size: 0.95rem; background: #ffffff; padding: 3px 8px; border-radius: 6px; border: 1px solid #cbd5e1; margin-left: 8px; white-space: nowrap;">
                  ${Number(count).toLocaleString()}
                </span>
              `;
              containerSit.appendChild(item);
            }
          }
        }

        // Modificar Encabezado dinámicamente
        const thPlantel = document.getElementById('th-jubilables-col1') || document.querySelector('#panel-jubilables-personal table th');
        if (thPlantel) {
          thPlantel.textContent = esVistaMunicipal ? 'Plantel (DEA)' : 'Municipio';
        }

        // Renderizar Personal por Jubilarse
        if (tbodyJub) {
          tbodyJub.innerHTML = '';
          let jubList = [];
          if (esVistaMunicipal) {
            jubList = datosActivos.jubilables || [];
          } else {
            jubList = (datosActivos.jubilables?.porMunicipio) || [];
          }

          const badgeTotJub = document.getElementById('badge-total-jubilables');
          const lblJubAmbito = document.getElementById('lbl-jubilables-ambito');
          const totJubCount = esVistaMunicipal
            ? (Array.isArray(jubList) ? jubList.reduce((acc, item) => acc + (Number(item.count) || 0), 0) : 0)
            : Number(datosActivos.jubilables?.total || (Array.isArray(jubList) ? jubList.reduce((acc, item) => acc + (Number(item.count) || 0), 0) : 0));

          if (badgeTotJub) {
            badgeTotJub.textContent = `Total: ${totJubCount.toLocaleString()} por jubilarse`;
          }
          if (lblJubAmbito) {
            lblJubAmbito.textContent = esVistaMunicipal
              ? `Personal del municipio ${mun} con 25 años o más de servicio acumulados a Marzo.`
              : 'Consolidado estadal de personal con 25 años o más de servicio acumulados a Marzo.';
          }

          if (!jubList || jubList.length === 0) {
            tbodyJub.innerHTML = '<tr><td colspan="2" style="text-align: center; padding: 20px; color: #94a3b8;">No hay personal por jubilarse proyectado.</td></tr>';
          } else {
            jubList.forEach(item => {
              const nombre = item.nombre || item.clave;
              const subtitle = (esVistaMunicipal && item.clave && item.clave !== item.nombre) ? '<br><span style="color:#64748b; font-size: 0.75rem; font-family: monospace;">DEA: ' + item.clave + '</span>' : '';
              tbodyJub.innerHTML += '<tr>' +
                '<td style="padding: 10px 14px; border-bottom: 1px solid #e2e8f0; color: #334155; font-size: 0.85rem;"><strong>' + nombre + '</strong>' + subtitle + '</td>' +
                '<td style="padding: 10px 14px; border-bottom: 1px solid #e2e8f0; color: #0f172a; text-align: center; font-weight: 700; font-size: 0.95rem;">' + Number(item.count || 0).toLocaleString() + '</td>' +
              '</tr>';
            });
          }
        }
      } else {
        if (extCont) extCont.style.display = 'none';
      }

    } catch(err) {
      console.error("Error cargando estadísticas", err);
    }
  }

  // --- LÓGICA DE VALIDACIÓN DE USUARIOS (ZERO-COST SHIELD) ---
  const tbodyUsuarios = document.getElementById('tbody-usuarios');
  const filterEstado = document.getElementById('filter-estado');
  const filterRolUsuario = document.getElementById('filter-rol-usuario');
  const filterMunicipioUsuario = document.getElementById('filter-municipio-usuario');
  const inpBuscarUsuario = document.getElementById('inp-buscar-usuario');
  const btnLimpiarBuscarUsuario = document.getElementById('btn-limpiar-buscar-usuario');
  const btnRefrescarUsuarios = document.getElementById('btn-refrescar-usuarios');
  let usuariosLocales = []; // Cache local para filtrar en memoria
  let _usuariosCargados = false;

  if (btnRefrescarUsuarios && !btnRefrescarUsuarios._hasListener) {
    btnRefrescarUsuarios._hasListener = true;
    btnRefrescarUsuarios.addEventListener('click', async () => {
      btnRefrescarUsuarios.disabled = true;
      btnRefrescarUsuarios.innerHTML = '🔄 Consultando...';
      if (typeof showToast === 'function') showToast("Actualizando lista de usuarios...", "info", 2000);
      await loadUsuariosList(true);
      btnRefrescarUsuarios.disabled = false;
      btnRefrescarUsuarios.innerHTML = '🔄 Refrescar';
      if (typeof showToast === 'function') showToast("Lista de usuarios actualizada con éxito.", "success", 2500);
    });
  }

  configurarInterfazPorRol();
  loadUsuariosList();
  loadEstadisticas();

  async function loadUsuariosList(forzar = false) {
    if (!tbodyUsuarios) return;

    // Escudo Zero-Cost: si ya está en memoria y no se forzó refresco, renderizar directamente sin consumir lecturas
    if (!forzar && _usuariosCargados && Array.isArray(usuariosLocales) && usuariosLocales.length > 0) {
      renderUsuariosList();
      return;
    }

    tbodyUsuarios.innerHTML = '<tr><td colspan="4" style="padding: 30px; text-align: center; color: var(--text-muted);">Cargando usuarios...</td></tr>';
    
    try {
      const isMun = (userData?.rol === 'munadmin');
      const isZon = (userData?.rol === 'zonadmin');
      const userMunNorm = isMun 
        ? normalizarMunicipio(userData?.jerarquia?.municipio || userData?.municipio || '') 
        : null;

      let q;
      if (isMun && userMunNorm) {
        // Zero-Cost Shield: el coordinador municipal SOLO consulta a los directores de su propio municipio
        const variantesMun = getVariantesMunicipio(userMunNorm);
        if (variantesMun.length > 1) {
          q = query(collection(db, 'usuarios'), where('rol', '==', 'plaadmin'), where('jerarquia.municipio', 'in', variantesMun));
        } else {
          q = query(collection(db, 'usuarios'), where('rol', '==', 'plaadmin'), where('jerarquia.municipio', '==', userMunNorm));
        }
      } else if (isZon) {
        // zonadmin consulta coordinadores municipales, directores y jefes de división (plantadmin)
        q = query(collection(db, 'usuarios'), where('rol', 'in', ['munadmin', 'plaadmin', 'plantadmin']));
      } else {
        // superadmin consulta colección
        q = collection(db, 'usuarios');
      }

      const snap = await getDocs(q);
      usuariosLocales = [];
      snap.forEach(doc => {
        const u = doc.data();
        u.uid = doc.id;
        
        // Ocultar al propio usuario de su lista para evitar auto-eliminación
        if (u.uid === userData.uid) return;
        
        // RBAC Filter de seguridad adicional en cliente
        if (isMun) {
          const uMun = normalizarMunicipio(u.jerarquia?.municipio || u.municipio || '');
          if (u.rol !== 'plaadmin' || uMun !== userMunNorm) return;
        } else if (isZon) {
          if (u.rol !== 'munadmin' && u.rol !== 'plaadmin' && u.rol !== 'plantadmin') return;
        }

        // Evitar que un superadmin se borre a sí mismo accidentalmente o a otros admins
        if (u.rol !== 'admin' && u.rol !== 'superadmin') {
          usuariosLocales.push(u);
        }
      });
      
      _usuariosCargados = true;
      renderUsuariosList();

      const elStatUsuarios = document.getElementById('stat-usuarios');
      if (elStatUsuarios) {
        const countUsuarios = (userData.rol === 'zonadmin')
          ? usuariosLocales.filter(x => x.rol === 'munadmin').length
          : usuariosLocales.length;
        renderStatValue(elStatUsuarios, countUsuarios);
      }
    } catch (err) {
      console.error("Error cargando lista de usuarios:", err);
      if (tbodyUsuarios) tbodyUsuarios.innerHTML = '<tr><td colspan="4" style="padding: 30px; text-align: center; color: var(--danger);">Error cargando usuarios.</td></tr>';
    }
  }

  
  // --- CUSTOM CONFIRM DIALOG ---
  function showConfirm(title, text, type = 'danger') {
    return new Promise((resolve) => {
      const modal = document.getElementById('modal-confirm');
      const titleEl = document.getElementById('confirm-title');
      const textEl = document.getElementById('confirm-text');
      const iconEl = document.getElementById('confirm-icon');
      const btnOk = document.getElementById('btn-confirm-ok');
      const btnCancel = document.getElementById('btn-confirm-cancel');
      
      titleEl.textContent = title;
      textEl.textContent = text;
      
      if (type === 'success') {
        iconEl.textContent = '\u2705';
        btnOk.style.background = 'var(--success)';
      } else {
        iconEl.textContent = '\u26A0\uFE0F';
        btnOk.style.background = 'var(--danger)';
      }
      
      modal.style.display = 'flex';
      
      const cleanup = () => {
        btnOk.onclick = null;
        btnCancel.onclick = null;
        modal.style.display = 'none';
      };
      
      btnOk.onclick = () => { cleanup(); resolve(true); };
      btnCancel.onclick = () => { cleanup(); resolve(false); };
    });
  }
  
  
  function showPromptDual(title, text, defaultKey = '', defaultVal = '') {
    return new Promise((resolve) => {
      const modal = document.getElementById('modal-prompt-dual');
      const titleEl = document.getElementById('prompt-dual-title');
      const textEl = document.getElementById('prompt-dual-text');
      const keyEl = document.getElementById('prompt-dual-key');
      const valEl = document.getElementById('prompt-dual-val');
      const btnOk = document.getElementById('btn-prompt-dual-ok');
      const btnCancel = document.getElementById('btn-prompt-dual-cancel');
      
      titleEl.textContent = title;
      textEl.textContent = text;
      keyEl.value = defaultKey;
      valEl.value = defaultVal;
      
      modal.style.display = 'flex';
      keyEl.focus();
      
      const cleanup = () => {
        btnOk.onclick = null;
        btnCancel.onclick = null;
        modal.style.display = 'none';
      };
      
      btnOk.onclick = () => { cleanup(); resolve({ key: keyEl.value, val: valEl.value }); };
      btnCancel.onclick = () => { cleanup(); resolve(null); };
    });
  }

  function showPrompt(title, text, defaultValue = '') {
    return new Promise((resolve) => {
      const modal = document.getElementById('modal-prompt');
      const titleEl = document.getElementById('prompt-title');
      const textEl = document.getElementById('prompt-text');
      const inputEl = document.getElementById('prompt-input');
      const btnOk = document.getElementById('btn-prompt-ok');
      const btnCancel = document.getElementById('btn-prompt-cancel');
      
      titleEl.textContent = title;
      textEl.textContent = text;
      inputEl.value = defaultValue;
      
      modal.style.display = 'flex';
      inputEl.focus();
      
      const cleanup = () => {
        btnOk.onclick = null;
        btnCancel.onclick = null;
        modal.style.display = 'none';
      };
      
      btnOk.onclick = () => { cleanup(); resolve(inputEl.value); };
      btnCancel.onclick = () => { cleanup(); resolve(null); };
      
      // Also allow Enter key
      inputEl.onkeydown = (e) => {
         if (e.key === 'Enter') {
             cleanup(); resolve(inputEl.value);
         }
      };
    });
  }

  function renderUsuariosList() {
    if (!tbodyUsuarios) return;
    
    const filtro = filterEstado ? filterEstado.value : 'TODOS'; // "TODOS", "PENDIENTE", "APROBADO"
    const containerFilterRol = document.getElementById('container-filter-rol-usuario');
    const filtroRol = (filterRolUsuario && containerFilterRol && containerFilterRol.style.display !== 'none') ? filterRolUsuario.value : 'TODOS';
    const containerFilterMun = document.getElementById('container-filter-municipio-usuario');
    const filtroMun = (filterMunicipioUsuario && containerFilterMun && containerFilterMun.style.display !== 'none') ? filterMunicipioUsuario.value : 'TODOS';
    const searchTerm = (inpBuscarUsuario ? inpBuscarUsuario.value : '').trim().toLowerCase();

    let filtrados = usuariosLocales.filter(u => {
      // 1. Normalización de campos del usuario para búsqueda integral multi-criterio
      const nom = String(u.nombre || u['nombre-apellido'] || u.nombres || u.displayName || '').toLowerCase().trim();
      const email = String(u.email || u.correo || u.correo_electronico || u['correo-electronico'] || u.user_email || '').toLowerCase().trim();
      const ciRaw = String(u.cedula || u.ci || u.documento || u['cedula-identidad'] || '').toLowerCase().trim();
      const ciDigits = ciRaw.replace(/\D/g, '');
      const searchDigits = searchTerm.replace(/\D/g, '');

      const dea = String(
        u.jerarquia?.plantel_codigo || 
        u.codigo_plantel || 
        u.plantel_codigo || 
        u.dea || 
        u.codigoPlantel || 
        u.codigoDEA || ''
      ).toLowerCase().trim();

      const mun = String(u.jerarquia?.municipio || u.municipio || '').toLowerCase().trim();

      // 2. Coincidencia con el Buscador Integral (Correo, Nombre, Cédula, DEA, Municipio)
      if (searchTerm) {
        const matchNombre = nom.includes(searchTerm);
        const matchEmail = email.includes(searchTerm);
        const matchDea = dea.includes(searchTerm);
        const matchMun = mun.includes(searchTerm);
        const matchCi = ciRaw.includes(searchTerm) || (searchDigits.length >= 3 && ciDigits.includes(searchDigits));

        const matchCriterio = matchNombre || matchEmail || matchDea || matchCi || matchMun;
        if (!matchCriterio) return false;

        // Búsqueda directa por identidad: Si coincide con correo o cédula completa, priorizar y mostrar directamente
        if (matchEmail || (searchDigits.length >= 6 && ciDigits.includes(searchDigits))) {
          return true;
        }
      }

      // 3. Filtro por Rol
      const matchRol = (filtroRol === 'TODOS') ? true : (u.rol === filtroRol);
      if (!matchRol) return false;

      // 4. Filtro por Estado de Aprobación
      const matchEstado = (filtro === 'TODOS') ? true : (u.estado_aprobacion === filtro);
      if (!matchEstado) return false;

      // 5. Filtro por Municipio
      if (filtroMun !== 'TODOS') {
        let uMun = u.jerarquia?.municipio || u.municipio || '';
        if (!uMun && u.rol === 'plaadmin') {
          const codPlantel = u.jerarquia?.plantel_codigo || u.codigo_plantel || u.plantel_codigo || '';
          if (codPlantel) {
            const todosPlanteles = obtenerPlantelesEstadalCache();
            if (Array.isArray(todosPlanteles)) {
              const pFound = todosPlanteles.find(p => p.id === codPlantel || p.codigo === codPlantel || p.codigos?.plantel === codPlantel);
              if (pFound) uMun = pFound.municipio || '';
            }
          }
        }
        const uMunNorm = normalizarMunicipio(uMun);
        const fMunNorm = normalizarMunicipio(filtroMun);
        if (uMunNorm !== fMunNorm) return false;
      }

      return true;
    });

    if (filtrados.length === 0) {
      let msg = 'No se encontraron usuarios';
      if (searchTerm && filtroMun !== 'TODOS') {
        msg = `No se encontraron usuarios coincidentes con "${searchTerm.replace(/</g, '&lt;')}" en el municipio ${filtroMun}`;
      } else if (searchTerm) {
        msg = `No se encontraron usuarios coincidentes con "${searchTerm.replace(/</g, '&lt;')}"`;
      } else if (filtroMun !== 'TODOS') {
        msg = `No hay usuarios registrados en el municipio ${filtroMun}`;
      }
      tbodyUsuarios.innerHTML = `<tr><td colspan="4" style="padding: 30px; text-align: center; color: var(--text-muted);">${msg}</td></tr>`;
      return;
    }

    // Orden de discriminación solicitado:
    // Para superadmin: 1. zonadmin, 2. munadmin, 3. plaadmin
    // Para zonadmin: solo munadmin (ya restringido en loadUsuariosList)
    const rolOrder = {
      'zonadmin': 1,
      'plantadmin': 2,
      'munadmin': 3,
      'plaadmin': 4
    };

    filtrados.sort((a, b) => {
      const ordA = rolOrder[a.rol] || 99;
      const ordB = rolOrder[b.rol] || 99;
      if (ordA !== ordB) return ordA - ordB;

      // Orden secundario: por municipio y luego por nombre
      const munA = (a.jerarquia?.municipio || '').toUpperCase();
      const munB = (b.jerarquia?.municipio || '').toUpperCase();
      if (munA !== munB) return munA.localeCompare(munB);

      const nomA = (a.nombre || '').toUpperCase();
      const nomB = (b.nombre || '').toUpperCase();
      return nomA.localeCompare(nomB);
    });

    const isSuperOrZon = (userData.rol === 'superadmin' || userData.rol === 'admin' || userData.rol === 'zonadmin');
    
    const roleHeaderConfig = {
      'zonadmin': {
        title: '🏛️ Coordinadores Zonales',
        tag: 'ZONADMIN',
        desc: 'Nivel Estadal',
        bg: 'linear-gradient(90deg, #ede9fe 0%, #f8fafc 100%)',
        border: '#c4b5fd',
        color: '#6d28d9'
      },
      'plantadmin': {
        title: '🏛️ Jefes de División / Planta Central (Zona Educativa)',
        tag: 'PLANTADMIN',
        desc: 'Nivel Central / Sede Administrativa',
        bg: 'linear-gradient(90deg, #f3e8ff 0%, #f8fafc 100%)',
        border: '#d8b4fe',
        color: '#7e22ce'
      },
      'munadmin': {
        title: '🏢 Coordinadores Municipales',
        tag: 'MUNADMIN',
        desc: 'Nivel Municipal',
        bg: 'linear-gradient(90deg, #e0f2fe 0%, #f8fafc 100%)',
        border: '#7dd3fc',
        color: '#0369a1'
      },
      'plaadmin': {
        title: '🏫 Directores de Plantel',
        tag: 'PLAADMIN',
        desc: 'Nivel Institucional / Plantel',
        bg: 'linear-gradient(90deg, #dcfce7 0%, #f8fafc 100%)',
        border: '#86efac',
        color: '#15803d'
      }
    };

    let lastRolHeader = null;
    let rowsHtml = '';

    filtrados.forEach(u => {
      // Inyección de separador de sección discriminado para superadmin y zonadmin
      if (isSuperOrZon && u.rol !== lastRolHeader) {
        lastRolHeader = u.rol;
        const cfg = roleHeaderConfig[u.rol] || {
          title: `👤 Usuarios (${(u.rol || 'OTROS').toUpperCase()})`,
          tag: (u.rol || 'OTROS').toUpperCase(),
          desc: 'Personal',
          bg: '#f1f5f9',
          border: '#cbd5e1',
          color: '#475569'
        };
        const countRol = filtrados.filter(x => x.rol === u.rol).length;

        rowsHtml += `
          <tr class="role-section-header" style="background: ${cfg.bg}; border-top: 2px solid ${cfg.border}; border-bottom: 1px solid ${cfg.border};">
            <td colspan="4" style="padding: 10px 20px;">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <div style="display: flex; align-items: center; gap: 8px;">
                  <strong style="color: ${cfg.color}; font-size: 0.88rem; letter-spacing: 0.5px; text-transform: uppercase;">${cfg.title}</strong>
                  <span style="font-size: 0.78rem; color: #64748b; font-weight: 500;">(${cfg.desc})</span>
                </div>
                <span style="background: white; border: 1px solid ${cfg.border}; color: ${cfg.color}; font-weight: 700; font-size: 0.75rem; padding: 2px 10px; border-radius: 12px; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">
                  ${countRol} ${countRol === 1 ? 'registrado' : 'registrados'}
                </span>
              </div>
            </td>
          </tr>
        `;
      }

      // Determinar ubicación enriquecida
      let ubicacion = 'N/A';
      if (u.jerarquia) {
        if (u.rol === 'plaadmin') {
          const codDea = u.jerarquia.plantel_codigo || u.codigo_plantel || 'S/D';
          const munPla = u.jerarquia.municipio || u.municipio || '';
          ubicacion = `Plantel: ${codDea}${munPla ? ' • ' + munPla : ''}`;
        } else if (u.rol === 'plantadmin') {
          const codDep = u.jerarquia.plantel_codigo || '001200330';
          const nomDep = u.jerarquia.plantel_nombre || 'Sede Administrativa Central';
          ubicacion = `🏛️ ${nomDep} (${codDep})`;
        } else if (u.jerarquia.municipio) {
          ubicacion = `Municipio: ${u.jerarquia.municipio}`;
        } else {
          ubicacion = `Estado: ${u.jerarquia.estado || 'MERIDA'}`;
        }
      }

      const isAprobado = u.estado_aprobacion === 'APROBADO';

      // Badge visual distintivo de rol
      let roleBadgeHtml = '';
      if (u.rol === 'zonadmin') {
        roleBadgeHtml = `<span style="display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 6px; font-size: 0.75rem; font-weight: 700; background: #ede9fe; color: #6d28d9; border: 1px solid #ddd6fe;">🏛️ ZONADMIN</span>`;
      } else if (u.rol === 'plantadmin') {
        roleBadgeHtml = `<span style="display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 6px; font-size: 0.75rem; font-weight: 700; background: #f3e8ff; color: #7e22ce; border: 1px solid #d8b4fe;">🏛️ PLANTADMIN</span>`;
      } else if (u.rol === 'munadmin') {
        roleBadgeHtml = `<span style="display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 6px; font-size: 0.75rem; font-weight: 700; background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd;">🏢 MUNADMIN</span>`;
      } else if (u.rol === 'plaadmin') {
        roleBadgeHtml = `<span style="display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 6px; font-size: 0.75rem; font-weight: 700; background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0;">🏫 PLAADMIN</span>`;
      } else {
        roleBadgeHtml = `<span style="display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 6px; font-size: 0.75rem; font-weight: 700; background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1;">👤 ${(u.rol || 'USUARIO').toUpperCase()}</span>`;
      }

      rowsHtml += `
        <tr style="border-bottom: 1px solid var(--glass-border); transition: background 0.2s;">
          <td style="padding: 15px 20px;">
            <div style="font-weight: 600; color: var(--text-main);">${u.nombre || 'Sin nombre'}</div>
            <div style="font-size: 0.8rem; color: var(--text-muted);">${u.email || u.correo || 'Sin correo'} <br> C.I: ${u.cedula || u.ci || 'S/C'}</div>
          </td>
          <td style="padding: 15px 20px;">
            <div>${roleBadgeHtml}</div>
            <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 3px;">${ubicacion}</div>
            ${(u.rol === 'munadmin' && !isAprobado && usuariosLocales.some(x => x.uid !== u.uid && x.rol === 'munadmin' && x.estado_aprobacion === 'APROBADO' && normalizarMunicipio(x.jerarquia?.municipio || x.municipio || '') === normalizarMunicipio(u.jerarquia?.municipio || u.municipio || ''))) 
              ? `<div style="font-size: 0.73rem; color: #b45309; font-weight: 600; margin-top: 4px; display: inline-flex; align-items: center; gap: 4px; background: #fffbeb; padding: 2px 6px; border-radius: 4px; border: 1px solid #fde68a;">⚠️ Municipio ya tiene coordinador activo</div>` 
              : ''}
            ${(u.rol === 'plantadmin' && !isAprobado && (u.jerarquia?.plantel_codigo) && usuariosLocales.some(x => x.uid !== u.uid && x.rol === 'plantadmin' && x.estado_aprobacion === 'APROBADO' && (x.jerarquia?.plantel_codigo || '').trim().toUpperCase() === (u.jerarquia?.plantel_codigo || '').trim().toUpperCase())) 
              ? `<div style="font-size: 0.73rem; color: #b45309; font-weight: 600; margin-top: 4px; display: inline-flex; align-items: center; gap: 4px; background: #fffbeb; padding: 2px 6px; border-radius: 4px; border: 1px solid #fde68a;">⚠️ Dependencia ya tiene jefe activo</div>` 
              : ''}
            ${(u.rol === 'plaadmin' && !isAprobado && (u.jerarquia?.plantel_codigo) && usuariosLocales.some(x => x.uid !== u.uid && x.rol === 'plaadmin' && x.estado_aprobacion === 'APROBADO' && (x.jerarquia?.plantel_codigo || '').trim().toUpperCase() === (u.jerarquia?.plantel_codigo || '').trim().toUpperCase())) 
              ? `<div style="font-size: 0.73rem; color: #b45309; font-weight: 600; margin-top: 4px; display: inline-flex; align-items: center; gap: 4px; background: #fffbeb; padding: 2px 6px; border-radius: 4px; border: 1px solid #fde68a;">⚠️ Plantel ya tiene director activo</div>` 
              : ''}
            ${(u.rol === 'plaadmin' && isAprobado && (u.jerarquia?.plantel_codigo) && usuariosLocales.some(x => x.uid !== u.uid && x.rol === 'plaadmin' && x.estado_aprobacion === 'APROBADO' && (x.jerarquia?.plantel_codigo || '').trim().toUpperCase() === (u.jerarquia?.plantel_codigo || '').trim().toUpperCase())) 
              ? `<div style="font-size: 0.73rem; color: #dc2626; font-weight: 600; margin-top: 4px; display: inline-flex; align-items: center; gap: 4px; background: #fef2f2; padding: 2px 6px; border-radius: 4px; border: 1px solid #fecaca;">⚠️ Cuenta duplicada para el mismo DEA</div>` 
              : ''}
            ${u.rol === 'zonadmin' ? `<div style="font-size: 0.75rem; color: #16a34a; font-weight: 500; margin-top: 3px;">🔑 ${u.permisos ? Object.entries(u.permisos).filter(([k, v]) => v === true && k !== 'listas' && k !== 'ultima_modificacion').length + ' competencias autorizadas' : 'Acceso Estándar'}</div>` : ''}
          </td>
          <td style="padding: 15px 20px;">
            <span style="padding: 5px 10px; border-radius: 20px; font-size: 0.75rem; font-weight: bold; 
              background: ${isAprobado ? '#dcfce7' : '#fef3c7'}; 
              color: ${isAprobado ? '#166534' : '#b45309'};">
              ${u.estado_aprobacion || 'DESCONOCIDO'}
            </span>
          </td>
          <td style="padding: 15px 20px; text-align: right; display: flex; gap: 8px; justify-content: flex-end; align-items: center; flex-wrap: wrap;">
            ${(isSuperOrZon && u.rol !== 'superadmin' && u.rol !== 'admin') ? `<button class="btn-editar-rol btn-secondary" data-uid="${u.uid}" style="width: auto; padding: 6px 12px; font-size: 0.82rem; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; font-weight: 600; border-color: #6366f1; color: #4f46e5;" title="Modificar nombre, rol o adscripción institucional">✏️ Rol / Datos</button>` : ''}
            ${(u.rol === 'zonadmin' && (userData.rol === 'superadmin' || userData.rol === 'admin')) ? `<button class="btn-competencias" data-uid="${u.uid}" style="width: auto; padding: 6px 12px; font-size: 0.82rem; background: #2563eb; color: white; border: none; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; font-weight: 600;" title="Configurar módulos y permisos del panel">🔑 Competencias</button>` : ''}
            ${!isAprobado ? `<button class="btn-aprobar" data-uid="${u.uid}" style="width: auto; padding: 6px 12px; font-size: 0.85rem; background: var(--success);" title="Aprobar y activar acceso directo e inmediato al despacho">Aprobar Acceso</button>` : ''}
            <button class="btn-eliminar btn-secondary" data-uid="${u.uid}" style="width: auto; padding: 6px 12px; font-size: 0.85rem; border-color: var(--danger); color: var(--danger);">${isAprobado ? 'Eliminar' : 'Rechazar'}</button>
          </td>
        </tr>
      `;
    });

    tbodyUsuarios.innerHTML = rowsHtml;

    // Eventos de botones
    document.querySelectorAll('.btn-editar-rol').forEach(btn => {
      btn.onclick = (e) => {
        e.preventDefault();
        const uid = btn.getAttribute('data-uid');
        const userFound = usuariosLocales.find(x => x.uid === uid);
        if (userFound) {
          openEditarRolModal(userFound);
        }
      };
    });

    document.querySelectorAll('.btn-competencias').forEach(btn => {
      btn.onclick = (e) => {
        e.preventDefault();
        const uid = btn.getAttribute('data-uid');
        const userFound = usuariosLocales.find(x => x.uid === uid);
        if (userFound) {
          openCompetenciasModal(userFound);
        }
      };
    });

    document.querySelectorAll('.btn-aprobar').forEach(btn => {
      btn.onclick = async (e) => {
        const uid = e.target.getAttribute('data-uid');
        const userToApprove = usuariosLocales.find(x => x.uid === uid);

        // --- BARRERA ANTI-DUPLICADOS MUNADMIN ---
        if (userToApprove && userToApprove.rol === 'munadmin') {
          const munNorm = normalizarMunicipio(userToApprove.jerarquia?.municipio || userToApprove.municipio || '');
          const yaAprobado = usuariosLocales.find(x => 
            x.uid !== uid && 
            x.rol === 'munadmin' && 
            x.estado_aprobacion === 'APROBADO' && 
            normalizarMunicipio(x.jerarquia?.municipio || x.municipio || '') === munNorm
          );
          if (yaAprobado) {
            await showAlert(
              "Municipio Ya Asignado",
              `El municipio <b>${munNorm}</b> ya cuenta con un Coordinador Municipal aprobado: <b>${yaAprobado.nombre}</b> (${yaAprobado.email}).<br><br>No se permite tener dos coordinadores activos para el mismo municipio. Si desea autorizar a este nuevo usuario, primero debe rechazar, eliminar o reasignar al coordinador actual.`,
              "warning"
            );
            return;
          }
        }

        // --- BARRERA ANTI-DUPLICADOS PLAADMIN (DIRECTOR DE PLANTEL) ---
        if (userToApprove && userToApprove.rol === 'plaadmin') {
          const deaNorm = (userToApprove.jerarquia?.plantel_codigo || '').trim().toUpperCase();
          if (deaNorm) {
            const yaAprobado = usuariosLocales.find(x => 
              x.uid !== uid && 
              x.rol === 'plaadmin' && 
              x.estado_aprobacion === 'APROBADO' && 
              (x.jerarquia?.plantel_codigo || '').trim().toUpperCase() === deaNorm
            );
            if (yaAprobado) {
              await showAlert(
                "Plantel Ya Cuenta con Director",
                `El plantel con código DEA <b>${deaNorm}</b> ya cuenta con un Director aprobado y activo: <b>${yaAprobado.nombre}</b> (${yaAprobado.email}).<br><br>No se permite tener dos directores activos para el mismo plantel institucional. Si desea autorizar a este nuevo usuario, primero debe rechazar, eliminar o reasignar al director actual.`,
                "warning"
              );
              return;
            }
          }
        }

        // --- BARRERA ANTI-DUPLICADOS PLANTADMIN (JEFE DE DIVISIÓN) ---
        if (userToApprove && userToApprove.rol === 'plantadmin') {
          const depNorm = (userToApprove.jerarquia?.plantel_codigo || '').trim().toUpperCase();
          if (depNorm) {
            const yaAprobado = usuariosLocales.find(x => 
              x.uid !== uid && 
              x.rol === 'plantadmin' && 
              x.estado_aprobacion === 'APROBADO' && 
              (x.jerarquia?.plantel_codigo || '').trim().toUpperCase() === depNorm
            );
            if (yaAprobado) {
              await showAlert(
                "Dependencia Central Ya Asignada",
                `La dependencia con código <b>${depNorm}</b> ya cuenta con un Jefe de División aprobado y activo: <b>${yaAprobado.nombre}</b> (${yaAprobado.email}).<br><br>No se permite tener dos jefes activos para la misma dependencia central. Si desea autorizar a este nuevo usuario, primero debe rechazar, eliminar o reasignar al titular actual.`,
                "warning"
              );
              return;
            }
          }
        }

        const cargoTxt = userToApprove?.rol === 'plantadmin' ? 'Jefe de División' : (userToApprove?.rol === 'munadmin' ? 'Coordinador Municipal' : 'Director de Plantel');
        const conf = await showConfirm(
          "¿Aprobar Acceso Institucional?",
          `¿Desea autorizar el acceso a <b>${userToApprove?.nombre || 'este usuario'}</b> (${cargoTxt})?<br><br><b>Nota:</b> Al aprobar, el usuario tendrá acceso inmediato y directo al sistema sin depender del correo de verificación.`,
          "success"
        );
        if(conf) {
          e.target.disabled = true;
          e.target.textContent = '...';
          try {
            await safeUpdateDoc(doc(db, 'usuarios', uid), { estado_aprobacion: 'APROBADO' });
            if (userToApprove) {
              userToApprove.estado_aprobacion = 'APROBADO';
            }
            renderUsuariosList();
            const elStatUsuarios = document.getElementById('stat-usuarios');
            if (elStatUsuarios) {
              const countUsuarios = (userData.rol === 'zonadmin')
                ? usuariosLocales.filter(x => x.rol === 'munadmin').length
                : usuariosLocales.length;
              renderStatValue(elStatUsuarios, countUsuarios);
            }
            loadEstadisticas();
          } catch(err) {
            console.error(err);
            showConfirm("Error", "Ocurrió un problema al aprobar el usuario.", "danger");
          }
        }
      };
    });

    document.querySelectorAll('.btn-eliminar').forEach(btn => {
      btn.onclick = async (e) => {
        const uid = e.target.getAttribute('data-uid');
        const conf = await showConfirm("Eliminar Perfil", "Esta acción es irreversible. El usuario perderá acceso al sistema.", "danger");
        if(conf) {
          e.target.disabled = true;
          e.target.textContent = '...';
          try {
            await deleteDoc(doc(db, 'usuarios', uid));
            usuariosLocales = usuariosLocales.filter(x => x.uid !== uid);
            renderUsuariosList();
            const elStatUsuarios = document.getElementById('stat-usuarios');
            if (elStatUsuarios) {
              const countUsuarios = (userData.rol === 'zonadmin')
                ? usuariosLocales.filter(x => x.rol === 'munadmin').length
                : usuariosLocales.length;
              renderStatValue(elStatUsuarios, countUsuarios);
            }
            loadEstadisticas();
          } catch(err) {
            console.error(err);
            showConfirm("Error", "Ocurrió un problema al eliminar el usuario.", "danger");
          }
        }
      };
    });
  }

  // --- CONTROLADOR DEL MODAL EDITAR ROL Y MUNICIPIO DE USUARIO ---
  const modalEditarRol = document.getElementById('modal-editar-rol-usuario');
  const selEditRol = document.getElementById('sel-edit-rol');
  const selEditRolMun = document.getElementById('sel-edit-rol-mun');
  const inpEditRolDea = document.getElementById('inp-edit-rol-dea');
  const containerEditRolMun = document.getElementById('container-edit-rol-mun');
  const containerEditRolDea = document.getElementById('container-edit-rol-dea');
  const btnGuardarEditRol = document.getElementById('btn-guardar-edit-rol');
  const btnCancelarEditRol = document.getElementById('btn-cancelar-edit-rol');
  const nameEditRolEl = document.getElementById('edit-rol-user-nombre');
  const emailEditRolEl = document.getElementById('edit-rol-user-email');
  const inpEditUserNombre = document.getElementById('inp-edit-user-nombre');
  const inpEditUserCedula = document.getElementById('inp-edit-user-cedula');
  const inpEditUserTelefono = document.getElementById('inp-edit-user-telefono');
  let usuarioEditandoRol = null;

  if (selEditRolMun && selEditRolMun.options.length <= 1) {
    selEditRolMun.innerHTML = '<option value="">-- SELECCIONE MUNICIPIO --</option>';
    getMunicipios().forEach(m => {
      const opt = document.createElement('option');
      opt.value = m;
      opt.textContent = m;
      selEditRolMun.appendChild(opt);
    });
  }

  function actualizarCamposModalRol() {
    const rol = selEditRol?.value;
    if (rol === 'munadmin') {
      if (containerEditRolMun) containerEditRolMun.style.display = 'block';
      if (containerEditRolDea) containerEditRolDea.style.display = 'none';
    } else if (rol === 'plaadmin' || rol === 'plantadmin') {
      if (containerEditRolMun) containerEditRolMun.style.display = 'block';
      if (containerEditRolDea) containerEditRolDea.style.display = 'block';
      const lblDea = containerEditRolDea?.querySelector('label');
      if (lblDea) {
        lblDea.textContent = rol === 'plantadmin' ? 'Código de Dependencia Ministerial (Planta):' : 'Código DEA del Plantel:';
      }
      if (rol === 'plantadmin' && selEditRolMun && !selEditRolMun.value) {
        selEditRolMun.value = 'LIBERTADOR';
      }
    } else {
      if (containerEditRolMun) containerEditRolMun.style.display = 'none';
      if (containerEditRolDea) containerEditRolDea.style.display = 'none';
    }
  }

  if (selEditRol) {
    selEditRol.addEventListener('change', actualizarCamposModalRol);
  }

  function openEditarRolModal(u) {
    usuarioEditandoRol = u;
    if (!modalEditarRol) return;

    if (nameEditRolEl) nameEditRolEl.textContent = u.nombre || 'Sin nombre';
    if (emailEditRolEl) emailEditRolEl.textContent = `${u.email} (C.I: ${u.cedula || 'N/A'})`;

    if (inpEditUserNombre) inpEditUserNombre.value = u.nombre || '';
    if (inpEditUserCedula) inpEditUserCedula.value = (u.cedula && u.cedula !== 'S/C') ? u.cedula : '';
    if (inpEditUserTelefono) inpEditUserTelefono.value = u.telefono || '';

    if (selEditRol) {
      selEditRol.value = u.rol || 'plaadmin';
    }

    const munU = normalizarMunicipio(u.jerarquia?.municipio || u.municipio || '');
    if (selEditRolMun) {
      selEditRolMun.value = munU || '';
    }

    if (inpEditRolDea) {
      inpEditRolDea.value = u.jerarquia?.plantel_codigo || '';
    }

    actualizarCamposModalRol();
    modalEditarRol.style.display = 'flex';
  }

  function closeEditarRolModal() {
    if (modalEditarRol) modalEditarRol.style.display = 'none';
    usuarioEditandoRol = null;
  }

  if (btnCancelarEditRol) {
    btnCancelarEditRol.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeEditarRolModal();
    });
  }

  if (btnGuardarEditRol) {
    btnGuardarEditRol.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!usuarioEditandoRol) return;

      const nuevoNombre = inpEditUserNombre?.value.trim().toUpperCase() || '';
      const nuevaCedula = inpEditUserCedula?.value.trim().toUpperCase() || '';
      const nuevoTelefono = inpEditUserTelefono?.value.trim() || '';

      if (!nuevoNombre) {
        showToast('Debe ingresar el nombre del usuario.', 'error');
        return;
      }

      const nuevoRol = selEditRol?.value;
      const nuevoMun = selEditRolMun?.value ? normalizarMunicipio(selEditRolMun.value) : '';
      const nuevoDea = inpEditRolDea?.value.trim().toUpperCase() || '';

      if (nuevoRol === 'munadmin' && !nuevoMun) {
        showToast('Debe seleccionar el municipio asignado al coordinador.', 'error');
        return;
      }

      if (nuevoRol === 'munadmin') {
        const munNorm = normalizarMunicipio(nuevoMun);
        const yaAprobado = usuariosLocales.find(x => 
          x.uid !== usuarioEditandoRol.uid && 
          x.rol === 'munadmin' && 
          x.estado_aprobacion === 'APROBADO' && 
          normalizarMunicipio(x.jerarquia?.municipio || x.municipio || '') === munNorm
        );
        if (yaAprobado) {
          await showAlert(
            "Municipio Ya Asignado",
            `El municipio <b>${munNorm}</b> ya cuenta con un Coordinador Municipal activo: <b>${yaAprobado.nombre}</b> (${yaAprobado.email}).<br><br>No se puede asignar más de un coordinador por municipio.`,
            "warning"
          );
          return;
        }
      }

      if ((nuevoRol === 'plaadmin' || nuevoRol === 'plantadmin') && !nuevoMun) {
        showToast(nuevoRol === 'plantadmin' ? 'Debe seleccionar el municipio de la sede (LIBERTADOR).' : 'Debe seleccionar el municipio al que pertenece el plantel.', 'error');
        return;
      }

      if ((nuevoRol === 'plaadmin' || nuevoRol === 'plantadmin') && !nuevoDea) {
        showToast(nuevoRol === 'plantadmin' ? 'Debe ingresar el código de dependencia ministerial de la sede.' : 'Debe ingresar el código DEA del plantel asignado.', 'error');
        return;
      }

      if (nuevoRol === 'plaadmin' || nuevoRol === 'plantadmin') {
        const codNorm = nuevoDea.trim().toUpperCase();
        if (codNorm) {
          const yaAprobado = usuariosLocales.find(x => 
            x.uid !== usuarioEditandoRol.uid && 
            x.rol === nuevoRol && 
            x.estado_aprobacion === 'APROBADO' && 
            (x.jerarquia?.plantel_codigo || '').trim().toUpperCase() === codNorm
          );
          if (yaAprobado) {
            const entNom = nuevoRol === 'plantadmin' ? 'Dependencia Ministerial' : 'Plantel Educativo';
            const cargoNom = nuevoRol === 'plantadmin' ? 'Jefe de División' : 'Director';
            await showAlert(
              `${entNom} Ya Asignada`,
              `La entidad con código <b>${codNorm}</b> ya cuenta con un ${cargoNom} activo: <b>${yaAprobado.nombre}</b> (${yaAprobado.email}).<br><br>No se puede asignar más de un usuario activo por código institucional.`,
              "warning"
            );
            return;
          }
        }
      }

      btnGuardarEditRol.disabled = true;
      btnGuardarEditRol.textContent = 'Guardando...';

      try {
        const uid = usuarioEditandoRol.uid;
        const jerarquia = {
          estado: 'MERIDA',
          ...(nuevoMun ? { municipio: nuevoMun } : (nuevoRol === 'plantadmin' ? { municipio: 'LIBERTADOR' } : {})),
          ...((nuevoRol === 'plaadmin' || nuevoRol === 'plantadmin') && nuevoDea ? { plantel_codigo: nuevoDea } : {})
        };

        const updateData = {
          nombre: nuevoNombre,
          cedula: nuevaCedula || usuarioEditandoRol.cedula || 'S/C',
          telefono: nuevoTelefono,
          rol: nuevoRol,
          jerarquia,
          ...(nuevoMun ? { municipio: nuevoMun } : {})
        };

        await safeUpdateDoc(doc(db, 'usuarios', uid), updateData);

        usuarioEditandoRol.nombre = nuevoNombre;
        usuarioEditandoRol.cedula = updateData.cedula;
        usuarioEditandoRol.telefono = nuevoTelefono;
        usuarioEditandoRol.rol = nuevoRol;
        usuarioEditandoRol.jerarquia = jerarquia;
        if (nuevoMun) usuarioEditandoRol.municipio = nuevoMun;

        showToast('Datos, rol y adscripción actualizados exitosamente.', 'success');
        closeEditarRolModal();
        renderUsuariosList();
        loadEstadisticas();
      } catch (errSave) {
        console.error("Error al actualizar rol de usuario:", errSave);
        showToast('Error al actualizar rol: ' + (errSave.message || errSave), 'error');
      } finally {
        btnGuardarEditRol.disabled = false;
        btnGuardarEditRol.textContent = 'Guardar Cambios';
      }
    });
  }


  // --- CONTROLADOR DEL MODAL DE COMPETENCIAS ZONALES (LLAVERO) ---
  const modalCompetencias = document.getElementById('modal-competencias-zonal');
  const btnCerrarCompetencias = document.getElementById('btn-cerrar-competencias');
  const btnCancelarCompetencias = document.getElementById('btn-cancelar-competencias');
  const btnGuardarCompetencias = document.getElementById('btn-guardar-competencias');
  const btnSelectAllCompetencias = document.getElementById('btn-seleccionar-todos-permisos');
  const btnClearAllCompetencias = document.getElementById('btn-limpiar-todos-permisos');
  const userInfoCompetencias = document.getElementById('competencias-user-info');
  const uidTargetCompetencias = document.getElementById('competencias-target-uid');

  function cerrarModalCompetencias() {
    if (modalCompetencias) {
      modalCompetencias.style.display = 'none';
      if (uidTargetCompetencias) uidTargetCompetencias.value = '';
    }
  }

  if (btnCerrarCompetencias) btnCerrarCompetencias.addEventListener('click', cerrarModalCompetencias);
  if (btnCancelarCompetencias) btnCancelarCompetencias.addEventListener('click', cerrarModalCompetencias);
  if (modalCompetencias) {
    modalCompetencias.addEventListener('click', (e) => {
      if (e.target === modalCompetencias) cerrarModalCompetencias();
    });
  }

  if (btnSelectAllCompetencias) {
    btnSelectAllCompetencias.addEventListener('click', () => {
      document.querySelectorAll('#lista-permisos-zonales .chk-permiso').forEach(chk => {
        chk.checked = true;
      });
    });
  }

  if (btnClearAllCompetencias) {
    btnClearAllCompetencias.addEventListener('click', () => {
      document.querySelectorAll('#lista-permisos-zonales .chk-permiso').forEach(chk => {
        chk.checked = false;
      });
    });
  }

  function openCompetenciasModal(user) {
    if (!modalCompetencias || !user) return;
    if (uidTargetCompetencias) uidTargetCompetencias.value = user.uid;

    if (userInfoCompetencias) {
      userInfoCompetencias.innerHTML = `Configurando permisos para: <strong style="color: var(--text-main);">${user.nombre || 'Coordinador Zonal'}</strong> (${user.email || user.cedula})`;
    }

    const permisos = user.permisos || null;

    // Si tiene permisos definidos, marcamos exactamente esos.
    // Si no tiene permisos previos, marcamos el estándar (todo true excepto despliegue).
    document.getElementById('chk-perm-estadisticas').checked = permisos ? !!permisos.estadisticas : true;
    document.getElementById('chk-perm-validacion').checked = permisos ? !!permisos.validacion : true;
    document.getElementById('chk-perm-planteles').checked = permisos ? !!permisos.planteles : true;
    document.getElementById('chk-perm-nomina').checked = permisos ? !!permisos.nomina : true;
    document.getElementById('chk-perm-planes').checked = permisos ? !!permisos.planes : true;
    
    // Catálogos discriminados (con soporte de herencia si antes tenía 'listas')
    const defaultListas = permisos ? (typeof permisos.listas !== 'undefined' ? !!permisos.listas : true) : true;
    const setChk = (id, key) => {
      const el = document.getElementById(id);
      if (el) {
        el.checked = permisos && typeof permisos[key] !== 'undefined' ? !!permisos[key] : defaultListas;
      }
    };

    setChk('chk-perm-cat-dependencia', 'cat_dependencia');
    setChk('chk-perm-cat-modalidades', 'cat_modalidades');
    setChk('chk-perm-cat-niveles-educativos', 'cat_niveles_educativos');
    setChk('chk-perm-cat-municipios', 'cat_municipios');
    setChk('chk-perm-cat-situacion-laboral', 'cat_situacion_laboral');
    setChk('chk-perm-cat-instruccion', 'cat_instruccion');
    setChk('chk-perm-cat-vivienda', 'cat_vivienda');
    setChk('chk-perm-cat-estado-civil', 'cat_estado_civil');

    document.getElementById('chk-perm-despliegue').checked = permisos ? !!permisos.despliegue : false;

    modalCompetencias.style.display = 'flex';
  }

  if (btnGuardarCompetencias) {
    btnGuardarCompetencias.addEventListener('click', async () => {
      const uid = uidTargetCompetencias ? uidTargetCompetencias.value : null;
      if (!uid) return;

      const chkDep = document.getElementById('chk-perm-cat-dependencia')?.checked || false;
      const chkMod = document.getElementById('chk-perm-cat-modalidades')?.checked || false;
      const chkNiv = document.getElementById('chk-perm-cat-niveles-educativos')?.checked || false;
      const chkMun = document.getElementById('chk-perm-cat-municipios')?.checked || false;
      const chkSit = document.getElementById('chk-perm-cat-situacion-laboral')?.checked || false;
      const chkIns = document.getElementById('chk-perm-cat-instruccion')?.checked || false;
      const chkViv = document.getElementById('chk-perm-cat-vivienda')?.checked || false;
      const chkCiv = document.getElementById('chk-perm-cat-estado-civil')?.checked || false;

      const algunCatalogo = !!(chkDep || chkMod || chkNiv || chkMun || chkSit || chkIns || chkViv || chkCiv);

      const nuevosPermisos = {
        estadisticas: document.getElementById('chk-perm-estadisticas')?.checked || false,
        validacion: document.getElementById('chk-perm-validacion')?.checked || false,
        planteles: document.getElementById('chk-perm-planteles')?.checked || false,
        nomina: document.getElementById('chk-perm-nomina')?.checked || false,
        planes: document.getElementById('chk-perm-planes')?.checked || false,
        listas: algunCatalogo,
        cat_dependencia: chkDep,
        cat_modalidades: chkMod,
        cat_niveles_educativos: chkNiv,
        cat_municipios: chkMun,
        cat_situacion_laboral: chkSit,
        cat_instruccion: chkIns,
        cat_vivienda: chkViv,
        cat_estado_civil: chkCiv,
        despliegue: document.getElementById('chk-perm-despliegue')?.checked || false,
        ultima_modificacion: new Date().toISOString()
      };

      btnGuardarCompetencias.disabled = true;
      btnGuardarCompetencias.textContent = 'Guardando...';

      try {
        await safeUpdateDoc(doc(db, 'usuarios', uid), { permisos: nuevosPermisos });

        // Si el usuario editado es el mismo de la sesión activa, actualizar en tiempo real
        if (userData && userData.uid === uid) {
          userData.permisos = nuevosPermisos;
          configurarInterfazPorRol();
        }

        // Actualizar en el cache local para que la tabla muestre el cambio de inmediato
        const uLocal = usuariosLocales.find(x => x.uid === uid);
        if (uLocal) {
          uLocal.permisos = nuevosPermisos;
        }

        renderUsuariosList();
        cerrarModalCompetencias();
        showToast("Competencias del funcionario actualizadas exitosamente.", "success");
      } catch (err) {
        console.error("Error guardando competencias:", err);
        showAlert("Error", "No se pudieron guardar las competencias: " + err.message, "danger");
      } finally {
        btnGuardarCompetencias.disabled = false;
        btnGuardarCompetencias.textContent = 'Guardar Competencias';
      }
    });
  }

  if (filterEstado) {
    filterEstado.addEventListener('change', renderUsuariosList);
  }
  if (filterRolUsuario) {
    filterRolUsuario.addEventListener('change', renderUsuariosList);
  }
  if (filterMunicipioUsuario) {
    filterMunicipioUsuario.addEventListener('change', renderUsuariosList);
  }
  if (inpBuscarUsuario) {
    inpBuscarUsuario.addEventListener('input', () => {
      if (btnLimpiarBuscarUsuario) {
        btnLimpiarBuscarUsuario.style.display = inpBuscarUsuario.value ? 'inline-flex' : 'none';
      }
      renderUsuariosList();
    });
  }
  if (btnLimpiarBuscarUsuario) {
    btnLimpiarBuscarUsuario.addEventListener('click', () => {
      if (inpBuscarUsuario) {
        inpBuscarUsuario.value = '';
        btnLimpiarBuscarUsuario.style.display = 'none';
        inpBuscarUsuario.focus();
      }
      renderUsuariosList();
    });
  }

  // ----------------------------------------

  // Variables para Despliegue
  const grid = document.getElementById('despliegue-grid');
  const expList = document.getElementById('excepciones-list');
  const btnSave = document.getElementById('btn-save-despliegue');
  const btnAddExp = document.getElementById('btn-add-excepcion');
  const inpNewExp = document.getElementById('inp-new-excepcion');
  const statusSpan = document.getElementById('despliegue-status');
  const btnLogout = document.getElementById('btn-logout-admin');
  const btnSidebarLogout = document.getElementById('btn-sidebar-logout');

  const executeSignOut = () => {
     import('firebase/auth').then(({ getAuth, signOut }) => {
         signOut(getAuth());
     });
  };

  if (btnLogout) {
    btnLogout.onclick = executeSignOut;
  }
  if (btnSidebarLogout) {
    btnSidebarLogout.onclick = executeSignOut;
  }

  const MUNICIPIOS_MERIDA = [
    "ALBERTO ADRIANI", "ANDRES BELLO", "ANTONIO PINTO SALINAS", // Note: En bd_sgh.json it's SALINAS or SALINA?
    "ARICAGUA", "ARZOBISPO CHACON", "CAMPO ELIAS",
    "CARACCIOLO PARRA", "CARDENAL QUINTERO", "GUARAQUE",
    "JULIO CESAR", "JUSTO BRICEÑO", "LIBERTADOR",
    "MIRANDA", "OBISPO RAMOS DE LORA", "PADRE NOGUERA",
    "PUEBLO LLANO", "RANGEL", "RIVAS DAVILA",
    "SANTOS MARQUINA", "SUCRE", "TOVAR",
    "TULIO FEBRES", "ZEA"
  ];

  let configActual = { municipios_activos: [], excepciones: [], modo_operacion: 'TOTAL', despliegue_activo: true };
  const docRef = doc(db, 'configuracion', 'despliegue');

  function actualizarUIMasterSwitch(activo) {
    const card = document.getElementById('card-master-despliegue');
    const icon = document.getElementById('icon-master-despliegue');
    const title = document.getElementById('title-master-despliegue');
    const badge = document.getElementById('badge-master-despliegue');
    const desc = document.getElementById('desc-master-despliegue');
    const lbl = document.getElementById('lbl-master-despliegue');
    const chk = document.getElementById('chk-master-despliegue');
    const slider = document.getElementById('slider-master-despliegue');
    const knob = document.getElementById('knob-master-despliegue');

    const estaActivo = (activo !== false);
    if (chk) chk.checked = estaActivo;

    if (estaActivo) {
      if (card) {
        card.style.borderColor = '#10b981';
        card.style.background = '#f0fdf4';
      }
      if (icon) icon.textContent = '🟢';
      if (title) {
        title.textContent = 'Acceso al Sistema: ENCENDIDO (Abierto)';
        title.style.color = '#065f46';
      }
      if (badge) {
        badge.textContent = 'Activo';
        badge.style.background = '#d1fae5';
        badge.style.color = '#065f46';
      }
      if (desc) {
        desc.textContent = 'Los municipios y planteles activos pueden ingresar normalmente según la selección establecida.';
      }
      if (lbl) {
        lbl.textContent = 'ENCENDIDO';
        lbl.style.color = '#10b981';
      }
      if (slider) slider.style.background = '#10B981';
      if (knob) knob.style.left = '28px';
    } else {
      if (card) {
        card.style.borderColor = '#f59e0b';
        card.style.background = '#fffbeb';
      }
      if (icon) icon.textContent = '🛠️';
      if (title) {
        title.textContent = 'Acceso al Sistema: APAGADO (En Mantenimiento)';
        title.style.color = '#b45309';
      }
      if (badge) {
        badge.textContent = 'En Mantenimiento';
        badge.style.background = '#fef3c7';
        badge.style.color = '#92400e';
      }
      if (desc) {
        desc.textContent = 'El acceso está suspendido para todos los directores y planteles. Se proyecta la pantalla de Mantenimiento Institucional.';
      }
      if (lbl) {
        lbl.textContent = 'APAGADO';
        lbl.style.color = '#d97706';
      }
      if (slider) slider.style.background = '#94a3b8';
      if (knob) knob.style.left = '3px';
    }
  }

  const chkMasterDespliegue = document.getElementById('chk-master-despliegue');
  if (chkMasterDespliegue) {
    chkMasterDespliegue.onchange = (e) => {
      configActual.despliegue_activo = e.target.checked;
      actualizarUIMasterSwitch(configActual.despliegue_activo);
    };
  }

  function actualizarUIPlantaSwitch(activo) {
    const card = document.getElementById('card-planta-despliegue');
    const icon = document.getElementById('icon-planta-despliegue');
    const title = document.getElementById('title-planta-despliegue');
    const badge = document.getElementById('badge-planta-despliegue');
    const desc = document.getElementById('desc-planta-despliegue');
    const lbl = document.getElementById('lbl-planta-despliegue');
    const chk = document.getElementById('chk-planta-despliegue');
    const slider = document.getElementById('slider-planta-despliegue');
    const knob = document.getElementById('knob-planta-despliegue');

    const estaActivo = (activo !== false);
    if (chk) chk.checked = estaActivo;

    if (estaActivo) {
      if (card) {
        card.style.borderColor = '#a855f7';
        card.style.background = '#faf5ff';
      }
      if (icon) icon.textContent = '🏛️';
      if (title) {
        title.textContent = 'Zona Educativa / Planta Central (Sedes Administrativas)';
        title.style.color = '#581c87';
      }
      if (badge) {
        badge.textContent = 'Activo';
        badge.style.background = '#f3e8ff';
        badge.style.color = '#6b21a8';
      }
      if (desc) {
        desc.textContent = 'Los 9 despachos centrales y jefes de división (plantadmin) pueden ingresar y operar normalmente.';
      }
      if (lbl) {
        lbl.textContent = 'ENCENDIDO';
        lbl.style.color = '#a855f7';
      }
      if (slider) slider.style.background = '#a855f7';
      if (knob) knob.style.left = '28px';
    } else {
      if (card) {
        card.style.borderColor = '#f59e0b';
        card.style.background = '#fffbeb';
      }
      if (icon) icon.textContent = '⏸️';
      if (title) {
        title.textContent = 'Zona Educativa / Planta Central (En Pausa)';
        title.style.color = '#b45309';
      }
      if (badge) {
        badge.textContent = 'En Pausa';
        badge.style.background = '#fef3c7';
        badge.style.color = '#92400e';
      }
      if (desc) {
        desc.textContent = 'El acceso está temporalmente suspendido para los despachos centrales de Zona Educativa.';
      }
      if (lbl) {
        lbl.textContent = 'APAGADO';
        lbl.style.color = '#d97706';
      }
      if (slider) slider.style.background = '#94a3b8';
      if (knob) knob.style.left = '3px';
    }
  }

  const chkPlantaDespliegue = document.getElementById('chk-planta-despliegue');
  if (chkPlantaDespliegue) {
    chkPlantaDespliegue.onchange = (e) => {
      configActual.planta_activa = e.target.checked;
      actualizarUIPlantaSwitch(configActual.planta_activa);
    };
  }

  async function loadConfig() {
    try {
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        configActual = snap.data();
        const selModo = document.getElementById('sel-modo-operacion');
        if (selModo && configActual.modo_operacion) {
          selModo.value = configActual.modo_operacion;
        }
      } else {
        await safeSetDoc(docRef, configActual);
      }
      if (!configActual.municipios_activos) configActual.municipios_activos = [];
      if (!configActual.excepciones) configActual.excepciones = [];
      if (!configActual.modo_operacion) configActual.modo_operacion = 'TOTAL';
      if (configActual.despliegue_activo === undefined) configActual.despliegue_activo = true;
      if (configActual.planta_activa === undefined) configActual.planta_activa = true;
      
      actualizarUIMasterSwitch(configActual.despliegue_activo);
      actualizarUIPlantaSwitch(configActual.planta_activa);
      renderGrid();
      renderExcepciones();
    } catch(err) {
      console.error("Error cargando configuración", err);
    }
  }

  function renderGrid() {
    grid.innerHTML = MUNICIPIOS_MERIDA.map(mun => {
      const normMun = normalizarMunicipio(mun);
      const isActive = configActual.municipios_activos.some(m => normalizarMunicipio(m) === normMun || m === mun);
      return `
      <div style="background:white; border-radius:8px; padding:16px; display:flex; align-items:center; justify-content:space-between; border:1px solid ${isActive ? '#10B981' : '#e2e8f0'};">
        <span style="font-size:0.9rem; font-weight:600; color:${isActive ? '#10B981' : 'var(--text-muted)'};">${mun}</span>
        <label style="position:relative; display:inline-block; width:46px; height:24px; cursor:pointer;">
          <input type="checkbox" data-mun="${mun}" class="mun-toggle" ${isActive ? 'checked' : ''} style="opacity:0;width:0;height:0;">
          <span style="position:absolute; top:0; left:0; right:0; bottom:0; background:${isActive ? '#10B981' : 'rgba(255,255,255,0.2)'}; border-radius:24px; transition:0.3s;"></span>
          <span style="position:absolute; top:3px; left:${isActive ? '25px' : '3px'}; width:18px; height:18px; background:#fff; border-radius:50%; transition:0.3s;"></span>
        </label>
      </div>`;
    }).join('');

    // Bind events
    document.querySelectorAll('.mun-toggle').forEach(chk => {
      chk.onchange = (e) => {
        const mun = e.target.dataset.mun;
        const norm = normalizarMunicipio(mun);
        const variantes = getVariantesMunicipio(mun);
        if (e.target.checked) {
          variantes.forEach(v => {
            if (!configActual.municipios_activos.includes(v)) configActual.municipios_activos.push(v);
          });
          if (!configActual.municipios_activos.includes(mun)) configActual.municipios_activos.push(mun);
          if (norm && !configActual.municipios_activos.includes(norm)) configActual.municipios_activos.push(norm);
        } else {
          configActual.municipios_activos = configActual.municipios_activos.filter(m => {
            const mNorm = normalizarMunicipio(m);
            return mNorm !== norm && m !== mun && !variantes.includes(m);
          });
        }
        renderGrid();
      };
    });
  }

  function renderExcepciones() {
    if (configActual.excepciones.length === 0) {
      expList.innerHTML = '<p style="color:var(--text-muted); font-size:0.85rem;">No hay excepciones registradas.</p>';
      return;
    }
    expList.innerHTML = configActual.excepciones.map(cod => {
      let nombrePlantel = '';
      let isPlanta = cod.startsWith('0012');
      if (Array.isArray(currentPlanteles) && currentPlanteles.length > 0) {
        const p = currentPlanteles.find(x => x.id === cod || x.codigos?.plantel === cod);
        if (p) {
          if (p.es_planta || p.denominacion === 'SEDE ADMINISTRATIVA') isPlanta = true;
          const ep = obtenerEponimoLimpioPlantel(p) || p['nombre-plantel']?.nominal || p.denominacion || '';
          if (ep) nombrePlantel = ` <span style="color:#64748b; font-weight:normal; font-size:0.88rem;">&bull; ${ep}</span>`;
        }
      }

      return `
      <div style="background:white; padding:12px 18px; border-radius:8px; display:flex; justify-content:space-between; align-items:center; border:1px solid #e2e8f0; box-shadow:0 1px 3px rgba(0,0,0,0.04); gap:12px;">
        <div style="display:flex; align-items:center; gap:10px; flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
          <span style="font-size:1.15rem; flex-shrink:0;">${isPlanta ? '🏛️' : '🏫'}</span>
          <span style="font-weight:700; color:#1e293b; font-size:0.95rem; letter-spacing:0.3px;">${cod}</span>
          ${nombrePlantel}
          ${isPlanta ? '<span style="font-size:0.75rem; background:#f3e8ff; color:#7e22ce; padding:2px 8px; border-radius:10px; font-weight:700;">PLANTA CENTRAL</span>' : ''}
        </div>
        <button type="button" class="btn-remove-exp" data-cod="${cod}" 
          style="width:auto !important; min-width:auto !important; flex-shrink:0 !important; margin:0 !important; background:#fee2e2; border:1px solid #fecaca; color:#dc2626; padding:6px 14px !important; border-radius:6px !important; font-weight:600; font-size:0.85rem; cursor:pointer; display:inline-flex; align-items:center; gap:6px; box-shadow:none !important; transition:all 0.2s;"
          title="Eliminar excepción para este código">
          <span>🗑️</span>
          <span>Eliminar</span>
        </button>
      </div>
      `;
    }).join('');

    expList.querySelectorAll('.btn-remove-exp').forEach(btn => {
      btn.onclick = () => {
        const cod = btn.getAttribute('data-cod');
        configActual.excepciones = configActual.excepciones.filter(c => c !== cod);
        renderExcepciones();
      };
    });
  }

  inpNewExp.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      btnAddExp.click();
    }
  };

  btnAddExp.onclick = () => {
    const rawVal = inpNewExp.value.trim().toUpperCase();
    if (rawVal) {
      const items = rawVal.split(/[\s,]+/).map(s => s.trim()).filter(Boolean);
      items.forEach(val => {
        if (!configActual.excepciones.includes(val)) {
          configActual.excepciones.push(val);
        }
      });
      inpNewExp.value = '';
      renderExcepciones();
    }
  };

  btnSave.onclick = async () => {
    try {
      btnSave.textContent = 'Guardando...';
      btnSave.disabled = true;
      const selModo = document.getElementById('sel-modo-operacion');
      if (selModo) {
        configActual.modo_operacion = selModo.value;
      }
      // Sincronizar todas las variantes y aliases para compatibilidad y acceso universal
      const setMuns = new Set();
      (configActual.municipios_activos || []).forEach(m => {
        setMuns.add(m);
        const norm = normalizarMunicipio(m);
        if (norm) setMuns.add(norm);
        getVariantesMunicipio(m).forEach(v => setMuns.add(v));
      });
      const municipiosToSave = Array.from(setMuns);

      const chkMaster = document.getElementById('chk-master-despliegue');
      if (chkMaster) {
        configActual.despliegue_activo = chkMaster.checked;
      }

      const chkPlanta = document.getElementById('chk-planta-despliegue');
      if (chkPlanta) {
        configActual.planta_activa = chkPlanta.checked;
      }

      await safeUpdateDoc(docRef, {
        municipios_activos: municipiosToSave,
        excepciones: configActual.excepciones,
        modo_operacion: configActual.modo_operacion || 'TOTAL',
        despliegue_activo: configActual.despliegue_activo !== false,
        planta_activa: configActual.planta_activa !== false
      });
      // Update cache
      sessionStorage.setItem('sgh_despliegue_config', JSON.stringify(configActual));
      statusSpan.textContent = '¡Guardado con éxito!';
      setTimeout(() => statusSpan.textContent = '', 3000);
    } catch(err) {
      console.error(err);
      statusSpan.textContent = 'Error al guardar';
      statusSpan.style.color = '#dc3545';
    } finally {
      btnSave.textContent = 'Guardar Despliegue';
      btnSave.disabled = false;
    }
  };

  // --- ASPIRADORA INTELIGENTE (LIMPIEZA DE BD) ---
  const btnLimpiarBdVacios = document.getElementById('btn-limpiar-bd-vacios');
  if (btnLimpiarBdVacios) {
    btnLimpiarBdVacios.onclick = async () => {
      try {
        btnLimpiarBdVacios.disabled = true;
        btnLimpiarBdVacios.innerHTML = '\u23F3 Escaneando base de datos...';
        
        // 1. Escanear todos los registros (con Escudo de Memoria)
        window._cacheExportPersonal = window._cacheExportPersonal || {};
        let personalData = null;

        if (window._cacheExportPersonal['TODOS']) {
          console.log("[Zero-Cost Shield] Aspiradora usando caché local.");
          personalData = window._cacheExportPersonal['TODOS'];
        } else {
          const snap = await getDocs(collection(db, 'cargos_personal'));
          personalData = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          window._cacheExportPersonal['TODOS'] = personalData;
        }
        
        const vacios = [];
        
        personalData.forEach(emp => {
          const ced = (emp['cedula-identidad'] || emp.cedula || emp['CEDULA'] || emp['CÉDULA'] || '').toString().trim();
          const nom = (emp['nombre-apellido'] || emp['apellidos-nombres'] || emp.nombre || emp.nombres || emp['NOMBRE'] || emp['NOMBRES'] || emp['APELLIDOS Y NOMBRES'] || emp['NOMBRE Y APELLIDO'] || '').toString().trim();
          
          const esInvalido = (!ced && !nom) || 
                             (!nom && (!ced || ced === '123' || ced === '12345678' || ced.length < 5)) ||
                             (ced === '123' || ced === '12345678');
          if (esInvalido) {
            vacios.push(emp.id);
          }
        });

        if (vacios.length === 0) {
          showToast("¡Excelente! La base de datos está limpia. No se encontraron registros vacíos.", "success");
          btnLimpiarBdVacios.disabled = false;
          btnLimpiarBdVacios.innerHTML = '\uD83E\uDDF9 Limpiar Registros Vacíos';
          return;
        }

        // 2. Pedir confirmación segura
        const confirmado = await showConfirm(
          "Limpieza de Base de Datos",
          `La aspiradora detectó ${vacios.length} registro(s) inválido(s), de prueba o huérfano(s) (como cédulas dummy o registros sin nombre). ¿Deseas eliminarlos definitivamente? Esto NO afectará a tus trabajadores válidos.`,
          "warning"
        );

        if (!confirmado) {
          btnLimpiarBdVacios.disabled = false;
          btnLimpiarBdVacios.innerHTML = '\uD83E\uDDF9 Limpiar Registros Vacíos';
          return;
        }

        // 3. Proceder a borrar
        btnLimpiarBdVacios.innerHTML = '\u23F3 Eliminando...';
        for (const id of vacios) {
          await deleteDoc(doc(db, 'cargos_personal', id));
        }

        if (window._cacheExportPersonal) {
          delete window._cacheExportPersonal['TODOS'];
        }

        showToast(`¡Limpieza completada! Se eliminaron ${vacios.length} registro(s) vacío(s) exitosamente.`, "success", 5000);
        
      } catch (error) {
        console.error("Error en aspiradora:", error);
        showAlert("Error de Limpieza", "Hubo un fallo al intentar limpiar la base de datos: " + error.message, "danger");
      } finally {
        btnLimpiarBdVacios.disabled = false;
        btnLimpiarBdVacios.innerHTML = '\uD83E\uDDF9 Limpiar Registros Vacíos';
      }
    };
  }

  const btnAnalizarMuestra = document.getElementById('btn-analizar-muestra');
  if (btnAnalizarMuestra) {
    btnAnalizarMuestra.onclick = async () => {
      try {
        btnAnalizarMuestra.disabled = true;
        btnAnalizarMuestra.innerHTML = '\u23F3 Buscando muestra...';
        
        // Escudo de Memoria
        window._cacheExportPersonal = window._cacheExportPersonal || {};
        let personalData = null;

        if (window._cacheExportPersonal['TODOS']) {
          personalData = window._cacheExportPersonal['TODOS'];
        } else {
          const snap = await getDocs(collection(db, 'cargos_personal'));
          personalData = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          window._cacheExportPersonal['TODOS'] = personalData;
        }

        let muestra = null;
        
        // Buscamos el primero que NO tenga la llave en minúscula (el que generaba el blanco en Excel)
        for (const emp of personalData) {
          if (!emp['cedula-identidad'] && !emp.cedula && !emp['nombre-apellido'] && !emp.nombre) {
            muestra = emp;
            break;
          }
        }

        if (!muestra) {
          showAlert("Sin Muestras", "No se encontró ningún registro sospechoso. Todos tienen el formato estándar.", "info");
        } else {
          const jsonStr = JSON.stringify(muestra, null, 2);
          await showAlert(
            "Muestra de Registro Extraído",
            `<div style="text-align: left; background: #f1f5f9; padding: 10px; border-radius: 5px; font-family: monospace; font-size: 0.8rem; overflow-x: auto; max-height: 400px; overflow-y: auto;"><pre>${jsonStr}</pre></div>`,
            "info"
          );
        }
      } catch (error) {
        console.error("Error analizando muestra:", error);
        showAlert("Error", "Fallo al obtener muestra: " + error.message, "danger");
      } finally {
        btnAnalizarMuestra.disabled = false;
        btnAnalizarMuestra.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg> Analizar Registro Sospechoso`;
      }
    };
  }

  // --- FIN ASPIRADORA INTELIGENTE ---

  loadConfig();

    // --- GESTOR DE BD: CATALOGOS MAESTROS (PLANES DE ESTUDIO) ---
  let catalogosGlobal = {};
  let editingPlan = null; // Stores a deep copy of the plan being edited
  let currentYearTab = 1;

  const btnNuevoPlan = document.getElementById('btn-nuevo-plan');
  const btnVolverGrid = document.getElementById('btn-volver-grid-planes');
  const btnGuardarPlan = document.getElementById('btn-guardar-plan');
  const vistaGrid = document.getElementById('cat-vista-grid');
  const vistaEditor = document.getElementById('cat-vista-editor');
  const gridPlanes = document.getElementById('grid-planes-estudio');
  const tabsAnios = document.getElementById('ep-tabs-anios');
  const tbodyMaterias = document.getElementById('ep-tbody-materias');
  
  // Bind tabs navigation to load catalogos if not loaded
  document.querySelectorAll('.db-subtab-btn').forEach(btn => {
     btn.addEventListener('click', (e) => {
        if(e.target.getAttribute('data-target') === 'db-catalogos' && Object.keys(catalogosGlobal).length === 0) {
           loadCatalogos();
        }
     });
  });

  async function loadCatalogos() {
    if(!gridPlanes) return;
    try {
      const snap = await getDoc(doc(db, "sistema", "catalogos_maestros"));
      if(snap.exists()) {
        catalogosGlobal = snap.data();
        renderPlanesGrid();
      }
    } catch(err) {
      console.error("Error loading catalogos:", err);
      gridPlanes.innerHTML = '<p style="color:var(--danger);">Error cargando catálogos.</p>';
    }
  }

  function renderPlanesGrid() {
    if(!gridPlanes || !catalogosGlobal.planes_estudio) return;
    gridPlanes.innerHTML = '';
    
    const planes = catalogosGlobal.planes_estudio;
    Object.keys(planes).forEach(cod => {
       const plan = planes[cod];
       const card = document.createElement('div');
       card.style.cssText = 'background: white; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); display: flex; flex-direction: column; justify-content: space-between;';
       
       card.innerHTML = `
         <div>
           <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 10px;">
             <span style="background: rgba(37,99,235,0.1); color: var(--primary-color); padding: 4px 8px; border-radius: 4px; font-size: 0.8rem; font-weight: bold;">${cod}</span>
             <span style="font-size: 0.8rem; color: var(--text-muted);">${plan.numAnios || '?'} Años</span>
           </div>
           <h4 style="margin: 0 0 5px; color: var(--text-main); font-size: 1.1rem;">${plan.especialidad || 'Sin Especialidad'}</h4>
           <p style="margin: 0; color: var(--text-muted); font-size: 0.9rem;">${plan.mencion || 'Sin Mención'}</p>
         </div>
         <button class="btn-config-plan" data-cod="${cod}" style="margin-top: 20px; width: 100%; background: #f8fafc; border: 1px solid #e2e8f0; color: var(--primary-color); padding: 8px; border-radius: 6px; cursor: pointer; font-weight: bold;">\u2699\uFE0F Configurar</button>
       `;
       gridPlanes.appendChild(card);
    });

    document.querySelectorAll('.btn-config-plan').forEach(b => {
       b.onclick = () => openPlanEditor(b.getAttribute('data-cod'));
    });
  }

  if(btnNuevoPlan) {
    btnNuevoPlan.onclick = () => {
      editingPlan = { isNew: true, codigo: '', especialidad: '', mencion: '', numAnios: 1, grados: [{ anio: 1, label: "1ER AÑO", asignaturas: [] }] };
      currentYearTab = 1;
      showEditor();
    };
  }

  if(btnVolverGrid) {
    btnVolverGrid.onclick = () => {
       vistaEditor.style.display = 'none';
       vistaGrid.style.display = 'block';
    };
  }

  function openPlanEditor(cod) {
     const planOriginal = catalogosGlobal.planes_estudio[cod];
     // Deep copy to not mutate global state until save
     editingPlan = JSON.parse(JSON.stringify(planOriginal));
     editingPlan.isNew = false;
     editingPlan.oldCodigo = cod;
     
     if(!editingPlan.grados) editingPlan.grados = [];
     
     currentYearTab = editingPlan.grados.length > 0 ? editingPlan.grados[0].anio : 1;
     showEditor();
  }

  function showEditor() {
     document.getElementById('titulo-editor-plan').innerText = editingPlan.isNew ? 'Nuevo Plan de Estudio' : `Editando Plan ${editingPlan.codigo}`;
     
     document.getElementById('ep-codigo').value = editingPlan.codigo || '';
     document.getElementById('ep-especialidad').value = editingPlan.especialidad || '';
     document.getElementById('ep-mencion').value = editingPlan.mencion || '';
     document.getElementById('ep-numanios').value = editingPlan.numAnios || 1;
     
     renderYearTabs();
     renderMaterias();
     
     vistaGrid.style.display = 'none';
     vistaEditor.style.display = 'block';
  }

  document.getElementById('ep-numanios')?.addEventListener('change', (e) => {
     const val = parseInt(e.target.value) || 1;
     editingPlan.numAnios = val;
     // Re-adjust grados array
     const currentGrados = editingPlan.grados || [];
     const newGrados = [];
     for(let i = 1; i <= val; i++) {
        const existing = currentGrados.find(g => g.anio === i);
        if(existing) newGrados.push(existing);
        else {
           const labels = ['1ER', '2DO', '3ER', '4TO', '5TO', '6TO'];
           newGrados.push({ anio: i, label: `${labels[i-1] || i} AÑO`, asignaturas: [] });
        }
     }
     editingPlan.grados = newGrados;
     if(currentYearTab > val) currentYearTab = val;
     renderYearTabs();
     renderMaterias();
  });

  function renderYearTabs() {
    tabsAnios.innerHTML = '';
    (editingPlan.grados || []).forEach(g => {
       const b = document.createElement('button');
       b.innerText = g.label;
       b.style.cssText = `padding: 8px 16px; border: none; background: ${currentYearTab === g.anio ? 'white' : 'transparent'}; border-top-left-radius: 6px; border-top-right-radius: 6px; cursor: pointer; font-weight: ${currentYearTab === g.anio ? 'bold' : 'normal'}; color: ${currentYearTab === g.anio ? 'var(--primary-color)' : 'var(--text-muted)'}; border: 1px solid ${currentYearTab === g.anio ? '#e2e8f0' : 'transparent'}; border-bottom: none; margin-bottom: -2px;`;
       if(currentYearTab === g.anio) b.style.boxShadow = '0 -2px 5px rgba(0,0,0,0.02)';
       
       b.onclick = () => {
          currentYearTab = g.anio;
          renderYearTabs();
          renderMaterias();
       };
       tabsAnios.appendChild(b);
    });
  }

  function renderMaterias() {
     tbodyMaterias.innerHTML = '';
     const grado = (editingPlan.grados || []).find(g => g.anio === currentYearTab);
     if(!grado) return;

     grado.asignaturas.forEach((asig, index) => {
        const tr = document.createElement('tr');
        tr.style.borderBottom = '1px solid #e2e8f0';
        tr.innerHTML = `
          <td style="padding: 10px 15px; color: var(--text-main);">${asig.nombre}</td>
          <td style="padding: 10px 15px; color: var(--text-main);">${asig.horas}</td>
          <td style="padding: 10px 15px; text-align: right;">
            <button class="btn-del-mat" data-idx="${index}" style="background: transparent; border: none; color: var(--danger); cursor: pointer; font-size: 1.1rem;">\uD83D\uDDD1\uFE0F</button>
          </td>
        `;
        tbodyMaterias.appendChild(tr);
     });

     document.querySelectorAll('.btn-del-mat').forEach(b => {
        b.onclick = () => {
           grado.asignaturas.splice(b.getAttribute('data-idx'), 1);
           renderMaterias();
        };
     });
  }

  if(document.getElementById('btn-add-materia')) {
     document.getElementById('btn-add-materia').onclick = () => {
        const inpN = document.getElementById('ep-nueva-materia');
        const inpH = document.getElementById('ep-nuevas-horas');
        const nombre = inpN.value.toUpperCase().trim();
        const horas = parseInt(inpH.value);
        
        if(!nombre || isNaN(horas) || horas < 1) {
           showConfirm("Atención", "Debes ingresar un nombre y horas válidas.", "danger");
           return;
        }

        const grado = (editingPlan.grados || []).find(g => g.anio === currentYearTab);
        if(grado) {
           grado.asignaturas.push({ nombre, horas });
           inpN.value = '';
           inpH.value = '';
           renderMaterias();
        }
     };
  }

  if(btnGuardarPlan) {
     btnGuardarPlan.onclick = async () => {
        const codigoForm = document.getElementById('ep-codigo').value.trim();
        const esp = document.getElementById('ep-especialidad').value.toUpperCase().trim();
        const men = document.getElementById('ep-mencion').value.toUpperCase().trim();
        const numA = parseInt(document.getElementById('ep-numanios').value) || 1;

        if(!codigoForm || !esp) {
           showConfirm("Atención", "Código y Especialidad son requeridos.", "danger");
           return;
        }

        btnGuardarPlan.disabled = true;
        btnGuardarPlan.innerText = 'Guardando...';

        try {
           // Compute global asignaturas array unique
           const asignaturasSet = new Set();
           (editingPlan.grados || []).forEach(g => {
              g.asignaturas.forEach(a => asignaturasSet.add(a.nombre));
           });

           const planFinal = {
              codigo: parseInt(codigoForm),
              especialidad: esp,
              mencion: men || null,
              numAnios: numA,
              grados: editingPlan.grados,
              asignaturas: Array.from(asignaturasSet)
           };

           const updates = {};
           
           if(editingPlan.isNew) {
              updates[`planes_estudio.${codigoForm}`] = planFinal;
           } else {
              // Edit existing
              if(codigoForm !== editingPlan.oldCodigo) {
                 // Changed code, delete old, create new
                 updates[`planes_estudio.${editingPlan.oldCodigo}`] = deleteField();
                 updates[`planes_estudio.${codigoForm}`] = planFinal;
              } else {
                 updates[`planes_estudio.${codigoForm}`] = planFinal;
              }
           }

           await safeUpdateDoc(doc(db, "sistema", "catalogos_maestros"), updates);
           
           // Reload
           await loadCatalogos();
           vistaEditor.style.display = 'none';
           vistaGrid.style.display = 'block';

        } catch(e) {
           console.error(e);
           showConfirm("Error", "Ocurrió un problema guardando el plan.", "danger");
        } finally {
           btnGuardarPlan.disabled = false;
           btnGuardarPlan.innerText = '\uD83D\uDCBE Guardar Plan';
        }
     };
  }


  // --- GESTOR DE BD: PLANTELES ---
  if (btnDescargarPlanteles && !btnDescargarPlanteles._hasListener) {
    btnDescargarPlanteles._hasListener = true;
    btnDescargarPlanteles.addEventListener('click', (e) => {
      e.preventDefault();
      abrirModalSeleccionarPlanteles();
    });
  }

  if (btnDescargarNominaMun && !btnDescargarNominaMun._hasListener) {
    btnDescargarNominaMun._hasListener = true;
    btnDescargarNominaMun.addEventListener('click', (e) => {
      e.preventDefault();
      abrirModalSeleccionarNomina();
    });
  }

  // Subtabs Logic
  document.querySelectorAll('.db-subtab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.db-subtab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.db-subtab').forEach(t => t.style.display = 'none');
      e.target.classList.add('active');
      document.getElementById(e.target.getAttribute('data-target')).style.display = 'block';
      if(e.target.getAttribute('data-target') === 'db-planteles') {
        if (currentPlanteles.length === 0) {
          loadPlanteles();
        } else {
          poblarFiltrosGeograficosTabla();
        }
      }
    });
  });

  function poblarFiltrosGeograficosTabla() {
    const selMun = document.getElementById('filtro-municipio-plantel');
    const selPar = document.getElementById('filtro-parroquia-plantel');
    if (!selMun || !selPar) return;

    const isMunAdmin = (userData?.rol === 'munadmin');
    const userMun = isMunAdmin 
      ? normalizarMunicipio(userData?.jerarquia?.municipio || userData?.municipio || '') 
      : null;

    if (isMunAdmin && userMun) {
      selMun.innerHTML = `<option value="${userMun}">🏢 Municipio ${userMun}</option>`;
      selMun.value = userMun;
      selMun.disabled = true;
      selMun.style.background = '#f1f5f9';
      selMun.style.cursor = 'not-allowed';
      actualizarParroquiasFiltro(userMun);
    } else {
      selMun.disabled = false;
      selMun.style.background = 'white';
      selMun.style.cursor = 'pointer';

      const municipios = getMunicipios();
      const valActualMun = selMun.value;

      selMun.innerHTML = '<option value="">🏢 Todos los Municipios (23)</option>' +
        '<option value="PLANTA_CENTRAL">🏛️ Planta Central (Zona Educativa)</option>' +
        municipios.map(m => `<option value="${m}">🏢 ${m}</option>`).join('');

      if (valActualMun && (municipios.includes(valActualMun) || valActualMun === 'PLANTA_CENTRAL')) {
        selMun.value = valActualMun;
        actualizarParroquiasFiltro(valActualMun);
      } else {
        selMun.value = '';
        actualizarParroquiasFiltro('');
      }
    }
  }

  function actualizarParroquiasFiltro(municipioSeleccionado) {
    const selPar = document.getElementById('filtro-parroquia-plantel');
    if (!selPar) return;

    if (municipioSeleccionado === 'PLANTA_CENTRAL' || municipioSeleccionado === 'PLANTA CENTRAL') {
      selPar.innerHTML = '<option value="">🏛️ Todas las Sedes / Divisiones Centrales</option>';
      selPar.value = '';
      return;
    }

    const munNorm = normalizarMunicipio(municipioSeleccionado || '');
    let parroquias = [];

    if (munNorm) {
      parroquias = getParroquias(munNorm);
    } else {
      const setPars = new Set();
      currentPlanteles.forEach(p => {
        if (p.parroquia && !esPlantaCentralPlantel(p)) setPars.add(p.parroquia.trim().toUpperCase());
      });
      parroquias = Array.from(setPars).sort((a, b) => a.localeCompare(b, 'es'));
    }

    const valActualPar = selPar.value;
    const labelPar = munNorm ? `📍 Todas las Parroquias (${parroquias.length})` : '📍 Todas las Parroquias';

    selPar.innerHTML = `<option value="">${labelPar}</option>` +
      parroquias.map(p => `<option value="${p}">📍 ${p}</option>`).join('');

    if (valActualPar && parroquias.includes(valActualPar)) {
      selPar.value = valActualPar;
    } else {
      selPar.value = '';
    }
  }

  async function loadPlanteles(forzarSync = false) {
    if(!gridPlanteles) return;
    try {
      if (!forzarSync && (!Array.isArray(currentPlanteles) || currentPlanteles.length === 0)) {
        gridPlanteles.innerHTML = `
          <div style="grid-column: 1 / -1; padding: 40px 20px; text-align: center; color: var(--text-muted);" class="glass-panel">
            <span style="font-size: 2rem; display: block; margin-bottom: 8px;">⏳</span>
            <p style="margin: 0; font-weight: 500;">Cargando planteles del estado...</p>
          </div>
        `;
      }

      const isMun = (userData?.rol === 'munadmin');
      const userMunNorm = isMun 
        ? normalizarMunicipio(userData?.jerarquia?.municipio || userData?.municipio || '') 
        : null;

      // Verificación de caché de sesión Zero-Cost (solo si no se fuerza sincronización directa)
      if (!forzarSync) {
        if (userMunNorm) {
          let plantelesEnCache = obtenerPlantelesMunCache(userMunNorm);
          if (!plantelesEnCache && Array.isArray(currentPlanteles) && currentPlanteles.length > 0) {
            const filt = currentPlanteles.filter(p => normalizarMunicipio(p.municipio || '') === userMunNorm && !p.es_planta && p.denominacion !== 'SEDE ADMINISTRATIVA' && !(p.codigos?.plantel || p.codigoDEA || p.id || '').startsWith('0012'));
            if (filt.length > 0) {
              plantelesEnCache = filt;
              guardarPlantelesMunCache(userMunNorm, plantelesEnCache);
            }
          }
          if (plantelesEnCache && plantelesEnCache.length > 0) {
            currentPlanteles = plantelesEnCache;
            poblarFiltrosGeograficosTabla();
            renderPlantelesList();
            return;
          }
        } else {
          let plantelesEnCache = obtenerPlantelesEstadalCache();
          if (!plantelesEnCache && Array.isArray(currentPlanteles) && currentPlanteles.length > 0) {
            plantelesEnCache = currentPlanteles;
            guardarPlantelesEstadalCache(currentPlanteles);
          }
          if (plantelesEnCache && plantelesEnCache.length > 0) {
            currentPlanteles = plantelesEnCache;
            poblarFiltrosGeograficosTabla();
            renderPlantelesList();
            return;
          }
        }
      }

      let q;
      if (userMunNorm) {
        // Zero-Cost Optimization (Spark): munadmin solo consulta los planteles de su municipio con variantes
        const variantesMun = getVariantesMunicipio(userMunNorm);
        if (variantesMun.length > 1) {
          q = query(collection(db, "planteles"), where("municipio", "in", variantesMun));
        } else {
          q = query(collection(db, "planteles"), where("municipio", "==", userMunNorm));
        }
      } else {
        q = collection(db, "planteles");
      }

      const snap = await getDocs(q);
      currentPlanteles = [];
      snap.forEach(doc => {
        const data = doc.data();
        // Doble validación en cliente con normalización
        if (userMunNorm) {
          const pMunNorm = normalizarMunicipio(data.municipio || '');
          if (pMunNorm !== userMunNorm) return;
          // Exclusión estricta de Planta Central / Zona Educativa para coordinaciones municipales
          if (data.es_planta || data.denominacion === 'SEDE ADMINISTRATIVA' || doc.id.startsWith('0012')) return;
        }
        currentPlanteles.push({ id: doc.id, ...data });
      });

      // Saneamiento proactivo de epónimos numéricos/fechas de Excel
      currentPlanteles.forEach(p => {
        const dea = (p.codigos?.plantel || p.codigoDEA || p.id || '').trim().toUpperCase();
        const corregido = CORRECCIONES_EPONIMOS_EXCEL[dea];
        if (corregido) {
          if (!p['nombre-plantel']) p['nombre-plantel'] = {};
          const epActual = (p['nombre-plantel']['nuevo-eponimo'] || p['nombre-plantel'].nuevo_eponimo || '').trim();
          if (!isNaN(Number(epActual)) || epActual.startsWith('-') || /^-?\d+$/.test(epActual) || epActual !== corregido.eponimo) {
            p['nombre-plantel']['nuevo-eponimo'] = corregido.eponimo;
            p['nombre-plantel'].nuevo_eponimo = corregido.eponimo;
            if (userData?.rol === 'superadmin' || userData?.rol === 'admin') {
              safeUpdateDoc(doc(db, "planteles", p.id), {
                'nombre-plantel.nuevo-eponimo': corregido.eponimo,
                'nombre-plantel.nuevo_eponimo': corregido.eponimo
              }).catch(err => console.warn(`[Saneamiento Epónimo] ${dea}:`, err));
            }
          }
        }
      });

      if (userMunNorm && currentPlanteles.length > 0) {
        guardarPlantelesMunCache(userMunNorm, currentPlanteles);
      } else if (!userMunNorm && currentPlanteles.length > 0) {
        guardarPlantelesEstadalCache(currentPlanteles);
      }

      // Si es superadmin o zonadmin y ya están los planteles en memoria, sincronizar tarjeta Matrícula Estadal
      const elMat = document.getElementById('stat-matricula');
      if (!isMun && elMat && Array.isArray(currentPlanteles) && currentPlanteles.length > 0) {
        let sumMatEst = 0;
        let hayMatEst = false;
        currentPlanteles.forEach(p => {
          const { tiene, total } = verificarPlantelTieneMatricula(p);
          if (tiene) {
            sumMatEst += (total || 0);
            hayMatEst = true;
          }
        });
        if (hayMatEst) {
          renderStatValue(elMat, sumMatEst);
        }
      }

      poblarFiltrosGeograficosTabla();
      renderPlantelesList();
    } catch(err) {
      console.error("Error loading planteles:", err);
      if(gridPlanteles) {
        gridPlanteles.innerHTML = `
          <div style="grid-column: 1 / -1; padding: 40px 20px; text-align: center; color: var(--danger);" class="glass-panel">
            <span style="font-size: 2rem; display: block; margin-bottom: 8px;">⚠️</span>
            <p style="margin: 0; font-weight: 500;">Error cargando planteles.</p>
          </div>
        `;
      }
    }
  }

  function renderPlantelesList() {
    if(!gridPlanteles) return;
    gridPlanteles.innerHTML = '';

    if (Array.isArray(currentPlanteles)) {
      currentPlanteles.forEach(normalizarPlantelConCorrecciones);
    }
    
    const isMunAdmin = (userData?.rol === 'munadmin');
    const userMun = isMunAdmin 
      ? normalizarMunicipio(userData?.jerarquia?.municipio || userData?.municipio || '') 
      : null;

    const selMunElem = document.getElementById('filtro-municipio-plantel');
    const selParElem = document.getElementById('filtro-parroquia-plantel');

    const filtroMun = (selMunElem && !selMunElem.disabled ? selMunElem.value : (userMun || '')).trim().toUpperCase();
    const filtroPar = (selParElem ? selParElem.value : '').trim().toUpperCase();
    const isPlanta = (filtroMun === 'PLANTA_CENTRAL' || filtroMun === 'PLANTA CENTRAL');

    if (inpBuscarPlantel) {
      if (isPlanta) {
        inpBuscarPlantel.placeholder = 'Buscar sede, división o código en Planta Central...';
      } else {
        const munTexto = userMun || filtroMun;
        inpBuscarPlantel.placeholder = munTexto 
          ? `Buscar por DEA o epónimo en ${munTexto}...` 
          : `Buscar por DEA o epónimo...`;
      }
    }

    if (btnLimpiarBuscarPlantel && inpBuscarPlantel) {
      btnLimpiarBuscarPlantel.style.display = inpBuscarPlantel.value ? 'inline-flex' : 'none';
    }

    const term = inpBuscarPlantel ? inpBuscarPlantel.value.toLowerCase().trim() : '';
    let filtered = currentPlanteles;

    // 1. Filtrado por Municipio / Planta Central
    if (isPlanta) {
      filtered = filtered.filter(p => esPlantaCentralPlantel(p));
    } else if (userMun) {
      filtered = filtered.filter(p => normalizarMunicipio(p.municipio || '') === userMun && !esPlantaCentralPlantel(p) && !p.es_demo && !p.id?.startsWith('DEMO'));
    } else if (filtroMun) {
      const fNorm = normalizarMunicipio(filtroMun);
      filtered = filtered.filter(p => {
        if (normalizarMunicipio(p.municipio || '') !== fNorm) return false;
        if (fNorm === 'LIBERTADOR' && esPlantaCentralPlantel(p)) return false;
        return true;
      });
    }

    // 2. Filtrado en Cascada por Parroquia
    if (filtroPar && !isPlanta) {
      filtered = filtered.filter(p => (p.parroquia || '').trim().toUpperCase() === filtroPar);
    }

    // 3. Filtrado por texto de búsqueda (DEA, epónimo, nominal, municipio, parroquia)
    if(term) {
      filtered = filtered.filter(p => {
         const d = (p.codigos?.plantel || p.id || '').toLowerCase();
         const ep = (obtenerEponimoLimpioPlantel(p)).toLowerCase();
         const n = (p['nombre-plantel']?.nominal || '').toLowerCase();
         const m = (p.municipio || '').toLowerCase();
         const pr = (p.parroquia || '').toLowerCase();
         return d.includes(term) || ep.includes(term) || n.includes(term) || m.includes(term) || pr.includes(term);
      });
    }

    // 4. Ordenar alfabéticamente por Nuevo Epónimo (o nombre visible)
    filtered.sort((a, b) => {
      const epA = obtenerEponimoLimpioPlantel(a);
      const epB = obtenerEponimoLimpioPlantel(b);
      return epA.localeCompare(epB, 'es', { sensitivity: 'base' });
    });

    // Actualizar indicador dinámico de conteo
    const elContador = document.getElementById('contador-planteles-badge');
    if (elContador) {
      if (isPlanta) {
        elContador.innerHTML = `🏛️ <strong>${filtered.length.toLocaleString()}</strong> sedes y divisiones encontradas en <em>Planta Central (Zona Educativa)</em>`;
      } else {
        const ambitoTexto = userMun || filtroMun;
        let labelAmbito = ambitoTexto ? `Municipio ${ambitoTexto}` : 'Todo el Estado Mérida';
        if (filtroPar) labelAmbito += ` (Parroquia ${filtroPar})`;
        elContador.innerHTML = `🏫 <strong>${filtered.length.toLocaleString()}</strong> planteles encontrados en <em>${labelAmbito}</em>`;
      }
    }

    if(filtered.length === 0) {
      let msgVacio;
      if (isPlanta) {
        msgVacio = 'No se encontraron sedes o dependencias en Planta Central con los criterios seleccionados.';
      } else {
        const munTexto = userMun || filtroMun;
        msgVacio = munTexto 
          ? `No se encontraron planteles en el municipio ${munTexto}${filtroPar ? ' (Parroquia ' + filtroPar + ')' : ''}.` 
          : 'No se encontraron planteles con los criterios seleccionados.';
      }
      gridPlanteles.innerHTML = `
        <div style="grid-column: 1 / -1; padding: 40px 20px; text-align: center; color: var(--text-muted);" class="glass-panel">
          <span style="font-size: 2rem; display: block; margin-bottom: 8px;">🔍</span>
          <p style="margin: 0; font-size: 0.95rem; font-weight: 500;">${msgVacio}</p>
          <span style="font-size: 0.8rem; color: #94a3b8; display: block; margin-top: 6px;">Intenta ajustar los filtros de municipio, parroquia o búsqueda.</span>
        </div>
      `;
      return;
    }

    filtered.forEach(p => {
       const card = document.createElement('div');
       card.className = 'plantel-card-item glass-panel';
       const eponimoVal = obtenerEponimoLimpioPlantel(p);
       const nominalVal = (p['nombre-plantel']?.nominal || '').trim();
       const textoPrincipal = eponimoVal || nominalVal || 'SIN NOMBRE';
       const isDemo = p.es_demo || p.id?.startsWith('DEMO');
       const badgeDemo = isDemo ? `<span style="background: #fdf4ff; color: #a21caf; border: 1px solid #f0abfc; padding: 2px 6px; border-radius: 4px; font-size: 0.72rem; font-weight: bold;">🧪 Demo</span>` : '';
       const esSedePlanta = esPlantaCentralPlantel(p);
       const badgePlanta = esSedePlanta ? `<span style="background: #f3e8ff; color: #7e22ce; border: 1px solid #d8b4fe; padding: 2px 8px; border-radius: 4px; font-size: 0.72rem; font-weight: 700;">🏛️ PLANTA CENTRAL</span>` : '';
       
       const subtextoNominal = (nominalVal && (!eponimoVal || eponimoVal.toUpperCase() !== nominalVal.toUpperCase()))
         ? `<div style="font-size: 0.78rem; color: #64748b; font-weight: 500; margin-top: 2px; line-height: 1.3;">Nominal: ${nominalVal}</div>`
         : (nominalVal ? `<div style="font-size: 0.78rem; color: #94a3b8; margin-top: 2px; line-height: 1.3;">${nominalVal}</div>` : '');

       const deaVal = (p.codigos?.plantel || p.codigoDEA || p.codigo_plantel || p.id || 'N/A').trim().toUpperCase();

       const botonesAccionHtml = isMunAdmin
         ? `
           <button class="btn-plantel-action btn-ficha-plantel" data-id="${p.id}" data-dea="${deaVal}" title="Ver Ficha y Expediente de Auditoría" style="flex: 1; padding: 8px 14px; font-size: 0.84rem; font-weight: 600; border-radius: 8px; border: 1px solid #bfdbfe; background: #eff6ff; color: #1d4ed8; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px;">
             📋 Ficha
           </button>
         `
         : `
           <button class="btn-plantel-action btn-ficha-plantel" data-id="${p.id}" data-dea="${deaVal}" title="Ver Ficha y Expediente de Auditoría" style="flex: 1; padding: 8px 12px; font-size: 0.84rem; font-weight: 600; border-radius: 8px; border: 1px solid #bfdbfe; background: #eff6ff; color: #1d4ed8; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px;">
             📋 Ficha
           </button>
           <button class="btn-plantel-action btn-edit-plantel" data-id="${p.id}" title="Editar Plantel" style="flex: 1; padding: 8px 12px; font-size: 0.84rem; font-weight: 600; border-radius: 8px; border: 1px solid #fed7aa; background: #fff7ed; color: #c2410c; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px;">
             ✏️ Editar
           </button>
           <button class="btn-plantel-action btn-del-plantel" data-id="${p.id}" title="Eliminar Plantel" style="padding: 8px 12px; font-size: 0.84rem; font-weight: 600; border-radius: 8px; border: 1px solid #fecaca; background: #fef2f2; color: #b91c1c; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px;">
             🗑️
           </button>
         `;

       card.innerHTML = `
         <div>
           <!-- Cabecera de Ficha: DEA y Dependencia / Demo -->
           <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 8px;">
             <span style="background: rgba(37,99,235,0.1); color: var(--primary-color); padding: 4px 10px; border-radius: 6px; font-size: 0.82rem; font-weight: 700; letter-spacing: 0.5px;">
               ${deaVal}
             </span>
             <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
               ${p.dependencia ? `<span style="background: #f1f5f9; color: #475569; padding: 3px 8px; border-radius: 4px; font-size: 0.72rem; font-weight: 600;">${p.dependencia}</span>` : ''}
               ${badgePlanta}
               ${badgeDemo}
             </div>
           </div>

           <!-- Epónimo y Nominal -->
           <h3 style="margin: 0 0 4px 0; font-size: 1rem; font-weight: 700; color: var(--text-main); line-height: 1.35;">
             ${textoPrincipal}
           </h3>
           ${subtextoNominal}

           <!-- Ubicación Geográfica y Nivel -->
           <div style="margin-top: 10px; padding-top: 10px; border-top: 1px solid rgba(226, 232, 240, 0.8); font-size: 0.82rem; color: var(--text-muted); display: flex; flex-direction: column; gap: 4px;">
             <div style="display: flex; align-items: center; gap: 6px;">
               <span style="font-size: 0.9rem;">${esSedePlanta ? '🏛️' : '📍'}</span>
               <span style="font-weight: 500; color: ${esSedePlanta ? '#7e22ce' : '#334155'};">${esSedePlanta ? 'Sede Administrativa Central (Zona Educativa)' : (p.municipio || 'N/A')}</span>
               <span style="color: #cbd5e1;">•</span>
               <span>${esSedePlanta ? 'Despacho Central' : `Parroquia ${p.parroquia || 'N/A'}`}</span>
             </div>
             ${p.nivel && p.nivel !== 'N/A' ? `
             <div style="display: flex; align-items: center; gap: 6px; color: #64748b;">
               <span style="font-size: 0.9rem;">📚</span>
               <span>${p.nivel}</span>
             </div>` : ''}
           </div>
         </div>

         <!-- Botones de Acción (los 3 botones requeridos) -->
         <div class="plantel-actions-cell" style="display: flex; gap: 8px; margin-top: 14px; padding-top: 12px; border-top: 1px solid rgba(226, 232, 240, 0.8); align-items: center;">
           ${botonesAccionHtml}
         </div>
       `;
       gridPlanteles.appendChild(card);
    });

    // Attach events
    gridPlanteles.querySelectorAll('.btn-ficha-plantel').forEach(b => {
       b.onclick = () => {
         const id = b.getAttribute('data-id');
         const dea = b.getAttribute('data-dea') || id;
         const plantel = currentPlanteles.find(x => x.id === id || x.codigos?.plantel === dea);
         abrirFichaAuditoria(dea, plantel);
       };
    });

    gridPlanteles.querySelectorAll('.btn-edit-plantel').forEach(b => {
       b.onclick = () => {
         const id = b.getAttribute('data-id');
         const plantel = currentPlanteles.find(x => x.id === id);
         openPlantelModal(plantel);
       };
    });

    gridPlanteles.querySelectorAll('.btn-del-plantel').forEach(b => {
       b.onclick = async () => {
         const id = b.getAttribute('data-id');
         const plantel = currentPlanteles.find(x => x.id === id);
         const epDel = obtenerEponimoLimpioPlantel(plantel) || 'Plantel';
         const ok = await showConfirm("Eliminar Plantel", `¿Estás seguro de eliminar el plantel ${epDel}? Esta acción es irreversible.`, "danger");
         if(ok) {
            try {
              b.disabled = true;
              b.innerText = '...';
              await deleteDoc(doc(db, "planteles", id));
              
              // Actualizar en memoria y limpiar cachés de sesión inmediatamente
              currentPlanteles = currentPlanteles.filter(x => x.id !== id && x.codigos?.plantel !== id);
              limpiarPlantelesEstadalCache();
              guardarPlantelesEstadalCache(currentPlanteles);
              if (plantel?.municipio) {
                limpiarPlantelesMunCache(plantel.municipio);
              }
              if (window._cacheSupervision) {
                delete window._cacheSupervision[id];
                if (plantel?.codigos?.plantel) delete window._cacheSupervision[plantel.codigos.plantel];
              }
              poblarFiltrosGeograficosTabla();
              renderPlantelesList();
              showToast("Plantel eliminado con éxito", "success");
            } catch(delErr) {
              console.error(delErr);
              showConfirm("Error", "Ocurrió un problema eliminando el plantel.", "danger");
              b.disabled = false;
              b.innerText = '🗑️';
            }
         }
       };
    });
  }

  if (inpBuscarPlantel) {
    inpBuscarPlantel.addEventListener('input', () => {
      if (btnLimpiarBuscarPlantel) {
        btnLimpiarBuscarPlantel.style.display = inpBuscarPlantel.value ? 'inline-flex' : 'none';
      }
      renderPlantelesList();
    });
  }

  if (btnLimpiarBuscarPlantel) {
    btnLimpiarBuscarPlantel.addEventListener('click', () => {
      if (inpBuscarPlantel) {
        inpBuscarPlantel.value = '';
        btnLimpiarBuscarPlantel.style.display = 'none';
        inpBuscarPlantel.focus();
      }
      renderPlantelesList();
    });
  }

  if(selFiltroMunicipio) {
    selFiltroMunicipio.addEventListener('change', () => {
      const munElegido = selFiltroMunicipio.value;
      actualizarParroquiasFiltro(munElegido);
      renderPlantelesList();
    });
  }

  if(selFiltroParroquia) {
    selFiltroParroquia.addEventListener('change', renderPlantelesList);
  }

  const btnRefrescarPlanteles = document.getElementById('btn-refrescar-planteles');
  if (btnRefrescarPlanteles) {
    btnRefrescarPlanteles.addEventListener('click', async () => {
      btnRefrescarPlanteles.disabled = true;
      const origHtml = btnRefrescarPlanteles.innerHTML;
      btnRefrescarPlanteles.innerHTML = '🔄 Sincronizando...';
      try {
        limpiarPlantelesEstadalCache();
        const userMun = (userData?.rol === 'munadmin') 
          ? (userData?.jerarquia?.municipio || userData?.municipio || '').trim().toUpperCase() 
          : null;
        if (userMun) limpiarPlantelesMunCache(userMun);
        await loadPlanteles(true);
        showToast("Planteles sincronizados directamente con el servidor", "success");
      } catch (errSync) {
        console.error("Error sincronizando planteles:", errSync);
        showToast("Error al sincronizar con el servidor", "error");
      } finally {
        btnRefrescarPlanteles.disabled = false;
        btnRefrescarPlanteles.innerHTML = origHtml;
      }
    });
  }

  function asegurarOpcionEnSelect(selectElem, valor) {
    if (!selectElem) return;
    const valUpper = (valor || '').toString().trim().toUpperCase();
    if (!valUpper) {
      selectElem.value = '';
      return;
    }
    const existe = Array.from(selectElem.options).some(opt => opt.value.toUpperCase() === valUpper);
    if (!existe) {
      const opt = document.createElement('option');
      opt.value = valUpper;
      opt.textContent = valUpper;
      selectElem.appendChild(opt);
    }
    selectElem.value = valUpper;
  }

  function poblarSelectoresPlantel() {
    let catData = null;
    try {
      const raw = localStorage.getItem('sgh_catalogos');
      if (raw) catData = JSON.parse(raw);
    } catch(e) {
      console.warn("Aviso leyendo sgh_catalogos de localStorage:", e);
    }

    if (!catData && typeof catalogosGlobal === 'object' && Object.keys(catalogosGlobal).length > 0) {
      catData = catalogosGlobal;
    }

    if (!catData || typeof catData !== 'object') {
      catData = {};
    }

    const ld = catData.listas_desplegables || {};

    // 1. Ubicación Geográfica desde sgh_catalogos
    const ubicaciones = (Array.isArray(catData.ubicacion) && catData.ubicacion.length > 0) 
      ? catData.ubicacion 
      : (Array.isArray(ld.ubicacion) && ld.ubicacion.length > 0 ? ld.ubicacion : ["URBANO", "RURAL"]);
    const selUbicacion = document.getElementById('p-ubicacion');
    if (selUbicacion) {
      selUbicacion.innerHTML = '<option value="">-- SELECCIONE UBICACIÓN --</option>' +
        ubicaciones.map(u => `<option value="${u}">${u}</option>`).join('');
    }

    // 2. Nivel Educativo desde sgh_catalogos
    const niveles = (Array.isArray(ld.niveles_educativos) && ld.niveles_educativos.length > 0)
      ? ld.niveles_educativos
      : (Array.isArray(catData.nivel_modalidad?.niveles) ? catData.nivel_modalidad.niveles : []);
    const selNivel = document.getElementById('p-nivel');
    if (selNivel) {
      selNivel.innerHTML = '<option value="">-- SELECCIONE NIVEL --</option>' +
        niveles.map(n => `<option value="${n}">${n}</option>`).join('');
    }

    // 3. Modalidad desde sgh_catalogos
    const modalidades = (Array.isArray(ld.modalidades) && ld.modalidades.length > 0)
      ? ld.modalidades
      : (Array.isArray(catData.nivel_modalidad?.modalidades) ? catData.nivel_modalidad.modalidades : []);
    const selModalidad = document.getElementById('p-modalidad');
    if (selModalidad) {
      selModalidad.innerHTML = '<option value="">-- NINGUNA / REGULAR --</option>' +
        modalidades.map(m => `<option value="${m}">${m}</option>`).join('');
    }

    // 4. Turnos desde sgh_catalogos
    const turnos = (Array.isArray(catData.turnos) && catData.turnos.length > 0)
      ? catData.turnos
      : (Array.isArray(ld.turnos) && ld.turnos.length > 0 ? ld.turnos : ["MAÑANA", "TARDE", "DOBLE TURNO", "NOCTURNO", "SABATINO"]);
    const selTurno = document.getElementById('p-turno');
    if (selTurno) {
      selTurno.innerHTML = '<option value="">-- SELECCIONE TURNO --</option>' +
        turnos.map(t => `<option value="${t}">${t}</option>`).join('');
    }

    // 5. Dependencia desde sgh_catalogos
    const dependencias = (Array.isArray(ld.dependencia) && ld.dependencia.length > 0)
      ? ld.dependencia
      : (Array.isArray(catData.dependencia) && catData.dependencia.length > 0 ? catData.dependencia : ["NACIONAL", "ESTADAL", "MUNICIPAL", "SUBVENCIONADA", "PRIVADO", "AUTONOMA"]);
    const selDep = document.getElementById('p-dependencia');
    if (selDep) {
      const valActual = selDep.value;
      selDep.innerHTML = '<option value="">-- SELECCIONE DEPENDENCIA --</option>' +
        dependencias.map(d => `<option value="${d}">${d}</option>`).join('');
      if (valActual) selDep.value = valActual;
    }

    // 6. Municipios desde catalogo geografico
    const userMun = (userData?.rol === 'munadmin') 
      ? (userData?.jerarquia?.municipio || userData?.municipio || '').trim().toUpperCase() 
      : null;
    const selMun = document.getElementById('p-municipio');
    if (selMun) {
      const muns = getMunicipios();
      selMun.innerHTML = '<option value="">-- SELECCIONE MUNICIPIO --</option>' +
        muns.map(m => `<option value="${m}">${m}</option>`).join('');
      if (userMun) {
        const normUserMun = normalizarMunicipio(userMun);
        asegurarOpcionEnSelect(selMun, normUserMun);
        selMun.value = normUserMun;
        selMun.disabled = true;
        actualizarParroquiasModal(normUserMun);
      } else {
        selMun.disabled = false;
      }
    }
  }

  function actualizarParroquiasModal(munSeleccionado, parroquiaPrevia = '') {
    const selPar = document.getElementById('p-parroquia');
    if (!selPar) return;
    if (!munSeleccionado) {
      selPar.innerHTML = '<option value="">-- PRIMERO SELECCIONE UN MUNICIPIO --</option>';
      return;
    }
    const parroquias = getParroquias(munSeleccionado);
    selPar.innerHTML = '<option value="">-- SELECCIONE PARROQUIA --</option>' +
      parroquias.map(p => `<option value="${p}">${p}</option>`).join('');
    if (parroquiaPrevia) {
      asegurarOpcionEnSelect(selPar, parroquiaPrevia);
      selPar.value = parroquiaPrevia;
    }
  }

  const selMunModal = document.getElementById('p-municipio');
  if (selMunModal) {
    selMunModal.addEventListener('change', (e) => {
      actualizarParroquiasModal(e.target.value);
    });
  }

  // Inicializar selectores desde sgh_catalogos
  poblarSelectoresPlantel();

  // --- GESTOR DE PLANES DE ESTUDIO DEL PLANTEL ---
  const PLANES_ESTUDIO_FALLBACK = {
    "20000": { codigo: 20000, especialidad: null, mencion: null, nombre: "EDUCACIÓN INICIAL" },
    "21000": { codigo: 21000, especialidad: null, mencion: null, nombre: "EDUCACIÓN PRIMARIA" },
    "31059": { codigo: 31059, especialidad: "MEDIA GENERAL", mencion: "CIENCIAS" },
    "31060": { codigo: 31060, especialidad: "MEDIA GENERAL", mencion: "CIENCIAS Y TECNOLOGIA" },
    "41048": { codigo: 41048, especialidad: "AGROPECUARIA", mencion: "ECOTURISMO" },
    "41049": { codigo: 41049, especialidad: "AGROPECUARIA", mencion: "CIENCIAS AGRÍCOLAS Y PECUARIAS" },
    "41052": { codigo: 41052, especialidad: "AGROPECUARIA", mencion: "TECNOLOGÍA DE LOS ALIMENTOS" },
    "41056": { codigo: 41056, especialidad: "AGROPECUARIA", mencion: "CIENCIAS AGRÍCOLAS, OPCIÓN CACAO" },
    "42000": { codigo: 42000, especialidad: "HIDROCARBUROS", mencion: "PETRÓLEO Y GAS NATURAL" },
    "43291": { codigo: 43291, especialidad: "INDUSTRIAL", mencion: "ELECTRÓNICA" },
    "43292": { codigo: 43292, especialidad: "INDUSTRIAL", mencion: "CONSTRUCCIÓN CIVIL" },
    "43293": { codigo: 43293, especialidad: "INDUSTRIAL", mencion: "MECÁNICA TÉRMICA" },
    "43294": { codigo: 43294, especialidad: "INDUSTRIAL", mencion: "MECATRONICA" },
    "43295": { codigo: 43295, especialidad: "INDUSTRIAL", mencion: "METALMECÁNICA" },
    "43298": { codigo: 43298, especialidad: "INDUSTRIAL", mencion: "TELEMATICA" },
    "44001": { codigo: 44001, especialidad: "TRANSPORTE MULTIMODAL", mencion: "TRANSPORTE TERRESTRE" },
    "44004": { codigo: 44004, especialidad: "TRANSPORTE MULTIMODAL", mencion: "AERONÁUTICAS, OPCIÓN SERVICIOS AÉREOS" },
    "45041": { codigo: 45041, especialidad: "SALUD", mencion: "ENFERMERÍA" },
    "45043": { codigo: 45043, especialidad: "SALUD", mencion: "FARMACIA" },
    "45045": { codigo: 45045, especialidad: "SALUD", mencion: "LABORATORIO CLÍNICO" },
    "45049": { codigo: 45049, especialidad: "SALUD", mencion: "REGISTRO Y ESTADÍSTICA DE SALUD" },
    "46067": { codigo: 46067, especialidad: "ECONOMÍA SOCIAL", mencion: "ADMINISTRACIÓN" },
    "46068": { codigo: 46068, especialidad: "ECONOMÍA SOCIAL", mencion: "ADUANA" },
    "46069": { codigo: 46069, especialidad: "ECONOMÍA SOCIAL", mencion: "ECONOMÍA DIGITAL" },
    "46070": { codigo: 46070, especialidad: "ECONOMÍA SOCIAL", mencion: "CONTABILIDAD" },
    "46071": { codigo: 46071, especialidad: "ECONOMÍA SOCIAL", mencion: "TURISMO" },
    "48069": { codigo: 48069, especialidad: "ARTE", mencion: "ARTES AUDIOVISUALES" },
    "49000": { codigo: 49000, especialidad: "EDUCACIÓN FÍSICA", mencion: "PROMOCIÓN DEL ENTRENAMIENTO DEPORTIVO" },
    "49001": { codigo: 49001, especialidad: "EDUCACIÓN FÍSICA", mencion: "PROMOCIÓN DE LA ACTIVIDAD FÍSICA Y RECREACIÓN" }
  };

  function obtenerPlanesEstudioCatalogo() {
    let planes = null;
    try {
      const raw = localStorage.getItem('sgh_catalogos');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.planes_estudio && Object.keys(parsed.planes_estudio).length > 0) {
          planes = parsed.planes_estudio;
        }
      }
    } catch(e) {}
    if (!planes && typeof catalogosGlobal === 'object' && catalogosGlobal.planes_estudio && Object.keys(catalogosGlobal.planes_estudio).length > 0) {
      planes = catalogosGlobal.planes_estudio;
    }
    return planes || PLANES_ESTUDIO_FALLBACK;
  }

  function actualizarContadorPlanes() {
    const total = document.querySelectorAll('.chk-plan-item:checked').length;
    const badge = document.getElementById('p-planes-counter');
    if (badge) {
      badge.textContent = `${total} seleccionado${total === 1 ? '' : 's'}`;
    }
  }

  function poblarCheckboxesPlanes(planesActivos = {}) {
    const container = document.getElementById('plantel-planes-container');
    if (!container) return;
    
    const allPlanes = obtenerPlanesEstudioCatalogo();
    container.innerHTML = '';

    const keys = Object.keys(allPlanes).sort((a, b) => Number(a) - Number(b));
    if (keys.length === 0) {
      container.innerHTML = '<p style="color:var(--text-muted); font-size:0.85rem; grid-column: 1 / -1; margin:0;">No hay planes de estudio registrados.</p>';
      actualizarContadorPlanes();
      return;
    }

    keys.forEach(planCod => {
      const planData = allPlanes[planCod] || {};
      const isChecked = Boolean(planesActivos && (planesActivos.hasOwnProperty(planCod) || planesActivos[planCod] !== undefined));
      
      let desc = '';
      if (planCod === '20000') desc = 'EDUCACIÓN INICIAL';
      else if (planCod === '21000') desc = 'EDUCACIÓN PRIMARIA';
      else if (planData.mencion && planData.especialidad) desc = `${planData.especialidad} - ${planData.mencion}`;
      else if (planData.mencion) desc = planData.mencion;
      else if (planData.especialidad) desc = planData.especialidad;
      else if (planData.nombre) desc = planData.nombre;
      else desc = 'PLAN REGULAR';

      const label = document.createElement('label');
      label.style.cssText = `
        display: flex;
        align-items: flex-start;
        gap: 8px;
        font-size: 0.8rem;
        cursor: pointer;
        padding: 8px 10px;
        border-radius: 6px;
        background: white;
        border: 1px solid #e2e8f0;
        transition: all 0.15s ease;
      `;
      label.onmouseover = () => { label.style.borderColor = 'var(--primary-color)'; label.style.background = '#f1f5f9'; };
      label.onmouseout = () => { label.style.borderColor = '#e2e8f0'; label.style.background = 'white'; };

      label.innerHTML = `
        <input type="checkbox" class="chk-plan-item" value="${planCod}" ${isChecked ? 'checked' : ''}
          style="margin-top: 2px; width: 16px; height: 16px; cursor: pointer; accent-color: var(--primary-color);">
        <div style="line-height: 1.25;">
          <strong style="color: var(--text-main); font-size: 0.85rem; display: block;">${planCod}</strong>
          <span style="color: var(--text-muted); font-size: 0.72rem; display: block; margin-top: 2px;">${desc}</span>
        </div>
      `;

      const inputChk = label.querySelector('input');
      inputChk.addEventListener('change', actualizarContadorPlanes);

      container.appendChild(label);
    });

    actualizarContadorPlanes();
  }

  function actualizarReglasNivelModalidadPlanes() {
    const selMod = document.getElementById('p-modalidad');
    const badgeReq = document.getElementById('p-planes-req-badge');
    const infoMsg = document.getElementById('p-planes-info-msg');

    const modVal = (selMod?.value || '').trim().toUpperCase();
    const esEspecialOAdulto = modVal.includes('ESPECIAL') || modVal.includes('ADULTO');

    if (badgeReq) {
      badgeReq.style.display = esEspecialOAdulto ? 'none' : 'inline';
    }
    if (infoMsg) {
      if (esEspecialOAdulto) {
        infoMsg.style.display = 'block';
        infoMsg.textContent = `Modalidad ${modVal.includes('ESPECIAL') ? 'Especial' : 'Adulto'} seleccionada: La selección de Planes de Estudio es opcional.`;
      } else {
        infoMsg.style.display = 'none';
      }
    }
  }

  function cerrarModalPlantel() {
     if (modalPlantel) {
       modalPlantel.style.display = 'none';
       modalPlantel.scrollTop = 0;
       if (modalPlantel.scrollTo) modalPlantel.scrollTo(0, 0);
       const card = modalPlantel.querySelector('.lock-card');
       if (card) {
         card.scrollTop = 0;
         if (card.scrollTo) card.scrollTo(0, 0);
       }
       const planesContainer = document.getElementById('plantel-planes-container');
       if (planesContainer) {
         planesContainer.scrollTop = 0;
         if (planesContainer.scrollTo) planesContainer.scrollTo(0, 0);
       }
     }
  }

  function openPlantelModal(plantel = null) {
     const isMunAdmin = userData?.rol === 'munadmin';
     const isZonAdmin = userData?.rol === 'zonadmin';
     const isSuperAdmin = userData?.rol === 'superadmin' || userData?.rol === 'admin';

     if (isMunAdmin) {
       showAlert("Acceso Restringido", "La modificación de datos institucionales de planteles corresponde al Director del Plantel o a las autoridades zonales.", "warning");
       return;
     }
     if (!plantel && !isSuperAdmin && !isZonAdmin) {
       showAlert("Acceso Restringido", "Solo los usuarios Superadmin y Coordinador Zonal tienen permisos para crear nuevos planteles.", "warning");
       return;
     }
     formPlantel.reset();
     document.getElementById('p-uid').value = '';
     document.getElementById('modal-plantel-title').innerText = plantel ? 'Editar Plantel' : 'Nuevo Plantel';
     
     // Poblar los selectores dinámicamente desde sgh_catalogos
     poblarSelectoresPlantel();

     const userMun = (userData?.rol === 'munadmin') 
       ? (userData?.jerarquia?.municipio || userData?.municipio || '').trim().toUpperCase() 
       : null;
     const selMun = document.getElementById('p-municipio');

     if(plantel) {
       document.getElementById('p-uid').value = plantel.id;
       document.getElementById('p-codigo').value = plantel.codigos?.plantel || plantel.codigoPlantel || plantel.codigoDEA || plantel.id || '';
       document.getElementById('p-estadistico').value = plantel.codigos?.estadistico || '';
       document.getElementById('p-denominacion').value = plantel.denominacion || '';
       
       const nomVal = (typeof plantel['nombre-plantel'] === 'object' && plantel['nombre-plantel'] !== null)
         ? (plantel['nombre-plantel'].nominal || '')
         : (plantel.nombre_plantel || (typeof plantel['nombre-plantel'] === 'string' ? plantel['nombre-plantel'] : '') || plantel.nombre || '');
       document.getElementById('p-nominal').value = nomVal;
       document.getElementById('p-eponimo').value = obtenerEponimoLimpioPlantel(plantel);
       
       const munVal = normalizarMunicipio(plantel.municipio || userMun || '');
       if (selMun) {
         asegurarOpcionEnSelect(selMun, munVal);
         selMun.value = munVal;
         selMun.disabled = !!userMun;
       }
       const parVal = (plantel.parroquia || '').trim().toUpperCase();
       actualizarParroquiasModal(munVal, parVal);
       
       // Dependencia desde sgh_catalogos
       asegurarOpcionEnSelect(document.getElementById('p-dependencia'), plantel.dependencia || 'NACIONAL');
       document.getElementById('p-cod-dependencia').value = plantel.codigos?.dependencia?.[0] || '';
       
       // Ubicación Geográfica
       const ubicVal = plantel['ubicacion-geografica'] || plantel.ubicacion || '';
       asegurarOpcionEnSelect(document.getElementById('p-ubicacion'), ubicVal);

       // Nivel
       const nivelVal = plantel.nivel || '';
       asegurarOpcionEnSelect(document.getElementById('p-nivel'), nivelVal);

       // Modalidad
       const modVal = plantel.modalidad || '';
       asegurarOpcionEnSelect(document.getElementById('p-modalidad'), modVal);

       // Turno
       const turnoVal = plantel['turno-plantel'] || plantel.turno || '';
       asegurarOpcionEnSelect(document.getElementById('p-turno'), turnoVal);

       // Metros Cuadrados
       const m2Val = (plantel.metros2 !== undefined && plantel.metros2 !== null) ? plantel.metros2 :
                     ((plantel['metros-cuadrados'] !== undefined && plantel['metros-cuadrados'] !== null) ? plantel['metros-cuadrados'] : (plantel.metros_cuadrados ?? ''));
       document.getElementById('p-metros-cuadrados').value = (m2Val !== '' && m2Val !== null && m2Val !== undefined) ? m2Val : '';

       // Observaciones
       document.getElementById('p-observaciones').value = plantel.observaciones || '';

       // Planes de Estudio activos del plantel
       const planesDelPlantel = plantel['planes-estudio'] || plantel.planes_estudio || {};
       poblarCheckboxesPlanes(planesDelPlantel);

     } else {
       if (selMun) {
         if (userMun) {
           const normUserMun = normalizarMunicipio(userMun);
           asegurarOpcionEnSelect(selMun, normUserMun);
           selMun.value = normUserMun;
           selMun.disabled = true;
           actualizarParroquiasModal(normUserMun);
         } else {
           selMun.value = '';
           selMun.disabled = false;
           actualizarParroquiasModal('');
         }
       }
       document.getElementById('p-ubicacion').value = '';
       document.getElementById('p-nivel').value = '';
       document.getElementById('p-modalidad').value = '';
       document.getElementById('p-turno').value = '';
       document.getElementById('p-metros-cuadrados').value = '';
       document.getElementById('p-observaciones').value = '';
       
       // Sin planes para nuevo plantel
       poblarCheckboxesPlanes({});
     }
     
     // Sincronizar reglas visuales según la modalidad cargada o seleccionada
     actualizarReglasNivelModalidadPlanes();
     modalPlantel.style.display = 'flex';
     const resetScroll = () => {
       modalPlantel.scrollTop = 0;
       if (modalPlantel.scrollTo) modalPlantel.scrollTo(0, 0);
       const card = modalPlantel.querySelector('.lock-card');
       if (card) {
         card.scrollTop = 0;
         if (card.scrollTo) card.scrollTo(0, 0);
       }
       const planesContainer = document.getElementById('plantel-planes-container');
       if (planesContainer) {
         planesContainer.scrollTop = 0;
         if (planesContainer.scrollTo) planesContainer.scrollTo(0, 0);
       }
     };
     resetScroll();
     requestAnimationFrame(() => {
       resetScroll();
       setTimeout(resetScroll, 50);
       setTimeout(resetScroll, 150);
     });
  }

  const selNivelInput = document.getElementById('p-nivel');
  const selModInput = document.getElementById('p-modalidad');
  if (selNivelInput) selNivelInput.addEventListener('change', actualizarReglasNivelModalidadPlanes);
  if (selModInput) selModInput.addEventListener('change', actualizarReglasNivelModalidadPlanes);

  if(document.getElementById('btn-nuevo-plantel')) {
    document.getElementById('btn-nuevo-plantel').addEventListener('click', () => openPlantelModal(null));
  }
  
  if(document.getElementById('btn-cerrar-modal-plantel')) {
    document.getElementById('btn-cerrar-modal-plantel').addEventListener('click', cerrarModalPlantel);
  }
  if(document.getElementById('btn-cancelar-plantel')) {
    document.getElementById('btn-cancelar-plantel').addEventListener('click', cerrarModalPlantel);
  }
  if(modalPlantel) {
    modalPlantel.addEventListener('click', (e) => {
      if(e.target === modalPlantel) cerrarModalPlantel();
    });
  }

  /**
   * Migración en Cascada Automática de DEA (Opción 2)
   * Cuando se edita el código DEA de un plantel, traslada de forma inmediata y automática:
   * 1. Toda la nómina de funcionarios en 'cargos_personal' con sus nuevas llaves compuestas.
   * 2. El 'personal_resumen' en el documento del plantel.
   * 3. La asociación institucional de directores registrados en 'usuarios'.
   */
  async function migrarEnCascadaCodigoDEA(deaViejo, deaNuevo, nombrePlantel) {
    if (!deaViejo || !deaNuevo || deaViejo === deaNuevo) return { personalMigrado: 0, directoresMigrados: 0 };
    
    let personalMigrado = 0;
    let directoresMigrados = 0;
    const idsProcesados = new Set();
    const resumenPersonalNuevo = [];

    try {
      // 1. Migración de Funcionarios en cargos_personal (por codigo-plantel y codigoDEA)
      const qPers1 = query(collection(db, "cargos_personal"), where("codigo-plantel", "==", deaViejo));
      const snapPers1 = await getDocs(qPers1);
      const qPers2 = query(collection(db, "cargos_personal"), where("codigoDEA", "==", deaViejo));
      const snapPers2 = await getDocs(qPers2);

      const docsAMigrar = [...snapPers1.docs];
      for (const d of snapPers2.docs) {
        if (!docsAMigrar.some(exist => exist.id === d.id)) docsAMigrar.push(d);
      }

      for (const docSnap of docsAMigrar) {
        if (idsProcesados.has(docSnap.id)) continue;
        idsProcesados.add(docSnap.id);

        const dataP = docSnap.data();
        const cleanCed = dataP.cedula || docSnap.id.replace(deaViejo + '_', '');
        const newDocId = `${deaNuevo}_${cleanCed}`;
        
        const updatedEmp = {
          ...dataP,
          codigoDEA: deaNuevo,
          "ubicacion-fisica": nombrePlantel || dataP["ubicacion-fisica"] || '',
          ultima_actualizacion: new Date().toISOString()
        };
        delete updatedEmp["codigo-plantel"];
        delete updatedEmp.codigoPlantel;

        await safeSetDoc(doc(db, "cargos_personal", newDocId), updatedEmp, { merge: true });
        if (docSnap.id !== newDocId) {
          try {
            await deleteDoc(doc(db, "cargos_personal", docSnap.id));
          } catch (eDelPers) {
            console.warn(`[Cascada] Error eliminando registro previo de personal ${docSnap.id}:`, eDelPers);
          }
        }
        personalMigrado++;
        resumenPersonalNuevo.push({
          cedula: cleanCed,
          nombre: updatedEmp["nombre-apellido"] || updatedEmp.nombres || updatedEmp.nombre || '',
          cargo: updatedEmp.cargo || ''
        });
      }

      // Si se migraron funcionarios, sincronizar personal_resumen en el documento del nuevo plantel
      if (resumenPersonalNuevo.length > 0) {
        try {
          await safeSetDoc(doc(db, "planteles", deaNuevo), {
            personal_resumen: resumenPersonalNuevo
          }, { merge: true });
        } catch (eRes) {
          console.warn("[Cascada] Error actualizando personal_resumen:", eRes);
        }
      }

      // Invalidar caché de personal si estaba presente
      if (window._cacheStaffSupervision) {
        delete window._cacheStaffSupervision[deaViejo];
        if (resumenPersonalNuevo.length > 0) {
          window._cacheStaffSupervision[deaNuevo] = null;
        }
      }

      // 2. Migración de Usuarios Directores en colección usuarios
      const uidsDirectores = new Set();
      try {
        const qUsers1 = query(collection(db, "usuarios"), where("jerarquia.plantel_codigo", "==", deaViejo));
        const snapUsers1 = await getDocs(qUsers1);
        snapUsers1.forEach(u => uidsDirectores.add(u.id));
      } catch (eU1) {
        console.warn("[Cascada] Consulta jerarquia.plantel_codigo:", eU1);
      }

      try {
        const qUsers2 = query(collection(db, "usuarios"), where("plantel_codigo", "==", deaViejo));
        const snapUsers2 = await getDocs(qUsers2);
        snapUsers2.forEach(u => uidsDirectores.add(u.id));
      } catch (eU2) {
        console.warn("[Cascada] Consulta plantel_codigo:", eU2);
      }

      for (const uId of uidsDirectores) {
        try {
          const userRef = doc(db, "usuarios", uId);
          const uSnap = await getDoc(userRef);
          if (uSnap.exists()) {
            const uData = uSnap.data();
            await safeSetDoc(userRef, {
              plantel_codigo: deaNuevo,
              jerarquia: {
                ...(uData.jerarquia || {}),
                plantel_codigo: deaNuevo,
                plantel_id: deaNuevo
              }
            }, { merge: true });
            directoresMigrados++;

            // Sincronizar en memoria si existe cache usuariosLocales
            if (Array.isArray(usuariosLocales)) {
              const uLoc = usuariosLocales.find(x => x.uid === uId);
              if (uLoc) {
                uLoc.plantel_codigo = deaNuevo;
                if (!uLoc.jerarquia) uLoc.jerarquia = {};
                uLoc.jerarquia.plantel_codigo = deaNuevo;
                uLoc.jerarquia.plantel_id = deaNuevo;
              }
            }
          }
        } catch (eUUpdate) {
          console.warn(`[Cascada] Error actualizando usuario director ${uId}:`, eUUpdate);
        }
      }

    } catch (errCascada) {
      console.error("[Cascada] Error general durante la migración en cascada de DEA:", errCascada);
    }

    return { personalMigrado, directoresMigrados };
  }

  if(formPlantel) {
    formPlantel.addEventListener('submit', async (e) => {
       e.preventDefault();
       
       // Al dar clic en guardar, ubicarse al principio del modal de inmediato
       if (modalPlantel) {
         modalPlantel.scrollTop = 0;
         if (modalPlantel.scrollTo) modalPlantel.scrollTo({ top: 0, behavior: 'smooth' });
         const card = modalPlantel.querySelector('.lock-card');
         if (card) {
           card.scrollTop = 0;
           if (card.scrollTo) card.scrollTo({ top: 0, behavior: 'smooth' });
         }
       }

       const id = document.getElementById('p-uid').value;
       const isEdit = !!id;
       const isMunAdmin = userData?.rol === 'munadmin';
       const isZonAdmin = userData?.rol === 'zonadmin';
       const isSuperAdmin = userData?.rol === 'superadmin' || userData?.rol === 'admin';

       if (isMunAdmin) {
         await showAlert("Acceso Restringido", "El rol Coordinador Municipal (munadmin) no tiene potestades para modificar los datos del plantel.", "danger");
         return;
       }
       if (!isEdit && !isSuperAdmin && !isZonAdmin) {
         await showAlert("Acceso Restringido", "No posee los privilegios requeridos para registrar nuevos planteles.", "danger");
         return;
       }
       const btn = document.getElementById('btn-guardar-plantel');
       
       const codP = document.getElementById('p-codigo').value.toUpperCase();
       
       const userMun = (userData?.rol === 'munadmin') 
         ? (userData?.jerarquia?.municipio || userData?.municipio || '').trim().toUpperCase() 
         : null;
       const munFinal = userMun || document.getElementById('p-municipio').value.toUpperCase().trim();
       const parFinal = document.getElementById('p-parroquia').value.toUpperCase().trim();

       if (!munFinal) {
         await showAlert("Municipio Requerido", "Por favor seleccione un municipio para el plantel.", "warning");
         return;
       }
       if (!parFinal) {
         await showAlert("Parroquia Requerida", "Por favor seleccione una parroquia para el plantel.", "warning");
         return;
       }
       
       const metros2Raw = document.getElementById('p-metros-cuadrados').value;
       const metros2Val = metros2Raw !== '' ? (parseFloat(metros2Raw) || 0) : null;
       const ubicacionVal = document.getElementById('p-ubicacion').value.trim().toUpperCase();
       const nivelVal = document.getElementById('p-nivel').value.trim().toUpperCase();
       const modalidadVal = document.getElementById('p-modalidad').value.trim().toUpperCase();
       const turnoVal = document.getElementById('p-turno').value.trim().toUpperCase();
       const obsVal = document.getElementById('p-observaciones').value.trim();

       // Regla 2: Si hay Nivel seleccionado no se requiere Modalidad y viceversa. Si ambos faltan, se requiere al menos uno.
       if (!nivelVal && !modalidadVal) {
         await showAlert("Nivel o Modalidad Requerido", "Por favor seleccione al menos un Nivel Educativo o una Modalidad para el plantel.", "warning");
         return;
       }

       // Recolectar planes de estudio seleccionados
       const planesCatalogo = obtenerPlanesEstudioCatalogo();
       const planesSelected = {};
       document.querySelectorAll('.chk-plan-item:checked').forEach(chk => {
         const cod = chk.value;
         const pData = planesCatalogo[cod] || {};
         if (cod === '20000' || cod === '21000') {
           planesSelected[cod] = {
             especialidad: null,
             mencion: null
           };
         } else {
           planesSelected[cod] = {
             especialidad: pData.especialidad !== undefined ? pData.especialidad : null,
             mencion: pData.mencion !== undefined ? pData.mencion : null
           };
         }
       });

       // Regla 3: Si tiene modalidad Especial o Adulto, no se requiere selección de planes de estudio.
       // Si no es Especial ni Adulto, sí es obligatorio seleccionar al menos un plan de estudio.
       const esEspecialOAdulto = modalidadVal.includes('ESPECIAL') || modalidadVal.includes('ADULTO');
       if (!esEspecialOAdulto && Object.keys(planesSelected).length === 0) {
         await showAlert("Plan de Estudio Requerido", "Para planteles regulares (que no correspondan a la modalidad Especial o Adulto), debe seleccionar al menos un Plan de Estudio que imparte la institución.", "warning");
         return;
       }

       const epInp = document.getElementById('p-eponimo').value.toUpperCase().trim();
       const nomInp = document.getElementById('p-nominal').value.toUpperCase().trim();
       const denInp = document.getElementById('p-denominacion').value.toUpperCase().trim();

       const newData = {
          "municipio": munFinal,
          "parroquia": parFinal,
          "denominacion": denInp,
          "nombre-plantel": {
            "nominal": nomInp,
            "nuevo-eponimo": epInp,
            "nuevo_eponimo": epInp
          },
          "nuevo_eponimo": epInp,
          "nuevo-eponimo": epInp,
          "nombre_plantel": nomInp,
          "codigoPlantel": codP,
          "codigoDEA": codP,
          "codigos": {
            "plantel": codP,
            "estadistico": Number(document.getElementById('p-estadistico').value) || 0,
            "dependencia": [ Number(document.getElementById('p-cod-dependencia').value) || 0 ]
          },
          "dependencia": document.getElementById('p-dependencia').value,
          "ubicacion-geografica": ubicacionVal,
          "nivel": nivelVal,
          "modalidad": modalidadVal,
          "turno-plantel": turnoVal,
          "metros2": metros2Val,
          "observaciones": obsVal,
          "planes-estudio": planesSelected,
          "ultima_actualizacion": new Date().toISOString(),
          "fecha_modificacion_datos": new Date().toISOString(),
          "modificado_por": userData?.email || "ADMIN"
       };

       if (isEdit) {
          newData["planes_estudio"] = deleteField();
          newData["ubicacion"] = deleteField();
          newData["turno"] = deleteField();
       }

       let msgCascada = null;

       try {
         btn.disabled = true;
         btn.innerText = 'Guardando...';
         
         if(isEdit) {
            // Check if user changed the DEA Code (which is the document ID).
            if (codP !== id) {
               // We need to create a new doc and copy existing data, then delete old doc.
               // For safety, we should fetch the full old doc first to preserve matricula/secciones.
               const oldDocSnap = await getDoc(doc(db, "planteles", id));
               if (oldDocSnap.exists()) {
                   const oldData = oldDocSnap.data();
                   newData['matricula'] = oldData['matricula'] || {};
                   newData['secciones-planes'] = oldData['secciones-planes'] || {};
                   newData['personal_resumen'] = oldData['personal_resumen'] || [];
                   
                   await safeSetDoc(doc(db, "planteles", codP), newData, { merge: true });
                   try {
                       await deleteDoc(doc(db, "planteles", id));
                   } catch (eDel) {
                       console.warn("No se pudo eliminar documento anterior tras renombrado:", eDel);
                   }
               } else {
                   // Si el documento anterior no existía en Firestore (venía de catálogo local), se guarda directamente
                   newData['matricula'] = {};
                   newData['secciones-planes'] = {};
                   await safeSetDoc(doc(db, "planteles", codP), newData, { merge: true });
               }

               // 🚀 ACTUALIZACIÓN AUTOMÁTICA EN CASCADA (OPCIÓN 2)
               const epNuevo = epInp || nomInp || '';
               const resultadoCascada = await migrarEnCascadaCodigoDEA(id, codP, epNuevo);
               if (resultadoCascada.personalMigrado > 0 || resultadoCascada.directoresMigrados > 0) {
                   msgCascada = `El código DEA fue actualizado a "${codP}". Se migraron automáticamente en cascada ${resultadoCascada.personalMigrado} funcionario(s) de nómina y ${resultadoCascada.directoresMigrados} usuario(s) director al nuevo código.`;
               }
            } else {
               try {
                   await safeUpdateDoc(doc(db, "planteles", id), newData);
               } catch (errUpdate) {
                   console.warn("safeUpdateDoc falló al actualizar plantel, recurriendo a safeSetDoc con merge:true:", errUpdate);
                   await safeSetDoc(doc(db, "planteles", id), newData, { merge: true });
               }
            }
         } else {
            newData['matricula'] = {};
            newData['secciones-planes'] = {};
            await safeSetDoc(doc(db, "planteles", codP), newData, { merge: true });
         }
         
         // 1. Sincronizar memoria activa inmediatamente
         const targetId = isEdit ? id : codP;
         const existingIdx = currentPlanteles.findIndex(p => p.id === targetId || p.codigos?.plantel === targetId || p.codigoDEA === targetId);
         const updatedPlantelObj = {
           ...(existingIdx >= 0 ? currentPlanteles[existingIdx] : {}),
           ...newData,
           id: codP
         };
         if (existingIdx >= 0) {
           currentPlanteles[existingIdx] = updatedPlantelObj;
         } else {
           currentPlanteles.push(updatedPlantelObj);
         }

         // 2. Limpiar y refrescar cachés de sesión
         limpiarPlantelesEstadalCache();
         guardarPlantelesEstadalCache(currentPlanteles);

         if (munFinal) {
           limpiarPlantelesMunCache(munFinal);
           const munList = currentPlanteles.filter(p => normalizarMunicipio(p.municipio || '') === normalizarMunicipio(munFinal));
           guardarPlantelesMunCache(munFinal, munList);
         }

         if (window._cacheSupervision) {
           delete window._cacheSupervision[id];
           delete window._cacheSupervision[codP];
         }

         // 3. Cerrar modal y renderizar lista con datos actualizados
         cerrarModalPlantel();
         poblarFiltrosGeograficosTabla();
         renderPlantelesList();

         // 4. Confirmar sincronización con servidor en background sin bloquear
         loadPlanteles(true).catch(errSync => console.warn("[Sync Planteles]", errSync));

         if (msgCascada) {
           await showAlert("Código DEA Actualizado en Cascada", msgCascada, "success");
         } else {
           showToast("Plantel guardado con éxito", "success");
         }
         
       } catch(err) {
         console.error(err);
         showConfirm("Error", "Ocurrió un problema guardando el plantel.", "danger");
       } finally {
         btn.disabled = false;
         btn.innerText = 'Guardar Plantel';
       }
    });
  }



  
  // --- MODULO: LISTAS MAESTRAS ---
  window.loadListasMaestras = async function(nombreLista, tipo) {
      if (typeof catalogosGlobal === 'undefined' || !catalogosGlobal || (!catalogosGlobal.listas_desplegables && !catalogosGlobal.situacion_laboral)) {
        try {
          const snap = await getDoc(doc(db, "sistema", "catalogos_maestros"));
          if (snap.exists()) {
            catalogosGlobal = snap.data();
          }
        } catch (e) {
          console.error(e);
          showConfirm("Error", "Ocurrió un problema cargando las listas.", "danger");
          return;
        }
      }
      
      // En vez de construir un menú selector, vamos directo al editor
      if (nombreLista && tipo) {
          window.renderEditorLista(nombreLista, tipo, null);
      }
  };

  window.renderEditorLista = function(nombre, tipo, selectedBtn) {
      const container = document.getElementById('lista-editor-container');
      const titulo = document.getElementById('lista-titulo');
      const body = document.getElementById('lista-editor-body');
      
      container.style.display = 'block';
      titulo.innerText = nombre.replace(/_/g, ' ').toUpperCase();
      body.innerHTML = '';
      
      const btnAdd = document.getElementById('btn-add-lista');
      if(btnAdd) {
          btnAdd.onclick = async () => {
              if(tipo === 'array') {
                  const val = await showPrompt('Nuevo Valor', 'Ingrese el valor para añadir a la lista:');
                  if(val && val.trim()) {
                      if(!catalogosGlobal.listas_desplegables[nombre]) catalogosGlobal.listas_desplegables[nombre] = [];
                      catalogosGlobal.listas_desplegables[nombre].push(val.trim().toUpperCase());
                      window.renderEditorLista(nombre, tipo, selectedBtn);
                      document.getElementById('btn-guardar-listas').style.display = 'block';
                  }
              } else if (tipo === 'object') {
                  const res = await showPromptDual('Añadir Situación Laboral', 'Ingrese la clave corta y su descripción correspondiente:', '', '');
                  if(res && res.key.trim() && res.val.trim()) {
                      let k = res.key.trim().toUpperCase();
                      if(!catalogosGlobal[nombre]) catalogosGlobal[nombre] = {};
                      if(catalogosGlobal[nombre][k]) {
                          showConfirm("Atención", "Esa clave ya existe en la lista.", "danger");
                          return;
                      }
                      catalogosGlobal[nombre][k] = res.val.trim().toUpperCase();
                      window.renderEditorLista(nombre, tipo, selectedBtn);
                      document.getElementById('btn-guardar-listas').style.display = 'block';
                  }
              }
          };
      }
      
      if(tipo === 'array') {
          const lista = catalogosGlobal.listas_desplegables[nombre] || [];
          lista.forEach((item, index) => {
              const card = document.createElement('div');
              card.style.cssText = 'background: white; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); display: flex; flex-direction: column; justify-content: space-between; transition: transform 0.2s ease, box-shadow 0.2s ease;';
              card.onmouseenter = () => { card.style.transform = 'translateY(-2px)'; card.style.boxShadow = '0 5px 15px rgba(0,0,0,0.08)'; };
              card.onmouseleave = () => { card.style.transform = 'translateY(0)'; card.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)'; };
              
              const contentDiv = document.createElement('div');
              const h4 = document.createElement('h4');
              h4.style.margin = '0 0 10px';
              h4.style.color = 'var(--text-main)';
              h4.style.fontSize = '1.05rem';
              h4.style.fontWeight = 'bold';
              h4.style.lineHeight = '1.4';
              h4.innerText = item;
              contentDiv.appendChild(h4);
              
              const btnDiv = document.createElement('div');
              btnDiv.style.display = 'flex';
              btnDiv.style.gap = '10px';
              btnDiv.style.marginTop = '20px';
              
              const btnEdit = document.createElement('button');
              btnEdit.innerHTML = '\u270F\uFE0F Editar';
              btnEdit.style.cssText = 'flex: 1; background: #f8fafc; border: 1px solid #e2e8f0; color: var(--primary-color); padding: 8px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 0.85rem;';
              btnEdit.onclick = async () => {
                  const newVal = await showPrompt('Editar Valor', 'Modifique el valor:', item);
                  if(newVal && newVal.trim() && newVal.trim().toUpperCase() !== item) {
                      catalogosGlobal.listas_desplegables[nombre][index] = newVal.trim().toUpperCase();
                      window.renderEditorLista(nombre, tipo, selectedBtn);
                      document.getElementById('btn-guardar-listas').style.display = 'block';
                  }
              };
              
              const btnDel = document.createElement('button');
              btnDel.innerHTML = '\uD83D\uDDD1\uFE0F Eliminar';
              btnDel.style.cssText = 'flex: 1; background: #fee2e2; border: 1px solid #fecaca; color: #dc2626; padding: 8px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 0.85rem;';
              btnDel.onclick = async () => {
                  if(await showConfirm('Eliminar ítem', '¿Seguro que deseas eliminar este elemento de la lista?')) {
                      catalogosGlobal.listas_desplegables[nombre].splice(index, 1);
                      window.renderEditorLista(nombre, tipo, selectedBtn);
                      document.getElementById('btn-guardar-listas').style.display = 'block';
                  }
              };
              
              btnDiv.appendChild(btnEdit);
              btnDiv.appendChild(btnDel);
              
              card.appendChild(contentDiv);
              card.appendChild(btnDiv);
              body.appendChild(card);
          });
      }
      
      if (tipo === 'object') {
          const obj = catalogosGlobal[nombre] || {};
          for(let key of Object.keys(obj)) {
              const card = document.createElement('div');
              card.style.cssText = 'background: white; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); display: flex; flex-direction: column; justify-content: space-between; transition: transform 0.2s ease, box-shadow 0.2s ease;';
              card.onmouseenter = () => { card.style.transform = 'translateY(-2px)'; card.style.boxShadow = '0 5px 15px rgba(0,0,0,0.08)'; };
              card.onmouseleave = () => { card.style.transform = 'translateY(0)'; card.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)'; };
              
              const contentDiv = document.createElement('div');
              
              const headerDiv = document.createElement('div');
              headerDiv.style.display = 'flex';
              headerDiv.style.justifyContent = 'space-between';
              headerDiv.style.alignItems = 'start';
              headerDiv.style.marginBottom = '10px';
              
              const badge = document.createElement('span');
              badge.style.cssText = 'background: rgba(37,99,235,0.1); color: var(--primary-color); padding: 4px 8px; border-radius: 4px; font-size: 0.8rem; font-weight: bold;';
              badge.innerText = key;
              headerDiv.appendChild(badge);
              
              const h4 = document.createElement('h4');
              h4.style.margin = '0 0 5px';
              h4.style.color = 'var(--text-main)';
              h4.style.fontSize = '0.95rem';
              h4.style.lineHeight = '1.4';
              h4.innerText = obj[key];
              
              contentDiv.appendChild(headerDiv);
              contentDiv.appendChild(h4);
              
              const btnDiv = document.createElement('div');
              btnDiv.style.display = 'flex';
              btnDiv.style.gap = '10px';
              btnDiv.style.marginTop = '20px';
              
              const btnEdit = document.createElement('button');
              btnEdit.innerHTML = '\u270F\uFE0F Editar';
              btnEdit.style.cssText = 'flex: 1; background: #f8fafc; border: 1px solid #e2e8f0; color: var(--primary-color); padding: 8px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 0.85rem;';
              btnEdit.onclick = async () => {
                  const res = await showPromptDual('Editar Situación Laboral', 'Modifique la clave y/o descripción:', key, obj[key]);
                  if(!res || !res.key.trim() || !res.val.trim()) return;
                  
                  let k = res.key.trim().toUpperCase();
                  let newVal = res.val.trim().toUpperCase();
                  
                  if(k !== key) {
                      if(catalogosGlobal[nombre][k]) {
                          showConfirm("Atención", "Esa clave ya existe en la lista.", "danger");
                          return;
                      }
                      catalogosGlobal[nombre][k] = newVal;
                      delete catalogosGlobal[nombre][key];
                  } else {
                      catalogosGlobal[nombre][key] = newVal;
                  }
                  
                  window.renderEditorLista(nombre, tipo, selectedBtn);
                  document.getElementById('btn-guardar-listas').style.display = 'block';
              };
              
              const btnDel = document.createElement('button');
              btnDel.innerHTML = '\uD83D\uDDD1\uFE0F Eliminar';
              btnDel.style.cssText = 'flex: 1; background: #fee2e2; border: 1px solid #fecaca; color: #dc2626; padding: 8px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 0.85rem;';
              btnDel.onclick = async () => {
                  if(await showConfirm('Eliminar Clave', '¿Seguro que quieres eliminar esta situación laboral? Esto podría afectar a los empleados que ya la tengan asignada.')) {
                      delete catalogosGlobal[nombre][key];
                      window.renderEditorLista(nombre, tipo, selectedBtn);
                      document.getElementById('btn-guardar-listas').style.display = 'block';
                  }
              };
              
              btnDiv.appendChild(btnEdit);
              btnDiv.appendChild(btnDel);
              
              card.appendChild(contentDiv);
              card.appendChild(btnDiv);
              body.appendChild(card);
          }
      }
  };

  const btnGuardarListas = document.getElementById('btn-guardar-listas');
  if(btnGuardarListas) {
      btnGuardarListas.addEventListener('click', async () => {
          btnGuardarListas.innerText = 'Guardando...';
          btnGuardarListas.disabled = true;
          try {
              catalogosGlobal.ultima_actualizacion = new Date().toISOString();
              await safeSetDoc(doc(db, "sistema", "catalogos_maestros"), catalogosGlobal);
              btnGuardarListas.innerText = '\u2705 Guardado Exitoso';
              btnGuardarListas.style.background = '#10b981';
              setTimeout(() => {
                  btnGuardarListas.style.display = 'none';
                  btnGuardarListas.innerText = '\uD83D\uDCBE Guardar Cambios';
                  btnGuardarListas.disabled = false;
                  btnGuardarListas.style.background = 'var(--success)';
              }, 2000);
          } catch(err) {
              console.error(err);
              showConfirm("Error", "Ocurrió un problema al guardar los cambios.", "danger");
              btnGuardarListas.innerText = '\uD83D\uDCBE Guardar Cambios';
              btnGuardarListas.disabled = false;
          }
      });
  }

  // --- EXPORTACIÓN DE PLANTELES A EXCEL (.XLSX) MULTI-ROL (SUPERADMIN, ZONADMIN, MUNADMIN) ---
  const modalSelAmbitoPlanteles = document.getElementById('modal-seleccionar-ambito-planteles');
  const selAmbitoPlanteles = document.getElementById('sel-ambito-planteles-modal');
  const btnCancelarSelAmbitoPlanteles = document.getElementById('btn-cancelar-sel-ambito-planteles');
  const btnConfirmarSelAmbitoPlanteles = document.getElementById('btn-confirmar-sel-ambito-planteles');

  function cerrarModalSelAmbitoPlanteles() {
    if (modalSelAmbitoPlanteles) modalSelAmbitoPlanteles.style.display = 'none';
  }

  if (btnCancelarSelAmbitoPlanteles) btnCancelarSelAmbitoPlanteles.addEventListener('click', cerrarModalSelAmbitoPlanteles);
  if (modalSelAmbitoPlanteles) {
    modalSelAmbitoPlanteles.addEventListener('click', (e) => {
      if (e.target === modalSelAmbitoPlanteles) cerrarModalSelAmbitoPlanteles();
    });
  }

  async function abrirModalSeleccionarPlanteles() {
    if (!modalSelAmbitoPlanteles || !selAmbitoPlanteles) return;

    const isMunAdmin = userData?.rol === 'munadmin';
    const isZonAdmin = userData?.rol === 'zonadmin';
    const isSuperAdmin = userData?.rol === 'superadmin' || userData?.rol === 'admin';

    if (!isMunAdmin && !isZonAdmin && !isSuperAdmin) {
      if (typeof showAlert === 'function') {
        showAlert("Acceso Restringido", "No posee los privilegios requeridos para descargar el catálogo de planteles.", "warning");
      }
      return;
    }

    // Asegurar que los planteles estén cargados en memoria (Zero-Cost: busca primero en sessionStorage)
    if (!Array.isArray(currentPlanteles) || currentPlanteles.length === 0) {
      if (typeof window.showLoading === 'function') window.showLoading("Cargando catálogo institucional de planteles...");
      try {
        await loadPlanteles();
      } catch (errP) {
        console.warn("Aviso cargando planteles para exportación:", errP);
      } finally {
        if (typeof window.hideLoading === 'function') window.hideLoading();
      }
    }

    const modalTitle = document.getElementById('modal-planteles-title');
    const modalDesc = document.getElementById('modal-planteles-desc');
    const modalLabel = document.getElementById('modal-planteles-label');

    const selMunElem = document.getElementById('filtro-municipio-plantel');
    const selParElem = document.getElementById('filtro-parroquia-plantel');
    const valMunActual = (selMunElem && !selMunElem.disabled) ? selMunElem.value.trim().toUpperCase() : '';
    const valParActual = selParElem ? selParElem.value.trim().toUpperCase() : '';
    const termActual = (inpBuscarPlantel ? inpBuscarPlantel.value : '').trim();

    if (isMunAdmin) {
      let userMunRaw = (userData?.jerarquia?.municipio || userData?.municipio || '').trim().toUpperCase();
      let userMun = normalizarMunicipio(userMunRaw);
      if (!userMun && Array.isArray(currentPlanteles) && currentPlanteles.length > 0) {
        userMun = normalizarMunicipio(currentPlanteles[0].municipio || '');
      }
      const userMunVisual = userMunRaw || userMun || 'MUNICIPAL';

      if (modalTitle) modalTitle.innerHTML = `<span>🏫</span> Descargar Catálogo de Planteles - Municipio ${userMunVisual}`;
      if (modalDesc) modalDesc.textContent = 'Seleccione si desea exportar todos los planteles de su municipio o descargar por parroquia:';
      if (modalLabel) modalLabel.textContent = 'Ámbito Municipal / Parroquia:';

      const parroquiasMun = getParroquias(userMun);
      let opcionesHtml = `
        <option value="TODOS_MUN">⭐ TODOS LOS PLANTELES DEL MUNICIPIO (${userMunVisual})</option>
        ${parroquiasMun.map(p => `<option value="PARROQUIA:${p}">📍 Parroquia: ${p}</option>`).join('')}
      `;

      if (termActual) {
        opcionesHtml = `<option value="__BUSQUEDA_ACTUAL__" style="font-weight: bold; color: #0284c7;">🔍 RESULTADOS DE BÚSQUEDA ACTUAL ("${termActual}")</option>` + opcionesHtml;
      }

      selAmbitoPlanteles.innerHTML = opcionesHtml;

      if (termActual) {
        selAmbitoPlanteles.value = '__BUSQUEDA_ACTUAL__';
      } else if (valParActual && parroquiasMun.includes(valParActual)) {
        selAmbitoPlanteles.value = `PARROQUIA:${valParActual}`;
      } else {
        selAmbitoPlanteles.value = 'TODOS_MUN';
      }

      modalSelAmbitoPlanteles.style.display = 'flex';
    } else {
      // Superadmin o Zonadmin
      if (modalTitle) modalTitle.innerHTML = '<span>🏫</span> Descargar Catálogo de Planteles Institucionales';
      if (modalDesc) modalDesc.textContent = 'Como autoridad de nivel Estadal, seleccione si desea descargar el consolidado de todo el Estado Mérida o de un municipio específico:';
      if (modalLabel) modalLabel.textContent = 'Ámbito Territorial / Municipio:';

      const municipios = getMunicipios();
      let opcionesHtml = `
        <option value="TODOS" style="font-weight: bold; color: #0284c7;">⭐ TODOS LOS MUNICIPIOS (CONSOLIDADO ESTATAL)</option>
        <option value="PLANTA_CENTRAL">🏛️ PLANTA CENTRAL (ZONA EDUCATIVA)</option>
        ${municipios.map(m => `<option value="${m}">🏢 Municipio: ${m}</option>`).join('')}
      `;

      if (termActual) {
        opcionesHtml = `<option value="__BUSQUEDA_ACTUAL__" style="font-weight: bold; color: #0284c7;">🔍 RESULTADOS DE BÚSQUEDA ACTUAL ("${termActual}")</option>` + opcionesHtml;
      }

      selAmbitoPlanteles.innerHTML = opcionesHtml;

      if (termActual) {
        selAmbitoPlanteles.value = '__BUSQUEDA_ACTUAL__';
      } else if (valMunActual && (municipios.includes(valMunActual) || valMunActual === 'PLANTA_CENTRAL')) {
        selAmbitoPlanteles.value = valMunActual;
      } else {
        selAmbitoPlanteles.value = 'TODOS';
      }

      modalSelAmbitoPlanteles.style.display = 'flex';
    }
  }

  if (btnConfirmarSelAmbitoPlanteles) {
    btnConfirmarSelAmbitoPlanteles.addEventListener('click', () => {
      const opcionElegida = selAmbitoPlanteles ? selAmbitoPlanteles.value.trim() : '';
      if (!opcionElegida) {
        if (typeof showToast === 'function') showToast("Por favor, seleccione una opción para continuar.", "warning");
        return;
      }
      cerrarModalSelAmbitoPlanteles();
      ejecutarExportacionPlantelesExcel(opcionElegida);
    });
  }

  async function ejecutarExportacionPlantelesExcel(opcion) {
    if (window._isExportingExcelPlanteles) {
      if (typeof showToast === 'function') showToast("Generando archivo Excel de planteles, por favor espere...", "info");
      return;
    }
    window._isExportingExcelPlanteles = true;

    try {
      if (typeof showToast === 'function') showToast("Procesando catálogo de planteles...", "info", 3000);

      const isMunAdmin = userData?.rol === 'munadmin';
      let userMunRaw = (userData?.jerarquia?.municipio || userData?.municipio || '').trim().toUpperCase();
      let userMun = normalizarMunicipio(userMunRaw);
      if (!userMun && Array.isArray(currentPlanteles) && currentPlanteles.length > 0) {
        userMun = normalizarMunicipio(currentPlanteles[0].municipio || '');
      }

      let plantelesAExportar = [];

      if (opcion === '__BUSQUEDA_ACTUAL__') {
        const term = (inpBuscarPlantel ? inpBuscarPlantel.value : '').toLowerCase().trim();
        const selMunElem = document.getElementById('filtro-municipio-plantel');
        const selParElem = document.getElementById('filtro-parroquia-plantel');
        const fMun = (selMunElem && !selMunElem.disabled ? selMunElem.value : (userMun || '')).trim().toUpperCase();
        const fPar = (selParElem ? selParElem.value : '').trim().toUpperCase();

        let list = currentPlanteles;
        if (fMun === 'PLANTA_CENTRAL' || fMun === 'PLANTA CENTRAL') {
          list = list.filter(p => esPlantaCentralPlantel(p));
        } else if (userMun) {
          list = list.filter(p => normalizarMunicipio(p.municipio || '') === userMun && !esPlantaCentralPlantel(p));
        } else if (fMun) {
          const fNorm = normalizarMunicipio(fMun);
          list = list.filter(p => {
            if (normalizarMunicipio(p.municipio || '') !== fNorm) return false;
            if (fNorm === 'LIBERTADOR' && esPlantaCentralPlantel(p)) return false;
            return true;
          });
        }
        if (fPar && fMun !== 'PLANTA_CENTRAL' && fMun !== 'PLANTA CENTRAL') {
          list = list.filter(p => (p.parroquia || '').trim().toUpperCase() === fPar);
        }
        if (term) {
          list = list.filter(p => {
            const d = (p.codigos?.plantel || p.id || '').toLowerCase();
            const ep = (obtenerEponimoLimpioPlantel(p)).toLowerCase();
            const n = (p['nombre-plantel']?.nominal || '').toLowerCase();
            const m = (p.municipio || '').toLowerCase();
            const pr = (p.parroquia || '').toLowerCase();
            return d.includes(term) || ep.includes(term) || n.includes(term) || m.includes(term) || pr.includes(term);
          });
        }
        plantelesAExportar = [...list];
      } else if (isMunAdmin) {
        if (opcion.startsWith('PARROQUIA:')) {
          const par = opcion.replace('PARROQUIA:', '').trim().toUpperCase();
          plantelesAExportar = currentPlanteles.filter(p => 
            normalizarMunicipio(p.municipio || '') === userMun && 
            !esPlantaCentralPlantel(p) &&
            (p.parroquia || '').trim().toUpperCase() === par
          );
        } else {
          plantelesAExportar = currentPlanteles.filter(p => 
            normalizarMunicipio(p.municipio || '') === userMun &&
            !esPlantaCentralPlantel(p)
          );
        }
      } else {
        // Superadmin o Zonadmin
        if (opcion === 'TODOS') {
          plantelesAExportar = [...currentPlanteles];
        } else if (opcion === 'PLANTA_CENTRAL' || opcion === 'PLANTA CENTRAL') {
          plantelesAExportar = currentPlanteles.filter(p => esPlantaCentralPlantel(p));
        } else {
          const opNorm = normalizarMunicipio(opcion);
          plantelesAExportar = currentPlanteles.filter(p => {
            if (normalizarMunicipio(p.municipio || '') !== opNorm) return false;
            if (opNorm === 'LIBERTADOR' && esPlantaCentralPlantel(p)) return false;
            return true;
          });
        }
      }

      // Filtrar planteles de prueba / demo para no contaminar el reporte oficial
      plantelesAExportar = plantelesAExportar.filter(p => !p.es_demo && !p.id?.startsWith('DEMO'));

      if (!plantelesAExportar || plantelesAExportar.length === 0) {
        if (typeof showAlert === 'function') {
          showAlert("Sin Registros", "No se encontraron planteles con el criterio seleccionado.", "warning");
        }
        return;
      }

      // Ordenar alfabéticamente por Municipio, luego Parroquia, luego Nuevo Epónimo
      plantelesAExportar.sort((a, b) => {
        const munA = (a.municipio || '').localeCompare(b.municipio || '', 'es');
        if (munA !== 0) return munA;
        const parA = (a.parroquia || '').localeCompare(b.parroquia || '', 'es');
        if (parA !== 0) return parA;
        const epA = obtenerEponimoLimpioPlantel(a);
        const epB = obtenerEponimoLimpioPlantel(b);
        return epA.localeCompare(epB, 'es', { sensitivity: 'base' });
      });

      // Mapeo detallado de campos institucionales
      const filasExcel = plantelesAExportar.map(p => {
        const codDEA = (p.codigos?.plantel || p.codigoDEA || p.id || '').toString().trim().toUpperCase();
        const eponimo = (obtenerEponimoLimpioPlantel(p) || '').trim().toUpperCase();
        const nominal = (p['nombre-plantel']?.nominal || '').trim().toUpperCase();
        const denominacion = (p.denominacion || '').trim().toUpperCase();
        const dependencia = (p.dependencia || '').trim().toUpperCase();
        
        let codDep = p.codigos?.dependencia;
        if (Array.isArray(codDep)) codDep = codDep.join(', ');
        else codDep = (codDep !== null && codDep !== undefined) ? String(codDep) : '';

        const codEst = (p.codigos?.estadistico !== null && p.codigos?.estadistico !== undefined) ? String(p.codigos.estadistico) : '';
        const estado = (p.estado || 'MÉRIDA').toString().trim().toUpperCase();
        const municipio = (p.municipio || '').toString().trim().toUpperCase();
        const parroquia = (p.parroquia || '').toString().trim().toUpperCase();
        const nivel = (p.nivel || '').toString().trim().toUpperCase();
        const modalidad = (p.modalidad || '').toString().trim().toUpperCase();
        const turno = (p['turno-plantel'] || p.turno || '').toString().trim().toUpperCase();
        const ubicacion = (p['ubicacion-geografica'] || p.ubicacion || '').toString().trim().toUpperCase();
        const metros2 = (p.metros2 !== null && p.metros2 !== undefined) ? String(p.metros2) : '';
        const observaciones = (p.observaciones || '').toString().trim();

        // Planes de estudio
        let planesStr = '';
        const planesObj = p['planes-estudio'] || p.planes_estudio || {};
        if (planesObj && typeof planesObj === 'object') {
          const cods = Object.keys(planesObj).filter(c => c !== 'especial' && c !== 'adulto');
          planesStr = cods.join(', ');
        }

        // Matrícula declarada
        const { tiene: tieneMat, total: totalMat } = verificarPlantelTieneMatricula(p);
        const estatusMat = tieneMat && totalMat > 0 ? 'DECLARADA' : 'PENDIENTE';

        // Total secciones declaradas
        let totalSec = 0;
        const sp = p['secciones-planes'];
        if (sp && typeof sp === 'object') {
          Object.keys(sp).forEach(key => {
            const item = sp[key];
            if (typeof item === 'number') {
              totalSec += item;
            } else if (typeof item === 'object' && item !== null) {
              Object.values(item).forEach(v => {
                const num = parseInt(v || 0, 10);
                if (!isNaN(num)) totalSec += num;
              });
            }
          });
        }

        return {
          "CÓDIGO DEA": codDEA,
          "NUEVO EPÓNIMO": eponimo || nominal || 'SIN NOMBRE',
          "NOMBRE NOMINAL": nominal,
          "DENOMINACIÓN": denominacion,
          "DEPENDENCIA": dependencia,
          "CÓDIGO DEPENDENCIA": codDep,
          "CÓDIGO ESTADÍSTICO": codEst,
          "ESTADO": estado,
          "MUNICIPIO": municipio,
          "PARROQUIA": parroquia,
          "NIVEL": nivel,
          "MODALIDAD": modalidad,
          "TURNO": turno,
          "UBICACIÓN GEOGRÁFICA": ubicacion,
          "PLANES DE ESTUDIO": planesStr,
          "ESTATUS MATRÍCULA": estatusMat,
          "TOTAL MATRÍCULA": totalMat || 0,
          "TOTAL SECCIONES": totalSec || 0,
          "METROS CUADRADOS": metros2,
          "OBSERVACIONES": observaciones
        };
      });

      const ws = XLSX.utils.json_to_sheet(filasExcel);
      const colWidths = Object.keys(filasExcel[0]).map(k => {
        let maxLen = k.length;
        filasExcel.forEach(row => {
          const val = String(row[k] ?? '');
          if (val.length > maxLen) maxLen = val.length;
        });
        return { wch: Math.min(Math.max(maxLen + 3, 12), 40) };
      });
      ws['!cols'] = colWidths;

      const wb = XLSX.utils.book_new();
      let sheetName = 'Planteles';
      if (isMunAdmin) {
        sheetName = `Planteles ${userMun}`;
      } else if (opcion === 'PLANTA_CENTRAL' || opcion === 'PLANTA CENTRAL') {
        sheetName = 'Planta Central';
      } else if (opcion && opcion !== 'TODOS' && opcion !== '__BUSQUEDA_ACTUAL__') {
        sheetName = `Planteles ${opcion}`;
      } else {
        sheetName = 'Planteles Mérida';
      }
      XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));

      const fechaStr = new Date().toISOString().slice(0, 10);
      let nombreArchivo = `SGH_Planteles_${fechaStr}.xlsx`;
      if (isMunAdmin) {
        if (opcion.startsWith('PARROQUIA:')) {
          const par = opcion.replace('PARROQUIA:', '').trim().replace(/\s+/g, '_');
          nombreArchivo = `SGH_Planteles_Municipio_${userMun.replace(/\s+/g, '_')}_Parroquia_${par}_${fechaStr}.xlsx`;
        } else {
          nombreArchivo = `SGH_Planteles_Municipio_${userMun.replace(/\s+/g, '_')}_${fechaStr}.xlsx`;
        }
      } else {
        if (opcion === 'TODOS') {
          nombreArchivo = `SGH_Planteles_Estado_MERIDA_Consolidado_${fechaStr}.xlsx`;
        } else if (opcion === 'PLANTA_CENTRAL' || opcion === 'PLANTA CENTRAL') {
          nombreArchivo = `SGH_Planteles_Planta_Central_Zona_Educativa_${fechaStr}.xlsx`;
        } else if (opcion === '__BUSQUEDA_ACTUAL__') {
          nombreArchivo = `SGH_Planteles_Filtrados_${fechaStr}.xlsx`;
        } else {
          nombreArchivo = `SGH_Planteles_Municipio_${opcion.replace(/\s+/g, '_')}_${fechaStr}.xlsx`;
        }
      }

      XLSX.writeFile(wb, nombreArchivo);
      if (typeof showToast === 'function') {
        showToast(`¡Catálogo de planteles exportado con éxito (${filasExcel.length} planteles)!`, "success", 4000);
      }
    } catch (err) {
      console.error("Error al exportar catálogo de planteles a Excel:", err);
      if (typeof showAlert === 'function') {
        showAlert("Error de Exportación", "Ocurrió una falla generando el archivo Excel: " + (err.message || err), "danger");
      }
    } finally {
      window._isExportingExcelPlanteles = false;
    }
  }

    // --- EXPORTACIÓN DE NÓMINA A EXCEL (.XLSX) MULTI-ROL (CORTE NOCTURNO Y EN VIVO) ---
  const modalSelMunNomina = document.getElementById('modal-seleccionar-municipio-nomina');
  const selMunNomina = document.getElementById('sel-municipio-nomina-modal');
  const btnCancelarSelMunNomina = document.getElementById('btn-cancelar-sel-mun-nomina');
  const btnConfirmarSelMunNomina = document.getElementById('btn-confirmar-sel-mun-nomina');
  const btnConfirmarSelMunNominaVivo = document.getElementById('btn-confirmar-sel-mun-nomina-vivo');

  function cerrarModalSelMunNomina() {
    if (modalSelMunNomina) modalSelMunNomina.style.display = 'none';
  }

  if (btnCancelarSelMunNomina) btnCancelarSelMunNomina.addEventListener('click', cerrarModalSelMunNomina);
  if (modalSelMunNomina) {
    modalSelMunNomina.addEventListener('click', (e) => {
      if (e.target === modalSelMunNomina) cerrarModalSelMunNomina();
    });
  }

  async function abrirModalSeleccionarNomina() {
    if (!modalSelMunNomina || !selMunNomina) return;

    const activeUser = window.sgh_user_data || userData;
    const isMunAdmin = activeUser?.rol === 'munadmin';
    const esZonaOSuper = (activeUser?.rol === 'superadmin' || activeUser?.rol === 'admin' || activeUser?.rol === 'zonadmin');

    // Mostrar botón "Descargar en Vivo al minuto" exclusivamente a usuarios de Zona y Superadmin
    if (btnConfirmarSelMunNominaVivo) {
      btnConfirmarSelMunNominaVivo.style.display = esZonaOSuper ? 'inline-flex' : 'none';
    }

    // Actualizar fecha visible del Corte Nocturno disponible (0 lecturas a Firestore)
    const lblFechaCorteModal = document.getElementById('lbl-fecha-corte-nocturno-modal');
    if (lblFechaCorteModal) {
      lblFechaCorteModal.textContent = 'Verificando...';
      obtenerInfoManifiestoCorteNocturno()
        .then(m => {
          lblFechaCorteModal.textContent = formatearFechaCorteLegible(m?.fecha_corte);
        })
        .catch(() => {
          lblFechaCorteModal.textContent = formatearFechaCorteLegible(window._cacheResumenData?.fecha_corte);
        });
    }

    let userMunRaw = (activeUser?.jerarquia?.municipio || activeUser?.municipio || '').trim().toUpperCase();
    let userMun = normalizarMunicipio(userMunRaw);
    if (!userMun && Array.isArray(currentPlanteles) && currentPlanteles.length > 0 && isMunAdmin) {
      userMun = normalizarMunicipio(currentPlanteles[0].municipio || '');
    }
    const userMunVisual = userMunRaw || userMun;

    const modalTitle = document.getElementById('modal-nomina-title');
    const modalDesc = document.getElementById('modal-nomina-desc');
    const modalLabel = document.getElementById('modal-nomina-label');

    if (isMunAdmin && userMun) {
      if (modalTitle) modalTitle.innerHTML = `<span>\uD83D\uDCE5</span> Descargar Nómina - Municipio ${userMunVisual}`;
      if (modalDesc) modalDesc.textContent = 'Seleccione si desea descargar la nómina completa de su municipio o la de un plantel específico desde el Corte Nocturno:';
      if (modalLabel) modalLabel.textContent = 'Plantel (Nuevo Epónimo) / Ámbito:';

      selMunNomina.innerHTML = '<option value="">Cargando planteles del municipio...</option>';
      modalSelMunNomina.style.display = 'flex';

      try {
        let plantelesOpciones = [];

        // Prioridad Zero-Cost: leer catálogo del municipio desde resumen en memoria (0 lecturas)
        const dSolvMem = obtenerDatosSolvenciaJurisdiccion(window._cacheResumenData, userMun);
        if (dSolvMem && Array.isArray(dSolvMem.planteles) && dSolvMem.planteles.length > 0) {
          plantelesOpciones = dSolvMem.planteles.map(p => ({
            cod: String(p.dea || '').trim().toUpperCase(),
            eponimo: String(p.nombre || p.dea || '').trim().toUpperCase()
          })).filter(p => p.cod && !p.cod.startsWith('0012'));
        } else {
          let plantelesMun = [];
          if (Array.isArray(currentPlanteles) && currentPlanteles.length > 0) {
            plantelesMun = currentPlanteles.filter(p => normalizarMunicipio(p.municipio || '') === userMun);
          }
          if (plantelesMun.length === 0) {
            const variantes = getVariantesMunicipio(userMun);
            const snapP = variantes.length > 1
              ? await getDocs(query(collection(db, "planteles"), where("municipio", "in", variantes)))
              : await getDocs(query(collection(db, "planteles"), where("municipio", "==", userMun)));
            snapP.forEach(docSnap => {
              plantelesMun.push({ id: docSnap.id, ...docSnap.data() });
            });
          }
          plantelesOpciones = plantelesMun.map(p => {
            const cod = (p.codigos?.plantel || p.codigoDEA || p.id || '').toString().trim().toUpperCase();
            const eponimo = (obtenerEponimoLimpioPlantel(p) || cod).trim().toUpperCase();
            return { cod, eponimo };
          }).filter(p => p.cod && !p.cod.startsWith('0012'));
        }

        plantelesOpciones.sort((a, b) => a.eponimo.localeCompare(b.eponimo));

        selMunNomina.innerHTML = `
          <option value="TODOS">\u2B50 TODOS LOS PLANTELES DEL MUNICIPIO (${userMun})</option>
          ${plantelesOpciones.map(p => `<option value="${p.cod}">${p.eponimo} (DEA: ${p.cod})</option>`).join('')}
        `;
      } catch (err) {
        console.error("Error cargando planteles para modal de nómina:", err);
        selMunNomina.innerHTML = `<option value="TODOS">\u2B50 TODOS LOS PLANTELES DEL MUNICIPIO (${userMun})</option>`;
      }
    } else {
      if (modalTitle) modalTitle.innerHTML = '<span>\uD83D\uDCE5</span> Descargar Nómina Institucional';
      if (modalDesc) modalDesc.textContent = 'Seleccione el ámbito territorial y elija si desea descargar el Corte Nocturno instantáneo (0 lecturas) o consultar en Vivo al minuto:';
      if (modalLabel) modalLabel.textContent = 'Ámbito Territorial / Municipio:';

      selMunNomina.innerHTML = `
        <option value="">-- SELECCIONE MUNICIPIO O CONSOLIDADO --</option>
        <option value="TODOS" style="font-weight: bold; color: #1e3a8a;">\u2B50 TODOS LOS MUNICIPIOS (CONSOLIDADO ESTATAL)</option>
        <option value="PLANTA_CENTRAL">🏛️ PLANTA CENTRAL (ZONA EDUCATIVA)</option>
        ${MUNICIPIOS_MERIDA.map(m => `<option value="${m}">${m}</option>`).join('')}
      `;
      modalSelMunNomina.style.display = 'flex';
    }
  }

  function resolverSeleccionModalNomina() {
    const valorElegido = selMunNomina ? selMunNomina.value.trim().toUpperCase() : '';
    if (!valorElegido) {
      showToast("Por favor, seleccione una opción para continuar.", "warning");
      return null;
    }
    const activeUser = window.sgh_user_data || userData;
    const isMunAdmin = activeUser?.rol === 'munadmin';
    let userMun = (activeUser?.jerarquia?.municipio || activeUser?.municipio || '').trim().toUpperCase();
    if (!userMun && Array.isArray(currentPlanteles) && currentPlanteles.length > 0 && isMunAdmin) {
      userMun = (currentPlanteles[0].municipio || '').trim().toUpperCase();
    }
    if (isMunAdmin && userMun) {
      return valorElegido === 'TODOS'
        ? { municipio: userMun, plantelCod: null }
        : { municipio: userMun, plantelCod: valorElegido };
    }
    return valorElegido === 'TODOS'
      ? { municipio: 'TODOS', plantelCod: null }
      : { municipio: valorElegido, plantelCod: null };
  }

  async function ejecutarExportacionNominaCorteNocturno({ municipio, plantelCod = null }) {
    if (window._isExportingExcelMun) {
      showToast("Generando archivo Excel, por favor espere...", "info");
      return;
    }
    window._isExportingExcelMun = true;

    try {
      const activeUser = window.sgh_user_data || userData;
      const isMunAdmin = activeUser?.rol === 'munadmin';
      const isTodosMunicipios = (municipio === 'TODOS');
      const isPlantaNomina = (municipio === 'PLANTA_CENTRAL' || municipio === 'PLANTA CENTRAL');

      if (plantelCod) {
        showToast(`Descargando Corte Nocturno del Plantel ${plantelCod}...`, "info", 3500);
      } else if (isTodosMunicipios) {
        showToast("Descargando Corte Nocturno consolidado de todo el Estado Mérida (0 lecturas)...", "info", 4500);
      } else if (isPlantaNomina) {
        showToast("Descargando Corte Nocturno de Planta Central...", "info", 3500);
      } else {
        showToast(`Descargando Corte Nocturno del Municipio ${municipio}...`, "info", 3500);
      }

      const { filas, fechaCorteLegible } = await obtenerFilasDesdeCorteNocturno({
        municipio,
        plantelCod,
        excluirPlanta: Boolean(!isPlantaNomina && (isMunAdmin || normalizarMunicipio(municipio) === 'LIBERTADOR'))
      });

      if (!Array.isArray(filas) || filas.length === 0) {
        showAlert("Aviso", "No se encontraron funcionarios registrados en el último Corte Nocturno para el ámbito seleccionado.", "info");
        return;
      }

      const ws = XLSX.utils.json_to_sheet(filas);
      const sampleLimit = Math.min(filas.length, 2500);
      const colWidths = Object.keys(filas[0] || {}).map(key => {
        let maxLen = key.length;
        for (let i = 0; i < sampleLimit; i++) {
          const len = String(filas[i][key] || '').length;
          if (len > maxLen) maxLen = len;
        }
        return { wch: Math.min(Math.max(maxLen + 2, 10), 45) };
      });
      ws['!cols'] = colWidths;

      const wb = XLSX.utils.book_new();
      const sheetName = isTodosMunicipios ? "Nómina Estadal" : (isPlantaNomina ? "Planta Central" : (plantelCod ? "Nómina Plantel" : `Nómina ${municipio}`));
      XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));

      const fechaHoy = new Date().toISOString().slice(0, 10);
      let nombreArchivo;
      if (plantelCod) {
        nombreArchivo = `Nomina_Personal_${plantelCod}_CorteNocturno_${fechaHoy}.xlsx`;
      } else if (isTodosMunicipios) {
        nombreArchivo = `Nomina_Personal_Consolidado_Estadal_MERIDA_CorteNocturno_${fechaHoy}.xlsx`;
      } else if (isPlantaNomina) {
        nombreArchivo = `Nomina_Personal_Planta_Central_CorteNocturno_${fechaHoy}.xlsx`;
      } else {
        const munLimpio = normalizarMunicipio(municipio).replace(/[^a-zA-Z0-9_-]/g, '_');
        nombreArchivo = `Nomina_Personal_Municipio_${munLimpio}_CorteNocturno_${fechaHoy}.xlsx`;
      }

      XLSX.writeFile(wb, nombreArchivo);
      showToast(`⚡ Nómina descargada desde el Corte Nocturno (${filas.length.toLocaleString()} registros · ${fechaCorteLegible}).`, "success", 5000);
    } catch (err) {
      console.error("Error exportando Corte Nocturno a Excel:", err);
      showAlert("Error", "No se pudo generar el archivo desde el Corte Nocturno: " + (err?.message || 'Error inesperado'), "danger");
    } finally {
      setTimeout(() => {
        window._isExportingExcelMun = false;
      }, 1200);
    }
  }

  if (btnConfirmarSelMunNomina) {
    btnConfirmarSelMunNomina.addEventListener('click', () => {
      const sel = resolverSeleccionModalNomina();
      if (!sel) return;
      cerrarModalSelMunNomina();
      ejecutarExportacionNominaCorteNocturno(sel);
    });
  }

  if (btnConfirmarSelMunNominaVivo) {
    btnConfirmarSelMunNominaVivo.addEventListener('click', () => {
      const activeUser = window.sgh_user_data || userData;
      const esZonaOSuper = (activeUser?.rol === 'superadmin' || activeUser?.rol === 'admin' || activeUser?.rol === 'zonadmin');
      if (!esZonaOSuper) {
        showToast("La descarga en vivo está reservada para Zona Educativa y Superadmin.", "warning");
        return;
      }
      const sel = resolverSeleccionModalNomina();
      if (!sel) return;
      cerrarModalSelMunNomina();
      ejecutarExportacionNominaExcel(sel);
    });
  }

  async function ejecutarExportacionNominaExcel({ municipio, plantelCod = null }) {
    if (window._isExportingExcelMun) {
      showToast("Generando archivo Excel, por favor espere...", "info");
      return;
    }
    window._isExportingExcelMun = true;

    try {
      const isTodosMunicipios = (municipio === 'TODOS');
      const isPlantaNomina = (municipio === 'PLANTA_CENTRAL' || municipio === 'PLANTA CENTRAL');

      if (plantelCod) {
        showToast(`Generando nómina del Plantel ${plantelCod}...`, "info", 4000);
      } else if (isTodosMunicipios) {
        showToast("Generando nómina consolidada de todo el Estado Mérida...", "info", 5000);
      } else if (isPlantaNomina) {
        showToast("Generando nómina de Planta Central (Zona Educativa)...", "info", 4000);
      } else {
        showToast(`Generando nómina del Municipio ${municipio}...`, "info", 4000);
      }

      // 1. Consultar cargos_personal en Firestore (con Escudo de Memoria)
      window._cacheExportPersonal = window._cacheExportPersonal || {};
      const cacheKey = isTodosMunicipios ? 'TODOS' : (isPlantaNomina ? 'PLANTA_CENTRAL' : (plantelCod ? `PLANTEL_${plantelCod}` : `MUN_${municipio}`));
      let listaPersonalCache = null;

      if (window._cacheExportPersonal[cacheKey]) {
        console.log(`[Zero-Cost Shield] Cargando ${cacheKey} desde caché de memoria.`);
        listaPersonalCache = window._cacheExportPersonal[cacheKey];
      } else {
        let snapPersonal;
        if (plantelCod) {
          snapPersonal = await getDocs(query(collection(db, 'cargos_personal'), where('codigoDEA', '==', plantelCod)));
        } else if (isTodosMunicipios) {
          snapPersonal = await getDocs(collection(db, 'cargos_personal'));
        } else if (isPlantaNomina) {
          snapPersonal = await getDocs(query(collection(db, 'cargos_personal'), where('municipio', 'in', ['LIBERTADOR', 'PLANTA CENTRAL', 'ZONA EDUCATIVA'])));
        } else {
          snapPersonal = await getDocs(query(collection(db, 'cargos_personal'), where('municipio', '==', municipio)));
        }

        if (snapPersonal.empty) {
          showAlert("Aviso", "No se encontraron funcionarios registrados con los criterios seleccionados.", "info");
          window._isExportingExcelMun = false;
          return;
        }
        
        listaPersonalCache = snapPersonal.docs.map(d => ({ id: d.id, ...d.data() }));
        window._cacheExportPersonal[cacheKey] = listaPersonalCache;
      }

      // 2. Obtener o consolidar datos maestros de los planteles correspondientes
      const plantelesMap = new Map();
      if (Array.isArray(currentPlanteles) && currentPlanteles.length > 0) {
        currentPlanteles.forEach(p => {
          const cod = (p.codigos?.plantel || p.codigoDEA || p.id || '').toString().trim().toUpperCase();
          if (cod) plantelesMap.set(cod, p);
        });
      }

      try {
        let snapPlanteles;
        if (plantelCod && !plantelesMap.has(plantelCod)) {
          snapPlanteles = await getDocs(query(collection(db, "planteles"), where("codigos.plantel", "==", plantelCod)));
        } else if (isTodosMunicipios && plantelesMap.size < 50) {
          snapPlanteles = await getDocs(collection(db, "planteles"));
        } else if (municipio && !isTodosMunicipios && plantelesMap.size === 0) {
          snapPlanteles = await getDocs(query(collection(db, "planteles"), where("municipio", "==", municipio)));
        }
        if (snapPlanteles) {
          snapPlanteles.forEach(docSnap => {
            const pData = docSnap.data();
            const cod = (pData.codigos?.plantel || pData.codigoDEA || docSnap.id || '').toString().trim().toUpperCase();
            if (cod) plantelesMap.set(cod, { id: docSnap.id, ...pData });
          });
        }
      } catch (errP) {
        console.warn("Aviso consultando planteles para enriquecer Excel:", errP);
      }

      // 3. Extraer funcionarios, descartar registros vacíos / huérfanos / demo y ordenar
      const listaPersonal = listaPersonalCache
        .filter(emp => {
          const codPl = (emp['codigo-plantel'] || emp.codigoDEA || '').toString().trim().toUpperCase();
          if (codPl.startsWith('DEMO')) return false;
          const pInfo = plantelesMap.get(codPl) || {};
          const esPlanta = codPl.startsWith('0012') || pInfo.es_planta || pInfo.denominacion === 'SEDE ADMINISTRATIVA';

          // Si es munadmin o se exporta Libertador, excluir estrictamente dependencias de Planta Central / Zona Educativa
          if (isMunAdmin || municipio === 'LIBERTADOR') {
            if (esPlanta) return false;
          }
          if (isPlantaNomina) {
            if (!esPlanta) return false;
          }
          const ced = (emp['cedula-identidad'] || emp.cedula || emp['CEDULA'] || emp['CÉDULA'] || '').toString().trim();
          const nom = (emp['nombre-apellido'] || emp['apellidos-nombres'] || emp.nombre || emp.nombres || emp['NOMBRE'] || emp['NOMBRES'] || emp['APELLIDOS Y NOMBRES'] || emp['NOMBRE Y APELLIDO'] || '').toString().trim();
          // Blindaje anti-fantasmas: Descartar si no tiene nombre o si es un registro dummy/inválido
          if (!nom || nom.length < 2 || !ced || ced === '123' || ced === '12345678' || ced.length < 4) return false;
          return true;
        });

      listaPersonal.sort((a, b) => {
        if (isTodosMunicipios) {
          const deaA = (a['codigo-plantel'] || a.codigoDEA || '').toString().trim().toUpperCase();
          const deaB = (b['codigo-plantel'] || b.codigoDEA || '').toString().trim().toUpperCase();
          const pInfoA = plantelesMap.get(deaA) || {};
          const pInfoB = plantelesMap.get(deaB) || {};

          const munA = (a.municipio || pInfoA.municipio || '').toString().trim().toUpperCase();
          const munB = (b.municipio || pInfoB.municipio || '').toString().trim().toUpperCase();
          const compMun = munA.localeCompare(munB);
          if (compMun !== 0) return compMun;
        }

        const deaA = (a['codigo-plantel'] || a.codigoDEA || '').toString().trim().toUpperCase();
        const deaB = (b['codigo-plantel'] || b.codigoDEA || '').toString().trim().toUpperCase();
        const compDEA = deaA.localeCompare(deaB);
        if (compDEA !== 0) return compDEA;

        const nomA = (a['nombre-apellido'] || a['apellidos-nombres'] || a.nombre || '').toString().trim().toUpperCase();
        const nomB = (b['nombre-apellido'] || b['apellidos-nombres'] || b.nombre || '').toString().trim().toUpperCase();
        return nomA.localeCompare(nomB);
      });

      // 4. Mapear exhaustivamente las columnas institucionales oficiales (58 columnas)
      const filasExcel = listaPersonal.map((emp, index) => {
        const deaEmp = (emp['codigo-plantel'] || emp.codigoDEA || '').toString().trim().toUpperCase();
        const pInfo = plantelesMap.get(deaEmp) || {};

        const pDenominacion = pInfo.denominacion || '';
        const pNombreNominal = pInfo['nombre-plantel']?.nominal || '';
        const pNuevoEponimo = obtenerEponimoLimpioPlantel(pInfo);

        const pEstado = pInfo.estado || emp['estado'] || 'MÉRIDA';
        const pMunicipio = pInfo.municipio || emp['municipio'] || (isTodosMunicipios ? '' : municipio) || '';
        const pParroquia = pInfo.parroquia || emp['parroquia'] || '';

        let codDep = pInfo.codigos?.dependencia;
        if (Array.isArray(codDep)) codDep = codDep.join(', ');
        const pCodDependencia = codDep || '';

        const pCodEstadistico = pInfo.codigos?.estadistico || '';
        const pDependencia = pInfo.dependencia || emp['dependencia'] || '';
        const pNivelesMod = pInfo.nivel || '';
        const pTurnos = pInfo['turno-plantel'] || '';
        const pUbicacion = pInfo['ubicacion-geografica'] || '';

        const cedulaNum = emp['cedula-identidad'] || emp.cedula || emp['CEDULA'] || emp['CÉDULA'] || '';
        const nacionalidad = emp['nacionalidad'] || (String(cedulaNum).startsWith('E') ? 'E' : 'V');

        const priNombre = emp['primer-nombre'] || emp.primer_nombre || '';
        const segNombre = emp['segundo-nombre'] || emp.segundo_nombre || '';
        const priApellido = emp['primer-apellido'] || emp.primer_apellido || '';
        const segApellido = emp['segundo-apellido'] || emp.segundo_apellido || '';
        
        let nombreCompleto = emp['nombre-apellido'] || emp['apellidos-nombres'] || emp.nombre || emp.nombres || emp['NOMBRE'] || emp['NOMBRES'] || emp['APELLIDOS Y NOMBRES'] || emp['NOMBRE Y APELLIDO'] || '';
        if (!nombreCompleto) {
          nombreCompleto = `${priApellido} ${segApellido} ${priNombre} ${segNombre}`.trim().replace(/\s+/g, ' ');
        }

        const horasAcad = Number(emp['horas-academicas'] || emp['HORAS ACADEMICAS']) || 0;
        const horasAdmin = Number(emp['horas-administrativas'] || emp['HORAS ADMINISTRATIVAS']) || 0;

        return {
          'N\u00B0': index + 1,
          // 1. Identificación y Datos Personales
          'Nacionalidad': nacionalidad,
          'Cédula': cedulaNum,
          'Apellidos y Nombres': nombreCompleto.toUpperCase(),
          'Género': emp['genero'] || emp['GENERO'] || '',
          'Fecha de Nacimiento': emp['fecha-nacimiento'] || emp['FECHA DE NACIMIENTO'] || '',
          'Edad': emp['edad'] || emp['EDAD'] || '',
          'Estado Civil': emp['estado-civil'] || emp['ESTADO CIVIL'] || '',
          'Lugar de Nacimiento': emp['lugar-nacimiento'] || emp['LUGAR DE NACIMIENTO'] || '',

          // 2. Ubicación y Contacto
          'Teléfono Habitación': emp['tel-habitacion'] || emp['TELEFONO HABITACION'] || '',
          'Teléfono Celular': emp['tel-celular'] || emp['TELEFONO CELULAR'] || '',
          'Teléfono Oficina': emp['tel-oficina'] || emp['TELEFONO OFICINA'] || '',
          'Correo Electrónico': emp['correo'] || emp['CORREO ELECTRONICO'] || '',
          'Dirección de Habitación': emp['direccion'] || emp['DIRECCION'] || '',

          // 3. Formación Académica
          'Nivel de Instrucción': emp['nivel-instruccion'] || emp['instruccion'] || emp['NIVEL DE INSTRUCCIÓN'] || '',
          'Profesión / Título': emp['profesion'] || emp['PROFESIÓN'] || emp['PROFESION'] || '',

          // --- COLUMNAS TERRITORIALES (PUNTO 1) ---
          'Estado': pEstado,
          'Municipio': pMunicipio,
          'Parroquia': pParroquia,

          'Denominación': pDenominacion,
          'Nombre Nominal': pNombreNominal,
          'Nuevo Epónimo': pNuevoEponimo,

          // 4. Ubicación Administrativa y Cargo
          'Código Plantel (DEA)': deaEmp,
          'Cód. Dependencia': pCodDependencia,
          'Cód. Estadístico': pCodEstadistico,
          'Dependencia': pDependencia,
          'Niveles-Modalidades': pNivelesMod,
          'Turno(s)': pTurnos,
          'Ubicación Geográfica': pUbicacion,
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

          // 5. Carga Horaria y Pedagógica
          'Horas Recibo de Pago': Number(emp['horas-recibo']) || (Number(emp['horas-academicas'] || 0) + Number(emp['horas-administrativas'] || 0)),
          'Horas Académicas': horasAcad,
          'Horas Administrativas': horasAdmin,
          'Horas por Programar': Number(emp['horas-por-programar']) || Math.max(0, (Number(emp['horas-recibo']) || (Number(emp['horas-academicas'] || 0) + Number(emp['horas-administrativas'] || 0))) - (horasAcad + horasAdmin)),
          'Atiende Matrícula': emp['atiende-matricula'] || emp['ATIENDE MATRICUAL'] || '',
          'Nivel / Modalidad': emp['nivel-modalidad'] || emp['NIVEL O MODALIDAD'] || '',
          'Especialidad que Imparte': emp['especialidad-imparte'] || emp['ESPECIALIDAD QUE IMPARTE EL DOCENTE'] || '',
          ...obtenerColumnasExcelRacPedagogico(emp),

          // 6. Situación Laboral
          'Situación Laboral': emp['situacion-laboral'] || emp['SITUACIÓN DEL TRABAJADOR'] || '',
          'Observaciones': emp['observaciones'] || emp['OBSERVACIÓN'] || emp['OBSERVACION'] || '',

          // 7. Dotación y Bienestar Social
          'Talla Camisa': emp['talla-camisa'] || emp['TALLA DE CAMISA'] || '',
          'Talla Pantalón': emp['talla-pantalon'] || emp['TALLA DE PANTALÓN'] || '',
          'Talla Zapato': emp['talla-zapato'] || emp['TALLA DE ZAPATO'] || '',
          'Actividad Deportiva': emp['actividad-deportiva'] || emp['ACTIVIDAD DEPORTIVA'] || '',
          'Actividad Cultural': emp['actividad-cultural'] || emp['ACTIVIDAD CULTURAL'] || '',
          'Posee Alguna Enfermedad': emp['posee-enfermedad'] || emp['TIPO DE ENFERMEDAD'] || '',
          'Requiere Medicamento': emp['requiere-medicamento'] || emp['MEDICAMENTO'] || '',
          'Discapacidad': emp['discapacidad'] || emp['POSEE DISCAPACIDAD'] || '',

          // 8. Organización Comunitaria y Electoral
          'UBCH': emp['ubch'] || emp['UBCH'] || '',
          'Circuito Comunal': emp['circuito-comunal'] || emp['CIRCUITO COMUNAL'] || '',
          'Centro de Votación': emp['centro-votacion'] || emp['CENTRO DE VOTACION'] || '',
          'Tipo de Vivienda': emp['tipo-vivienda'] || emp['TIPO DE VIVIENDA'] || '',
          'Material de Vivienda': emp['material-vivienda'] || emp['TIPO DE MATERIAL'] || '',
          'Condición de Vivienda': emp['condicion-vivienda'] || emp['CONDICIÓN DE VIVIENDA'] || ''
        };
      });

      // 5. Generar libro Excel con auto-ajuste de columnas
      const ws = XLSX.utils.json_to_sheet(filasExcel);
      const colWidths = Object.keys(filasExcel[0] || {}).map(key => {
        const maxLen = Math.max(
          key.length,
          ...filasExcel.map(r => String(r[key] || '').length)
        );
        return { wch: Math.min(Math.max(maxLen + 2, 10), 45) };
      });
      ws['!cols'] = colWidths;

      const wb = XLSX.utils.book_new();
      const sheetName = isTodosMunicipios ? "Nómina Estadal" : (isPlantaNomina ? "Planta Central" : (plantelCod ? "Nómina Plantel" : `Nómina ${municipio}`));
      XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));

      const fechaHoy = new Date().toISOString().slice(0, 10);
      let nombreArchivo;
      if (plantelCod) {
        const pSel = plantelesMap.get(plantelCod);
        const epLimpio = (obtenerEponimoLimpioPlantel(pSel) || 'Plantel').replace(/[^a-zA-Z0-9_-]/g, '_');
        nombreArchivo = `Nomina_Personal_${epLimpio}_${plantelCod}_${fechaHoy}.xlsx`;
      } else if (isTodosMunicipios) {
        nombreArchivo = `Nomina_Personal_Consolidado_Estadal_MERIDA_${fechaHoy}.xlsx`;
      } else if (isPlantaNomina) {
        nombreArchivo = `Nomina_Personal_Planta_Central_Zona_Educativa_${fechaHoy}.xlsx`;
      } else {
        const munLimpio = municipio.replace(/[^a-zA-Z0-9_-]/g, '_');
        nombreArchivo = `Nomina_Personal_Municipio_${munLimpio}_${fechaHoy}.xlsx`;
      }

      XLSX.writeFile(wb, nombreArchivo);
      showToast(`Nómina descargada con éxito en Excel (${filasExcel.length} registros).`, "success", 4500);

    } catch (err) {
      console.error("Error exportando nómina a Excel:", err);
      showAlert("Error", "No se pudo generar el archivo Excel: " + err.message, "danger");
    } finally {
      setTimeout(() => {
        window._isExportingExcelMun = false;
      }, 1500);
    }
  }

  // =========================================================================
  // MÓDULO DE FICHA RÁPIDA / EXPEDIENTE DE AUDITORÍA (OPCIÓN 2)
  // =========================================================================
  window._cacheSupervision = window._cacheSupervision || {};
  window._cacheStaffSupervision = window._cacheStaffSupervision || {};
  let currentPlantelFicha = null;

  function activarPestanaFicha(tabId) {
    const tabs = ['institucional', 'matricula', 'personal'];
    tabs.forEach(t => {
      const btn = document.getElementById(`ficha-tab-btn-${t}`) || document.getElementById(`tab-btn-${t}`);
      const content = document.getElementById(`tab-content-${t}`);
      if (btn) {
        if (t === tabId) btn.classList.add('active');
        else btn.classList.remove('active');
      }
      if (content) {
        content.style.display = (t === tabId) ? 'block' : 'none';
      }
    });
  }
  window.activarPestanaFicha = activarPestanaFicha;

  function renderFilasMatriculaFicha(p) {
    const tbody = document.getElementById('ficha-tbody-matricula');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    const mat = p.matricula || {};
    let filas = [];
    
    // 1. Inicial (Plan 20000)
    if (mat.basica && mat.basica["20000"]) {
      const b20 = mat.basica["20000"];
      // Maternal
      const matObj = b20.materna || b20.maternal;
      if (matObj && typeof matObj === 'object') {
        let f = 0, m = 0, sec = 0;
        Object.keys(matObj).forEach(k => {
          if (k.length === 1 && typeof matObj[k] === 'object' && matObj[k] !== null) {
            sec++;
            f += parseInt(matObj[k].fem || 0);
            m += parseInt(matObj[k].mas || 0);
          }
        });
        if (sec > 0 || (f + m) > 0) {
          filas.push({ nivel: "Educación Inicial - Maternal", sec, f, m, tot: f + m });
        }
      }
      // Preescolar
      if (b20.preescolar && typeof b20.preescolar === 'object') {
        let f = 0, m = 0, sec = 0;
        Object.keys(b20.preescolar).forEach(k => {
          if (k.length === 1 && typeof b20.preescolar[k] === 'object' && b20.preescolar[k] !== null) {
            sec++;
            f += parseInt(b20.preescolar[k].fem || 0);
            m += parseInt(b20.preescolar[k].mas || 0);
          }
        });
        if (sec > 0 || (f + m) > 0) {
          filas.push({ nivel: "Educación Inicial - Preescolar", sec, f, m, tot: f + m });
        }
      }
    }
    
    // 2. Primaria (Plan 21000)
    if (mat.basica && mat.basica["21000"]) {
      const b21 = mat.basica["21000"];
      const nombresGrados = ["", "1er", "2do", "3er", "4to", "5to", "6to"];
      for (let g = 1; g <= 6; g++) {
        const gKey = String(g);
        const gData = b21[gKey] || b21[`${g}ero`] || b21[`${g}to`] || b21[`${g}do`];
        if (gData && typeof gData === 'object') {
          let f = 0, m = 0, sec = 0;
          Object.keys(gData).forEach(secLetra => {
            if (secLetra.length === 1 && typeof gData[secLetra] === 'object' && gData[secLetra] !== null) {
              sec++;
              f += parseInt(gData[secLetra].fem || 0);
              m += parseInt(gData[secLetra].mas || 0);
            }
          });
          if (sec > 0 || (f + m) > 0) {
            filas.push({ nivel: `Educación Primaria - ${nombresGrados[g]} Grado`, sec, f, m, tot: f + m });
          }
        }
      }
      // Fallback si no hay desglose por grado pero hay total primaria
      if (filas.filter(x => x.nivel.startsWith('Educación Primaria')).length === 0) {
        const totPri = parseInt(b21['total-21000'] || 0);
        const totPriF = parseInt(b21['total-21000-fem'] || 0);
        const totPriM = parseInt(b21['total-21000-mas'] || 0);
        if (totPri > 0) {
          filas.push({ nivel: "Educación Primaria", sec: "-", f: totPriF, m: totPriM, tot: totPri });
        }
      }
    }
    
    // 3. Media General y Técnica (Planes distintos a 20000 y 21000)
    if (p["secciones-planes"]) {
      const sp = p["secciones-planes"];
      const mediaMat = mat.media || {};
      const mgData = mediaMat['media-general'] || {};
      const mtData = mediaMat['media-tecnica'] || {};
      
      Object.keys(sp).forEach(planId => {
        // Ignorar planes básicos de inicial y primaria, y modalidades especial y adulto
        if (planId === '20000' || planId === '21000' || planId === 'especial' || planId === 'adulto') return;
        
        const plan = sp[planId];
        if (typeof plan === 'object' && plan !== null) {
          Object.keys(plan).forEach(grado => {
            const numSec = parseInt(plan[grado] || 0);
            if (numSec > 0) {
              const pMat = mgData[planId] || mtData[planId];
              const f = pMat?.fem !== undefined ? pMat.fem : '-';
              const m = pMat?.mas !== undefined ? pMat.mas : '-';
              const tot = pMat?.total !== undefined ? pMat.total : (typeof f === 'number' && typeof m === 'number' ? f + m : '-');
              
              const esTecnica = String(planId).startsWith('4');
              const tipoMedia = esTecnica ? 'Media Técnica' : 'Media General';
              filas.push({ nivel: `${tipoMedia} (Plan ${planId}) - ${grado}° Año`, sec: numSec, f, m, tot });
            }
          });
        }
      });
    }

    // 4. Modalidad Especial (Grupos)
    if (mat.modalidades?.especial) {
      const esp = mat.modalidades.especial;
      if (esp.grupos && typeof esp.grupos === 'object' && Object.keys(esp.grupos).length > 0) {
        Object.keys(esp.grupos).sort().forEach(letra => {
          const g = esp.grupos[letra];
          const f = parseInt(g.fem || 0);
          const m = parseInt(g.mas || 0);
          filas.push({ nivel: `Educación Especial - Grupo ${letra}`, sec: 1, f, m, tot: f + m });
        });
      } else if (esp['total-especial']) {
        const totEsp = parseInt(esp['total-especial'] || 0);
        const totEspF = parseInt(esp['total-especial-fem'] || 0);
        const totEspM = parseInt(esp['total-especial-mas'] || 0);
        const secEsp = p["secciones-planes"]?.especial || "-";
        filas.push({ nivel: "Educación Especial", sec: secEsp, f: totEspF, m: totEspM, tot: totEsp });
      }
    }

    // 5. Modalidad Adulto (Grupos)
    if (mat.modalidades?.adulto) {
      const adu = mat.modalidades.adulto;
      if (adu.grupos && typeof adu.grupos === 'object' && Object.keys(adu.grupos).length > 0) {
        Object.keys(adu.grupos).sort().forEach(letra => {
          const g = adu.grupos[letra];
          const f = parseInt(g.fem || 0);
          const m = parseInt(g.mas || 0);
          filas.push({ nivel: `Educación de Adultos - Grupo ${letra}`, sec: 1, f, m, tot: f + m });
        });
      } else if (adu['total-adulto']) {
        const totAdu = parseInt(adu['total-adulto'] || 0);
        const totAduF = parseInt(adu['total-adulto-fem'] || 0);
        const totAduM = parseInt(adu['total-adulto-mas'] || 0);
        const secAdu = p["secciones-planes"]?.adulto || "-";
        filas.push({ nivel: "Educación de Adultos", sec: secAdu, f: totAduF, m: totAduM, tot: totAdu });
      }
    }
    
    if (filas.length === 0) {
      const totalGen = parseInt(mat['total-gen'] || 0);
      const totalF = parseInt(mat['total-gen-fem'] || 0);
      const totalM = parseInt(mat['total-gen-mas'] || 0);
      if (totalGen > 0) {
        tbody.innerHTML = `<tr>
          <td style="padding: 10px 14px; font-weight: 500;">Matrícula Global Declarada</td>
          <td style="padding: 10px 14px; text-align: center;">-</td>
          <td style="padding: 10px 14px; text-align: center; color: #64748b;">${totalF || '-'}</td>
          <td style="padding: 10px 14px; text-align: center; color: #64748b;">${totalM || '-'}</td>
          <td style="padding: 10px 14px; text-align: right; font-weight: bold; color: #166534;">${totalGen.toLocaleString()}</td>
        </tr>`;
      } else {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 20px; color: #64748b;">No hay registro de matrícula detallada para este plantel.</td></tr>`;
      }
      return;
    }
    
    let sumSec = 0, sumF = 0, sumM = 0, sumTot = 0;
    const filasHtml = filas.map(r => {
      if (typeof r.sec === 'number') sumSec += r.sec;
      if (typeof r.f === 'number') sumF += r.f;
      if (typeof r.m === 'number') sumM += r.m;
      if (typeof r.tot === 'number') sumTot += r.tot;
      
      return `
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 10px 14px; color: #334155; font-weight: 500;">${r.nivel}</td>
          <td style="padding: 10px 14px; text-align: center; color: #475569; font-weight: 600;">${r.sec}</td>
          <td style="padding: 10px 14px; text-align: center; color: #64748b;">${r.f}</td>
          <td style="padding: 10px 14px; text-align: center; color: #64748b;">${r.m}</td>
          <td style="padding: 10px 14px; text-align: right; font-weight: 600; color: #1e293b;">${r.tot}</td>
        </tr>
      `;
    }).join('');
    
    // Fila de Total Consolidado
    const totalRowHtml = `
      <tr style="background: #f8fafc; font-weight: bold; border-top: 2px solid #cbd5e1;">
        <td style="padding: 12px 14px; color: #1e293b; text-transform: uppercase; font-size: 0.8rem; letter-spacing: 0.05em;">Total Consolidado</td>
        <td style="padding: 12px 14px; text-align: center; color: #1e293b; font-size: 0.95rem;">${sumSec || '-'}</td>
        <td style="padding: 12px 14px; text-align: center; color: #475569;">${sumF}</td>
        <td style="padding: 12px 14px; text-align: center; color: #475569;">${sumM}</td>
        <td style="padding: 12px 14px; text-align: right; color: #15803d; font-size: 1.05rem;">${sumTot.toLocaleString()}</td>
      </tr>
    `;
    
    tbody.innerHTML = filasHtml + totalRowHtml;
  }

  async function renderFilasPersonalFicha(codigoDEA, p, forceRefresh = false) {
    const tbody = document.getElementById('ficha-tbody-personal');
    if (!tbody) return;
    
    window._cacheStaffSupervision = window._cacheStaffSupervision || {};
    let staffList = window._cacheStaffSupervision[codigoDEA];
    
    if (!staffList || forceRefresh) {
      if (forceRefresh) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; padding: 20px; color: #64748b;">Cargando nómina desde Firestore...</td></tr>';
        try {
          const q = query(collection(db, 'cargos_personal'), where('codigoDEA', '==', codigoDEA));
          const snap = await getDocs(q);
          staffList = [];
          snap.forEach(d => {
            staffList.push({ id: d.id, ...d.data() });
          });
          window._cacheStaffSupervision[codigoDEA] = staffList;
          
          // Actualizar indicador en pestaña 1 también
          const elEstPer = document.getElementById('ficha-estatus-per');
          if (elEstPer) elEstPer.textContent = `${staffList.length} Cargos Registrados`;
        } catch (err) {
          console.error("Error al cargar personal en ficha:", err);
          tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; padding: 20px; color: var(--danger);">Error cargando nómina.</td></tr>';
          return;
        }
      } else if (p.personal_resumen && Array.isArray(p.personal_resumen) && p.personal_resumen.length > 0) {
        staffList = p.personal_resumen;
      }
    }
    
    if (!staffList || staffList.length === 0) {
      tbody.innerHTML = `<tr>
        <td colspan="4" style="text-align: center; padding: 25px; color: #64748b;">
          No hay datos de personal en caché.<br>
          <button id="btn-cargar-nomina-inline" type="button" style="margin-top: 10px; background: #0284c7; color: white; border: none; padding: 6px 14px; border-radius: 6px; font-size: 0.8rem; cursor: pointer;">
            🔍 Cargar Nómina de este Plantel
          </button>
        </td>
      </tr>`;
      document.getElementById('btn-cargar-nomina-inline')?.addEventListener('click', () => {
        renderFilasPersonalFicha(codigoDEA, p, true);
      });
      return;
    }
    
    tbody.innerHTML = staffList.map(emp => {
      const ced = emp['cedula-identidad'] || emp.cedula || 'N/A';
      const nom = (emp['nombre-apellido'] || emp['apellidos-nombres'] || emp.nombre || 'N/A').toUpperCase();
      const tipo = emp['tipo-personal'] || emp.cargo || 'N/A';
      const sit = emp['situacion-laboral'] || 'ACTIVO';
      return `
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 10px 14px; color: #334155; font-family: monospace;">${ced}</td>
          <td style="padding: 10px 14px; color: #1e293b; font-weight: 500;">${nom}</td>
          <td style="padding: 10px 14px; color: #475569;">${tipo}</td>
          <td style="padding: 10px 14px; color: #64748b;"><span style="background: #f1f5f9; padding: 2px 8px; border-radius: 4px; font-size: 0.75rem;">${sit}</span></td>
        </tr>
      `;
    }).join('');
  }

  async function abrirFichaAuditoria(dea, plantelPreload = null) {
    if (!dea) return;
    
    let p = plantelPreload || window._cacheSupervision[dea];
    if (!p && typeof currentPlanteles !== 'undefined' && Array.isArray(currentPlanteles)) {
      p = currentPlanteles.find(x => x.id === dea || x.codigos?.plantel === dea);
    }
    if (p) normalizarPlantelConCorrecciones(p);
    
    if (!p) {
      try {
        if (window.showLoading) window.showLoading("Cargando ficha del plantel...");
        const snap = await getDoc(doc(db, "planteles", dea));
        if (snap.exists()) {
          p = { id: snap.id, ...snap.data() };
        }
      } catch (e) {
        console.error("Error obteniendo plantel para ficha:", e);
      } finally {
        if (window.hideLoading) window.hideLoading();
      }
    }
    
    if (!p) {
      if (showAlert) showAlert("Plantel no disponible", "No se encontraron datos para el código DEA: " + dea, "warning");
      return;
    }
    
    // Guardar en caché Zero-Cost
    window._cacheSupervision[dea] = p;
    currentPlantelFicha = p;
    
    // Poblar Modal
    const modal = document.getElementById('modal-ficha-auditoria');
    if (!modal) return;
    
    // Header
    const nombre = p['nombre-plantel']?.nominal || p.denominacion || 'PLANTEL SIN NOMBRE';
    const codigoDEA = p.codigos?.plantel || p.id || dea;
    const mun = p.municipio || 'N/A';
    const par = p.parroquia || 'N/A';
    
    const elNombre = document.getElementById('ficha-nombre-plantel');
    if (elNombre) elNombre.textContent = nombre;
    
    const elDEA = document.getElementById('ficha-codigo-dea');
    if (elDEA) elDEA.textContent = `DEA: ${codigoDEA}`;
    
    const elMunPar = document.getElementById('ficha-municipio-parroquia');
    if (elMunPar) elMunPar.textContent = `📍 ${mun} — Parroquia ${par}`;
    
    // Badge Estatus Matrícula
    const { tiene: tieneMat, total: totalGen } = verificarPlantelTieneMatricula(p);
    const badge = document.getElementById('ficha-badge-estatus');
    if (badge) {
      if (tieneMat && totalGen > 0) {
        badge.textContent = "Matrícula Declarada";
        badge.style.background = "rgba(16, 185, 129, 0.2)";
        badge.style.color = "#34d399";
      } else {
        badge.textContent = "Pendiente de Carga";
        badge.style.background = "rgba(245, 158, 11, 0.2)";
        badge.style.color = "#fbbf24";
      }
    }
    
    // Pestaña 1: Institucional
    const elDep = document.getElementById('ficha-dependencia');
    if (elDep) elDep.textContent = p.dependencia || 'N/A';
    
    const elCodEst = document.getElementById('ficha-codigos-est');
    if (elCodEst) {
      let depCod = p.codigos?.dependencia;
      if (Array.isArray(depCod)) depCod = depCod.join(', ');
      elCodEst.textContent = `${p.codigos?.estadistico || 'S/N'} / ${depCod || 'S/N'}`;
    }
    
    const elNivel = document.getElementById('ficha-nivel');
    if (elNivel) elNivel.textContent = p.nivel || 'N/A';
    
    const elTurno = document.getElementById('ficha-turno');
    if (elTurno) elTurno.textContent = p['turno-plantel'] || 'N/A';
    
    const elUbicacion = document.getElementById('ficha-ubicacion');
    if (elUbicacion) elUbicacion.textContent = p['ubicacion-geografica'] || 'No especificada en el registro';
    
    const elEstMat = document.getElementById('ficha-estatus-mat');
    if (elEstMat) {
      elEstMat.textContent = totalGen > 0 ? `${totalGen.toLocaleString()} Estudiantes` : "Sin matrícula declarada";
    }
    
    const elEstPer = document.getElementById('ficha-estatus-per');
    if (elEstPer) {
      const cachedStaff = window._cacheStaffSupervision[codigoDEA];
      if (cachedStaff && Array.isArray(cachedStaff)) {
        elEstPer.textContent = `${cachedStaff.length} Cargos Registrados`;
      } else if (p.personal_resumen && Array.isArray(p.personal_resumen)) {
        elEstPer.textContent = `${p.personal_resumen.length} Cargos Registrados`;
      } else {
        elEstPer.textContent = "Consultar pestaña nómina";
      }
    }
    
    // Pestaña 2: Matrícula y Secciones
    const elMatTotalDest = document.getElementById('ficha-mat-total-destacada');
    if (elMatTotalDest) elMatTotalDest.textContent = totalGen.toLocaleString();
    
    const elVacantesBadge = document.getElementById('ficha-vacantes-badge');
    if (elVacantesBadge) {
      if (p.vacantes && typeof p.vacantes === 'object' && Object.keys(p.vacantes).length > 0) {
        elVacantesBadge.textContent = "Vacantes: Declaradas";
        elVacantesBadge.style.background = "#dcfce7";
        elVacantesBadge.style.color = "#166534";
      } else {
        elVacantesBadge.textContent = "Vacantes: Sin reporte";
        elVacantesBadge.style.background = "#fef3c7";
        elVacantesBadge.style.color = "#92400e";
      }
    }
    
    // Renderizar filas de matrícula en ficha
    renderFilasMatriculaFicha(p);
    
    // Pestaña 3: Nómina de Personal
    renderFilasPersonalFicha(codigoDEA, p, false);
    
    // Activar por defecto la Pestaña 1
    activarPestanaFicha('institucional');
    
    // Mostrar modal
    modal.style.display = 'flex';
  }

  // Configurar listeners de la ficha de auditoría
  const setupFichaEventListeners = () => {
    (document.getElementById('ficha-tab-btn-institucional') || document.getElementById('tab-btn-institucional'))?.addEventListener('click', () => activarPestanaFicha('institucional'));
    (document.getElementById('ficha-tab-btn-matricula') || document.getElementById('tab-btn-matricula'))?.addEventListener('click', () => activarPestanaFicha('matricula'));
    (document.getElementById('ficha-tab-btn-personal') || document.getElementById('tab-btn-personal'))?.addEventListener('click', () => activarPestanaFicha('personal'));
    
    document.getElementById('btn-cerrar-ficha-modal')?.addEventListener('click', () => {
      const modal = document.getElementById('modal-ficha-auditoria');
      if (modal) modal.style.display = 'none';
    });
    
    document.getElementById('btn-cerrar-ficha-pie')?.addEventListener('click', () => {
      const modal = document.getElementById('modal-ficha-auditoria');
      if (modal) modal.style.display = 'none';
    });
    
    document.getElementById('btn-cargar-nomina-ficha')?.addEventListener('click', () => {
      if (currentPlantelFicha) {
        const dea = currentPlantelFicha.codigos?.plantel || currentPlantelFicha.id;
        renderFilasPersonalFicha(dea, currentPlantelFicha, true);
      }
    });
    
    document.getElementById('btn-abrir-modo-supervisor-desde-ficha')?.addEventListener('click', () => {
      const modal = document.getElementById('modal-ficha-auditoria');
      if (modal) modal.style.display = 'none';
      if (currentPlantelFicha && typeof window.iniciarSupervisionPlantel === 'function') {
        const dea = currentPlantelFicha.codigos?.plantel || currentPlantelFicha.id;
        const nom = currentPlantelFicha['nombre-plantel']?.nominal || dea;
        window.iniciarSupervisionPlantel(dea, nom);
      }
    });
  };
  setupFichaEventListeners();

  // =========================================================================
  // MÓDULO DE AUDITORÍA QUIRÚRGICA DE PERSONAL Y DUPLICADOS (ZERO-COST)
  // =========================================================================
  function setupAuditorCedula() {
    const formAuditor = document.getElementById('form-auditor-cedula');
    const inpAuditor = document.getElementById('inp-auditor-cedula');
    const btnLimpiar = document.getElementById('btn-limpiar-auditor-cedula');
    const estadoInicial = document.getElementById('auditor-estado-inicial');
    const spinner = document.getElementById('auditor-spinner');
    const resultadosBody = document.getElementById('auditor-resultados-body');

    if (!formAuditor) return;

    function obtenerContextoJurisdiccionAuditor() {
      const activeUser = window.sgh_user_data || userData || {};
      const rol = String(activeUser.rol || '').trim().toLowerCase();
      const esMunAdmin = rol === 'munadmin';
      const esPlantaAdmin = rol === 'plantaadmin' || rol === 'plantadmin';
      const munRaw = String(activeUser.jerarquia?.municipio || activeUser.municipio || '').trim().toUpperCase();
      let munNorm = normalizarMunicipio(munRaw);
      if (esMunAdmin && !munNorm && Array.isArray(currentPlanteles) && currentPlanteles.length > 0) {
        munNorm = normalizarMunicipio(currentPlanteles[0].municipio || '');
      }
      return {
        rol,
        esMunAdmin,
        esPlantaAdmin,
        munNorm,
        munVisual: munNorm || munRaw || 'SU MUNICIPIO'
      };
    }

    function perteneceDocAJurisdiccionAuditor(d, ctx) {
      if (!ctx.esMunAdmin && !ctx.esPlantaAdmin) return true;
      const infoP = resolverDatosPlantel(d);
      const deaUpper = String(infoP.dea || d.codigoDEA || d['codigo-plantel'] || d.codigoPlantel || '').trim().toUpperCase();
      const denomUpper = String(infoP.denominacionPlantel || d.denominacion || '').trim().toUpperCase();
      const esSedePlanta = Boolean(
        infoP.esPlantaPlantel ||
        d.es_planta === true ||
        deaUpper.startsWith('0012') ||
        denomUpper === 'SEDE ADMINISTRATIVA'
      );

      if (ctx.esPlantaAdmin) {
        return esSedePlanta;
      }

      if (ctx.esMunAdmin) {
        if (esSedePlanta) return false;
        if (!ctx.munNorm) return false;
        const munOrigen = (infoP.municipio && infoP.municipio !== 'N/R')
          ? infoP.municipio
          : (d.municipio || d['MUNICIPIO'] || '');
        const docMunNorm = normalizarMunicipio(String(munOrigen).trim().toUpperCase());
        return Boolean(docMunNorm && docMunNorm === ctx.munNorm);
      }

      return true;
    }

    function resolverDatosPlantel(d, plantelesMap = null) {
      const ctxJ = obtenerContextoJurisdiccionAuditor();
      if (!ctxJ.esMunAdmin && (!Array.isArray(currentPlanteles) || currentPlanteles.length === 0) && typeof obtenerPlantelesEstadalCache === 'function') {
        const cacheP = obtenerPlantelesEstadalCache();
        if (Array.isArray(cacheP) && cacheP.length > 0) currentPlanteles = cacheP;
      }

      let dea = d['codigo-plantel'] || d['codigoDEA'] || d['codigoPlantel'] || d['CODIGO DEL PLANTEL'] || d['CODIGO'] || '';
      const deaUpper = String(dea || '').trim().toUpperCase();
      let escuela = d['ubicacion-fisica'] || d.plantel || d['UBICACIÓN FÍSICA'] || '';
      let mun = d.municipio || '';
      let par = d.parroquia || '';
      let depPlantel = d.dependencia || d['DEPENDENCIA'] || '';
      let denomPlantel = d.denominacion || '';
      let nivelPlantel = '';
      let esPlantaPlantel = Boolean(d.es_planta || d.oficina || deaUpper.startsWith('0012'));

      let match = null;
      if (deaUpper) {
        if (plantelesMap instanceof Map) {
          match = plantelesMap.get(deaUpper) || null;
        } else if (Array.isArray(currentPlanteles)) {
          match = currentPlanteles.find(p => String(p.codigos?.plantel || p.codigoDEA || p.id || '').trim().toUpperCase() === deaUpper) || null;
        }
      }

      if (match) {
        if (!escuela || escuela.includes('no especificado') || escuela.includes('no registrado')) {
          escuela = match['nombre-plantel']?.nominal || match.denominacion || match['nombre-plantel'] || dea;
        }
        if (!mun || mun === 'N/R') mun = match.municipio || '';
        if (!par || par === 'N/R') par = match.parroquia || '';
        if (!depPlantel) depPlantel = match.dependencia || '';
        if (!denomPlantel) denomPlantel = match.denominacion || '';
        nivelPlantel = match.nivel || '';
        if (match.es_planta || String(match.denominacion || '').toUpperCase() === 'SEDE ADMINISTRATIVA') {
          esPlantaPlantel = true;
        }
      }

      return {
        dea: dea || 'S/D',
        escuela: escuela || 'Plantel Registrado',
        municipio: mun || 'N/R',
        parroquia: par || 'N/R',
        esPlantaPlantel,
        nivelPlantel,
        dependenciaPlantel: depPlantel,
        denominacionPlantel: denomPlantel
      };
    }

    const escaparHtmlAuditor = (str) => String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

    btnLimpiar?.addEventListener('click', () => {
      if (inpAuditor) inpAuditor.value = '';
      if (estadoInicial) estadoInicial.style.display = 'block';
      if (spinner) spinner.style.display = 'none';
      if (resultadosBody) {
        resultadosBody.style.display = 'none';
        resultadosBody.innerHTML = '';
      }
      inpAuditor?.focus();
    });

    formAuditor.addEventListener('submit', async (e) => {
      e.preventDefault();
      const rawVal = inpAuditor?.value?.trim() || '';
      const cleanCedula = rawVal.replace(/[^0-9]/g, '');

      if (!cleanCedula) {
        showToast("Por favor ingrese un número de cédula válido.", "warning");
        inpAuditor?.focus();
        return;
      }

      if (estadoInicial) estadoInicial.style.display = 'none';
      if (resultadosBody) {
        resultadosBody.style.display = 'none';
        resultadosBody.innerHTML = '';
      }
      if (spinner) spinner.style.display = 'block';

      try {
        const variantes = [cleanCedula, `V-${cleanCedula}`, `V${cleanCedula}`, `E-${cleanCedula}`, `E${cleanCedula}`];
        const numCedula = parseInt(cleanCedula, 10);
        const variantesNum = !isNaN(numCedula) ? [...variantes, numCedula] : variantes;
        
        // Helper anti-bloqueo con Timeout de seguridad de 6 segundos para dispositivos móviles
        const ejecutarConTimeout = (promise, ms = 6000) => {
          let timerId;
          const timeoutPromise = new Promise((_, reject) => {
            timerId = setTimeout(() => reject(new Error("Tiempo de espera agotado en el dispositivo.")), ms);
          });
          return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timerId));
        };

        // Función de consulta directa al servidor (bypass de IndexedDB local) con fallback seguro
        const consultarDocsSeguro = async (qRef) => {
          try {
            return await ejecutarConTimeout(getDocsFromServer(qRef), 5000);
          } catch (eServidor) {
            console.warn("Consulta getDocsFromServer falló o timeout, intentando getDocs estándar:", eServidor);
            return await ejecutarConTimeout(getDocs(qRef), 4000);
          }
        };

        const consultarDocSeguro = async (dRef) => {
          try {
            return await ejecutarConTimeout(getDocFromServer(dRef), 5000);
          } catch (eServidor) {
            console.warn("Consulta getDocFromServer falló o timeout, intentando getDoc estándar:", eServidor);
            return await ejecutarConTimeout(getDoc(dRef), 4000);
          }
        };

        // 1. Consulta directa a cargos_personal por cedula en minúscula
        let snap = await consultarDocsSeguro(query(collection(db, 'cargos_personal'), where('cedula', 'in', variantes)));
        let docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));

        if (docs.length === 0) {
          // 2. Búsqueda de respaldo por cedula-identidad
          try {
            const snap2 = await consultarDocsSeguro(query(collection(db, 'cargos_personal'), where('cedula-identidad', 'in', variantes)));
            docs = snap2.docs.map(d => ({ id: d.id, ...d.data() }));
          } catch (e2) {
            console.warn("Fallo búsqueda cedula-identidad:", e2);
          }
        }

        if (docs.length === 0) {
          // 3. Búsqueda de respaldo por campo histórico CEDULA (mayúscula/numérico)
          try {
            const snap3 = await consultarDocsSeguro(query(collection(db, 'cargos_personal'), where('CEDULA', 'in', variantesNum)));
            docs = snap3.docs.map(d => ({ id: d.id, ...d.data() }));
          } catch (e3) {
            console.warn("Fallo búsqueda CEDULA:", e3);
          }
        }

        if (docs.length === 0) {
          // 4. Búsqueda directa por ID de documento (por si el expediente legado usa la cédula como ID)
          try {
            const snapDoc = await consultarDocSeguro(doc(db, 'cargos_personal', cleanCedula));
            if (snapDoc.exists()) {
              docs = [{ id: snapDoc.id, ...snapDoc.data() }];
            }
          } catch (eDoc) {
            console.warn("Fallo búsqueda directa por ID:", eDoc);
          }
        }

        // Filtro estricto de jurisdicción para Coordinadores Municipales (munadmin) y Planta Central
        const ctxJurisdiccion = obtenerContextoJurisdiccionAuditor();
        if (ctxJurisdiccion.esMunAdmin || ctxJurisdiccion.esPlantaAdmin) {
          for (const itemDoc of docs) {
            const infoTmp = resolverDatosPlantel(itemDoc);
            const deaTmp = String(infoTmp.dea || '').trim().toUpperCase();
            if ((!infoTmp.municipio || infoTmp.municipio === 'N/R') && deaTmp && deaTmp !== 'S/D') {
              try {
                const snapPl = await consultarDocSeguro(doc(db, 'planteles', deaTmp));
                if (snapPl.exists()) {
                  const plData = snapPl.data() || {};
                  if (!itemDoc.municipio && plData.municipio) itemDoc.municipio = plData.municipio;
                  if (!itemDoc.parroquia && plData.parroquia) itemDoc.parroquia = plData.parroquia;
                  if (!itemDoc.denominacion && plData.denominacion) itemDoc.denominacion = plData.denominacion;
                  if (plData.es_planta) itemDoc.es_planta = true;
                }
              } catch (ePl) {}
            }
          }
          docs = docs.filter(d => perteneceDocAJurisdiccionAuditor(d, ctxJurisdiccion));
        }

        renderResultadosAuditoria(cleanCedula, docs);
      } catch (err) {
        console.error("Error en auditoría de cédula:", err);
        showToast("Error al auditar la cédula: " + (err.message || err), "error");
        if (resultadosBody) {
          resultadosBody.style.display = 'block';
          resultadosBody.innerHTML = `
            <div style="background: #fef2f2; border: 1px solid #fecaca; color: #b91c1c; padding: 20px; border-radius: 12px; text-align: center;">
              <h4>Error al conectar con la base de datos</h4>
              <p style="font-size: 0.9rem; margin-top: 5px;">${err.message || 'Error desconocido'}</p>
            </div>
          `;
        }
      } finally {
        if (spinner) spinner.style.display = 'none';
      }
    });

    // Helper de extracción de asignaturas de planes 31059 / 31060 / primaria
    function parsearCargaHoraria(val) {
      if (!val) return [];
      let data = val;
      if (typeof val === 'string') {
        try { data = JSON.parse(val); } catch(e) { return []; }
      }
      if (!data || typeof data !== 'object') return [];
      const list = [];
      for (const [k, v] of Object.entries(data)) {
        if (k === 'observacion' || k === '0_PLANIFICACION') continue;
        const num = Number(v);
        if (!isNaN(num) && num > 0) {
          const parts = k.split('_');
          const anio = parts[0] ? `${parts[0]}° Año` : '';
          const materia = parts.slice(1).join(' ') || k;
          list.push({ anio, materia, horas: num });
        }
      }
      return list;
    }

    // Helper de renderizado de resultados
    function renderResultadosAuditoria(cedulaBuscada, docs) {
      if (!resultadosBody) return;
      resultadosBody.style.display = 'block';
      const ctxJurisdiccion = obtenerContextoJurisdiccionAuditor();

      // CASO 1: NO ENCONTRADO (O FUERA DE JURISDICCIÓN MUNICIPAL)
      if (docs.length === 0) {
        if (ctxJurisdiccion.esMunAdmin) {
          resultadosBody.innerHTML = `
            <div style="background: white; border: 1px solid #e2e8f0; border-radius: 12px; padding: 35px 25px; text-align: center; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
              <div style="font-size: 2.8rem; margin-bottom: 12px;">⚪</div>
              <h3 style="color: #334155; margin: 0 0 10px; font-size: 1.3rem;">Sin Registros en el Municipio ${escaparHtmlAuditor(ctxJurisdiccion.munVisual)}</h3>
              <p style="color: #64748b; font-size: 0.95rem; max-width: 540px; margin: 0 auto 20px;">
                No se localizó ningún cargo activo en los planteles del <strong>Municipio ${escaparHtmlAuditor(ctxJurisdiccion.munVisual)}</strong> para la cédula <strong style="color: #0f172a; font-family: monospace;">V-${escaparHtmlAuditor(cedulaBuscada)}</strong>.
              </p>
              <div style="background: #f8fafc; border-left: 4px solid #0284c7; padding: 12px 18px; border-radius: 6px; display: inline-block; text-align: left; max-width: 520px; font-size: 0.85rem; color: #475569;">
                ℹ️ <strong>Ámbito de Consulta Municipal:</strong>
                <ul style="margin: 5px 0 0 18px; padding: 0;">
                  <li>Su perfil consulta únicamente el personal adscrito a los planteles educativos de su municipio.</li>
                  <li>Verifique que la cédula esté escrita correctamente o confirme si el funcionario aún no ha sido incorporado por el director del plantel.</li>
                </ul>
              </div>
            </div>
          `;
          return;
        }

        resultadosBody.innerHTML = `
          <div style="background: white; border: 1px solid #e2e8f0; border-radius: 12px; padding: 35px 25px; text-align: center; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
            <div style="font-size: 2.8rem; margin-bottom: 12px;">⚪</div>
            <h3 style="color: #334155; margin: 0 0 10px; font-size: 1.3rem;">Funcionario No Registrado en el Sistema</h3>
            <p style="color: #64748b; font-size: 0.95rem; max-width: 520px; margin: 0 auto 20px;">
              No se localizó ningún registro activo en la nómina para la cédula <strong style="color: #0f172a; font-family: monospace;">V-${cedulaBuscada}</strong>.
            </p>
            <div style="background: #f8fafc; border-left: 4px solid #64748b; padding: 12px 18px; border-radius: 6px; display: inline-block; text-align: left; max-width: 500px; font-size: 0.85rem; color: #475569;">
              ℹ️ <strong>Causas comunes:</strong>
              <ul style="margin: 5px 0 0 18px; padding: 0;">
                <li>El funcionario es un nuevo ingreso pendiente de asignación institucional.</li>
                <li>Pertenecía a casos huérfanos que aún no han sido procesados.</li>
                <li>Verifique si el número de cédula posee algún dígito transpuesto o erróneo.</li>
              </ul>
            </div>
          </div>
        `;
        return;
      }

      // CASO 2: FUNCIONARIO ÚNICO O DUPLICADO
      window._ultimoAuditorDocsActual = { cedula: cedulaBuscada, docs: [...docs] };
      const esDuplicado = docs.length > 1;
      const evaluacion = evaluarAlertasRojasFuncionario(cedulaBuscada, docs, resolverDatosPlantel);
      let html = '';

      // Banner Superior de Estado (Silencioso en planteles -> Dictamen Centralizado en Auditoría)
      if (!esDuplicado && !evaluacion.tieneAlertas) {
        const d = docs[0];
        const infoP = resolverDatosPlantel(d);
        html += `
          <div style="background: linear-gradient(135deg, #065f46 0%, #047857 100%); color: white; padding: 16px 20px; border-radius: 10px; margin-bottom: 18px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; box-shadow: 0 4px 12px rgba(4,120,87,0.15);">
            <div style="display: flex; align-items: center; gap: 12px;">
              <div style="background: rgba(255,255,255,0.2); width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1.3rem;">🟢</div>
              <div>
                <h4 style="margin: 0; font-size: 1.1rem; color: #ffffff;">REGISTRO ÚNICO Y VÁLIDO</h4>
                <p style="margin: 3px 0 0; font-size: 0.85rem; color: #a7f3d0;">Esta cédula figura registrada formalmente en <strong>1 sola institución</strong> (${escaparHtmlAuditor(infoP.dea)} - ${escaparHtmlAuditor(infoP.escuela)} — ${escaparHtmlAuditor(infoP.municipio)} / ${escaparHtmlAuditor(infoP.parroquia)}) sin Alertas Rojas.</p>
              </div>
            </div>
            <span style="background: rgba(255,255,255,0.25); padding: 4px 12px; border-radius: 20px; font-size: 0.8rem; font-weight: bold;">Sin Alertas Rojas</span>
          </div>
        `;
      } else if (!esDuplicado && evaluacion.tieneAlertas) {
        const d = docs[0];
        const infoP = resolverDatosPlantel(d);
        html += `
          <div style="background: linear-gradient(135deg, #991b1b 0%, #b91c1c 100%); color: white; padding: 18px 22px; border-radius: 10px; margin-bottom: 18px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; box-shadow: 0 4px 15px rgba(185,28,28,0.22);">
            <div style="display: flex; align-items: center; gap: 12px;">
              <div style="background: rgba(255,255,255,0.2); width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1.5rem;">🚨</div>
              <div>
                <h4 style="margin: 0; font-size: 1.12rem; color: #ffffff;">REGISTRO ÚNICO CON IRREGULARIDAD NORMATIVA</h4>
                <p style="margin: 3px 0 0; font-size: 0.86rem; color: #fecaca;">
                  Aunque la cédula <strong>V-${escaparHtmlAuditor(cedulaBuscada)}</strong> tiene 1 registro (${escaparHtmlAuditor(infoP.dea)} - ${escaparHtmlAuditor(infoP.escuela)}), activa <strong>${evaluacion.alertas.length} Alerta(s) Roja(s)</strong>.
                </p>
              </div>
            </div>
            <span style="background: #ffffff; color: #b91c1c; padding: 6px 14px; border-radius: 20px; font-size: 0.84rem; font-weight: 800;">
              ${evaluacion.alertas.length} ALERTA(S) ROJA(S)
            </span>
          </div>
        `;
      } else if (esDuplicado && !evaluacion.tieneAlertas) {
        html += `
          <div style="background: linear-gradient(135deg, #0f766e 0%, #0d9488 100%); color: white; padding: 16px 20px; border-radius: 10px; margin-bottom: 18px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; box-shadow: 0 4px 12px rgba(13,148,136,0.18);">
            <div style="display: flex; align-items: center; gap: 12px;">
              <div style="background: rgba(255,255,255,0.2); width: 42px; height: 42px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1.4rem;">⚖️</div>
              <div>
                <h4 style="margin: 0; font-size: 1.1rem; color: #ffffff;">PLURICARGO DOCENTE COMPATIBLE (SIN ALERTAS ROJAS)</h4>
                <p style="margin: 3px 0 0; font-size: 0.86rem; color: #ccfbf1;">
                  La cédula <strong>V-${escaparHtmlAuditor(cedulaBuscada)}</strong> posee <strong>${docs.length} registros</strong> (${evaluacion.totalHoras} hrs/sem totales ≤ 54h), sin cabalgamiento horario ni incompatibilidad Nacional.
                </p>
              </div>
            </div>
            <span style="background: rgba(255,255,255,0.25); padding: 5px 14px; border-radius: 20px; font-size: 0.82rem; font-weight: 800;">
              ${docs.length} CARGOS COMPATIBLES
            </span>
          </div>
        `;
      } else {
        html += `
          <div style="background: linear-gradient(135deg, #991b1b 0%, #b91c1c 100%); color: white; padding: 18px 22px; border-radius: 10px; margin-bottom: 18px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; box-shadow: 0 4px 15px rgba(185,28,28,0.2);">
            <div style="display: flex; align-items: center; gap: 12px;">
              <div style="background: rgba(255,255,255,0.2); width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1.5rem;">🚨</div>
              <div>
                <h4 style="margin: 0; font-size: 1.15rem; color: #ffffff; letter-spacing: 0.5px;">ALERTA DE DUPLICIDAD / IRREGULARIDAD NORMATIVA</h4>
                <p style="margin: 3px 0 0; font-size: 0.88rem; color: #fecaca;">
                  La cédula <strong>V-${escaparHtmlAuditor(cedulaBuscada)}</strong> aparece en <strong>${docs.length} REGISTROS</strong> (${evaluacion.totalHoras} hrs/sem consolidadas) y dispara <strong>${evaluacion.alertas.length} Alerta(s) Roja(s)</strong>.
                </p>
              </div>
            </div>
            <span style="background: #ffffff; color: #b91c1c; padding: 6px 14px; border-radius: 20px; font-size: 0.85rem; font-weight: 800; box-shadow: 0 2px 6px rgba(0,0,0,0.15);">
              ${docs.length} REGISTROS · ${evaluacion.alertas.length} ALERTA(S)
            </span>
          </div>
        `;
      }

      if (evaluacion.tieneAlertas) {
        html += `
          <div style="background: #fff1f2; border: 2px solid #f43f5e; border-radius: 12px; padding: 16px 18px; margin-bottom: 22px; box-shadow: 0 4px 12px rgba(244,63,94,0.1);">
            <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 12px;">
              <h4 style="margin: 0; color: #9f1239; font-size: 0.98rem; display: flex; align-items: center; gap: 8px;">
                🚨 DICTAMEN DE AUDITORÍA — ALERTAS ROJAS DETECTADAS (${evaluacion.alertas.length})
              </h4>
              <span style="font-size: 0.78rem; font-weight: 700; color: #be123c; background: #ffe4e6; padding: 3px 10px; border-radius: 12px;">
                Carga consolidada: ${evaluacion.totalHoras} hrs/semana
              </span>
            </div>
            <div style="display: flex; flex-direction: column; gap: 8px;">
              ${evaluacion.alertas.map(a => `
                <div style="background: #ffffff; border-left: 4px solid #e11d48; border-radius: 6px; padding: 10px 12px; font-size: 0.84rem; color: #334155;">
                  <div style="font-weight: 800; color: #be123c; margin-bottom: 3px;">🔴 ${escaparHtmlAuditor(a.titulo)}</div>
                  <div style="line-height: 1.4;">${escaparHtmlAuditor(a.detalle)}</div>
                </div>
              `).join('')}
            </div>
          </div>
        `;
      }

      // TABLA RESUMEN DE AUDITORÍA LABORAL (FRENTE A FRENTE / REGISTRO OFICIAL)
      const tituloTabla = esDuplicado
        ? 'Resumen Comparativo de Discrepancias (Auditoría Laboral Completa)'
        : 'Resumen de Auditoría Laboral (Datos Oficiales del Funcionario)';
      const subBadgeTabla = esDuplicado
        ? `Comparativa Integral de ${docs.length} Instituciones`
        : `1 Institución Registrada (DEA: ${resolverDatosPlantel(docs[0]).dea})`;

      html += `
        <div style="background: white; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin-bottom: 30px; box-shadow: 0 2px 10px rgba(0,0,0,0.03); overflow-x: auto;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; flex-wrap: wrap; gap: 10px;">
            <h4 style="margin: 0; color: #1e293b; font-size: 1.05rem; display: flex; align-items: center; gap: 8px;">
              <span>📊</span> ${tituloTabla}
            </h4>
            <span style="font-size: 0.8rem; background: #f1f5f9; color: #475569; padding: 4px 10px; border-radius: 6px; font-weight: 600;">
              ${subBadgeTabla}
            </span>
          </div>
          <table style="width: 100%; border-collapse: collapse; font-size: 0.86rem; text-align: left;">
            <thead>
              <tr style="background: #f8fafc; border-bottom: 2px solid #cbd5e1;">
                <th style="padding: 12px 14px; color: #334155; width: 220px; font-weight: 700; text-transform: uppercase; font-size: 0.78rem; letter-spacing: 0.5px;">Parámetro Laboral</th>
                ${docs.map((d, idx) => {
                  const infoPlantel = resolverDatosPlantel(d);
                  const depTag = (d.dependencia || d['DEPENDENCIA'] || 'NACIONAL').toUpperCase();
                  const depBg = depTag.includes('EST') ? '#ecfdf5' : '#eff6ff';
                  const depTxt = depTag.includes('EST') ? '#047857' : '#1d4ed8';
                  const depBorder = depTag.includes('EST') ? '#a7f3d0' : '#bfdbfe';
                  const labelCol = esDuplicado ? `Registro #${idx + 1}` : 'Expediente Oficial';
                  return `
                    <th style="padding: 12px 14px; color: #0284c7; font-weight: bold; border-left: 2px solid #e2e8f0;">
                      <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 3px;">
                        <span>${labelCol}</span>
                        <span style="background: ${depBg}; color: ${depTxt}; border: 1px solid ${depBorder}; font-size: 0.72rem; padding: 2px 7px; border-radius: 4px;">${depTag}</span>
                      </div>
                      <div style="font-size: 0.8rem; color: #64748b; font-weight: normal; font-family: monospace;">DEA: ${infoPlantel.dea}</div>
                    </th>
                  `;
                }).join('')}
              </tr>
            </thead>
            <tbody>
              <!-- CONTEXTO INSTITUCIONAL -->
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">Plantel / Ubicación</td>
                ${docs.map(d => `<td style="padding: 10px 14px; color: #1e293b; border-left: 1px solid #f1f5f9; font-weight: 600;">${resolverDatosPlantel(d).escuela}</td>`).join('')}
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">Código DEA</td>
                ${docs.map(d => `<td style="padding: 10px 14px; font-family: monospace; font-weight: bold; color: #0284c7; border-left: 1px solid #f1f5f9;">${resolverDatosPlantel(d).dea}</td>`).join('')}
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">Municipio / Parroquia</td>
                ${docs.map(d => {
                  const ip = resolverDatosPlantel(d);
                  return `<td style="padding: 10px 14px; color: #475569; border-left: 1px solid #f1f5f9;"><strong>${ip.municipio}</strong> — ${ip.parroquia}</td>`;
                }).join('')}
              </tr>

              <!-- 2. DATOS LABORALES (ORDEN EXACTO FICHA DEL DIRECTOR) -->
              <tr style="background: #f1f5f9; border-top: 2px solid #cbd5e1; border-bottom: 1.5px solid #cbd5e1;">
                <td colspan="${docs.length + 1}" style="padding: 9px 14px; font-weight: 800; font-size: 0.85rem; color: #0f172a; letter-spacing: 0.5px;">
                  2. Datos Laborales
                </td>
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">UBICACIÓN ADMINISTRATIVA</td>
                ${docs.map(d => `<td style="padding: 10px 14px; font-family: monospace; color: #334155; border-left: 1px solid #f1f5f9;">${d['ubicacion-administrativa'] || d['UBICACIÓN ADMINISTRATIVA'] || d.ubicacionAdministrativa || 'N/R'}</td>`).join('')}
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">TIPO DE PERSONAL</td>
                ${docs.map(d => `<td style="padding: 10px 14px; color: #1e293b; border-left: 1px solid #f1f5f9; font-weight: 600;">${(d['tipo-personal'] || d['TIPO PERSONAL'] || d.tipoPersonal || 'DOCENTE').toUpperCase()}</td>`).join('')}
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">DEPENDENCIA</td>
                ${docs.map(d => {
                  const dep = (d.dependencia || d['DEPENDENCIA'] || 'NACIONAL').toUpperCase();
                  const color = dep.includes('EST') ? '#059669' : '#2563eb';
                  return `<td style="padding: 10px 14px; border-left: 1px solid #f1f5f9; font-weight: 700; color: ${color};">${dep}</td>`;
                }).join('')}
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">CARGO</td>
                ${docs.map(d => `<td style="padding: 10px 14px; color: #1e293b; border-left: 1px solid #f1f5f9;"><strong>${d.cargo || d['CARGO'] || d['descripcion-cargo'] || 'DOCENTE'}</strong></td>`).join('')}
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">CÓDIGO RAC</td>
                ${docs.map(d => `<td style="padding: 10px 14px; font-family: monospace; font-weight: 600; color: #0284c7; border-left: 1px solid #f1f5f9;">${d['codigo-rac'] || d['codigo-cargo'] || d['CODIGO RAC'] || 'S/C'}</td>`).join('')}
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">TITULAR / INTERINO</td>
                ${docs.map(d => {
                  const rawTit = String(d.titular || d['TITULAR'] || d.condicion || 'Titular').trim();
                  const esTit = rawTit.toUpperCase() === 'SI' || rawTit.toUpperCase() === 'TITULAR';
                  const esInt = rawTit.toUpperCase() === 'NO' || rawTit.toUpperCase().includes('INT') || rawTit.toUpperCase().includes('CONT');
                  const dispTit = esTit ? 'Titular' : (esInt ? 'Interino / Contratado' : rawTit);
                  return `<td style="padding: 10px 14px; color: #334155; border-left: 1px solid #f1f5f9;"><strong>${dispTit}</strong></td>`;
                }).join('')}
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">FECHA DE INGRESO</td>
                ${docs.map(d => `<td style="padding: 10px 14px; color: #334155; border-left: 1px solid #f1f5f9;">${d['fecha-ingreso'] || d.fechaIngreso || d['FECHA DE INGRESO'] || 'N/R'}</td>`).join('')}
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">ANTIGÜEDAD (AÑOS)</td>
                ${docs.map(d => {
                  let ant = d.antiguedad ?? d['ANTIGUEDAD'] ?? d.antigüedad;
                  if (ant === undefined || ant === null || ant === '') {
                    const fIng = String(d['fecha-ingreso'] || d.fechaIngreso || d['FECHA DE INGRESO'] || '').trim();
                    if (fIng) {
                      let yyyy, mm, dd;
                      if (fIng.includes('/')) {
                        const parts = fIng.split('/');
                        if (parts.length === 3) {
                          dd = parseInt(parts[0], 10);
                          mm = parseInt(parts[1], 10) - 1;
                          yyyy = parseInt(parts[2], 10);
                        }
                      } else if (fIng.includes('-')) {
                        const parts = fIng.split('-');
                        if (parts.length === 3) {
                          yyyy = parseInt(parts[0], 10);
                          mm = parseInt(parts[1], 10) - 1;
                          dd = parseInt(parts[2], 10);
                        }
                      }
                      if (yyyy && !isNaN(yyyy)) {
                        const hoy = new Date();
                        ant = hoy.getFullYear() - yyyy;
                        const mDiff = hoy.getMonth() - mm;
                        if (mDiff < 0 || (mDiff === 0 && hoy.getDate() < dd)) ant--;
                        ant = Math.max(0, ant);
                      }
                    }
                  }
                  return `<td style="padding: 10px 14px; color: #334155; border-left: 1px solid #f1f5f9;">${ant !== undefined && ant !== null && ant !== '' ? `${ant} años` : '0 años'}</td>`;
                }).join('')}
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">TURNOS QUE ATIENDE</td>
                ${docs.map(d => `<td style="padding: 10px 14px; color: #334155; border-left: 1px solid #f1f5f9;">${d['turnos-atiende'] || d.turnos || d['TURNOS QUE ATIENDE'] || 'MAÑANA'}</td>`).join('')}
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">¿ATIENDE MATRÍCULA?</td>
                ${docs.map(d => {
                  const mat = (d['atiende-matricula'] || d['ATIENDE MATRICUAL'] || 'NO').toUpperCase();
                  const matBg = mat === 'SI' ? '#dbeafe' : '#f1f5f9';
                  const matTxt = mat === 'SI' ? '#1e40af' : '#64748b';
                  return `<td style="padding: 10px 14px; border-left: 1px solid #f1f5f9;"><span style="background: ${matBg}; color: ${matTxt}; padding: 2px 8px; border-radius: 4px; font-size: 0.78rem; font-weight: bold;">${mat}</span></td>`;
                }).join('')}
              </tr>

              <!-- ASIGNACIÓN PEDAGÓGICA Y CARGA HORARIA -->
              <tr style="background: #f0fdf4; border-top: 1.5px solid #bbf7d0; border-bottom: 1.5px solid #bbf7d0;">
                <td colspan="${docs.length + 1}" style="padding: 8px 14px; font-weight: 700; font-size: 0.8rem; color: #166534; letter-spacing: 0.3px;">
                  🎓 Asignación Pedagógica y Carga Horaria (Frente a Alumnos)
                </td>
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">NIVEL / MODALIDAD</td>
                ${docs.map(d => `<td style="padding: 10px 14px; color: #334155; border-left: 1px solid #f1f5f9;">${d['nivel-modalidad'] || d['nivel'] || d['NIVEL'] || 'N/R'}</td>`).join('')}
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">ESPECIALIDAD IMPARTE</td>
                ${docs.map(d => `<td style="padding: 10px 14px; color: #334155; border-left: 1px solid #f1f5f9;">${d['especialidad-imparte'] || d['especialidad'] || d['ESPECIALIDAD'] || 'N/R'}</td>`).join('')}
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">HORAS SEGÚN RECIBO (H.DOC / H.ADM)</td>
                ${docs.map(d => {
                  const rec = d['horas-recibo'] ?? d.horasRecibo ?? d['HORAS ACADEMICAS'] ?? 40;
                  const tp = (d['tipo-personal'] || d['TIPO PERSONAL'] || '').toUpperCase();
                  const tag = tp === 'DOCENTE' ? 'H.DOC' : 'H.ADM';
                  return `<td style="padding: 10px 14px; color: #1e293b; border-left: 1px solid #f1f5f9; font-weight: 700;">${rec} hrs <span style="font-size: 0.76rem; color: #64748b; font-weight: normal;">(${tag})</span></td>`;
                }).join('')}
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">HORAS ACADÉMICAS</td>
                ${docs.map(d => {
                  const acad = d['horas-academicas'] ?? d.horasAcademicas ?? d['HORAS ACADEMICAS'] ?? 0;
                  return `<td style="padding: 10px 14px; color: #0284c7; border-left: 1px solid #f1f5f9; font-weight: 700;">${acad} hrs</td>`;
                }).join('')}
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">HORAS ADMINISTRATIVAS</td>
                ${docs.map(d => {
                  const adm = d['horas-administrativas'] ?? d.horasAdministrativas ?? d['HORAS ADMINISTRATIVAS'] ?? 0;
                  return `<td style="padding: 10px 14px; color: #475569; border-left: 1px solid #f1f5f9; font-weight: 700;">${adm} hrs</td>`;
                }).join('')}
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">HORAS POR PROGRAMAR</td>
                ${docs.map(d => {
                  const rec = Number(d['horas-recibo'] ?? d.horasRecibo ?? 40);
                  const acad = Number(d['horas-academicas'] ?? d.horasAcademicas ?? 0);
                  const adm = Number(d['horas-administrativas'] ?? d.horasAdministrativas ?? 0);
                  const prog = d['horas-por-programar'] ?? Math.max(0, rec - (acad + adm));
                  const color = prog > 0 ? '#b45309' : '#15803d';
                  return `<td style="padding: 10px 14px; border-left: 1px solid #f1f5f9; font-weight: 700; color: ${color};">${prog} hrs</td>`;
                }).join('')}
              </tr>

              <!-- 3. SITUACIÓN DEL TRABAJADOR -->
              <tr style="background: #f1f5f9; border-top: 2px solid #cbd5e1; border-bottom: 1.5px solid #cbd5e1;">
                <td colspan="${docs.length + 1}" style="padding: 9px 14px; font-weight: 800; font-size: 0.85rem; color: #0f172a; letter-spacing: 0.5px;">
                  3. Situación del Trabajador
                </td>
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">SITUACIÓN LABORAL</td>
                ${docs.map(d => {
                  const sit = (d['situacion-laboral'] || d.situacion || d['SITUACIÓN DEL TRABAJADOR'] || 'ACTIVO').toUpperCase();
                  const colorBg = sit.includes('ACT') ? '#dcfce7' : '#fee2e2';
                  const colorTxt = sit.includes('ACT') ? '#166534' : '#991b1b';
                  return `<td style="padding: 10px 14px; border-left: 1px solid #f1f5f9;"><span style="background: ${colorBg}; color: ${colorTxt}; padding: 2px 8px; border-radius: 4px; font-size: 0.78rem; font-weight: bold;">${sit}</span></td>`;
                }).join('')}
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">DESCRIPCIÓN</td>
                ${docs.map(d => `<td style="padding: 10px 14px; color: #475569; border-left: 1px solid #f1f5f9; font-size: 0.82rem;">${d['descripcion-situacion'] || (String(d['situacion-laboral'] || '').toUpperCase().includes('ACT') ? 'PERSONAL QUE CUMPLE FUNCIONES EN EL PLANTEL' : 'Sin descripción')}</td>`).join('')}
              </tr>
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">OBSERVACIONES</td>
                ${docs.map(d => `<td style="padding: 10px 14px; color: #334155; font-size: 0.82rem; border-left: 1px solid #f1f5f9; line-height: 1.4;">${d.observaciones || d.observacion || d['OBSERVACIÓN'] || 'Sin observaciones registradas'}</td>`).join('')}
              </tr>
              <tr>
                <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">ID DEL DOCUMENTO</td>
                ${docs.map(d => `<td style="padding: 10px 14px; font-family: monospace; font-size: 0.76rem; color: #64748b; border-left: 1px solid #f1f5f9;">${d.id}</td>`).join('')}
              </tr>
            </tbody>
          </table>
        </div>
      `;

      // FICHAS COMPLETAS DETALLADAS (EXPEDIENTES INDIVIDUALES)
      html += `
        <h3 style="color: #0f172a; font-size: 1.25rem; margin: 0 0 15px; display: flex; align-items: center; gap: 8px;">
          <span>📋</span> ${esDuplicado ? 'Expedientes Detallados por Institución' : 'Expediente Completo del Funcionario'}
        </h3>
        <div style="display: flex; flex-direction: column; gap: 24px;">
      `;

      docs.forEach((d, idx) => {
        const nombre = (d['nombre-apellido'] || d['apellidos-nombres'] || d.nombre || d['NOMBRE Y APELLIDO'] || 'Sin Nombre').toUpperCase();
        const ced = d['cedula-identidad'] || d.cedula || d.CEDULA || cedulaBuscada;
        const nac = d.nacionalidad || d.NACIONALIDAD || 'V';
        const infoP = resolverDatosPlantel(d);
        const dea = infoP.dea;
        const escuela = infoP.escuela;
        const cargo = d.cargo || d['descripcion-cargo'] || d['CARGO'] || 'DOCENTE';
        const codRac = d['codigo-rac'] || d['codigo-cargo'] || d['CODIGO RAC'] || 'S/C';
        const dep = (d.dependencia || d['DEPENDENCIA'] || 'NACIONAL').toUpperCase();
        const tipoPer = (d['tipo-personal'] || d.tipoPersonal || d['TIPO PERSONAL'] || 'DOCENTE').toUpperCase();
        const sitLab = (d['situacion-laboral'] || d.situacion || d['SITUACIÓN DEL TRABAJADOR'] || 'ACTIVO').toUpperCase();

        const rawTit = String(d.titular || d['TITULAR'] || d.condicion || 'Titular').trim();
        const esTit = rawTit.toUpperCase() === 'SI' || rawTit.toUpperCase() === 'TITULAR';
        const esInt = rawTit.toUpperCase() === 'NO' || rawTit.toUpperCase().includes('INT') || rawTit.toUpperCase().includes('CONT');
        const dispTit = esTit ? 'Titular' : (esInt ? 'Interino / Contratado' : rawTit);

        const ubicacionAdmin = d['ubicacion-administrativa'] || d['UBICACIÓN ADMINISTRATIVA'] || d.ubicacionAdministrativa || 'N/R';
        const fIngreso = d['fecha-ingreso'] || d.fechaIngreso || d['FECHA DE INGRESO'] || 'N/R';

        let ant = d.antiguedad ?? d['ANTIGUEDAD'] ?? d.antigüedad;
        if (ant === undefined || ant === null || ant === '') {
          if (fIngreso && fIngreso !== 'N/R') {
            let yyyy, mm, dd;
            if (fIngreso.includes('/')) {
              const parts = fIngreso.split('/');
              if (parts.length === 3) {
                dd = parseInt(parts[0], 10);
                mm = parseInt(parts[1], 10) - 1;
                yyyy = parseInt(parts[2], 10);
              }
            } else if (fIngreso.includes('-')) {
              const parts = fIngreso.split('-');
              if (parts.length === 3) {
                yyyy = parseInt(parts[0], 10);
                mm = parseInt(parts[1], 10) - 1;
                dd = parseInt(parts[2], 10);
              }
            }
            if (yyyy && !isNaN(yyyy)) {
              const hoy = new Date();
              ant = hoy.getFullYear() - yyyy;
              const mDiff = hoy.getMonth() - mm;
              if (mDiff < 0 || (mDiff === 0 && hoy.getDate() < dd)) ant--;
              ant = Math.max(0, ant);
            }
          }
        }
        if (ant === undefined || ant === null || ant === '') ant = 0;

        const turnos = d['turnos-atiende'] || d.turnos || d['TURNOS QUE ATIENDE'] || 'MAÑANA';
        const matricula = (d['atiende-matricula'] || d['ATIENDE MATRICUAL'] || 'NO').toUpperCase();

        const nivelModalidad = d['nivel-modalidad'] || d['nivel'] || d['NIVEL'] || 'N/R';
        const especialidad = d['especialidad-imparte'] || d['especialidad'] || d['ESPECIALIDAD'] || 'N/R';

        const hrsRec = d['horas-recibo'] ?? d.horasRecibo ?? d['HORAS ACADEMICAS'] ?? 40;
        const tag = tipoPer === 'DOCENTE' ? 'H.DOC' : 'H.ADM';
        const hrsAcad = d['horas-academicas'] ?? d.horasAcademicas ?? d['HORAS ACADEMICAS'] ?? 0;
        const hrsAdm = d['horas-administrativas'] ?? d.horasAdministrativas ?? d['HORAS ADMINISTRATIVAS'] ?? 0;
        const hrsProg = d['horas-por-programar'] ?? Math.max(0, Number(hrsRec) - (Number(hrsAcad) + Number(hrsAdm)));

        const descSit = d['descripcion-situacion'] || (sitLab.includes('ACT') ? 'PERSONAL QUE CUMPLE FUNCIONES EN EL PLANTEL' : 'Sin descripción');
        const obsCompleta = d.observaciones || d.observacion || d['OBSERVACIÓN'] || 'Sin observaciones registradas';

        // Carga horaria detallada
        const carga31059 = parsearCargaHoraria(d['31059']);
        const carga31060 = parsearCargaHoraria(d['31060']);
        const materiasTotal = [...carga31059, ...carga31060];

        // Observación de primaria si aplica
        let obsPrimaria = '';
        if (d.primaria) {
          try {
            const pObj = typeof d.primaria === 'string' ? JSON.parse(d.primaria) : d.primaria;
            if (pObj && pObj.observacion) obsPrimaria = pObj.observacion;
          } catch(e) {}
        }

        html += `
          <div style="background: white; border: 1px solid #cbd5e1; border-radius: 14px; overflow: hidden; box-shadow: 0 4px 14px rgba(0,0,0,0.05);">
            <!-- Encabezado de Ficha -->
            <div style="background: #f8fafc; border-bottom: 2px solid #e2e8f0; padding: 18px 22px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
              <div>
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 4px;">
                  <span style="background: #0284c7; color: white; padding: 3px 10px; border-radius: 6px; font-size: 0.78rem; font-weight: bold; letter-spacing: 0.5px;">
                    ${esDuplicado ? `INSTITUCIÓN #${idx + 1}` : 'FICHA INSTITUCIONAL'}
                  </span>
                  <span style="font-family: monospace; font-size: 0.82rem; color: #64748b; background: #e2e8f0; padding: 2px 8px; border-radius: 4px;">
                    ID: ${d.id}
                  </span>
                </div>
                <h3 style="margin: 0; color: #0f172a; font-size: 1.25rem;">${nombre}</h3>
                <div style="color: #475569; font-size: 0.9rem; margin-top: 3px;">
                  C.I: <strong style="font-family: monospace; color: #0284c7;">${nac}-${ced}</strong> | Plantel: <strong>${escuela}</strong> (DEA: <code style="color: #0369a1;">${dea}</code>) | Ubicación: <strong style="color: #047857;">${infoP.municipio} — ${infoP.parroquia}</strong>
                </div>
              </div>

              <!-- Botones de Acción sobre el Plantel -->
              <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                <button type="button" class="btn-auditor-ver-plantel" data-dea="${dea}"
                  style="background: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; padding: 7px 14px; border-radius: 6px; font-size: 0.82rem; font-weight: bold; cursor: pointer; display: flex; align-items: center; gap: 5px;">
                  🏫 Ver Escuela
                </button>
                <button type="button" class="btn-auditor-supervision" data-dea="${dea}" data-nombre="${escuela}"
                  style="background: #0284c7; color: white; border: none; padding: 7px 14px; border-radius: 6px; font-size: 0.82rem; font-weight: bold; cursor: pointer; display: flex; align-items: center; gap: 5px;">
                  👁️ Modo Supervisión
                </button>
                ${!ctxJurisdiccion.esMunAdmin ? `
                <button type="button" class="btn-auditor-eliminar-expediente" data-id="${d.id}" data-cedula="${ced}"
                  style="background: #ef4444; color: white; border: none; padding: 7px 14px; border-radius: 6px; font-size: 0.82rem; font-weight: bold; cursor: pointer; display: flex; align-items: center; gap: 5px;"
                  title="Eliminar este expediente de la base de datos">
                  🗑️ Eliminar Expediente
                </button>
                ` : ''}
              </div>
            </div>

            <!-- Cuerpo de Ficha en Secciones Claras -->
            <div style="padding: 22px; display: flex; flex-direction: column; gap: 20px;">
              
              <!-- 2. DATOS LABORALES (ORDEN EXACTO FICHA DEL DIRECTOR) -->
              <div>
                <h5 style="color: #0284c7; font-size: 0.9rem; text-transform: uppercase; letter-spacing: 0.5px; margin: 0 0 10px; display: flex; align-items: center; gap: 6px;">
                  <span>💼</span> 2. Datos Laborales
                </h5>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; background: #f8fafc; padding: 14px 18px; border-radius: 8px; border: 1px solid #e2e8f0; font-size: 0.85rem;">
                  <div><span style="color: #64748b;">UBICACIÓN ADMINISTRATIVA:</span> <strong style="color: #1e293b; display: block; font-family: monospace;">${ubicacionAdmin}</strong></div>
                  <div><span style="color: #64748b;">TIPO DE PERSONAL:</span> <strong style="color: #1e293b; display: block;">${tipoPer}</strong></div>
                  <div><span style="color: #64748b;">DEPENDENCIA:</span> <strong style="color: ${dep.includes('EST') ? '#059669' : '#2563eb'}; display: block;">${dep}</strong></div>
                  <div><span style="color: #64748b;">CARGO:</span> <strong style="color: #1e293b; display: block;">${cargo}</strong></div>
                  <div><span style="color: #64748b;">CÓDIGO RAC:</span> <strong style="color: #0284c7; display: block; font-family: monospace;">${codRac}</strong></div>
                  ${(d['cargo-planta'] || d.cargo_planta) ? `<div><span style="color: #64748b;">CARGO / NIVEL EN PLANTA:</span> <strong style="color: #6b21a8; display: block;">${escaparHtmlAuditor(String(d['cargo-planta'] || d.cargo_planta).toUpperCase())}</strong></div>` : ''}
                  ${(d['cargo-estructura-municipal'] || d.cargo_estructura_municipal) ? `<div><span style="color: #64748b;">CARGO ESTRUCTURA MUNICIPAL:</span> <strong style="color: #0f766e; display: block;">${escaparHtmlAuditor(String(d['cargo-estructura-municipal'] || d.cargo_estructura_municipal).toUpperCase())}</strong></div>` : ''}
                  <div><span style="color: #64748b;">TITULAR / INTERINO:</span> <strong style="color: #1e293b; display: block;">${dispTit}</strong></div>
                  <div><span style="color: #64748b;">FECHA DE INGRESO:</span> <strong style="color: #1e293b; display: block;">${fIngreso}</strong></div>
                  <div><span style="color: #64748b;">ANTIGÜEDAD (AÑOS):</span> <strong style="color: #1e293b; display: block;">${ant} años</strong></div>
                  <div><span style="color: #64748b;">TURNOS QUE ATIENDE:</span> <strong style="color: #1e293b; display: block;">${turnos}</strong></div>
                  <div><span style="color: #64748b;">¿ATIENDE MATRÍCULA?:</span> <strong style="color: #1e293b; display: block;">${matricula}</strong></div>
                </div>
              </div>

              <!-- ASIGNACIÓN PEDAGÓGICA Y CARGA HORARIA (FRENTE A ALUMNOS) -->
              <div style="background: #f0fdf4; border: 1.5px solid #bbf7d0; border-radius: 10px; padding: 16px 20px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
                  <h5 style="color: #166534; font-size: 0.9rem; text-transform: uppercase; letter-spacing: 0.5px; margin: 0; display: flex; align-items: center; gap: 6px;">
                    <span>🎓</span> Asignación Pedagógica y Carga Horaria (Frente a Alumnos)
                  </h5>
                  ${matricula === 'SI' ? `
                    <span style="background: #dcfce7; color: #15803d; border: 1px solid #86efac; padding: 2px 8px; border-radius: 12px; font-size: 0.75rem; font-weight: 700;">
                      Atención Directa de Matrícula
                    </span>
                  ` : ''}
                </div>
                
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-bottom: 14px; font-size: 0.85rem;">
                  <div><span style="color: #15803d;">NIVEL / MODALIDAD:</span> <strong style="color: #14532d; display: block;">${nivelModalidad}</strong></div>
                  <div><span style="color: #15803d;">ESPECIALIDAD IMPARTE:</span> <strong style="color: #14532d; display: block;">${especialidad}</strong></div>
                  <div><span style="color: #15803d;">HORAS SEGÚN RECIBO:</span> <strong style="color: #14532d; display: block;">${hrsRec} hrs (${tag})</strong></div>
                  <div><span style="color: #15803d;">HORAS ACADÉMICAS:</span> <strong style="color: #0284c7; display: block;">${hrsAcad} hrs</strong></div>
                  <div><span style="color: #15803d;">HORAS ADMINISTRATIVAS:</span> <strong style="color: #475569; display: block;">${hrsAdm} hrs</strong></div>
                  <div><span style="color: #15803d;">HORAS POR PROGRAMAR:</span> <strong style="color: ${hrsProg > 0 ? '#b45309' : '#15803d'}; display: block;">${hrsProg} hrs</strong></div>
                </div>

                <!-- Distribución Académica de Materias -->
                <div style="background: white; border: 1px solid #dcfce7; border-radius: 8px; padding: 12px 16px;">
                  <span style="font-size: 0.8rem; font-weight: 700; color: #166534; display: block; margin-bottom: 6px;">
                    📚 Asignaturas Académicas Distribuidas en Plantel:
                  </span>
                  ${materiasTotal.length > 0 ? `
                    <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                      ${materiasTotal.map(m => `
                        <span style="background: #eff6ff; color: #1e40af; border: 1px solid #bfdbfe; padding: 5px 12px; border-radius: 6px; font-size: 0.82rem; font-weight: 500;">
                          <strong>${m.anio}:</strong> ${m.materia} (${m.horas} hrs)
                        </span>
                      `).join('')}
                    </div>
                  ` : `
                    <div style="color: #64748b; font-size: 0.85rem; font-style: italic;">
                      Sin asignaturas académicas específicas desglosadas en este expediente institucional.
                    </div>
                  `}
                  ${obsPrimaria ? `
                    <div style="margin-top: 10px; font-size: 0.82rem; background: #fffbeb; color: #92400e; padding: 8px 12px; border-radius: 6px; border: 1px solid #fef3c7;">
                      📌 <strong>Nota de Primaria/Inactividad:</strong> ${obsPrimaria}
                    </div>
                  ` : ''}
                </div>
              </div>

              <!-- 3. SITUACIÓN DEL TRABAJADOR -->
              <div>
                <h5 style="color: #0284c7; font-size: 0.9rem; text-transform: uppercase; letter-spacing: 0.5px; margin: 0 0 10px; display: flex; align-items: center; gap: 6px;">
                  <span>📋</span> 3. Situación del Trabajador
                </h5>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; background: #f8fafc; padding: 14px 18px; border-radius: 8px; border: 1px solid #e2e8f0; font-size: 0.85rem;">
                  <div><span style="color: #64748b;">SITUACIÓN LABORAL:</span> <strong style="color: ${sitLab.includes('ACT') ? '#16a34a' : '#dc2626'}; display: block;">${sitLab}</strong></div>
                  <div><span style="color: #64748b;">DESCRIPCIÓN:</span> <strong style="color: #334155; display: block;">${descSit}</strong></div>
                  <div style="grid-column: 1 / -1;"><span style="color: #64748b;">OBSERVACIONES:</span> <strong style="color: #334155; display: block; font-weight: 500; line-height: 1.4;">${obsCompleta}</strong></div>
                </div>
              </div>

              <!-- 4. EXPEDIENTE PERSONAL Y CONTACTO -->
              <div>
                <h5 style="color: #0284c7; font-size: 0.9rem; text-transform: uppercase; letter-spacing: 0.5px; margin: 0 0 10px; display: flex; align-items: center; gap: 6px;">
                  <span>👤</span> Expediente Personal y Contacto
                </h5>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; background: #f8fafc; padding: 14px 18px; border-radius: 8px; border: 1px solid #e2e8f0; font-size: 0.85rem;">
                  <div><span style="color: #64748b;">Teléfono Móvil:</span> <strong style="color: #1e293b; display: block;">${d['tel-celular'] || d.telefono || 'N/R'}</strong></div>
                  <div><span style="color: #64748b;">Correo Electrónico:</span> <strong style="color: #1e293b; display: block; word-break: break-all;">${d.correo || d.email || 'N/R'}</strong></div>
                  <div><span style="color: #64748b;">Fecha Nacimiento / Edad:</span> <strong style="color: #1e293b; display: block;">${d['fecha-nacimiento'] || 'N/R'} (${d.edad || 0} años)</strong></div>
                  <div><span style="color: #64748b;">Estado Civil / Género:</span> <strong style="color: #1e293b; display: block;">${d['estado-civil'] || 'N/R'} / ${d.genero || 'N/R'}</strong></div>
                  <div><span style="color: #64748b;">Instrucción / Profesión:</span> <strong style="color: #1e293b; display: block;">${d.instruccion || 'N/R'} — ${d.profesion || 'N/R'}</strong></div>
                  <div><span style="color: #64748b;">Dirección:</span> <strong style="color: #1e293b; display: block;">${d.direccion || 'N/R'}</strong></div>
                  <div><span style="color: #64748b;">Tallas (Camisa / Pant. / Zap.):</span> <strong style="color: #1e293b; display: block;">${d['talla-camisa'] || '-'} / ${d['talla-pantalon'] || '-'} / ${d['talla-zapato'] || '-'}</strong></div>
                  <div><span style="color: #64748b;">Salud / Discapacidad:</span> <strong style="color: #1e293b; display: block;">${d['tipo-enfermedad'] || 'Ninguna'} (Disc: ${d.discapacidad || 'NO'})</strong></div>
                </div>
              </div>

            </div>
          </div>
        `;
      });

      html += `</div>`;
      resultadosBody.innerHTML = html;

      // Event listeners para los botones de las fichas
      resultadosBody.querySelectorAll('.btn-auditor-ver-plantel').forEach(btn => {
        btn.addEventListener('click', () => {
          const dea = btn.getAttribute('data-dea');
          if (dea && typeof window.abrirFichaAuditoria === 'function') {
            window.abrirFichaAuditoria(dea);
          }
        });
      });

      resultadosBody.querySelectorAll('.btn-auditor-supervision').forEach(btn => {
        btn.addEventListener('click', () => {
          const dea = btn.getAttribute('data-dea');
          const nom = btn.getAttribute('data-nombre');
          if (dea && typeof window.iniciarSupervisionPlantel === 'function') {
            window.iniciarSupervisionPlantel(dea, nom);
          }
        });
      });

      resultadosBody.querySelectorAll('.btn-auditor-eliminar-expediente').forEach(btn => {
        btn.addEventListener('click', async () => {
          if (obtenerContextoJurisdiccionAuditor().esMunAdmin) {
            showToast("El Coordinador Municipal no tiene potestad para eliminar expedientes desde el Auditor.", "warning");
            return;
          }
          const docId = btn.getAttribute('data-id');
          const ced = btn.getAttribute('data-cedula');
          const confirmado = await showConfirm(
            "Eliminar Expediente",
            `¿Estás completamente seguro de eliminar de forma permanente el expediente con Cédula ${ced} (ID de Documento: ${docId}) de la base de datos de Firebase? Esta acción es irreversible.`,
            "danger"
          );
          if (!confirmado) return;
          try {
            btn.disabled = true;
            btn.innerHTML = '⏳ Eliminando...';
            await deleteDoc(doc(db, 'cargos_personal', docId));
            if (window._cacheExportPersonal) {
              const todosCache = Array.isArray(window._cacheExportPersonal.TODOS)
                ? window._cacheExportPersonal.TODOS.filter(item => item.id !== docId)
                : null;
              window._cacheExportPersonal = todosCache ? { TODOS: todosCache } : {};
            }
            showToast(`Expediente ${docId} eliminado exitosamente de la base de datos.`, "success", 5000);

            if (window._ultimoAuditorDocsActual && window._ultimoAuditorDocsActual.cedula === ced) {
              const restantes = window._ultimoAuditorDocsActual.docs.filter(item => item.id !== docId);
              if (restantes.length > 0) {
                renderResultadosAuditoria(ced, restantes);
              } else {
                window._ultimoAuditorDocsActual = null;
                renderResultadosAuditoria(ced, []);
              }
            } else {
              const cardEl = btn.closest('div[style*="border-radius: 14px"]');
              if (cardEl) cardEl.remove();
            }

            if (typeof window._refrescarEscanerDesdeMemoria === 'function') {
              window._refrescarEscanerDesdeMemoria();
            }
          } catch(err) {
            console.error("Error al eliminar expediente:", err);
            showAlert("Error", "No se pudo eliminar el expediente: " + err.message, "danger");
            btn.disabled = false;
            btn.innerHTML = '🗑️ Eliminar Expediente';
          }
        });
      });
    }

    // =========================================================================
    // SUB-MÓDULO: ESCÁNER CENTRALIZADO DE CIERRE DE JORNADA (5 ALERTAS ROJAS)
    // Exclusivo SuperAdmin / Admin Estadal / ZonAdmin (Zero-Cost Spark)
    // =========================================================================
    function setupEscanerAlertasRojas() {
      const btnModoInd = document.getElementById('btn-modo-auditor-individual');
      const btnModoEsc = document.getElementById('btn-modo-auditor-escaner');
      const secInd = document.getElementById('seccion-auditor-individual');
      const secEsc = document.getElementById('seccion-auditor-escaner');
      const selAmbito = document.getElementById('sel-ambito-escaner-alertas');
      const chkDemo = document.getElementById('chk-incluir-demo-escaner');
      const btnEjecutar = document.getElementById('btn-ejecutar-escaner-alertas');
      const btnSync = document.getElementById('btn-sync-escaner-alertas');
      const btnExportar = document.getElementById('btn-exportar-alertas-excel');
      const cardsFiltro = document.querySelectorAll('.card-filtro-alerta-roja');
      const inpFiltroTabla = document.getElementById('inp-filtrar-tabla-escaner');
      const lblResumenFiltro = document.getElementById('lbl-resumen-filtro-escaner');
      const boxInicial = document.getElementById('escaner-alertas-inicial');
      const boxSpinner = document.getElementById('escaner-alertas-spinner');
      const boxResultados = document.getElementById('escaner-alertas-resultados');
      const tbody = document.getElementById('tbody-escaner-alertas');

      if (!btnModoInd || !btnModoEsc || !secInd || !secEsc) return;

      let resultadosConAlertas = [];
      let resultadosFiltradosActuales = [];
      let filtroAlertaActivo = 'ALL';
      let barridoEjecutado = false;

      const rolActual = String(userData?.rol || window.sgh_user_data?.rol || '').toLowerCase();
      const puedeEscanear = rolActual === 'superadmin' || rolActual === 'zonadmin' || rolActual === 'admin';
      btnModoEsc.style.display = puedeEscanear ? 'inline-flex' : 'none';

      function activarModoAuditor(modo) {
        const esEscaner = modo === 'escaner' && puedeEscanear;
        secInd.style.display = esEscaner ? 'none' : 'block';
        secEsc.style.display = esEscaner ? 'block' : 'none';

        btnModoInd.style.background = esEscaner ? 'transparent' : 'white';
        btnModoInd.style.color = esEscaner ? '#475569' : '#0f172a';
        btnModoInd.style.boxShadow = esEscaner ? 'none' : '0 1px 4px rgba(0,0,0,0.08)';

        btnModoEsc.style.background = esEscaner ? '#991b1b' : 'transparent';
        btnModoEsc.style.color = esEscaner ? '#ffffff' : '#991b1b';
        btnModoEsc.style.boxShadow = esEscaner ? '0 2px 6px rgba(153,27,27,0.22)' : 'none';
      }

      btnModoInd.addEventListener('click', () => activarModoAuditor('individual'));
      btnModoEsc.addEventListener('click', () => {
        if (!puedeEscanear) {
          showToast('El Escáner Centralizado de Alertas Rojas está reservado para Administración Estadal.', 'warning');
          return;
        }
        activarModoAuditor('escaner');
      });

      if (selAmbito) {
        const municipiosOrdenados = [...getMunicipios()].sort((a, b) => a.localeCompare(b));
        selAmbito.innerHTML = `
          <option value="TODOS" style="font-weight: bold;">⭐ CONSOLIDADO ESTADAL (TODOS LOS MUNICIPIOS)</option>
          ${municipiosOrdenados.map(m => `<option value="${escaparHtmlAuditor(m)}">${escaparHtmlAuditor(m)}</option>`).join('')}
        `;
      }

      function extraerNombreFuncionario(docs) {
        for (const d of docs) {
          const directo = d['nombre-apellido'] || d['apellidos-nombres'] || d.nombre || d.nombres || d['APELLIDOS Y NOMBRES'] || d['NOMBRE Y APELLIDO'];
          if (directo && String(directo).trim()) return String(directo).trim().toUpperCase();
          const partes = [d['primer-apellido'] || d.primer_apellido, d['segundo-apellido'] || d.segundo_apellido, d['primer-nombre'] || d.primer_nombre, d['segundo-nombre'] || d.segundo_nombre]
            .filter(Boolean)
            .map(s => String(s).trim());
          if (partes.length > 0) return partes.join(' ').replace(/\s+/g, ' ').toUpperCase();
        }
        return 'FUNCIONARIO SIN NOMBRE';
      }

      async function asegurarDatosNominaEscaner(forzarSync = false) {
        window._cacheExportPersonal = window._cacheExportPersonal || {};

        if (!Array.isArray(currentPlanteles) || currentPlanteles.length === 0) {
          const cacheP = typeof obtenerPlantelesEstadalCache === 'function' ? obtenerPlantelesEstadalCache() : null;
          if (!forzarSync && Array.isArray(cacheP) && cacheP.length > 0) {
            currentPlanteles = cacheP;
          }
        }

        if (forzarSync || !Array.isArray(currentPlanteles) || currentPlanteles.length === 0) {
          const snapPlanteles = forzarSync
            ? await getDocsFromServer(collection(db, 'planteles'))
            : await getDocs(collection(db, 'planteles'));
          const listaP = [];
          snapPlanteles.forEach(pDoc => listaP.push({ id: pDoc.id, ...pDoc.data() }));
          currentPlanteles = listaP;
          if (typeof guardarPlantelesEstadalCache === 'function') guardarPlantelesEstadalCache(listaP);
        }

        if (forzarSync || !Array.isArray(window._cacheExportPersonal.TODOS) || window._cacheExportPersonal.TODOS.length === 0) {
          const snapPersonal = forzarSync
            ? await getDocsFromServer(collection(db, 'cargos_personal'))
            : await getDocs(collection(db, 'cargos_personal'));
          const listaDocs = [];
          snapPersonal.forEach(pDoc => listaDocs.push({ id: pDoc.id, ...pDoc.data() }));
          window._cacheExportPersonal.TODOS = listaDocs;
        }

        if (btnSync) btnSync.style.display = 'inline-flex';
      }

      function construirMapaPlanteles() {
        const mapa = new Map();
        (currentPlanteles || []).forEach(p => {
          const dea = String(p.codigos?.plantel || p.codigoDEA || p.id || '').trim().toUpperCase();
          if (dea) mapa.set(dea, p);
        });
        return mapa;
      }

      function procesarNominasEnMemoria() {
        const todosDocs = Array.isArray(window._cacheExportPersonal?.TODOS) ? window._cacheExportPersonal.TODOS : [];
        const plantelesMap = construirMapaPlanteles();
        const incluirDemo = chkDemo ? chkDemo.checked : true;
        const ambitoSel = (selAmbito?.value || 'TODOS').trim().toUpperCase();
        const ambitoNorm = ambitoSel === 'TODOS' ? 'TODOS' : normalizarMunicipio(ambitoSel);

        const porCedula = new Map();
        todosDocs.forEach((d) => {
          const deaRaw = String(d['codigo-plantel'] || d['codigoDEA'] || d['codigoPlantel'] || d['CODIGO DEL PLANTEL'] || '').trim().toUpperCase();
          if (!incluirDemo && deaRaw.startsWith('DEMO')) return;

          const cedRaw = d['cedula-identidad'] || d.cedula || d['CEDULA'] || d['CÉDULA'] || '';
          const ced = String(cedRaw).trim().toUpperCase().replace(/[^0-9VE]/g, '').replace(/^[VE]/, '');
          if (!ced) return;

          if (!porCedula.has(ced)) porCedula.set(ced, []);
          porCedula.get(ced).push(d);
        });

        const detectados = [];
        porCedula.forEach((docsCed, ced) => {
          const evaluacion = evaluarAlertasRojasFuncionario(ced, docsCed, (docItem) => resolverDatosPlantel(docItem, plantelesMap));
          if (!evaluacion.tieneAlertas) return;

          if (ambitoNorm !== 'TODOS') {
            const perteneceAlAmbito = evaluacion.registros.some(r => normalizarMunicipio(r.municipio) === ambitoNorm);
            if (!perteneceAlAmbito) return;
          }

          const nombre = extraerNombreFuncionario(docsCed);
          const textoBusqueda = [
            ced,
            nombre,
            ...evaluacion.registros.map(r => `${r.dea} ${r.escuela} ${r.municipio} ${r.tipoRaw} ${r.cargoNombre} ${r.turnosDisplay}`),
            ...evaluacion.alertas.map(a => `${a.codigo} ${a.titulo} ${a.detalle}`)
          ].join(' ').toUpperCase();

          detectados.push({
            cedula: ced,
            nombre,
            evaluacion,
            textoBusqueda
          });
        });

        detectados.sort((a, b) => {
          if (b.evaluacion.alertas.length !== a.evaluacion.alertas.length) {
            return b.evaluacion.alertas.length - a.evaluacion.alertas.length;
          }
          if (b.evaluacion.totalHoras !== a.evaluacion.totalHoras) {
            return b.evaluacion.totalHoras - a.evaluacion.totalHoras;
          }
          return a.cedula.localeCompare(b.cedula);
        });

        resultadosConAlertas = detectados;
        actualizarContadoresTarjetas();
        renderTablaEscaner();
      }

      function actualizarContadoresTarjetas() {
        const counts = { ALL: resultadosConAlertas.length, ALERTA_1: 0, ALERTA_2: 0, ALERTA_3: 0, ALERTA_4: 0, ALERTA_5: 0 };
        resultadosConAlertas.forEach(({ evaluacion }) => {
          evaluacion.codigos.forEach(c => {
            if (counts[c] !== undefined) counts[c]++;
          });
        });

        const idsMap = {
          ALL: 'cnt-alerta-all',
          ALERTA_1: 'cnt-alerta-1',
          ALERTA_2: 'cnt-alerta-2',
          ALERTA_3: 'cnt-alerta-3',
          ALERTA_4: 'cnt-alerta-4',
          ALERTA_5: 'cnt-alerta-5'
        };
        Object.entries(idsMap).forEach(([key, elId]) => {
          const el = document.getElementById(elId);
          if (el) el.textContent = String(counts[key] ?? 0);
        });
      }

      function renderTablaEscaner() {
        if (!tbody || !boxResultados || !boxInicial) return;

        const qTexto = String(inpFiltroTabla?.value || '').trim().toUpperCase();
        resultadosFiltradosActuales = resultadosConAlertas.filter((item) => {
          const pasaCard = filtroAlertaActivo === 'ALL' || item.evaluacion.codigos.includes(filtroAlertaActivo);
          if (!pasaCard) return false;
          if (!qTexto) return true;
          return item.textoBusqueda.includes(qTexto);
        });

        if (btnExportar) {
          btnExportar.disabled = resultadosFiltradosActuales.length === 0;
          btnExportar.style.opacity = resultadosFiltradosActuales.length === 0 ? '0.5' : '1';
        }

        const limiteRender = 500;
        const visibles = resultadosFiltradosActuales.slice(0, limiteRender);
        if (lblResumenFiltro) {
          const sufijoTrunc = resultadosFiltradosActuales.length > limiteRender
            ? ` (mostrando primeros ${limiteRender}; use Excel o el buscador para ver todos)`
            : '';
          lblResumenFiltro.textContent = `${resultadosFiltradosActuales.length} cédula(s) con alertas${sufijoTrunc}`;
        }

        if (visibles.length === 0) {
          tbody.innerHTML = `
            <tr>
              <td colspan="5" style="text-align: center; padding: 34px 16px; color: #047857; background: #ecfdf5; font-weight: 700;">
                ✅ No se detectaron funcionarios con infracciones bajo el filtro seleccionado.
              </td>
            </tr>
          `;
          return;
        }

        tbody.innerHTML = visibles.map((item) => {
          const ev = item.evaluacion;
          const cargosHtml = ev.registros.map((r) => `
            <div style="margin-bottom: 6px; padding-bottom: 5px; border-bottom: 1px dashed #e2e8f0;">
              <div style="font-weight: 700; color: #0f172a;">
                <span style="background: #e2e8f0; color: #1e293b; padding: 1px 6px; border-radius: 4px; font-size: 0.74rem; margin-right: 4px;">${escaparHtmlAuditor(r.dea)}</span>
                ${escaparHtmlAuditor(r.escuela)}
              </div>
              <div style="font-size: 0.76rem; color: #475569; margin-top: 2px;">
                ${escaparHtmlAuditor(r.municipio)} · <strong>${escaparHtmlAuditor(r.tipo)}</strong> · ${escaparHtmlAuditor(r.cargoNombre || 'S/C')}${r.cargoPlanta ? ` · Nivel Planta: <strong>${escaparHtmlAuditor(r.cargoPlanta)}</strong>` : ''}${r.cargoEstructuraMunicipal ? ` · Est. Municipal: <strong>${escaparHtmlAuditor(r.cargoEstructuraMunicipal)}</strong>` : ''} · Turno: <strong>${escaparHtmlAuditor(r.turnosDisplay)}</strong> · ${r.horasEfectivas}h
              </div>
            </div>
          `).join('');

          const alertasHtml = ev.alertas.map((a) => `
            <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 5px 8px; margin-bottom: 5px;">
              <div style="font-weight: 800; color: #b91c1c; font-size: 0.76rem;">🔴 ${escaparHtmlAuditor(a.titulo)}</div>
              <div style="font-size: 0.73rem; color: #7f1d1d; line-height: 1.3; margin-top: 2px;">${escaparHtmlAuditor(a.detalle)}</div>
            </div>
          `).join('');

          return `
            <tr style="border-bottom: 1px solid #e2e8f0; vertical-align: top;">
              <td style="padding: 10px 12px;">
                <div style="font-weight: 800; color: #0f172a; font-size: 0.9rem;">V-${escaparHtmlAuditor(item.cedula)}</div>
                <div style="font-size: 0.79rem; color: #334155; font-weight: 600; margin-top: 2px;">${escaparHtmlAuditor(item.nombre)}</div>
              </td>
              <td style="padding: 10px 12px; text-align: center; white-space: nowrap;">
                <span style="display: inline-block; background: #fee2e2; color: #991b1b; padding: 2px 9px; border-radius: 12px; font-weight: 800; font-size: 0.78rem;">
                  ${ev.totalCargos} cargo(s)
                </span>
                <div style="margin-top: 5px; font-weight: 800; color: ${ev.totalHoras > 54.01 ? '#dc2626' : '#0f172a'};">
                  ${ev.totalHoras} hrs/sem
                </div>
              </td>
              <td style="padding: 10px 12px; min-width: 260px;">${cargosHtml}</td>
              <td style="padding: 10px 12px; min-width: 280px;">${alertasHtml}</td>
              <td style="padding: 10px 12px; text-align: right; white-space: nowrap;">
                <button type="button" class="btn-escaner-auditar-cedula" data-cedula="${escaparHtmlAuditor(item.cedula)}"
                  style="width: auto; margin: 0; background: #1e293b; color: white; border: none; padding: 7px 12px; border-radius: 7px; font-size: 0.78rem; font-weight: 700; cursor: pointer;">
                  🔍 Auditar Frente a Frente
                </button>
              </td>
            </tr>
          `;
        }).join('');

        tbody.querySelectorAll('.btn-escaner-auditar-cedula').forEach((btnAud) => {
          btnAud.addEventListener('click', () => {
            const ced = btnAud.getAttribute('data-cedula') || '';
            if (!ced) return;
            activarModoAuditor('individual');
            inpAuditor.value = ced;
            const btnSub = formAuditor.querySelector('button[type="submit"]');
            if (btnSub) btnSub.click();
            else formAuditor.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
          });
        });
      }

      async function ejecutarEscanerAlertasRojas(forzarSync = false) {
        if (!puedeEscanear) return;
        try {
          if (boxInicial) boxInicial.style.display = 'none';
          if (boxResultados) boxResultados.style.display = 'none';
          if (boxSpinner) boxSpinner.style.display = 'block';
          if (btnEjecutar) btnEjecutar.disabled = true;

          await asegurarDatosNominaEscaner(forzarSync);
          procesarNominasEnMemoria();
          barridoEjecutado = true;

          if (boxSpinner) boxSpinner.style.display = 'none';
          if (boxResultados) boxResultados.style.display = 'block';

          showToast(
            `Barrido completado: ${resultadosConAlertas.length} funcionario(s) con Alertas Rojas detectadas.`,
            resultadosConAlertas.length > 0 ? 'warning' : 'success',
            4500
          );
        } catch (err) {
          console.error('Error ejecutando escáner de alertas rojas:', err);
          if (boxSpinner) boxSpinner.style.display = 'none';
          if (boxInicial) boxInicial.style.display = 'block';
          showAlert('Error de Escaneo', 'No se pudo completar el barrido: ' + err.message, 'danger');
        } finally {
          if (btnEjecutar) btnEjecutar.disabled = false;
        }
      }

      function exportarAlertasExcel() {
        if (!resultadosFiltradosActuales || resultadosFiltradosActuales.length === 0) {
          showToast('No hay registros con Alertas Rojas para exportar.', 'warning');
          return;
        }

        const filasExcel = [];
        let nro = 1;
        resultadosFiltradosActuales.forEach((item) => {
          const ev = item.evaluacion;
          const resumenAlertas = ev.alertas.map(a => `${a.titulo}: ${a.detalle}`).join(' | ');
          const tieneA1 = ev.codigos.includes('ALERTA_1') ? 'SÍ' : 'NO';
          const tieneA2 = ev.codigos.includes('ALERTA_2') ? 'SÍ' : 'NO';
          const tieneA3 = ev.codigos.includes('ALERTA_3') ? 'SÍ' : 'NO';
          const tieneA4 = ev.codigos.includes('ALERTA_4') ? 'SÍ' : 'NO';
          const tieneA5 = ev.codigos.includes('ALERTA_5') ? 'SÍ' : 'NO';

          ev.registros.forEach((r) => {
            const d = r.doc || {};
            filasExcel.push({
              'N°': nro++,
              'Cédula': item.cedula,
              'Apellidos y Nombres': item.nombre,
              'N° de Cargos Cédula': ev.totalCargos,
              'Suma Horas Cédula': ev.totalHoras,
              'Alertas Detectadas': ev.alertas.length,
              'Alerta 1 (Doble Destino Ilegal)': tieneA1,
              'Alerta 2 (Exceso > 54 Hrs)': tieneA2,
              'Alerta 3 (Cabalgamiento Turno)': tieneA3,
              'Alerta 4 (Incomp. Básica+Media Nac.)': tieneA4,
              'Alerta 5 (Docente Planta s/Encargaduría)': tieneA5,
              'Código Plantel (DEA)': r.dea,
              'Plantel / Sede': r.escuela,
              'Municipio': r.municipio,
              'Parroquia': r.parroquia,
              'Dependencia': r.depRaw || 'N/R',
              'Tipo de Personal': r.tipo,
              'Nivel / Modalidad': r.nivelDoc || 'N/R',
              'Cargo Nominal': r.cargoNombre || 'S/E',
              'Código RAC': r.codRac || 'S/E',
              'Cargo / Nivel en Planta': r.cargoPlanta || 'S/E',
              'Cargo Estructura Municipal': r.cargoEstructuraMunicipal || 'S/E',
              'Turnos Atiende': r.turnosDisplay,
              'Horas Recibo': r.horasRecibo,
              'Horas Académicas': r.horasAcad,
              'Horas Administrativas': r.horasAdmin,
              'Horas Efectivas Cargo': r.horasEfectivas,
              'Situación Laboral': d['situacion-laboral'] || d['SITUACIÓN DEL TRABAJADOR'] || 'N/R',
              'Dictamen Detallado': resumenAlertas
            });
          });
        });

        const ws = XLSX.utils.json_to_sheet(filasExcel);
        ws['!cols'] = Object.keys(filasExcel[0] || {}).map((k) => ({
          wch: Math.min(Math.max(k.length + 2, 14), 52)
        }));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Alertas_Rojas_SGH');
        const fecha = new Date().toISOString().slice(0, 10);
        const sufAmbito = (selAmbito?.value || 'TODOS').replace(/[^A-Z0-9_-]/gi, '_');
        XLSX.writeFile(wb, `Auditoria_5_Alertas_Rojas_${sufAmbito}_${fecha}.xlsx`);
        showToast(`Reporte descargado con ${resultadosFiltradosActuales.length} cédula(s) y ${filasExcel.length} cargo(s).`, 'success', 4500);
      }

      if (btnEjecutar) btnEjecutar.addEventListener('click', () => ejecutarEscanerAlertasRojas(false));
      if (btnSync) btnSync.addEventListener('click', () => ejecutarEscanerAlertasRojas(true));
      if (btnExportar) btnExportar.addEventListener('click', exportarAlertasExcel);

      cardsFiltro.forEach((card) => {
        card.addEventListener('click', () => {
          filtroAlertaActivo = card.getAttribute('data-filtro-alerta') || 'ALL';
          cardsFiltro.forEach((c) => {
            const esActiva = c === card;
            c.style.border = esActiva ? '2px solid #991b1b' : '1.5px solid #e2e8f0';
            c.style.background = esActiva ? '#fef2f2' : '#ffffff';
            c.style.boxShadow = esActiva ? '0 2px 8px rgba(153,27,27,0.12)' : 'none';
          });
          if (barridoEjecutado) renderTablaEscaner();
        });
      });

      if (inpFiltroTabla) {
        inpFiltroTabla.addEventListener('input', () => {
          if (barridoEjecutado) renderTablaEscaner();
        });
      }

      const refrescarDesdeMemoriaSiActivo = () => {
        if (barridoEjecutado && Array.isArray(window._cacheExportPersonal?.TODOS)) {
          procesarNominasEnMemoria();
        }
      };

      if (selAmbito) selAmbito.addEventListener('change', refrescarDesdeMemoriaSiActivo);
      if (chkDemo) chkDemo.addEventListener('change', refrescarDesdeMemoriaSiActivo);
      window._refrescarEscanerDesdeMemoria = refrescarDesdeMemoriaSiActivo;
    }

    setupEscanerAlertasRojas();
  }
  setupAuditorCedula();

  window.abrirFichaAuditoria = abrirFichaAuditoria;
  window.abrirModalSeleccionarPlanteles = abrirModalSeleccionarPlanteles;
  window.exportarPlantelesExcel = abrirModalSeleccionarPlanteles;
  window.abrirModalSeleccionarNomina = abrirModalSeleccionarNomina;
  window.exportarNominaMunicipalExcel = abrirModalSeleccionarNomina;

}



