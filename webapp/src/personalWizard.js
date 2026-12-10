import * as XLSX from 'xlsx';
export const LISTA_EXTENSA_INSTRUCCION = [
    "SIN INSTRUCCION",
    "BASICA",
    "PRIMARIA",
    "BACHILLER",
    "TECNICO MEDIO",
    "TSU",
    "UNIVERSITARIO",
    "POSTGRADO"
];

import { db } from './firebase.js';
import { showToast, showAlert } from './uiUtils.js';
import { collection, doc, setDoc, updateDoc, deleteDoc, query, where, limit, getDocs, getDoc, getFirestore } from 'firebase/firestore';
import { obtenerFilasDesdeCorteNocturno, obtenerInfoManifiestoCorteNocturno, formatearFechaCorteLegible } from './corteNocturnoClient.js';

// --- Catálogos Maestros de Respaldo Institucional (Zero-Cost / Anti-Fallo) ---
const CATALOGOS_FALLBACK = {
    turnos: ["MAÑANA", "TARDE", "DOBLE TURNO", "NOCTURNO", "SABATINO"],
    tallas_camisa: ["SS", "S", "M", "L", "XL", "XXL", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28"],
    tallas_pantalon: ["SS", "S", "M", "L", "XL", "XXL", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28", "30", "32", "34", "36", "38", "40", "42"],
    tallas_zapato: ["26", "27", "28", "29", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39", "40", "41", "42", "43", "44", "45"],
    listas_desplegables: {
        estado_civil: ["SOLTERO(A)", "CASADO(A)", "DIVORCIADO(A)", "VIUDO(A)", "CONCUBINO(A)", "OTRO"],
        instruccion: LISTA_EXTENSA_INSTRUCCION,
        tipo_vivienda: ["CASA", "APARTAMENTO", "QUINTA", "RANCHO", "HABITACION", "OTRO"],
        condicion_vivienda: ["PROPIA", "ALQUILADA", "DE UN FAMILIAR", "PAGÁNDOSE", "OTRO"],
        dependencia: ["NACIONAL", "ESTADAL", "MUNICIPAL", "SUBVENCIONADA", "PRIVADO", "AUTONOMA"],
        niveles_educativos: ["INICIAL", "INICIAL - PRIMARIA", "INICIAL-PRIMARIA-MEDIA GENERAL", "INICIAL-PRIMARIA-MEDIA TECNICA", "PRIMARIA", "PRIMARIA - MEDIA GENERAL", "PRIMARIA - MEDIA TECNICA", "MEDIA GENERAL", "MEDIA GENERAL - MEDIA TECNICA", "MEDIA TECNICA"],
        modalidades: ["ADULTO", "ESPECIAL"]
    },
    situacion_laboral: { "PERMISO POR CUIDO": "SEGÚN CLAUSULAS DE LA CONTRATACION COLECTIVA", "APOYO INSTITUCIONAL": "CORRESPONDE AL PERSONAL QUE TRABAJA EN LA ESTRUCTURA DE LOS CDCE, EN OTRO ENTE PUBLICO QUE NO ES EL MPPE, ESO INCLUYE AL PERSONAL QUE TRABAJA EN PLANTELES ESTADALES, PRIVADOS, SUBVENCIONADAS Y MUNICIPALES, AL IGUAL QUE ESTÁN COMO ENLACES Y EQUIPOS DE APOYOS EN OTROS ENTES PÚBLICOS", "EN PROCESO DE INCAPACIDAD": "SEGÚN PLANILLA 14-08 RECIBIDA POR ZONA EDUCATIVA Y PLANTEL, EN ESPERA DE EVALUACION MEDICA DE NIVEL CENTRAL", "TRASLADO INTERZONAL": "PERSONAL QUE SE TRASLADO A OTRO ESTADO DEL PAIS PERO AUN SIGUE EN NOMINA DEL PLANTEL", "ACTIVO": "PERSONAL QUE CUMPLE FUNCIONES EN EL PLANTEL", "INCAPACIDAD TEMPORAL": "CORRESPONDE A LOS PERMISOS MEDICOS OTORGADOS POR SEGURO SOCIAL DONDE DAN UNA INCAPACIDAD TEMPORAL QUE VA DESDE LOS SEIS MESES, NO CORRESPONDE A INCAPACIDADES TOTALES O PROCESOS DE INCAPACIDAD", "INCAPACIDAD TOTAL POR IPASME": "SEGÚN INFORME O RESOLUCIÓN OTORGADA POR LA JUNTA MÉDICA DEL IPASME QUE OTORGA LA INCAPACIDAD TOTAL", "VACACIONES": "PERSONAL DE VACACIONES AUTORIZADAS POR ZONA EDUCATIVA", "INCUMPLIMIENTO DE FUNCIONES": "PERSONAL QUE NO CUMPLE A CABALIDAD LAS FUNCIONES ASIGNADAS (CORRESPONDE AL PERSONAL QUE NO ASISTE A SUS FUNCIONES REGULARES DENTRO DEL PLANTEL, INCLUYENDO A LOS QUE NO ASISTEN LOS CINCO DÍAS)", "REPOSO MEDICO": "SEGÚN JUSTIFICATIVO RECIBIDO POR EL PLANTEL (NO CORRESPONDE A LOS PROCESOS DE INCAPACIDAD CON 1408)", "SINCERACIÓN DE NÓMINA": "PERSONAL CON TRALADO INTERNO PERO AUN NO SE HA SINCERADO", "ADECUACIÓN LABORAL": "SEGÚN PLANILLA OTORGADA POR INPSASEL", "PRIVADO DE LIBERTAD": "APLICA SOLO PARA EL PERSONAL QUE ESTÁ EN ESPERA DE SENTENCIA O CON UNA SENTENCIA JUDICIAL", "ABANDONO DE CARGO": "PERSONAL QUE SEGÚN LEY NO SE PRESENTA A SU PUESTO DE TRABAJO Y NO HA JUSTIFICADO INASISTENCIA, INCLUYE TAMBIEN QUIENES TIENE PROCEDIMIENTO ADMINISTRATIVO ABIERTO POR ZONA EDUCATIVA", "INCAPACIDAD TOTAL Y DEFINITIVA POR IVSS": "SEGÚN PLANILLA 14-08 CON PORCENTAJE 67% (CORRESPONDE AL PERSONAL INCAPACITADO CON EL 67% Y QUE AUN APARECE ACTIVO EN NÓMINA)", "COMISION DE SERVICIO": "APROBADA MEDIANTE PROVIDENCIA ADMINISTRATIVA FIRMADA POR EL MINISTRO DEL MPPE, ESTA PUEDE SER REMUNERADA O NO", "LICENCIA SINDICAL": "APROBADA POR LA DIRECCION GENERAL DE GESTION HUMANA DEL MPPE, NO POR EL PRESIDENTE DEL SINDICATO", "DEFUNCIONES": "SEGÚN ACTA", "EN PROCESO DE JUBILACIÓN": "SEGÚN PLANILLA RECIBIDA POR ZONA EDUCATIVA, NO INCLUYE AL PERSONAL QUE CUMPLIO AÑOS DE SERVICIO Y NO A SOLICITADO JUBILACION POR ZONA EDUCATIVA", "PERMISO PRE Y POST NATAL": "SEGÚN CLAUSULAS DE LA CONTRATACION COLECTIVA", "RENUNCIA": "SEGÚN OFICIO RECIBIDO POR ZONA EDUCATIVA", "PERMISO POR FALLECIMIENTO": "SEGÚN CLAUSULAS DE LA CONTRATACION COLECTIVA" }
};

const PERSONAL_DATA_MASTER = { "AUTONOMA": {}, "MUNICIPAL": {}, "SUBVENCIONADA": {}, "PRIVADO": {}, "ESTADAL": { "obrero": {}, "docente": { "D/U": "DOCENTE UNICO" }, "administrativo": {} }, "NACIONAL": { "obrero": { "8992N": { "cargos": ["COCINERO III"], "rango": "COCINERO III" }, "8627N": { "cargos": ["AYUDANTE AGROPECUARIO III"], "rango": "AYUDANTE AGROPECUARIO III" }, "8037N": { "cargos": ["OPERADOR DE PRENSA", "ENCUADERNADOR"], "rango": "OBRERO CERTIFICADO III (CALIFICADO) GRADO 7" }, "8690N": { "cargos": ["PORTERO"], "rango": "PORTERO" }, "8035N": { "cargos": ["CHOFER DE TRANSPORTE", "TIMONEL DE EMBARCACIÓN", "AYUDANTE DE ALMACEN", "PLOMERO", "ELECTRICISTA", "TAPICERO", "COCINERO", "OPERADOR DE MÁQUINA LIVIANA"], "rango": "OBRERO CERTIFICADO I (CALIFICADO) GRADO 5" }, "8040N": { "cargos": ["SUPERVISOR DE MANTENIMIENTO", "SUPERVISOR DE SERVICIOS ESPECIALES", "SUPERVISOR DE SERVICIOS DE REPRODUCCIÓN", "MADRE SENIFA"], "rango": "OBRERO SUPERVISOR II GRADO 10" }, "8038N": { "cargos": ["ELECTROMECÁNICO", "MECANICO AUTOMOTRIZ"], "rango": "OBRERO CERTIFICADO IV (CALIFICADO) GRADO 8" }, "8626N": { "cargos": ["AYUDANTE AGROPECUARIO II"], "rango": "AYUDANTE AGROPECUARIO II" }, "8034N": { "cargos": ["LATONERO PINTOR", "PINTOR", "DESPENSERO", "RECEPTOR INFORMADOR"], "rango": "OBRERO GENERAL IV (NO CALIFICADO) GRADO 4" }, "8260C": { "cargos": ["CHOFER"], "rango": "CHOFER CONTRATADO" }, "8986N": { "cargos": ["VIGILANTE II"], "rango": "OBRERO VIGILANTE II GRADO 6" }, "8625N": { "cargos": ["AYUDANTE AGROPECUARIO I"], "rango": "AYUDANTE AGROPECUARIO I" }, "8987N": { "cargos": ["VIGILANTE III"], "rango": "OBRERO VIGILANTE III GRADO 7" }, "8032N": { "cargos": ["AYUDANTE DE SERVICIOS DE COCINA", "ASEADOR II", "ASCENSORISTA", "LAVANDERO", "PLANCHADOR", "MENSAJERO GRADO", "PORTERO"], "rango": "OBRERO GENERAL II (NO CALIFICADO) GRADO 2" }, "8991N": { "cargos": ["COCINERO II"], "rango": "COCINERO II" }, "8990N": { "cargos": ["COCINERO"], "rango": "COCINERO I" }, "8989N": { "cargos": ["SUPERVISOR GENERAL DE SEGURIDAD"], "rango": "OBRERO SUPERVISOR GENERAL DE SEGURIDAD GRADO 10" }, "8985C": { "cargos": ["VIGILANTE"], "rango": "VIGILANTE CONTRATADO" }, "8031N": { "cargos": ["ASEADOR I"], "rango": "OBRERO GENERAL I (NO CALIFICADO) GRADO 1" }, "8039N": { "cargos": ["SUPERVISOR DE SERVICIOS INTERNOS", "SUPERVISOR AUXILIAR DE MANTENIMIENTO", "MADRE SENIFA"], "rango": "OBRERO SUPERVISOR I GRADO 9" }, "8988N": { "cargos": ["SUPERVISOR DE ÁREA DE SEGURIDAD"], "rango": "OBRERO SUPERVISOR DE AREA DE SEGURIDAD GRADO 9" }, "8985N": { "cargos": ["VIGILANTE I"], "rango": "OBRERO VIGILANTE I GRADO 5" }, "8033N": { "cargos": ["JARDINERO", "ASEADOR III", "AYUDANTE DE SERVICIOS", "AYUDANTE DE ARTES", "MENSAJERO MOTORIZADO", "OPERADOR DE MAQUINA FOTOCOPIADORA", "CONSERJE", "FUMIGADOR", "AYUDANTE DE CARGA"], "rango": "OBRERO GENERAL III (NO CALIFICADO) GRADO 3" }, "8036N": { "cargos": ["ALBAÑIL", "AUXILIAR DE LABORATORIO", "CARPINTERO", "HERRERO SOLDADOR", "FOTOGRABADOR PLANCHISTA", "MARINO AUXILIAR", "OPERADOR DE MÁQUINA PESADA"], "rango": "OBRERO CERTIFICADO II (CALIFICADO) GRADO 6" } }, "administrativo": { "100000": "BACHILLER I", "110000": "BACHILLER II", "110100": "BACHILLER III", "200000": "TSU I", "210000": "TSU II", "210100": "TSU III", "300000": "PROFESIONAL UNIV. I", "310000": "PROFESIONAL UNIV. II", "310100": "PROFESIONAL UNIV. III", "340201": "PROFESIONAL UNIV. MEDICO I", "340202": "PROFESIONAL UNIV. MEDICO II", "340203": "PROFESIONAL UNIV. MEDICO III", "340601": "PROFESIONAL UNIV. ODONTOLOGO I", "340603": "PROFESIONAL UNIV. ODONTOLOGO III" }, "docente": { "1143NH": "DOC. III / AULA", "4160DH": "DOC. (NG) / AULA", "6120DI": "TSU PROF. NO DOC.", "1124DH": "DOC. IV / AULA", "1125DI": "DOC. V / AULA", "1122DH": "DOC. II / AULA", "1172DH": "DOC. II / AULA", "2157DH": "TSU EN EDUCACION", "1113DB": "DOC. III / AULA BOLIV.", "1123DI": "DOC. III / AULA", "1164DH": "DOC. IV / AULA", "1115DB": "DOC. V / AULA BOLIV.", "1113DI": "DOC. III / AULA", "5120DI": "LIC. PROFESIONAL NO DOC.", "7140DH": "TM / PERITO PROF. NO DOC.", "1132DH": "DOC. II / AULA", "1194NH": "DOC. IV / AULA", "1155DH": "DOC. V / AULA", "2167DB": "TSU EN EDUCACION BOLIV.", "1186NH": "DOC. VI / AULA", "1176DH": "DOC. VI / AULA", "1124DI": "DOC. IV / AULA", "3128DB": "MAESTRO NORMAL. EN EDU BO", "1135DH": "DOC. V / AULA", "6140DH": "TSU PROF. NO DOC.", "1145DH": "DOC. V / AULA", "1174NH": "DOC. IV / AULA", "1126DI": "DOC. VI / AULA", "1183DH": "DOC. III / AULA", "1152DH": "DOC. II / AULA", "1124DB": "DOC. IV / AULA BOLIV.", "1193DH": "DOC. III / AULA", "4160DI": "DOC. (NG) / AULA", "1172NH": "DOC. II / AULA", "1174DH": "DOC. IV / AULA", "4A50WH": "RESIDENTE / AGRO. (NG)", "1121DB": "DOC. I / AULA BOLIV.", "1161DB": "DOC. I / AULA BOLIV.", "1164DI": "DOC. IV / AULA", "1A53DH": "RESIDENTE / AGRO. III", "4170NH": "DOC. (NG) / AULA", "1195DH": "DOC. V / AULA", "4140DH": "DOC. (NG) / AULA", "1122DI": "DOC. II / AULA", "1165DI": "DOC. V / AULA", "1134DH": "DOC. IV / AULA", "1116DB": "DOC. VI / AULA BOLIV.", "1112DI": "DOC. II / AULA", "1A55DH": "RESIDENTE / AGRO. V", "1156DH": "DOC. VI / AULA", "5180NH": "LIC. PROFESIONAL NO DOC.", "6120DB": "TSU PROF. NO DOC. BOLIV.", "1191NH": "DOC. I / AULA", "4150DH": "DOC. (NG) / AULA", "1162DI": "DOC. II / AULA", "1146DH": "DOC. VI / AULA", "3198NH": "MAESTRO NORMALISTA EN EDU", "1115DI": "DOC. V / AULA", "2127DH": "TSU EN EDUCACION", "1163DI": "DOC. III / AULA", "2127DI": "TSU EN EDUCACION", "1A54DH": "RESIDENTE / AGRO. IV", "1121DH": "DOC. I / AULA", "1141DH": "DOC. I / AULA", "5120DB": "LIC. PROFES. NO DOC. BOLI", "1116DI": "DOC. VI / AULA", "4120DI": "DOC. (NG) / AULA", "4160DB": "DOC. (NG) / AULA BOLIV.", "1151DH": "DOC. I / AULA", "1121DI": "DOC. I / AULA", "2A57DH": "RESIDENTE / AGRO. TSU", "3128DI": "MAESTRO NORMALISTA EN EDU", "1153DH": "DOC. III / AULA", "1165DH": "DOC. V / AULA", "1196NH": "DOC. VI / AULA", "4180DH": "DOC. (NG) / AULA", "1111DI": "DOC. I / AULA", "1126DH": "DOC. VI / AULA", "1111DH": "DOC. I / AULA", "4110DI": "DOC. (NG) / AULA", "1195NH": "DOC. V / AULA", "4110DB": "DOC. (NG) / AULA BOLIV.", "2147DH": "TSU EN EDUCACION", "2137DH": "TSU EN EDUCACION", "1183NH": "DOC. III / AULA", "1173DH": "DOC. III / AULA", "1166DI": "DOC. VI / AULA", "2127DB": "TSU EN EDUCACION BOLIV.", "3128DH": "MAESTRO NORMALISTA EN EDU", "3198DH": "MAESTRO NORMALISTA EN EDU", "1185NH": "DOC. V / AULA", "1131DH": "DOC. I / AULA", "1123DH": "DOC. III / AULA", "1192NH": "DOC. II / AULA", "1162DB": "DOC. II / AULA BOLIV.", "2167DI": "TSU EN EDUCACION", "1182NH": "DOC. II / AULA", "1166DH": "DOC. VI / AULA", "5140DH": "LIC. PROFESIONAL NO DOC.", "1181ZH": "DOC. I / AULA", "210LNR": "JEFE DE DIVISION", "4120DH": "DOC. (NG) / AULA", "2117DB": "TSU EN EDUCACION BOLIV.", "1114DI": "DOC. IV / AULA", "1133DH": "DOC. III / AULA", "2117DI": "TSU EN EDUCACION", "1126DB": "DOC. VI / AULA BOLIV.", "1176NH": "DOC. VI / AULA", "6180NH": "TSU PROF. NO DOC.", "1164DB": "DOC. IV / AULA BOLIV.", "1142DH": "DOC. II / AULA", "6150DH": "TSU PROF. NO DOC.", "4190DH": "DOC. (NG) / AULA", "1194DH": "DOC. IV / AULA", "2187NH": "TSU EN EDUCACION", "1114DB": "DOC. IV / AULA BOLIV.", "4170DH": "DOC. (NG) / AULA", "4120DB": "DOC. (NG) / AULA BOLIV.", "1122DB": "DOC. II / AULA BOLIV.", "1143DH": "DOC. III / AULA", "4130DH": "DOC. (NG) / AULA", "1154DH": "DOC. IV / AULA", "1161DI": "DOC. I / AULA", "1125DB": "DOC. V / AULA BOLIV.", "1181NH": "DOC. I / AULA", "1184NH": "DOC. IV / AULA", "1175NH": "DOC. V / AULA", "1173NH": "DOC. III / AULA", "1112DB": "DOC. II / AULA BOLIV.", "1171NH": "DOC. I / AULA", "1165DB": "DOC. V / AULA BOLIV.", "1144DH": "DOC. IV / AULA", "1163DB": "DOC. III / AULA BOLIV.", "1111DB": "DOC. I / AULA BOLIV.", "1123DB": "DOC. III / AULA BOLIV.", "1184DH": "DOC. IV / AULA", "6130DH": "TSU PROF. NO DOC.", "4190NH": "DOC. (NG) / AULA", "1161DH": "DOC. I / AULA", "1196DH": "DOC. VI / AULA", "1136DH": "DOC. VI / AULA", "4180NH": "DOC. (NG) / AULA", "1166DB": "DOC. VI / AULA BOLIV.", "1141NH": "DOC. I / AULA", "5130DH": "LIC. PROFESIONAL NO DOC.", "1182DH": "DOC. II / AULA", "1125DH": "DOC. V / AULA" } } };

let _CATALOGOS_CACHE = null;

// Variable de estado global para controlar modo edición
window._docIdEnEdicion = null;
window._cedulaOriginalEnEdicion = null;

/**
 * Obtiene los catálogos maestros desde localStorage o Firestore si aún no están cacheados
 */
export async function obtenerCatalogosMaestros() {
    if (_CATALOGOS_CACHE) return _CATALOGOS_CACHE;

    try {
        const raw = localStorage.getItem('sgh_catalogos');
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                _CATALOGOS_CACHE = parsed;
                return _CATALOGOS_CACHE;
            }
        }
    } catch (e) {
        console.warn("Aviso leyendo sgh_catalogos de localStorage:", e);
    }

    try {
        const snap = await getDoc(doc(db, 'sistema', 'catalogos_maestros'));
        if (snap.exists()) {
            const data = snap.data();
            localStorage.setItem('sgh_catalogos', JSON.stringify(data));
            _CATALOGOS_CACHE = data;
            return _CATALOGOS_CACHE;
        }
    } catch (e) {
        console.warn("Aviso consultando catalogos_maestros en Firestore:", e);
    }

    _CATALOGOS_CACHE = CATALOGOS_FALLBACK;
    return _CATALOGOS_CACHE;
}

/**
 * Puebla todos los selectores con clase .c-cat y configura la descripción reactiva
 */
export async function poblarCatalogosGenerales(catalogos = null) {
    if (!catalogos) {
        catalogos = await obtenerCatalogosMaestros();
    }

    const ld = catalogos.listas_desplegables || CATALOGOS_FALLBACK.listas_desplegables;
    const sitMap = (catalogos.situacion_laboral && typeof catalogos.situacion_laboral === 'object')
        ? catalogos.situacion_laboral
        : CATALOGOS_FALLBACK.situacion_laboral;

    const mapeo = {
        'estado-civil': ld.estado_civil || CATALOGOS_FALLBACK.listas_desplegables.estado_civil,
        'instruccion': LISTA_EXTENSA_INSTRUCCION,
        'turnos-atiende': catalogos.turnos || CATALOGOS_FALLBACK.turnos,
        'situacion-laboral': Object.keys(sitMap),
        'talla-camisa': CATALOGOS_FALLBACK.tallas_camisa,
        'talla-pantalon': CATALOGOS_FALLBACK.tallas_pantalon,
        'talla-zapato': CATALOGOS_FALLBACK.tallas_zapato,
        'tipo-vivienda': ld.tipo_vivienda || CATALOGOS_FALLBACK.listas_desplegables.tipo_vivienda,
        'condicion-vivienda': ld.condicion_vivienda || CATALOGOS_FALLBACK.listas_desplegables.condicion_vivienda
    };

    document.querySelectorAll('.c-cat').forEach(select => {
        const catKey = select.getAttribute('data-cat');
        const opciones = mapeo[catKey];
        if (opciones && Array.isArray(opciones)) {
            const valorActual = select.value;
            select.innerHTML = '<option value="">Seleccione...</option>';
            opciones.forEach(opt => {
                const val = typeof opt === 'string' ? opt : (opt.nombre || opt.valor || opt.id);
                const optEl = document.createElement('option');
                optEl.value = val;
                optEl.textContent = val;
                if (val === valorActual) optEl.selected = true;
                select.appendChild(optEl);
            });
        }
    });

    // Reactividad para Situación Laboral -> Descripción
    const selSit = document.getElementById('wp-situacion-laboral');
    const inpDesc = document.getElementById('wp-descripcion-situacion');
    if (selSit && inpDesc) {
        selSit.onchange = () => {
            const val = selSit.value;
            inpDesc.value = (val && sitMap[val]) ? sitMap[val] : '';
        };
        if (selSit.value) {
            selSit.dispatchEvent(new Event('change'));
        }
    }

    // Poblar Selector de Nivel / Modalidad
    const selNivelMod = document.getElementById('wp-nivel-modalidad');
    if (selNivelMod) {
        const valNivelActual = selNivelMod.value;
        selNivelMod.innerHTML = '<option value="">Seleccione Nivel / Modalidad...</option>';

        const niveles = ld.niveles_educativos || CATALOGOS_FALLBACK.listas_desplegables.niveles_educativos;
        if (niveles && niveles.length > 0) {
            const grpNivel = document.createElement('optgroup');
            grpNivel.label = 'Niveles Educativos';
            niveles.forEach(n => {
                const opt = document.createElement('option');
                opt.value = n;
                opt.textContent = n;
                if (n === valNivelActual) opt.selected = true;
                grpNivel.appendChild(opt);
            });
            selNivelMod.appendChild(grpNivel);
        }

        const modalidades = ld.modalidades || CATALOGOS_FALLBACK.listas_desplegables.modalidades;
        if (modalidades && modalidades.length > 0) {
            const grpMod = document.createElement('optgroup');
            grpMod.label = 'Modalidades';
            modalidades.forEach(m => {
                const opt = document.createElement('option');
                opt.value = m;
                opt.textContent = m;
                if (m === valNivelActual) opt.selected = true;
                grpMod.appendChild(opt);
            });
            selNivelMod.appendChild(grpMod);
        }
    }
}

export function getCargoWizardValue() {
    const dep = (document.getElementById('wp-dependencia')?.value || '').toUpperCase().trim();
    if (dep === 'NACIONAL') {
        return (document.getElementById('wp-cargo')?.value || '').trim();
    }
    const valLibre = document.getElementById('wp-cargo-libre')?.value;
    if (valLibre !== undefined && valLibre !== null && valLibre !== '') {
        return valLibre.trim().toUpperCase();
    }
    return (document.getElementById('wp-cargo')?.value || '').trim();
}

export function getCodigoCargoWizardValue() {
    const dep = (document.getElementById('wp-dependencia')?.value || '').toUpperCase().trim();
    if (dep === 'NACIONAL') {
        return (document.getElementById('wp-codigo-rac')?.value || '').trim();
    }
    const valLibre = document.getElementById('wp-codigo-rac-libre')?.value;
    if (valLibre !== undefined && valLibre !== null && valLibre !== '') {
        return valLibre.trim().toUpperCase();
    }
    return (document.getElementById('wp-codigo-rac')?.value || '').trim();
}

/**
 * Inicializa la cascada laboral institucional:
 * 1. Tipo de personal (DOCENTE - ADMINISTRATIVO - OBRERO)
 * 2. Dependencia (NACIONAL - ESTADAL - MUNICIPAL - AUTONOMA - SUBVENCIONADA - PRIVADA)
 *    - NACIONAL: Reglamentada por tabulador MPPE / RAC (con Rango para Obrero).
 *    - NO NACIONALES: A libre albedrío para Docente, Obrero y Administrativo (Texto libre para Cargo y Código).
 */
export async function initCascadaPersonal() {
    const selTipo = document.getElementById('wp-tipo-personal');
    const selDep = document.getElementById('wp-dependencia');
    const containerRango = document.getElementById('container-rango-obrero');
    const selRango = document.getElementById('wp-subcategoria');
    const selCargo = document.getElementById('wp-cargo');
    const selRac = document.getElementById('wp-codigo-rac');
    const inputCargoLibre = document.getElementById('wp-cargo-libre');
    const inputRacLibre = document.getElementById('wp-codigo-rac-libre');
    const lblRac = document.getElementById('lbl-codigo-rac');

    if (!selTipo || !selDep || !selCargo || !selRac) return;

    const depActual = selDep.value;
    selDep.innerHTML = '<option value="">Seleccione Dependencia...</option>' +
        '<option value="NACIONAL">NACIONAL</option>' +
        '<option value="ESTADAL">ESTADAL</option>' +
        '<option value="MUNICIPAL">MUNICIPAL</option>' +
        '<option value="AUTONOMA">AUTÓNOMA</option>' +
        '<option value="SUBVENCIONADA">SUBVENCIONADA</option>' +
        '<option value="PRIVADA">PRIVADA</option>';
    if (depActual) {
        let matched = false;
        const normDep = depActual.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
        for (let i = 0; i < selDep.options.length; i++) {
            const optNorm = selDep.options[i].value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
            if (optNorm === normDep || (normDep.startsWith('PRIVAD') && optNorm.startsWith('PRIVAD')) || (normDep.startsWith('AUTONOM') && optNorm.startsWith('AUTONOM'))) {
                selDep.selectedIndex = i;
                matched = true;
                break;
            }
        }
        if (!matched) selDep.value = depActual;
    }

    const catalogos = await obtenerCatalogosMaestros();
    const personalData = catalogos.clasificacion_cargos || catalogos.personal || PERSONAL_DATA_MASTER;

    function actualizarCascada() {
        const tipo = (selTipo.value || '').toUpperCase();
        let dep = (selDep.value || '').toUpperCase().trim();
        if (dep.includes('AUTONOM')) dep = 'AUTONOMA';
        if (dep.includes('PRIVAD')) dep = 'PRIVADA';

        if (!tipo) {
            selDep.disabled = true;
            selDep.value = '';
            if (containerRango) containerRango.style.display = 'none';
            if (selRango) { selRango.innerHTML = '<option value="">Seleccione Rango...</option>'; selRango.value = ''; }
            if (inputCargoLibre) { inputCargoLibre.style.display = 'none'; inputCargoLibre.disabled = true; inputCargoLibre.value = ''; }
            selCargo.style.display = 'block';
            selCargo.disabled = true;
            selCargo.innerHTML = '<option value="">Seleccione Cargo...</option>';
            if (inputRacLibre) { inputRacLibre.style.display = 'none'; inputRacLibre.disabled = true; inputRacLibre.value = ''; }
            selRac.style.display = 'block';
            selRac.disabled = true;
            selRac.innerHTML = '<option value="">Auto / Seleccione...</option>';
            if (lblRac) lblRac.textContent = 'Código RAC';
            return;
        }

        selDep.disabled = false;

        if (!dep) {
            if (containerRango) containerRango.style.display = 'none';
            if (selRango) { selRango.innerHTML = '<option value="">Seleccione Rango...</option>'; selRango.value = ''; }
            if (inputCargoLibre) { inputCargoLibre.style.display = 'none'; inputCargoLibre.disabled = true; }
            selCargo.style.display = 'block';
            selCargo.disabled = true;
            selCargo.innerHTML = '<option value="">— Primero elija Dependencia —</option>';
            if (inputRacLibre) { inputRacLibre.style.display = 'none'; inputRacLibre.disabled = true; }
            selRac.style.display = 'block';
            selRac.disabled = true;
            selRac.innerHTML = '<option value="">Auto / Seleccione...</option>';
            if (lblRac) lblRac.textContent = 'Código RAC';
            return;
        }

        // Caso 1: NACIONAL (Única dependencia reglamentada por MPPE)
        if (dep === 'NACIONAL') {
            if (inputCargoLibre) { inputCargoLibre.style.display = 'none'; inputCargoLibre.disabled = true; }
            selCargo.style.display = 'block';
            if (inputRacLibre) { inputRacLibre.style.display = 'none'; inputRacLibre.disabled = true; }
            selRac.style.display = 'block';
            if (lblRac) lblRac.textContent = 'Código RAC';

            // Subcaso 1A: NACIONAL + OBRERO (Aplica Rango/Grado oficial)
            if (tipo === 'OBRERO') {
                if (containerRango) containerRango.style.display = 'block';
                const obreroMap = (personalData.NACIONAL && personalData.NACIONAL.obrero) || (PERSONAL_DATA_MASTER.NACIONAL && PERSONAL_DATA_MASTER.NACIONAL.obrero) || {};

                if (selRango) {
                    const rangoValActual = selRango.value;
                    selRango.innerHTML = '<option value="">Seleccione Rango...</option>';
                    Object.keys(obreroMap).forEach(rac => {
                        const item = obreroMap[rac];
                        const opt = document.createElement('option');
                        opt.value = rac;
                        opt.textContent = item.rango || rac;
                        if (rac === rangoValActual) opt.selected = true;
                        selRango.appendChild(opt);
                    });
                }

                selCargo.disabled = true;
                selCargo.innerHTML = '<option value="">— Primero seleccione Rango —</option>';
                selRac.disabled = true;
                selRac.innerHTML = '<option value="">Auto</option>';

                poblarOficiosObrero();
                return;
            }

            // Subcaso 1B: NACIONAL + DOCENTE / ADMINISTRATIVO (Catálogo de cargos MPPE)
            if (containerRango) containerRango.style.display = 'none';
            if (selRango) { selRango.innerHTML = '<option value="">Seleccione Rango...</option>'; selRango.value = ''; }

            const subclave = tipo === 'DOCENTE' ? 'docente' : 'administrativo';
            const map = (personalData.NACIONAL && personalData.NACIONAL[subclave]) || (PERSONAL_DATA_MASTER.NACIONAL && PERSONAL_DATA_MASTER.NACIONAL[subclave]) || {};

            const cargosMap = {};
            for (const rac in map) {
                const cNombre = map[rac];
                if (!cargosMap[cNombre]) cargosMap[cNombre] = [];
                cargosMap[cNombre].push(rac);
            }

            selCargo.disabled = false;
            const cargoActual = selCargo.value;
            selCargo.innerHTML = '<option value="">Seleccione Cargo...</option>';
            Object.keys(cargosMap).sort().forEach(cNombre => {
                const opt = document.createElement('option');
                opt.value = cNombre;
                opt.textContent = cNombre;
                if (cNombre === cargoActual) opt.selected = true;
                selCargo.appendChild(opt);
            });

            selRac.disabled = true;
            selRac.innerHTML = '<option value="">— Primero seleccione Cargo —</option>';

            poblarRacDocAdmin(cargosMap);
            return;
        }

        // Caso 2: DEPENDENCIAS NO NACIONALES (ESTADAL, MUNICIPAL, AUTONOMA, SUBVENCIONADA, PRIVADA)
        // A LIBRE ALBEDRÍO para Docente, Obrero y Administrativo
        if (containerRango) containerRango.style.display = 'none';
        if (selRango) { selRango.innerHTML = '<option value="">Seleccione Rango...</option>'; selRango.value = ''; }

        // Ocultar selectores rígidos y activar inputs de texto libre
        selCargo.style.display = 'none';
        selCargo.disabled = true;
        if (inputCargoLibre) {
            inputCargoLibre.style.display = 'block';
            inputCargoLibre.disabled = false;
            inputCargoLibre.placeholder = `Escriba el cargo institucional (${dep})...`;
        }

        selRac.style.display = 'none';
        selRac.disabled = true;
        if (inputRacLibre) {
            inputRacLibre.style.display = 'block';
            inputRacLibre.disabled = false;
            inputRacLibre.placeholder = 'Código de cargo institucional (opcional)...';
        }
        if (lblRac) lblRac.textContent = 'Código de Cargo';
    }

    function poblarOficiosObrero() {
        if (!selRango) return;
        const obreroMap = (personalData.NACIONAL && personalData.NACIONAL.obrero) || (PERSONAL_DATA_MASTER.NACIONAL && PERSONAL_DATA_MASTER.NACIONAL.obrero) || {};

        selRango.onchange = () => {
            const racCode = selRango.value;
            if (!racCode || !obreroMap[racCode]) {
                selCargo.disabled = true;
                selCargo.innerHTML = '<option value="">— Primero seleccione Rango —</option>';
                selRac.disabled = true;
                selRac.innerHTML = '<option value="">Auto</option>';
                return;
            }

            const item = obreroMap[racCode];
            const oficios = item.cargos || [item.rango];

            selCargo.disabled = false;
            selCargo.innerHTML = '<option value="">Seleccione Oficio / Cargo...</option>';
            oficios.forEach(oficio => {
                const opt = document.createElement('option');
                opt.value = oficio;
                opt.textContent = oficio;
                selCargo.appendChild(opt);
            });
            if (oficios.length === 1) {
                selCargo.selectedIndex = 1;
            }

            selRac.disabled = false;
            selRac.innerHTML = `<option value="${racCode}" selected>${racCode}</option>`;
        };

        if (selRango.value) {
            selRango.dispatchEvent(new Event('change'));
        }
    }

    function poblarRacDocAdmin(cargosMap) {
        selCargo.onchange = () => {
            const cNombre = selCargo.value;
            const racs = cargosMap[cNombre] || [];

            if (racs.length === 0) {
                selRac.disabled = true;
                selRac.innerHTML = '<option value="">Auto</option>';
                return;
            }

            selRac.disabled = false;
            selRac.innerHTML = racs.length > 1 ? '<option value="">Seleccione Código RAC...</option>' : '';
            racs.forEach(rac => {
                const opt = document.createElement('option');
                opt.value = rac;
                opt.textContent = rac;
                selRac.appendChild(opt);
            });

            if (racs.length === 1) {
                selRac.selectedIndex = 0;
            }
        };

        if (selCargo.value) {
            selCargo.dispatchEvent(new Event('change'));
        }
    }

    function poblarRacEstadal(estMap) {
        selCargo.onchange = () => {
            const opt = selCargo.options[selCargo.selectedIndex];
            const racVal = opt?.dataset?.rac || '';
            selRac.disabled = false;
            selRac.innerHTML = racVal ? `<option value="${racVal}" selected>${racVal}</option>` : '<option value="">Auto</option>';
        };

        if (selCargo.value) {
            selCargo.dispatchEvent(new Event('change'));
        }
    }

    selTipo.onchange = () => {
        actualizarCascada();
        const tipoVal = (selTipo.value || '').toUpperCase();
        const atiendeMatSel = document.getElementById('wp-atiende-matricula');
        const lblRecibo = document.getElementById('lbl-horas-recibo');
        const inpHRecibo = document.getElementById('wp-horas-recibo');
        const lblAdmin = document.getElementById('lbl-horas-admin');
        const inpAdmin = document.getElementById('wp-horas-administrativas');

        if (tipoVal === 'DOCENTE') {
            if (lblRecibo) lblRecibo.innerHTML = 'Horas según Recibo (H.DOC) <span style="color: #dc2626;">*</span>';
            if (inpHRecibo) inpHRecibo.placeholder = 'Ej. 53.33, 40 o 54';
            if (lblAdmin) lblAdmin.innerHTML = (atiendeMatSel?.value === 'SI') ? 'Horas Administrativas' : 'Horas Administrativas (en este Plantel)';
            if (inpAdmin) inpAdmin.placeholder = 'Ej. 0 o 20 (Coordinación)';
            if (atiendeMatSel && !atiendeMatSel.dataset.manualChanged) {
                atiendeMatSel.value = 'SI';
            }
        } else if (tipoVal === 'ADMINISTRATIVO') {
            if (lblRecibo) lblRecibo.innerHTML = 'Horas según Recibo (H.ADM) <span style="color: #dc2626;">*</span>';
            if (inpHRecibo) {
                inpHRecibo.placeholder = '37.5';
                if (!inpHRecibo.value || inpHRecibo.value === '40' || inpHRecibo.value === '53.33') {
                    inpHRecibo.value = '37.5';
                }
            }
            if (atiendeMatSel && !atiendeMatSel.dataset.manualChanged) {
                atiendeMatSel.value = 'NO';
            }
            if (lblAdmin) lblAdmin.innerHTML = 'Horas Administrativas (en este Plantel)';
            if (inpAdmin && atiendeMatSel?.value !== 'SI') {
                inpAdmin.placeholder = '37.5';
                if (!inpAdmin.value || inpAdmin.value === '40' || inpAdmin.value === '53.33') {
                    inpAdmin.value = '37.5';
                }
            }
        } else if (tipoVal === 'OBRERO') {
            if (lblRecibo) lblRecibo.innerHTML = 'Horas según Recibo (H.ADM) <span style="color: #dc2626;">*</span>';
            if (inpHRecibo) {
                inpHRecibo.placeholder = '40';
                if (!inpHRecibo.value || inpHRecibo.value === '37.5' || inpHRecibo.value === '53.33') {
                    inpHRecibo.value = '40';
                }
            }
            if (atiendeMatSel && !atiendeMatSel.dataset.manualChanged) {
                atiendeMatSel.value = 'NO';
            }
            if (lblAdmin) lblAdmin.innerHTML = 'Horas Administrativas (en este Plantel)';
            if (inpAdmin && atiendeMatSel?.value !== 'SI') {
                inpAdmin.placeholder = '40';
                if (!inpAdmin.value || inpAdmin.value === '37.5' || inpAdmin.value === '53.33') {
                    inpAdmin.value = '40';
                }
            }
        }
        if (window.toggleMatriculaUI) window.toggleMatriculaUI();
        if (window.calcularHorasUI) window.calcularHorasUI();
    };
    selDep.onchange = () => actualizarCascada();
    const selTurnos = document.getElementById('wp-turnos-atiende');
    if (selTurnos) {
        selTurnos.onchange = () => {
            if (window.calcularHorasUI) window.calcularHorasUI(false);
        };
    }
    actualizarCascada();
}

/**
 * Controla la visibilidad y limpieza del selector de cargo municipal según SI/NO.
 */
export function onEstructuraMunicipalChangeUI() {
    const esPlaAdmin = window.sgh_user_data?.rol === 'plaadmin';
    const selPert = document.getElementById('wp-pertenece-estructura-municipal');
    const contCargoMun = document.getElementById('container-cargo-estructura-municipal');
    const selCargoMun = document.getElementById('wp-cargo-estructura-municipal');
    const val = (selPert?.value || 'NO').toUpperCase();

    if (esPlaAdmin && val === 'SI') {
        if (contCargoMun) contCargoMun.style.display = 'block';
    } else {
        if (contCargoMun) contCargoMun.style.display = 'none';
        if (selCargoMun) {
            selCargoMun.value = '';
            selCargoMun.selectedIndex = 0;
            selCargoMun.style.borderColor = '';
        }
    }
}

/**
 * Muestra u oculta los campos exclusivos de Planta / Zona Educativa vs Plantel en el formulario.
 */
function actualizarVisibilidadCamposPlanta(data = null) {
    const esPlantaForm = window.sgh_user_data?.rol === 'plantadmin'
        || window.currentPlantelInfo?.es_planta
        || window.currentPlantelInfo?.denominacion === 'SEDE ADMINISTRATIVA'
        || String(obtenerDEAActualWizard()).startsWith('0012')
        || Boolean(data && (data.oficina || data['cargo-planta'] || data.cargo_planta));
    const displayVal = esPlantaForm ? 'block' : 'none';
    const contOfi = document.getElementById('container-oficina');
    if (contOfi) contOfi.style.display = displayVal;
    const contCargoPlanta = document.getElementById('container-cargo-planta');
    if (contCargoPlanta) contCargoPlanta.style.display = displayVal;

    const esPlaAdminForm = window.sgh_user_data?.rol === 'plaadmin' && !esPlantaForm;
    const contEstMun = document.getElementById('container-estructura-municipal');
    const contCargoEstMun = document.getElementById('container-cargo-estructura-municipal');
    if (esPlaAdminForm) {
        if (contEstMun) contEstMun.style.display = 'block';
        onEstructuraMunicipalChangeUI();
    } else {
        if (contEstMun) contEstMun.style.display = 'none';
        if (contCargoEstMun) contCargoEstMun.style.display = 'none';
    }
}

export function mostrarFormularioPersonal(autoScroll = true) {
    if (window._requierePaso1) {
        console.warn("🔒 [SGH] Paso 1 obligatorio pendiente: La gestión de personal está bloqueada hasta declarar matrícula.");
        return;
    }
    poblarCatalogosGenerales();
    initCascadaPersonal();
    limpiarFormularioPersonal();
    actualizarVisibilidadCamposPlanta();

    // Auto-preseleccionar la dependencia del plantel institucional para garantizar que todas las dependencias registren correctamente
    let infoPlantelNuevo = window.currentPlantelInfo || {};
    if (!infoPlantelNuevo.dependencia) {
        const stPlantel = localStorage.getItem('plantelSeleccionado');
        if (stPlantel) {
            try { infoPlantelNuevo = { ...infoPlantelNuevo, ...JSON.parse(stPlantel) }; } catch (e) { }
        }
    }
    const depPlantelRaw = (infoPlantelNuevo.dependencia || document.getElementById('inp-dependencia-plantel')?.value || '').trim();
    if (depPlantelRaw) {
        let depNorm = depPlantelRaw.toUpperCase();
        if (depNorm.includes('AUTONOM')) depNorm = 'AUTONOMA';
        else if (depNorm.includes('SUBVENCION')) depNorm = 'SUBVENCIONADA';
        else if (depNorm.includes('PRIVAD')) depNorm = 'PRIVADA';
        else if (depNorm.includes('MUNICIPAL')) depNorm = 'MUNICIPAL';
        else if (depNorm.includes('ESTADAL')) depNorm = 'ESTADAL';
        else if (depNorm.includes('NACIONAL')) depNorm = 'NACIONAL';

        const selDep = document.getElementById('wp-dependencia');
        if (selDep) {
            for (let i = 0; i < selDep.options.length; i++) {
                if (selDep.options[i].value === depNorm) {
                    selDep.selectedIndex = i;
                    break;
                }
            }
        }
    }

    const contenedor = document.getElementById('seccion-registro-personal');
    const contenedorTabla = document.getElementById('seccion-personal-existente');

    if (contenedorTabla) contenedorTabla.style.display = 'block';
    // 🔒 REGLA DE ORO: El formulario de registro NUNCA se muestra vacío por defecto
    if (contenedor) {
        contenedor.style.display = 'none';
    }
    if (autoScroll && contenedorTabla) {
        contenedorTabla.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    let dea = '';
    if (window.currentPlantelDEA) {
        dea = window.currentPlantelDEA;
    } else if (window.sgh_user_data && window.sgh_user_data.jerarquia) {
        dea = window.sgh_user_data.jerarquia.plantel_codigo;
    }

    if (dea) {
        cargarPersonalExistente(dea);
    } else {
        const tbody = document.getElementById('tbody-personal-existente');
        if (tbody) tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 20px; color: #64748b;">No hay sesión de DEA detectada.</td></tr>';
    }
}

export function abrirFormularioNuevoPersonal() {
    if (window._requierePaso1) {
        if (window.showAlert) {
            window.showAlert("Paso 1 Obligatorio", "Debe registrar y guardar la matrícula del plantel antes de gestionar personal.", "warning");
        }
        return;
    }

    let modoDespliegue = 'TOTAL';
    try {
        const sessionConfig = sessionStorage.getItem('sgh_despliegue_config');
        if (sessionConfig) {
            const parsed = JSON.parse(sessionConfig);
            if (parsed && parsed.modo_operacion) modoDespliegue = parsed.modo_operacion;
        }
    } catch (e) {}

    const rolUsuario = window.sgh_user_data?.rol;
    const esDirector = rolUsuario === 'plaadmin';
    const permiteNuevo = (modoDespliegue === 'TOTAL' || modoDespliegue === 'PERSONAL_COMPLETO' || modoDespliegue === 'SOLO_AGREGAR_PERSONAL');

    if (esDirector && !permiteNuevo) {
        if (window.showAlert) {
            window.showAlert("Operación No Permitida", "El modo de despliegue actual no autoriza registrar nuevo personal libremente en este plantel.", "warning");
        }
        return;
    }

    poblarCatalogosGenerales();
    initCascadaPersonal();
    limpiarFormularioPersonal();
    actualizarVisibilidadCamposPlanta();

    // Auto-preseleccionar la dependencia del plantel institucional para garantizar que todas las dependencias registren correctamente
    let infoPlantelNuevo = window.currentPlantelInfo || {};
    if (!infoPlantelNuevo.dependencia) {
        const stPlantel = localStorage.getItem('plantelSeleccionado');
        if (stPlantel) {
            try { infoPlantelNuevo = { ...infoPlantelNuevo, ...JSON.parse(stPlantel) }; } catch (e) { }
        }
    }
    const depPlantelRaw = (infoPlantelNuevo.dependencia || document.getElementById('inp-dependencia-plantel')?.value || '').trim();
    if (depPlantelRaw) {
        let depNorm = depPlantelRaw.toUpperCase();
        if (depNorm.includes('AUTONOM')) depNorm = 'AUTONOMA';
        else if (depNorm.includes('SUBVENCION')) depNorm = 'SUBVENCIONADA';
        else if (depNorm.includes('PRIVAD')) depNorm = 'PRIVADA';
        else if (depNorm.includes('MUNICIPAL')) depNorm = 'MUNICIPAL';
        else if (depNorm.includes('ESTADAL')) depNorm = 'ESTADAL';
        else if (depNorm.includes('NACIONAL')) depNorm = 'NACIONAL';

        const selDep = document.getElementById('wp-dependencia');
        if (selDep) {
            for (let i = 0; i < selDep.options.length; i++) {
                if (selDep.options[i].value === depNorm) {
                    selDep.selectedIndex = i;
                    break;
                }
            }
        }
    }

    const contenedor = document.getElementById('seccion-registro-personal');
    if (contenedor) {
        contenedor.style.display = 'block';
        const headerOffset = 95;
        const elementPosition = contenedor.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
        window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
    }

    const bannerEdit = document.getElementById('banner-modo-edicion');
    if (bannerEdit) bannerEdit.style.display = 'none';

    const btnSubmit = document.getElementById('btn-guardar-empleado-inline');
    if (btnSubmit) btnSubmit.textContent = "REGISTRAR EMPLEADO";

    const cedInp = document.getElementById('wp-cedula');
    if (cedInp) {
        cedInp.readOnly = false;
        setTimeout(() => cedInp.focus(), 300);
    }
}

export function cerrarFormularioPersonal() {
    const contenedor = document.getElementById('seccion-registro-personal');
    const contenedorTabla = document.getElementById('seccion-personal-existente');
    if (contenedor) contenedor.style.display = 'none';
    if (contenedorTabla) contenedorTabla.style.display = 'none';
}

function obtenerDEAActualWizard() {
    let dea = window.currentPlantelDEA || '';
    if (!dea && window.sgh_user_data?.jerarquia?.plantel_codigo) {
        dea = window.sgh_user_data.jerarquia.plantel_codigo;
    }
    if (!dea) {
        const stPlantel = localStorage.getItem('plantelSeleccionado');
        if (stPlantel) {
            try { dea = JSON.parse(stPlantel).codigoDEA || ''; } catch (e) { }
        }
    }
    return String(dea || '').trim().toUpperCase();
}

export function mostrarAlertaCedulaEnOtroPlantel() {
    return new Promise((resolve) => {
        const prev = document.getElementById('modal-alerta-cedula-otro-plantel');
        if (prev) prev.remove();

        const overlay = document.createElement('div');
        overlay.id = 'modal-alerta-cedula-otro-plantel';
        overlay.style.cssText = 'position: fixed; inset: 0; background: rgba(15, 23, 42, 0.58); backdrop-filter: blur(2px); z-index: 99999; display: flex; align-items: center; justify-content: center; padding: 16px;';

        overlay.innerHTML = `
            <div style="background: #fffbeb; border: 2px solid #f59e0b; border-radius: 14px; max-width: 440px; width: 100%; padding: 24px; box-shadow: 0 20px 40px rgba(0,0,0,0.28); font-family: inherit;">
                <div style="display: flex; align-items: flex-start; gap: 14px;">
                    <div style="flex-shrink: 0; width: 44px; height: 44px; border-radius: 50%; background: #fef3c7; border: 1.5px solid #f59e0b; display: flex; align-items: center; justify-content: center; font-size: 1.4rem;">
                        ⚠️
                    </div>
                    <div style="flex: 1;">
                        <h4 style="margin: 0 0 8px; font-size: 1.05rem; font-weight: 800; color: #92400e;">
                            Aviso de Validación
                        </h4>
                        <p style="margin: 0; font-size: 0.94rem; line-height: 1.5; color: #78350f; font-weight: 600;">
                            La cédula está registrada en otro plantel. ¿Desea continuar?
                        </p>
                    </div>
                </div>
                <div style="display: flex; justify-content: flex-end; align-items: center; gap: 10px; margin-top: 22px; flex-wrap: wrap;">
                    <button type="button" id="btn-cancelar-cedula-otro-plantel"
                        style="width: auto !important; margin: 0 !important; padding: 10px 20px; border-radius: 8px; border: 1.5px solid #ca8a04; background: #facc15; color: #422006; font-weight: 800; font-size: 0.9rem; cursor: pointer;">
                        Cancelar
                    </button>
                    <button type="button" id="btn-aceptar-cedula-otro-plantel"
                        style="width: auto !important; margin: 0 !important; padding: 10px 22px; border-radius: 8px; border: 1.5px solid #15803d; background: #16a34a; color: #ffffff; font-weight: 800; font-size: 0.9rem; cursor: pointer; box-shadow: 0 2px 8px rgba(22,163,74,0.28);">
                        Aceptar
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);

        const cerrar = (aceptado) => {
            overlay.remove();
            resolve(aceptado);
        };

        const btnCancelar = document.getElementById('btn-cancelar-cedula-otro-plantel');
        const btnAceptar = document.getElementById('btn-aceptar-cedula-otro-plantel');
        if (btnCancelar) btnCancelar.onclick = () => cerrar(false);
        if (btnAceptar) {
            btnAceptar.onclick = () => cerrar(true);
            setTimeout(() => btnAceptar.focus(), 30);
        }
    });
}

export async function verificarCedulaEnOtroPlantel(cedulaRaw, origen = 'blur') {
    const cedula = String(cedulaRaw || '').trim().replace(/[^0-9]/g, '');
    if (cedula.length < 6) return true;

    const origEdit = String(window._cedulaOriginalEnEdicion || '').trim().replace(/[^0-9]/g, '');
    if (window._docIdEnEdicion && origEdit && cedula === origEdit) {
        return true;
    }

    if (window._cedulaConfirmadaOtroPlantel === cedula) {
        return true;
    }

    if (window._promesaVerificacionCedula && window._promesaVerificacionCedula.cedula === cedula) {
        return window._promesaVerificacionCedula.promise;
    }

    const ejecutar = async () => {
        try {
            window._verificandoCedulaOtroPlantel = true;
            window._cacheCargosPorCedula = window._cacheCargosPorCedula || {};

            let docsCedula = window._cacheCargosPorCedula[cedula];
            if (!Array.isArray(docsCedula)) {
                const nac = (document.getElementById('wp-nacionalidad')?.value || 'V').toUpperCase();
                const variantesSet = new Set([cedula, `${nac}-${cedula}`, `V-${cedula}`, `E-${cedula}`]);
                const numCed = Number(cedula);
                if (!Number.isNaN(numCed)) variantesSet.add(numCed);
                const variantes = Array.from(variantesSet);

                const snap = await getDocs(query(collection(db, 'cargos_personal'), where('cedula', 'in', variantes)));
                docsCedula = snap.docs.map((dSnap) => ({ id: dSnap.id, ...dSnap.data() }));
                window._cacheCargosPorCedula[cedula] = docsCedula;
            }

            const deaActual = obtenerDEAActualWizard();
            const docIdEdit = window._docIdEnEdicion || '';
            const existeEnOtroPlantel = docsCedula.some((d) => {
                if (docIdEdit && d.id === docIdEdit) return false;
                const deaDoc = String(d['codigo-plantel'] || d.codigoDEA || d.codigoPlantel || d['CODIGO DEL PLANTEL'] || '').trim().toUpperCase();
                if (deaDoc && deaActual) return deaDoc !== deaActual;
                if (!deaDoc && deaActual && d.id) return !String(d.id).toUpperCase().startsWith(`${deaActual}_`);
                return Boolean(deaDoc || d.id);
            });

            if (!existeEnOtroPlantel) return true;

            const aceptado = await mostrarAlertaCedulaEnOtroPlantel();
            if (aceptado) {
                window._cedulaConfirmadaOtroPlantel = cedula;
                return true;
            }

            window._cedulaConfirmadaOtroPlantel = null;
            const cedInp = document.getElementById('wp-cedula');
            if (origen === 'blur') {
                if (cedInp) {
                    cedInp.value = '';
                    cedInp.setCustomValidity('');
                    setTimeout(() => cedInp.focus(), 50);
                }
            } else {
                const btnGuardar = document.getElementById('btn-guardar-empleado-inline');
                if (btnGuardar) {
                    btnGuardar.disabled = false;
                    btnGuardar.textContent = window._esTraslado ? 'INCORPORAR AL PLANTEL' : (window._docIdEnEdicion ? 'ACTUALIZAR EMPLEADO' : 'Guardar Empleado');
                }
                if (cedInp) setTimeout(() => cedInp.focus(), 50);
            }
            return false;
        } catch (err) {
            console.warn('Aviso verificando cédula en otro plantel:', err);
            return true;
        } finally {
            window._verificandoCedulaOtroPlantel = false;
            window._promesaVerificacionCedula = null;
        }
    };

    const promise = ejecutar();
    window._promesaVerificacionCedula = { cedula, promise };
    return promise;
}

export function limpiarFormularioPersonal(scrollBackToTable = false) {
    window._docIdEnEdicion = null;
    window._cedulaOriginalEnEdicion = null;
    window._cedulaConfirmadaOtroPlantel = null;
    window._verificandoCedulaOtroPlantel = false;
    window._promesaVerificacionCedula = null;
    window._esTraslado = false;
    window._datosTraslado = null;

    // 🔒 REGLA DE ORO: El formulario de registro se oculta para que NUNCA quede abierto en blanco
    const contenedor = document.getElementById('seccion-registro-personal');
    if (contenedor) {
        contenedor.style.display = 'none';
    }

    if (scrollBackToTable) {
        const secTabla = document.getElementById('seccion-personal-existente');
        if (secTabla && secTabla.style.display !== 'none') {
            const headerOffset = 95;
            const elementPosition = secTabla.getBoundingClientRect().top;
            const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
            window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
        }
    }

    const bannerEdit = document.getElementById('banner-modo-edicion');
    if (bannerEdit) {
        bannerEdit.style.display = 'none';
        bannerEdit.style.background = '#eff6ff';
        bannerEdit.style.borderColor = '#bfdbfe';
        const txtBanner = document.getElementById('texto-modo-edicion');
        if (txtBanner) {
            txtBanner.style.color = '#1e40af';
            txtBanner.textContent = "Modo Edición: Actualizando datos de Funcionario";
        }
        const subBanner = document.getElementById('subtexto-modo-edicion');
        if (subBanner) {
            subBanner.style.color = '#3b82f6';
            subBanner.textContent = "Modifique los campos requeridos y haga clic en Actualizar Empleado.";
        }
        const iconSpan = document.getElementById('icono-modo-edicion');
        if (iconSpan) iconSpan.textContent = '✏️';
    }

    const btnSubmit = document.getElementById('btn-guardar-empleado-inline');
    if (btnSubmit) btnSubmit.textContent = "Guardar Empleado";

    const cedInp = document.getElementById('wp-cedula');
    if (cedInp) cedInp.readOnly = false;

    // Limpiar campo de búsqueda y restaurar filtrado de tabla
    const searchInput = document.getElementById('buscador-personal');
    if (searchInput && searchInput.value) {
        searchInput.value = '';
        searchInput.dispatchEvent(new Event('input'));
    }

    const formEl = document.getElementById('form-personal-inline');
    if (formEl && typeof formEl.reset === 'function') {
        formEl.reset();
    }

    const ids = [
        'wp-cedula', 'wp-nombres', 'wp-lugar-nacimiento', 'wp-nacimiento', 'wp-edad', 'wp-genero', 'wp-nacionalidad',
        'wp-estado-civil', 'wp-ubicacion-administrativa', 'wp-tipo-personal', 'wp-dependencia', 'wp-subcategoria',
        'wp-cargo', 'wp-cargo-libre', 'wp-codigo-rac', 'wp-codigo-rac-libre', 'wp-cargo-planta', 'wp-pertenece-estructura-municipal', 'wp-cargo-estructura-municipal', 'wp-titular', 'wp-situacion-laboral', 'wp-descripcion-situacion', 'wp-especialidad-imparte',
        'wp-horas-recibo', 'wp-horas-academicas', 'wp-horas-por-programar', 'wp-horas-administrativas',
        'wp-fecha-ingreso', 'wp-antiguedad', 'wp-instruccion', 'wp-titulo', 'wp-turnos-atiende',
        'wp-talla-camisa', 'wp-talla-pantalon', 'wp-talla-zapato', 'wp-actividad-deportiva', 'wp-actividad-cultural',
        'wp-atiende-matricula', 'wp-nivel-modalidad', 'wp-tipo-vivienda', 'wp-condicion-vivienda', 'wp-tipo-material',
        'wp-tipo-enfermedad', 'wp-medicamento', 'wp-discapacidad', 'wp-ubch', 'wp-circuito-comunal',
        'wp-centro-votacion', 'wp-observaciones', 'wp-tel-habitacion', 'wp-tel-celular', 'wp-tel-oficina',
        'wp-prefijo-hab', 'wp-prefijo-cel', 'wp-prefijo-ofi', 'wp-correo', 'wp-direccion', 'wp-profesion', 'wp-oficina'
    ];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            if (el.tagName === 'SELECT') el.selectedIndex = 0;
            else el.value = '';
            el.style.borderColor = '';
            if (typeof el.setCustomValidity === 'function') el.setCustomValidity('');
        }
    });

    const scopeLimpieza = formEl || document.getElementById('seccion-registro-personal');
    if (scopeLimpieza && typeof scopeLimpieza.querySelectorAll === 'function') {
        scopeLimpieza.querySelectorAll('input, select, textarea').forEach(el => {
            if (el.tagName === 'SELECT') {
                el.selectedIndex = 0;
            } else {
                el.value = '';
            }
            el.style.borderColor = '';
            if (typeof el.setCustomValidity === 'function') el.setCustomValidity('');
        });
    }

    const helpHoras = document.getElementById('wp-horas-academicas-help');
    if (helpHoras) {
        helpHoras.style.display = 'none';
        helpHoras.innerHTML = '';
    }
    const inpHoras = document.getElementById('wp-horas-academicas');
    if (inpHoras) inpHoras.style.borderColor = '';
    const inpHRecibo = document.getElementById('wp-horas-recibo');
    if (inpHRecibo) inpHRecibo.style.borderColor = '';
    const inpProg = document.getElementById('wp-horas-por-programar');
    if (inpProg) inpProg.value = '';
    const atiendeMatSel = document.getElementById('wp-atiende-matricula');
    if (atiendeMatSel) delete atiendeMatSel.dataset.manualChanged;
    window._cacheCargosPorCedula = {};

    const containerRango = document.getElementById('container-rango-obrero');
    if (containerRango) containerRango.style.display = 'none';

    const containerNivel = document.getElementById('container-nivel-modalidad');
    if (containerNivel) containerNivel.style.display = 'none';
    if (window.toggleMatriculaUI) window.toggleMatriculaUI();

    ['wp-horas-recibo', 'wp-horas-academicas', 'wp-horas-administrativas', 'wp-horas-por-programar'].forEach(id => {
        const elH = document.getElementById(id);
        if (elH) {
            elH.value = '';
            elH.style.borderColor = '';
        }
    });
    if (helpHoras) {
        helpHoras.style.display = 'none';
        helpHoras.innerHTML = '';
    }

    const containerEsp = document.getElementById('container-especialidad');
    if (containerEsp) containerEsp.style.display = 'none';

    const containerCuad = document.getElementById('container-btn-cuadratura');
    if (containerCuad) containerCuad.style.display = 'none';

    limpiarCamposPedagogicosRacUI();

    const selPertEstMun = document.getElementById('wp-pertenece-estructura-municipal');
    if (selPertEstMun) {
        selPertEstMun.value = 'NO';
        selPertEstMun.selectedIndex = 0;
    }
    const containerCargoEstMun = document.getElementById('container-cargo-estructura-municipal');
    if (containerCargoEstMun) containerCargoEstMun.style.display = 'none';

    const depSel = document.getElementById('wp-dependencia');
    if (depSel) depSel.disabled = true;

    const cargoSel = document.getElementById('wp-cargo');
    if (cargoSel) {
        cargoSel.innerHTML = '<option value="">Seleccione Cargo...</option>';
        cargoSel.disabled = true;
        cargoSel.style.display = 'block';
    }

    const cargoLibre = document.getElementById('wp-cargo-libre');
    if (cargoLibre) {
        cargoLibre.value = '';
        cargoLibre.style.display = 'none';
        cargoLibre.disabled = true;
    }

    const racSel = document.getElementById('wp-codigo-rac');
    if (racSel) {
        racSel.innerHTML = '<option value="">Auto / Seleccione...</option>';
        racSel.disabled = true;
        racSel.style.display = 'block';
    }

    const racLibre = document.getElementById('wp-codigo-rac-libre');
    if (racLibre) {
        racLibre.value = '';
        racLibre.style.display = 'none';
        racLibre.disabled = true;
    }

    const lblRac = document.getElementById('lbl-codigo-rac');
    if (lblRac) lblRac.textContent = 'Código RAC';
}

export function calcularEdadWizard() {
    const nac = document.getElementById('wp-nacimiento')?.value;
    if (!nac) return;
    const birthDate = new Date(nac);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
    const txtEdad = document.getElementById('wp-edad');
    if (txtEdad) txtEdad.value = age > 0 ? age : 0;
}

export function calcularAntiguedadWizard() {
    const ing = document.getElementById('wp-fecha-ingreso')?.value;
    if (!ing) return;
    const ingDate = new Date(ing);
    const today = new Date();
    let years = today.getFullYear() - ingDate.getFullYear();
    const m = today.getMonth() - ingDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < ingDate.getDate())) years--;
    const txtAntiguedad = document.getElementById('wp-antiguedad');
    if (txtAntiguedad) txtAntiguedad.value = years >= 0 ? years : 0;
}

/**
 * Carga todos los datos correspondientes de un empleado en las casillas del formulario para edición
 */

function setSelectSmart(selectId, val) {
    const el = document.getElementById(selectId);
    if (!el || val === undefined || val === null || val === '') return;
    const vStr = String(val).trim();
    const vUpper = vStr.toUpperCase();

    // 1. Coincidencia directa por valor o texto
    for (let i = 0; i < el.options.length; i++) {
        const optVal = el.options[i].value.trim().toUpperCase();
        const optTxt = el.options[i].textContent.trim().toUpperCase();
        if (optVal === vUpper || optTxt === vUpper) {
            el.selectedIndex = i;
            return;
        }
    }

    // 2. Mapeos de equivalencias institucionales
    if (selectId === 'wp-genero') {
        if (vUpper.startsWith('FEM') || vUpper === 'F') { el.value = 'FEMENINO'; return; }
        if (vUpper.startsWith('MAS') || vUpper === 'M') { el.value = 'MASCULINO'; return; }
    }

    if (selectId === 'wp-instruccion') {
        // Mapeos de compatibilidad institucional con la lista extensa
        let mappedVal = '';
        if (vUpper === 'SUPERIOR' || vUpper.includes('UNIVERSITAR') || vUpper.includes('LICENCIA') || vUpper.includes('INGENIE') || vUpper.includes('PROFESOR') || vUpper.includes('ABOGAD')) {
            mappedVal = 'UNIVERSITARIO';
        } else if (vUpper.includes('POSTGRADO') || vUpper.includes('POSGRADO') || vUpper.includes('MAGISTER') || vUpper.includes('DOCTOR') || vUpper.includes('ESPECIALIS')) {
            mappedVal = 'POSTGRADO';
        } else if (vUpper.includes('TSU') || vUpper.includes('TECNOLOGO')) {
            mappedVal = 'TSU';
        } else if (vUpper.includes('TECNICO') || vUpper.includes('TÉCNICO')) {
            mappedVal = 'TECNICO MEDIO';
        } else if (vUpper.includes('BACHILLER') || vUpper.includes('SECUNDARIA') || vUpper === 'MEDIA') {
            mappedVal = 'BACHILLER';
        } else if (vUpper.includes('PRIMARIA')) {
            mappedVal = 'PRIMARIA';
        } else if (vUpper.includes('BASICA') || vUpper.includes('BÁSICA')) {
            mappedVal = 'BASICA';
        } else if (vUpper.includes('SIN INSTRUCCION') || vUpper.includes('NINGUNA') || vUpper.includes('ANALFABETA')) {
            mappedVal = 'SIN INSTRUCCION';
        }

        if (mappedVal) {
            for (let i = 0; i < el.options.length; i++) {
                if (el.options[i].value === mappedVal) {
                    el.selectedIndex = i;
                    return;
                }
            }
        }
    }

    // 3. Respaldo total: agregar la opción si no existía para que jamás aparezca en blanco
    const opt = document.createElement('option');
    opt.value = vStr;
    opt.textContent = vStr;
    opt.selected = true;
    el.appendChild(opt);
}

export function cargarEmpleadoEnFormulario(data, docId) {
    if (window._requierePaso1) {
        if (window.showAlert) {
            window.showAlert("Paso 1 Obligatorio", "Debe registrar y guardar la matrícula del plantel antes de editar o registrar personal.", "warning");
        }
        return;
    }

    let modoDespliegue = 'TOTAL';
    try {
        const sessionConfig = sessionStorage.getItem('sgh_despliegue_config');
        if (sessionConfig) {
            const parsed = JSON.parse(sessionConfig);
            if (parsed && parsed.modo_operacion) modoDespliegue = parsed.modo_operacion;
        }
    } catch(e) {}

    const rolUsuario = window.sgh_user_data?.rol;
    const esDirector = rolUsuario === 'plaadmin';
    const permiteEditar = (modoDespliegue === 'TOTAL' || modoDespliegue === 'PERSONAL_COMPLETO' || modoDespliegue === 'SOLO_EDITAR_PERSONAL' || modoDespliegue === 'SOLO_EDITAR_PERSONAL_Y_MATRICULA');

    if (esDirector && !permiteEditar && !window._esTraslado) {
        if (window.showAlert) {
            window.showAlert("Operación No Permitida", "El modo de despliegue actual no permite modificar personal existente.", "warning");
        }
        return;
    }

    window._docIdEnEdicion = docId;

    const nom = (data['nombre-apellido'] || data['apellidos-nombres'] || data.nombres || data.nombre || '').toUpperCase();
    const ced = String(data['cedula-identidad'] || data.cedula || '').trim();
    window._cedulaOriginalEnEdicion = ced; // Respaldar cédula original para detectar correcciones

    const contenedor = document.getElementById('seccion-registro-personal');
    if (contenedor) {
        contenedor.style.display = 'block';
        const headerOffset = 95;
        const elementPosition = contenedor.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
        window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
    }

    const bannerEdit = document.getElementById('banner-modo-edicion');
    const txtBanner = document.getElementById('texto-modo-edicion');

    if (bannerEdit) {
        if (txtBanner) txtBanner.textContent = `Modo Edición: Modificando a ${nom} (C.I. ${ced})`;
        bannerEdit.style.display = 'flex';
    }

    const btnSubmit = document.getElementById('btn-guardar-empleado-inline');
    if (btnSubmit) {
        btnSubmit.textContent = "ACTUALIZAR EMPLEADO";
    }

    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val !== undefined && val !== null ? val : '';
    };

    // 1. Datos Personales
    setVal('wp-nacionalidad', data.nacionalidad || 'V');
    setVal('wp-cedula', ced);
    const cedInp = document.getElementById('wp-cedula');
    if (cedInp) {
        cedInp.readOnly = false; // 🔓 Permitir corrección de cédula mal escrita
        cedInp.style.backgroundColor = '';
    }

    setVal('wp-nombres', nom);
    setVal('wp-lugar-nacimiento', data['lugar-nacimiento'] || data['LUGAR DE NACIMIENTO'] || '');
    setVal('wp-nacimiento', data['fecha-nacimiento'] || data.nacimiento || data['FECHA DE NACIMIENTO'] || '');
    setVal('wp-edad', data.edad || data.EDAD || '');
    if (window.calcularEdadUI && !data.edad && (data['fecha-nacimiento'] || data['FECHA DE NACIMIENTO'])) {
        window.calcularEdadUI();
    }
    setSelectSmart('wp-genero', data.genero || data.GENERO || '');

    // Desglose de Teléfonos
    const setTel = (prefId, numId, fullVal) => {
        const pEl = document.getElementById(prefId);
        const nEl = document.getElementById(numId);
        if (!fullVal || fullVal.length < 4) {
            if (pEl) pEl.value = '';
            if (nEl) nEl.value = fullVal || '';
            return;
        }
        const pref = fullVal.slice(0, 4);
        const num = fullVal.slice(4);
        if (pEl) {
            pEl.value = pref;
            if (!pEl.value) pEl.selectedIndex = 0;
        }
        if (nEl) nEl.value = num;
    };

    setTel('wp-prefijo-hab', 'wp-tel-habitacion', data['tel-habitacion'] || data['telefono-habitacion'] || data['TELEFONO HABITACION'] || '');
    setTel('wp-prefijo-cel', 'wp-tel-celular', data['tel-celular'] || data['telefono-celular'] || data['TELEFONO CELULAR'] || '');
    setTel('wp-prefijo-ofi', 'wp-tel-oficina', data['tel-oficina'] || data['telefono-oficina'] || data['TELEFONO OFICINA'] || '');

    setVal('wp-correo', data.correo || data['correo-electronico'] || data['CORREO ELECTRONICO'] || '');
    setSelectSmart('wp-estado-civil', data['estado-civil'] || data['ESTADO CIVIL'] || '');
    setVal('wp-direccion', data.direccion || data['DIRECCION'] || data['direccion-habitacion'] || '');
    setSelectSmart('wp-instruccion', data.instruccion || data['nivel-instruccion'] || data['nivel_instruccion'] || data['NIVEL DE INSTRUCCIÓN'] || data['NIVEL DE INSTRUCCION'] || '');
    setVal('wp-profesion', data.profesion || data['PROFESIÓN'] || data['profesion-titulo'] || '');

    // 2. Datos Laborales
    setVal('wp-ubicacion-administrativa', data['ubicacion-administrativa'] || '');
    setVal('wp-oficina', data.oficina || '');
    actualizarVisibilidadCamposPlanta(data);
    setVal('wp-cargo-planta', '');
    setSelectSmart('wp-cargo-planta', data['cargo-planta'] || data.cargo_planta || '');
    const cargoEstMun = data['cargo-estructura-municipal'] || data.cargo_estructura_municipal || '';
    const perteneceEstMun = String(data['pertenece-estructura-municipal'] || data.pertenece_estructura_municipal || (cargoEstMun ? 'SI' : 'NO')).trim().toUpperCase() === 'SI' ? 'SI' : 'NO';
    setVal('wp-pertenece-estructura-municipal', perteneceEstMun);
    onEstructuraMunicipalChangeUI();
    setVal('wp-cargo-estructura-municipal', '');
    if (perteneceEstMun === 'SI' && cargoEstMun) {
        setSelectSmart('wp-cargo-estructura-municipal', cargoEstMun);
    }

    const tipo = (data['tipo-personal'] || '').toUpperCase();
    let dep = (data.dependencia || '').toUpperCase().trim();
    if (dep.includes('AUTONOM')) dep = 'AUTONOMA';
    if (dep.includes('PRIVAD')) dep = 'PRIVADA';

    const selTipo = document.getElementById('wp-tipo-personal');
    const selDep = document.getElementById('wp-dependencia');

    if (selTipo) {
        selTipo.value = tipo;
        selTipo.dispatchEvent(new Event('change'));
    }

    if (selDep) {
        let matched = false;
        const normDep = dep.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
        for (let i = 0; i < selDep.options.length; i++) {
            const optNorm = selDep.options[i].value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
            if (optNorm === normDep || (normDep.startsWith('PRIVAD') && optNorm.startsWith('PRIVAD')) || (normDep.startsWith('AUTONOM') && optNorm.startsWith('AUTONOM'))) {
                selDep.selectedIndex = i;
                matched = true;
                break;
            }
        }
        if (!matched && dep) {
            selDep.value = dep;
        }
        selDep.dispatchEvent(new Event('change'));
    }

    // Configuración retardada para sincronizar las cascadas dinámicas
    setTimeout(() => {
        const cargoTarget = (data.cargo || '').trim();
        const racTarget = (data['codigo-rac'] || data['codigo-cargo'] || '').trim();
        const selCargo = document.getElementById('wp-cargo');
        const selRac = document.getElementById('wp-codigo-rac');
        const inputCargoLibre = document.getElementById('wp-cargo-libre');
        const inputRacLibre = document.getElementById('wp-codigo-rac-libre');
        const lblRac = document.getElementById('lbl-codigo-rac');

        const esNac = (dep === 'NACIONAL');

        // DEPENDENCIAS NO NACIONALES (ESTADAL, MUNICIPAL, AUTONOMA, SUBVENCIONADA, PRIVADA) -> A LIBRE ALBEDRÍO
        if (!esNac) {
            if (inputCargoLibre) {
                inputCargoLibre.value = cargoTarget;
                inputCargoLibre.style.display = 'block';
                inputCargoLibre.disabled = false;
            }
            if (selCargo) selCargo.style.display = 'none';

            if (inputRacLibre) {
                inputRacLibre.value = racTarget;
                inputRacLibre.style.display = 'block';
                inputRacLibre.disabled = false;
            }
            if (selRac) selRac.style.display = 'none';

            if (lblRac) lblRac.textContent = 'Código de Cargo';
        } else {
            // CASO NACIONAL:
            if (inputCargoLibre) { inputCargoLibre.style.display = 'none'; inputCargoLibre.disabled = true; }
            if (selCargo) selCargo.style.display = 'block';
            if (inputRacLibre) { inputRacLibre.style.display = 'none'; inputRacLibre.disabled = true; }
            if (selRac) selRac.style.display = 'block';
            if (lblRac) lblRac.textContent = 'Código RAC';

            if (tipo === 'OBRERO' && dep === 'NACIONAL') {
            const selRango = document.getElementById('wp-subcategoria');
            if (selRango) {
                if (racTarget) selRango.value = racTarget;
                if (!selRango.value && data.subcategoria) {
                    for (let i = 0; i < selRango.options.length; i++) {
                        if (selRango.options[i].textContent.trim().toUpperCase() === data.subcategoria.trim().toUpperCase()) {
                            selRango.selectedIndex = i;
                            break;
                        }
                    }
                }
                selRango.dispatchEvent(new Event('change'));
            }
            setTimeout(() => {
                if (selCargo) {
                    selCargo.disabled = false;
                    let cMatched = false;
                    for (let i = 0; i < selCargo.options.length; i++) {
                        if (selCargo.options[i].value === cargoTarget) { selCargo.selectedIndex = i; cMatched = true; break; }
                    }
                    if (!cMatched && cargoTarget) {
                        const opt = document.createElement('option');
                        opt.value = cargoTarget;
                        opt.textContent = cargoTarget;
                        opt.selected = true;
                        selCargo.appendChild(opt);
                    }
                }
                if (selRac) {
                    selRac.disabled = false;
                    let rMatched = false;
                    for (let i = 0; i < selRac.options.length; i++) {
                        if (selRac.options[i].value === racTarget) {
                            selRac.selectedIndex = i;
                            rMatched = true;
                            break;
                        }
                    }
                    if (!rMatched && racTarget) {
                        const optR = document.createElement('option');
                        optR.value = racTarget;
                        optR.textContent = racTarget;
                        optR.selected = true;
                        selRac.appendChild(optR);
                    }
                    selRac.value = racTarget;
                }
            }, 30);
        } else {
            if (selCargo) {
                selCargo.disabled = false;
                let cargoMatched = false;
                const normTarget = cargoTarget.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
                for (let i = 0; i < selCargo.options.length; i++) {
                    const optVal = (selCargo.options[i].value || '').trim();
                    const optText = (selCargo.options[i].textContent || '').trim();
                    const optNorm = optText.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
                    if (optVal === cargoTarget || (normTarget && optNorm === normTarget)) {
                        selCargo.selectedIndex = i;
                        cargoMatched = true;
                        break;
                    }
                }
                if (!cargoMatched && cargoTarget) {
                    const opt = document.createElement('option');
                    opt.value = cargoTarget;
                    opt.textContent = cargoTarget;
                    opt.selected = true;
                    selCargo.appendChild(opt);
                }
                selCargo.dispatchEvent(new Event('change'));
            }
            setTimeout(() => {
                if (selRac) {
                    selRac.disabled = false;
                    let racMatched = false;
                    for (let i = 0; i < selRac.options.length; i++) {
                        if (selRac.options[i].value === racTarget) {
                            selRac.selectedIndex = i;
                            racMatched = true;
                            break;
                        }
                    }
                    if (!racMatched && racTarget) {
                        const optR = document.createElement('option');
                        optR.value = racTarget;
                        optR.textContent = racTarget;
                        optR.selected = true;
                        selRac.appendChild(optR);
                    }
                    selRac.value = racTarget;
                }
            }, 40);
        }
    }

    setSelectSmart('wp-titular', data.titular || 'Titular');
    setVal('wp-titular', data.titular || 'Titular');

        // Conversión a formato ISO (YYYY-MM-DD) para que el navegador HTML5 renderice la fecha correctamente
        let fIngreso = String(data['fecha-ingreso'] || '').trim();
        if (fIngreso.includes('/')) {
            const parts = fIngreso.split('/');
            if (parts.length === 3) {
                const dd = parts[0].padStart(2, '0');
                const mm = parts[1].padStart(2, '0');
                const yyyy = parts[2];
                fIngreso = `${yyyy}-${mm}-${dd}`;
            }
        }
        setVal('wp-fecha-ingreso', fIngreso);
        if (window.calcularAntiguedadUI && !data.antiguedad && fIngreso) {
            window.calcularAntiguedadUI();
        }
        setVal('wp-turnos-atiende', data['turnos-atiende'] || 'DOBLE TURNO');

        const esPlantaFormPersona = data.es_planta || window.sgh_user_data?.rol === 'plantadmin' || window.currentPlantelInfo?.es_planta || window.currentPlantelInfo?.denominacion === 'SEDE ADMINISTRATIVA';
        const atiendeMat = esPlantaFormPersona ? 'NO' : (data['atiende-matricula'] || 'NO');
        setVal('wp-atiende-matricula', atiendeMat);
        const atiendeEl = document.getElementById('wp-atiende-matricula');
        if (atiendeEl) {
            atiendeEl.value = atiendeMat;
            atiendeEl.dataset.manualChanged = 'true';
        }
        if (window.toggleMatriculaUI) window.toggleMatriculaUI();

        setVal('wp-nivel-modalidad', data['nivel-modalidad'] || '');
        setVal('wp-especialidad-imparte', data['especialidad-imparte'] || '');
        cargarDatosPedagogicosRacEnFormulario(data);

        // Carga horaria fiel a la base de datos
        const rawHAdmin = data['horas-administrativas'];
        const hAdminVal = (rawHAdmin !== undefined && rawHAdmin !== null && rawHAdmin !== '' && rawHAdmin !== 0)
            ? rawHAdmin
            : (atiendeMat === 'NO' ? (data['horas-recibo'] || '') : '');
        setVal('wp-horas-administrativas', hAdminVal);

        const rawHAcad = data['horas-academicas'];
        const hAcadVal = (rawHAcad !== undefined && rawHAcad !== null && rawHAcad !== '' && rawHAcad !== 0)
            ? rawHAcad
            : '';
        setVal('wp-horas-academicas', hAcadVal);

        const rawHRecibo = data['horas-recibo'];
        const hReciboVal = (rawHRecibo !== undefined && rawHRecibo !== null && rawHRecibo !== '' && rawHRecibo !== 0)
            ? rawHRecibo
            : ((hAcadVal !== '' || hAdminVal !== '') ? ((parseFloat(hAcadVal) || 0) + (parseFloat(hAdminVal) || 0)) : '');
        setVal('wp-horas-recibo', hReciboVal);

        const totalAsigVal = (parseFloat(hAcadVal) || 0) + (parseFloat(hAdminVal) || 0);
        const hProgVal = (data['horas-por-programar'] !== undefined && data['horas-por-programar'] !== null && data['horas-por-programar'] !== '')
            ? data['horas-por-programar']
            : (atiendeMat === 'SI' && hReciboVal !== '' ? Math.max(0, (parseFloat(hReciboVal) || 0) - totalAsigVal) : '');
        setVal('wp-horas-por-programar', hProgVal);

        // 3. Situación del Trabajador
        const selSit = document.getElementById('wp-situacion-laboral');
        if (selSit) {
            selSit.value = data['situacion-laboral'] || 'ACTIVO';
            selSit.dispatchEvent(new Event('change'));
        }
        setVal('wp-descripcion-situacion', data['descripcion-situacion'] || '');
        setVal('wp-observaciones', data.observaciones || data.observacion || '');

        // 4. Bienestar Social (soportando alias históricos)
        setVal('wp-talla-camisa', data['talla-camisa'] || data.talla_camisa || data['TALLA DE CAMISA'] || '');
        setVal('wp-talla-pantalon', data['talla-pantalon'] || data.talla_pantalon || data['TALLA DE PANTALÓN'] || data['TALLA DE PANTALON'] || '');
        setVal('wp-talla-zapato', data['talla-zapato'] || data.talla_zapato || data['TALLA DE ZAPATO'] || '');
        setVal('wp-actividad-deportiva', data['actividad-deportiva'] || data.actividad_deportiva || data['ACTIVIDAD DEPORTIVA'] || '');
        setVal('wp-actividad-cultural', data['actividad-cultural'] || data.actividad_cultural || data['ACTIVIDAD CULTURAL'] || '');
        setVal('wp-tipo-vivienda', data['tipo-vivienda'] || data.tipo_vivienda || data['TIPO DE VIVIENDA'] || '');
        setVal('wp-condicion-vivienda', data['condicion-vivienda'] || data.condicion_vivienda || data['CONDICIÓN DE VIVIENDA'] || data['CONDICION DE VIVIENDA'] || '');
        setVal('wp-tipo-material', data['tipo-material'] || data['material-vivienda'] || data.tipo_material || data['TIPO DE MATERIAL'] || '');
        setVal('wp-discapacidad', data.discapacidad || data['POSEE DISCAPACIDAD'] || 'NO');
        setVal('wp-tipo-enfermedad', data['tipo-enfermedad'] || data['posee-enfermedad'] || data['TIPO DE ENFERMEDAD'] || '');
        setVal('wp-medicamento', data.medicamento || data['requiere-medicamento'] || data['MEDICAMENTO'] || '');

        // 5. Punto y Círculo
        setVal('wp-ubch', data.ubch || '');
        setVal('wp-circuito-comunal', data['circuito-comunal'] || '');
        setVal('wp-centro-votacion', data['centro-votacion'] || '');
    }, 60);

    if (contenedor) {
        contenedor.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    showToast(`Datos de ${nom} cargados para edición.`, "info");
    if (window.validarHorasDocenteUI) {
        setTimeout(() => window.validarHorasDocenteUI(true), 120);
    }
}

/**
 * Modal personalizado para confirmar la desincorporación del funcionario y registrar auditoría
 */
export function mostrarModalEliminarPersonal(data, docId, codigoDEA) {
    let modoDespliegue = 'TOTAL';
    try {
        const sessionConfig = sessionStorage.getItem('sgh_despliegue_config');
        if (sessionConfig) {
            const parsed = JSON.parse(sessionConfig);
            if (parsed && parsed.modo_operacion) modoDespliegue = parsed.modo_operacion;
        }
    } catch(e) {}

    const rolUsuario = window.sgh_user_data?.rol;
    const esDirector = rolUsuario === 'plaadmin';
    const permiteEliminar = (modoDespliegue === 'TOTAL' || modoDespliegue === 'PERSONAL_COMPLETO' || modoDespliegue === 'SOLO_EDITAR_PERSONAL' || modoDespliegue === 'SOLO_EDITAR_PERSONAL_Y_MATRICULA');

    if (esDirector && !permiteEliminar) {
        if (window.showAlert) {
            window.showAlert("Operación No Permitida", "El modo de despliegue actual no permite desincorporar personal.", "warning");
        }
        return;
    }

    const cedula = data['cedula-identidad'] || data.cedula || '';
    const nombre = (data['nombre-apellido'] || data['apellidos-nombres'] || data.nombre || data.nombres || '').toUpperCase();
    const cargo = data.cargo || 'N/A';

    const modalExistente = document.getElementById('modal-eliminar-personal');
    if (modalExistente) modalExistente.remove();

    const overlay = document.createElement('div');
    overlay.id = 'modal-eliminar-personal';
    overlay.style.cssText = 'position: fixed; inset: 0; background: rgba(15, 23, 42, 0.7); z-index: 99999 !important; display: flex; align-items: center; justify-content: center; backdrop-filter: blur(4px); padding: 20px;';

    overlay.innerHTML = `
        <div style="background: white; border-radius: 16px; max-width: 520px; width: 100%; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25); overflow: hidden; animation: fadeIn 0.25s ease;">
            <div style="background: #fef2f2; border-bottom: 1px solid #fee2e2; padding: 20px 24px; display: flex; align-items: center; gap: 14px;">
                <div style="width: 44px; height: 44px; border-radius: 50%; background: #fee2e2; color: #dc2626; display: flex; align-items: center; justify-content: center; font-size: 1.4rem; flex-shrink: 0;">
                    🗑️
                </div>
                <div>
                    <h3 style="margin: 0; color: #991b1b; font-size: 1.15rem; font-weight: 700;">Desincorporar Funcionario</h3>
                    <p style="margin: 4px 0 0; color: #b91c1c; font-size: 0.85rem;">Esta acción eliminará al funcionario de la plantilla activa.</p>
                </div>
            </div>

            <div style="padding: 24px;">
                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; margin-bottom: 20px;">
                    <div style="font-size: 0.95rem; font-weight: 700; color: #1e293b;">${nombre}</div>
                    <div style="font-size: 0.85rem; color: #64748b; margin-top: 2px;">C.I.: <strong>${cedula}</strong> &nbsp;|&nbsp; Cargo: <strong>${cargo}</strong></div>
                </div>

                <div style="margin-bottom: 16px;">
                    <label style="display: block; font-weight: 600; color: #334155; font-size: 0.88rem; margin-bottom: 6px;">
                        Motivo de Desincorporación <span style="color: #dc2626;">*</span>
                    </label>
                    <select id="sel-motivo-desincorporacion" class="form-input" style="cursor: pointer;">
                        <option value="">— Seleccione el motivo —</option>
                        <option value="RENUNCIA">RENUNCIA</option>
                        <option value="TRASLADO A OTRO PLANTEL">TRASLADO A OTRO PLANTEL</option>
                        <option value="TRASLADO INTERZONAL">TRASLADO INTERZONAL</option>
                        <option value="JUBILACION">JUBILACIÓN</option>
                        <option value="ABANDONO DE CARGO">ABANDONO DE CARGO</option>
                        <option value="DEFUNCION">DEFUNCIÓN</option>
                        <option value="ERROR DE REGISTRO / DUPLICADO">ERROR DE REGISTRO / DUPLICADO</option>
                        <option value="COMISION DE SERVICIO">COMISIÓN DE SERVICIO</option>
                        <option value="INCAPACIDAD TOTAL">INCAPACIDAD TOTAL</option>
                        <option value="OTRO">OTRO</option>
                    </select>
                </div>

                <div style="margin-bottom: 20px;">
                    <label id="lbl-obs-desincorporacion" style="display: block; font-weight: 600; color: #334155; font-size: 0.88rem; margin-bottom: 6px;">
                        Observaciones / Justificación <span id="badge-obs-req" style="color: #64748b; font-size: 0.82rem; font-weight: normal;">(Opcional)</span>
                    </label>
                    <textarea id="txt-obs-desincorporacion" class="form-input" rows="2" placeholder="Detalles de la resolución, número de oficio, etc. (Opcional)"></textarea>
                </div>

                <div style="display: flex; justify-content: flex-end; gap: 12px;">
                    <button type="button" id="btn-cancelar-desincorporacion" style="width: auto !important; margin: 0 !important; background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; padding: 10px 22px; border-radius: 8px; font-weight: 600; font-size: 0.9rem; cursor: pointer; box-shadow: none !important;">
                        Cancelar
                    </button>
                    <button type="button" id="btn-confirmar-desincorporacion" style="width: auto !important; margin: 0 !important; background: #dc2626; color: white; border: none; padding: 10px 22px; border-radius: 8px; font-weight: 600; font-size: 0.9rem; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; box-shadow: 0 2px 8px rgba(220, 38, 38, 0.3) !important;">
                        Confirmar Eliminación
                    </button>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    const btnCancel = overlay.querySelector('#btn-cancelar-desincorporacion');
    const btnConfirm = overlay.querySelector('#btn-confirmar-desincorporacion');
    const selMotivo = overlay.querySelector('#sel-motivo-desincorporacion');
    const txtObs = overlay.querySelector('#txt-obs-desincorporacion');
    const lblObs = overlay.querySelector('#lbl-obs-desincorporacion');

    selMotivo.onchange = () => {
        selMotivo.style.borderColor = '#cbd5e1';
        const esTr = (selMotivo.value || '').includes('TRASLADO');
        if (esTr) {
            lblObs.innerHTML = `Observaciones / Causa del Traslado <span style="color: #dc2626; font-weight: 700;">* (Obligatorio)</span>`;
            txtObs.placeholder = "Especifique obligatoriamente por qué sucede el traslado, oficio o plantel destino...";
            txtObs.style.borderColor = '#93c5fd';
            txtObs.focus();
        } else {
            lblObs.innerHTML = `Observaciones / Justificación <span style="color: #64748b; font-size: 0.82rem; font-weight: normal;">(Opcional)</span>`;
            txtObs.placeholder = "Detalles de la resolución, número de oficio, etc. (Opcional)";
            txtObs.style.borderColor = '#cbd5e1';
        }
    };

    txtObs.oninput = () => {
        txtObs.style.borderColor = '#cbd5e1';
    };

    btnCancel.onclick = () => overlay.remove();

    btnConfirm.onclick = async () => {
        const motivo = selMotivo.value;
        if (!motivo) {
            selMotivo.style.borderColor = '#dc2626';
            selMotivo.focus();
            showToast("Por favor, seleccione el motivo de desincorporación.", "warning");
            return;
        }

        const esTraslado = motivo.includes("TRASLADO");
        const obsTexto = txtObs.value.trim();

        if (esTraslado && !obsTexto) {
            txtObs.style.borderColor = '#dc2626';
            txtObs.focus();
            showToast("Es obligatorio indicar en las observaciones el motivo o justificación del traslado.", "warning");
            return;
        }

        btnConfirm.disabled = true;
        btnConfirm.textContent = "Procesando...";

        try {
            // 1. Guardar en auditoría histórica (personal_eliminado)
            const auditoriaId = `${codigoDEA}_${cedula}_${Date.now()}`;
            const auditoriaData = {
                cedula: cedula,
                nombre: nombre,
                cargo: cargo,
                codigoRAC: data['codigo-rac'] || data['codigo-cargo'] || '',
                tipo_personal: data['tipo-personal'] || '',
                codigoDEA: codigoDEA,
                motivo_eliminacion: motivo,
                observaciones_motivo: txtObs.value.trim(),
                fecha_eliminacion: new Date().toISOString(),
                usuario_responsable: window.sgh_user_data?.email || 'DIRECTOR_PLANTEL',
                datos_historicos_completos: data
            };

            await setDoc(doc(db, "personal_eliminado", auditoriaId), auditoriaData);

            // 1.1 Si el motivo es TRASLADO, generar Ficha Viajera en personal_traslados
            const esTraslado = motivo.includes("TRASLADO");
            if (esTraslado) {
                const fichaViajera = {
                    cedula: cedula,
                    nombre: nombre,
                    cargo: cargo,
                    codigoRAC: data['codigo-rac'] || data['codigo-cargo'] || '',
                    tipo_personal: data['tipo-personal'] || '',
                    plantel_origen_dea: codigoDEA,
                    fecha_traslado: new Date().toISOString(),
                    usuario_origen: window.sgh_user_data?.email || 'DIRECTOR_PLANTEL',
                    motivo_traslado: motivo,
                    observaciones_traslado: txtObs.value.trim(),
                    datos_funcionario: data
                };
                await setDoc(doc(db, "personal_traslados", cedula), fichaViajera);
            } else {
                try {
                    await deleteDoc(doc(db, "personal_traslados", cedula));
                } catch (e) { }
            }

            // 2. Eliminar de cargos_personal
            await deleteDoc(doc(db, "cargos_personal", docId));

            // 3. Actualizar resumen y sello de solvencia en el documento del plantel (0 lecturas/escrituras extra)
            if (codigoDEA) {
                try {
                    const pRef = doc(db, 'planteles', codigoDEA);
                    const pSnap = await getDoc(pRef);
                    if (pSnap.exists()) {
                        const pData = pSnap.data();
                        const nuevoResumen = (pData.personal_resumen || []).filter(item => item.cedula !== cedula);
                        const updatePayload = { personal_resumen: nuevoResumen };
                        const deaUp = String(codigoDEA).trim().toUpperCase();
                        if (window._personalPlantelLoadedDEA === deaUp && Array.isArray(window._personalPlantelData)) {
                            const listaRestante = window._personalPlantelData.filter(emp => {
                                const cEmp = String(emp?.['cedula-identidad'] || emp?.cedula || '').trim();
                                return emp?._docId !== docId && cEmp !== String(cedula || '').trim();
                            });
                            updatePayload.solvencia_resumen = calcularSelloSolvenciaPlantel(listaRestante, deaUp, pData);
                        } else {
                            window._pendienteEstamparSolvenciaDEA = deaUp;
                        }
                        await updateDoc(pRef, updatePayload);
                    }
                } catch (e) {
                    console.warn("Aviso actualizando personal_resumen tras desincorporación:", e);
                }
            }

            overlay.remove();
            if (esTraslado) {
                showToast("Funcionario desincorporado. Se ha generado exitosamente la Ficha Viajera para su recepción en el nuevo plantel.", "success");
            } else {
                showToast("Funcionario desincorporado y registrado en auditoría exitosamente.", "success");
            }

            if (window._docIdEnEdicion === docId) {
                limpiarFormularioPersonal();
            }

            cargarPersonalExistente(codigoDEA);

        } catch (err) {
            console.error("Error al desincorporar funcionario:", err);
            btnConfirm.disabled = false;
            btnConfirm.textContent = "Confirmar Eliminación";
            showToast("Error al desincorporar: " + err.message, "error");
        }
    };
}


/**
 * Valida todos los campos requeridos del formulario de personal.
 * Aplica idénticamente tanto al GUARDAR un nuevo empleado como al ACTUALIZAR uno existente.
 * Campos NO requeridos: Teléfono Habitación, Teléfono Oficina, Tipo de Enfermedad, Medicamento y Ubicación Administrativa.
 */
export function validarFormularioPersonal() {
    // Restablecer estilos de error previos
    document.querySelectorAll('#form-personal-inline .form-input').forEach(el => {
        el.style.borderColor = '';
    });

    const contCargoPlantaEl = document.getElementById('container-cargo-planta');
    const esPlantaVal = window.sgh_user_data?.rol === 'plantadmin'
        || window.currentPlantelInfo?.es_planta
        || window.currentPlantelInfo?.denominacion === 'SEDE ADMINISTRATIVA'
        || String(obtenerDEAActualWizard()).startsWith('0012')
        || (contCargoPlantaEl && window.getComputedStyle(contCargoPlantaEl).display !== 'none');

    const pertEstMunVal = (document.getElementById('wp-pertenece-estructura-municipal')?.value || 'NO').toUpperCase();
    const requiereCargoEstMun = (window.sgh_user_data?.rol === 'plaadmin' && !esPlantaVal) && pertEstMunVal === 'SI';

    const campos = [
        // 1. Datos Personales
        { id: 'wp-nacionalidad', nombre: 'Nacionalidad' },
        { id: 'wp-cedula', nombre: 'Cédula de Identidad' },
        { id: 'wp-nombres', nombre: 'Nombres y Apellidos' },
        { id: 'wp-lugar-nacimiento', nombre: 'Lugar de Nacimiento' },
        { id: 'wp-nacimiento', nombre: 'Fecha de Nacimiento' },
        { id: 'wp-genero', nombre: 'Género' },
        { id: 'wp-prefijo-cel', nombre: 'Prefijo Celular' },
        { id: 'wp-tel-celular', nombre: 'Número Celular' },
        { id: 'wp-correo', nombre: 'Correo Electrónico' },
        { id: 'wp-estado-civil', nombre: 'Estado Civil' },
        { id: 'wp-instruccion', nombre: 'Nivel de Instrucción' },
        { id: 'wp-profesion', nombre: 'Profesión' },
        { id: 'wp-direccion', nombre: 'Dirección Completa' },

        // 2. Datos Laborales
        // wp-ubicacion-administrativa es opcional
        { id: 'wp-tipo-personal', nombre: 'Tipo de Personal' },
        { id: 'wp-dependencia', nombre: 'Dependencia' },
        { id: 'wp-cargo', nombre: 'Cargo' },
        ...(esPlantaVal ? [{ id: 'wp-cargo-planta', nombre: 'Cargo / Nivel en Planta' }] : []),
        ...(requiereCargoEstMun ? [{ id: 'wp-cargo-estructura-municipal', nombre: 'Cargo en Estructura Municipal' }] : []),
        { id: 'wp-titular', nombre: 'Condición de Titular' },
        // Horas se validan condicionalmente según tipo de personal
        { id: 'wp-fecha-ingreso', nombre: 'Fecha de Ingreso' },
        { id: 'wp-turnos-atiende', nombre: 'Turnos que Atiende' },
        { id: 'wp-atiende-matricula', nombre: '¿Atiende Matrícula?' },

        // 3. Situación Laboral
        { id: 'wp-situacion-laboral', nombre: 'Situación Laboral' },
        { id: 'wp-observaciones', nombre: 'Observaciones' },

        // 4. Bienestar Social
        { id: 'wp-talla-camisa', nombre: 'Talla de Camisa' },
        { id: 'wp-talla-pantalon', nombre: 'Talla de Pantalón' },
        { id: 'wp-talla-zapato', nombre: 'Talla de Zapato' },
        { id: 'wp-actividad-deportiva', nombre: 'Actividad Deportiva' },
        { id: 'wp-actividad-cultural', nombre: 'Actividad Cultural' },
        { id: 'wp-tipo-vivienda', nombre: 'Tipo de Vivienda' },
        { id: 'wp-condicion-vivienda', nombre: 'Condición de Vivienda' },
        { id: 'wp-tipo-material', nombre: 'Tipo de Material' },
        { id: 'wp-discapacidad', nombre: 'Posee Discapacidad' },

        // 5. Punto y Círculo
        { id: 'wp-ubch', nombre: 'UBCH' },
        { id: 'wp-circuito-comunal', nombre: 'Circuito Comunal' },
        { id: 'wp-centro-votacion', nombre: 'Centro de Votación' }
    ];

    // Validaciones condicionales dinámicas
    const tipo = (document.getElementById('wp-tipo-personal')?.value || '').toUpperCase();
    const dep = (document.getElementById('wp-dependencia')?.value || '').toUpperCase();
    const atiendeMat = (document.getElementById('wp-atiende-matricula')?.value || 'NO').toUpperCase();

    if (tipo === 'OBRERO' && dep === 'NACIONAL') {
        campos.push({ id: 'wp-subcategoria', nombre: 'Rango de Obrero' });
    }

    // Si atiende matrícula (sea docente, administrativo u obrero), se audita el bloque pedagógico
    if (atiendeMat === 'SI') {
        sincronizarEspecialidadDesdePanelRac();
        campos.push({ id: 'wp-nivel-modalidad', nombre: 'Nivel / Modalidad' });
        const etapaActivaVal = obtenerEtapaPedagogicaActivaRac();
        if (etapaActivaVal === 'INICIAL_PRIMARIA') {
            campos.push({ id: 'wp-especialidad-imparte', nombre: 'Especialidad Imparte' });
        }
        campos.push({ id: 'wp-horas-recibo', nombre: 'Horas según Recibo de Pago' });
        campos.push({ id: 'wp-horas-academicas', nombre: 'Horas Académicas' });
    } else {
        // Para personal administrativo, obrero o docente en comisión sin aula: wp-horas-administrativas es opcional
    }

    // Revisión secuencial de cada campo
    for (const c of campos) {
        if (c.id === 'wp-cargo') {
            const valCargo = getCargoWizardValue();
            const targetEl = (dep === 'NACIONAL') ? document.getElementById('wp-cargo') : document.getElementById('wp-cargo-libre');
            if (!valCargo) {
                if (targetEl) {
                    targetEl.style.borderColor = '#dc2626';
                    targetEl.focus();
                    targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
                showToast(`Por favor, complete el campo requerido: ${c.nombre}`, "warning");
                return false;
            }
            if (targetEl) targetEl.style.borderColor = '';
            continue;
        }

        const el = document.getElementById(c.id);
        if (!el) continue;
        const val = (el.value !== undefined && el.value !== null) ? String(el.value).trim() : '';

        if (!val) {
            el.style.borderColor = '#dc2626';
            el.focus();
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            showToast(`Por favor, complete el campo requerido: ${c.nombre}`, "warning");
            return false;
        }

        // Validación de celular: mínimo 7 dígitos
        if (c.id === 'wp-tel-celular' && val.length < 7) {
            el.style.borderColor = '#dc2626';
            el.focus();
            showToast('El número de teléfono celular debe tener al menos 7 dígitos.', 'warning');
            return false;
        }

        // Validación de formato de correo
        if (c.id === 'wp-correo' && !val.includes('@')) {
            el.style.borderColor = '#dc2626';
            el.focus();
            showToast('Por favor, ingrese un correo electrónico válido.', 'warning');
            return false;
        }
    }

    // Validación numérica estricta de Carga vs Recibo de Pago (MPPE)
    const hRecibo = parseFloat(document.getElementById('wp-horas-recibo')?.value) || 0;
    const hAcad = parseFloat(document.getElementById('wp-horas-academicas')?.value) || 0;
    const hAdmin = parseFloat(document.getElementById('wp-horas-administrativas')?.value) || 0;

    if (hRecibo <= 0) {
        const elR = document.getElementById('wp-horas-recibo');
        if (elR) { elR.style.borderColor = '#dc2626'; elR.focus(); }
        showToast('Por favor, indique las Horas según Recibo de Pago (debe ser mayor a 0).', "warning");
        return false;
    }

    if (atiendeMat === 'SI') {
        if (hAcad <= 0) {
            const elA = document.getElementById('wp-horas-academicas');
            if (elA) { elA.style.borderColor = '#dc2626'; elA.focus(); }
            showToast('Por favor, indique las Horas Académicas en este Plantel (debe ser mayor a 0).', "warning");
            return false;
        }
        const totalAsig = parseFloat((hAcad + hAdmin).toFixed(2));
        if (totalAsig > (hRecibo + 0.01)) {
            const elA = document.getElementById('wp-horas-academicas');
            if (elA) { elA.style.borderColor = '#dc2626'; elA.focus(); }
            showToast(`La suma de Horas Académicas (${hAcad} hrs) y Administrativas (${hAdmin} hrs) en este plantel no puede exceder las Horas según Recibo (${hRecibo} hrs).`, "warning");
            return false;
        }
        if (!validarDetallePedagogicoRacUI()) {
            return false;
        }
    } else {
        // Horas Administrativas es opcional
        if (hAdmin > 0 && hRecibo > 0 && hAdmin > (hRecibo + 0.01)) {
            const elAdmin = document.getElementById('wp-horas-administrativas');
            if (elAdmin) { elAdmin.style.borderColor = '#dc2626'; elAdmin.focus(); }
            showToast(`Las Horas Administrativas (${hAdmin} hrs) no pueden superar las Horas según Recibo (${hRecibo} hrs).`, "warning");
            return false;
        }
    }

    return true;
}

export async function guardarPersonalInline() {
    if (!validarFormularioPersonal()) {
        return;
    }

    const cedula = document.getElementById('wp-cedula')?.value || '';
    const nombres = document.getElementById('wp-nombres')?.value || '';
    const tipoPersonal = (document.getElementById('wp-tipo-personal')?.value || '').toUpperCase();

    // --- Validación Local de Coherencia de Recibo (Captura Silenciosa sin Bloqueos Cruzados) ---
    const resHoras = await verificarTopeHorasDocente(true);
    if (resHoras && resHoras.excede) {
        await showAlert(
            "⛔ Validación de Carga Horaria Local",
            `<div style="text-align: left; font-size: 0.92rem; line-height: 1.5;">
                <p style="margin: 0 0 10px; color: #1e293b;">
                    Verifique la coherencia de las horas declaradas para <strong>${nombres || 'FUNCIONARIO'}</strong> (C.I. ${cedula}) en este plantel:
                </p>
                <div style="background: #fef2f2; border-left: 4px solid #ef4444; padding: 12px; margin: 10px 0; color: #991b1b; font-size: 0.88rem; border-radius: 4px;">
                    ${resHoras.mensajeError}
                </div>
                <div style="margin-top: 12px; padding: 10px 12px; background: #fff7ed; border: 1px solid #ffedd5; color: #9a3412; font-size: 0.84rem; border-radius: 6px;">
                    📌 <strong>Instrucción:</strong> Ajuste las Horas según Recibo de Pago y las Horas asignadas en este plantel para guardar el registro.
                </div>
            </div>`,
            "danger"
        );

        const btn = document.getElementById('btn-guardar-empleado-inline');
        if (btn) {
            btn.disabled = false;
            btn.textContent = window._esTraslado ? "INCORPORAR AL PLANTEL" : (window._docIdEnEdicion ? "ACTUALIZAR EMPLEADO" : "Guardar Empleado");
        }
        const inpTarget = (resHoras.motivoBloqueo === 'RECIBO_SUPERA_TOPE')
            ? document.getElementById('wp-horas-recibo')
            : document.getElementById('wp-horas-academicas');
        if (inpTarget) {
            inpTarget.focus();
            inpTarget.style.borderColor = '#dc2626';
            inpTarget.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return;
    }

    const telHabNum = document.getElementById('wp-tel-habitacion')?.value || '';
    const telHabPref = document.getElementById('wp-prefijo-hab')?.value || '';
    const telHabCompleto = telHabNum ? (telHabPref + telHabNum) : '';

    const telCelNum = document.getElementById('wp-tel-celular')?.value || '';
    const telCelPref = document.getElementById('wp-prefijo-cel')?.value || '';
    const telCelCompleto = telCelNum ? (telCelPref + telCelNum) : '';

    const telOfiNum = document.getElementById('wp-tel-oficina')?.value || '';
    const telOfiPref = document.getElementById('wp-prefijo-ofi')?.value || '';
    const telOfiCompleto = telOfiNum ? (telOfiPref + telOfiNum) : '';

    const empleadoActual = {
        cedula: cedula,
        nombres: nombres,
        'nombre-apellido': nombres,
        nacionalidad: document.getElementById('wp-nacionalidad')?.value || '',
        'lugar-nacimiento': document.getElementById('wp-lugar-nacimiento')?.value || '',
        'fecha-nacimiento': document.getElementById('wp-nacimiento')?.value || '',
        edad: parseInt(document.getElementById('wp-edad')?.value) || 0,
        genero: document.getElementById('wp-genero')?.value || '',
        'tel-habitacion': telHabCompleto,
        'tel-celular': telCelCompleto,
        'tel-oficina': telOfiCompleto,
        correo: document.getElementById('wp-correo')?.value || '',
        'estado-civil': document.getElementById('wp-estado-civil')?.value || '',
        direccion: document.getElementById('wp-direccion')?.value || '',
        instruccion: document.getElementById('wp-instruccion')?.value || '',
        'nivel-instruccion': document.getElementById('wp-instruccion')?.value || '',
        profesion: document.getElementById('wp-profesion')?.value || '',

        'ubicacion-administrativa': document.getElementById('wp-ubicacion-administrativa')?.value || '',
        oficina: document.getElementById('wp-oficina')?.value?.trim().toUpperCase() || '',
        dependencia: (() => {
            const val = document.getElementById('wp-dependencia')?.value || '';
            if (val) return val;
            let infoP = window.currentPlantelInfo || {};
            if (!infoP.dependencia) {
                const stP = localStorage.getItem('plantelSeleccionado');
                if (stP) { try { infoP = { ...infoP, ...JSON.parse(stP) }; } catch (e) { } }
            }
            const pDep = (infoP.dependencia || document.getElementById('inp-dependencia-plantel')?.value || '').trim().toUpperCase();
            if (pDep.includes('AUTONOM')) return 'AUTONOMA';
            if (pDep.includes('SUBVENCION')) return 'SUBVENCIONADA';
            if (pDep.includes('PRIVAD')) return 'PRIVADA';
            if (pDep.includes('MUNICIPAL')) return 'MUNICIPAL';
            if (pDep.includes('ESTADAL')) return 'ESTADAL';
            return 'NACIONAL';
        })(),
        'tipo-personal': document.getElementById('wp-tipo-personal')?.value || '',
        subcategoria: (() => {
            const depVal = (document.getElementById('wp-dependencia')?.value || '').toUpperCase();
            if (depVal !== 'NACIONAL') return '';
            const rEl = document.getElementById('wp-subcategoria');
            if (!rEl || !rEl.value) return '';
            return rEl.options[rEl.selectedIndex]?.text || rEl.value;
        })(),
        cargo: getCargoWizardValue(),
        'codigo-cargo': getCodigoCargoWizardValue(),
        'codigo-rac': getCodigoCargoWizardValue(),
        'cargo-planta': document.getElementById('wp-cargo-planta')?.value || '',
        'pertenece-estructura-municipal': (document.getElementById('wp-pertenece-estructura-municipal')?.value || 'NO').toUpperCase() === 'SI' ? 'SI' : 'NO',
        'cargo-estructura-municipal': (document.getElementById('wp-pertenece-estructura-municipal')?.value || 'NO').toUpperCase() === 'SI' ? (document.getElementById('wp-cargo-estructura-municipal')?.value || '') : '',
        titular: document.getElementById('wp-titular')?.value || '',
        'horas-recibo': parseFloat(document.getElementById('wp-horas-recibo')?.value) || 0,
        'horas-academicas': parseFloat(document.getElementById('wp-horas-academicas')?.value) || 0,
        'horas-por-programar': parseFloat(String(document.getElementById('wp-horas-por-programar')?.value || '').replace(/[^0-9.]/g, '')) || 0,
        'horas-administrativas': parseFloat(document.getElementById('wp-horas-administrativas')?.value) || 0,
        'fecha-ingreso': document.getElementById('wp-fecha-ingreso')?.value || '',
        antiguedad: parseInt(document.getElementById('wp-antiguedad')?.value) || 0,
        'turnos-atiende': document.getElementById('wp-turnos-atiende')?.value || '',
        'atiende-matricula': document.getElementById('wp-atiende-matricula')?.value || '',
        'nivel-modalidad': document.getElementById('wp-nivel-modalidad')?.value || '',
        ...extraerPayloadPedagogicoRac(),
        'especialidad-imparte': document.getElementById('wp-especialidad-imparte')?.value?.trim().toUpperCase() || '',

        'situacion-laboral': document.getElementById('wp-situacion-laboral')?.value || '',
        'descripcion-situacion': document.getElementById('wp-descripcion-situacion')?.value || '',
        observaciones: document.getElementById('wp-observaciones')?.value?.trim() || '',

        'talla-camisa': document.getElementById('wp-talla-camisa')?.value || '',
        'talla-pantalon': document.getElementById('wp-talla-pantalon')?.value || '',
        'talla-zapato': document.getElementById('wp-talla-zapato')?.value || '',
        'actividad-deportiva': document.getElementById('wp-actividad-deportiva')?.value || '',
        'actividad-cultural': document.getElementById('wp-actividad-cultural')?.value || '',
        'tipo-vivienda': document.getElementById('wp-tipo-vivienda')?.value || '',
        'condicion-vivienda': document.getElementById('wp-condicion-vivienda')?.value || '',
        'tipo-material': document.getElementById('wp-tipo-material')?.value || '',
        'tipo-enfermedad': document.getElementById('wp-tipo-enfermedad')?.value || '',
        medicamento: document.getElementById('wp-medicamento')?.value || '',
        discapacidad: document.getElementById('wp-discapacidad')?.value || '',

        ubch: document.getElementById('wp-ubch')?.value || '',
        'circuito-comunal': document.getElementById('wp-circuito-comunal')?.value || '',
        'centro-votacion': document.getElementById('wp-centro-votacion')?.value || ''
    };

    let dea = window.currentPlantelDEA || '';
    if (!dea && window.sgh_user_data && window.sgh_user_data.jerarquia) {
        dea = window.sgh_user_data.jerarquia.plantel_codigo;
    }
    if (!dea) {
        const stPlantel = localStorage.getItem('plantelSeleccionado');
        if (stPlantel) {
            try { dea = JSON.parse(stPlantel).codigoDEA; } catch (e) { }
        }
    }

    // Sincronizar datos recurrentes institucionales para simetría 100%
    let infoPlantel = window.currentPlantelInfo || {};
    if (!infoPlantel.municipio) {
        const stPlantel = localStorage.getItem('plantelSeleccionado');
        if (stPlantel) {
            try { infoPlantel = { ...infoPlantel, ...JSON.parse(stPlantel) }; } catch (e) { }
        }
    }
    const valDOM = (id) => document.getElementById(id)?.value?.trim() || '';
    const escuelaNom = valDOM('inp-nombre-nominal') || infoPlantel['nombre-plantel']?.nominal || infoPlantel.denominacion || valDOM('inp-nombre-plantel') || empleadoActual.plantel || empleadoActual['ubicacion-fisica'] || '';
    const escuelaMun = valDOM('inp-municipio') || infoPlantel.municipio || empleadoActual.municipio || '';
    const escuelaPar = valDOM('inp-parroquia') || infoPlantel.parroquia || empleadoActual.parroquia || '';

    const payload = {
        ...empleadoActual,
        codigoDEA: dea,
        ultima_actualizacion: new Date().toISOString()
    };
    delete payload['codigo-plantel'];
    delete payload.codigoPlantel;

    if (escuelaNom) {
        payload.plantel = escuelaNom;
        payload['ubicacion-fisica'] = escuelaNom;
    }
    if (escuelaMun) {
        payload.municipio = escuelaMun;
    }
    if (escuelaPar) {
        payload.parroquia = escuelaPar;
    }

    const isEditing = !!window._docIdEnEdicion;
    const isTraslado = !!window._esTraslado;
    const oldCedula = String(window._cedulaOriginalEnEdicion || '').trim();
    const newCedula = String(payload.cedula || '').trim();
    const cedulaCambio = isEditing && oldCedula && newCedula && (newCedula !== oldCedula);

    // 🔒 REGLA DE ORO INSTITUCIONAL Y MODO COACCIÓN:
    // Los directores (plaadmin) pueden registrar nuevo personal si el modo de despliegue lo autoriza
    // (TOTAL, PERSONAL_COMPLETO, SOLO_AGREGAR_PERSONAL) o si es traslado oficial.
    const rolUsuario = window.sgh_user_data?.rol;
    const esDirector = rolUsuario === 'plaadmin';

    let modoDespliegue = 'TOTAL';
    try {
        const sessionConfig = sessionStorage.getItem('sgh_despliegue_config');
        if (sessionConfig) {
            const parsed = JSON.parse(sessionConfig);
            if (parsed && parsed.modo_operacion) {
                modoDespliegue = parsed.modo_operacion;
            }
        }
    } catch (e) {
        console.warn("Aviso leyendo modo_operacion en guardarEmpleado:", e);
    }

    const permiteNuevo = (modoDespliegue === 'TOTAL' || modoDespliegue === 'PERSONAL_COMPLETO' || modoDespliegue === 'SOLO_AGREGAR_PERSONAL');
    const permiteEditar = (modoDespliegue === 'TOTAL' || modoDespliegue === 'PERSONAL_COMPLETO' || modoDespliegue === 'SOLO_EDITAR_PERSONAL' || modoDespliegue === 'SOLO_EDITAR_PERSONAL_Y_MATRICULA');

    if (esDirector && !isEditing && !isTraslado && !permiteNuevo) {
        if (window.showAlert) {
            await window.showAlert("Operación No Permitida", "El modo de despliegue actual no autoriza el registro de nuevo personal libremente. Solo puede actualizar personal existente o incorporar traslados oficiales.", "danger");
        }
        limpiarFormularioPersonal();
        return;
    }

    if (esDirector && isEditing && !permiteEditar) {
        if (window.showAlert) {
            await window.showAlert("Operación No Permitida", "El modo de despliegue actual no permite modificar personal existente.", "danger");
        }
        limpiarFormularioPersonal();
        return;
    }

    // 🔒 PREVENCIÓN DE CONFLICTO: Si se corrige la cédula, validar que no colisione con otro trabajador en el mismo plantel
    if (cedulaCambio && dea) {
        const targetDocKey = `${dea}_${newCedula}`;
        try {
            const checkSnap = await getDoc(doc(db, "cargos_personal", targetDocKey));
            if (checkSnap.exists()) {
                if (window.showAlert) {
                    await window.showAlert("Cédula en Conflicto", `Ya existe un funcionario registrado en este plantel con la cédula ${newCedula}. Verifique el número antes de guardar para evitar sobrescribir a otro trabajador.`, "warning");
                }
                const btn = document.getElementById('btn-guardar-empleado-inline');
                if (btn) {
                    btn.disabled = false;
                    btn.textContent = isTraslado ? "INCORPORAR AL PLANTEL" : "ACTUALIZAR EMPLEADO";
                }
                return;
            }
        } catch (eCheck) {
            console.warn("Aviso verificando existencia de cédula:", eCheck);
        }
    }

    const puedeContinuarCedula = await verificarCedulaEnOtroPlantel(newCedula || payload.cedula, 'submit');
    if (!puedeContinuarCedula) {
        return;
    }

    // Si se está actualizando o incorporando por traslado, limpiar el campo de búsqueda de inmediato
    if (isEditing || isTraslado) {
        const searchInput = document.getElementById('buscador-personal');
        if (searchInput) {
            searchInput.value = '';
            searchInput.dispatchEvent(new Event('input'));
        }
    }
    const btn = document.getElementById('btn-guardar-empleado-inline');
    if (btn) {
        btn.disabled = true;
        btn.textContent = isTraslado ? "Incorporando..." : (isEditing ? "Actualizando..." : "Guardando...");
    }

    try {
        // 🔒 Simetría Universal: Todo registro de funcionario se guarda bajo {DEA}_{Cédula}
        const canonicalDocId = dea ? `${dea}_${newCedula || payload.cedula}` : (newCedula || payload.cedula);
        const docId = canonicalDocId;

        const ref = doc(db, "cargos_personal", docId);
        await setDoc(ref, payload, { merge: true });

        // Si el documento previo tenía un ID diferente (ej. ID de solo cédula legado o cambio de cédula), eliminarlo para mantener simetría
        if (window._docIdEnEdicion && window._docIdEnEdicion !== docId) {
            try {
                await deleteDoc(doc(db, "cargos_personal", window._docIdEnEdicion));
                console.log(`[SGH-Simetría] Documento previo asimétrico ${window._docIdEnEdicion} migrado y depurado a ${docId}.`);
            } catch (eDelOld) {
                console.warn("Aviso eliminando registro previo asimétrico:", eDelOld);
            }
        }

        // Si era un traslado, eliminar la ficha viajera de personal_traslados y registrar en auditoría de traslados
        if (isTraslado) {
            try {
                await deleteDoc(doc(db, "personal_traslados", payload.cedula));
                const logId = `${dea}_${payload.cedula}_${Date.now()}`;
                await setDoc(doc(db, "personal_traslados_log", logId), {
                    cedula: payload.cedula,
                    nombre: payload.nombres,
                    cargo: payload.cargo,
                    codigoRAC: payload['codigo-rac'] || '',
                    plantel_destino_dea: dea,
                    plantel_origen_dea: window._datosTraslado?.plantel_origen_dea || '',
                    fecha_incorporacion: new Date().toISOString(),
                    usuario_responsable: window.sgh_user_data?.email || 'DIRECTOR_PLANTEL'
                });
            } catch (eTraslado) {
                console.warn("Aviso procesando cierre de ficha viajera:", eTraslado);
            }
        }

        // Actualizar resumen y sello de solvencia en el documento del plantel (0 lecturas/escrituras extra)
        if (dea) {
            try {
                const plantelRef = doc(db, "planteles", dea);
                const pSnap = await getDoc(plantelRef);
                if (pSnap.exists()) {
                    const pData = pSnap.data();
                    const resumenLimpio = (pData.personal_resumen || []).filter(item => {
                        const itemCed = String(item.cedula || '').trim();
                        return itemCed !== newCedula && itemCed !== oldCedula;
                    });
                    resumenLimpio.push({
                        cedula: newCedula,
                        nombre: payload.nombres || payload['nombre-apellido'] || '',
                        cargo: payload.cargo || ''
                    });
                    const updatePayload = { personal_resumen: resumenLimpio };
                    const deaUp = String(dea).trim().toUpperCase();
                    if (window._personalPlantelLoadedDEA === deaUp && Array.isArray(window._personalPlantelData)) {
                        let reemplazado = false;
                        const listaActualizada = [];
                        window._personalPlantelData.forEach(emp => {
                            const cEmp = String(emp?.['cedula-identidad'] || emp?.cedula || '').trim();
                            const coincide = (window._docIdEnEdicion && emp?._docId === window._docIdEnEdicion)
                                || emp?._docId === docId
                                || (oldCedula && cEmp === String(oldCedula).trim())
                                || (newCedula && cEmp === String(newCedula).trim());
                            if (coincide) {
                                if (!reemplazado) {
                                    listaActualizada.push({ ...emp, ...payload, _docId: docId });
                                    reemplazado = true;
                                }
                            } else {
                                listaActualizada.push(emp);
                            }
                        });
                        if (!reemplazado) {
                            listaActualizada.push({ ...payload, _docId: docId });
                        }
                        updatePayload.solvencia_resumen = calcularSelloSolvenciaPlantel(listaActualizada, deaUp, pData);
                    } else {
                        window._pendienteEstamparSolvenciaDEA = deaUp;
                    }
                    await updateDoc(plantelRef, updatePayload);
                }
            } catch (e) {
                console.warn("Aviso actualizando personal_resumen en plantel:", e);
            }
        }

        // Invalidar caché de exportación Excel para reflejar cambios pedagógicos al instante
        window._cacheExportPersonal = {};

        const mensajeExito = isTraslado
            ? "¡Funcionario incorporado al plantel exitosamente por traslado!"
            : (cedulaCambio
                ? `¡Empleado actualizado exitosamente! Cédula corregida a ${newCedula}.`
                : (isEditing ? "¡Empleado actualizado exitosamente!" : "¡Empleado registrado exitosamente!"));
        showToast(mensajeExito, "success");
        limpiarFormularioPersonal();
        if (dea) cargarPersonalExistente(dea);

        // Retorno automático a la tabla de personal existente
        const headerOffset = 95;
        const seccionTabla = document.getElementById('seccion-personal-existente');
        if (seccionTabla) {
            setTimeout(() => {
                const elementPosition = seccionTabla.getBoundingClientRect().top;
                const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

                window.scrollTo({
                    top: offsetPosition,
                    behavior: 'smooth'
                });

                const buscador = document.getElementById('buscador-personal');
                if (buscador) {
                    buscador.focus({ preventScroll: true });
                }
            }, 100);
        }

    } catch (error) {
        console.error("Error guardando empleado:", error);
        showAlert("Error", "Ocurrió un error al guardar el empleado: " + error.message, "error");
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = isEditing ? "ACTUALIZAR EMPLEADO" : "Guardar Empleado";
        }
    }
}

async function cargarPersonalExistente(codigoDEA) {
    if (window._requierePaso1) {
        console.warn("🔒 [SGH] Plantel requiere completar Paso 1 (Matrícula) antes de listar personal.");
        const secPersonal = document.getElementById('seccion-personal-existente');
        if (secPersonal) secPersonal.style.setProperty('display', 'none', 'important');
        return;
    }

    const tbody = document.getElementById('tbody-personal-existente');
    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 20px; color: #64748b;">Cargando personal...</td></tr>';

    try {
        const dbInstance = getFirestore();
        const q = query(collection(dbInstance, 'cargos_personal'), where('codigoDEA', '==', codigoDEA));
        const querySnapshot = await getDocs(q);

        tbody.innerHTML = '';

        if (querySnapshot.empty) {
            window._personalPlantelData = [];
            window._personalPlantelLoadedDEA = String(codigoDEA || '').trim().toUpperCase();
            if (window._pendienteEstamparSolvenciaDEA === window._personalPlantelLoadedDEA && codigoDEA) {
                window._pendienteEstamparSolvenciaDEA = null;
                updateDoc(doc(db, 'planteles', codigoDEA), {
                    solvencia_resumen: calcularSelloSolvenciaPlantel([], window._personalPlantelLoadedDEA)
                }).catch(() => {});
            }
            tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 20px; color: #64748b;">No hay personal registrado en este plantel.</td></tr>';
            if (typeof window.actualizarMetricasPizarraUsuario === 'function') {
                window.actualizarMetricasPizarraUsuario();
            }
            return;
        }

        window._personalPlantelData = [];
        window._personalPlantelLoadedDEA = String(codigoDEA || '').trim().toUpperCase();
        querySnapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const docId = docSnap.id;
            window._personalPlantelData.push({ ...data, _docId: docId });

            const cargoRaw = (data.cargo || data['nombre-cargo'] || data['denominacion-cargo'] || data['CARGO'] || '').toString().trim().toUpperCase();
            const cargoPlantaVal = (data['cargo-planta'] || data.cargo_planta || '').toString().trim().toUpperCase();
            const cargoEstMunVal = (data['cargo-estructura-municipal'] || data.cargo_estructura_municipal || '').toString().trim().toUpperCase();
            const codRacVal = (data['codigo-rac'] || data['codigo-cargo'] || '').toString().trim().toUpperCase();
            const sitVal = (data['situacion-laboral'] || data['SITUACION LABORAL'] || 'ACTIVO').toString().trim().toUpperCase();

            // Evaluación de Alto Nivel
            const esAltoNivel = (cargoPlantaVal && cargoPlantaVal !== 'OTROS')
                || ['210LNR', '240LNR', '140LNR', '150LNR'].includes(codRacVal)
                || codRacVal.includes('LNR')
                || /(JEFE|COORDINADOR|DIRECTOR|DIRECTORA|SUPERVISOR|RESPONSABLE|ENCARGADUR|ALTO NIVEL)/.test(cargoRaw);

            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid #e2e8f0';
            const emailFunc = (data['correo'] || data['correo-electronico'] || data.email || data['CORREO ELECTRONICO'] || '').toString().trim().toLowerCase();
            tr.dataset.correo = emailFunc;
            tr.dataset.docId = docId;
            tr.dataset.cedula = data['cedula-identidad'] || data.cedula || '';
            const nomClean = (data['nombre-apellido'] || data['apellidos-nombres'] || data.nombre || data.nombres || 'N/A').toUpperCase();
            tr.dataset.nombre = nomClean;
            tr.dataset.cargo = cargoRaw;
            tr.dataset.cargoPlanta = cargoPlantaVal;
            tr.dataset.codRac = codRacVal;
            tr.dataset.situacion = sitVal;
            tr.dataset.esAltoNivel = esAltoNivel ? 'true' : 'false';

            const tdCed = document.createElement('td');
            tdCed.style.padding = '12px';
            tdCed.style.fontWeight = '600';
            tdCed.style.color = '#334155';
            tdCed.textContent = data['cedula-identidad'] || data.cedula || 'N/A';

            const tdNom = document.createElement('td');
            tdNom.style.padding = '12px';

            const nomDiv = document.createElement('div');
            nomDiv.style.fontWeight = '600';
            nomDiv.style.color = '#0f172a';
            nomDiv.textContent = nomClean;
            tdNom.appendChild(nomDiv);

            const badgesWrap = document.createElement('div');
            badgesWrap.style.cssText = 'display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin-top: 4px;';

            if (cargoRaw) {
                const spCargo = document.createElement('span');
                spCargo.style.cssText = 'font-size: 0.8rem; color: #475569; font-weight: 500;';
                spCargo.textContent = cargoRaw;
                badgesWrap.appendChild(spCargo);
            }

            if (esAltoNivel) {
                const bAlto = document.createElement('span');
                bAlto.style.cssText = 'font-size: 0.72rem; font-weight: 700; display: inline-flex; align-items: center; gap: 3px; padding: 1px 7px; border-radius: 4px; border: 1px solid #c4b5fd; background: #f3e8ff; color: #6b21a8;';
                bAlto.textContent = cargoPlantaVal ? `🏛️ ${cargoPlantaVal}` : '🏛️ ALTO NIVEL';
                badgesWrap.appendChild(bAlto);
            } else if (cargoPlantaVal) {
                const bPlanta = document.createElement('span');
                bPlanta.style.cssText = 'font-size: 0.72rem; font-weight: 600; display: inline-flex; align-items: center; gap: 3px; padding: 1px 7px; border-radius: 4px; border: 1px solid #cbd5e1; background: #f1f5f9; color: #475569;';
                bPlanta.textContent = `🏛️ ${cargoPlantaVal}`;
                badgesWrap.appendChild(bPlanta);
            }

            if (cargoEstMunVal) {
                const bEstMun = document.createElement('span');
                bEstMun.style.cssText = 'font-size: 0.72rem; font-weight: 700; display: inline-flex; align-items: center; gap: 3px; padding: 1px 7px; border-radius: 4px; border: 1px solid #99f6e4; background: #f0fdfa; color: #0f766e;';
                bEstMun.textContent = `🏛️ ${cargoEstMunVal}`;
                badgesWrap.appendChild(bEstMun);
            }

            if (data.oficina) {
                const bOfi = document.createElement('span');
                bOfi.style.cssText = 'font-size: 0.74rem; color: #1e40af; font-weight: 600; display: inline-flex; align-items: center; gap: 3px; background: #eff6ff; padding: 1px 7px; border-radius: 4px; border: 1px solid #bfdbfe;';
                bOfi.textContent = `🏢 ${data.oficina}`;
                badgesWrap.appendChild(bOfi);
            }

            const esPlantaFila = Boolean(
                data.es_planta ||
                String(codigoDEA || '').toUpperCase().startsWith('0012') ||
                window.sgh_user_data?.rol === 'plantadmin' ||
                window.currentPlantelInfo?.es_planta ||
                window.currentPlantelInfo?.denominacion === 'SEDE ADMINISTRATIVA'
            );
            const estadoPedRac = esPlantaFila ? { requiere: false, completo: true, pendiente: false, resumen: '' } : evaluarEstadoPedagogicoRac(data);
            tr.dataset.pendienteRac = estadoPedRac.pendiente ? 'true' : 'false';

            if (estadoPedRac.requiere) {
                const bPed = document.createElement('span');
                if (estadoPedRac.pendiente) {
                    bPed.style.cssText = 'font-size: 0.72rem; font-weight: 700; display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 5px; border: 1px solid #fcd34d; background: #fffbeb; color: #b45309;';
                    bPed.textContent = '⚠️ Detalle pedagógico incompleto';
                    bPed.title = 'Pulse el botón azul Editar para completar Grado, Año o Período y Sección que atiende este docente.';
                } else {
                    bPed.style.cssText = 'font-size: 0.72rem; font-weight: 700; display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 5px; border: 1px solid #a7f3d0; background: #ecfdf5; color: #047857;';
                    bPed.textContent = '✅ Detalle pedagógico completo';
                    if (estadoPedRac.resumen) bPed.title = estadoPedRac.resumen;
                }
                badgesWrap.appendChild(bPed);
            }

            const estadoBienestar = evaluarEstadoBienestarSocial(data);
            tr.dataset.pendienteBienestar = estadoBienestar.pendiente ? 'true' : 'false';
            const bBien = document.createElement('span');
            if (estadoBienestar.pendiente) {
                bBien.style.cssText = 'font-size: 0.72rem; font-weight: 700; display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 5px; border: 1px solid #fdba74; background: #fff7ed; color: #c2410c;';
                bBien.textContent = '⚠️ Datos Bienestar Social incompleto';
                bBien.title = `Falta completar: ${estadoBienestar.faltantes.join(', ')}`;
            } else {
                bBien.style.cssText = 'font-size: 0.72rem; font-weight: 700; display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 5px; border: 1px solid #a7f3d0; background: #ecfdf5; color: #047857;';
                bBien.textContent = '✅ Datos Bienestar Social completo';
                if (estadoBienestar.resumen) bBien.title = estadoBienestar.resumen;
            }
            badgesWrap.appendChild(bBien);

            tdNom.appendChild(badgesWrap);

            const tdTipo = document.createElement('td');
            tdTipo.style.padding = '12px';
            tdTipo.textContent = data['tipo-personal'] || 'N/A';

            const tdSit = document.createElement('td');
            tdSit.style.padding = '12px';
            const esActivo = sitVal.includes('ACTIVO');
            tdSit.innerHTML = `<span style="font-size: 0.78rem; font-weight: 700; padding: 3px 8px; border-radius: 6px; display: inline-block; background: ${esActivo ? '#ecfdf5' : '#fffbeb'}; color: ${esActivo ? '#047857' : '#b45309'}; border: 1px solid ${esActivo ? '#a7f3d0' : '#fde68a'};">${sitVal}</span>`;

            const tdAcc = document.createElement('td');
            tdAcc.style.padding = '12px';
            tdAcc.style.textAlign = 'center';
            tdAcc.style.verticalAlign = 'middle';

            if (window._modoSupervision) {
                tdAcc.innerHTML = `<span style="color: #64748b; font-size: 0.8rem; background: #f1f5f9; padding: 4px 8px; border-radius: 4px; font-weight: 500;">👁️ Solo Lectura</span>`;
            } else {
                const btnEditStyle = "width: 32px; height: 32px; padding: 0; border-radius: 6px; border: 1px solid #bfdbfe; background: #eff6ff; color: #2563eb; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.2s ease; flex-shrink: 0;";
                const btnDelStyle = "width: 32px; height: 32px; padding: 0; border-radius: 6px; border: 1px solid #fecaca; background: #fef2f2; color: #dc2626; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.2s ease; flex-shrink: 0;";

                tdAcc.innerHTML = `
                    <div style="display: flex; flex-direction: row; flex-wrap: nowrap; gap: 8px; justify-content: center; align-items: center; width: 100%;">
                        <button class="btn-editar" style="${btnEditStyle}" onmouseover="this.style.background='#dbeafe';" onmouseout="this.style.background='#eff6ff';" title="Editar datos del funcionario">
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8z"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                        </button>
                        <button class="btn-eliminar" style="${btnDelStyle}" onmouseover="this.style.background='#fee2e2';" onmouseout="this.style.background='#fef2f2';" title="Desincorporar funcionario">
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                        </button>
                    </div>
                `;

                // Conectar eventos click
                const btnEditar = tdAcc.querySelector('.btn-editar');
                if (btnEditar) {
                    btnEditar.onclick = (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        cargarEmpleadoEnFormulario(data, docId);
                    };
                }

                const btnEliminar = tdAcc.querySelector('.btn-eliminar');
                if (btnEliminar) {
                    btnEliminar.onclick = (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        mostrarModalEliminarPersonal(data, docId, codigoDEA);
                    };
                }
            }

            tr.appendChild(tdCed);
            tr.appendChild(tdNom);
            tr.appendChild(tdTipo);
            tr.appendChild(tdSit);
            tr.appendChild(tdAcc);
            tbody.appendChild(tr);
        });

        // Guardar en caché en memoria para Zero-Cost en expedientes y fichas rápidas
        window._cacheStaffSupervision = window._cacheStaffSupervision || {};
        window._cacheStaffSupervision[codigoDEA] = [...window._personalPlantelData];

        if (typeof window.actualizarMetricasPizarraUsuario === 'function') {
            window.actualizarMetricasPizarraUsuario();
        }
        if (typeof window.renderizarSituacionLaboralPersonal === 'function') {
            window.renderizarSituacionLaboralPersonal();
        }
        actualizarBannerProgresoPedagogicoRac(window._personalPlantelData, codigoDEA);
        actualizarBannerProgresoBienestarSocial(window._personalPlantelData);

        if (window._pendienteEstamparSolvenciaDEA === window._personalPlantelLoadedDEA && codigoDEA) {
            window._pendienteEstamparSolvenciaDEA = null;
            updateDoc(doc(db, 'planteles', codigoDEA), {
                solvencia_resumen: calcularSelloSolvenciaPlantel(window._personalPlantelData, window._personalPlantelLoadedDEA)
            }).catch(() => {});
        }

    } catch (error) {
        console.error("Error cargando personal:", error);
        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 20px; color: #ef4444;">Error cargando registros.</td></tr>';
    }
}

// Búsqueda en tiempo real en la tabla
document.addEventListener('DOMContentLoaded', () => {
    const searchInput = document.getElementById('buscador-personal');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const searchTerm = e.target.value.toLowerCase().trim();
            const tbody = document.getElementById('tbody-personal-existente');
            if (!tbody) return;

            const rows = tbody.querySelectorAll('tr');
            let matchCount = 0;

            rows.forEach(row => {
                if (row.cells.length === 1) return;
                const cedula = row.cells[0]?.textContent.toLowerCase() || '';
                const nombre = row.cells[1]?.textContent.toLowerCase() || '';
                const correo = (row.dataset.correo || '').toLowerCase();
                const cargo = (row.dataset.cargo || '').toLowerCase();
                const sit = (row.dataset.situacion || '').toLowerCase();

                const pasaFiltroRac = !window._filtroSoloPendientesRac || row.dataset.pendienteRac === 'true';
                const pasaFiltroBienestar = !window._filtroSoloPendientesBienestar || row.dataset.pendienteBienestar === 'true';
                if (pasaFiltroRac && pasaFiltroBienestar && (cedula.includes(searchTerm) || nombre.includes(searchTerm) || correo.includes(searchTerm) || cargo.includes(searchTerm) || sit.includes(searchTerm))) {
                    row.style.display = '';
                    matchCount++;
                } else {
                    row.style.display = 'none';
                }
            });

            let noMatchRow = document.getElementById('row-no-matches');
            if (matchCount === 0 && searchTerm !== '' && rows.length > 0 && rows[0].cells.length > 1) {
                if (!noMatchRow) {
                    noMatchRow = document.createElement('tr');
                    noMatchRow.id = 'row-no-matches';
                    noMatchRow.innerHTML = '<td colspan="5" style="text-align: center; padding: 20px; color: #64748b; font-style: italic;">No se encontraron resultados para "' + searchTerm + '"</td>';
                    tbody.appendChild(noMatchRow);
                } else {
                    noMatchRow.innerHTML = '<td colspan="5" style="text-align: center; padding: 20px; color: #64748b; font-style: italic;">No se encontraron resultados para "' + searchTerm + '"</td>';
                    noMatchRow.style.display = '';
                }
            } else if (noMatchRow) {
                noMatchRow.style.display = 'none';
            }
        });
    }

    poblarCatalogosGenerales();
    initCascadaPersonal();
});

// --- Función de Normalización y Comparación de Turnos Institucionales ---
export function sonTurnosCoincidentes(t1, t2) {
    const norm = (t) => (t || '').toUpperCase().trim().replace(/MANANA/g, 'MAÑANA');
    const s1 = norm(t1);
    const s2 = norm(t2);
    if (!s1 || !s2) return false;

    // Si ambos son exactamente iguales (ej. MAÑANA vs MAÑANA, TARDE vs TARDE, NOCTURNO vs NOCTURNO)
    if (s1 === s2) return true;

    // Doble turno, jornada integral o dedicación completa ocupan mañana y tarde
    const esDoble1 = s1.includes('DOBLE') || s1.includes('INTEGRAL') || s1.includes('COMPLETO') || (s1.includes('MAÑANA') && s1.includes('TARDE'));
    const esDoble2 = s2.includes('DOBLE') || s2.includes('INTEGRAL') || s2.includes('COMPLETO') || (s2.includes('MAÑANA') && s2.includes('TARDE'));

    if (esDoble1 && (s2.includes('MAÑANA') || s2.includes('TARDE') || esDoble2)) return true;
    if (esDoble2 && (s1.includes('MAÑANA') || s1.includes('TARDE') || esDoble1)) return true;

    // Mismo turno detectado por subcadena clave
    if (s1.includes('MAÑANA') && s2.includes('MAÑANA')) return true;
    if (s1.includes('TARDE') && s2.includes('TARDE')) return true;
    if (s1.includes('NOCTURN') && s2.includes('NOCTURN')) return true;
    if (s1.includes('SABATIN') && s2.includes('SABATIN')) return true;

    return false;
}

// --- Validación Local de Carga Horaria según Recibo (Captura Silenciosa - Tope Unificado 54h Docente) ---
export async function verificarTopeHorasDocente(forzarConsulta = false) {
    const atiendeMat = (document.getElementById('wp-atiende-matricula')?.value || 'NO').toUpperCase();
    const tipoPersonal = (document.getElementById('wp-tipo-personal')?.value || '').toUpperCase();
    const nivelSel = (document.getElementById('wp-nivel-modalidad')?.value || '').toUpperCase();
    const inpHoras = document.getElementById('wp-horas-academicas');
    const inpHRecibo = document.getElementById('wp-horas-recibo');
    const inpAdmin = document.getElementById('wp-horas-administrativas');
    const helpEl = document.getElementById('wp-horas-academicas-help');

    const horasRecibo = parseFloat(inpHRecibo?.value) || 0;
    const horasInp = parseFloat(inpHoras?.value) || 0;
    const horasAdmin = parseFloat(inpAdmin?.value) || 0;
    const totalAsignadasPlantel = parseFloat((horasInp + horasAdmin).toFixed(2));
    const horasPorProg = (atiendeMat === 'SI') ? Math.max(0, parseFloat((horasRecibo - totalAsignadasPlantel).toFixed(2))) : 0;

    const esBasica = (nivelSel.includes('INICIAL') || nivelSel.includes('PRIMARIA')) && !nivelSel.includes('MEDIA');
    const esMedia = nivelSel.includes('MEDIA');
    const esAdmObrero = (tipoPersonal === 'ADMINISTRATIVO' || tipoPersonal === 'OBRERO');
    const tope = (tipoPersonal === 'DOCENTE' || !tipoPersonal) ? 54 : 40;
    const etiqueta = (tipoPersonal === 'DOCENTE' || !tipoPersonal)
        ? 'Personal Docente (Tope: 54 Horas)'
        : `${tipoPersonal} (Tope Recibo: ${tipoPersonal === 'ADMINISTRATIVO' ? '37.5' : '40'} Horas)`;

    if (atiendeMat === 'NO') {
        const totalAdmin = horasAdmin || horasRecibo || 0;
        let excedeAdmin = false;
        let motivoAdm = '';
        let msgAdmin = '';

        if (horasRecibo > 0 && horasAdmin > (horasRecibo + 0.01)) {
            excedeAdmin = true;
            motivoAdm = 'EXCEDE_RECIBO';
            msgAdmin = `⚠️ <strong>Incoherencia horaria:</strong> Las Horas Administrativas asignadas (<strong>${horasAdmin} hrs</strong>) no pueden superar las Horas según Recibo de Pago (<strong>${horasRecibo} hrs</strong>).`;
        } else if (horasRecibo > (tope + 0.01)) {
            excedeAdmin = true;
            motivoAdm = 'RECIBO_SUPERA_TOPE';
            msgAdmin = `⚠️ <strong>Tope legal excedido:</strong> El recibo de pago (<strong>${horasRecibo} hrs</strong>) excede el tope máximo permitido de <strong>${tope} hrs</strong> para ${etiqueta}.`;
        }

        if (helpEl) {
            helpEl.style.display = 'block';
            if (excedeAdmin) {
                helpEl.style.color = '#dc2626';
                helpEl.style.background = '#fef2f2';
                helpEl.style.borderColor = '#fca5a5';
                helpEl.innerHTML = msgAdmin;
                if (motivoAdm === 'RECIBO_SUPERA_TOPE' && inpHRecibo) inpHRecibo.style.borderColor = '#dc2626';
                else if (inpAdmin) inpAdmin.style.borderColor = '#dc2626';
            } else {
                if (inpAdmin) inpAdmin.style.borderColor = '';
                if (inpHRecibo) inpHRecibo.style.borderColor = '';
                helpEl.style.color = '#334155';
                helpEl.style.background = '#f8fafc';
                helpEl.style.borderColor = '#cbd5e1';
                helpEl.innerHTML = `✅ <strong>Dedicación Administrativa / Servicio:</strong> <strong>${totalAdmin} hrs</strong> asignadas según recibo de pago (${tipoPersonal === 'DOCENTE' ? 'H.DOC' : 'H.ADM'}).`;
            }
        }

        return {
            tope,
            esMedia: false,
            esBasica: false,
            etiqueta,
            horasOtros: 0,
            horasInp: 0,
            horasRecibo,
            horasPorProg: 0,
            total: totalAdmin,
            disp: 0,
            desglose: [],
            excede: excedeAdmin,
            motivoBloqueo: motivoAdm,
            mensajeError: msgAdmin
        };
    }

    // --- Si atiende matrícula: coherencia estrictamente local en este plantel ---
    let excede = false;
    let mensajeError = '';
    let motivoBloqueo = '';

    if (horasRecibo > 0 && totalAsignadasPlantel > (horasRecibo + 0.01)) {
        excede = true;
        motivoBloqueo = 'EXCEDE_RECIBO';
        mensajeError = `⚠️ <strong>Incoherencia horaria:</strong> La suma de Horas Académicas (<strong>${horasInp} hrs</strong>) y Horas Administrativas (<strong>${horasAdmin} hrs</strong>) en este plantel (<strong>${totalAsignadasPlantel} hrs</strong>) supera las Horas según Recibo de Pago (<strong>${horasRecibo} hrs</strong>).`;
    } else if (horasRecibo > (tope + 0.01)) {
        excede = true;
        motivoBloqueo = 'RECIBO_SUPERA_TOPE';
        mensajeError = `⚠️ <strong>Tope legal excedido:</strong> El recibo de pago (<strong>${horasRecibo} hrs</strong>) excede el tope máximo legal individual de <strong>${tope} hrs</strong> para ${etiqueta}.`;
    }

    if (helpEl) {
        helpEl.style.display = 'block';
        if (excede) {
            helpEl.style.color = '#dc2626';
            helpEl.style.background = '#fef2f2';
            helpEl.style.borderColor = '#fca5a5';
            helpEl.innerHTML = mensajeError;
            if (motivoBloqueo === 'RECIBO_SUPERA_TOPE' && inpHRecibo) {
                inpHRecibo.style.borderColor = '#dc2626';
                if (inpHoras) inpHoras.style.borderColor = '';
            } else {
                if (inpHoras) inpHoras.style.borderColor = '#dc2626';
                if (inpHRecibo) inpHRecibo.style.borderColor = '';
            }
        } else {
            if (inpHoras) inpHoras.style.borderColor = '';
            if (inpHRecibo) inpHRecibo.style.borderColor = '';
            if (inpAdmin) inpAdmin.style.borderColor = '';

            if (esAdmObrero) {
                helpEl.style.color = '#0369a1';
                helpEl.style.background = '#f0f9ff';
                helpEl.style.borderColor = '#bae6fd';
                helpEl.innerHTML = `✅ <strong>Carga Nominal Funcional frente a Matrícula (${tipoPersonal}):</strong> Recibo: <strong>${horasRecibo || (tipoPersonal === 'ADMINISTRATIVO' ? 37.5 : 40)} hrs</strong> (H.ADM) | En aula: <strong>${horasInp} hrs</strong>. Su carga nominal según recibo cubre funcionalmente la atención de matrícula sin sumar horas adicionales hasta la regularización del cargo.`;
            } else if (esMedia) {
                helpEl.style.color = '#0369a1';
                helpEl.style.background = '#f0f9ff';
                helpEl.style.borderColor = '#bae6fd';
                if (horasAdmin > 0) {
                    helpEl.innerHTML = `✅ <strong>Educación Media (Dedicación Mixta):</strong> Recibo: <strong>${horasRecibo || 0} hrs</strong> (H.DOC) | Académicas: <strong>${horasInp} hrs</strong> + Administrativas: <strong>${horasAdmin} hrs</strong> = <strong>${totalAsignadasPlantel} hrs</strong> asignadas | <strong>Por Programar: ${horasPorProg} hrs</strong>. Tope docente: 54 hrs.`;
                } else {
                    helpEl.innerHTML = `✅ <strong>Educación Media:</strong> Recibo: <strong>${horasRecibo || 0} hrs</strong> (H.DOC) | En este Plantel: <strong>${horasInp} hrs</strong> | <strong>Por Programar: ${horasPorProg} hrs</strong>. Tope máximo docente: 54 hrs.`;
                }
            } else if (esBasica) {
                helpEl.style.color = '#15803d';
                helpEl.style.background = '#f0fdf4';
                helpEl.style.borderColor = '#bbf7d0';
                helpEl.innerHTML = `✅ <strong>Educación Básica (Inicial / Primaria):</strong> Carga horaria declarada en este plantel: <strong>${totalAsignadasPlantel} hrs</strong> según recibo (H.DOC). Horas por programar: <strong>${horasPorProg} hrs</strong>. Tope docente: 54 hrs.`;
            } else {
                helpEl.style.color = '#475569';
                helpEl.style.background = '#f8fafc';
                helpEl.style.borderColor = '#e2e8f0';
                helpEl.innerHTML = `ℹ️ Asignación pedagógica activa en este plantel. Tope máximo docente: <strong>${tope} hrs</strong>.`;
            }
        }
    }

    return {
        tope,
        esMedia,
        esBasica,
        etiqueta,
        horasOtros: 0,
        horasInp,
        horasRecibo,
        horasPorProg,
        total: totalAsignadasPlantel,
        disp: Math.max(0, tope - horasInp),
        desglose: [],
        excede,
        motivoBloqueo,
        mensajeError
    };
}

export function calcularHorasUI(forzarConsulta = false) {
    const hReciboInput = document.getElementById('wp-horas-recibo');
    const hAcadInput = document.getElementById('wp-horas-academicas');
    const hAdminInput = document.getElementById('wp-horas-administrativas');
    const hProgInput = document.getElementById('wp-horas-por-programar');
    const atiende = (document.getElementById('wp-atiende-matricula')?.value || 'NO').toUpperCase();

    const hRecibo = parseFloat(hReciboInput?.value) || 0;
    const hAcad = parseFloat(hAcadInput?.value) || 0;
    const hAdmin = parseFloat(hAdminInput?.value) || 0;

    if (atiende === 'NO') {
        if (hProgInput) {
            hProgInput.value = '0 hrs';
            hProgInput.style.color = '#334155';
            hProgInput.style.borderColor = '#cbd5e1';
            hProgInput.style.background = '#f8fafc';
        }
        if (hAcadInput) hAcadInput.value = '0';
    } else {
        const totalAsignadas = parseFloat((hAcad + hAdmin).toFixed(2));
        const porProgramar = Math.max(0, parseFloat((hRecibo - totalAsignadas).toFixed(2)));
        if (hProgInput) {
            if (hRecibo > 0) {
                if (porProgramar === 0) {
                    hProgInput.value = '0 hrs (Completo)';
                    hProgInput.style.color = '#15803d';
                    hProgInput.style.borderColor = '#86efac';
                    hProgInput.style.background = '#f0fdf4';
                } else {
                    hProgInput.value = `${porProgramar} hrs (Por Asignar)`;
                    hProgInput.style.color = '#0369a1';
                    hProgInput.style.borderColor = '#7dd3fc';
                    hProgInput.style.background = '#f0f9ff';
                }
            } else {
                hProgInput.value = '0 hrs';
                hProgInput.style.color = '#334155';
                hProgInput.style.borderColor = '#cbd5e1';
                hProgInput.style.background = '#f8fafc';
            }
        }
    }

    verificarTopeHorasDocente(forzarConsulta);
}

export function onNivelModalidadChangeUI() {
    const nivelSel = (document.getElementById('wp-nivel-modalidad')?.value || '').toUpperCase();
    const tipoVal = (document.getElementById('wp-tipo-personal')?.value || '').toUpperCase();
    const hReciboInput = document.getElementById('wp-horas-recibo');
    const hAcadInput = document.getElementById('wp-horas-academicas');
    const hAdminInput = document.getElementById('wp-horas-administrativas');
    const espInput = document.getElementById('wp-especialidad-imparte');

    const esBasica = (nivelSel.includes('INICIAL') || nivelSel.includes('PRIMARIA')) && !nivelSel.includes('MEDIA');
    const esMedia = nivelSel.includes('MEDIA');

    if (tipoVal === 'ADMINISTRATIVO' || tipoVal === 'OBRERO') {
        const hNominal = (tipoVal === 'ADMINISTRATIVO') ? '37.5' : '40';
        if (hReciboInput && (!hReciboInput.value || hReciboInput.value === '53.33')) {
            hReciboInput.value = hNominal;
        }
        if (hAcadInput) {
            hAcadInput.value = hReciboInput?.value || hNominal;
        }
        if (hAdminInput) {
            hAdminInput.value = '0';
        }
        if (esBasica && espInput && !espInput.value) {
            espInput.value = 'AULA INTEGRAL';
        } else if (esMedia && espInput && espInput.value === 'AULA INTEGRAL') {
            espInput.value = '';
        }
    } else if (esBasica) {
        if (hReciboInput) hReciboInput.value = '53.33';
        if (hAcadInput) hAcadInput.value = '53.33';
        if (hAdminInput) hAdminInput.value = '0';
        if (espInput && !espInput.value) espInput.value = 'AULA INTEGRAL';
    } else if (esMedia) {
        if (hReciboInput && (!hReciboInput.value || hReciboInput.value === '53.33')) {
            hReciboInput.value = '';
            hReciboInput.placeholder = 'Ej. 40 o 54';
        }
        if (hAcadInput && hAcadInput.value === '53.33') {
            hAcadInput.value = '';
            hAcadInput.placeholder = 'Ej. 20 o 32';
        }
        if (espInput && espInput.value === 'AULA INTEGRAL') {
            espInput.value = '';
        }
    }

    calcularHorasUI(false);
    actualizarPanelPedagogicoRacUI();
}

export function onAtiendeMatriculaChangeUI() {
    const atiendeEl = document.getElementById('wp-atiende-matricula');
    if (atiendeEl) atiendeEl.dataset.manualChanged = 'true';
    toggleMatriculaUI();
}

export function toggleMatriculaUI() {
    const atiende = (document.getElementById('wp-atiende-matricula')?.value || 'NO').toUpperCase();
    const card = document.getElementById('container-carga-horaria');
    const cnivel = document.getElementById('container-nivel-modalidad');
    const cesp = document.getElementById('container-especialidad');
    const cacad = document.getElementById('container-horas-academicas');
    const cprog = document.getElementById('container-horas-por-programar');
    const ccuad = document.getElementById('container-btn-cuadratura');

    const headerIcon = document.getElementById('header-carga-icon');
    const headerText = document.getElementById('header-carga-text');
    const headerBadge = document.getElementById('header-carga-badge');
    const lblRecibo = document.getElementById('lbl-horas-recibo');
    const lblAdmin = document.getElementById('lbl-horas-admin');
    const tipoVal = (document.getElementById('wp-tipo-personal')?.value || '').toUpperCase();

    if (atiende === 'SI') {
        if (card) {
            card.style.background = '#f0fdf4';
            card.style.borderColor = '#86efac';
        }
        if (headerIcon) headerIcon.textContent = '🎓';
        if (headerText) {
            headerText.textContent = 'Asignación Pedagógica y Carga Horaria (Frente a Alumnos)';
            headerText.parentElement.style.color = '#166534';
        }
        if (headerBadge) {
            headerBadge.textContent = 'Atención Directa de Matrícula';
            headerBadge.style.background = '#dcfce7';
            headerBadge.style.color = '#15803d';
            headerBadge.style.borderColor = '#bbf7d0';
        }
        if (lblRecibo) {
            lblRecibo.innerHTML = (tipoVal === 'DOCENTE')
                ? 'Horas según Recibo (H.DOC) <span style="color: #dc2626;">*</span>'
                : 'Horas según Recibo (H.ADM) <span style="color: #dc2626;">*</span>';
        }
        if (lblAdmin) {
            lblAdmin.innerHTML = 'Horas Administrativas';
        }

        if (cnivel) cnivel.style.display = 'block';
        if (cesp) cesp.style.display = 'block';
        if (cacad) cacad.style.display = 'block';
        if (cprog) cprog.style.display = 'block';
        if (ccuad) ccuad.style.display = 'none';

        if (tipoVal === 'ADMINISTRATIVO' || tipoVal === 'OBRERO') {
            const hNominal = (tipoVal === 'ADMINISTRATIVO') ? '37.5' : '40';
            const hRecibo = document.getElementById('wp-horas-recibo');
            const hAcad = document.getElementById('wp-horas-academicas');
            const hAdmin = document.getElementById('wp-horas-administrativas');
            if (hRecibo && (!hRecibo.value || hRecibo.value === '53.33')) {
                hRecibo.value = hNominal;
            }
            if (hAcad && (!hAcad.value || hAcad.value === '0' || hAcad.value === '53.33')) {
                hAcad.value = hRecibo?.value || hNominal;
            }
            if (hAdmin) {
                hAdmin.value = '0';
            }
        }

        const selNivel = document.getElementById('wp-nivel-modalidad');
        if (selNivel && !selNivel.value) {
            let infoPlantel = window.currentPlantelInfo || {};
            const nivelPlantel = (document.getElementById('inp-niveles-modalidades')?.value || infoPlantel.nivel || '').toUpperCase();

            for (let i = 0; i < selNivel.options.length; i++) {
                const optText = (selNivel.options[i].value || '').toUpperCase();
                if (optText && (nivelPlantel.includes(optText) || optText.includes(nivelPlantel))) {
                    selNivel.selectedIndex = i;
                    break;
                }
            }
            if (!selNivel.value) {
                if (nivelPlantel.includes('PRIMARIA')) {
                    for (let i = 0; i < selNivel.options.length; i++) {
                        if (selNivel.options[i].value === 'PRIMARIA') { selNivel.selectedIndex = i; break; }
                    }
                } else if (nivelPlantel.includes('INICIAL')) {
                    for (let i = 0; i < selNivel.options.length; i++) {
                        if (selNivel.options[i].value === 'INICIAL') { selNivel.selectedIndex = i; break; }
                    }
                } else if (nivelPlantel.includes('MEDIA TECNICA')) {
                    for (let i = 0; i < selNivel.options.length; i++) {
                        if (selNivel.options[i].value === 'MEDIA TECNICA') { selNivel.selectedIndex = i; break; }
                    }
                } else if (nivelPlantel.includes('MEDIA')) {
                    for (let i = 0; i < selNivel.options.length; i++) {
                        if (selNivel.options[i].value === 'MEDIA GENERAL') { selNivel.selectedIndex = i; break; }
                    }
                }
            }
            if (selNivel.value) {
                onNivelModalidadChangeUI();
            }
        }
        actualizarPanelPedagogicoRacUI();
        calcularHorasUI(false);
    } else {
        if (card) {
            card.style.background = '#f8fafc';
            card.style.borderColor = '#cbd5e1';
        }
        if (headerIcon) headerIcon.textContent = '⏱️';
        if (headerText) {
            headerText.textContent = 'Carga Horaria y Dedicación Laboral (Recibo de Pago MPPE)';
            headerText.parentElement.style.color = '#1e293b';
        }
        if (headerBadge) {
            headerBadge.textContent = 'Dedicación Administrativa / Servicio';
            headerBadge.style.background = '#e2e8f0';
            headerBadge.style.color = '#334155';
            headerBadge.style.borderColor = '#cbd5e1';
        }
        if (lblRecibo) {
            lblRecibo.innerHTML = (tipoVal === 'DOCENTE')
                ? 'Horas según Recibo (H.DOC) <span style="color: #dc2626;">*</span>'
                : 'Horas según Recibo (H.ADM) <span style="color: #dc2626;">*</span>';
        }
        if (lblAdmin) {
            lblAdmin.innerHTML = 'Horas Administrativas (en este Plantel) <span style="color: #dc2626;">*</span>';
        }

        if (cnivel) cnivel.style.display = 'none';
        if (cesp) cesp.style.display = 'none';
        if (cacad) cacad.style.display = 'none';
        if (cprog) cprog.style.display = 'none';
        if (ccuad) ccuad.style.display = 'none';

        const inNivel = document.getElementById('wp-nivel-modalidad');
        if (inNivel) inNivel.value = '';
        const inEsp = document.getElementById('wp-especialidad-imparte');
        if (inEsp) inEsp.value = '';
        const hAcad = document.getElementById('wp-horas-academicas');
        if (hAcad) hAcad.value = '';
        const hProg = document.getElementById('wp-horas-por-programar');
        if (hProg) hProg.value = '';
        limpiarCamposPedagogicosRacUI();
        const contRac = document.getElementById('container-detalle-pedagogico-rac');
        if (contRac) contRac.style.display = 'none';

        const hDefault = (tipoVal === 'ADMINISTRATIVO') ? '37.5' : '40';
        const hRecibo = document.getElementById('wp-horas-recibo');
        const hAdmin = document.getElementById('wp-horas-administrativas');
        if (hAdmin && !hAdmin.value) {
            hAdmin.value = hRecibo?.value || hDefault;
        }
        if (hRecibo && !hRecibo.value) {
            hRecibo.value = hAdmin?.value || hDefault;
        }

        calcularHorasUI(false);
    }
}

window.calcularHorasUI = calcularHorasUI;
window.onNivelModalidadChangeUI = onNivelModalidadChangeUI;
window.onAtiendeMatriculaChangeUI = onAtiendeMatriculaChangeUI;
window.toggleMatriculaUI = toggleMatriculaUI;
window.onEstructuraMunicipalChangeUI = onEstructuraMunicipalChangeUI;

// ============================================================================
// MÓDULO DE DETALLE DE FUNCIÓN PEDAGÓGICA PARA EL RAC (7 COLUMNAS OFICIALES)
// ============================================================================

const ANIOS_MEDIA_ORDEN = ['1ERO', '2DO', '3ERO', '4TO', '5TO', '6TO'];

function clasificarNivelModalidadRac(nivelRaw) {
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

export function obtenerEtapaPedagogicaActivaRac() {
    const nivelSel = (document.getElementById('wp-nivel-modalidad')?.value || '').trim().toUpperCase();
    const tipo = clasificarNivelModalidadRac(nivelSel);
    if (tipo === 'COMPLEJO') {
        const etapaElegida = (document.getElementById('wp-rac-etapa-activa')?.value || '').trim().toUpperCase();
        return (etapaElegida === 'INICIAL_PRIMARIA' || etapaElegida === 'MEDIA') ? etapaElegida : '';
    }
    if (tipo === 'SIN_NIVEL') return '';
    return tipo;
}

function pintarBotonesEtapaComplejo(etapaActiva) {
    const btnIp = document.getElementById('btn-rac-etapa-ip');
    const btnMed = document.getElementById('btn-rac-etapa-media');
    const aplicar = (btn, activo) => {
        if (!btn) return;
        if (activo) {
            btn.style.background = '#16a34a';
            btn.style.color = '#ffffff';
            btn.style.borderColor = '#15803d';
            btn.style.boxShadow = '0 2px 8px rgba(22, 163, 74, 0.28)';
        } else {
            btn.style.background = '#f8fafc';
            btn.style.color = '#334155';
            btn.style.borderColor = '#cbd5e1';
            btn.style.boxShadow = 'none';
        }
    };
    aplicar(btnIp, etapaActiva === 'INICIAL_PRIMARIA');
    aplicar(btnMed, etapaActiva === 'MEDIA');
}

export function seleccionarEtapaRacUI(etapa) {
    const inp = document.getElementById('wp-rac-etapa-activa');
    if (inp) inp.value = etapa;
    const box = document.getElementById('rac-selector-etapa-complejo');
    if (box) box.style.borderColor = '#bbf7d0';
    const espInput = document.getElementById('wp-especialidad-imparte');
    const hReciboInput = document.getElementById('wp-horas-recibo');
    const hAcadInput = document.getElementById('wp-horas-academicas');
    const tipoVal = (document.getElementById('wp-tipo-personal')?.value || '').toUpperCase();

    if (etapa === 'INICIAL_PRIMARIA') {
        if (espInput && !espInput.value) espInput.value = 'AULA INTEGRAL';
        if (tipoVal === 'DOCENTE') {
            if (hReciboInput && !hReciboInput.value) hReciboInput.value = '53.33';
            if (hAcadInput && !hAcadInput.value) hAcadInput.value = '53.33';
        }
    } else if (etapa === 'MEDIA') {
        if (espInput && espInput.value === 'AULA INTEGRAL') espInput.value = '';
    }
    pintarBotonesEtapaComplejo(etapa);
    actualizarPanelPedagogicoRacUI();
}

export function onRacIpGradoChangeUI() {
    const sel = document.getElementById('wp-rac-ip-grado');
    const inpOtro = document.getElementById('wp-rac-ip-grado-otro');
    if (sel) sel.style.borderColor = '';
    if (!inpOtro) return;
    if (sel?.value === 'OTRO') {
        inpOtro.style.display = 'block';
        inpOtro.focus();
    } else {
        inpOtro.style.display = 'none';
        inpOtro.value = '';
        inpOtro.style.borderColor = '';
    }
}

function toggleTokenEnInputComa(inp, token) {
    if (!inp) return;
    inp.style.borderColor = '';
    const actual = String(inp.value || '')
        .toUpperCase()
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
    if (token === 'UNICA' || token === 'GRUPO UNICO') {
        inp.value = (actual.length === 1 && actual[0] === token) ? '' : token;
        return;
    }
    const filtrado = actual.filter(x => x !== 'UNICA' && x !== 'ÚNICA' && x !== 'GRUPO UNICO');
    const idx = filtrado.indexOf(token);
    if (idx >= 0) filtrado.splice(idx, 1);
    else filtrado.push(token);
    inp.value = filtrado.join(', ');
}

export function toggleChipSeccionIp(token) {
    const inp = document.getElementById('wp-rac-ip-seccion');
    toggleTokenEnInputComa(inp, token);
}

function actualizarVisibilidadBotonesQuitar(contenedorId, selectorBtn) {
    const cont = document.getElementById(contenedorId);
    if (!cont) return;
    const btns = cont.querySelectorAll(selectorBtn);
    btns.forEach(b => {
        b.style.display = btns.length > 1 ? 'inline-flex' : 'none';
    });
}

export function agregarRenglonRacMediaUI(datos = null) {
    const lista = document.getElementById('lista-renglones-rac-media');
    if (!lista) return;

    const row = document.createElement('div');
    row.className = 'renglon-rac-media';
    row.style.cssText = 'background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 9px; padding: 12px 14px; position: relative;';

    const espInicial = String(datos?.especialidad || '').trim().toUpperCase();
    const aniosIniciales = Array.isArray(datos?.anios) ? datos.anios.map(a => String(a).trim().toUpperCase()) : [];
    const secInicial = String(datos?.secciones || '').trim().toUpperCase();

    row.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; gap: 8px;">
            <span class="titulo-renglon-media" style="font-size: 0.78rem; font-weight: 700; color: #1e40af; text-transform: uppercase; letter-spacing: 0.3px;">
                📘 Asignatura / Especialidad
            </span>
            <button type="button" class="btn-quitar-renglon-media"
                style="display: none; align-items: center; gap: 4px; background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; border-radius: 6px; padding: 3px 9px; font-size: 0.75rem; font-weight: 700; cursor: pointer;">
                ✕ Quitar asignatura
            </button>
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; align-items: start;">
            <div>
                <label class="form-label" style="font-size: 0.77rem; font-weight: 700; color: #14532d; text-transform: uppercase;">
                    Especialidad que imparte el docente <span style="color: #dc2626;">*</span>
                </label>
                <input type="text" class="form-input rac-media-esp"
                    style="background: #ffffff; text-transform: uppercase;"
                    placeholder="Ej. MATEMÁTICA, FÍSICA, CASTELLANO..."
                    value="${espInicial.replace(/"/g, '&quot;')}">
            </div>
            <div>
                <label class="form-label" style="font-size: 0.77rem; font-weight: 700; color: #14532d; text-transform: uppercase;">
                    Año(s) que atiende <span style="color: #dc2626;">*</span>
                </label>
                <div class="rac-media-anios-wrap" style="display: flex; flex-wrap: wrap; gap: 6px; padding-top: 2px;">
                    ${ANIOS_MEDIA_ORDEN.map(anio => {
                        const act = aniosIniciales.includes(anio);
                        return `<button type="button" class="chip-anio-media" data-anio="${anio}" data-activo="${act ? '1' : '0'}"
                            style="padding: 6px 10px; border-radius: 7px; font-size: 0.78rem; font-weight: 700; cursor: pointer; transition: all 0.15s ease; border: 1.5px solid ${act ? '#16a34a' : '#cbd5e1'}; background: ${act ? '#dcfce7' : '#ffffff'}; color: ${act ? '#14532d' : '#475569'};">
                            ${act ? '✓ ' : ''}${anio}
                        </button>`;
                    }).join('')}
                </div>
            </div>
            <div>
                <label class="form-label" style="font-size: 0.77rem; font-weight: 700; color: #14532d; text-transform: uppercase;">
                    Secciones <span style="color: #dc2626;">*</span>
                </label>
                <input type="text" class="form-input rac-media-sec"
                    style="background: #ffffff; text-transform: uppercase;"
                    placeholder="Ej. A, B, C o 1ERO A-B, 2DO A"
                    value="${secInicial.replace(/"/g, '&quot;')}">
                <div style="display: flex; flex-direction: row; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 8px;">
                    <span style="font-size: 0.75rem; color: #64748b; font-weight: 600; margin-right: 2px;">Rápido:</span>
                    ${['A', 'B', 'C', 'D', 'UNICA'].map(sec => `<button type="button" class="chip-sec-media rac-quick-chip" data-sec="${sec}"
                        style="width: auto; min-width: 28px; height: 28px; padding: 0 8px; font-size: 0.75rem; font-weight: 700; border-radius: 5px; border: 1px solid #cbd5e1; background: #f8fafc; color: #334155; box-shadow: none; display: inline-flex; align-items: center; justify-content: center; cursor: pointer;">${sec === 'UNICA' ? 'ÚNICA' : sec}</button>`).join('')}
                </div>
            </div>
        </div>
    `;

    const inpEsp = row.querySelector('.rac-media-esp');
    const inpSec = row.querySelector('.rac-media-sec');
    if (inpEsp) {
        inpEsp.addEventListener('input', () => {
            inpEsp.value = inpEsp.value.toUpperCase();
            inpEsp.style.borderColor = '';
            sincronizarEspecialidadDesdePanelRac();
        });
    }
    if (inpSec) {
        inpSec.addEventListener('input', () => {
            inpSec.value = inpSec.value.toUpperCase();
            inpSec.style.borderColor = '';
        });
    }

    row.querySelectorAll('.chip-anio-media').forEach(btn => {
        btn.addEventListener('click', () => {
            const act = btn.dataset.activo === '1' ? false : true;
            btn.dataset.activo = act ? '1' : '0';
            const anio = btn.dataset.anio;
            btn.style.borderColor = act ? '#16a34a' : '#cbd5e1';
            btn.style.background = act ? '#dcfce7' : '#ffffff';
            btn.style.color = act ? '#14532d' : '#475569';
            btn.textContent = `${act ? '✓ ' : ''}${anio}`;
            const wrap = row.querySelector('.rac-media-anios-wrap');
            if (wrap) wrap.style.outline = 'none';
        });
    });

    row.querySelectorAll('.chip-sec-media').forEach(btn => {
        btn.addEventListener('click', () => {
            toggleTokenEnInputComa(inpSec, btn.dataset.sec);
        });
    });

    const btnQuitar = row.querySelector('.btn-quitar-renglon-media');
    if (btnQuitar) {
        btnQuitar.addEventListener('click', () => {
            row.remove();
            renumerarRenglonesMedia();
            actualizarVisibilidadBotonesQuitar('lista-renglones-rac-media', '.btn-quitar-renglon-media');
            sincronizarEspecialidadDesdePanelRac();
        });
    }

    lista.appendChild(row);
    renumerarRenglonesMedia();
    actualizarVisibilidadBotonesQuitar('lista-renglones-rac-media', '.btn-quitar-renglon-media');
}

function renumerarRenglonesMedia() {
    const lista = document.getElementById('lista-renglones-rac-media');
    if (!lista) return;
    const rows = lista.querySelectorAll('.renglon-rac-media');
    rows.forEach((r, idx) => {
        const tit = r.querySelector('.titulo-renglon-media');
        if (tit) {
            tit.textContent = rows.length > 1
                ? `📘 Asignatura #${idx + 1}`
                : '📘 Asignatura / Especialidad';
        }
    });
}

export function agregarRenglonRacEaUI(datos = null) {
    const lista = document.getElementById('lista-renglones-rac-ea');
    if (!lista) return;

    const nivelSel = (document.getElementById('wp-nivel-modalidad')?.value || '').trim().toUpperCase();
    const esAdulto = nivelSel.includes('ADULTO');

    const row = document.createElement('div');
    row.className = 'renglon-rac-ea';
    row.style.cssText = 'background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 9px; padding: 12px 14px; position: relative;';

    const matInicial = String(datos?.materia || '').trim().toUpperCase();
    const perInicial = String(datos?.periodo_grupo || '').trim().toUpperCase();

    const chipsRapidos = esAdulto
        ? ['PERIODO I', 'PERIODO II', 'PERIODO III', 'PERIODO IV', 'PERIODO V', 'PERIODO VI']
        : ['GRUPO A', 'GRUPO B', 'GRUPO UNICO', 'TALLER LABORAL', 'ATENCION INTEGRAL'];

    const phMateria = esAdulto
        ? 'Ej. MATEMÁTICA, LENGUA, INGLÉS, EMPRENDIMIENTO...'
        : 'Ej. MANIPULACIÓN DE ALIMENTOS, CONSTRUCCIÓN, AUTISMO, RETARDO...';
    const phPeriodo = esAdulto
        ? 'Ej. PERIODO I, PERIODO II (SECC. A)'
        : 'Ej. GRUPO A, TALLER I, ATENCIÓN INDIVIDUAL';

    row.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; gap: 8px;">
            <span class="titulo-renglon-ea" style="font-size: 0.78rem; font-weight: 700; color: #1e40af; text-transform: uppercase; letter-spacing: 0.3px;">
                📗 ${esAdulto ? 'Materia / Especialidad (Jóvenes y Adultos)' : 'Especialidad / Programa / Taller (Educación Especial)'}
            </span>
            <button type="button" class="btn-quitar-renglon-ea"
                style="display: none; align-items: center; gap: 4px; background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; border-radius: 6px; padding: 3px 9px; font-size: 0.75rem; font-weight: 700; cursor: pointer;">
                ✕ Quitar renglón
            </button>
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; align-items: start;">
            <div>
                <label class="form-label" style="font-size: 0.77rem; font-weight: 700; color: #14532d; text-transform: uppercase;">
                    Materia que imparte o Especialidad <span style="color: #dc2626;">*</span>
                </label>
                <input type="text" class="form-input rac-ea-mat"
                    style="background: #ffffff; text-transform: uppercase;"
                    placeholder="${phMateria}"
                    value="${matInicial.replace(/"/g, '&quot;')}">
            </div>
            <div>
                <label class="form-label" style="font-size: 0.77rem; font-weight: 700; color: #14532d; text-transform: uppercase;">
                    Periodo o Grupo <span style="color: #dc2626;">*</span>
                </label>
                <input type="text" class="form-input rac-ea-per"
                    style="background: #ffffff; text-transform: uppercase;"
                    placeholder="${phPeriodo}"
                    value="${perInicial.replace(/"/g, '&quot;')}">
                <div style="display: flex; flex-direction: row; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 8px;">
                    <span style="font-size: 0.75rem; color: #64748b; font-weight: 600; margin-right: 2px;">Toque rápido:</span>
                    ${chipsRapidos.map(ch => `<button type="button" class="chip-per-ea rac-quick-chip" data-chip="${ch}"
                        style="width: auto; min-width: 28px; height: 28px; padding: 0 8px; font-size: 0.75rem; font-weight: 700; border-radius: 5px; border: 1px solid #cbd5e1; background: #f8fafc; color: #334155; box-shadow: none; display: inline-flex; align-items: center; justify-content: center; cursor: pointer;">${ch}</button>`).join('')}
                </div>
            </div>
        </div>
    `;

    const inpMat = row.querySelector('.rac-ea-mat');
    const inpPer = row.querySelector('.rac-ea-per');
    if (inpMat) {
        inpMat.addEventListener('input', () => {
            inpMat.value = inpMat.value.toUpperCase();
            inpMat.style.borderColor = '';
            sincronizarEspecialidadDesdePanelRac();
        });
    }
    if (inpPer) {
        inpPer.addEventListener('input', () => {
            inpPer.value = inpPer.value.toUpperCase();
            inpPer.style.borderColor = '';
        });
    }

    row.querySelectorAll('.chip-per-ea').forEach(btn => {
        btn.addEventListener('click', () => {
            toggleTokenEnInputComa(inpPer, btn.dataset.chip);
        });
    });

    const btnQuitar = row.querySelector('.btn-quitar-renglon-ea');
    if (btnQuitar) {
        btnQuitar.addEventListener('click', () => {
            row.remove();
            actualizarVisibilidadBotonesQuitar('lista-renglones-rac-ea', '.btn-quitar-renglon-ea');
            sincronizarEspecialidadDesdePanelRac();
        });
    }

    lista.appendChild(row);
    actualizarVisibilidadBotonesQuitar('lista-renglones-rac-ea', '.btn-quitar-renglon-ea');
}

export function actualizarPanelPedagogicoRacUI() {
    const atiende = (document.getElementById('wp-atiende-matricula')?.value || 'NO').toUpperCase();
    const contRac = document.getElementById('container-detalle-pedagogico-rac');
    const cesp = document.getElementById('container-especialidad');
    if (!contRac) return;

    if (atiende !== 'SI') {
        contRac.style.display = 'none';
        return;
    }

    contRac.style.display = 'block';
    const nivelSel = (document.getElementById('wp-nivel-modalidad')?.value || '').trim().toUpperCase();
    const tipoNivel = clasificarNivelModalidadRac(nivelSel);

    const avisoSinNivel = document.getElementById('rac-aviso-sin-nivel');
    const selComplejo = document.getElementById('rac-selector-etapa-complejo');
    const panelIp = document.getElementById('panel-rac-inicial-primaria');
    const panelMedia = document.getElementById('panel-rac-media');
    const panelEa = document.getElementById('panel-rac-esp-adulto');
    const badge = document.getElementById('badge-etapa-rac-activa');

    if (avisoSinNivel) avisoSinNivel.style.display = (tipoNivel === 'SIN_NIVEL') ? 'block' : 'none';
    if (selComplejo) selComplejo.style.display = (tipoNivel === 'COMPLEJO') ? 'block' : 'none';

    let etapaActiva = obtenerEtapaPedagogicaActivaRac();
    if (tipoNivel === 'COMPLEJO') {
        if (!etapaActiva) {
            const espPrev = (document.getElementById('wp-especialidad-imparte')?.value || '').trim().toUpperCase();
            if (espPrev === 'AULA INTEGRAL') {
                etapaActiva = 'INICIAL_PRIMARIA';
                const inpEtapa = document.getElementById('wp-rac-etapa-activa');
                if (inpEtapa) inpEtapa.value = etapaActiva;
            }
        }
        pintarBotonesEtapaComplejo(etapaActiva);
    }

    if (panelIp) panelIp.style.display = (etapaActiva === 'INICIAL_PRIMARIA') ? 'block' : 'none';
    if (panelMedia) panelMedia.style.display = (etapaActiva === 'MEDIA') ? 'block' : 'none';
    if (panelEa) panelEa.style.display = (etapaActiva === 'ESPECIAL_ADULTO') ? 'block' : 'none';

    if (cesp) {
        cesp.style.display = (etapaActiva === 'MEDIA' || etapaActiva === 'ESPECIAL_ADULTO') ? 'none' : 'block';
    }

    if (badge) {
        if (etapaActiva === 'INICIAL_PRIMARIA') badge.textContent = 'Inicial y Primaria';
        else if (etapaActiva === 'MEDIA') badge.textContent = 'Media General y Técnica';
        else if (etapaActiva === 'ESPECIAL_ADULTO') badge.textContent = nivelSel.includes('ADULTO') ? 'Jóvenes y Adultos' : 'Educación Especial';
        else if (tipoNivel === 'COMPLEJO') badge.textContent = 'Complejo Educativo (Elija etapa)';
        else badge.textContent = 'Seleccione Nivel / Modalidad';
    }

    const espExistente = (document.getElementById('wp-especialidad-imparte')?.value || '').trim().toUpperCase();
    if (etapaActiva === 'MEDIA') {
        const listaM = document.getElementById('lista-renglones-rac-media');
        if (listaM && listaM.children.length === 0) {
            const espSug = (espExistente && espExistente !== 'AULA INTEGRAL') ? espExistente : '';
            agregarRenglonRacMediaUI({ especialidad: espSug, anios: [], secciones: '' });
        }
    } else if (etapaActiva === 'ESPECIAL_ADULTO') {
        const listaEa = document.getElementById('lista-renglones-rac-ea');
        if (listaEa && listaEa.children.length === 0) {
            const matSug = (espExistente && espExistente !== 'AULA INTEGRAL') ? espExistente : '';
            agregarRenglonRacEaUI({ materia: matSug, periodo_grupo: '' });
        }
    }
}

export function limpiarCamposPedagogicosRacUI() {
    const inpEtapa = document.getElementById('wp-rac-etapa-activa');
    if (inpEtapa) inpEtapa.value = '';
    pintarBotonesEtapaComplejo('');

    const selGrado = document.getElementById('wp-rac-ip-grado');
    if (selGrado) { selGrado.value = ''; selGrado.style.borderColor = ''; }
    const inpGradoOtro = document.getElementById('wp-rac-ip-grado-otro');
    if (inpGradoOtro) { inpGradoOtro.value = ''; inpGradoOtro.style.display = 'none'; inpGradoOtro.style.borderColor = ''; }
    const inpSecIp = document.getElementById('wp-rac-ip-seccion');
    if (inpSecIp) { inpSecIp.value = ''; inpSecIp.style.borderColor = ''; }

    const listaM = document.getElementById('lista-renglones-rac-media');
    if (listaM) listaM.innerHTML = '';
    const listaEa = document.getElementById('lista-renglones-rac-ea');
    if (listaEa) listaEa.innerHTML = '';
}

function cargarDatosPedagogicosRacEnFormulario(data) {
    limpiarCamposPedagogicosRacUI();
    if (!data) return;

    const atiendeMat = String(data['atiende-matricula'] || '').toUpperCase();
    if (atiendeMat !== 'SI') return;

    const nivelSel = String(data['nivel-modalidad'] || '').trim().toUpperCase();
    const tipoNivel = clasificarNivelModalidadRac(nivelSel);

    // Determinar etapa guardada o inferirla de los datos previos
    let etapa = String(data.rac_etapa_pedagogica || '').trim().toUpperCase();
    if (!etapa) {
        if (data.rac_ip_grado || data['GRADO QUE IMPARTE EL DOCENTE']) etapa = 'INICIAL_PRIMARIA';
        else if (data.rac_media_anio || data['AÑO'] || (Array.isArray(data.rac_asignaciones_media) && data.rac_asignaciones_media.length > 0)) etapa = 'MEDIA';
        else if (data.rac_ea_periodo_grupo || data['PERIODO O GRUPO'] || (Array.isArray(data.rac_asignaciones_esp_adulto) && data.rac_asignaciones_esp_adulto.length > 0)) etapa = 'ESPECIAL_ADULTO';
        else if (tipoNivel !== 'COMPLEJO' && tipoNivel !== 'SIN_NIVEL') etapa = tipoNivel;
    }

    const inpEtapa = document.getElementById('wp-rac-etapa-activa');
    if (inpEtapa && (etapa === 'INICIAL_PRIMARIA' || etapa === 'MEDIA')) {
        inpEtapa.value = etapa;
    }

    // 1. Inicial y Primaria
    const gradoGuardado = String(data.rac_ip_grado || data['GRADO QUE IMPARTE EL DOCENTE'] || '').trim().toUpperCase();
    const secIpGuardada = String(data.rac_ip_seccion || data['SECCIÓN'] || '').trim().toUpperCase();
    if (gradoGuardado) {
        const selGrado = document.getElementById('wp-rac-ip-grado');
        const inpOtro = document.getElementById('wp-rac-ip-grado-otro');
        if (selGrado) {
            const existeOpt = Array.from(selGrado.options).some(o => o.value === gradoGuardado);
            if (existeOpt) {
                selGrado.value = gradoGuardado;
            } else {
                selGrado.value = 'OTRO';
                if (inpOtro) {
                    inpOtro.style.display = 'block';
                    inpOtro.value = gradoGuardado;
                }
            }
        }
    }
    if (secIpGuardada) {
        const inpSecIp = document.getElementById('wp-rac-ip-seccion');
        if (inpSecIp) inpSecIp.value = secIpGuardada;
    }

    // 2. Media General y Técnica
    const listaM = document.getElementById('lista-renglones-rac-media');
    if (listaM) {
        listaM.innerHTML = '';
        if (Array.isArray(data.rac_asignaciones_media) && data.rac_asignaciones_media.length > 0) {
            data.rac_asignaciones_media.forEach(item => agregarRenglonRacMediaUI(item));
        } else {
            const espM = String(data.rac_media_especialidad || data['ESPECIALIDAD QUE IMPARTE EL DOCENTE'] || (etapa === 'MEDIA' ? (data['especialidad-imparte'] || '') : '')).trim().toUpperCase();
            const anioM = String(data.rac_media_anio || data['AÑO'] || '').trim().toUpperCase();
            const secM = String(data.rac_media_secciones || data['SECCIONES'] || '').trim().toUpperCase();
            if (espM || anioM || secM) {
                const aniosArr = ANIOS_MEDIA_ORDEN.filter(a => anioM.includes(a));
                agregarRenglonRacMediaUI({ especialidad: espM === 'AULA INTEGRAL' ? '' : espM, anios: aniosArr, secciones: secM });
            }
        }
    }

    // 3. Especial / Jóvenes y Adultos
    const listaEa = document.getElementById('lista-renglones-rac-ea');
    if (listaEa) {
        listaEa.innerHTML = '';
        if (Array.isArray(data.rac_asignaciones_esp_adulto) && data.rac_asignaciones_esp_adulto.length > 0) {
            data.rac_asignaciones_esp_adulto.forEach(item => agregarRenglonRacEaUI(item));
        } else {
            const matEa = String(data.rac_ea_materia || data['MATERIA QUE IMPARTE O ESPECIALIDAD'] || (etapa === 'ESPECIAL_ADULTO' ? (data['especialidad-imparte'] || '') : '')).trim().toUpperCase();
            const perEa = String(data.rac_ea_periodo_grupo || data['PERIODO O GRUPO'] || '').trim().toUpperCase();
            if (matEa || perEa) {
                agregarRenglonRacEaUI({ materia: matEa === 'AULA INTEGRAL' ? '' : matEa, periodo_grupo: perEa });
            }
        }
    }

    actualizarPanelPedagogicoRacUI();
}

function sincronizarEspecialidadDesdePanelRac() {
    const atiende = (document.getElementById('wp-atiende-matricula')?.value || 'NO').toUpperCase();
    if (atiende !== 'SI') return;
    const etapa = obtenerEtapaPedagogicaActivaRac();
    const inpEspGlobal = document.getElementById('wp-especialidad-imparte');
    if (!inpEspGlobal) return;

    if (etapa === 'MEDIA') {
        const esps = Array.from(document.querySelectorAll('#lista-renglones-rac-media .rac-media-esp'))
            .map(i => i.value.trim().toUpperCase())
            .filter(Boolean);
        if (esps.length > 0) inpEspGlobal.value = esps.join(' / ');
    } else if (etapa === 'ESPECIAL_ADULTO') {
        const mats = Array.from(document.querySelectorAll('#lista-renglones-rac-ea .rac-ea-mat'))
            .map(i => i.value.trim().toUpperCase())
            .filter(Boolean);
        if (mats.length > 0) inpEspGlobal.value = mats.join(' / ');
    }
}

function validarDetallePedagogicoRacUI() {
    const atiende = (document.getElementById('wp-atiende-matricula')?.value || 'NO').toUpperCase();
    if (atiende !== 'SI') return true;

    const nivelSel = (document.getElementById('wp-nivel-modalidad')?.value || '').trim().toUpperCase();
    const tipoNivel = clasificarNivelModalidadRac(nivelSel);
    const etapa = obtenerEtapaPedagogicaActivaRac();

    if (tipoNivel === 'COMPLEJO' && !etapa) {
        const box = document.getElementById('rac-selector-etapa-complejo');
        if (box) {
            box.style.borderColor = '#dc2626';
            box.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        showToast('Por favor, seleccione en cuál etapa imparte clases el docente (Inicial/Primaria o Media).', 'warning');
        return false;
    }

    if (etapa === 'INICIAL_PRIMARIA') {
        const selGrado = document.getElementById('wp-rac-ip-grado');
        const inpOtro = document.getElementById('wp-rac-ip-grado-otro');
        const inpSec = document.getElementById('wp-rac-ip-seccion');

        if (!selGrado || !selGrado.value) {
            if (selGrado) {
                selGrado.style.borderColor = '#dc2626';
                selGrado.focus();
                selGrado.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            showToast('Por favor, seleccione el Grado que imparte el docente.', 'warning');
            return false;
        }
        if (selGrado.value === 'OTRO' && (!inpOtro || !inpOtro.value.trim())) {
            if (inpOtro) {
                inpOtro.style.borderColor = '#dc2626';
                inpOtro.focus();
                inpOtro.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            showToast('Por favor, especifique los grados que imparte el docente.', 'warning');
            return false;
        }
        if (!inpSec || !inpSec.value.trim()) {
            if (inpSec) {
                inpSec.style.borderColor = '#dc2626';
                inpSec.focus();
                inpSec.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            showToast('Por favor, indique la Sección que atiende el docente.', 'warning');
            return false;
        }
        return true;
    }

    if (etapa === 'MEDIA') {
        const rows = Array.from(document.querySelectorAll('#lista-renglones-rac-media .renglon-rac-media'));
        if (rows.length === 0) {
            agregarRenglonRacMediaUI();
            showToast('Por favor, complete la Especialidad, Año y Secciones que imparte el docente.', 'warning');
            return false;
        }
        for (let i = 0; i < rows.length; i++) {
            const r = rows[i];
            const suf = rows.length > 1 ? ` (Asignatura #${i + 1})` : '';
            const inpEsp = r.querySelector('.rac-media-esp');
            const aniosAct = Array.from(r.querySelectorAll('.chip-anio-media')).filter(b => b.dataset.activo === '1');
            const inpSec = r.querySelector('.rac-media-sec');

            if (!inpEsp || !inpEsp.value.trim()) {
                if (inpEsp) {
                    inpEsp.style.borderColor = '#dc2626';
                    inpEsp.focus();
                    inpEsp.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
                showToast(`Por favor, indique la Especialidad que imparte el docente${suf}.`, 'warning');
                return false;
            }
            if (aniosAct.length === 0) {
                const wrap = r.querySelector('.rac-media-anios-wrap');
                if (wrap) {
                    wrap.style.outline = '2px solid #dc2626';
                    wrap.style.borderRadius = '6px';
                    wrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
                showToast(`Por favor, marque al menos un Año que atiende el docente${suf}.`, 'warning');
                return false;
            }
            if (!inpSec || !inpSec.value.trim()) {
                if (inpSec) {
                    inpSec.style.borderColor = '#dc2626';
                    inpSec.focus();
                    inpSec.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
                showToast(`Por favor, indique las Secciones que atiende el docente${suf}.`, 'warning');
                return false;
            }
        }
        sincronizarEspecialidadDesdePanelRac();
        return true;
    }

    if (etapa === 'ESPECIAL_ADULTO') {
        const rows = Array.from(document.querySelectorAll('#lista-renglones-rac-ea .renglon-rac-ea'));
        if (rows.length === 0) {
            agregarRenglonRacEaUI();
            showToast('Por favor, complete la Materia/Especialidad y el Período o Grupo.', 'warning');
            return false;
        }
        for (let i = 0; i < rows.length; i++) {
            const r = rows[i];
            const suf = rows.length > 1 ? ` (Renglón #${i + 1})` : '';
            const inpMat = r.querySelector('.rac-ea-mat');
            const inpPer = r.querySelector('.rac-ea-per');

            if (!inpMat || !inpMat.value.trim()) {
                if (inpMat) {
                    inpMat.style.borderColor = '#dc2626';
                    inpMat.focus();
                    inpMat.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
                showToast(`Por favor, indique la Materia que imparte o Especialidad${suf}.`, 'warning');
                return false;
            }
            if (!inpPer || !inpPer.value.trim()) {
                if (inpPer) {
                    inpPer.style.borderColor = '#dc2626';
                    inpPer.focus();
                    inpPer.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
                showToast(`Por favor, indique el Período o Grupo que atiende${suf}.`, 'warning');
                return false;
            }
        }
        sincronizarEspecialidadDesdePanelRac();
        return true;
    }

    return true;
}

function extraerPayloadPedagogicoRac() {
    const vacio = {
        rac_etapa_pedagogica: '',
        rac_ip_grado: '',
        rac_ip_seccion: '',
        rac_media_especialidad: '',
        rac_media_anio: '',
        rac_media_secciones: '',
        rac_asignaciones_media: [],
        rac_ea_materia: '',
        rac_ea_periodo_grupo: '',
        rac_asignaciones_esp_adulto: []
    };

    const atiende = (document.getElementById('wp-atiende-matricula')?.value || 'NO').toUpperCase();
    if (atiende !== 'SI') return vacio;

    const etapa = obtenerEtapaPedagogicaActivaRac();
    if (etapa === 'INICIAL_PRIMARIA') {
        const selGrado = document.getElementById('wp-rac-ip-grado')?.value || '';
        const gradoOtro = document.getElementById('wp-rac-ip-grado-otro')?.value || '';
        const gradoFinal = (selGrado === 'OTRO' ? gradoOtro : selGrado).trim().toUpperCase();
        const seccionFinal = (document.getElementById('wp-rac-ip-seccion')?.value || '').trim().toUpperCase();
        return {
            ...vacio,
            rac_etapa_pedagogica: 'INICIAL_PRIMARIA',
            rac_ip_grado: gradoFinal,
            rac_ip_seccion: seccionFinal
        };
    }

    if (etapa === 'MEDIA') {
        const rows = Array.from(document.querySelectorAll('#lista-renglones-rac-media .renglon-rac-media'));
        const items = rows.map(r => {
            const especialidad = (r.querySelector('.rac-media-esp')?.value || '').trim().toUpperCase();
            const anios = Array.from(r.querySelectorAll('.chip-anio-media'))
                .filter(b => b.dataset.activo === '1')
                .map(b => b.dataset.anio);
            const secciones = (r.querySelector('.rac-media-sec')?.value || '').trim().toUpperCase();
            return { especialidad, anios, secciones };
        }).filter(it => it.especialidad || it.anios.length > 0 || it.secciones);

        let espStr = '';
        let anioStr = '';
        let secStr = '';
        if (items.length === 1) {
            espStr = items[0].especialidad;
            anioStr = items[0].anios.join(', ');
            secStr = items[0].secciones;
        } else if (items.length > 1) {
            espStr = items.map(it => it.especialidad).join(' / ');
            anioStr = items.map(it => `${it.especialidad}: ${it.anios.join(', ')}`).join(' / ');
            secStr = items.map(it => `${it.especialidad}: ${it.secciones}`).join(' / ');
        }

        const inpEspGlobal = document.getElementById('wp-especialidad-imparte');
        if (inpEspGlobal && espStr) inpEspGlobal.value = espStr;

        return {
            ...vacio,
            rac_etapa_pedagogica: 'MEDIA',
            rac_media_especialidad: espStr,
            rac_media_anio: anioStr,
            rac_media_secciones: secStr,
            rac_asignaciones_media: items
        };
    }

    if (etapa === 'ESPECIAL_ADULTO') {
        const rows = Array.from(document.querySelectorAll('#lista-renglones-rac-ea .renglon-rac-ea'));
        const items = rows.map(r => {
            const materia = (r.querySelector('.rac-ea-mat')?.value || '').trim().toUpperCase();
            const periodo_grupo = (r.querySelector('.rac-ea-per')?.value || '').trim().toUpperCase();
            return { materia, periodo_grupo };
        }).filter(it => it.materia || it.periodo_grupo);

        let matStr = '';
        let perStr = '';
        if (items.length === 1) {
            matStr = items[0].materia;
            perStr = items[0].periodo_grupo;
        } else if (items.length > 1) {
            matStr = items.map(it => it.materia).join(' / ');
            perStr = items.map(it => `${it.materia}: ${it.periodo_grupo}`).join(' / ');
        }

        const inpEspGlobal = document.getElementById('wp-especialidad-imparte');
        if (inpEspGlobal && matStr) inpEspGlobal.value = matStr;

        return {
            ...vacio,
            rac_etapa_pedagogica: 'ESPECIAL_ADULTO',
            rac_ea_materia: matStr,
            rac_ea_periodo_grupo: perStr,
            rac_asignaciones_esp_adulto: items
        };
    }

    return vacio;
}

export function evaluarEstadoPedagogicoRac(emp) {
    const atiende = String(emp?.['atiende-matricula'] || emp?.['ATIENDE MATRICUAL'] || '').trim().toUpperCase();
    if (atiende !== 'SI') {
        return { requiere: false, completo: true, pendiente: false, resumen: '' };
    }

    const ipG = String(emp.rac_ip_grado || emp['GRADO QUE IMPARTE EL DOCENTE'] || '').trim();
    const ipS = String(emp.rac_ip_seccion || emp['SECCIÓN'] || '').trim();
    if (ipG && ipS) {
        return { requiere: true, completo: true, pendiente: false, resumen: `${ipG} — SECC: ${ipS}` };
    }

    const mE = String(emp.rac_media_especialidad || emp['ESPECIALIDAD QUE IMPARTE EL DOCENTE'] || '').trim();
    const mA = String(emp.rac_media_anio || emp['AÑO'] || '').trim();
    const mS = String(emp.rac_media_secciones || emp['SECCIONES'] || '').trim();
    if (mE && mA && mS) {
        return { requiere: true, completo: true, pendiente: false, resumen: `${mE} | AÑOS: ${mA} | SECC: ${mS}` };
    }

    const eaM = String(emp.rac_ea_materia || emp['MATERIA QUE IMPARTE O ESPECIALIDAD'] || '').trim();
    const eaP = String(emp.rac_ea_periodo_grupo || emp['PERIODO O GRUPO'] || '').trim();
    if (eaM && eaP) {
        return { requiere: true, completo: true, pendiente: false, resumen: `${eaM} — ${eaP}` };
    }

    return { requiere: true, completo: false, pendiente: true, resumen: '' };
}

function actualizarBannerProgresoPedagogicoRac(listaPersonal, codigoDEA) {
    const banner = document.getElementById('banner-progreso-pedagogico-rac');
    const texto = document.getElementById('texto-progreso-pedagogico-rac');
    const btn = document.getElementById('btn-filtrar-pendientes-rac');
    if (!banner || !texto) return;

    const esPlanta = Boolean(
        String(codigoDEA || '').toUpperCase().startsWith('0012') ||
        window.sgh_user_data?.rol === 'plantadmin' ||
        window.currentPlantelInfo?.es_planta ||
        window.currentPlantelInfo?.denominacion === 'SEDE ADMINISTRATIVA'
    );
    if (esPlanta || !Array.isArray(listaPersonal) || listaPersonal.length === 0) {
        banner.style.display = 'none';
        window._filtroSoloPendientesRac = false;
        return;
    }

    let totalFrenteAlumnos = 0;
    let totalPendientes = 0;
    listaPersonal.forEach(emp => {
        const est = evaluarEstadoPedagogicoRac(emp);
        if (est.requiere) {
            totalFrenteAlumnos++;
            if (est.pendiente) totalPendientes++;
        }
    });

    if (totalFrenteAlumnos === 0) {
        banner.style.display = 'none';
        window._filtroSoloPendientesRac = false;
        return;
    }

    banner.style.display = 'flex';
    if (totalPendientes > 0) {
        banner.style.background = '#fffbeb';
        banner.style.border = '1px solid #fcd34d';
        texto.style.color = '#92400e';
        texto.innerHTML = `⚠️ <strong>Detalle Pedagógico RAC pendiente:</strong> faltan <strong>${totalPendientes}</strong> de <strong>${totalFrenteAlumnos}</strong> docentes frente a alumnos por completar su grado, año o período y sección.`;
        if (btn) {
            btn.style.display = 'inline-block';
            btn.textContent = window._filtroSoloPendientesRac ? '✕ Ver todos los funcionarios' : `⚠️ Ver solo pendientes (${totalPendientes})`;
        }
        if (window._filtroSoloPendientesRac) {
            aplicarFiltroTablaPendientesRac(true);
        }
    } else {
        window._filtroSoloPendientesRac = false;
        banner.style.background = '#ecfdf5';
        banner.style.border = '1px solid #a7f3d0';
        texto.style.color = '#065f46';
        texto.innerHTML = `✅ <strong>Detalle Pedagógico RAC al 100%:</strong> todos los docentes frente a alumnos (<strong>${totalFrenteAlumnos} de ${totalFrenteAlumnos}</strong>) tienen su información pedagógica completa.`;
        if (btn) btn.style.display = 'none';
    }
}

function aplicarFiltroTablaPendientesRac(soloPendientes) {
    const tbody = document.getElementById('tbody-personal-existente');
    if (!tbody) return;
    tbody.querySelectorAll('tr').forEach(r => {
        if (r.cells.length <= 1) return;
        if (!soloPendientes) {
            r.style.display = '';
        } else {
            r.style.display = (r.dataset.pendienteRac === 'true') ? '' : 'none';
        }
    });
}

export function toggleFiltroPendientesRac() {
    window._filtroSoloPendientesRac = !window._filtroSoloPendientesRac;
    if (window._filtroSoloPendientesRac) {
        window._filtroSoloPendientesBienestar = false;
    }
    const btn = document.getElementById('btn-filtrar-pendientes-rac');
    const bannerFiltro = document.getElementById('container-filtro-activo');
    const textoFiltro = document.getElementById('texto-filtro-activo');

    if (window._filtroSoloPendientesRac) {
        aplicarFiltroTablaPendientesRac(true);
        if (btn) btn.textContent = '✕ Ver todos los funcionarios';
        if (bannerFiltro && textoFiltro) {
            textoFiltro.textContent = '⚠️ Filtrado: Docentes con Detalle pedagógico incompleto';
            bannerFiltro.style.display = 'flex';
        }
    } else {
        if (window.limpiarFiltrosPersonal) window.limpiarFiltrosPersonal();
        else aplicarFiltroTablaPendientesRac(false);
    }
    actualizarBannerProgresoPedagogicoRac(window._personalPlantelData || [], window.currentPlantelDEA);
    actualizarBannerProgresoBienestarSocial(window._personalPlantelData || []);
}

export function evaluarEstadoBienestarSocial(emp) {
    const esValorValido = (val, esTalla = false) => {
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

    const faltantes = [];
    const tallasFaltan = [];
    if (!esValorValido(camisa, true)) tallasFaltan.push('Camisa');
    if (!esValorValido(pantalon, true)) tallasFaltan.push('Pantalón');
    if (!esValorValido(zapato, true)) tallasFaltan.push('Zapato');
    if (tallasFaltan.length > 0) faltantes.push(`Tallas (${tallasFaltan.join(', ')})`);

    if (!esValorValido(actDep) || !esValorValido(actCul)) {
        faltantes.push('Actividades Deportivas y Culturales');
    }

    if (!esValorValido(tipoViv) || !esValorValido(condViv) || !esValorValido(matViv)) {
        faltantes.push('Vivienda');
    }

    if (!esValorValido(discap)) {
        faltantes.push('Salud');
    }

    if (faltantes.length > 0) {
        return { completo: false, pendiente: true, faltantes, resumen: '' };
    }

    return {
        completo: true,
        pendiente: false,
        faltantes: [],
        resumen: `Tallas: ${String(camisa).trim()}/${String(pantalon).trim()}/${String(zapato).trim()} | Vivienda: ${String(tipoViv).trim()} (${String(condViv).trim()})`
    };
}

function aplicarFiltroTablaPendientesBienestar(soloPendientes) {
    const tbody = document.getElementById('tbody-personal-existente');
    if (!tbody) return;
    tbody.querySelectorAll('tr').forEach(r => {
        if (r.cells.length <= 1) return;
        if (!soloPendientes) {
            r.style.display = '';
        } else {
            r.style.display = (r.dataset.pendienteBienestar === 'true') ? '' : 'none';
        }
    });
}

function actualizarBannerProgresoBienestarSocial(listaPersonal) {
    const banner = document.getElementById('banner-progreso-bienestar-social');
    const texto = document.getElementById('texto-progreso-bienestar-social');
    const btn = document.getElementById('btn-filtrar-pendientes-bienestar');
    if (!banner || !texto) return;

    if (!Array.isArray(listaPersonal) || listaPersonal.length === 0) {
        banner.style.display = 'none';
        window._filtroSoloPendientesBienestar = false;
        return;
    }

    let totalPersonal = 0;
    let totalPendientes = 0;
    listaPersonal.forEach(emp => {
        const ced = String(emp?.['cedula-identidad'] || emp?.cedula || '').trim();
        const nom = String(emp?.['nombre-apellido'] || emp?.nombres || emp?.nombre || '').trim();
        if (!ced && !nom) return;
        totalPersonal++;
        const est = evaluarEstadoBienestarSocial(emp);
        if (est.pendiente) totalPendientes++;
    });

    if (totalPersonal === 0) {
        banner.style.display = 'none';
        window._filtroSoloPendientesBienestar = false;
        return;
    }

    banner.style.display = 'flex';
    if (totalPendientes > 0) {
        banner.style.background = '#fff7ed';
        banner.style.border = '1px solid #fdba74';
        texto.style.color = '#9a3412';
        texto.innerHTML = `⚠️ <strong>Datos Bienestar Social incompletos:</strong> faltan <strong>${totalPendientes}</strong> de <strong>${totalPersonal}</strong> funcionarios por completar (Tallas, Actividades Deportivas y Culturales, Vivienda o Salud).`;
        if (btn) {
            btn.style.display = 'inline-block';
            btn.textContent = window._filtroSoloPendientesBienestar ? '✕ Ver todos los funcionarios' : `⚠️ Ver incompletos Bienestar (${totalPendientes})`;
        }
        if (window._filtroSoloPendientesBienestar) {
            aplicarFiltroTablaPendientesBienestar(true);
        }
    } else {
        window._filtroSoloPendientesBienestar = false;
        banner.style.background = '#ecfdf5';
        banner.style.border = '1px solid #a7f3d0';
        texto.style.color = '#065f46';
        texto.innerHTML = `✅ <strong>Datos Bienestar Social al 100%:</strong> todos los funcionarios (<strong>${totalPersonal} de ${totalPersonal}</strong>) tienen completos sus datos de Tallas, Actividades Deportivas y Culturales, Vivienda y Salud.`;
        if (btn) btn.style.display = 'none';
    }
}

export function toggleFiltroPendientesBienestar() {
    window._filtroSoloPendientesBienestar = !window._filtroSoloPendientesBienestar;
    if (window._filtroSoloPendientesBienestar) {
        window._filtroSoloPendientesRac = false;
    }
    const btn = document.getElementById('btn-filtrar-pendientes-bienestar');
    const bannerFiltro = document.getElementById('container-filtro-activo');
    const textoFiltro = document.getElementById('texto-filtro-activo');

    if (window._filtroSoloPendientesBienestar) {
        aplicarFiltroTablaPendientesBienestar(true);
        if (btn) btn.textContent = '✕ Ver todos los funcionarios';
        if (bannerFiltro && textoFiltro) {
            textoFiltro.textContent = '⚠️ Filtrado: Funcionarios con Datos Bienestar Social incompleto';
            bannerFiltro.style.display = 'flex';
        }
    } else {
        if (window.limpiarFiltrosPersonal) window.limpiarFiltrosPersonal();
        else aplicarFiltroTablaPendientesBienestar(false);
    }
    actualizarBannerProgresoPedagogicoRac(window._personalPlantelData || [], window.currentPlantelDEA);
    actualizarBannerProgresoBienestarSocial(window._personalPlantelData || []);
}

export function calcularSelloSolvenciaPlantel(listaPersonal = [], codigoDEA = '', infoPlantel = null) {
    const deaUp = String(codigoDEA || '').trim().toUpperCase();
    const pRefInfo = infoPlantel || window.currentPlantelInfo || {};
    const esPlanta = Boolean(
        deaUp.startsWith('0012') ||
        pRefInfo.es_planta ||
        pRefInfo.denominacion === 'SEDE ADMINISTRATIVA' ||
        window.sgh_user_data?.rol === 'plantadmin'
    );

    let totalPersonal = 0;
    let bienCompletos = 0;
    let bienPendientes = 0;
    let docentesAula = 0;
    let racCompletos = 0;
    let racPendientes = 0;

    (Array.isArray(listaPersonal) ? listaPersonal : []).forEach(emp => {
        const ced = String(emp?.['cedula-identidad'] || emp?.cedula || emp?.['CEDULA'] || emp?.['CÉDULA'] || '').trim();
        const nom = String(emp?.['nombre-apellido'] || emp?.['apellidos-nombres'] || emp?.nombres || emp?.nombre || '').trim();
        if (!ced && !nom) return;
        if (ced === '123' || ced === '12345678' || nom.length < 2) return;

        totalPersonal++;
        const estBien = evaluarEstadoBienestarSocial(emp);
        if (estBien.completo) bienCompletos++;
        else bienPendientes++;

        if (!esPlanta) {
            const estRac = evaluarEstadoPedagogicoRac(emp);
            if (estRac.requiere) {
                docentesAula++;
                if (estRac.completo) racCompletos++;
                else racPendientes++;
            }
        }
    });

    const sinPersonal = totalPersonal === 0;
    const solventeRac = esPlanta ? (!sinPersonal) : (!sinPersonal && racPendientes === 0);
    const solventeBienestar = !sinPersonal && bienPendientes === 0;
    const solventeAmbos = solventeRac && solventeBienestar;

    return {
        totalPersonal,
        bienCompletos,
        bienPendientes,
        docentesAula,
        racCompletos,
        racPendientes,
        sinPersonal,
        solventeRac,
        solventeBienestar,
        solventeAmbos,
        esPlanta,
        fecha_actualizacion: new Date().toISOString()
    };
}

export function obtenerColumnasExcelRacPedagogico(emp) {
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

    // Respaldo inteligente para registros previos aún no editados cuando el nivel/modalidad es puro
    const etapa = String(emp.rac_etapa_pedagogica || '').trim().toUpperCase();
    const nivRaw = String(emp['nivel-modalidad'] || emp['NIVEL O MODALIDAD'] || '').trim().toUpperCase();
    const espLegado = String(emp['especialidad-imparte'] || '').trim();

    if (!etapa && !ipGrado && !mediaAnio && !eaPer && espLegado && espLegado.toUpperCase() !== 'AULA INTEGRAL') {
        const tipoNiv = clasificarNivelModalidadRac(nivRaw);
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

window.seleccionarEtapaRacUI = seleccionarEtapaRacUI;
window.onRacIpGradoChangeUI = onRacIpGradoChangeUI;
window.toggleChipSeccionIp = toggleChipSeccionIp;
window.agregarRenglonRacMediaUI = agregarRenglonRacMediaUI;
window.agregarRenglonRacEaUI = agregarRenglonRacEaUI;
window.toggleFiltroPendientesRac = toggleFiltroPendientesRac;
window.toggleFiltroPendientesBienestar = toggleFiltroPendientesBienestar;
window.validarHorasDocenteUI = function (forzar = false) {
    verificarTopeHorasDocente(forzar);
    if (forzar) {
        const cedVal = document.getElementById('wp-cedula')?.value;
        if (cedVal) verificarCedulaEnOtroPlantel(cedVal, 'blur');
    }
};

// Helpers de validación y cálculo en UI
window.validarCedulaUI = function () {
    const nac = document.getElementById('wp-nacionalidad')?.value;
    const cedInp = document.getElementById('wp-cedula');
    if (!cedInp) return;
    const cedNorm = String(cedInp.value || '').trim().replace(/[^0-9]/g, '');
    if (window._cedulaConfirmadaOtroPlantel && cedNorm !== window._cedulaConfirmadaOtroPlantel) {
        window._cedulaConfirmadaOtroPlantel = null;
    }
    let val = parseInt(cedInp.value);
    if (isNaN(val)) return;

    if (nac === 'V') {
        if (val < 1000000) cedInp.setCustomValidity("Cédula V mínima es 1000000");
        else if (val > 38000000) cedInp.setCustomValidity("Cédula V máxima es 38000000");
        else cedInp.setCustomValidity("");
    } else if (nac === 'E') {
        if (val < 80000000) cedInp.setCustomValidity("Cédula E mínima es 80000000");
        else if (val > 85000000) cedInp.setCustomValidity("Cédula E máxima es 85000000");
        else cedInp.setCustomValidity("");
    }
    cedInp.reportValidity();
};

window.calcularEdadUI = function () {
    const fecha = document.getElementById('wp-nacimiento')?.value;
    if (!fecha) return;
    const nacimiento = new Date(fecha);
    const hoy = new Date();
    let edad = hoy.getFullYear() - nacimiento.getFullYear();
    const m = hoy.getMonth() - nacimiento.getMonth();
    if (m < 0 || (m === 0 && hoy.getDate() < nacimiento.getDate())) edad--;
    const el = document.getElementById('wp-edad');
    if (el) el.value = edad > 0 ? edad : 0;
};

window.calcularAntiguedadUI = function () {
    const fecha = document.getElementById('wp-fecha-ingreso')?.value;
    if (!fecha) return;
    const ingreso = new Date(fecha);
    const hoy = new Date();
    let ant = hoy.getFullYear() - ingreso.getFullYear();
    const m = hoy.getMonth() - ingreso.getMonth();
    if (m < 0 || (m === 0 && hoy.getDate() < ingreso.getDate())) ant--;
    const el = document.getElementById('wp-antiguedad');
    if (el) el.value = ant > 0 ? ant : 0;
};

// --- MODAL Y CONTROL DE TRASLADOS (FICHA VIAJERA) ---
export function abrirModalTraslado() {
    if (window._modoSupervision) {
        if (window.showAlert) window.showAlert("Modo Supervisión", "Está en modo de supervisión (solo lectura). No se pueden realizar traslados ni incorporaciones.", "info");
        return;
    }
    if (window._requierePaso1) {
        if (window.showAlert) window.showAlert("Paso 1 Obligatorio", "Debe registrar y guardar la matrícula del plantel antes de incorporar personal por traslado.", "warning");
        return;
    }
    let modoDespliegue = 'TOTAL';
    try {
        const sessionConfig = sessionStorage.getItem('sgh_despliegue_config');
        if (sessionConfig) {
            const parsed = JSON.parse(sessionConfig);
            if (parsed && parsed.modo_operacion) modoDespliegue = parsed.modo_operacion;
        }
    } catch(e) {}
    if (modoDespliegue === 'SOLO_MATRICULA') {
        if (window.showAlert) window.showAlert("Operación No Permitida", "El modo de despliegue actual no permite incorporar personal.", "warning");
        return;
    }
    const modal = document.getElementById('modal-incorporar-traslado');
    if (!modal) return;
    const inpCed = document.getElementById('inp-cedula-traslado');
    const contenedor = document.getElementById('contenedor-resultado-traslado');
    if (inpCed) inpCed.value = '';
    if (contenedor) contenedor.innerHTML = '';
    modal.style.display = 'flex';
    if (inpCed) setTimeout(() => inpCed.focus(), 100);
}

export function cerrarModalTraslado() {
    const modal = document.getElementById('modal-incorporar-traslado');
    if (modal) modal.style.display = 'none';
}

export async function buscarFichaTraslado(cedulaInput, nac = 'V') {
    const cedula = (cedulaInput || '').trim();
    if (!cedula) {
        showToast("Por favor, ingrese un número de cédula válido.", "warning");
        return;
    }

    const contenedor = document.getElementById('contenedor-resultado-traslado');
    if (!contenedor) return;

    contenedor.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: center; gap: 10px; padding: 25px; color: #475569;">
            <div class="spinner" style="width: 24px; height: 24px; border: 3px solid #cbd5e1; border-top-color: #0284c7; border-radius: 50%; animation: spin 0.8s linear infinite;"></div>
            <span>Consultando archivo de traslados...</span>
        </div>
    `;

    try {
        // 1. Direct doc lookup en personal_traslados (Exactamente 1 lectura de Firestore)
        let snapTraslado = await getDoc(doc(db, "personal_traslados", cedula));
        if (!snapTraslado.exists() && nac) {
            snapTraslado = await getDoc(doc(db, "personal_traslados", `${nac}-${cedula}`));
        }

        if (snapTraslado.exists()) {
            const ficha = snapTraslado.data();
            const funcionario = ficha.datos_funcionario || {};
            const nombre = (ficha.nombre || funcionario.nombres || funcionario['nombre-apellido'] || '').toUpperCase();
            const cargo = ficha.cargo || funcionario.cargo || 'N/A';
            const rac = ficha.codigoRAC || funcionario['codigo-rac'] || 'N/A';
            const deaOrigen = ficha.plantel_origen_dea || 'DESCONOCIDO';
            const fechaStr = ficha.fecha_traslado ? new Date(ficha.fecha_traslado).toLocaleDateString() : 'Reciente';

            contenedor.innerHTML = `
                <div style="background: #f0fdf4; border: 1.5px solid #86efac; border-radius: 12px; padding: 18px; margin-top: 15px; animation: fadeIn 0.2s ease;">
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 12px;">
                        <span style="font-size: 1.25rem;">✅</span>
                        <strong style="color: #166534; font-size: 0.95rem;">Ficha Viajera Encontrada</strong>
                    </div>
                    <div class="ficha-datos-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 0.88rem; color: #1e293b; background: white; padding: 12px; border-radius: 8px; border: 1px solid #bbf7d0;">
                        <div><strong>Funcionario:</strong> ${nombre}</div>
                        <div><strong>C.I.:</strong> ${cedula}</div>
                        <div><strong>Cargo:</strong> ${cargo}</div>
                        <div><strong>Código RAC:</strong> ${rac}</div>
                        <div><strong>Plantel de Origen:</strong> ${deaOrigen}</div>
                        <div><strong>Fecha Traslado:</strong> ${fechaStr}</div>
                    </div>
                    ${ficha.observaciones_traslado ? `<div style="margin-top: 10px; font-size: 0.82rem; color: #475569; font-style: italic;">Observación: "${ficha.observaciones_traslado}"</div>` : ''}
                    <div style="margin-top: 16px; display: flex; justify-content: flex-end;">
                        <button type="button" id="btn-confirmar-incorporar-traslado"
                            style="width: auto !important; background: #16a34a; color: white; border: none; padding: 10px 22px; border-radius: 8px; font-weight: 600; font-size: 0.9rem; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; box-shadow: 0 2px 8px rgba(22, 163, 74, 0.3) !important;">
                            <span>📥</span> Confirmar e Incorporar a esta Nómina
                        </button>
                    </div>
                </div>
            `;

            document.getElementById('btn-confirmar-incorporar-traslado').onclick = () => {
                cerrarModalTraslado();
                cargarEmpleadoEnFormulario(funcionario, null);

                window._esTraslado = true;
                window._datosTraslado = ficha;
                window._docIdEnEdicion = null;

                const bannerEdit = document.getElementById('banner-modo-edicion');
                const txtBanner = document.getElementById('texto-modo-edicion');
                const subBanner = document.getElementById('subtexto-modo-edicion');
                const iconSpan = document.getElementById('icono-modo-edicion');

                if (bannerEdit) {
                    bannerEdit.style.background = '#f0fdf4';
                    bannerEdit.style.borderColor = '#86efac';
                    if (txtBanner) {
                        txtBanner.style.color = '#166534';
                        txtBanner.textContent = `📥 Modo Traslado: Incorporando a ${nombre} (C.I. ${cedula})`;
                    }
                    if (subBanner) {
                        subBanner.style.color = '#15803d';
                        subBanner.textContent = `Procedencia: Plantel ${deaOrigen}. Asigne el cargo/función correspondiente y presione "INCORPORAR AL PLANTEL".`;
                    }
                    if (iconSpan) iconSpan.textContent = '📥';
                    bannerEdit.style.display = 'flex';
                }

                const btnSubmit = document.getElementById('btn-guardar-empleado-inline');
                if (btnSubmit) {
                    btnSubmit.textContent = "INCORPORAR AL PLANTEL";
                }

                const seccionRegistro = document.getElementById('seccion-registro-personal');
                if (seccionRegistro) {
                    seccionRegistro.style.display = 'block';
                    const headerOffset = 95;
                    const elementPosition = seccionRegistro.getBoundingClientRect().top;
                    const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
                    window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
                }

                showToast(`Ficha de ${nombre} cargada en formulario. Complete la asignación institucional.`, "info");
            };

            return;
        }

        // 2. Si no está en personal_traslados, verificar si está activo en cargos_personal (Cero-Cost: query limit 1)
        const posiblesCedulas = [cedula, `${nac}-${cedula}`, `${nac}${cedula}`];
        let snapActivo = await getDocs(query(collection(db, "cargos_personal"), where("cedula", "in", posiblesCedulas), limit(1)));
        if (snapActivo.empty) {
            try {
                const snapDoc = await getDoc(doc(db, "cargos_personal", cedula));
                if (snapDoc.exists()) {
                    snapActivo = { empty: false, docs: [snapDoc] };
                }
            } catch(eDoc) {}
        }

        if (!snapActivo.empty) {
            const dataActivo = snapActivo.docs[0].data();
            const deaActivo = dataActivo['codigo-plantel'] || dataActivo.codigoDEA || 'OTRO PLANTEL';
            const nomActivo = (dataActivo.nombres || dataActivo['nombre-apellido'] || '').toUpperCase();

            let deaActual = window.currentPlantelDEA || '';
            if (!deaActual && window.sgh_user_data?.jerarquia?.plantel_codigo) {
                deaActual = window.sgh_user_data.jerarquia.plantel_codigo;
            }

            if (deaActivo === deaActual) {
                contenedor.innerHTML = `
                    <div style="background: #eff6ff; border: 1.5px solid #93c5fd; border-radius: 12px; padding: 18px; margin-top: 15px; animation: fadeIn 0.2s ease;">
                        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                            <span style="font-size: 1.25rem;">ℹ️</span>
                            <strong style="color: #1e40af; font-size: 0.95rem;">Funcionario Ya Registrado en este Plantel</strong>
                        </div>
                        <p style="margin: 0; font-size: 0.88rem; color: #334155;">
                            El funcionario <strong>${nomActivo}</strong> (C.I. ${cedula}) ya forma parte de la plantilla activa de este plantel. Si desea modificar sus datos, búsquelo en la tabla inferior y use el botón <strong>Editar</strong>.
                        </p>
                    </div>
                `;
            } else {
                contenedor.innerHTML = `
                    <div style="background: #fffbeb; border: 1.5px solid #fcd34d; border-radius: 12px; padding: 18px; margin-top: 15px; animation: fadeIn 0.2s ease;">
                        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                            <span style="font-size: 1.25rem;">⚠️</span>
                            <strong style="color: #92400e; font-size: 0.95rem;">Funcionario Activo en Otro Plantel</strong>
                        </div>
                        <p style="margin: 0 0 10px; font-size: 0.88rem; color: #334155;">
                            El funcionario <strong>${nomActivo}</strong> (C.I. ${cedula}) figura como <strong>ACTIVO</strong> en el plantel <strong>${deaActivo}</strong>.
                        </p>
                        <p style="margin: 0; font-size: 0.84rem; color: #78350f; background: #fef3c7; padding: 8px 12px; border-radius: 6px;">
                            📌 <strong>Instrucción:</strong> Para que este plantel pueda incorporarlo, la Dirección del plantel de origen (<strong>${deaActivo}</strong>) debe primero desincorporarlo seleccionando el motivo <strong>"TRASLADO A OTRO PLANTEL"</strong>.
                        </p>
                    </div>
                `;
            }
            return;
        }

        // 3. No existe ni en traslados ni en cargos_personal (Cero colados no autorizados)
        contenedor.innerHTML = `
            <div style="background: #fef2f2; border: 1.5px solid #fca5a5; border-radius: 12px; padding: 18px; margin-top: 15px; animation: fadeIn 0.2s ease;">
                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                    <span style="font-size: 1.25rem;">🚫</span>
                    <strong style="color: #991b1b; font-size: 0.95rem;">Funcionario No Encontrado</strong>
                </div>
                <p style="margin: 0 0 10px; font-size: 0.88rem; color: #334155;">
                    No existe ningún registro de nómina ni ficha de traslado asociada a la cédula <strong>${cedula}</strong>.
                </p>
                <div style="font-size: 0.82rem; color: #7f1d1d; background: #fee2e2; padding: 8px 12px; border-radius: 6px;">
                    🔒 <strong>Acceso Restringido:</strong> En este despliegue de actualización solo se admiten modificaciones de nómina existente y traslados certificados. La incorporación de nuevo ingreso no registrado en la base de datos central debe ser canalizada a través de Gestión Humana.
                </div>
            </div>
        `;

    } catch (err) {
        console.error("Error buscando ficha de traslado:", err);
        contenedor.innerHTML = `
            <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 14px; margin-top: 15px; color: #b91c1c; font-size: 0.88rem;">
                Error al consultar ficha: ${err.message}
            </div>
        `;
    }
}

window.buscarFichaTrasladoUI = function () {
    const nac = document.getElementById('sel-nac-traslado')?.value || 'V';
    const numRaw = document.getElementById('inp-cedula-traslado')?.value?.trim() || '';
    if (!numRaw) {
        showToast("Por favor, ingrese el número de cédula.", "warning");
        return;
    }
    const soloNumeros = numRaw.replace(/\D/g, '');
    if (!soloNumeros) {
        showToast("El número de cédula debe contener solo dígitos.", "warning");
        return;
    }
    buscarFichaTraslado(soloNumeros, nac);
};

// Asignaciones globales a window
window.abrirFormularioNuevoPersonal = abrirFormularioNuevoPersonal;
window.mostrarFormularioPersonal = mostrarFormularioPersonal;
window.cerrarFormularioPersonal = cerrarFormularioPersonal;
window.limpiarFormularioPersonal = limpiarFormularioPersonal;
window.calcularEdadWizard = calcularEdadWizard;
window.calcularAntiguedadWizard = calcularAntiguedadWizard;
window.validarFormularioPersonal = validarFormularioPersonal;
window.guardarPersonalInline = guardarPersonalInline;
window.poblarCatalogosGenerales = poblarCatalogosGenerales;
window.initCascadaPersonal = initCascadaPersonal;
window.getCargoWizardValue = getCargoWizardValue;
window.getCodigoCargoWizardValue = getCodigoCargoWizardValue;
window.cargarEmpleadoEnFormulario = cargarEmpleadoEnFormulario;
window.mostrarModalEliminarPersonal = mostrarModalEliminarPersonal;
window.abrirModalTraslado = abrirModalTraslado;
window.cerrarModalTraslado = cerrarModalTraslado;
window.buscarFichaTraslado = buscarFichaTraslado;
window.cargarPersonalExistente = cargarPersonalExistente;

poblarCatalogosGenerales();
initCascadaPersonal();


function solicitarModoExportacionPlantelSupervision(dea) {
    return new Promise((resolve) => {
        const prev = document.getElementById('modal-modo-descarga-plantel');
        if (prev) prev.remove();

        const overlay = document.createElement('div');
        overlay.id = 'modal-modo-descarga-plantel';
        overlay.style.cssText = 'position: fixed; inset: 0; background: rgba(15,23,42,0.58); backdrop-filter: blur(2px); z-index: 10010; display: flex; align-items: center; justify-content: center; padding: 16px;';

        overlay.innerHTML = `
            <div style="background: #ffffff; border: 1px solid #cbd5e1; border-radius: 14px; max-width: 460px; width: 100%; padding: 24px; box-shadow: 0 20px 40px rgba(0,0,0,0.25); font-family: inherit;">
                <h3 style="margin: 0 0 8px; font-size: 1.15rem; color: #1e293b; display: flex; align-items: center; gap: 8px;">
                    <span>📥</span> Descargar Nómina del Plantel ${dea || ''}
                </h3>
                <p style="margin: 0 0 18px; font-size: 0.88rem; color: #64748b; line-height: 1.45;">
                    Como usuario de Zona / Administrador, elija el origen de los datos para este archivo Excel:
                </p>
                <div style="display: flex; flex-direction: column; gap: 10px; margin-bottom: 16px;">
                    <button type="button" id="btn-modo-plantel-corte"
                        style="width: 100% !important; box-shadow: none !important; padding: 12px 16px; border-radius: 10px; border: 1.5px solid #16a34a; background: #f0fdf4; color: #166534; font-weight: 700; font-size: 0.9rem; cursor: pointer; text-align: left; display: flex; align-items: center; justify-content: space-between;">
                        <span>⚡ Descargar Corte Nocturno (11:00 p. m.)</span>
                        <span style="font-size: 0.74rem; background: #dcfce7; padding: 2px 8px; border-radius: 10px;">0 lecturas</span>
                    </button>
                    <button type="button" id="btn-modo-plantel-vivo"
                        style="width: 100% !important; box-shadow: none !important; padding: 12px 16px; border-radius: 10px; border: 1.5px solid #0284c7; background: #f0f9ff; color: #0369a1; font-weight: 700; font-size: 0.9rem; cursor: pointer; text-align: left; display: flex; align-items: center; justify-content: space-between;">
                        <span>🔄 Descargar en Vivo al minuto</span>
                        <span style="font-size: 0.74rem; background: #e0f2fe; padding: 2px 8px; border-radius: 10px;">Tiempo real</span>
                    </button>
                </div>
                <div style="display: flex; justify-content: flex-end;">
                    <button type="button" id="btn-modo-plantel-cancelar"
                        style="width: auto !important; box-shadow: none !important; padding: 8px 16px; border-radius: 8px; border: 1px solid #cbd5e1; background: #f8fafc; color: #475569; font-weight: 600; font-size: 0.85rem; cursor: pointer;">
                        Cancelar
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);
        const cerrar = (val) => { overlay.remove(); resolve(val); };
        overlay.addEventListener('click', (e) => { if (e.target === overlay) cerrar(null); });
        document.getElementById('btn-modo-plantel-corte')?.addEventListener('click', () => cerrar('CORTE'));
        document.getElementById('btn-modo-plantel-vivo')?.addEventListener('click', () => cerrar('VIVO'));
        document.getElementById('btn-modo-plantel-cancelar')?.addEventListener('click', () => cerrar(null));
    });
}

function descargarWorkbookFilasPlantel(filasExcel, dea, sufijoToast = '') {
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
    XLSX.utils.book_append_sheet(wb, ws, "Nómina Personal");

    const fechaHoy = new Date().toISOString().slice(0, 10);
    const codigoLimpio = (dea || 'PLANTEL').replace(/[^a-zA-Z0-9_-]/g, '_');
    const nombreArchivo = `Nomina_Personal_${codigoLimpio}_${fechaHoy}.xlsx`;

    XLSX.writeFile(wb, nombreArchivo);
    showToast(sufijoToast ? `Nómina descargada (${sufijoToast})` : "Nómina descargada con éxito en Excel", "success");
}

/**
 * Exportación exhaustiva de la nómina completa del plantel a Excel (.xlsx)
 * - Para Directores de Plantel / Despacho y Coordinadores Municipales: usa el Corte Nocturno (11:00 p. m., 0 lecturas).
 * - Para Usuarios de Zona y Superadmin: permite elegir entre Corte Nocturno (0 lecturas) o En Vivo al minuto.
 */
export async function exportarNominaExcel(modoForzado = null) {
    if (window._isExportingExcel) {
        console.warn("Exportación en curso, ignorando ejecución duplicada.");
        return;
    }

    let dea = window.currentPlantelDEA || '';
    if (!dea && window.sgh_user_data && window.sgh_user_data.jerarquia) {
        dea = window.sgh_user_data.jerarquia.plantel_codigo;
    }
    let stPlantelParsed = null;
    const stPlantel = localStorage.getItem('plantelSeleccionado');
    if (stPlantel) {
        try { stPlantelParsed = JSON.parse(stPlantel); } catch (e) { }
    }
    if (!dea && stPlantelParsed?.codigoDEA) {
        dea = stPlantelParsed.codigoDEA;
    }
    dea = String(dea || '').trim().toUpperCase();

    const rolActual = window.sgh_user_data?.rol || '';
    const esZonaOSuper = (rolActual === 'zonadmin' || rolActual === 'superadmin' || rolActual === 'admin');

    let modoElegido = modoForzado;
    if (!modoElegido) {
        if (esZonaOSuper) {
            modoElegido = await solicitarModoExportacionPlantelSupervision(dea);
            if (!modoElegido) return;
        } else {
            modoElegido = 'CORTE';
        }
    }

    window._isExportingExcel = true;

    let infoPlantel = window.currentPlantelInfo || stPlantelParsed || {};
    const valDOM = (id) => document.getElementById(id)?.value?.trim() || '';
    let pMunicipio = valDOM('inp-municipio')
        || infoPlantel.municipio
        || window.sgh_user_data?.jerarquia?.municipio
        || window.sgh_user_data?.municipio
        || '';

    // --- CANAL 1: DESCARGA DESDE CORTE NOCTURNO (0 LECTURAS DE NÓMINA) ---
    if (modoElegido === 'CORTE' && dea) {
        try {
            showToast("Preparando descarga desde el Corte Nocturno...", "info", 2500);
            const { filas, fechaCorteLegible } = await obtenerFilasDesdeCorteNocturno({
                municipio: pMunicipio,
                plantelCod: dea
            });
            if (Array.isArray(filas) && filas.length > 0) {
                descargarWorkbookFilasPlantel(filas, dea, `Corte Nocturno: ${fechaCorteLegible}`);
                setTimeout(() => { window._isExportingExcel = false; }, 1200);
                return;
            }
            // Si el plantel es recién creado hoy y aún no aparece en el corte de anoche, usar memoria si ya está cargada
            if (!window._personalPlantelData || window._personalPlantelData.length === 0) {
                window._isExportingExcel = false;
                showAlert("Aviso", "Este plantel no registra funcionarios en el último Corte Nocturno disponible.", "info");
                return;
            }
        } catch (errCorte) {
            console.warn("Aviso leyendo Corte Nocturno para plantel, verificando memoria local:", errCorte);
            if (!window._personalPlantelData || window._personalPlantelData.length === 0) {
                window._isExportingExcel = false;
                showAlert("Aviso", "No se pudo descargar el Corte Nocturno en este momento: " + (errCorte?.message || 'Error de conexión'), "warning");
                return;
            }
        }
    }

    // --- CANAL 2: DESCARGA EN VIVO AL MINUTO (O RESPALDO EN MEMORIA YA CARGADA) ---
    let fuentePersonalVivo = window._personalPlantelData;
    if (modoElegido === 'VIVO' && dea && (!Array.isArray(fuentePersonalVivo) || fuentePersonalVivo.length === 0 || window._personalPlantelLoadedDEA !== dea)) {
        try {
            showToast(`Consultando nómina en vivo del plantel ${dea}...`, "info", 3000);
            const snapVivo = await getDocs(query(collection(db, 'cargos_personal'), where('codigoDEA', '==', dea)));
            fuentePersonalVivo = snapVivo.docs.map(d => ({ _docId: d.id, ...d.data() }));
        } catch (errVivo) {
            window._isExportingExcel = false;
            showAlert("Error", "No se pudo consultar la nómina en vivo: " + (errVivo?.message || ''), "error");
            return;
        }
    }

    if (!fuentePersonalVivo || fuentePersonalVivo.length === 0) {
        window._isExportingExcel = false;
        showAlert("Aviso", "No hay registros de personal disponibles para exportar en este plantel.", "warning");
        return;
    }

    let pDenominacion = valDOM('inp-denominacion') || infoPlantel.denominacion || '';
    let pNombreNominal = valDOM('inp-nombre-nominal') || infoPlantel['nombre-plantel']?.nominal || valDOM('inp-nombre-plantel') || '';
    let pNuevoEponimo = valDOM('inp-nuevo-eponimo') || infoPlantel['nombre-plantel']?.['nuevo-eponimo'] || infoPlantel['nombre-plantel']?.nuevo_eponimo || '';
    if (pNuevoEponimo && (!isNaN(Number(pNuevoEponimo)) || pNuevoEponimo.startsWith('-') || /^-?\d+$/.test(pNuevoEponimo))) {
        pNuevoEponimo = pNombreNominal || pNuevoEponimo;
    }

    let pEstado = valDOM('inp-estado') || infoPlantel.estado || 'MÉRIDA';
    let pParroquia = valDOM('inp-parroquia') || infoPlantel.parroquia || '';

    let codDep = infoPlantel.codigos?.dependencia;
    if (Array.isArray(codDep)) codDep = codDep.join(', ');
    let pCodDependencia = valDOM('inp-cod-dependencia') || codDep || '';

    let pCodEstadistico = valDOM('inp-cod-estadistico') || infoPlantel.codigos?.estadistico || '';
    let pDependencia = valDOM('inp-dependencia-plantel') || infoPlantel.dependencia || '';
    let pNivelesMod = valDOM('inp-niveles-modalidades') || infoPlantel.nivel || '';
    let pTurnos = valDOM('inp-turnos-plantel') || infoPlantel['turno-plantel'] || '';
    let pUbicacion = valDOM('inp-ubicacion') || infoPlantel['ubicacion-geografica'] || '';

    if ((!pDenominacion || !pNombreNominal) && dea) {
        try {
            const snap = await getDoc(doc(db, 'planteles', dea.toUpperCase()));
            if (snap.exists()) {
                const dataP = snap.data();
                window.currentPlantelInfo = dataP;
                if (!pDenominacion) pDenominacion = dataP.denominacion || '';
                if (!pNombreNominal) pNombreNominal = dataP['nombre-plantel']?.nominal || '';
                if (!pNuevoEponimo || !isNaN(Number(pNuevoEponimo)) || pNuevoEponimo.startsWith('-')) {
                    pNuevoEponimo = dataP['nombre-plantel']?.['nuevo-eponimo'] || dataP['nombre-plantel']?.nuevo_eponimo || '';
                    if (pNuevoEponimo && (!isNaN(Number(pNuevoEponimo)) || pNuevoEponimo.startsWith('-'))) {
                        pNuevoEponimo = pNombreNominal || pNuevoEponimo;
                    }
                }
                if (!pEstado && dataP.estado) pEstado = dataP.estado;
                if (!pMunicipio && dataP.municipio) pMunicipio = dataP.municipio;
                if (!pParroquia && dataP.parroquia) pParroquia = dataP.parroquia;
                if (!pCodDependencia) {
                    let cDep = dataP.codigos?.dependencia;
                    if (Array.isArray(cDep)) cDep = cDep.join(', ');
                    pCodDependencia = cDep || '';
                }
                if (!pCodEstadistico) pCodEstadistico = dataP.codigos?.estadistico || '';
                if (!pDependencia) pDependencia = dataP.dependencia || '';
                if (!pNivelesMod) pNivelesMod = dataP.nivel || '';
                if (!pTurnos) pTurnos = dataP['turno-plantel'] || '';
                if (!pUbicacion) pUbicacion = dataP['ubicacion-geografica'] || '';
            }
        } catch (e) {
            console.warn("Aviso consultando datos del plantel para Excel:", e);
        }
    }

    // Mapeo exhaustivo de la totalidad de campos institucionales (descartando vacíos / huérfanos)
    const filasExcel = (fuentePersonalVivo || [])
        .filter(emp => {
            const ced = (emp['cedula-identidad'] || emp.cedula || emp['CEDULA'] || emp['CÉDULA'] || '').toString().trim();
            const nom = (emp['nombre-apellido'] || emp['apellidos-nombres'] || emp.nombre || emp.nombres || emp['NOMBRE'] || emp['NOMBRES'] || emp['APELLIDOS Y NOMBRES'] || emp['NOMBRE Y APELLIDO'] || '').toString().trim();
            return !!(ced || nom);
        })
        .map((emp, index) => {
            const cedulaNum = emp['cedula-identidad'] || emp.cedula || emp['CEDULA'] || emp['CÉDULA'] || '';
            const nacionalidad = emp['nacionalidad'] || (String(cedulaNum).startsWith('E') ? 'E' : 'V');
            const cedulaCompleta = emp['cedula_completa'] || (cedulaNum ? `${nacionalidad}-${cedulaNum}` : '');

            const priNombre = emp['primer-nombre'] || emp.primer_nombre || '';
            const segNombre = emp['segundo-nombre'] || emp.segundo_nombre || '';
            const priApellido = emp['primer-apellido'] || emp.primer_apellido || '';
            const segApellido = emp['segundo-apellido'] || emp.segundo_apellido || '';

            let nombreCompleto = emp['nombre-apellido'] || emp['apellidos-nombres'] || emp.nombre || emp.nombres || emp['NOMBRE'] || emp['NOMBRES'] || emp['APELLIDOS Y NOMBRES'] || emp['NOMBRE Y APELLIDO'] || '';
            if (!nombreCompleto) {
                nombreCompleto = `${priApellido} ${segApellido} ${priNombre} ${segNombre}`.trim().replace(/\s+/g, ' ');
            }

            const horasAcad = Number(emp['horas-academicas']) || 0;
            const horasAdmin = Number(emp['horas-administrativas']) || 0;
            const totalHoras = horasAcad + horasAdmin;

            return {
                'N°': index + 1,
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
                'Estado': pEstado || emp['estado'] || emp['ESTADO'] || 'MÉRIDA',
                'Municipio': pMunicipio || emp['municipio'] || emp['MUNICIPIO'] || '',
                'Parroquia': pParroquia || emp['parroquia'] || emp['PARROQUIA'] || '',
                'Denominación': pDenominacion,
                'Nombre Nominal': pNombreNominal,
                'Nuevo Epónimo': pNuevoEponimo,

                // 4. Ubicación Administrativa y Cargo
                'Código Plantel (DEA)': emp['codigo-plantel'] || emp.codigoDEA || dea,
                'Cód. Dependencia': pCodDependencia || emp['CODIGO DEPENDENCIA 1'] || '',
                'Cód. Estadístico': pCodEstadistico || emp['CODIGO ESTADISTICO'] || '',
                'Dependencia': pDependencia || emp['dependencia'] || emp['DEPENDENCIA'] || '',
                'Niveles-Modalidades': pNivelesMod || emp['NIVEL O MODALIDAD'] || '',
                'Turno(s)': pTurnos || emp['TURNOS DEL PLANTEL'] || '',
                'Ubicación Geográfica': pUbicacion || emp['UBICACIÓN GEOGRAFICA'] || '',
                'Ubicación Administrativa': emp['ubicacion-administrativa'] || emp['UBICACIÓN ADMINISTRATIVA'] || '',
                'Tipo de Personal': emp['tipo-personal'] || emp['TIPO PERSONAL'] || '',
                'Subcategoría': emp['subcategoria'] || emp['SUB CATEGORIA 1 TP'] || '',
                'Cargo': emp['cargo'] || emp['CARGO'] || '',
                'Oficina / Coordinación': emp['oficina'] || '',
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
                'Horas Académicas': horasAcad || Number(emp['HORAS ACADEMICAS']) || 0,
                'Horas Administrativas': horasAdmin || Number(emp['HORAS ADMINISTRATIVAS']) || 0,
                'Horas por Programar': Number(emp['horas-por-programar']) || Math.max(0, (Number(emp['horas-recibo']) || (Number(emp['horas-academicas'] || 0) + Number(emp['horas-administrativas'] || 0))) - ((horasAcad || Number(emp['HORAS ACADEMICAS']) || 0) + (horasAdmin || Number(emp['HORAS ADMINISTRATIVAS']) || 0))),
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

    try {
        const ws = XLSX.utils.json_to_sheet(filasExcel);

        // Ajuste automático de anchos de columna
        const colWidths = Object.keys(filasExcel[0] || {}).map(key => {
            const maxLen = Math.max(
                key.length,
                ...filasExcel.map(r => String(r[key] || '').length)
            );
            return { wch: Math.min(Math.max(maxLen + 2, 10), 45) };
        });
        ws['!cols'] = colWidths;

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Nómina Personal");

        const fechaHoy = new Date().toISOString().slice(0, 10);
        const codigoLimpio = (dea || 'PLANTEL').replace(/[^a-zA-Z0-9_-]/g, '_');
        const nombreArchivo = `Nomina_Personal_${codigoLimpio}_${fechaHoy}.xlsx`;

        XLSX.writeFile(wb, nombreArchivo);
        showToast("Nómina descargada con éxito en Excel", "success");
    } catch (err) {
        console.error("Error al exportar a Excel:", err);
        showAlert("Error", "No se pudo generar el archivo Excel: " + err.message, "error");
    } finally {
        setTimeout(() => {
            window._isExportingExcel = false;
        }, 1500);
    }
}
window.exportarNominaExcel = exportarNominaExcel;
window.cargarPersonalExistente = cargarPersonalExistente;
export { cargarPersonalExistente };
