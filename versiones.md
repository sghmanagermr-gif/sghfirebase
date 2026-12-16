# Historial de Versiones - SGH Firebase (Zero-Cost)

Este archivo constituye el registro cronológico y estructurado de todas las versiones del sistema SGH, detallando sintéticamente las características, mejoras, correcciones y novedades introducidas en cada entrega institucional.

---

### v2.38.23 (15 de Diciembre de 2026)

- **Conteo Unificado de Secciones / Aulas en Pizarra Escolar y Refuerzo de Persistencia en Vivo de Solvencia (`main.js`, `admin.js`, `index.html`, `package.json`, `ejecutar_corte_nocturno.mjs`):**
  - **Cálculo Unificado de Secciones / Aulas en Pizarra del Plantel (`webapp/src/main.js`):**
    - Se eliminó la condición excluyente (`if (totalSecciones === 0)`) que omitía las secciones de **Media General y Media Técnica** alojadas en `secciones-planes` cada vez que un plantel ya tenía secciones registradas en Educación Inicial o Primaria dentro de `matricula`.
    - La tarjeta **Secciones / Aulas** suma ahora cada nivel y modalidad de forma independiente y sin duplicaciones (Inicial `20000`, Primaria `21000`, Especial, Adultos y todos los planes de Media General y Técnica como `31059`, `31060` y menciones técnicas), igualando exactamente el total consolidado de la Ficha de Auditoría Rápida (validado en `OD11171405` - NER NO 585 / Alejandra Ramírez: `1` Preescolar + `6` Primaria + `5` Media General = **`12`** aulas activas).
  - **Refuerzo de Persistencia en Vivo de Solvencia RAC y Bienestar (`webapp/src/admin.js`):**
    - Se añadieron resguardos en `renderSolvenciaCompleta` y `abrirDetalleSolvenciaMunicipio` para aplicar automáticamente la caché en vivo de la sesión cuando sea más reciente que el corte base, y se aseguró en `actualizarSolvenciaEnVivo(null)` que el botón global conserve siempre visibles las 23 jurisdicciones y Planta Central sin quedar filtrado por el selector de la Pizarra.
  - **Operaciones de Rescate `correos_afectados` (11 al 15 de Diciembre de 2026):**
    - Regularización de acceso, verificación en Auth (`emailVerified: true`) y emisión de enlaces OOB `PASSWORD_RESET` para `padrebarilla@gmail.com` (`ON15631406`), `rachectorjosemenaguerrero@gmail.com` (`OD13711414`), `ib2016osunar@gmail.com` (`S1360D1414`), `auramarinasaavedradetorres@gmail.com` (`OD13071412`), `escuelafranciscoespejo26@gmail.com` (`OD16021405`) e `institucionbolivar2000@gmail.com` (`OD00661401`).

---

### v2.38.22 (13 de Diciembre de 2026)

- **Persistencia Inteligente entre Corte Nocturno (`resumen_estadisticas.json`) y Actualización en Vivo de Solvencia + Activación de Credenciales del Robot Nocturno (`admin.js`, `index.html`, `package.json`, `ejecutar_corte_nocturno.mjs`):**
  - **Prioridad Estricta a la Última Actualización de `resumen_estadisticas.json` (0 Lecturas Firestore):**
    - Se configuró la descarga sin caché del navegador (`cache: 'no-store'`) de `resumen_estadisticas.json` en `loadEstadisticas()`, eliminando la consulta innecesaria a `estadisticas/resumen_global` al entrar a la Pizarra (reservándola únicamente como respaldo si el archivo estático fallara).
    - Se incorporó `aplicarSolvenciaMasReciente()` y respaldo de sesión `guardarSolvenciaVivoEnSesion()` para que, cuando Zona Educativa o Superadmin ejecuten **Actualizar en Vivo**, las métricas frescas y la etiqueta `badge-origen-solvencia-global` se conserven al navegar entre la Pizarra y Solvencia mientras su marca de tiempo sea posterior a la fecha de `resumen_estadisticas.json`, sincronizando todas las variantes y alias de municipios; en cuanto se publique un `resumen_estadisticas.json` más reciente, prevalece automáticamente el nuevo archivo.
  - **Activación Completa del Robot Nocturno en GitHub Actions:**
    - Se registraron cifradas en GitHub Secrets las credenciales `FIREBASE_SERVICE_ACCOUNT` y `FIREBASE_REFRESH_TOKEN` para la generación y publicación diaria automática de `resumen_estadisticas.json` y los paquetes `.bin` del Corte Nocturno (11:00 p. m. VET / respaldo 4:15 a. m. VET).

---

### v2.38.21 (11 de Diciembre de 2026)

- **Ejecución de Corte Real en Vivo sobre Cloud Firestore, Regeneración Integral del Tablero de Solvencia y Paquetes Cifrados del Corte Nocturno, y Activación de la Tarjeta **Solvencia RAC y Bienestar** (`resumen_estadisticas.json`, `corte_nocturno/*.bin`, `admin.js`, `index.html`, `package.json`):**
  - **Extracción en Vivo Completa con "Separador de Libro" (11 de Diciembre de 2026):**
    - Se ejecutó `scripts/ejecutar_corte_nocturno.mjs --desde-cero` contra la base de datos viva de producción en un solo recorrido limpio (`1m 38s`), procesando **1.226 planteles válidos** y **28.828 cargos activos válidos** (consolidadas **1.228 instituciones** entre los 23 municipios y Planta Central).
    - Métricas reales consolidadas al corte (`2026-12-11T11:04:14.190Z`): **737 / 1.228 instituciones al 100 %** en ambos rubros, **9.286 / 13.399 docentes de aula** con Detalle Pedagógico RAC completo y **26.051 / 28.828 trabajadores** con Datos de Bienestar Social completos (validado el caso testigo `OD14321419` con `10/10` RAC y `25/25` Bienestar).
    - Regenerados los 24 paquetes binarios cifrados con `AES-256-GCM + GZIP` (`webapp/public/corte_nocturno/*.bin`, `4,36 MB`) y sincronizado `configuracion/solvencia_resumen` en Firestore.
  - **Habilitación Operativa del Módulo de Solvencia RAC y Bienestar (`mostrarModuloSolvencia = true`):**
    - Se habilitó la visibilidad de `#card-pizarra-solvencia` y `#admin-subnav-solvencia` en `admin.js` e `index.html` operando sobre `resumen_estadisticas.json` a costo de **0 lecturas Firestore** para todos los responsables (`superadmin`, `zonadmin` y `munadmin`), reservando las consultas en vivo únicamente para los botones explícitos de Zona Educativa y Superadmin.
  - **Operaciones de Rescate de Acceso (`correos_afectados`):**
    - Regularización de acceso, verificación de cuenta, aseguramiento de perfil `plaadmin` y emisión de enlaces OOB de restablecimiento de contraseña para `escuelaramonmorenoviloria@gmail.com` (`OD04191407`, Caracciolo Parra) y `escuelaemprendimientodaysimba@gmail.com` (`ON13841414`, Obispo Ramos de Lora) con 0 lecturas de Firestore.

---

### v2.38.20 (10 de Diciembre de 2026)

- **Guirnalda de Luces Navideñas Animadas Zero-Cost en Todos los Encabezados Unificados (`index.html`, `styles.css`, `package.json`):**
  - **Ambientación Navideña Institucional 100% CSS (0 Lecturas de Firestore / 0 Recursos Externos):**
    - Se incorporó la guirnalda luminosa `.sgh-luces-navidad` en el borde inferior de ambos encabezados globales (`#admin-header` para `superadmin`, `zonadmin` y `munadmin`; `#user-header` para `plaadmin` y `plantadmin`), compuesta por cordón verde curvo continuo en SVG embebido, casquillos metálicos superiores y 24 bombillos de cristal en cuatro tonos festivos (rojo navidad, verde esmeralda, dorado cálido y azul hielo) con animaciones de parpadeo desfasadas y no intrusivas (`pointer-events: none`).
    - Se añadieron reglas responsivas para pantallas móviles (`<= 640px`, espaciando los bombillos sin provocar desborde horizontal) e interruptor estacional inmediato (`body.sin-luces-navidad`) para su retiro en enero con un solo cambio de clase.

---

### v2.38.19 (10 de Diciembre de 2026)

- **Unificación del Encabezado Global para Directores y Planta Central, Motor de Paginación con "Separador de Libro" en Corte Nocturno y Ocultación Preventiva Temporal de la Tarjeta de Solvencia (`index.html`, `styles.css`, `main.js`, `admin.js`, `ejecutar_corte_nocturno.mjs`, `package.json`):**
  - **Encabezado Global Unificado en Planteles y Despachos (`#user-header`):**
    - Se sustituyó la antigua barra `.navbar` de `#lock-screen` por el encabezado fijo `<header id="user-header" class="admin-header">`, homologando al píxel la identidad visual de Directores de Plantel (`plaadmin`) y Jefes de División (`plantadmin`) con la de los usuarios administrativos (`superadmin`, `zonadmin`, `munadmin`): logo con retorno a Pizarra, título **SGH Panel** con cápsula azul de versión, avatar circular de rol (**DP** / **PC**, o **SA** / **ZA** / **CM** en Modo Supervisión), nombre completo del usuario con escalado responsivo en móviles y botón compacto **Salir**.
  - **Paginación Resiliente con "Separador de Libro" (`orderBy: __name__`) en `ejecutar_corte_nocturno.mjs`:**
    - Se reestructuró `descargarColeccionPaginada` sobre `documents:runQuery` ordenado por clave primaria (`__name__`) con `startAt(..., before: false)` y guardado atómico local cada 300 documentos en `scratch/.corte_checkpoint/` (excluido de Git, con vigencia de 8 horas), complementado con caché en memoria del token OAuth, reutilización de conexión TLS Keep-Alive y 6 reintentos exponenciales por página, garantizando **0 lecturas repetidas** ante micro-cortes de red o pausas de cuota y limpieza automática al completar el corte.
  - **Interruptor Preventivo de Visibilidad para Solvencia RAC y Bienestar (`mostrarModuloSolvencia = false`):**
    - Se ocultaron temporalmente en `index.html` y `admin.js` la octava tarjeta `#card-pizarra-solvencia` y la pestaña superior `#admin-subnav-solvencia` para evitar confusiones en Zona Educativa y Coordinaciones Municipales mientras se ejecuta el primer corte en vivo tras el reinicio diario de cuota de las 4:00 a. m. VET.

---

### v2.38.18 (10 de Diciembre de 2026)

- **Tablero de Solvencia RAC y Bienestar Social, Sello en Portada de Plantel, Descargas Excel Diferenciadas por Rol desde Corte Nocturno Cifrado y Automatización Diaria 11:00 p. m. (`index.html`, `admin.js`, `personalWizard.js`, `corteNocturnoClient.js`, `style.css`, `ejecutar_corte_nocturno.mjs`, `corte_nocturno.yml`, `package.json`):**
  - **Octava Tarjeta y Tablero Analítico de Solvencia RAC y Bienestar Social (0 Lecturas Base):**
    - Se incorporó en el octavo espacio de la Pizarra principal y en la barra superior de subnavegación administrativa el módulo **Solvencia RAC y Bienestar**, disponible para `superadmin` y `zonadmin` (con cobertura sobre los 23 municipios y `PLANTA CENTRAL`) y para `munadmin` (acotado estrictamente a su municipio asignado).
    - **Nivel 1 (Vista de Municipios):** tres indicadores globales de instituciones 100% solventes, avance del Detalle Pedagógico RAC en docentes frente a aula y avance de Datos de Bienestar Social en todo el personal, acompañados de filtros rápidos (`Todos`, `Con Pendientes`, `100% Solventes`), buscador y tarjetas con barras de progreso por jurisdicción.
    - **Nivel 2 (Planteles del Municipio y Reporte para WhatsApp):** cuadrícula detallada de escuelas con 5 filtros directos (`🚨 Pendientes (cualquiera)`, `⚠️ Falta RAC Pedagógico`, `⚠️ Falta Bienestar Social`, `✅ 100 % Solventes en ambos`, `📋 Todos`), selector por dependencia ministerial, buscador por nombre/parroquia/DEA y botón **`📲 Copiar listado para WhatsApp`** que genera y copia al portapapeles un informe estructurado en viñetas por dependencia listo para enviar a coordinadores y supervisores.
  - **Sello Automático en la Portada de cada Escuela (`solvencia_resumen`) y Botón `🔄 Actualizar en Vivo`:**
    - En `personalWizard.js`, al registrar, editar o desincorporar un funcionario, el sistema calcula `calcularSelloSolvenciaPlantel` en memoria y estampa `solvencia_resumen` en la misma escritura existente de `planteles/{dea}` (0 lecturas y 0 escrituras adicionales).
    - Para usuarios `zonadmin` y `superadmin`, se habilitó el botón **`🔄 Actualizar en Vivo`** tanto a nivel estadal (consultando únicamente las ~1.227 portadas de `planteles`) como a nivel de un municipio específico (~15 a 118 portadas), superponiendo en memoria cualquier cambio del día sobre el Corte Nocturno sin leer los 28.795 expedientes de `cargos_personal`.
  - **Descargas Excel Diferenciadas por Rol y Paquetes Cifrados del Corte Nocturno (`AES-256-GCM + GZIP`):**
    - Se desarrolló `scripts/ejecutar_corte_nocturno.mjs` y el cliente WebCrypto `webapp/src/corteNocturnoClient.js`, generando paquetes estáticos comprimidos y cifrados por jurisdicción (`webapp/public/corte_nocturno/*.bin` + `manifiesto.json`) con las 71 columnas canónicas (incluidas las 7 columnas pedagógicas del RAC), cuya llave de 256 bits permanece resguardada únicamente en Firestore (`configuracion/corte_nocturno`).
    - Los directores de planteles/despachos (`plaadmin` / `plantadmin`) y coordinadores municipales (`munadmin`) descargan sus nóminas Excel directamente desde el **Corte Nocturno** con 0 lecturas de nómina, mientras que los usuarios de Zona Educativa (`zonadmin`) y `superadmin` disponen de ambas opciones explícitas: **`⚡ Descargar Corte Nocturno (.xlsx)`** y **`🔄 Descargar en Vivo al minuto`**.
  - **Automatización Diaria a las 11:00 p. m. Hora de Venezuela (`.github/workflows/corte_nocturno.yml`):**
    - Se configuró el flujo automatizado en GitHub Actions programado diariamente a las **11:00 p. m. VET** (`0 3 * * *` UTC) con ventana automática de respaldo a las **4:15 a. m. VET** (`15 8 * * *` UTC, que se omite con 0 lecturas si el corte de las 11:00 p. m. ya está vigente) y ejecución manual bajo demanda.

---

### v2.38.17 (8 de Diciembre de 2026)

- **Módulo de Detalle de Función Pedagógica RAC (7 Columnas Oficiales), Soporte Multi-Asignatura y Semáforos de Integridad Pedagógica y de Bienestar Social (`index.html`, `personalWizard.js`, `admin.js`, `main.js`, `style.css`, `package.json`):**
  - **Captura Dinámica de Función Pedagógica RAC al activar `Atiende Matrícula = SÍ`:**
    - Se descartó el antiguo botón oculto de Cuadratura y se integró directamente dentro de la tarjeta verde de *Asignación Pedagógica (Frente a Alumnos)* el bloque dinámico `#container-detalle-pedagogico-rac`, adaptando automáticamente los controles según el Nivel o Modalidad:
      - **Inicial y Primaria:** captura de `GRADO QUE IMPARTE EL DOCENTE` (Maternal, niveles de Preescolar, 1.º a 6.º Grado, Especialistas, Multigrado u Otro especificable) y `SECCIÓN` con botones cuadrados rápidos en línea (`A`, `B`, `C`, `D`, `ÚNICA`).
      - **Media General y Técnica (Multi-Asignatura):** renglones dinámicos con botón `➕ Agregar otra asignatura` para docentes que dictan distintas materias en distintos años/secciones (ej. Matemática en 1.º–4.º y Física en 3.º–5.º), con selector múltiple de `AÑO` (`1ERO` a `6TO`), `SECCIONES` y consolidación ordenada con separador ` / ` en una sola fila de nómina sin duplicar cargos ni horas, preservando además el arreglo estructurado `rac_asignaciones_media` para futuras ediciones.
      - **Especial / Jóvenes y Adultos:** renglones dinámicos de `MATERIA QUE IMPARTE O ESPECIALIDAD` y `PERIODO O GRUPO` con botones rápidos (`PERIODO I` al `VI` en Adultos o grupos/talleres en Especial).
      - **Complejos Educativos (Niveles Combinados):** selector rápido de etapa del docente (*Inicial y Primaria* vs *Media General y Técnica*) para evitar cruces de columnas entre niveles.
  - **Exportación Continua de las 7 Columnas Pedagógicas en Excel (`admin.js` y `personalWizard.js`):**
    - Conservando intactas todas las columnas previas, se añadieron en bloque continuo y con los encabezados literales del formato RAC las 7 columnas: `GRADO QUE IMPARTE EL DOCENTE`, `SECCIÓN`, `ESPECIALIDAD QUE IMPARTE EL DOCENTE`, `AÑO`, `SECCIONES`, `MATERIA QUE IMPARTE O ESPECIALIDAD` y `PERIODO O GRUPO`, tanto en las descargas Estadales/Municipales/por Plantel como en la descarga propia del Director, con invalidación automática en memoria (`window._cacheExportPersonal`) al guardar.
  - **Etiquetas de Estado, Barras de Progreso y Filtros de 1 Clic (Detalle Pedagógico y Datos Bienestar Social):**
    - En la tabla de *Personal Registrado* del plantel se incorporaron las etiquetas individuales `⚠️ Detalle pedagógico incompleto` / `✅ Detalle pedagógico completo` (para docentes con atención de matrícula) y `⚠️ Datos Bienestar Social incompleto` / `✅ Datos Bienestar Social completo` (evaluando en todo el personal los 4 pilares: Tallas de camisa/pantalón/zapato, Actividades Deportivas y Culturales, Vivienda y Salud), acompañadas de barras superiores de progreso y filtros instantáneos en memoria con 0 lecturas adicionales a Firestore.

---

### v2.38.16 (1 de Diciembre de 2026)

- **Blindaje Jurisdiccional Municipal en Auditor de Cédulas, Restricción de Acción Destructiva para Coordinación Municipal y Saneamiento Integral de Expedientes (`admin.js`, `index.html`, `package.json`):**
  - **Portero Jurisdiccional Estricto para `munadmin` en Auditor de Cédulas (`setupAuditorCedula`):**
    - Se implementó el control jurisdiccional (`obtenerContextoJurisdiccionAuditor` y `perteneceDocAJurisdiccionAuditor`) en el módulo de Consulta Individual por Cédula para los usuarios con rol Coordinador Municipal (`munadmin`).
    - Cuando un usuario `munadmin` consulta una cédula que no registra cargos activos en su municipio asignado, el sistema bloquea la exposición de datos de otros municipios y despliega un aviso institucional neutro circunscrito a su jurisdicción (`Sin Registros en el Municipio ...`).
    - En escenarios de pluricargo inter-municipal (un funcionario con cargos en dos municipios distintos), el sistema filtra el resultado mostrando única y exclusivamente el expediente y parámetros laborales correspondientes al municipio del coordinador consultante.
    - Se preservó la exclusión estricta de las 9 divisiones de Planta Central / Zona Educativa (`0012` / `SEDE ADMINISTRATIVA`) frente al rol `munadmin` del Municipio Libertador, manteniendo intacta la visibilidad global irrestricta para `superadmin` y `zonadmin`.
  - **Ocultación y Bloqueo del Botón "Eliminar Expediente" para `munadmin`:**
    - Se suprimió del renderizado de fichas del Auditor de Cédulas el botón destructivo `🗑️ Eliminar Expediente` para el rol `munadmin` (conservando únicamente `🏫 Ver Escuela` y `👁️ Modo Supervisión`), reforzado con candado programático en el manejador de eventos.
  - **Saneamiento Quirúrgico en Cloud Firestore (Cascarones y Ubicación Territorial):**
    - Se eliminaron de raíz en vivo 204 documentos cascarón sin cédula ni nombre (remanentes de bajas previas al enriquecimiento del 11 de noviembre) y se completaron los atributos territoriales (`municipio`, `parroquia`, `plantel`, `estado`) en 60 expedientes activos a partir del catálogo oficial de `planteles`.

---

### v2.38.15 (27 de Noviembre de 2026)

- **Estandarización Universal Canónica `codigoDEA`, Segregación de Planta Central y Limpieza Masiva en Firestore (`personalWizard.js`, `admin.js`, `main.js`, `index.html`, `package.json`):**
  - **Estandarización Universal del Campo `codigoDEA`:**
    - Se erradicaron de raíz los esquemas duales y consultas ambiguas en todo el código frontend. Todos los módulos de consulta a Firestore (`cargarPersonalExistente`, `exportarNominaExcel`, `consultarPersonalPlantel`) ahora filtran única y exclusivamente por `where('codigoDEA', '==', codigoDEA)`.
    - En los formularios de guardado y edición de personal (`personalWizard.js`), se eliminó la inyección de claves obsoletas (`codigoPlantel` y `codigo-plantel`), forzando `codigoDEA` como estándar único y canónico en todo el sistema.
  - **Segregación Institucional de Planta Central / Zona Educativa:**
    - Se implementó la segregación estricta de las 9 sedes administrativas (códigos `0012`) de la Pizarra Municipal de Libertador, agrupándolas bajo su propia entidad institucional (`PLANTA_CENTRAL`) y descontándolas de la nómina y escuelas municipales.
  - **Limpieza Masiva de Firestore (Tanda 1 - 10.000 Documentos):**
    - Se ejecutó la Tanda 1 de limpieza atómica mediante lotes `commit` REST, eliminando físicamente las etiquetas obsoletas (`codigoPlantel` y `codigo-plantel`) en 10.000 expedientes reales sin tocar ningún dato sensible ni alterar cuotas operativas.
    - Se saneó quirúrgicamente el expediente de Grisel Vivas en NER 058 (`OD14211418`), habilitando la visualización de ambas fichas para la depuración directiva desde la pantalla escolar.

---

### v2.38.14 (23 de Noviembre de 2026)

- **Botón Dinámico de Borrado Rápido en Buscador de Planteles (`admin.js`, `index.html`, `package.json`):**
  - **Integración de Botón de Limpieza (✕):**
    - Se incorporó un botón circular de borrado rápido dentro del campo de búsqueda de planteles (`inp-buscar-plantel`), alineado milimétricamente con el diseño y comportamiento del buscador de usuarios (`btn-limpiar-buscar-usuario`).
    - El botón permanece oculto cuando el campo está vacío y se despliega automáticamente (`inline-flex`) al escribir cualquier carácter.
  - **Limpieza Instantánea y Reactividad:**
    - Al pulsar el botón (✕), se limpia el contenido del campo, se oculta el botón, se devuelve el foco al input y se ejecuta de inmediato la actualización de la lista (`renderPlantelesList()`), restaurando la visualización completa de los planteles según los filtros de municipio y parroquia seleccionados.
    - Se vinculó la visibilidad del botón dentro del flujo de `renderPlantelesList()` para asegurar sincronización en cualquier escenario de refresco o reseteo programático.

---

### v2.38.13 (23 de Noviembre de 2026)

- **Corrección y Blindaje de Secciones/Aulas y Matrícula Escolar, y Desacoplamiento de Pestañas en Expediente de Auditoría Rápida (`main.js`, `admin.js`, `index.html`, `styles.css`, `package.json`):**
  - **Priorización de Aulas Reales en Pizarra Escolar:**
    - Se reestructuró el cómputo de aulas activas en `actualizarMetricasPizarraUsuario` para priorizar el conteo directo desde las secciones configuradas en la matrícula (`mat.basica`, `mat.modalidades`, `mat.media`). Se subsanó la anomalía de planteles (caso Juan Bautista Arismendi, DEA OD01221420) donde se reflejaban 214 aulas debido a claves corruptas en `secciones-planes`, estableciendo con exactitud 21 aulas activas.
    - Se incorporaron candados de validación en los formularios de captura (`_renderCajasInicial`, `_renderCajasPrimaria` y guardado) limitando el número máximo de secciones a 10 por grado/nivel y admitiendo únicamente caracteres alfabéticos válidos (A-Z o U), evitando la multiplicación accidental de aulas por ingreso de matrícula estudiantil.
  - **Sincronización Integral de Matrícula en Pizarra Escolar:**
    - Se garantizó el cómputo exhaustivo de la matrícula sumando directamente los nodos hoja de estudiantes por aula, evitando la exclusión de niveles (como Maternal o Preescolar) que antes no se reflejaban en la tarjeta central cuando la cabecera del documento no estaba consolidada.
    - Se actualizó el encabezado de la tarjeta a nivel de plantel a "Matrícula Estudiantil" para evitar confusiones institucionales con el término "Matrícula Estadal".
  - **Desacoplamiento de Identificadores en Modal de Expediente de Auditoría Rápida:**
    - Se solucionó el conflicto de colisión de IDs en el DOM entre la barra de subnavegación del usuario y los botones de pestañas del modal de auditoría rápida (`tab-btn-matricula` y `tab-btn-personal`), renombrando los controles del modal a `ficha-tab-btn-institucional`, `ficha-tab-btn-matricula` y `ficha-tab-btn-personal`.
    - Se dotó a los botones de invocación reactiva global (`window.activarPestanaFicha`) y estilos dedicados (`.tab-ficha-btn`), garantizando la alternancia instantánea y visualización fluida entre Ficha Institucional, Matrícula y Secciones, y Nómina de Personal.

---

### v2.38.12 (20 de Noviembre de 2026)

- **Corrección en Lectura y Conteo Discriminado por Género de la Matrícula Escolar en la Pizarra Institucional (`main.js`, `index.html`, `package.json`):**
  - **Priorización de Totales Canónicos Consolidados:**
    - Ajuste de la rutina `actualizarMetricasPizarraUsuario` para extraer directamente los totales oficiales consolidados de varones (`total-gen-mas`) y hembras (`total-gen-fem`) almacenados en el expediente del plantel o en los atributos directos del documento (`matricula-mas`, `matricula-fem`, `masculino`, `femenino`).
  - **Eliminación del Doble Cómputo por Recorrido Recursivo:**
    - Se corrigió la función interna `sumarSexos` para evitar la duplicidad de cómputo en planteles con estructura multinivel (especialmente instituciones de Media Técnica o General). La rutina descartaba únicamente la clave `total-gen`, provocando que al recorrer las secciones se sumaran los estudiantes aula por aula y luego se sumaran nuevamente al visitar el objeto contenedor `total-gen-med`, duplicando artificialmente las cifras de varones y hembras en la descripción (`stat-pla-matricula-desc`).
    - Se programó la exclusión estricta de cualquier contenedor o subclave que incluya términos totalizadores (`total`, `resumen`, `general`, `vacante`, `vac_`), asegurando que solo los nodos hoja de secciones reales sean computados una sola vez.
  - **Sincronización Total / Género:**
    - Garantía de consistencia matemática exacta entre el número principal (`stat-pla-matricula-num`) y la sumatoria discriminada de varones y hembras (`stat-pla-matricula-desc`).
  - **Soporte de Fallback para Conteo de Secciones de Media Técnica:**
    - Extensión de la lógica de conteo de aulas en caso de ausencia de la estructura `secciones-planes`, integrando el escaneo de menciones y años en `matricula.media` para calcular las secciones activas en instituciones técnicas.

---

### v2.38.11 (20 de Noviembre de 2026)

- **Cargos y Códigos a Libre Albedrío en Dependencias No Nacionales, Menú Completo de 6 Dependencias y Corrección Crítica en Carga de Edición (`personalWizard.js`, `index.html`, `package.json`):**
  - **Apertura a Texto Libre (Libre Albedrío) para Dependencias No Nacionales:**
    - Ajuste integral de la cascada laboral institucional en `initCascadaPersonal()` para personal Docente, Obrero y Administrativo en dependencias **ESTADAL**, **MUNICIPAL**, **AUTÓNOMA**, **SUBVENCIONADA** y **PRIVADA**.
    - Transición dinámica en tiempo real: los menús desplegables cerrados (`wp-cargo` y `wp-codigo-rac`) se ocultan y ceden su lugar a cajas de texto libre habilitadas (`#wp-cargo-libre` y `#wp-codigo-rac-libre`) con mayúsculas automáticas, permitiendo a los directores escribir textualmente la denominación exacta de sus cargos y sus códigos internos de nómina institucional (o dejarlos en blanco) sin exigir tabuladores RAC ministeriales.
    - Ocultamiento inmediato del selector de Rango/Grado de Obrero para dependencias no nacionales, dado que este solo aplica a la estructura de la nómina nacional.
  - **Catálogo Permanente de las 6 Dependencias Educativas:**
    - Estandarización y persistencia de las 6 opciones oficiales en `#wp-dependencia`: NACIONAL, ESTADAL, MUNICIPAL, AUTÓNOMA, SUBVENCIONADA y PRIVADA, con soporte de normalización para variantes con tilde o género.
  - **Preservación Exclusiva del Catálogo Reglamentado para NACIONAL:**
    - Mantenimiento estricto del tabulador MPPE para la nómina nacional: oficios y rangos oficiales para personal OBRERO, y lista ministerial de cargos con asignación automática de códigos RAC para personal DOCENTE y ADMINISTRATIVO.
  - **Corrección Crítica en Carga Completa de Edición (`cargarEmpleadoEnFormulario`):**
    - Eliminación de la interrupción prematura en el flujo de inicialización que impedía el despliegue de los campos a partir de Titular / Interino en funcionarios de dependencias no nacionales.
    - Garantía de carga y recuperación al 100% de todos los bloques del formulario: Titular/Interino, Fecha de Ingreso, Turnos, Bloque Pedagógico, Horas de Recibo/Administrativas/Académicas, Situación Laboral, Bienestar Social y Punto y Círculo.

---

### v2.38.10 (19 de Noviembre de 2026)

- **Pizarras Institucionales para Usuarios de Plantel y Despacho (`plaadmin` / `plantadmin`), Barra de Pestañas Interactivas Global (`user-subnav-tabs`) y Corrección de Centrado (`index.html`, `main.js`, `admin.js`, `personalWizard.js`, `styles.css`, `package.json`):**
  - **Pizarras Especializadas para Directores y Sedes Administrativas (`index.html`, `main.js`):**
    - Para `plaadmin` (Planteles Educativos): Pizarra Escolar (`#pizarra-escolar-content`) con Hero Card institucional, 4 tarjetas de indicadores clave KPIs (Personal Registrado, Matrícula Estadal, Estatus de Matrícula y Secciones/Aulas activas) y 4 tarjetas de acciones rápidas (Nómina de Personal, Carga de Matrícula, Descargar Excel y Ficha Institucional).
    - Para `plantadmin` (Sedes Administrativas / Despachos): Pizarra de Despacho (`#pizarra-despacho-content`) con Hero Card institucional, 4 tarjetas de indicadores clave KPIs (Personal del Despacho, Cargos de Alto Nivel con distintivo en morado, Personal de Apoyo y Situación Laboral %) y 3 tarjetas de acciones rápidas (Nómina del Despacho, Registrar Funcionario y Descargar Excel).
  - **Barra de Navegación por Pestañas Interactivas (`.user-subnav-tabs`, `.user-subnav-btn`):**
    - Implementación de la barra superior con estilo pastilla moderno y fondo translúcido (`backdrop-filter: blur(8px)`), desplazamiento suave al hacer clic y distintivo de rol contextual a la derecha.
    - Integración transversal en el Panel Administrativo para todos los roles de gestión (`superadmin`, `zonadmin` y `munadmin`) con pestañas directas: Pizarra, Planteles, Personal, Matrícula, Usuarios, Auditor Cédula y Base de Datos, con sincronización bidireccional entre clics en tarjetas de métricas y la barra de navegación.
  - **Módulo de Distribución por Situación Laboral y Filtros de Personal (`personalWizard.js`, `main.js`):**
    - Creación del panel interactivo `#panel-situacion-laboral-personal` con porcentaje global de activos y fichas interactivas por cada condición laboral (Activo, Reposo, Permiso, Jubilado) que filtran la nómina con un solo clic.
    - Detección precisa de cargos de Alto Nivel mediante evaluación integral de código RAC (150LNR, etc.), cargo de planta y cargos directivos institucionales.
    - Restauración inmediata de todos los funcionarios al cambiar de pestaña o pulsar "Ver Todos".
  - **Corrección de Centrado Horizontal en Datos y Matrícula (`index.html`):**
    - Asignación de márgenes horizontales automáticos (`margin: 0 auto 40px;`) al contenedor principal `#card-plantel-form`, garantizando un alineamiento simétrico y centrado en pantallas de alta resolución.

---

### v2.38.9 (17 de Noviembre de 2026)

- **Rediseño a Tarjetas Interactivas de Planteles y Restricción de Seguridad Exclusiva Superadmin (`index.html`, `admin.js`, `styles.css`, `package.json`):**
  - **Cuadrícula Moderna de Tarjetas de Planteles (`index.html`, `styles.css`, `admin.js`):** Sustitución integral de la tabla plana de planteles por una cuadrícula fluida y responsiva (`.planteles-grid` y `.plantel-card-item`). Cada ficha presenta el Código DEA en cápsula distintiva, Nuevo Epónimo en título principal, Nombre Nominal histórico en subtítulo, ubicación geográfica con icono de mapa (Municipio y Parroquia), Nivel educativo y los tres botones de acción rápida: 📋 Ficha, ✏️ Editar y 🗑️ Eliminar.
  - **Filtrado Dinámico en Tiempo Real con Contador de Fichas:** Actualización instantánea en memoria al filtrar por Municipio, Parroquia o término de búsqueda (DEA, epónimo o nominal), acompañada de un distintivo superior que refleja el número exacto de planteles encontrados en el ámbito seleccionado.
  - **Restricción Estricta de Módulos Críticos a Rol Superadmin (`admin.js`):** Blindaje de permisos para que las tarjetas y botones de acción de **Mantenimiento de Base de Datos** (Aspiradora Inteligente) y **Corte Oficial Google Sheets** sean visibles y ejecutables de forma exclusiva por el usuario con rol `superadmin`, ocultándolos y bloqueándolos completamente para coordinadores zonales (`zonadmin`) y demás roles institucionales.

---

### v2.38.8 (17 de Noviembre de 2026)

- **Saneamiento Estructural de Planteles, Blindaje de Epónimos y Normalización Inmediata en Caché (`admin.js`, `index.html`, `package.json`):**
  - **Saneamiento Integral del Plantel OD03621407 en Firestore y Google Sheets:** Identificación y corrección del caso aislado donde el plantel Escuela Estadal El Rincón / Ricardo Ramírez Moreno (Municipio Caracciolo Parra Olmedo, Parroquia Tucaní) figuraba como documento incompleto. Se actualizaron vía REST API en Cloud Firestore todos los campos institucionales (`nombre-plantel`, `nuevo_eponimo`, `denominacion`, `dependencia`, `codigos`, `municipio`, `parroquia`, `planes-estudio` y `datos_completados`) y la fila 285 en la hoja oficial `PLANTELES` de Google Sheets (`rac_actualizado`).
  - **Blindaje Automático de Normalización en Memoria de Sesión (`admin.js`):** Implementación de la rutina de auto-enriquecimiento `normalizarPlantelConCorrecciones()` asociada al catálogo `CORRECCIONES_EPONIMOS_EXCEL`. Permite que, incluso si la memoria temporal de sesión del navegador (`sessionStorage`) contiene una versión histórica incompleta antes de sincronizar, el sistema autocomplete y presente de inmediato el nuevo epónimo, nombre nominal, municipio, parroquia, nivel y dependencia.
  - **Corrección Defensiva de Renderizado de Código DEA en la Tabla de Planteles (`admin.js`):** Ajuste en `renderPlantelesList()` para garantizar que la columna CÓDIGO DEA evalúe en cascada `${p.codigos?.plantel || p.codigoDEA || p.codigo_plantel || p.id || 'N/A'}`, eliminando cualquier falso positivo de "N/A" en el identificador del plantel.
  - **Sincronización Purgada Zero-Cost:** Validación del botón `[🔄 Sincronizar]` en la interfaz de planteles para purgar selectivamente la clave `sgh_cache_planteles_ESTADAL` y recuperar el documento actualizado directamente desde Firestore bajo la capa gratuita de Spark.

---

### v2.38.7 (17 de Noviembre de 2026)

- **Corte Oficial Cloud Firestore, Sincronización a Google Sheets y Blindaje Zero-Cost en la Pizarra (`admin.js`, `resumen_estadisticas.json`, `index.html`, `package.json`):**
  - **Prioridad Reactiva al Corte Estático en la Pizarra (`admin.js`):** Corrección del flujo de carga en la Pizarra (`loadEstadisticas()`) para otorgar prioridad absoluta al archivo estático compilado `resumen_estadisticas.json` de alta velocidad y 0 lecturas, incorporando comparador cronológico de fechas de corte (`fechaLocal > fechaCloud`) para evitar que documentos obsoletos en la nube o en caché sobreescriban el corte oficial.
  - **Sincronización Integral a Google Sheets (`rac_actualizado`, ID: `1xRXGCx-oZiiFQqZB0K6VQZTYoU2bZVH-Y5yuTAPKKgU`):** Carga masiva y limpia de 27,501 filas en la pestaña `PERSONAL` (59 columnas canónicas auditadas) y 1,185 filas en la pestaña `PLANTELES` (35 columnas), preservando íntegramente la estructura jerárquica de matrícula escolar por grados, secciones y género (`matricula_desglosada_json`).
  - **Generación de Archivos Maestros en Excel (`nomina_acualizada/`):** Creación del libro en bruto `corte_noviembre_17.xlsx` (203.39 MB, 197 columnas físicas de Firestore) y del libro institucional consolidado `corte_noviembre_17_consolidado.xlsx` (77.47 MB, 59 columnas canónicas) con normalización de cargos, dependencias y rangos obreros.
  - **Auditoría Forense del 100% de la Base de Datos (`scratch/auditoria_100_firestore.json`):** Mapeo de 27,501 cargos pertenecientes a 25,798 personas únicas (1,694 pluricargos identificados), 1,185 planteles del estado, y conciliación estricta de 133,639 estudiantes y 26,450 funcionarios en nómina activa.

---

### v2.38.6 (15 de Noviembre de 2026)

- **Desacople Modular de la Pizarra y Nuevas Pantallas para Discriminación de Personal y Estatus de Matrícula (`index.html`, `admin.js`, `resumen_estadisticas.json`):**
  - **Desglose de Personal por 6 Dependencias (`resumen_estadisticas.json`, `scripts/actualizar_resumen_local.mjs`, `admin.js`, `index.html`):** Incorporación de la discriminación detallada de personal por dependencia oficial (NACIONAL, ESTADAL, MUNICIPAL, AUTONOMA, SUBVENCIONADA y PRIVADA) con sus respectivos subtotales de Docentes, Administrativos y Obreros, respaldada por la arquitectura Zero-Cost sin consumo de cuotas Firestore.
  - **Nueva Pantalla Independiente de Discriminación de Personal (`#admin-tab-discriminacion-personal`):** Extracción del panel de distribución de personal fuera de la Pizarra principal hacia su propia pantalla administrativa con encabezado, subtítulo dinámico de alcance estadal/municipal (`#admin-disc-personal-desc`) y diseño espacioso.
  - **Acceso Directo desde la Tarjeta Personal Registrado (`#card-pizarra-personal`):** La tarjeta de Personal Registrado en la Pizarra asume la función interactiva de navegación directa hacia `#admin-tab-discriminacion-personal`, con desplazamiento suave al inicio y retorno mediante el logotipo superior.
  - **Nueva Pantalla Independiente de Estatus de Matrícula (`#admin-tab-estatus-matricula`):** Desacople de la monitorización de carga de matrícula fuera de la Pizarra hacia una pantalla dedicada con mayor amplitud visual, listado de planteles cargados y pendientes con scroll extendido, botón de sincronización en cabecera y subtítulo dinámico institucional (`#admin-estatus-matricula-desc`).
  - **Acceso Directo desde la Tarjeta Total Matrícula (`#card-pizarra-matricula`):** La tarjeta de Total Matrícula en la Pizarra asume la función interactiva de navegación directa hacia `#admin-tab-estatus-matricula`.
  - **Limpieza y Enfoque de la Pizarra:** Al retirar ambos módulos extensos hacia pantallas independientes, la Pizarra consolida su diseño minimalista y rápido, centrado exclusivamente en indicadores clave y accesos directos a los módulos especializados.

---

### v2.38.5 (15 de Noviembre de 2026)

- **Rediseño Visual del Panel Administrativo — Migración Completa del Menú Lateral a la Pizarra y Gestor de BD en Tarjetas (`index.html`, `admin.js`):**
  - **Eliminación Integral de la Barra Lateral Izquierda (`#admin-sidebar`):** Traslado completo de las opciones de navegación desde el menú lateral hacia tarjetas interactivas en la Pizarra (`#admin-tab-estadisticas`) y el encabezado global, retirando definitivamente el botón hamburguesa (`#btn-hamburger`), el contenedor `<aside id="admin-sidebar">`, su navegación interna (`#btn-sidebar-logout`) y el fondo superpuesto (`#admin-sidebar-overlay`).
  - **Navegación desde Encabezado y Dos Bloques en la Pizarra (`.stats-grid`):**
    - El logo y título **SGH Panel** (`#btn-header-pizarra`) en el encabezado asumen la navegación directa de regreso a la Pizarra principal con desplazamiento suave al inicio.
    - Separación de la Pizarra en dos bloques visuales independientes: bloque superior de métricas (**Usuarios del Sistema** `#card-pizarra-usuarios`, **Planteles del Estado / Municipio** `#card-pizarra-planteles`, **Personal Registrado**, **Total Matrícula**) y bloque inferior con las tarjetas de módulos (**Auditoría de Cédulas** `#card-pizarra-auditor-cedula`, **Despliegue** `#card-pizarra-despliegue`, **Base de datos** `#card-pizarra-bd` y **Mantenimiento de base de datos** `#card-pizarra-aspiradora`), conservando los controles estrictos de visibilidad y permisos por rol en `configurarInterfazPorRol()`.
  - **Nueva Pantalla Gestor de BD en Tarjetas (`#admin-tab-bd`):** Conversión del antiguo acordeón de Base de datos en una pantalla dedicada distribuida en 12 tarjetas (`.bd-card-item`) para descargas (Planteles y Nómina Municipal), Planes de Estudio y los 9 catálogos maestros, incorporando botones `.btn-volver-gestor-bd` en `#admin-tab-listas` y `#admin-tab-planes` para regresar al Gestor de BD.
  - **Apilamiento Vertical de Estadísticas Extendidas (`#extended-stats-container`):** Ajuste de ambos bloques de métricas extendidas (**Discriminación de Personal**, **Estatus de Matrícula**, **Situación Laboral** y **Personal por Jubilarse**) a una columna (`grid-template-columns: 1fr`) para mostrar cada panel uno debajo del otro en lugar de lado a lado.

---

### v2.38.4 (15 de Noviembre de 2026)

- **Selector Condicional de Estructura Municipal Exclusivo para Directores de Plantel (`index.html`, `main.js`, `personalWizard.js`, `admin.js`):**
  - Incorporación del selector **¿Pertenece a la Estructura Municipal?** (`#container-estructura-municipal` / `#wp-pertenece-estructura-municipal`, con valores `NO` predeterminado y `SI`) ubicado después de **Código RAC** y antes de **Titular / Interino**.
  - Al seleccionar `SI`, despliega el selector obligatorio **Cargo en Estructura Municipal** (`#container-cargo-estructura-municipal` / `#wp-cargo-estructura-municipal`) con las 7 categorías oficiales: `COORDINADOR DE AREA MUNICIPAL`, `RESPONSABLE MUNICIPAL DEL PROCESO DE LA DIRECCIÓN DE SUPERVISIÓN Y ACOMPAÑAMIENTO DE LAS POLITICAS EDUCATIVAS`, `RESPONSABLE MUNICIPAL DE INVESTIGACIÓN Y FORMACIÓN DOCENTE Y CALIDAD EDUCATIVA`, `RESPONSABLE MUNICIPAL DE DESARROLLO Y PROTECCIÓN ESTUDIANTIL Y COMUNIDADES EDUCATIVAS`, `RESPONSABLE MUNICIPAL DE GESTIÓN HUMANA`, `SUPERVISOR DE CIRCUITO` y `DIRECTOR(A) DE PLANTEL`.
  - Visibilidad estricta restringida exclusivamente al rol de director de plantel (`plaadmin`), permaneciendo oculto para usuarios de Planta (`plantadmin`) y cualquier otro perfil.
  - Validación condicional obligatoria al seleccionar `SI`, limpieza completa al guardar, recarga en edición, persistencia estructurada en los campos `'pertenece-estructura-municipal'` y `'cargo-estructura-municipal'` (lista para futuras consultas integrales o filtradas por cargo), etiqueta visual en la nómina del plantel y columnas en Auditoría, Escáner de Alertas Rojas y exportaciones Excel (`.xlsx`).

---

### v2.38.3 (15 de Noviembre de 2026)

- **Selector Obligatorio de Cargo / Nivel en Planta (`#wp-cargo-planta`) y Conexión con Alerta Roja N.º 5 (`index.html`, `main.js`, `personalWizard.js`, `admin.js`):**
  - Incorporación del selector obligatorio **Cargo / Nivel en Planta** exclusivo para usuarios de Planta Central / Zona Educativa (`plantadmin` y divisiones `0012...`), ubicado después de **Código RAC** y antes de **Titular / Interino**, con las opciones: `JEFE DE ZONA`, `JEFE DE DIVISION`, `COORDINADOR` (incluye Asistente Ejecutivo) y `OTROS`.
  - Conexión directa con la **Alerta Roja N.º 5 (Docentes en Planta sin Cargo de Alto Nivel / Encargaduría)**: los docentes clasificados como `JEFE DE ZONA`, `JEFE DE DIVISION` o `COORDINADOR` quedan reconocidos como cargo autorizado de Planta y exentos de Alerta 5; los marcados como `OTROS` disparan la alerta para control de Gestión Humana, manteniendo compatibilidad con expedientes previos sin pre-carga en base de datos.
  - Visualización de insignia de nivel en la nómina de Planta, fichas del Auditor Individual, Escáner de Alertas Rojas y exportaciones Excel (`.xlsx`).

---

### v2.38.2 (15 de Noviembre de 2026)

- **Limpieza Completa de Todos los Campos al Guardar Personal (`personalWizard.js`):**
  - Reinicio íntegro de los 53 controles del formulario **Registro de Personal** tras pulsar Guardar Empleado (`#btn-guardar-empleado-inline`), incorporando **Lugar de Nacimiento**, **Estado Civil**, **Titular / Interino**, **Actividad Deportiva** y **Actividad Cultural**, eliminando valores residuales de carga horaria posterior a `toggleMatriculaUI()` y borrando bordes o avisos de validación previos.

---

### v2.38.1 (15 de Noviembre de 2026)

- **Aviso Discreto Amarillo de Cédula en Otro Plantel (Complemento de Captura Silenciosa):**
  - Al registrar personal nuevo en un plantel (`personalWizard.js`), si la cédula figura activa en otra institución, se presenta un modal de alerta amarilla con el texto directo: *"La cédula está registrada en otro plantel. ¿Desea continuar?"*, sin revelar ningún indicio sobre el plantel, municipio, cargo, turno ni horas del registro previo.
  - Incluye un botón verde **Aceptar** (permite continuar y guardar el registro sin trabas) y un botón amarillo **Cancelar** (limpia el campo cédula al salir de la casilla o detiene el guardado).

---

### v2.38.0 (15 de Noviembre de 2026)

- **Captura Silenciosa en Planteles y Escáner Centralizado de las 5 Alertas Rojas (Gestión Humana y Nómina):**
  - **Captura Silenciosa y Homologación de Carga Horaria (`personalWizard.js`):** Se eliminaron las advertencias cruzadas y los bloqueos por tope en otros planteles. Tope local docente unificado en 54 horas semanales y conservación funcional de las horas de recibo (`37.5h` Administrativo, `40h` Obrero) como horas académicas cuando atienden matrícula.
  - **Motor Centralizado de las 5 Alertas Rojas (`admin.js`):** Evaluación normativa por cédula en el Auditor Individual y en el nuevo **Escáner de Cierre de Jornada** (exclusivo para niveles estadales `superadmin`, `admin` y `zonadmin`):
    1. Doble Destino Ilegal (Administrativo/Obrero multi-plantel o más de 2 cargos fuera del fraccionado legal Media/Adultos ≤ 54h).
    2. Exceso de Carga Horaria Docente (> 54 horas semanales consolidadas).
    3. Cabalgamiento de Turno / Choque Horario entre planteles.
    4. Incompatibilidad de Dependencia Nacional entre Básica (Inicial/Primaria) y Media/Adultos o doble Básica Nacional.
    5. Docentes en Planta Central / Zona Educativa / Sede Administrativa / CDCE sin cargo de Alto Nivel, Jefatura, Coordinación nominal, Dirección, Supervisión, Encargaduría o código RAC `210LNR`.
  - **Escáner Zero-Cost y Exportación Excel:** Agrupación estatal por cédula previa al filtro municipal, 6 tarjetas interactivas de filtro rápido, búsqueda en memoria, salto directo **Auditar Frente a Frente**, re-sincronización manual y descarga en `.xlsx`.

---

### v2.37.2 (13 de Noviembre de 2026)

- **Homologación Integral de los 6 Modos de Coacción y Botón Reactivo ➕ Nuevo Personal:**
  - Garantía operativa total en todas las 6 modalidades del selector de despliegue (`TOTAL`, `SOLO_MATRICULA`, `SOLO_AGREGAR_PERSONAL`, `SOLO_EDITAR_PERSONAL`, `SOLO_EDITAR_PERSONAL_Y_MATRICULA` y `PERSONAL_COMPLETO`), con botón reactivo **➕ Nuevo Personal** como acción prioritaria en la barra de nómina.

---

### v2.37.1 (12 de Noviembre de 2026)

- **Optimización Anti-Bloqueo del Auditor Quirúrgico de Cédulas en Dispositivos Móviles:**
  - **Consultas Directas al Servidor (`getDocsFromServer`):** Se blindó el módulo de auditoría de cédulas para realizar consultas directas al backend en la nube, haciendo bypass de los bloqueos de cola local en IndexedDB que ocurrían en navegadores móviles tras la parametrización estatal masiva.
  - **Temporizador de Seguridad (*Timeout Fallback*):** Se inyectó un controlador de tiempo límite de 6 segundos (`Promise.race`) que previene bucles de carga infinitos en pantallas móviles, garantizando que el círculo giratorio (*spinner*) siempre se apague y se libere la interfaz de usuario.
  - **Preservación Absoluta del Principio Zero-Cost:** La consulta mantiene su naturaleza hiper-específica por índice de cédula, consumiendo únicamente de 1 a 2 lecturas del cupo diario gratuito de 50.000 operaciones de Firestore (0,002%).
  - **Control SemVer y Despliegue en Vivo:** Incremento a **v2.37.1** en `package.json`, `index.html` y despliegue inmediato en Firebase Hosting (`https://sgh-merida.web.app`) sin tiempo de caída (*Zero Downtime*).

---

### v2.36.8 (11 de Noviembre de 2026)

- **Enriquecimiento Integral de Expedientes Laborales (Fase 3) y Carga Masiva Inteligente de Excepciones:**
  - **Avance Histórico de Enriquecimiento Maestro de Personal:**
    - Se ejecutó el motor unificado de migración (`scripts/fase3_migracion_maestra_unificada.js`), blindado con `updateMask` para enriquecer 29 campos laborales y personales sin sobrescribir ninguna edición previa realizada por los directores.
    - **Bloque 1 (Eje Panamericano y Valle del Mocotíes - 10 municipios):** 100% completado (10.831 de 10.831 expedientes enriquecidos).
    - **Bloque 2 (Eje Metropolitano y Pueblos del Sur - 8 municipios):** 95.3% completado (12.200 de 12.652 expedientes enriquecidos).
    - **Total Consolidado:** 23.031 expedientes 100% homologados y listos en Cloud Firestore bajo el principio Zero-Cost (cero lecturas consumidas).
  - **Inyección y Procesamiento Inteligente de Excepciones de Despliegue:**
    - Se inyectaron en el documento de configuración de despliegue (`configuracion/despliegue`) los 60 códigos DEA pertenecientes al Municipio Sucre cuyos planteles se encuentran 100% listos y auditados.
    - **Mejora en la Interfaz de Administración (`admin.js`):** El panel de control de excepciones ahora cuenta con procesamiento automático de texto masivo. Al pegar un listado de códigos DEA separados por saltos de línea, espacios o comas, el sistema los separa e incorpora instantáneamente de manera individual, evitando el ingreso manual uno por uno.
  - **Control SemVer y Despliegue en Vivo:**
    - Incremento a **v2.36.8** en `package.json`, `index.html` y compilación optimizada con Vite.
    - Despliegue operativo inmediato en Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.36.7 (10 de Noviembre de 2026)

- **Reordenamiento Estricto del Resumen Comparativo de Discrepancias y Visibilidad Universal en Auditoría:**
  - **Activación Universal de la Tabla de Resumen Laboral:**
    - Se eliminó la restricción condicional que ocultaba la tabla comparativa cuando el funcionario figuraba en una sola institución. A partir de esta versión, la tabla se renderiza siempre:
      * En funcionarios con registro único: Como `Resumen de Auditoría Laboral (Datos Oficiales del Funcionario)`.
      * En casos de pluriempleo o multi-plantel: Como `Resumen Comparativo de Discrepancias (Auditoría Laboral Completa)`.
  - **Homologación 1 a 1 de la Secuencia de Campos según la Ficha del Director:**
    - Tanto en la tabla resumen como en las fichas institucionales individuales (`Expediente Completo del Funcionario` / `Expedientes Detallados por Institución`), todos los campos se muestran exactamente en el orden del formulario del director:
      1. *Contexto Inicial:* Plantel / Ubicación, Código DEA, Municipio / Parroquia.
      2. *2. Datos Laborales:* Ubicación Administrativa, Tipo de Personal, Dependencia, Cargo, Código RAC, Titular / Interino, Fecha de Ingreso, Antigüedad (Años) con cómputo automático de calendario, Turnos que Atiende y ¿Atiende Matrícula?.
      3. *🎓 Asignación Pedagógica y Carga Horaria (Frente a Alumnos):* Nivel / Modalidad, Especialidad Imparte, Horas según Recibo (H.DOC / H.ADM), Horas Académicas, Horas Administrativas, Horas por Programar y desglose de Asignaturas Académicas Distribuidas.
      4. *3. Situación del Trabajador:* Situación Laboral, Descripción y Observaciones.
      5. *👤 Expediente Personal y Contacto:* Teléfono, Correo, Nacimiento/Edad, Estado Civil/Género, Instrucción/Profesión, Dirección, Tallas y Salud/Discapacidad.
      6. *Control de Base de Datos:* ID del Documento en Cloud Firestore.
  - **Despliegue y Control SemVer:**
    - Incremento a **v2.36.7** en `package.json`, `index.html` y compilación limpia con Vite (666ms).
    - Despliegue operativo inmediato en Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.36.6 (10 de Noviembre de 2026)

- **Ampliación Integral del Auditor de Cédulas y Resumen Comparativo de Discrepancias:**
  - **Evolución del Panel Comparativo Frente a Frente:**
    - La tabla del «Resumen Comparativo de Discrepancias» se expandió de 8 parámetros básicos a la totalidad de los **24 datos laborales y de carga horaria** del SGH organizados en 5 categorías visuales:
      1. *Ubicación y Asignación Institucional:* Plantel, Código DEA, Municipio/Parroquia, Ubicación Administrativa (código de 7 dígitos) y Oficina/Coordinación interna.
      2. *Clasificación y Nombramiento:* Tipo de personal, Cargo oficial, Código RAC, Rango/Grado de obrero, Dependencia (con etiquetas destacadas Estadal/Nacional), Condición (Titular/Contratado), Situación laboral con descripción detallada y Fecha de ingreso con cálculo de antigüedad.
      3. *Jornada, Matrícula y Dedicación:* Turnos que atiende, ¿Atiende matrícula?, Nivel/Modalidad y Especialidad que imparte.
      4. *Desglose de Carga Horaria:* Horas de recibo (H.DOC / H.ADM), Horas académicas en plantel, Horas administrativas en plantel, Horas por programar y Asignaturas distribuidas (con año, materia y horas desglosadas).
      5. *Observaciones y Control:* Observaciones institucionales y número de ID del documento en Cloud Firestore.
  - **Mejora en la Detección y Análisis de Casos de Pluriempleo:**
    - Permite a las autoridades contrastar de manera inmediata los expedientes de funcionarios con doble cargo legítimo (Nacional vs. Estadal) o detectar incompatibilidades horarias sin recurrir a consultas manuales externas.
  - **Despliegue y Control SemVer:**
    - Elevación SemVer a **v2.36.6** en `package.json`, `index.html` y compilación limpia con Vite (665ms).
    - Despliegue operativo exitoso en producción en Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.36.5 (10 de Noviembre de 2026)

- **Saneamiento General de Documentos Fantasma con Clave `_` y Regularización de DEA:**
  - **Erradicación de Claves Fantasma Residuales:**
    - Se identificaron y eliminaron de forma atómica los 104 documentos defectuosos que iniciaban con guion bajo (`_{cédula}`) originados por filas sin código DEA en la nómina consolidada.
    - Se eliminaron 97 registros fantasma duplicados cuyos titulares (incluyendo el caso testigo de Marili Solena Rojas Ramírez, C.I. 19.047.873) ya contaban con su expediente oficial simétrico `{codigoDEA}_{cedula}` activo en su plantel.
    - El módulo de discrepancias del SGH quedó 100% saneado, eliminando alertas espurias de doble asignación o dependencia no identificada (`S/D`).
  - **Regularización Canónica de 7 Huérfanos de Plantel:**
    - Se crearon los expedientes legítimos simétricos `{codigoDEA}_{cedula}` para los 7 trabajadores que no contaban con clave de plantel en Firebase, vinculándolos formalmente a sus instituciones oficiales según `RAC.xlsx`:
      * Jual Quidea Zerpa León (15.753.998) ➔ EB 21 de Noviembre (`OD02891419`, Santos Marquina).
      * Mayorlin del Valle Ramírez (16.019.151) ➔ EE Loma del Árbol (`OD14121418`, Rivas Dávila).
      * Yusneidy Alexandra Rodríguez Molina (19.046.863) ➔ EE Mesa Laguna (`OD14071418`, Rivas Dávila).
      * Isbelia Consuelo Contreras Belandria (18.208.693) ➔ EBR Br Apolonio Rosales (`OD00701418`, Rivas Dávila).
      * Dubelis Yaritza Márquez Rosales (20.396.864) ➔ EE Mesa Laguna (`OD14071418`, Rivas Dávila).
      * Yeilin Carolina Ramírez Velazco (20.397.710) ➔ EE Mesa Laguna (`OD14071418`, Rivas Dávila).
      * Yuleny del Carmen Bernal Rangel (19.529.390) ➔ EB Palmira (`S2855D1410`, Julio César Salas).
  - **Homologación Canónica de Caso Testigo (Marili Rojas):**
    - Actualización integral del expediente `OD02271418_19047873` con nomenclatura canónica de campos con guiones (`horas-academicas: 53`, `codigoDEA: "OD02271418"`, `simetria_homologada: true`).
  - **Despliegue y Verificación en Vivo:**
    - Lote de 112 operaciones atómicas ejecutado en Cloud Firestore con HTTP 200 OK.
    - Cero documentos con `codigoDEA == ""` en toda la base de datos de Firebase.
    - Despliegue de versión v2.36.5 en Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.36.4 (10 de Noviembre de 2026)

- **Estandarización Integral y Enriquecimiento de Planta Central (Zona Educativa - 213 Funcionarios y 9 Sedes):**
  - **Homologación de Datos según RAC_zona.xlsx y Criterios Institucionales:**
    - Carga fiel y exhaustiva de los 213 expedientes de las 9 sedes administrativas en la colección `cargos_personal` bajo la clave canónica simétrica `{codigoDEA}_{cedula}`.
    - Carga de los atributos específicos para las 9 sedes en la colección `planteles` (`ubicacion-geografica: "URBANO"`, `turno-plantel: "DOBLE TURNO"`, `turnos-plantel: "DOBLE TURNO"`, códigos estadísticos y nivel/modalidad en blanco).
  - **Unificación de Criterio de Parametrización en Base de Datos (Regla de Oro):**
    - Eliminación de campos redundantes en mayúsculas (`CEDULA`, `cedula-identidad`) y erradicación del campo en singular `observacion`.
    - Estandarización institucional absoluta bajo el campo unificado `observaciones` para todos los formularios y módulos del sistema.
  - **Tratamiento Fiel de Cargas Horarias:**
    - Enriquecimiento estricto: cuando el documento original indica `N/A`, en Firebase y en el formulario de la WebApp el campo de horas académicas o administrativas queda totalmente vacío (`""`), sin inventar ceros ni copiar indebidamente valores.
    - Reconocimiento de dedicación administrativa (53,33 horas en recibo y administración) para personal docente en comisión de servicios de oficina sin atención directa de matrícula (`atiende-matricula: "NO"`).
  - **Correcciones Críticas de Interfaz Web (`webapp`):**
    - **Consulta Eficiente por Código DEA:** Corrección de la consulta en `personalWizard.js` y `admin.js` para usar `codigoDEA` indexado, permitiendo listar de inmediato los 86 funcionarios de División de Gestión Humana y del resto de las sedes.
    - **Compatibilidad con Selector de Fecha HTML5:** Conversión bidireccional automática del formato de texto `DD/MM/AAAA` a `YYYY-MM-DD` para visualización nativa fluida en el navegador.
    - **Emparejamiento Inteligente de Cargos y RAC:** Inyección dinámica y tolerancia a variaciones tipográficas en los selectores de Cargo y Código RAC para evitar deselecciones o campos vacíos.
    - **Normalización de Selector de Género:** Opciones normalizadas a valores canónicos completos: `FEMENINO` y `MASCULINO`.
  - **Ejecución y Despliegue en Vivo:**
    - Lote de 222 operaciones atómicas en Cloud Firestore confirmado con HTTP 200 OK bajo Zero-Cost Shield.
    - Compilación con Vite y despliegue exitoso en Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.36.0 (10 de Noviembre de 2026)

- **Ejecución en Vivo de Bloque 2 Metropolitano y Pueblos del Sur en Cloud Firestore:**
  - **Homogeneización Simétrica de 13.121 Expedientes Laborales:**
    - Procesamiento de los planteles educativos de los municipios Libertador (escuelas), Campo Elías, Sucre, Santos Marquina, Aricagua, Arzobispo Chacón, Guaraque y Padre Noguera.
    - Registro de 13.121 documentos canónicos simétricos bajo clave `{codigoDEA}_{cedula}` con sus 45 metadatos institucionales y flag `simetria_homologada: true`.
  - **Depuración Asimétrica de Claves Legadas:**
    - Eliminación atómica de 12.712 documentos viejos sueltos (`cargos_personal/{cedula}`).
    - Cero colisiones: los funcionarios de Planta Central (`0012...`) permanecen 100% protegidos y coexistiendo en armonía.
  - **Métricas de Operación y Escudo Zero-Cost:**
    - 25.833 operaciones atómicas procesadas en 65 lotes de 400 operaciones mediante `documents:commit`, todas confirmadas con HTTP 200 OK.
    - Cero lecturas consumidas en Firestore (100% Zero-Cost Shield).
  - **Auditoría en Vivo:**
    - Verificación exitosa en tiempo real con 100% de conformidad en Campo Elías (`OD00611406_22654384`), Sucre (`OD14731420_20435542`) y Planta Central (`001200330_9384726`).

---

### v2.35.1 (9 de Noviembre de 2026)

- **Optimización y Limpieza de Interfaz para Rol `plantadmin` (Planta Central):**
  - **Supresión Definitiva del Cascarón Escolar Residual (`#card-plantel-form`):**
    - Se ocultó por completo el contenedor `#card-plantel-form` (formulario de matrícula y datos escolares) para usuarios con rol `plantadmin` o planteles con denominación `SEDE ADMINISTRATIVA`.
    - Blindaje condicional estricto: la supresión aplica exclusivamente a sedes administrativas, garantizando que la pantalla del Director de Plantel (`plaadmin`) permanezca 100% visible, intacta y operativa.
  - **Cabecera Institucional en Nómina de Planta Central:**
    - Se adaptó el encabezado de la nómina para reflejar dinámicamente el nombre y código de la dependencia ministerial (ej. `🏛️ Personal Registrado — DIRECCION DE LA ZONA (Cód. 001200330)`), ofreciendo una interfaz pulcra y profesional.

---

### v2.35.0 (9 de Noviembre de 2026)

- **Control de Despliegue Exclusivo para Zona Educativa y Planta Central (`#admin-tab-despliegue`):**
  - **Tarjeta Institucional Dedicada (`#card-planta-despliegue`):**
    - Se incorporó en el panel de Despliegue Global, inmediatamente debajo del Switch Maestro, una tarjeta institucional con temática púrpura (`#9333ea`), ícono institucional (`🏛️`), badge de estado dinámico y switch de activación en tiempo real (`#chk-planta-despliegue`).
  - **Desacoplamiento del Cronograma Municipal de Libertador:**
    - Introducción del parámetro `planta_activa` en `configuracion/despliegue`, permitiendo que el despliegue de las dependencias administrativas de Zona Educativa opere con total autonomía respecto a las escuelas del municipio Libertador.
  - **Compuerta de Seguridad y Enrutamiento (`webapp/src/auth.js`):**
    - La puerta de enlace evalúa para el rol `plantadmin` la condición `planta_activa !== false` o su inclusión directa en `excepciones`. Si el módulo central está en pausa técnica, redirige cordialmente a la Sala de Espera institucional.
  - **Soporte de Excepciones Individuales para Dependencias Centrales:**
    - El buscador y tabla de excepciones admite códigos de dependencia (`001200330`–`001200341`), reconociéndolos automáticamente con el distintivo `🏛️ PLANTA CENTRAL`.

---

### v2.34.0 (9 de Noviembre de 2026)

- **Flujo Oficial de Registro y Sala de Espera para Jefes de División (`plantadmin`):**
  - **Selector Desplegable Oficial en el Registro (`#dynamic-plantadmin`):**
    - Al seleccionar el rol *Jefe de División / Planta Central (Zona Educativa)* en la vista de registro, el sistema presenta un menú desplegable con las 9 dependencias ministeriales oficiales, evitando la digitación manual de códigos numéricos de 9 dígitos.
  - **Validación Anti-Duplicados y Jerarquía Automática:**
    - Blindaje de autoridad única: restricción de un solo usuario activo o en revisión por código de dependencia central. En caso de existir un titular, el sistema notifica de inmediato su nombre y estatus.
    - Autocompletado jerárquico canónico: `estado: 'MERIDA'`, `municipio: 'LIBERTADOR'`, `parroquia: 'SAGRARIO'` y vinculación al nombre oficial de la sede administrativa.
  - **Enrutamiento Institucional y Sala de Espera:**
    - Al enviar la solicitud, el usuario recibe un mensaje de confirmación adaptado a la Zona Educativa y es dirigido a la Sala de Espera ("Cuenta en Revisión").
    - Se agregó el botón interactivo de **Reenviar Correo de Verificación** con temporizador de enfriamiento para solucionar incidentes con correos extraviados en Spam o enlaces caducados.
    - Soporte completo para recuperación de perfil institucional (`#recup-box-planta`).
  - **Gobernanza Administrativa:**
    - Las solicitudes quedan visibles y gestionables con un solo clic exclusivamente para `zonadmin` y `superadmin`, manteniéndose invisibles para el coordinador municipal de Libertador.

---

### v2.33.0 (9 de Noviembre de 2026)

- **Construcción y Adaptación de la Interfaz para Rol `plantadmin` (Planta Central / Zona Educativa):**
  - **Registro de Sedes Administrativas en Firestore (`planteles/{codDep}`):**
    - Creación de las 9 entidades institucionales de Zona Educativa Mérida con `denominacion: "SEDE ADMINISTRATIVA"`, `es_planta: true` y nómina precargada.
  - **Filtro Quirúrgico de Planta en Pantalla Principal:**
    - Supresión absoluta de campos de matrícula estudiantil (inicial, primaria, media, técnica, especial, adultos) y mallas curriculares escolares.
    - Supresión estricta del módulo de asistencia escolar y cuadratura.
    - Encabezado institucional adaptado: "Sede Administrativa / División" con municipio Libertador y parroquia Sagrario.
  - **Manejo Desacoplado del Campo `Oficina`:**
    - Incorporación del campo libre `Oficina / Coordinación / Dependencia Interna` en el formulario y asistente de personal (`#container-oficina` y `#wp-oficina`).
    - Distintivo visual en la tabla de personal (`🏢 <Oficina>`).
    - Búsqueda en vivo por oficina, nombre o cédula.
    - Exportación a Excel con la columna oficial `Oficina / Coordinación`.
  - **Gobernanza Institucional:**
    - El rol `plantadmin` queda bajo la tutela y auditoría exclusiva de `zonadmin` (inmune y desvinculado del usuario municipal de Libertador).
    - Protección de autoridad única (máximo 1 usuario activo por código de dependencia).

---

### v2.32.1 (9 de Noviembre de 2026)

- **Ejecución en Vivo de Bloque Especial Planta / Zona Educativa en Cloud Firestore (`RAC_zona.xlsx`):**
  - **Homogeneización Simétrica de 213 Funcionarios Centrales:**
    - Registro de 213 expedientes laborales bajo el estándar universal `{codigoDependencia}_{cedula}` (ej. `001200330_9384726` para el despacho de Zona Educativa).
    - Asignación de entidad institucional `denominacion: "SEDE ADMINISTRATIVA"`, `municipio: "LIBERTADOR"`, `parroquia: "SAGRARIO"` y flag de control `es_planta: true`.
  - **Saneamiento de División de Gestión Humana y Extracción de Oficinas:**
    - Para la dependencia ministerial `001200339`, se normalizó el nombre canónico eliminando los paréntesis: **`DIVISIÓN DE GESTIÓN HUMANA`**.
    - Las dependencias internas (Nómina, Obreros, Asesoría Jurídica, Asuntos Laborales, Evaluación, Tecnología, etc.) se desacoplaron e inyectaron al campo libre `oficina`.
  - **Convivencia Armónica de Docentes en Comisión de Servicio:**
    - Preservación sin colisión de los cargos de origen para 59 docentes comisionados a Zona Educativa, manteniendo activos tanto su nombramiento escolar (`{codigoDEA}_{cedula}`) como su asignación central (`{codigoDependencia}_{cedula}`).
  - **Depuración Asimétrica Legada:**
    - Eliminación de 213 claves legadas sueltas (`cargos_personal/{cedula}`).
  - **Zero-Cost Shield:** Ejecutado en 2 lotes atómicos con HTTP 200, 0 lecturas consumidas y solo 213 escrituras (1% de la cuota diaria). Verificación en vivo exitosa con `scripts/audit_planta.js`.

---

### v2.32.0 (9 de Noviembre de 2026)

- **Plan Maestro de Simetría SGH: Ejecución de Bloque 1 en la Nube y Arquitectura para Personal de Planta:**
  - **Alineación de Software WebApp (Fase 2):**
    - Enlace forzoso de clave simétrica `{codigoDEA}_{cedula}` en cada guardado del asistente (`webapp/src/personalWizard.js`), con inyección automática de metadatos de escuela (`plantel`, `ubicacion-fisica`, canonical `municipio`, `parroquia`) y depuración transparente del documento legado `{cedula}`.
    - Soporte en tiempo real en el Auditor de Cédulas (`webapp/src/admin.js`) con resolución de contingencia (`resolverDatosPlantel`) para visualización instantánea y homogénea de nombres de institución y ubicaciones tanto en tablas como en tarjetas individuales.
  - **Ejecución en Vivo de Fase 3 (Bloque 1 - Eje Panamericano y Valle del Mocotíes):**
    - Homogeneización en Cloud Firestore de **11.244 registros laborales** con clave universal `{codigoDEA}_{cedula}` mediante la API REST `documents:commit`.
    - Depuración masiva y atómica de **10.920 documentos asimétricos legados** (`cargos_personal/{cedula}`).
    - **Cero lecturas consumidas** en Firestore (Zero-Cost Shield), ejecutado en 56 lotes con 100% de éxito (HTTP 200) y respeto absoluto a la cuota Spark diaria.
    - Auditoría de comprobación en vivo exitosa: Casos testigo comprobados con HTTP 200 en registros simétricos y HTTP 404 en claves antiguas depuradas.
  - **Arquitectura para Personal de Planta / Zona Educativa (`RAC_zona.xlsx`):**
    - Modelado de las 10 dependencias centrales bajo la denominación `SEDE ADMINISTRATIVA` con clave universal `{codigoDependencia}_{cedula}`.
    - Definición del rol institucional `plantadmin` (jefes de división/coordinaciones) sin matrícula escolar, sin secciones y sin módulo de asistencia.
    - Regla de normalización de nombres para código `001200339`: Denominación limpia `DIVISIÓN DE GESTIÓN HUMANA` (paréntesis eliminados) y extracción automática del texto interno al campo libre institucional `oficina`.

---

### v2.31.1 (9 de Noviembre de 2026)

- **Carga Masiva Global de Regularización RAC (1.891 Funcionarios en 23 Municipios) y Sincronización de Estadísticas Estadal:**
  - **Regularización Masiva en Cloud Firestore:**
    - Incorporación de 1.891 expedientes digitales canónicos en `cargos_personal/{dea}_{ci}` con metadatos ministeriales completos del RAC (código RAC, horas, dependencia Nacional/Estadal, condición titular/contratado, UBCH, circuito comunal, centro de votación, teléfono, etc.).
    - Vinculación atómica en `planteles/{dea}.personal_resumen` para 669 planteles educativos receptores de todo el estado Mérida mediante `appendMissingElements`, con preservación absoluta de los registros preexistentes.
    - Ejecución en 7 lotes controlados de transacciones atómicas con 100% de éxito (HTTP 200) y consumo del 12,8% de la cuota diaria gratuita.
  - **Sincronización de la Ficha Resumen y Pizarra Estatal (Zero-Cost Shield):**
    - Actualización del archivo local `webapp/public/resumen_estadisticas.json` y de Firestore `estadisticas/resumen_global` con la realidad viva de la nómina: **26.756 cargos, 25.953 personas activas** (17.144 docentes, 1.630 administrativos, 7.836 obreros y 1.742 proyectados a jubilación).
    - Preservación y mapeo de los aliases de los 23 municipios para consultas ultra-rápidas a costo cero.
  - **Generación de Reportes WhatsApp por Municipio:**
    - Emisión de 23 reportes individualizados por municipio en `huerfanos/reportes_whatsapp_por_municipio/` y consolidado general en `huerfanos/reporte_whatsapp_todos_los_municipios.txt`.
  - **Despliegue:** Compilación limpia con Vite y despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.31.0 (9 de Noviembre de 2026)

- **Interruptor Maestro de Despliegue General y Modo Mantenimiento Institucional:**
  - **Interruptor Maestro en Panel de Administración (`webapp/src/admin.js` e `index.html`):**
    - Se incorporó en la pestaña **🚀 Despliegue** un interruptor visual interactivo (`#card-master-despliegue`) tipo switch que permite al administrador activar o pausar el acceso al sistema para todos los directores y planteles en tiempo real.
    - **Modo ENCENDIDO (Activo / Abierto):** Estado verde institucional. Habilita el ingreso de los directores conforme a la cuadrícula de municipios seleccionados.
    - **Modo APAGADO (En Mantenimiento):** Estado ámbar preventivo. Suspende el acceso para la totalidad de los planteles y directores, sin desarmar ni perder los municipios previamente marcados.
  - **Pantalla Oficial de Sistema en Mantenimiento (`webapp/src/auth.js`):**
    - Gatekeeper de seguridad actualizado para verificar `despliegue_activo !== false`.
    - Al estar apagado, los directores son dirigidos a la Sala de Espera con el mensaje oficial: *«El Sistema SGH se encuentra actualmente en labores de mantenimiento institucional y actualización técnica. Por favor, manténgase atento a los canales oficiales.»*
    - Se preserva el acceso ininterrumpido para los roles administrativos (`superadmin`, `admin`, `zonadmin`, `munadmin`).
  - **Despliegue:** Compilación limpia con Vite y despliegue completado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.30.3 (7 de Noviembre de 2026)

- **Blindaje Anti-Fantasmas en Nómina Excel, Gestión Administrativa y Eliminación Quirúrgica en Auditor:**
  - **Filtro Anti-Fantasmas en Exportador a Excel (`webapp/src/admin.js`):**
    - Se fortaleció la función de descarga de nómina consolidada para exigir obligatoriamente que cada registro cuente con nombre y apellido válidos ($\ge 2$ caracteres) y cédula legítima ($\ge 4$ dígitos), bloqueando de forma definitiva cualquier registro dummy o de prueba (`123`, `12345678`) y registros sin nombre.
  - **Potenciación de la Aspiradora Inteligente de BD:**
    - Criterio de saneamiento ampliado para barrer no solo registros totalmente vacíos, sino también registros con cédulas de prueba o registros sin nombre.
  - **Botón «🗑️ Eliminar Expediente» en Auditor de Cédulas:**
    - Incorporación de botón de eliminación directa con diálogo modal de confirmación en cada ficha del auditor, permitiendo a los administradores purgar anomalías directamente desde la interfaz.
  - **Despliegue:** Compilación en Vite y despliegue completado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.30.1 (6 de Noviembre de 2026)

- **Corrección de Cálculo de Matrícula Total y Subtotales Dinámicos en Memoria (Zero-Cost):**
  - **Problema Reportado:** Tras los ajustes de distribución de secciones en primaria, el campo de matrícula total (`id="inp-matricula-total"`) no actualizaba dinámicamente la sumatoria de las casillas cargadas, y los subtotales por nivel (`tot-inicial`, `tot-primaria`, `tot-media-gen`, `tot-media-tec`, `tot-especial`, `tot-adulto`) no reflejaban valores al abrir el formulario.
  - **Causa Raíz:**
    1. El listener de eventos delegados en `plantel-form` evaluaba `e.target.tagName === 'input'`, ignorando los eventos sintéticos despachados sobre `#contenedor-matricula`.
    2. La función de restauración de datos (`mostrarCandado`) iteraba sobre las claves del plan incluyendo la propiedad interna `"vacantes"`, lo que forzaba `targetLetra = 'U'` y reseteaba a cero las casillas de matrícula en secciones individuales.
    3. Al alternar dinámicamente de una sección (`U`) a dos o más secciones (`A`, `B`), las claves de entrada cambiaban sin preservación bidireccional.
  - **Solución Implementada:**
    - Creada la función `recalcularMatriculaTotalUI()` en `webapp/src/main.js`, ejecutada en memoria volátil de cliente (**Zero-Cost**, 0 lecturas y 0 escrituras a Firestore).
    - Deserialización segura de todos los niveles educativos (Inicial, Primaria, Media General, Media Técnica, Especial y Adulto) calculando subtotales por nivel y total general en tiempo real.
    - Mecanismo de preservación bidireccional `U` ↔ `A` en todas las modalidades.
    - Despliegue en Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.30.0 (5 de Noviembre de 2026)

- **Módulo de Auditoría Quirúrgica de Personal y Detección de Duplicados en Tiempo Real (Zero-Cost):**
  - **Requerimiento Institucional:**
    - Se requirió dotar a la administración de una herramienta de control y verificación inmediata para responder a directores y supervisores sobre funcionarios presuntamente duplicados, cruzados o con errores de adscripción institucional.
    - Se exigió la capacidad de auditar por número de cédula y examinar la ficha o expediente completo en cada una de las instituciones donde aparezca, para diagnosticar inconsistencias de nómina (horas, cargo, dependencia, situación laboral) garantizando el estricto cumplimiento de la política Zero-Cost del Plan Spark de Firebase.
  - **Arquitectura y Solución Técnica Zero-Cost:**
    - **Consulta Quirúrgica Indexada (`webapp/src/admin.js`):**
      - Búsqueda directa sobre `cargos_personal` mediante `where('cedula', 'in', variantes)` cubriendo variantes numéricas y con prefijo (`V-`, `E-`).
      - Costo de cuota mínimo absoluto: solo consume 1 lectura si el funcionario es único, 2 lecturas si está duplicado, o 0 si no existe.
    - **Visualizador Comparativo de Duplicidades (`webapp/index.html` & `admin.js`):**
      - Banner dinámico inteligente: verde (`🟢 REGISTRO ÚNICO Y VÁLIDO`) o rojo (`⚠️ ALERTA DE DUPLICIDAD / MULTI-PLANTEL`).
      - En caso de duplicidad, genera una **Tabla Resumen Comparativa Frente a Frente** (Plantel, DEA, Municipio, Cargo, Horas, Situación, Dependencia) para identificar la contradicción al instante.
      - Genera **Expedientes Completos Detallados por Institución**: Datos laborales, carga horaria y desglose de asignaturas (planes 31059, 31060 o primaria), expediente personal, contacto, dotación, salud y observaciones.
      - Botones de acción directa: *"Ver Escuela"* (`abrirFichaAuditoria`) y *"Modo Supervisión"* (`iniciarSupervisionPlantel`).
    - **Integración en Panel Administrativo (`webapp/index.html`):**
      - Nuevo botón de acceso directo en el sidebar: `🔍 Auditor de Cédula`.
      - Nueva pestaña de administración `#admin-tab-auditor-cedula` con formulario de búsqueda, atajo con tecla `Enter`, estado inicial intuitivo y spinner de carga.
  - **Control SemVer y Despliegue:**
    - Incremento SemVer a versión MENOR **v2.30.0** (nueva funcionalidad) en `webapp/package.json` y en las 5 cabeceras/vistas de `webapp/index.html`.
    - Compilación exitosa en Vite (819ms) y despliegue a producción en Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.29.7 (5 de Noviembre de 2026)

- **Corrección Integral de Persistencia y Caché en Edición de Planteles (Sincronización Instantánea y Compatibilidad de Esquema):**
  - **Requerimiento Institucional:**
    - Se reportó que al guardar la edición de campos institucionales de un plantel desde el panel administrativo (`#modal-plantel` en `admin.js`), el sistema notificaba éxito, pero al reabrir la ventana o consultar la ficha el plantel continuaba mostrando la información anterior sin reflejar los cambios realizados.
  - **Causa Raíz Diagnosticada:**
    - **Caché Estático de Sesión no Invalidado:** Al completar la edición y llamar a `loadPlanteles()`, la función recurría de inmediato a `sessionStorage` (`sgh_cache_planteles_ESTADAL` y cachés municipales) restaurando los datos antiguos en memoria (`currentPlanteles`) y abortando la sincronización en vivo.
    - **Retención en Ficha de Supervisión:** La caché en memoria `window._cacheSupervision[dea]` retenía el objeto obsoleto de la escuela.
    - **Campos en Blanco por Formato de Nombres:** Planteles históricos con `nombre-plantel` almacenado como cadena plana provocaban que `plantel['nombre-plantel']?.nominal` fuera `undefined`, abriendo el campo vacío.
    - **Falta de Llaves Duales:** Faltaba la sincronización simétrica de llaves con guion bajo (`nuevo_eponimo`, `codigoPlantel`, `codigoDEA`).
  - **Solución Implementada:**
    - **Módulo de Administración (`webapp/src/admin.js`):**
      - Actualización atómica inmediata en memoria de `currentPlanteles` al guardar la edición, preservando matrícula, secciones y nómina.
      - Purga y actualización proactiva de cachés en `sessionStorage` (`limpiarPlantelesEstadalCache()`, `guardarPlantelesEstadalCache()` y cachés municipales).
      - Invalidación de `window._cacheSupervision` para el DEA editado.
      - Soporte de recarga forzada en `loadPlanteles(forzarSync = true)`.
      - Incorporación de listener y botón de recarga forzada `#btn-refrescar-planteles`.
      - Blindaje de lecturas nominales y de código DEA con respaldos multi-formato en `openPlantelModal`.
      - Actualización simétrica en eliminación de planteles (`btn-del-plantel`) con purga de caché.
    - **Módulo Principal de Directores (`webapp/src/main.js`):**
      - Blindaje de lectura en `mostrarCandado` para nombres y códigos DEA.
      - Al guardar matrícula y datos institucionales (`form.onsubmit`), purga inmediata de cachés en `sessionStorage` para sincronizar la vista del administrador.
    - **Interfaz (`webapp/index.html`):**
      - Incorporación del botón **"🔄 Sincronizar"** en la barra superior de herramientas de la tabla de planteles.
  - **Control SemVer y Despliegue:**
    - Elevación de versión a PARCHE `v2.29.7` en `webapp/package.json` y en las 5 ubicaciones visibles de `webapp/index.html`.
    - Compilación exitosa en Vite (815ms) y despliegue oficial a producción en Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.29.6 (4 de Noviembre de 2026)

- **Optimización Preventiva de Cuotas de Correo y Protección del Plan Spark (Ocultamiento de "¿Olvidaste tu contraseña?"):**
  - **Requerimiento Institucional:**
    - Para evitar la saturación del cupo diario gratuito de correos automáticos en Firebase (100 correos/día en el plan Spark) y prevenir intentos fallidos de directores al no recibir los enlaces de recuperación (debido a filtros de spam de proveedores externos), se solicitó invisibilizar el acceso público de restablecimiento de contraseña en la pantalla de inicio de sesión. El equipo de administración asume el acompañamiento y asignación asistida de accesos mediante enlaces directos por WhatsApp.
  - **Solución Implementada:**
    - **Pantalla de Inicio de Sesión (`webapp/index.html`):**
      - Se aplicó `display: none !important;` al enlace `#link-forgot-pwd` («¿Olvidaste tu contraseña?»), retirándolo de la vista de los usuarios en el login.
      - Se mantiene la estructura interna protegida sin alterar la estabilidad de scripts ni generar excepciones en `webapp/src/main.js`.
  - **Control SemVer y Despliegue:**
    - Elevación de versión a PARCHE `v2.29.6`.
    - Compilación exitosa en Vite (1.23s) y despliegue a producción en Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.29.5 (3 de Noviembre de 2026)

- **Buscador Integral Multi-Criterio con Soporte Completo por Correo Electrónico en Usuarios del Sistema y Asistente de Personal:**
  - **Requerimiento Institucional:**
    - Se solicitó que en el apartado de Usuarios del Sistema el buscador permita filtrar, además del nombre y la cédula, el correo electrónico institucional o personal del funcionario/usuario.
  - **Solución Implementada:**
    - **Módulo de Usuarios del Sistema (`webapp/src/admin.js`):**
      - Normalización exhaustiva del campo de correo electrónico para soportar todas las variantes presentes en la base de datos (`u.email`, `u.correo`, `u.correo_electronico`, `u['correo-electronico']`, `u.user_email`).
      - Prioridad inteligente de búsqueda por identidad: si el término buscado coincide directamente con el correo o con la cédula completa, el resultado se despliega de inmediato sin ser enmascarado por filtros secundarios de estado o municipio.
      - Respaldo visual en la tabla para desplegar `Sin correo` en lugar de `undefined` en registros incompletos.
    - **Módulo de Personal del Plantel (`webapp/src/personalWizard.js` y `webapp/index.html`):**
      - Enriquecimiento de cada fila de la nómina con `tr.dataset.correo` capturando el correo del trabajador.
      - Ampliación del motor de búsqueda en tiempo real para evaluar Cédula, Nombre y Correo Electrónico simultáneamente.
      - Actualización de los marcadores de posición (*placeholders*) en las barras de búsqueda para reflejar explícitamente el soporte de correo.
  - **Control SemVer y Despliegue:** Elevación a versión PARCHE `v2.29.5`. Compilado con Vite en 1.11s y sincronizado.

---

### v2.29.4 (3 de Noviembre de 2026)

- **Configuración Granular de Secciones por Grado en Educación Primaria (Resolución de Secciones Asimétricas y Persistencia de Matrícula):**
  - **Requerimiento Institucional:**
    - Se reportó mediante video explicativo un incidente crítico en el módulo de Matrícula de Primaria (`Plan 21000`): planteles con distribución irregular de secciones (por ejemplo, 1º a 6º con 2 secciones A y B, pero 3er Grado con 3 secciones A, B y C) no podían declarar la sección C directamente debido a que el sistema calculaba un reparto equitativo rígido desde 1er Grado. Al forzar un total mayor (15 secciones) para habilitar 3er Grado C y guardar con secciones vacías en 1ro y 2do, al recargar la página el sistema recalculaba las secciones hacia abajo a 13, recortando 3er Grado C y ocultando los datos de sus 26 estudiantes.
  - **Solución Implementada (Opción 1 Estructural):**
    - **Interfaz por Grado (`webapp/index.html`):** Se reemplazó el campo único de "Secciones Totales" por una cuadrícula responsiva con 6 selectores independientes (1er Grado a 6to Grado), idéntico al estándar de Media General. El total global se calcula y refleja automáticamente en tiempo real.
    - **Renderizado Dinámico Preservativo (`webapp/src/main.js`):** `_renderCajasPrimaria` ahora procesa la configuración exacta de secciones por grado, generando únicamente las secciones requeridas (evitando secciones vacías o ficticias), preservando los valores ingresados por el usuario durante la interacción.
    - **Persistencia en Firestore y Retrocompatibilidad Total:** En `secciones-planes.21000` se almacenan las secciones por grado `{ "1": n, "2": n, ... }` como fuente de verdad autoritativa. Se corrigió la interpretación de la letra `'U'` (Sección Única = 1 sección), impidiendo que el algoritmo la tratara como la letra 21 del alfabeto (lo cual inflaba los grados a 21 secciones y el total a 89).
    - **Modal de Vacantes:** `_abrirModalVacantes` ahora consulta directamente las secciones por grado activas, manteniendo sincronizada la matriz de vacantes.
  - **Validación Local:** Probada exhaustivamente mediante suite automatizada Playwright (creación de secciones asimétricas con secciones únicas 'U', carga de alumnos, recarga de página y recuperación de planteles legados con 100% de éxito). Versión lista para prueba local del usuario previa al despliegue.
- **Flexibilización de Horas en Asistente de Personal:**
  - El campo `wp-horas-administrativas` (`Horas Administrativas`) se estableció como opcional en la interfaz y en el motor de validación (`webapp/src/personalWizard.js` y `webapp/index.html`), removiendo validaciones bloqueantes y el asterisco obligatorio, permitiendo guardar personal sin exigir horas administrativas obligatorias.

---

### v2.29.3 (3 de Noviembre de 2026)

- **Alta Institucional y Vinculación de Nómina Huérfana para Escuela Gabriel Marciano Parra (`OD03541414`):**
  - **Requerimiento Institucional:**
    - Se solicitó auditar y activar en el sistema el código DEA `OD03541414`, el cual no figuraba en la base de datos de planteles y mantenía a su personal docente y de cocina en condición de "huérfanos de plantel".
  - **Diagnóstico y Conciliación:**
    - Al auditar `migracion/huerfanos.csv` y `RAC ESTADO MERIDA - PERSONAL.csv`, se confirmaron 7 funcionarios asignados a la **Escuela Gabriel Marciano Parra** (código de dependencia 5997), ubicada en Santa Elena de Arenales, Municipio Obispo Ramos de Lora (6 docentes estadales y 1 cocinera escolar nacional).
  - **Solución Implementada:**
    - **Alta en Colección `planteles`:** Se creó el documento `planteles/OD03541414` con dependencia Estadal, nivel Primaria, turno Mañana, y su nómina vinculada en `personal_resumen`.
    - **Inyección de Expedientes en `cargos_personal`:** Se crearon los 7 expedientes individuales con sus llaves compuestas `OD03541414_${cedula}`.
    - **Sincronización de Catálogos:** Se agregaron los metadatos institucionales del plantel en `bd_sgh.json` y `webapp/public/bd_sgh.json` bajo el Municipio Obispo Ramos de Lora, Parroquia Santa Elena de Arenales.
  - **Despliegue y SemVer:** Versión PARCHE `v2.29.3`. Compilada en Vite (718 ms), desplegada a Firebase Hosting (`https://sgh-merida.web.app`) y sincronizada con GitHub (`origin main`).

---

### v2.29.2 (3 de Noviembre de 2026)

- **Corrección de Discrepancia Canónica y Acceso Universal en Control de Despliegue Global (Antonio Pinto Salinas / Salina):**
  - **Requerimiento y Diagnóstico:**
    - Se reportó que el municipio Antonio Pinto Salinas no permitía el ingreso de sus directores (`plaadmin`) a la plataforma, manteniéndolos bloqueados en pantalla de espera («El Sistema SGH aún no está habilitado para el municipio...»), a pesar de que en el módulo administrativo «Control de Despliegue Global» el interruptor aparecía activo y encendido.
    - **Causa Raíz Identificada:** La geografía canónica de la base de datos (`bd_sgh.json`) y los perfiles de 40 directores en Firestore tienen grabado el municipio en singular: `ANTONIO PINTO SALINA`. Sin embargo, la matriz de botones de despliegue en `admin.js` guardaba la configuración con la «S» final: `ANTONIO PINTO SALINAS`. Al validar el acceso en `auth.js`, la comparación estricta de cadenas fallaba impidiendo el acceso a los planteles de dicha jurisdicción.
  - **Solución Implementada:**
    - **Inyección Inmediata en Base de Datos:** Se actualizó en vivo el documento `configuracion/despliegue` en Firestore para incluir tanto `ANTONIO PINTO SALINA` como `ANTONIO PINTO SALINAS` y los alias ortográficos de otros municipios.
    - **Normalización Inteligente en Acceso (`auth.js`):** Se integró la función `normalizarMunicipio()` en la compuerta de acceso institucional, evaluando si el municipio del usuario coincide canónicamente con cualquiera de los municipios activos del despliegue sin importar discrepancias de plural o acentos.
    - **Sincronización de Variantes en Panel Administrativo (`admin.js`):** Se modificó la renderización y guardado del despliegue global para que al conmutar un municipio se persistan automáticamente sus variantes canónicas y aliases (`getVariantesMunicipio()`), asegurando compatibilidad hacia el pasado y futuro.
  - **Despliegue y SemVer:** Versión PARCHE `v2.29.2`. Compilada en Vite (829 ms), desplegada a Firebase Hosting (`https://sgh-merida.web.app`) y sincronizada con GitHub (`origin main`).

---

### v2.29.1 (3 de Noviembre de 2026)

- **Alta Institucional y Vinculación de Nómina Huérfana para Escuela Elpidio Brandtt Meléndez (`OD13281412`):**
  - **Requerimiento Institucional:**
    - Se solicitó verificar y dar de alta en el sistema la institución educativa identificada con el código DEA `OD13281412`, la cual no aparecía en el catálogo de planteles pero contaba con personal docente y obrero asignado en el censo RAC original.
  - **Diagnóstico y Conciliación:**
    - Tras auditar el archivo maestro de nómina (`RAC ESTADO MERIDA - PERSONAL.csv`), se identificaron 11 trabajadores en condición de "huérfanos de plantel", adscritos a la **Escuela Elpidio Brandtt Meléndez** (antes Elpidio Branth), ubicada en Aldea Mocaz, Parroquia El Morro, Municipio Libertador.
  - **Solución Implementada:**
    - **Alta en Colección `planteles`:** Se creó el documento `planteles/OD13281412` con dependencia Estadal, niveles Inicial - Primaria, turno Mañana, matrícula histórica de 41 estudiantes, y su array `personal_resumen` con los 11 funcionarios vinculados.
    - **Inyección de Expedientes en `cargos_personal`:** Se crearon los 11 expedientes completos con llaves compuestas `OD13281412_${cedula}`, incluyendo a la Directora/Docente Yanelys Ruiz Peña (C.I. 23.583.693), 8 docentes estadales y 2 cocineras CNAE.
    - **Sincronización de Catálogos:** Se agregaron los metadatos institucionales del plantel en `bd_sgh.json` y `webapp/public/bd_sgh.json` bajo la parroquia El Morro, Municipio Libertador.
  - **Despliegue y SemVer:** Versión PARCHE `v2.29.1`. Compilada en Vite (696 ms), desplegada a Firebase Hosting (`https://sgh-merida.web.app`) y sincronizada con GitHub (`origin main`).

---

### v2.29.0 (3 de Noviembre de 2026)

- **Corrección Asistida de Cédulas y Blindaje Anti-Colados en Gestión de Personal:**
  - **Requerimiento Institucional:**
    - Se identificaron dos requerimientos críticos para la jornada de actualización del personal:
      1. Permitir la corrección de cédulas de identidad erróneas en los expedientes de personal cargados previamente.
      2. Blindar el formulario de personal para que, al presionar «Actualizar Empleado» o «Cancelar», la sección de captura se cierre y oculte inmediatamente, erradicando el riesgo de que directores ingresen personal nuevo no autorizado («colados»).
  - **Solución Implementada:**
    - **Habilitación de Edición de Cédula:** Se desbloqueó la casilla `#wp-cedula` en el formulario (`readOnly = false`), almacenando en memoria la cédula original (`window._cedulaOriginalEnEdicion`).
    - **Migración Atómica de Expediente:** Si la cédula es modificada, el sistema valida que no colisione con otro funcionario en el mismo plantel, crea el nuevo documento en `cargos_personal` con la llave compuesta `${dea}_${newCedula}`, elimina de forma limpia el documento con la cédula errónea y actualiza el array `personal_resumen` en el documento del plantel.
    - **Ocultamiento Automático del Formulario:** Se reconfiguró `limpiarFormularioPersonal()` y `mostrarFormularioPersonal()` para que `#seccion-registro-personal` permanezca oculta (`display: none`) por defecto y solo se abra cuando el director pulse «Editar» en un empleado existente o «Incorporar por Traslado». Al actualizar o cancelar, el formulario se cierra y oculta de inmediato devolviendo la vista a la tabla.
    - **Candado de Seguridad en Guardado:** Bloqueo explícito en `guardarPersonalInline` que rechaza cualquier intento de guardar registros que no correspondan a una edición activa o a un traslado oficial autorizado.
  - **Despliegue y SemVer:** Versión MENOR `v2.29.0`. Compilada en Vite (1.17s), desplegada a Firebase Hosting (`https://sgh-merida.web.app`) y sincronizada con GitHub (`origin main`).

---

### v2.28.0 (2 de Noviembre de 2026)

- **Filtro Selector por Municipio en Gestión de Usuarios del Sistema:**
  - **Requerimiento y Necesidad Operativa:**
    - Se solicitó la capacidad de filtrar usuarios directamente por municipio en la pestaña "Usuarios del Sistema" del panel administrativo (`admin-tab-validacion`), ya que los administradores necesitaban auditar usuarios en municipios específicos sin tener que recorrer una lista extensa con cientos de directores y coordinadores.
  - **Solución Implementada:**
    - Se incorporó un nuevo selector desplegable `#filter-municipio-usuario` (`container-filter-municipio-usuario`) en la barra de herramientas de la tabla de usuarios (`webapp/index.html`).
    - Se pobló automáticamente con los 23 municipios oficiales del estado Mérida utilizando `getMunicipios()`.
    - **Control RBAC de Visualización:** El selector de municipios se muestra exclusivamente a los roles `superadmin` y `zonadmin` (quienes tienen competencia estadal), manteniéndose oculto para `munadmin` quienes únicamente gestionan su jurisdicción local.
    - **Filtrado Reactivo en Memoria (Zero-Cost):** Integrado a la función `renderUsuariosList()` de `webapp/src/admin.js`, permitiendo combinar de forma simultánea el filtro de municipio con el filtro de rol (`filterRolUsuario`), estado de aprobación (`filterEstado`) y el buscador de texto (`inpBuscarUsuario`), con resolución de respaldo municipal a través del plantel para directores (`plaadmin`).
    - **Mensajes de Búsqueda Precisos:** Al no encontrarse coincidencias, el sistema informa con claridad si no existen usuarios registrados o si no hubo coincidencias de búsqueda dentro del municipio seleccionado.
  - **Despliegue y SemVer:** Versión MENOR `v2.28.0`. Compilada en Vite (776 ms), desplegada a Firebase Hosting (`https://sgh-merida.web.app`) y sincronizada con GitHub (`origin main`).

---

### v2.27.0 (2 de Noviembre de 2026)

- **Migración Automática en Cascada al Modificar Código DEA de un Plantel (Opción 2):**
  - **Requerimiento y Diagnóstico Institucional:**
    - Si un administrador modifica el código DEA de una institución educativa desde el modal de edición (`ModalPlantel`) debido a una corrección de código erróneo, los funcionarios registrados previamente en `cargos_personal` y los directores asignados en `usuarios` quedaban desvinculados ("referencia rota"), requiriendo migraciones manuales individuales.
  - **Solución Implementada:**
    - Se incorporó la función institucional `migrarEnCascadaCodigoDEA(deaViejo, deaNuevo, nombrePlantel)` en `webapp/src/admin.js`.
    - **Nómina de Personal (`cargos_personal`):** Al detectar `codP !== id`, el sistema busca de manera indexada todos los funcionarios adscritos al DEA anterior (tanto por `codigo-plantel` como por `codigoDEA`). Genera sus nuevos expedientes con la llave compuesta actualizada `${deaNuevo}_${cedula}`, actualiza su ubicación física y elimina de forma limpia el documento anterior.
    - **Resumen Institucional (`personal_resumen`):** Sincroniza en un solo movimiento el array `personal_resumen` en el documento del nuevo plantel en Firestore para que la visualización sea inmediata.
    - **Directores Institucionales (`usuarios`):** Localiza los usuarios directores vinculados al DEA anterior (`jerarquia.plantel_codigo` y `plantel_codigo`) y actualiza su asignación al nuevo código, sincronizando además la memoria de la tabla de usuarios en pantalla sin recargar.
    - **Alerta de Confirmación:** Tras completar la operación, el panel administrativo presenta un diálogo detallando exactamente cuántos funcionarios de nómina y cuántos directores fueron migrados en cascada.
  - **Despliegue y SemVer:** Versión MENOR `v2.27.0`. Compilada en Vite (782 ms) y sincronizada con GitHub (`origin main`).

---

### v2.26.2 (2 de Noviembre de 2026)

- **Hotfix: Soporte Seguro de Fusión (`{ merge: true }`) en Edición de Planteles:**
  - **Diagnóstico:**
    - Al intentar guardar cambios en la ficha institucional de un plantel desde el panel administrativo (`ModalPlantel`), el sistema emitía el error: `FirebaseError: Function setDoc() called with invalid data. deleteField() cannot be used with set() unless you pass {merge:true} (found in field planes_estudio in document planteles/...)`.
    - Esto ocurría porque al editar un plantel, el sistema limpiaba los campos obsoletos (`planes_estudio`, `ubicacion`, `turno`) mediante la instrucción `deleteField()`, pero la invocación a `safeSetDoc()` no incluía la opción `{ merge: true }`, violando las restricciones del SDK de Firestore.
  - **Solución Implementada:**
    - Se incorporó la opción `{ merge: true }` en todas las ramas de guardado (`safeSetDoc`) dentro de `admin.js`.
    - Se blindó la actualización de documentos (`safeUpdateDoc`) con bloque de contingencia: si el documento aún no existía físicamente en Firestore (proveniente únicamente del catálogo local), se crea automáticamente con `{ merge: true }` sin arrojar error.
    - Se garantizó la preservación de matrícula y secciones si se modifica o renombra el código DEA de la institución.
  - **Despliegue y SemVer:** Versión PATCH `v2.26.2`. Compilada en Vite (745 ms) y sincronizada con GitHub (`origin main`).

---

### v2.26.1 (2 de Noviembre de 2026)

- **Alta Institucional y Carga de Nóminas para Planteles Rurales de Piñango (Municipio Miranda):**
  - **Diagnóstico y Requerimiento:**
    - Se solicitó auditar si existía personal huérfano para tres planteles: `OD13071412`, `OD13471413` y `OD00901413`.
    - `OD13071412` (Aura Marina Saavedra de Torres, Jacinto Plaza - Libertador): De dependencia municipal, no cuenta con personal en las nóminas centralizadas del RAC ni en la lista de huérfanos (0 registros).
    - `OD13471413` (Escuela Estadal José Audelino Delgado Castellano, Piñango - Miranda) y `OD00901413` (Francisca Sánchez de Palmi, Piñango - Miranda): Resultaron **POSITIVOS**, figurando en los registros maestros del RAC con 4 y 5 trabajadores respectivamente, compartiendo la misma Directora Encargada: Prof. Carmen Teresa Araujo Delgado (V-15920318).
  - **Acciones y Carga en Base de Datos Realizadas:**
    - **Alta de Planteles en Firestore (`planteles/`):** Se crearon los documentos oficiales para ambos planteles en Firestore (`OD13471413` y `OD00901413`) con su información geográfica (Piñango, Miranda, Rural), dependencias (Estadal), códigos estadísticos (`141026` y `141027`), planes de estudio de Primaria (`21000`) y matrícula histórica registrada (10 y 9 alumnos respectivamente).
    - **Inyección de 9 Registros de Nómina en `cargos_personal`:** Se cargaron los 9 expedientes con sus datos completos de filiación, contacto, formación, cargo, código RAC, carga horaria, turnos y ubicación administrativa:
      - Para `OD13471413`: V-15920318 (Carmen Araujo, Directora/Docente IV), V-23725365 (María Paredez, Docente Contratada), V-20848531 (Mary Paredes, Cocinero I/Obrero), V-20848528 (Francis Lobo, Cocinero I/Obrero).
      - Para `OD00901413`: V-15920318 (Carmen Araujo, Directora/Docente IV), V-20848536 (Yoselin Ramírez, Docente III), V-20435039 (Sandra Paredes, Docente), V-13391614 (Arminda Lobo, Cocinero I/Obrero), V-18310359 (Grecia Ramírez, Cocinero I/Obrero).
    - **Sincronización de `personal_resumen`:** Ambos planteles quedaron precargados con su array de `personal_resumen` para que al ingresar la directora encuentre su nómina disponible de inmediato.
    - **Actualización de Catálogos Locales:** Sincronizados `bd_sgh.json` y `webapp/public/bd_sgh.json`.
  - **Despliegue y SemVer:** Versión PATCH `v2.26.1`. Compilado en Vite (1.30s) y sincronizado con GitHub (`origin main`).

---

### v2.26.0 (2 de Noviembre de 2026)

- **Soporte Institucional Multi-Plantel para Directores (`plaadmin`) con Cédula Compartida:**
  - **Diagnóstico y Requerimiento:**
    - Se identificaron casos reales de directores encargados o directores de circuitos escolares y NER en el estado Mérida con 2, 5 o más de 10 planteles a su cargo. Al intentar registrar cada plantel con su correo institucional y su código DEA respectivo, el sistema bloqueaba el registro advirtiendo que la cédula ya existía en la base de datos de usuarios.
  - **Solución Implementada (Opción 1 Aprobada):**
    - Se flexibilizó la barrera institucional de cédula única para el rol `plaadmin`, permitiendo que una misma persona (misma cédula) registre múltiples planteles educativos, siempre y cuando cada registro corresponda a un código DEA diferente.
    - Se mantuvo intacto el candado de no duplicidad de plantel (un mismo código DEA jamás podrá tener dos directores activos o en validación) y el candado de un único coordinador por municipio (`munadmin`).
    - En caso de que el mismo director intente registrarse dos veces para el mismo código DEA, el sistema le notifica amigablemente que ya posee cuenta para esa institución específica.
  - **Despliegue y SemVer:** Versión MENOR `v2.26.0` compilada en Vite (708 ms) y desplegada a producción en Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.25.1 (2 de Noviembre de 2026)

- **Corrección en Cálculo y Persistencia de Matrícula Total (Maternal e Inicial):**
  - **Diagnóstico (Evidencia en Video):**
    - En el formulario del director, al ingresar matrícula en Educación Inicial (Maternal + Preescolar), el subtotal visual de la sección "Total Inicial" sumaba correctamente, pero al presionar *"Guardar Datos y Continuar"*, el campo superior *"Matrícula (Total Calculada)"* (`inp-matricula-total`) quedaba con un valor inferior o congelado, omitiendo a los alumnos registrados en Maternal.
  - **Causa Raíz:**
    - En `webapp/src/main.js`, durante el empaquetado del guardado, el bloque de Maternal se guardaba en el documento como `matricula.basica['20000'].materna`, mientras que la función encargada de sumar el total general (`sumFem + sumMas`) consultaba la clave en inglés `matricula.basica['20000'].maternal?.['total-mat-fem']`. Debido a la discrepancia de nombres (`materna` vs `maternal`), la matrícula de Maternal se evaluaba como 0 en la sumatoria global, guardando en Firestore un `total-gen` y `matricula-total` truncado que luego sobreescribía la interfaz.
  - **Solución Técnica Implementada:**
    - Se implementó soporte dual y retrocompatible (`maternal || materna`) tanto para la lectura, la persistencia en Firestore (`matricula.basica['20000']` y `secciones-planes['20000']`) como para la suma general de género (`sumFem` y `sumMas`).
    - Se sincronizó la sumatoria en vivo del formulario (`plantel-form`) para que `matTotal` sume de forma directa e incontestable los subtotales de cada nivel activo (`totIni + totPri + sumMg + sumMt + totEsp + totAdu`), garantizando paridad matemática exacta en todo momento.
    - Se configuraron cabeceras estrictas de anti-caché en `firebase.json` (`Cache-Control: no-cache, no-store, must-revalidate`) para forzar a los navegadores móviles a descargar siempre la última versión de la aplicación sin retener bundles obsoletos en memoria.
  - **Despliegue y SemVer:** Versión PATCH `v2.25.1` compilada en Vite (687 ms) y desplegada a producción en Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.25.0 (2 de Noviembre de 2026)

- **Escuela Laboratorio Ficticia (`DEMO140000`) y Usuario Director Sandbox para Soporte en Tiempo Real:**
  - **Diagnóstico y Requerimiento:**
    - El Desarrollador y Administrador requirió contar con un entorno de pruebas idéntico a la pantalla del director (`plaadmin`) para replicar en tiempo real dudas, procedimientos y asistencias a directores por WhatsApp sin contaminar ni alterar las métricas oficiales ni las nóminas de Mérida.
  - **Arquitectura de Blindaje y Sandbox Creado:**
    - **Plantel Ficticio en Firestore (`planteles/DEMO140000`):** Creado con código DEA `DEMO140000`, Epónimo: *"PLANTEL EXPERIMENTAL PILOTO SGH"*, Parroquia Sagrario, Municipio Libertador, habilitado con planes de Inicial (20000), Primaria (21000), Media General (31059) y Media Técnica (31060), identificado con bandera `es_demo: true`.
    - **Usuario Director Aprobado en Auth y Firestore:** Creado con UID `1P9RI6NwNCQWFlQJ4VLstAgwxix1`, correo `alfonsozere@gmail.com`, clave configurada, correo marcado como verificado administrativamente (0 consumo de cuota Spark) y rol `plaadmin` vinculado a `DEMO140000`.
    - **Inyección de Personal Demo Multicargo (5 Registros):** Se cargó en `cargos_personal` y `personal_resumen` una nómina de prueba realista: Docente de Aula Primaria (V-99000001, 1121DI), Docente de Media General por Horas (V-99000002, 1125DB), Secretaria Administrativa (V-99000003, 5022N), Obrero de Mantenimiento (V-99000004, 8036N) y Cocinera de la Patria CNAE (V-99000005, 8991N).
    - **Matrícula Piloto y Desbloqueo Automático:** Se configuró una matrícula muestra de 30 estudiantes (Grado 1A) con `datos_completados: true` para desbloquear la tabla de personal inmediatamente sin obligar al director a completar el Paso 1.
    - **Escudo Protector en Métricas y Exportaciones:**
      - Se blindó la función de auditoría de matrícula (`verificarPlantelTieneMatricula`) para retornar siempre `{ tiene: false, total: 0 }` ante planteles demo.
      - Se excluyeron automáticamente de las exportaciones a Excel tanto de planteles (`ejecutarExportacionPlantelesExcel`) como de nóminas (`ejecutarExportacionNominaExcel`).
      - Se ocultó de la vista de coordinadores municipales (`munadmin`) para evitar confusiones en Libertador, y se identificó visualmente en el panel de superadmin con distintivo `🧪 Laboratorio DEMO`.
  - **Herramienta Administrativa para Recuperación de Contraseñas Out-of-Band:**
    - Se implementó script de soporte (`scratch/generar_enlace_recuperacion.js`) que genera enlaces oficiales de restablecimiento de contraseña vía Identity Toolkit REST (`returnOobLink: true`), mitigando el error 429 por agotamiento de cuota diaria de correos salientes del plan Spark.
  - **Despliegue y SemVer:** Versión MENOR `v2.25.0` compilada en Vite (734 ms) y desplegada a producción en Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.24.1 (2 de Noviembre de 2026)

- **Corrección de Referencia y Garantía de Plenos Privilegios para Superadmin en Edición de Planteles:**
  - **Diagnóstico del Inconveniente (Causa Raíz):**
    - El Administrador (rol `superadmin`) reportó que al presionar el botón de editar en la tabla de planteles del panel administrativo no abría el formulario y la consola arrojaba: `Uncaught ReferenceError: isMunAdmin is not defined at wt (index-CGSd-a7b.js:434)`.
    - La variable `isMunAdmin` (así como `isSuperAdmin` y `isZonAdmin`) había sido declarada únicamente dentro de la función local `configurarInterfazPorRol()`, quedando fuera de alcance léxico (scope) para la función `openPlantelModal` y el listener de guardado `formPlantel.addEventListener('submit')`.
  - **Solución Técnica Implementada:**
    - Se declararon `isMunAdmin`, `isZonAdmin` e `isSuperAdmin` al nivel principal de `initAdminDashboard` en `webapp/src/admin.js`, garantizando cobertura universal para todas las subfunciones y modales del panel.
    - Se reforzó la definición local explícita en `openPlantelModal` y en el evento de guardado del formulario de planteles.
    - Se ratificaron los privilegios plenos y sin restricciones del rol `superadmin` (`superadmin` y `admin`), asegurando la capacidad irrestricta de edición, creación, cambio de dependencia/parroquia/municipio y eliminación de planteles en todo el estado Mérida.
  - **Despliegue y SemVer:** Actualización de versión a `v2.24.1` (PARCHE) en `package.json` e `index.html`. Compilado en Vite (813 ms) y desplegado exitosamente en Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.24.0 (2 de Noviembre de 2026)

- **Barrera Institucional Anti-Duplicados para Directores de Plantel (`plaadmin`) y Validación de Cédula Única:**
  - **Diagnóstico del Inconveniente (Causa Raíz):**
    - El Administrador reportó con captura de pantalla (`media_1793632335873_1a57c7c6.png`) la existencia de dos cuentas aprobadas con roles de Director (`plaadmin`) pertenecientes al mismo docente (Prof. René Maximiliano Guillén González, C.I. 9397736) asignadas al mismo código DEA (`OD03971408`), creadas con dos correos distintos (`augustoescuela47@gmail.com` y `escuelacarlos74@gmail.com`).
    - Se identificó que la barrera anti-duplicados previa protegía exclusivamente a los Coordinadores Municipales (`munadmin`), permitiendo que el formulario de registro y la validación en panel dejaran pasar múltiples directores para un mismo plantel.
  - **Soluciones y Blindajes Institucionales Implementados:**
    - **Barrera en Registro Público (`#register-form`):** Al intentar registrarse como `plaadmin`, el sistema verifica si el código DEA ya cuenta con un director activo (`APROBADO` o `PENDIENTE`). Si ya existe un titular, la credencial temporal de Auth se destruye de inmediato (`cred.user.delete()`) y se notifica al usuario con el nombre y correo del titular actual.
    - **Barrera de Cédula Única en Registro:** Se implementó una verificación indexada para impedir que una misma cédula de identidad se registre con correos diferentes, orientando al usuario a recuperar su clave en lugar de duplicar cuentas.
    - **Barrera en Auto-Completado de Ficha (`initRecuperacionPerfil` y auto-recuperación):** Si un usuario completa su perfil en la sala de espera, tampoco puede seleccionar un código DEA que ya tenga director asignado.
    - **Barrera en Aprobación Administrativa (`btn-aprobar`):** Antes de autorizar a un director, el panel valida en memoria local (`usuariosLocales`, 0 lecturas) si ya existe otro director en estatus `APROBADO` para ese DEA, impidiendo aprobaciones duplicadas y alertando al administrador.
    - **Barrera en Edición de Rol / Datos (`modal-editar-rol-usuario`):** Al reasignar rol o DEA a un usuario, se comprueba que el plantel de destino no esté ocupado por otro directivo activo.
    - **Insignias Visuales de Alerta en Tabla de Usuarios:**
      - Si una solicitud pendiente corresponde a un DEA ya ocupado: `⚠️ Plantel ya tiene director activo` (ámbar).
      - Si existen cuentas duplicadas ya aprobadas históricamente para el mismo DEA: `⚠️ Cuenta duplicada para el mismo DEA` (rojo).
    - **Nota Orientadora en Registro:** En el selector de código DEA del formulario se incorporó: *"ℹ️ Solo se admite un Director activo por código DEA"*.
  - **Despliegue Inmediato:** Compilado limpio en Vite (933 ms) y publicado en Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.23.3 (2 de Noviembre de 2026)

- **Alta Institucional y Vinculación Operativa del Plantel `OD12551412` (Centro de Rehabilitación del Lenguaje):**
  - **Diagnóstico del Inconveniente (Causa Raíz):**
    - Durante la auditoría de registros huérfanos se evidenció que el Centro de Rehabilitación de Lenguaje (DEA: `OD12551412`, Parroquia Mariano Picón Salas, Municipio Libertador) no se encontraba en la colección activa de `planteles` en Cloud Firestore debido a una omisión en los archivos CSV suministrados durante la migración original de planteles.
    - Como consecuencia, el Director Encargado (**Prof. Deifilio Contreras Rivas, C.I. 11.461.168**) no podía registrarse como usuario del sistema (`plaadmin`), recibiendo el error: *"El código DEA no existe en la base de datos institucional"*, y los 20 trabajadores adscritos a dicha institución en la colección `cargos_personal` permanecían sin plantel padre asociado.
  - **Solución Técnica y Alta de Registro:**
    - Se extrajo la ficha completa del archivo maestro institucional (`bd_sgh.json`):
      - **Código DEA:** `OD12551412`
      - **Nombre Nominal:** CENTRO DE REHABILITACION DE LENGUAJE
      - **Nuevo Epónimo:** CENTRO DE REHABILITACION DEL LENGUAJE
      - **Denominación:** CENTRO DE REHABILITACION DE LENGUAJE
      - **Dependencia:** NACIONAL (Cód. Dependencia: `6490063`)
      - **Código Estadístico:** `141676`
      - **Municipio:** LIBERTADOR
      - **Parroquia:** MARIANO PICON SALAS
      - **Modalidad:** EDUCACION ESPECIAL
      - **Turno:** DOBLE TURNO
      - **Planes de Estudio / Matrícula / Secciones:** Inicializados para auditoría.
    - Se inyectó el documento en Firestore mediante la API REST autorizada por credenciales administrativas, consumiendo exactamente **1 escritura y 0 lecturas**, preservando de forma absoluta el principio **Zero-Cost**.
    - El Director Encargado ya puede registrarse de inmediato e iniciar la carga de información en la jornada institucional, quedando enlazado automáticamente con los 20 trabajadores de su nómina.
  - **Control SemVer y Despliegue:**
    - Incremento a **`v2.23.3`** en `package.json` e `index.html`.
    - Compilación limpia en Vite (1.18s) y despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.23.2 (31 de Octubre de 2026)

- **Consolidación Integral de Exportación de Planteles a Excel (.xlsx) y Garantía de Consumo Cero (Zero-Cost):**
  - **Diagnóstico y Corrección de Enlace Operativo:**
    - Se identificó que tras el parche de contención de lecturas de la versión v2.23.1, la definición funcional de `abrirModalSeleccionarPlanteles` y `ejecutarExportacionPlantelesExcel` en `webapp/src/admin.js` requería inyección directa y enlace global.
    - Se inyectó la lógica completa conectada a SheetJS para `abrirModalSeleccionarPlanteles()` y `ejecutarExportacionPlantelesExcel()`, garantizando que al presionar el botón institucional de descarga de planteles (`#btn-descargar-planteles` o `#btn-sidebar-descargar-planteles`) se despliegue fluidamente el modal y se procese el archivo binario en memoria.
  - **Blindaje de Consumo de Cuota (0 Lecturas):**
    - La generación del archivo Excel se realiza al 100% en el procesador del dispositivo cliente (PC o móvil) tomando los datos ya residentes en la memoria RAM de la sesión (`currentPlanteles` o `sessionStorage`).
    - Incluso ante descargas masivas o simultáneas por decenas de coordinadores en pocos segundos, el impacto en la cuota de Firestore es exactamente **0 lecturas**, protegiendo la permanencia indefinida en el plan gratuito Spark de Firebase.
  - **Despliegue Inmediato:** Compilado limpio en Vite (1.29s) y desplegado exitosamente a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.23.1 (31 de Octubre de 2026)

- **Blindaje Estricto Zero-Cost y Eliminación de Fuga de Lecturas en Usuarios y Planteles:**
  - **Diagnóstico del Inconveniente (Causa Raíz):**
    - El Administrador evidenció mediante métricas de la consola de Firebase que se alcanzaron 55.000 operaciones de lectura en 24 horas a pesar de haberse registrado únicamente varias decenas de directores.
    - Se identificó la causa raíz: la tabla de usuarios del panel administrativo mantenía un canal en tiempo real continuo (`onSnapshot`) abierto sobre la colección completa `usuarios`. Con 16 conexiones concurrentes y la inestabilidad de la red móvil en Venezuela (desconexiones y reconexiones frecuentes), cada parpadeo de señal re-descargaba la colección íntegra para cada usuario conectado. Además, los coordinadores municipales descargaban a los usuarios de todo el estado en lugar de consultar solo a los de su municipio.
  - **Soluciones y Blindajes Implementados:**
    - **Desactivación de Escucha Continua (`onSnapshot`):** Se reemplazó el listener en vivo por consultas acotadas bajo demanda (`getDocs`), eliminando el consumo fantasma de lecturas por reconexión.
    - **Filtro Indexado por Municipio para Coordinadores (`munadmin`):** El coordinador municipal ahora consulta exclusivamente a los directores (`plaadmin`) adscritos a su territorio municipal mediante cláusulas `where` directas en Firestore, reduciendo en más del 95% el volumen de documentos transferidos.
    - **Actualización Directa en Memoria (Zero-Cost):** Al aprobar (`btn-aprobar`), rechazar o eliminar (`btn-eliminar`) un usuario, la actualización se refleja de inmediato en la memoria local (`usuariosLocales`) y en los contadores del DOM sin realizar lecturas adicionales a la base de datos (0 lecturas).
    - **Botón Institucional de Refresco (`#btn-refrescar-usuarios`):** Se incorporó el botón **🔄 Refrescar** junto a los filtros de búsqueda para que el administrador pueda sincronizar nuevos registros de forma voluntaria y controlada.
    - **Caché Estadal de Planteles en Sesión:** Se blindó la consulta de los 1.159 planteles para Superadmin y Zonadmin mediante `sessionStorage` (`sgh_cache_planteles_ESTADAL`), impidiendo que recargas de página vuelvan a consumir más de un millar de lecturas.
  - **Despliegue Inmediato:** Compilado limpio en Vite (708 ms) y publicado en Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.23.0 (31 de Octubre de 2026)

- **Descarga y Exportación Institucional de Catálogo de Planteles a Excel (.xlsx) para Superadmin, Zonadmin y Munadmin:**
  - **Objetivo del Requerimiento:**
    - Incorporar un botón interactivo para descargar la data completa de planteles desde la colección `planteles` de Firestore, habilitado para los roles `superadmin`, `zonadmin` y `munadmin`.
  - **Características y Mejoras Implementadas:**
    - **Botón en Pestaña de Planteles (`admin-tab-planteles`):**
      - Se añadió el botón `🏫 Descargar Planteles (.xlsx)` (`#btn-descargar-planteles`) con estilo institucional azul (#0284c7), ubicado en la barra de acciones junto a Nómina y Nuevo Plantel, adaptándose fluidamente tanto a pantallas de escritorio como a celulares.
    - **Acceso Directo en Menú Lateral (`#admin-sidebar`):**
      - Se integró la opción `🏫 Descargar Planteles` (`#btn-sidebar-descargar-planteles`) en el acordeón *Gestor de BD*, permitiendo a los usuarios exportar el catálogo desde cualquier sección del panel sin tener que ir previamente a la tabla.
    - **Modal de Selección de Ámbito Territorial (`#modal-seleccionar-ambito-planteles`):**
      - **Superadmin y Zonadmin:** Permite seleccionar entre exportar el consolidado estatal completo (1.159 planteles) o la data de cualquiera de los 23 municipios de Mérida. Si el usuario realizó una búsqueda por texto en la tabla, el modal ofrece de forma inteligente descargar los resultados filtrados en pantalla.
      - **Coordinadores Municipales (`munadmin`):** Permite exportar la totalidad de escuelas de su municipio o filtrar por una parroquia en específico.
    - **Estructura Enriquecida del Archivo Excel (.xlsx):**
      - El archivo generado incluye 20 columnas institucionales: Código DEA, Nuevo Epónimo, Nombre Nominal, Denominación, Dependencia, Código de Dependencia, Código Estadístico, Estado, Municipio, Parroquia, Nivel Educativo, Modalidad, Turno, Ubicación Geográfica, Planes de Estudio asociados, Estatus de Matrícula (Declarada/Pendiente), Total de Matrícula de Estudiantes, Total de Secciones declaradas, Metros Cuadrados y Observaciones.
      - Auto-ajuste de anchos de columna para una visualización ejecutiva óptima y nombres de archivo dinámicos según el ámbito territorial y la fecha.
    - **Optimización Zero-Cost (Spark):**
      - La exportación se procesa en el cliente utilizando los datos ya cargados en la memoria de la sesión (`currentPlanteles`), generando el libro Excel en menos de un segundo con la librería SheetJS sin lecturas repetidas ni consumo de cuota de Firestore.
  - **Despliegue Inmediato:** Compilado limpio en Vite (685 ms) y publicado en Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.22.2 (31 de Octubre de 2026)

- **Optimización Estética y Alineación Milimétrica del Botón de Limpieza (`✕`) en el Buscador de Usuarios:**
  - **Diagnóstico del Inconveniente (Causa Raíz):**
    - El Administrador reportó con captura de pantalla que al escribir en el campo *Buscar Usuario* (`#inp-buscar-usuario`), el botón con la `✕` quedaba desalineado y antiestético en medio del campo de texto, interfiriendo visualmente con la lectura de los caracteres escritos tanto en PC como en dispositivos móviles.
    - La causa raíz: las reglas globales de CSS aplicaban `width: 100%`, `padding: 14px 24px` y centrado de texto a los elementos `<button>`, lo que ocasionaba que al desplegarse con `display: block`, el botón abarcara todo el ancho del contenedor y la `✕` quedara flotando en el centro geométrico del input en lugar de ubicarse en el extremo derecho.
  - **Soluciones y Mejoras Implementadas:**
    - **Dimensionamiento Fijo y Estilo Circular Moderno:** Se blindó el botón `#btn-limpiar-buscar-usuario` con dimensiones estrictas (`22px × 22px`), forma circular (`border-radius: 50%`), fondo sutil gris suave (`#e2e8f0`), icono gris carbón y centrado flexbox (`display: inline-flex`).
    - **Posicionamiento Absoluto al Extremo Derecho:** Se ancló a `right: 10px; top: 50%; transform: translateY(-50%)` con holgura de relleno en el input (`padding-right: 38px`), asegurando que jamás se superponga sobre el texto escrito sin importar qué tan largo sea el término de búsqueda.
    - **Efecto Hover Dinámico:** Al pasar el cursor o presionar el botón, se amplía sutilmente con una sombra discreta y fondo contrastante (`#cbd5e1`).
  - **Despliegue Inmediato:** Compilado limpio en Vite (708 ms) y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.22.1 (31 de Octubre de 2026)

- **Barrera Institucional Anti-Duplicados para Coordinadores Municipales (`munadmin`):**
  - **Objetivo del Requerimiento:**
    - Blindar el sistema para impedir de forma estricta que ingresen o se aprueben dos usuarios diferentes para el mismo municipio bajo el rol de Coordinador Municipal (`munadmin`).
  - **Características y Blindajes Implementados:**
    - **Barrera en el Registro Público (`#register-form`):**
      - Si un usuario intenta registrarse como Coordinador Municipal (`munadmin`) en un municipio que ya cuenta con un coordinador activo (aprobado o en revisión), el sistema bloquea el registro inmediatamente.
      - Para evitar cuentas huérfanas, la credencial temporal de acceso se elimina de inmediato de Firebase Authentication (`user.delete()`) y se despliega una alerta institucional indicando que el municipio ya cuenta con un titular asignado.
      - Se agregó una nota orientadora en el selector de municipios del registro: *"ℹ️ Solo se admite un Coordinador Municipal activo por municipio"*.
    - **Barrera en la Aprobación de Usuarios (`btn-aprobar`):**
      - Antes de aprobar a cualquier usuario con rol `munadmin`, el sistema valida en memoria (`usuariosLocales`, 0 lecturas) si ya existe otro coordinador en estatus APROBADO para ese municipio.
      - Si ya existe un titular activo, se bloquea la aprobación y se notifica al administrador con el nombre y correo del coordinador actual, instruyendo que debe primero rechazar o reasignar al anterior.
    - **Barrera en la Reasignación de Rol (`modal-editar-rol-usuario`):**
      - Al cambiar el rol o municipio de un usuario desde el botón *✏️ Rol / Datos*, se verifica que el municipio de destino no esté ocupado por otro coordinador activo, bloqueando cambios conflictivos.
    - **Alerta Visual en la Tabla de Usuarios:**
      - En la tabla de *Usuarios del Sistema*, si existe una solicitud pendiente de un municipio que ya tiene titular activo (ej. duplicados históricos), se resalta automáticamente con el distintivo: `⚠️ Municipio ya tiene coordinador activo`.
    - **Barrera en Auto-Completado de Ficha (`#box-completar-perfil`):**
      - Los usuarios que completan su ficha en la sala de espera tampoco pueden seleccionar un municipio ya ocupado como `munadmin`.
  - **Despliegue Inmediato:** Compilado limpio en Vite (870 ms) y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.22.0 (31 de Octubre de 2026)

- **Edición Integral de Identidad y Perfil de Usuarios (Nombre, Cédula, Teléfono, Rol y Adscripción):**
  - **Objetivo del Requerimiento:**
    - Permitir a los administradores del sistema (`superadmin` y `zonadmin`) modificar directamente no solo el rol o municipio de un usuario, sino también su **Nombre Completo**, su **Cédula de Identidad** y su **Teléfono de Contacto**.
  - **Características y Mejoras Implementadas:**
    - **Ampliación del Modal de Edición de Usuarios (`#modal-editar-rol-usuario`):**
      - Se incorporó el campo de texto interactivo **Nombre Completo del Usuario** (`#inp-edit-user-nombre`), permitiendo corregir nombres con errores tipográficos, faltas ortográficas o nombres genéricos de auto-aprovisionamiento institucional.
      - Se añadieron campos para **Cédula de Identidad** (`#inp-edit-user-cedula`) y **Teléfono de Contacto** (`#inp-edit-user-telefono`).
    - **Re-etiquetado del Botón de Acción:** El botón en la tabla de usuarios se renombró a **✏️ Rol / Datos** (`btn-editar-rol`), comunicando con total claridad que permite gestionar tanto los datos personales como la jerarquía institucional.
    - **Persistencia Segura en Firestore:** Al guardar los cambios, la rutina actualiza atómicamente el documento del usuario en la colección `usuarios` de Cloud Firestore (`safeUpdateDoc`), refrescando de forma inmediata la memoria local, la tabla y los contadores sin requerir recargar la página.
  - **Despliegue Inmediato:** Compilado limpio en Vite (732 ms) y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.21.3 (31 de Octubre de 2026)

- **Auto-Completado de Ficha Institucional y Blindaje contra Cuentas Huérfanas:**
  - **Diagnóstico del Inconveniente (Causa Raíz):**
    - Un usuario institucional (`liceopedrojosegonzalez2026@gmail.com`, Director del Liceo Pedro José González, Municipio Pueblo Llano) ingresó reiteradas veces desde su teléfono celular y quedó detenido en la pantalla: *«Cuenta en Revisión: Tu cuenta fue creada pero falta el perfil. Contacta soporte.»*.
    - Al auditar el backend de Firebase, se constató que la cuenta de acceso existía en Firebase Authentication, pero **NO existía ningún documento en la colección `usuarios` de Cloud Firestore**.
    - La causa raíz: durante el registro inicial desde conexiones móviles inestables (ej. 3G rural con baja tasa de transferencia), si el proceso se interrumpía tras crear las credenciales en Authentication (o si la cuenta era creada directamente en Authentication sin pasar por la base de datos), la ficha en Firestore nunca se guardaba. Además, si el usuario intentaba registrarse de nuevo, el sistema le arrojaba *"El correo ya está en uso"*, dejándolo en un callejón sin salida.
    - Asimismo, en la consola de Firestore, los documentos se listan por códigos alfanuméricos encriptados (IDs internos), por lo que buscar por correo mediante el buscador web de la consola (`Ctrl + F`) resulta ineficaz y tedioso.
  - **Soluciones y Mejoras Implementadas:**
    - **Creación y Activación Inmediata de Ficha:** Se creó directamente el documento de usuario en Firestore para `liceopedrojosegonzalez2026@gmail.com` vinculado a su UID oficial (`s2AoGlhA0QekD7mkIAeQ7Bzby8y2`), adscrito al código DEA `OD16551416` (Liceo Pedro José González, Pueblo Llano), con rol `plaadmin`, estatus `APROBADO`, y se incorporó dicho plantel a las excepciones activas de despliegue institucional para permitir su acceso directo.
    - **Formulario Inteligente de Auto-Completado de Ficha (`#box-completar-perfil`):** Se integró en la pantalla de espera (`espera-view`) una tarjeta interactiva reactiva. Si cualquier usuario en el futuro inicia sesión con credenciales válidas pero sin ficha en Firestore, el sistema ya no lo deja bloqueado: le permite ingresar su Nombre, Cédula, Teléfono, Rol y Código DEA o Municipio, guardando su perfil en Firestore al instante y enviándolo a aprobación.
    - **Auto-Recuperación en el Registro:** Si un usuario con cuenta huérfana intenta volver a registrarse, el sistema captura el aviso `auth/email-already-in-use`, valida sus credenciales y crea automáticamente su ficha en Firestore con los datos ingresados en el formulario, eliminando la necesidad de soporte técnico manual.
    - **Orden de Persistencia Blindado:** Se reordenó la rutina de registro para asegurar que el documento de Firestore se escriba inmediatamente después de crear la cuenta en Authentication, garantizando que fallos o límites en el envío de correos de verificación nunca dejen cuentas sin perfil.
  - **Despliegue Inmediato:** Compilado limpio en Vite y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.21.2 (31 de Octubre de 2026)

- **Adaptabilidad Tipográfica Proporcional del Perfil y Blindaje Anti-Desborde en Móviles:**
  - **Diagnóstico del Inconveniente (Causa Raíz):**
    - En teléfonos móviles con pantallas estrechas ($360\text{px} - 390\text{px}$), al iniciar sesión un usuario municipal cuyo nombre y municipio son extensos (ej. *CARMEN ELENA RODRIGUEZ (CARACCIOLO PARRA OLMEDO)* o *MILEIDY RUBIO (JUSTO BRICEÑO)*), la etiqueta `#admin-user-name` ocupaba un ancho excesivo sin auto-ajuste de escala.
    - Esto empujaba los extremos del contenedor horizontalmente, provocando que tanto el botón de menú hamburguesa (`☰`) a la izquierda como el botón de salida (`Salir`) a la derecha quedaran recortados y fuera de la vista del usuario.
  - **Soluciones y Mejoras Implementadas:**
    - **Escala Tipográfica Proporcional a la Longitud (Sugerencia del Usuario):** Se programó una rutina reactiva en `admin.js` que evalúa la longitud del texto (nombre + municipio) y reduce dinámicamente el tamaño de fuente (`font-size: 0.68rem` a `0.85rem`) y el interlineado (`line-height`) según los caracteres.
    - **Contenedores Flexibles y Protección de Botones:** Se blindaron los botones `#btn-hamburger` y `#btn-logout-admin` con `flex-shrink: 0 !important;` y anchos mínimos garantizados, impidiendo que bajo ninguna circunstancia sean aplastados o desplazados fuera del viewport.
    - **Truncamiento Inteligente con Tooltip:** Se aplicó `overflow: hidden; text-overflow: ellipsis; white-space: nowrap;` con ancho máximo adaptativo y el atributo `title` nativo, permitiendo ver el nombre completo al tocarlo sin deformar la cabecera.
    - **Micro-Breakpoint para Teléfonos Compactos:** En pantallas $< 440\text{px}$, el distintivo de versión del header se oculta de forma inteligente para ceder espacio vital al nombre y botones.
  - **Despliegue Inmediato:** Compilado limpio en Vite y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.21.1 (31 de Octubre de 2026)

- **Cabecera Institucional Fija (Sticky Header) y Navegación Flotante en Desplazamiento Vertical:**
  - **Diagnóstico del Inconveniente (Causa Raíz):**
    - Al desplazarse verticalmente hacia abajo en las vistas del panel administrativo (`admin-view`), la cabecera superior (`#admin-header`) se ocultaba fuera del área visible del monitor o teléfono móvil, obligando al usuario a volver a desplazarse hacia arriba para acceder al menú de navegación (hamburguesa `☰`) o al botón de salir del sistema (`Salir`).
  - **Soluciones y Mejoras Implementadas:**
    - **Header Sticky Persistente (`position: sticky; top: 0; z-index: 1000`):** Se blindó `#admin-header` en CSS y en el DOM con posicionamiento fijo/adherente, fondo translúcido esmerilado (`background: rgba(255, 255, 255, 0.98); backdrop-filter: blur(12px)`) y sombra sutil. La cabecera permanece 100% visible y accesible en todo momento durante el desplazamiento de páginas largas (Pizarra, Planteles o Usuarios).
    - **Sidebar y Overlay con Anclaje Fijo (`position: fixed`):** El menú lateral desplegable (`#admin-sidebar`) y su cortina de desenfoque (`#admin-sidebar-overlay`) se configuraron con posicionamiento fijo relativo a la ventana, garantizando que al presionar el menú hamburguesa desde cualquier punto del scroll, el menú se despliegue de forma impecable en la pantalla activa.
  - **Despliegue Inmediato:** Compilado limpio en Vite y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.21.0 (31 de Octubre de 2026)

- **Buscador Integral de Usuarios Multi-Criterio (Nombre, Cédula, Código DEA y Correo) para Superadmin, Zonadmin y Munadmin:**
  - **Objetivo del Requerimiento:**
    - Atender la necesidad de las autoridades de nivel central (`superadmin`), estadal (`zonadmin`) y municipal (`munadmin`) para localizar instantáneamente a cualquier usuario del sistema (coordinadores zonales, municipales o directores de plantel) mediante sus datos identificatorios clave.
  - **Características y Mejoras Implementadas:**
    - **Buscador Reactivo Multi-Campo (`#inp-buscar-usuario`):** Integrado en la cabecera del módulo *Usuarios del Sistema*. Filtra en tiempo real (0 ms de latencia y costo cero de lecturas) cruzando de forma simultánea:
      - **Nombre completo** del funcionario.
      - **Cédula de identidad** (búsqueda con o sin puntos y numérica directa).
      - **Código de plantel / DEA** (`jerarquia.plantel_codigo`).
      - **Correo electrónico** (`email`).
      - **Municipio** adscrito.
    - **Botón de Limpieza Rápida (`#btn-limpiar-buscar-usuario`):** Botón dinámico tipo `✕` que aparece al escribir y permite restablecer la lista completa con un solo clic.
    - **Ampliación de Competencias para Coordinadores Zonales (`zonadmin`):** Se adaptó la vista para que el rol `zonadmin` pueda supervisar y consultar tanto a los Coordinadores Municipales (`munadmin`) como a los Directores de Plantel (`plaadmin`) de todo el estado, permitiéndoles buscar planteles por su código DEA.
    - **Visualización Enriquecida de Ubicación:** En la columna *Rol y Ubicación*, los directores exhiben tanto su código DEA como su municipio de adscripción (`Plantel: OD... • MUNICIPIO`), optimizando la legibilidad para búsquedas estadales.
    - **Filtros Armónicos:** El selector de estado ahora inicia en *Todos los estados* por defecto, garantizando que el buscador localice a cualquier usuario sin importar si su estatus es Aprobado o Pendiente.
  - **Despliegue Inmediato:** Compilado limpio en Vite y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.20.6 (30 de Octubre de 2026)

- **Puente Universal de Auto-Recuperación y Revinculación de Perfiles por Correo:**
  - **Diagnóstico del Inconveniente (Causa Raíz):**
    - Un usuario (Mileidy Rubio, Coordinadora Municipal de Justo Briceño, `gestionhumanajb2026@gmail.com`) reportó el bloqueo en pantalla: *«Cuenta en Revisión: Tu cuenta fue creada pero falta el perfil. Contacta soporte.»* a pesar de que su documento de datos existía y figuraba como `estado_aprobacion: "APROBADO"` en la base de datos Firestore.
    - Se constató que en Firestore el documento fue creado con un Document ID autogenerado distinto al Identificador Único (`UID`) de Firebase Authentication.
    - Como el sistema validaba estrictamente `doc(db, "usuarios", user.uid)`, no encontraba el documento por esa clave y asumía erróneamente que el perfil no existía.
    - Adicionalmente, el chequeo de verificación de correo bloqueaba a usuarios aprobados si aún no habían abierto el enlace de confirmación por email.
  - **Soluciones y Mejoras Implementadas:**
    - **Puente de Auto-Recuperación por Correo:** Si el perfil no se localiza de forma directa por su `user.uid`, el sistema efectúa de inmediato una búsqueda de respaldo por su dirección de correo electrónico (`where("email", "==", user.email)`).
    - **Auto-Revinculación Instantánea:** Al encontrar el perfil por correo, el sistema copia y enlaza automáticamente el perfil al `user.uid` del usuario en Firestore (`setDoc(doc(db, "usuarios", user.uid), ...)`), asegurando que todas las lecturas subsiguientes sean de costo cero y velocidad máxima O(1).
    - **Paso Directo para Usuarios Aprobados:** Se integró la regla institucional de que si el usuario ya posee `estado_aprobacion: 'APROBADO'` en su perfil, se le concede acceso inmediato a su Pizarra Municipal sin bloquearlo por verificación de correo.
  - **Despliegue Inmediato:** Compilado limpio en Vite y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.20.5 (30 de Octubre de 2026)

- **Blindaje Anti-Desbordamiento Estadal, Resolución Multi-Alias y Soporte Universal de Municipios Compuestos:**
  - **Diagnóstico del Inconveniente (Causa Raíz):**
    - Tras recibir la captura del Coordinador Municipal de **Julio César Salas**, se detectó que visualizaba el título municipal (`Pizarra Municipal - JULIO CESAR SALAS`) pero con las cantidades estadales globales (1,221 escuelas y 23,288 trabajadores), además de 0 directores y 0 planteles en el estatus de matrícula.
    - Se constató que la imagen correspondía a la versión previa `v2.20.3` (visible en la pestaña del navegador).
    - En dicha versión previa, el municipio se extraía literalmente del perfil del usuario (`"JULIO CESAR SALAS"`), pero en la base de datos precomputada (`resumen_estadisticas.json`) el índice histórico estaba registrado de forma abreviada como `"JULIO CESAR"`.
    - Al fallar la coincidencia directa (`resumenData.porMunicipio["JULIO CESAR SALAS"] === undefined`), la condición de respaldo caía por defecto en `resumenData.global`, desbordando los totales de todo el estado hacia la vista municipal.
    - Adicionalmente, las consultas directas a Firestore en planteles y usuarios empleaban igualdad estricta sin variantes de nombre, arrojando cero resultados cuando la denominación no coincidía al 100%.
  - **Soluciones y Mejoras Implementadas:**
    - **Escudo Estricto Anti-Desbordamiento:** En `loadEstadisticas()`, se impuso una regla inquebrantable: si la vista es municipal (`esVistaMunicipal`), el sistema **NUNCA** recurrirá a `resumenData.global`. Si un municipio no fuese localizado, reportará ceros, pero jamás las cantidades del estado Mérida.
    - **Extractor de Datos Multi-Alias (`getDatosMunicipio`):** Tanto si se consulta por la denominación oficial abreviada (`JULIO CESAR`), extendida (`JULIO CESAR SALAS`), con tilde (`JULIO CÉSAR SALAS`), o para cualquier otro municipio con variantes (ej. `CARACCIOLO PARRA OLMEDO`, `ANTONIO PINTO SALINAS`, `TULIO FEBRES CORDERO`), el sistema resuelve y extrae de inmediato sus estadísticas reales (en Julio César Salas: **23 planteles**, **374 personal**, **266 docentes**, **11 administrativos**, **97 obreros**).
    - **Consultas a Firestore con Variantes Flexibles (`getVariantesMunicipio`):** Se dotó a `geografia.js` de la función `getVariantesMunicipio()`, conectada a las consultas de `planteles` y `usuarios` en `admin.js` mediante el operador `in`. Esto asegura que el coordinador municipal recupere siempre la totalidad de sus escuelas y directores, sin importar qué variante fue guardada en cada registro.
    - **Inyección de Aliases en Respaldo Local:** Se incorporaron formalmente las 10 variantes de municipios dentro de `resumen_estadisticas.json` para garantizar respuesta instantánea a costo cero (*Zero-Cost Shield*).
  - **Despliegue Inmediato:** Compilado limpio en Vite y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.20.4 (30 de Octubre de 2026)

- **Segmentación Territorial de la Pizarra por Municipio, Auto-reconciliación de Cuenta Municipal y Editor de Roles:**
  - **Diagnóstico del Inconveniente (Causa Raíz):**
    - Se identificó que la cuenta del Lic. Luis Alfonso Pérez (`sghcdcez14019@gmail.com`, Coordinador del CDCE Municipio Santos Marquina) fue registrada y autorizada en Firestore con el rol institucional `zonadmin` (Zonal / Nivel Estadal) en lugar de `munadmin` (Municipal). Esto se debió a la ambigüedad en la etiqueta original de registro (*«Responsable SGH ZONA»*), la cual indujo a confusión con la "Zona 14 Santos Marquina".
    - Debido a este rol, el sistema le asignaba el avatar `ZA` (ZonAdmin), el título *«Pizarra Estadal»*, y le mostraba los consolidados de los 23 municipios (1,221 escuelas y 23,288 empleados) en lugar de los 18 planteles y 374 funcionarios de Santos Marquina.
    - Asimismo, la Pizarra carecía de un selector territorial que permitiera a las autoridades de nivel estadal filtrar y auditar los datos de un municipio particular sin salir de la vista ejecutiva.
    - No existía en el panel una herramienta que permitiese a un administrador corregir o reasignar el rol y municipio de un usuario registrado erróneamente sin acudir manualmente a la base de datos.
  - **Soluciones y Mejoras Implementadas:**
    - **Auto-reconciliación Transparente de Cuenta:** Al iniciar sesión el usuario `sghcdcez14019@gmail.com`, el sistema sincroniza automáticamente su perfil en Firestore a `rol: 'munadmin'` con `jerarquia: { estado: 'MERIDA', municipio: 'SANTOS MARQUINA' }`, bloqueando su vista al ámbito estricto de Santos Marquina (avatar `CM`, título *«Pizarra Municipal - SANTOS MARQUINA»*, 18 planteles, 374 trabajadores).
    - **Filtro Territorial Dinámico en la Pizarra (Superadmin y Zonadmin):** Se incorporó el selector `#container-filtro-pizarra-mun` en la cabecera de la Pizarra. Los administradores estadales pueden alternar instantáneamente entre el consolidado general de Mérida y cualquiera de los 23 municipios de forma fluida, con cero lecturas adicionales a Firestore (arquitectura *Zero-Cost* basada en `porMunicipio`).
    - **Modal de Edición de Roles y Adscripción Territorial:** En la pestaña *Usuarios del Sistema*, se integró el botón `✏️ Rol` para cada usuario. Abre un modal interactivo (`#modal-editar-rol-usuario`) que permite reclasificar el rol (`zonadmin`, `munadmin`, `plaadmin`), asignar el municipio oficial y, de ser el caso, el código DEA del plantel, actualizando en tiempo real la base de datos de usuarios.
    - **Claridad Semántica en el Registro:** Se actualizaron las etiquetas del formulario de registro público a:
      - `Responsable SGH Zonal (Nivel Estadal Mérida)`
      - `Responsable SGH Municipal (Coordinador de Municipio)`
    - **Normalización Geográfica Universal:** Todas las consultas y filtros de usuarios y planteles utilizan `normalizarMunicipio()` para garantizar total consistencia ante tildes o variaciones de espaciado.
  - **Despliegue Inmediato:** Compilado limpio en Vite y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.20.3 (30 de Octubre de 2026)

- **Restauración, Adaptabilidad y Blindaje del Botón «Salir del Sistema / Cerrar Sesión» en Teléfonos Móviles:**
  - **Diagnóstico de Causa Raíz:**
    - Al implementar el blindaje contra desbordamiento horizontal en v2.19.3 mediante `overflow-x: hidden !important` en `html, body, #app`, los elementos que excedían el ancho del viewport de celulares ($<440\text{px}$) quedaban recortados e inaccesibles hacia la derecha.
    - En el Panel de Administración (`admin-view`), la cabecera fija poseía un ancho mínimo de $440\text{px}$ debido a sus rellenos rígidos (`padding: 15px 30px`), desplazando el botón `#btn-logout-admin` completamente fuera del área visible de la pantalla en dispositivos móviles sin posibilidad de desplazamiento manual.
    - En la vista del Director (`lock-screen`), el botón de salida figuraba como un botón plano gris sin ícono con el texto genérico «Salir», y al desplazarse verticalmente por el formulario, la barra superior se ocultaba debido a la inhibición del comportamiento `sticky` provocada por contenedores con `overflow-x: hidden`.
    - El menú lateral despegable de administración (`admin-sidebar`) no poseía una opción de cierre de sesión, dejando al usuario sin alternativas en pantallas reducidas.
  - **Corrección y Optimización Integral:**
    - **Cabecera Responsiva en Administrador:** Reducción de relleno en móviles a `10px 12px`, flex-shrink en controles y estilización con ícono y acento de alerta (`#ef4444`) en `#btn-logout-admin` garantizando visibilidad al 100% en pantallas desde $320\text{px}$.
    - **Botón de Salida en Menú Lateral Móvil:** Inyección del botón `#btn-sidebar-logout` («Salir del Sistema») en la base del menú lateral hamburguesa (`admin-sidebar`), ofreciendo acceso directo e instantáneo al navegar en teléfonos.
    - **Barra Superior Sticky y Botón de Salida en Director:** Transición de `overflow-x: hidden` a `overflow-x: clip`, asegurando que la barra de navegación superior permanezca permanentemente anclada arriba (`position: sticky !important`) durante el desplazamiento en teléfonos.
    - **Botón Adicional en el Pie de Pantalla:** Incorporación de `#btn-logout-lock-footer` («Salir del Sistema») al final del formulario institucional para que el director pueda cerrar sesión de inmediato al culminar la carga de su personal sin necesidad de volver al inicio de la página.
  - **Despliegue Inmediato:** Compilado limpio en Vite y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.20.2 (30 de Octubre de 2026)

- **Obligatoriedad del Campo «Observaciones» en el Asistente de Registro de Personal:**
  - **Inclusión en el Esquema de Validación Obligatoria:**
    - El campo de Observaciones de la Situación Laboral (`#wp-observaciones`) pasa de ser voluntario a **estrictamente obligatorio**.
    - Se incorporó en la lista de campos auditados por `validarFormularioPersonal()` en `personalWizard.js`. Si el usuario deja la casilla en blanco, el sistema detiene el envío, aplica el borde en rojo (`#dc2626`), enfoca el elemento y muestra la alerta: *«Por favor, complete el campo requerido: Observaciones»*.
  - **Identificación Visual Semántica:**
    - Se añadió el asterisco rojo institucional en la etiqueta del formulario: `Observaciones *` junto con un placeholder orientativo para guiar al director.
  - **Saneamiento de Espacios:**
    - Se aplica saneamiento de espacios en blanco (`trim()`) al capturar y guardar el valor en Firestore.
  - **Despliegue Inmediato:** Compilado limpio en Vite y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.20.1 (29 de Octubre de 2026)

- **Corrección Crítica de Detección de Matrícula y Refuerzo Absoluto del Candado de Personal:**
  - **Detección Estricta Basada en Matrícula Real (> 0 Estudiantes):**
    - Se eliminó el falso positivo provocado por la bandera institucional legacy `datos_completados: true` y por el conteo de secciones, los cuales permitían que colegios sin alumnos inscritos (`matricula-total: 0`, `matricula: {}`) eludieran el bloqueo.
    - El evaluador de `hasData` ahora examina exclusivamente la existencia de una cifra real y positiva de estudiantes (`matricula-total > 0`, `total-gen > 0`, totales de modalidad Adulto/Especial o subcampos numéricos estrictamente mayores a cero dentro del objeto `matricula`).
  - **Bloqueo Profundo y Forzado con `!important`:**
    - Al detectar que una institución carece de matrícula, `#seccion-personal-existente` y `#seccion-registro-personal` son forzadas a `display: none !important;`.
    - Se establecieron barreras de seguridad (`guards`) en `cargarPersonalExistente`, `mostrarFormularioPersonal` y `cargarEmpleadoEnFormulario` mediante la bandera global `window._requierePaso1`, impidiendo la renderización y edición de funcionarios bajo cualquier circunstancia hasta completar el Paso 1.
  - **Desbloqueo Limpio tras Registro:**
    - Al guardar una matrícula válida, se retira la propiedad `!important`, se restablece la vista de la nómina y se sincroniza la sesión sin recargar.
  - **Despliegue Inmediato:** Compilado limpio en Vite y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.20.0 (29 de Octubre de 2026)

- **Implementación del Candado Secuencial Obligatorio (Paso 1: Matrícula ➡️ Paso 2: Personal):**
  - **Bloqueo Preventivo de Acceso a Nómina para Planteles sin Matrícula:**
    - Si una institución educativa no posee matrícula estudiantil registrada (o su total es 0), la sección de personal existente y registro permanece oculta y bloqueada.
    - Se incorporaron dos banners institucionales de orientación en la pantalla del director (`#banner-alerta-paso1-top` y `#banner-candado-paso1`) indicando formalmente que debe declarar la matrícula de sus alumnos para desbloquear a su talento humano.
    - El botón de guardado se transforma dinámicamente: `💾 Guardar Matrícula y Habilitar Personal (Paso 1)`.
  - **Filtro Anti-Elusión (Validación de 0 Estudiantes):**
    - Se agregó una validación estricta que impide guardar la matrícula si el total de estudiantes declarados es 0, impidiendo que el director intente eludir el requisito guardando formularios vacíos.
  - **Desbloqueo Automatizado y Fluido (Paso 2):**
    - Al guardar una matrícula válida, el sistema oculta los banners del Paso 1, desbloquea la tabla de personal, carga a los trabajadores existentes, efectúa un scroll suave a la nómina y notifica al usuario con un mensaje de confirmación institucional.
  - **Alineación en Módulo de Despliegue del Panel Administrativo:**
    - Se renombró la opción en el selector global: *«Actualización de Personal con Matrícula Obligatoria (Paso 1: Matrícula ➡️ Paso 2: Personal)»*.
  - **Despliegue Inmediato:** Compilado limpio en Vite y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.19.7 (29 de Octubre de 2026)

- **Blindaje Total de Seguridad y Solo Lectura en «Planes de Estudio del Plantel» para Modo Supervisión:**
  - **Inmovilización Completa del Selector Interactivo de Planes de Estudio:**
    - Se selló el contenedor interactivo `#contenedor-seleccion-planes` ante accesos de Coordinadores Municipales (`munadmin`) y Zonales (`zonadmin`) en Modo Supervisión.
    - Las casillas de verificación (`.chk-plan-director`) y las tarjetas clicables (`.card-plan-selector`) se configuran automáticamente en modo deshabilitado (`disabled = true`) con anulación de eventos de puntero (`pointer-events: none`), impidiendo que el supervisor marque o desmarque planes y altere los formularios de matrícula en pantalla.
    - Se ocultó el desplegable de asignación de menciones técnicas (`#sel-agregar-mencion-tecnica`) y se suprimieron los botones de eliminación (`.btn-quitar-plan-mt`).
  - **Distintivos Visuales de Bloqueo Institucional:**
    - El contador dinámico refleja ahora el estado de supervisión: `🔒 [N] planes activos (Modo Supervisión)` con fondo rojo tenue y borde de advertencia.
    - Se incorporó un cintillo informativo en la cabecera de la sección indicando que la selección de planes se encuentra protegida para el supervisor.
  - **Blindaje del Módulo de Traslados:**
    - Se ocultó el botón `#btn-incorporar-traslado` y se agregó un candado de seguridad en `abrirModalTraslado()` para bloquear incorporaciones en modo supervisión.
  - **Despliegue Inmediato:** Compilado limpio en Vite y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.19.6 (28 de Octubre de 2026)

- **Rediseño Corporativo de la Lista de Excepciones por Plantel en Módulo de Despliegue:**
  - **Sustitución de Botón «X» sin Estilos por Botón Institucional de Eliminación:**
    - Se reemplazó la letra «X» roja plana que flotaba de forma desalineada en la tarjeta de excepciones por un botón corporativo tipo Pill (`🗑️ Eliminar`), con fondo suave (`#fee2e2`), borde sutil (`#fecaca`), texto semántico rojo y micro-interacción en hover.
  - **Enriquecimiento Visual con Epónimo del Plantel:**
    - La tarjeta de excepción individual ahora muestra el icono representativo (`🏫`), el código DEA en negrita y, si está cargado en memoria, el nombre nominal o nuevo epónimo del colegio, brindando identificación instantánea al administrador.
  - **Atajo de Teclado:** Se añadió soporte para ingresar excepciones pulsando la tecla `Enter` en el campo del código DEA.
  - **Despliegue Inmediato:** Compilado limpio en Vite y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.19.5 (28 de Octubre de 2026)

- **Corrección en Desactivación y Persistencia de Planes de Estudio en Ficha de Plantel:**
  - **Eliminación Definitiva de Fusión Acumulativa (`merge: true`):**
    - Se reemplazó el guardado con fusión acumulativa en `main.js` por actualización directa (`safeUpdateDoc`).
    - Al desmarcar un plan de estudio en la ficha de un colegio específico, Firebase sobrescribe y reemplaza el mapa de planes del plantel en lugar de fusionarlo, asegurando que el plan desmarcado no reaparezca al recargar (`F5`).
  - **Protección del Catálogo Maestro Estatal:**
    - Se garantiza que el Catálogo Maestro Oficial (`sistema/catalogos_maestros`) se mantenga intacto y universal para todo el estado, afectando única y exclusivamente la asignación del colegio que el director está configurando.
  - **Bloqueo de Auto-Reactivación por Defecto en Planteles Ya Configurados:**
    - Se ajustó la condición de carga inicial en `mostrarCandado()` para evitar que planteles previamente guardados o configurados reactiven planes por defecto si el usuario los desmarcó voluntariamente.
  - **Despliegue Inmediato:** Compilado limpio en Vite y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.19.4 (28 de Octubre de 2026)

- **Optimización de Usabilidad y Adaptabilidad Móvil en Ventana de Traslado (Ficha Viajera):**
  - **Reorganización Ergonómica del Buscador de Cédula:**
    - Se transformó el grupo de búsqueda de cédula en la ventana *Incorporar Funcionario por Traslado* (`#modal-incorporar-traslado`). En teléfonos inteligentes, la fila ahora distribuye la selección de nacionalidad (`V-` / `E-`) y el campo numérico en el primer renglón, ubicando el botón **🔍 Buscar** en un renglón propio a ancho completo (100% width).
    - Se eliminó el truncamiento visual observado en grabaciones de pantalla móvil donde el botón quedaba cortado (`🔍 Bus...`) debido al límite del marco.
  - **Optimización de Espaciados en Modales para Celulares:**
    - Ajuste de márgenes interiores (padding) en ventanas emergentes de 24px a 14px en dispositivos móviles, ampliando el área visible de la información y previniendo cortes en textos y resultados.
    - Cuadrícula de detalles del funcionario en Ficha Viajera adaptada a una columna en pantallas estrechas.
  - **Despliegue Inmediato:** Compilado limpio en Vite y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.19.3 (28 de Octubre de 2026)

- **Optimización Integral de Diseño Responsivo y Eliminación de Desbordamiento Horizontal en Celulares:**
  - **Blindaje Estricto de Viewport (Anti-Blowout):**
    - Se aplicó contención global `overflow-x: hidden !important; max-width: 100vw !important;` en `html`, `body` y `#app` con `box-sizing: border-box;` universal.
    - Se eliminó el espacio blanco/vacío a la derecha en navegadores móviles (Chrome Android / iOS Safari), garantizando que el diseño no se desplace lateralmente.
  - **Barra de Acciones Responsiva en Personal Registrado:**
    - Transformación de la barra superior de personal (Buscador, Descargar Nómina Excel, Incorporar Traslado) con flexbox responsivo (`flex-wrap: wrap`), adaptando el buscador y botones al 100% del ancho en pantallas móviles sin desbordar el contenedor.
  - **Contenedor Desplazable Táctil para Tabla de Personal (`table-responsive-wrapper`):**
    - Se encapsuló la tabla de 5 columnas en un contenedor con desplazamiento horizontal táctil interno (`overflow-x: auto; -webkit-overflow-scrolling: touch;`), manteniendo las columnas legibles y compactas sin forzar la dilatación de la pantalla completa.
  - **Colapso Inteligente a Una Columna en Formularios para Móviles:**
    - Se reestructuraron las cuadrículas de datos institucionales del plantel, datos personales, carga horaria (`#container-carga-horaria`) y bienestar social para adoptar automáticamente una sola columna vertical limpia (`grid-template-columns: 1fr`) en pantallas $\le 768\text{px}$.
  - **Ajuste de Relleno (Padding) Ergonómico:**
    - Reducción del padding en tarjetas y formularios en móviles de 30px/24px a 14px/10px para maximizar el área útil de lectura en teléfonos de 360px a 412px de ancho.
  - **Despliegue Inmediato:** Compilado limpio en Vite y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.19.2 (28 de Octubre de 2026)

- **Refinamiento Estético y Distribución Armónica 3x2 en Carga Horaria y Pedagógica:**
  - **Reorganización Geométrica Equilibrada (3x2):**
    - Se transformó la cuadrícula de captura de la tarjeta pedagógica a una distribución simétrica de 2 filas con 3 columnas cada una:
      - *Fila 1 (Perfil y Contrato):* Nivel / Modalidad, Especialidad Imparte y Horas según Recibo de Pago (`H.DOC` / `H.ADM`).
      - *Fila 2 (Dedicación en este Plantel):* Horas Académicas (en Aula), Horas Administrativas y Horas por Programar.
    - Se eliminó el desbalance visual donde el campo «Horas por Programar» quedaba aislado en una segunda fila.
  - **Diseño Mejorado del Indicador «Horas por Programar»:**
    - Indicador visual dinámico con formato tipo insignia (Badge): muestra `0 hrs (Completo)` con resalte verde esmeralda suave cuando la carga está 100% asignada, o `X hrs (Por Asignar)` en azul celeste cuando restan horas por distribuir.
  - **Despliegue Inmediato:** Compilado limpio en Vite y desplegado a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.19.1 (28 de Octubre de 2026)

- **Soporte Oficial de Recibo de Pago MPPE (`H.DOC` / `H.ADM`) y Dedicación Mixta para Coordinadores:**
  - **Fidelidad al Recibo Ministerial:**
    - Identificación y rotulado dinámico de la casilla de nómina según el tipo de trabajador: **Horas según Recibo (H.DOC)** para Docentes, y **Horas según Recibo (H.ADM)** para Personal Administrativo y Obrero (con prellenado estándar de 40 horas).
  - **Soporte de Dedicación Mixta (Docente Coordinador de Seccional):**
    - Permite declarar en simultáneo horas académicas de aula (ej. 20 hrs) y horas administrativas de coordinación/oficina (ej. 20 hrs).
    - Cómputo inteligente de saldo pendiente: $\text{Horas por Programar} = \text{Recibo} - (\text{Horas Académicas} + \text{Horas Administrativas})$, reconociendo el cumplimiento total del contrato laboral.
  - **Unificación de la Tarjeta de Dedicación y Carga Horaria:**
    - Tarjeta adaptable única (`#container-carga-horaria`) que conmuta entre modo Administrativo/Servicio y modo Pedagógico frente a alumnos.

---

### v2.19.0 (28 de Octubre de 2026)

- **Incorporación de Horas según Recibo de Pago y Desacople de «¿Atiende Matrícula?»:**
  - **Desacople Institucional:** Se fijó el selector «¿Atiende Matrícula?» como único gatillo de la carga académica, permitiendo que Personal Obrero o Administrativo debidamente convalidado atienda matrícula.
  - **Reglas Normativas del MPPE:**
    - Básica (Inicial/Primaria): Carga horaria única e indivisible de 53.33 horas concentrada en un solo plantel.
    - Media (General/Técnica): Asignación a partir de 40 horas hasta el tope legal de 56 horas multi-plantel.
    - Incompatibilidad estricta: Bloqueo de cruces de horas entre Básica y Media.
  - **Actualización de Reportes:** Inclusión de las columnas *Horas Recibo de Pago* y *Horas por Programar* en las exportaciones a Excel.

---

### v2.18.2 (28 de Octubre de 2026)

- **Hotfix: Restauración del Enlace de Guardado de Matrícula y Corrección de Alcance de Planes:**
  - **Corrección de Excepción Crítica en Carga (`ReferenceError`):**
    - Subsanado el fallo fatal en la consola `Uncaught (in promise) ReferenceError: tienePlanes is not defined` que ocurría al inicializar la pantalla del plantel en `mostrarCandado()`.
    - Dicha interrupción impedía que el navegador alcanzara la instrucción `form.onsubmit = async (...)`, dejando el botón «GUARDAR DATOS Y CONTINUAR» desconectado e inoperativo para secciones y matrícula.
  - **Definición Segura de Planes y Modalidades:**
    - Se redefinió `tienePlanes` enlazándolo a las modalidades (Especial / Adulto) y al nuevo gestor interactivo `window._planesSeleccionadosDirector`.
    - Se incorporó soporte condicional estricto para `modoDespliegue === 'SOLO_MATRICULA'`, ocultando el personal de forma directa sin evaluaciones intermedias.
  - **Precarga Robusta de Planes Preexistentes:**
    - Lectura bidireccional desde `dataParcial["planes-estudio"]` o datos maestros `dp`, infiriendo planes base por nivel institucional (20000 Inicial, 21000 Primaria, 31059 Media General) para garantizar compatibilidad total con planteles ya registrados.
  - **Despliegue Inmediato:** Compilación limpia con Vite y publicación a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.18.1 (28 de Octubre de 2026)

- **Gestor Dinámico de Planes de Estudio y Blindaje de Matrícula Institucional:**
  - **Corrección de Error Crítico en Guardado de Matrícula (`FieldMask`):**
    - Subsanado el fallo en tiempo de ejecución de Firestore: `FirebaseError: Field 'modalidad' is specified in your field mask but missing from your input data.` reportado por directores bajo el modo de despliegue «Solo Modificar Matrícula».
    - Sustitución de listas fijas `mergeFields` por `{ merge: true }` y aplicación de `deleteField()` dinámico en `webapp/src/main.js`.
  - **Exclusión Mutua Institucional (Nivel vs. Modalidad):**
    - Aplicación estricta de regla de dominio educativo: si un plantel es de Nivel regular (Inicial, Primaria, Media General, Media Técnica), se elimina de raíz el campo `modalidad`. Si el plantel es de Modalidad (Especial o Adulto), se elimina de raíz el campo `nivel`.
  - **Corrección de Duplicación en Vivo en Matrícula de Media:**
    - Se eliminó la doble sumatoria de campos de Media (`sumMg + sumMt`) en el detector de eventos en vivo `plantel-form.oninput`, resolviendo la discrepancia visual donde la matrícula total se duplicaba al escribir y solo corregía al guardar.
  - **Estandarización y Guía Visual por Nivel Educativo:**
    - Homogeneización de encabezados en tarjetas de matrícula a `Matrícula Estudiantil - [Nivel/Modalidad]`.
    - Sustitución del símbolo `#` por el ícono representativo `📚` en Media General.
    - Textos de orientación pedagógica diferenciados: para Inicial y Primaria se indica declarar primero secciones y luego estudiantes; para Media se orienta registrar primero matrícula por plan y luego distribuir secciones por año.
  - **Gestor Interactivo de Planes de Estudio (`#contenedor-seleccion-planes`):**
    - Creación del catálogo maestro unificado `webapp/src/catalogosPlanes.js` (Planes 20000, 21000, 31059, 31060 y oferta completa de menciones técnicas 4xxxx).
    - Selector interactivo en la vista del director para habilitar o deshabilitar planes según la realidad de la institución, reconfigurando en tiempo real las planillas de matrícula y secciones.
    - Flujo ágil en Media Técnica: selección directa desde el menú desplegable con incorporación instantánea (`onchange`) y botón de desvinculación (✕), sin botones redundantes.
    - Persistencia garantizada de la estructura `planes-estudio` en el documento del plantel en Firestore.
  - **Respeto a Candado en Modo «Solo Modificar Matrícula»:**
    - Se restringió la llamada a `mostrarFormularioPersonal(true)` tras el guardado exitoso de la matrícula cuando la sesión se encuentra en modo restrictivo `SOLO_MATRICULA`.

---

### v2.18.0 (27 de Octubre de 2026)

- **Escudo de Carga Horaria Acumulada Docente por Nivel (Anti-Sobrecarga en Doble Cédula):**
  - **Topes Normativos por Nivel:** Detección dinámica y aplicación estricta de límites legales según normativa MPPE:
    - *Nivel Media (General / Técnica):* Tope máximo de **56 horas**.
    - *Nivel Inicial y Primaria:* Tope máximo de **53.33 horas**.
    - *Régimen Mixto:* Si el funcionario docente imparte horas en Media en cualquier institución, se acoge al tope superior de 56 horas para garantizar la cobertura de la carga académica de Media.
  - **Soporte de Precisión Decimal:** Modificación de los campos de horas a `step="any"` y cómputo con números de punto flotante (`parseFloat`), preservando con exactitud valores fraccionarios como `53.33`, `33.33` o `12.5`.
  - **Asistencia Visual en Tiempo Real:** Indicador dinámico (`#wp-horas-academicas-help`) situado bajo el campo de horas que informa al director sobre horas ocupadas en otros planteles, disponibilidad remanente y advertencias visuales en rojo ante posibles excesos.
  - **Freno Institucional al Guardar:** Modal de bloqueo (`showAlert`) que intercepta intentos de guardado o incorporación que sobrepasen el tope, presentando el desglose detallado por plantel y la instrucción exacta de horas máximas admisibles.
  - **Protección Zero-Cost en Firestore:** Implementación de escudo de memoria (`_cacheCargosPorCedula`) para ejecutar todas las consultas cruzadas a velocidad instantánea (0 ms) sin penalizar las cuotas de lectura de la capa gratuita Spark.

---

### v2.17.1 (27 de Octubre de 2026)

- **Integración de Identidad Institucional Oficial (SGH - CDCE Mérida):**
  - **Reemplazo Global de Activos Temporales:** Sustitución definitiva del ícono genérico provisional (`vite.svg`) por el emblema oficial del Sistema de Gestión Humana y Centro de Desarrollo de la Calidad Educativa del Estado Mérida (`sgh-logo.png`).
  - **Optimización y Creación de Favicon:** Generación de imagen PNG de 512x512 ultraligera para carga web instantánea y derivación de `favicon.png` de 64x64 para pestañas de navegadores.
  - **Puntos de Integración en la Interfaz:**
    - *Pantalla de Inicio de Sesión (`#login-view`):* Emblema central de 110x110 con bordes redondeados y micro-sombra institucional.
    - *Sala de Espera (`#espera-view`):* Distintivo de 90x90 como encabezado de tarjeta 2FA.
    - *Solicitud de Acceso (`#register-view`):* Emblema de 85x85 presidiendo el formulario de registro.
    - *Barra de Navegación del Director (`.navbar`):* Imagotipo compacto de 32x32 junto a las siglas SGH.
    - *Cabecera del Panel de Administración (`#admin-view`):* Imagotipo de 36x36 junto al título del panel de control.
  - **Despliegue a Producción:** Compilación optimizada con Vite y despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.17.0 (27 de Octubre de 2026)

- **Incorporación de la Modalidad de Despliegue «Solo Editar Personal Existente y Modificar Matrícula»:**
  - **Nueva Opción en Pizarra de Control (`#sel-modo-operacion`):** Inyección del perfil `SOLO_EDITAR_PERSONAL_Y_MATRICULA` con la etiqueta visual *«Solo Editar Personal Existente y Modificar Matrícula (Bloquea Nuevo)»*.
  - **Habilitación de Matrícula y Datos Institucionales:** A diferencia del modo restrictivo previo, este perfil mantiene completamente desbloqueados y editables los campos de matrícula, secciones y datos institucionales del colegio, así como el botón interactivo `#btn-guardar-matricula`.
  - **Coacción Inteligente de Matrícula Previa:**
    - *Planteles con Matrícula Previa:* Acceso inmediato a la tabla de personal registrado para realizar modificaciones, desincorporaciones o recepción de traslados institucionales.
    - *Planteles Nuevos o sin Matrícula:* La tabla de personal se mantiene oculta por diseño; el sistema coacciona al director a completar y guardar primero la matrícula y secciones. Al pulsar «Guardar Datos y Continuar», el sistema desbloquea automáticamente la tabla de personal.
  - **Candado de Seguridad Anti-Nuevo Ingreso:** El formulario de creación de personal desde cero permanece inmutablemente oculto y bloqueado (`display: none !important`), limitando las acciones del director estrictamente a la edición de empleados activos y a la incorporación certificada por Ficha Viajera.
  - **Despliegue a Producción:** Compilación optimizada con Vite y despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.16.1 (27 de Octubre de 2026)

- **Calibración Visual y Obligatoriedad en Justificación de Traslados:**
  - **Alineación y Dimensiones en Modal de Traslado (`#modal-incorporar-traslado`):** Corrección del ancho del input de cédula con propiedad expansiva prioritaria (`flex: 1 1 auto`), estandarización del botón `🔍 Buscar` con tamaño proporcionado (`width: auto`) y desacople del botón de cierre superior (`✕`) convirtiéndolo en un control circular compacto y no invasivo.
  - **Obligatoriedad Estricta en Cuadro de Observaciones:** En el modal de desincorporación (`#modal-eliminar-personal`), al seleccionar «TRASLADO A OTRO PLANTEL» o «TRASLADO INTERZONAL», el sistema activa dinámicamente el indicador `* (Obligatorio)` en color rojo, enfoca el campo de texto y bloquea la operación si el director no especifica la causa o resolución del traslado.
  - **Visibilidad de Observación en Plantel Destino:** La justificación asentada por el director de origen queda registrada en la Ficha Viajera (`observaciones_traslado`) y se visualiza íntegramente en la tarjeta de confirmación del nuevo plantel.
  - **Despliegue a Producción:** Compilación optimizada con Vite y despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.16.0 (27 de Octubre de 2026)

- **Implementación de la Ficha Viajera para Traslados Institucionales entre Planteles:**
  - **Emisión en Plantel de Origen:** Incorporación de la opción formal «TRASLADO A OTRO PLANTEL» en el modal de desincorporación (`#sel-motivo-desincorporacion`). Al seleccionarla, el sistema retira al empleado de la nómina activa del plantel de origen (`cargos_personal`) y genera de forma automática su expediente digital en la colección de Fichas Viajeras (`personal_traslados`), salvaguardando toda su información biográfica y laboral previa.
  - **Recepción e Incorporación en Plantel de Destino:** Integración del botón interactivo `📥 Incorporar Traslado` en la cabecera de la tabla de personal registrado (`#seccion-personal-existente`), habilitado de manera exclusiva bajo la modalidad de despliegue restringido **«Solo Editar Personal Existente (Bloquea Nuevo y Matrícula)»**.
  - **Buscador y Validación Inteligente por C.I.:** Modal especializado (`#modal-incorporar-traslado`) que consulta la cédula del funcionario directamente en `personal_traslados` a costo cero (1 lectura directa por ID de documento):
    - *Ficha Disponible:* Previsualización de datos institucionales (nombres, cédula, cargo anterior, código RAC y DEA de origen) con botón de confirmación que precarga el formulario del director con todos los datos personales prellenados, cambia el banner a «Modo Traslado» y actualiza la acción a «INCORPORAR AL PLANTEL».
    - *Candado de Seguridad (Cero Personal No Autorizado):* Si la cédula no existe en la base de datos central de Gestión Humana, el sistema bloquea la acción informando que en jornadas restringidas no se permite la creación de nuevo ingreso no certificado.
    - *Candado contra Duplicados:* Si el empleado figura como ACTIVO en otro plantel educativo, el sistema detalla el código DEA del plantel de origen e instruye que dicho director debe primero desincorporarlo por traslado.
  - **Cierre Transaccional y Auditoría:** Al guardar la incorporación en el nuevo plantel, el empleado se añade a la nómina del plantel destino, se actualiza el resumen del plantel (`personal_resumen`), se elimina su ficha de `personal_traslados` y se genera un registro histórico inmutable en `personal_traslados_log`.
  - **Despliegue a Producción:** Compilación exitosa con Vite y publicación en Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.15.0 (27 de Octubre de 2026)

- **Delegación de Potestad de Modificación de Planteles a Directores (`plaadmin`):**
  - **Restricción a Coordinadores Municipales (`munadmin`):** En el módulo *Gestor de BD ➔ Planteles*, se retiraron los botones de modificación (`✏️ Editar`) y eliminación (`🗑️ Eliminar`), transformando el rol municipal en un perfil de supervisión, consulta y auditoría mediante la Ficha del Plantel (`📋 Ficha`).
  - **Empoderamiento del Director (`plaadmin`):** En la pantalla de carga del director, se habilitó la modificación directa de los datos institucionales de su sede, quedando protegidos exclusivamente los datos territoriales y de identidad legal del plantel.
  - **Reordenamiento Estético Institucional de Datos del Plantel:** Ajuste estricto del orden visual de los campos según la directriz institucional:
    1. *Estado* (Lectura / Fijo: MÉRIDA).
    2. *Municipio* (Lectura / Fijo).
    3. *Parroquia* (Lectura / Fijo).
    4. *Dependencia* (Lectura / Fijo).
    5. *Denominación* (Lectura / Fijo).
    6. *Nombre Nominal del Plantel* (Editable).
    7. *Nuevo Epónimo* (Editable).
    8. *Código Plantel* (DEA - Lectura / Fijo).
    9. *Cód. Dependencia* (Lectura / Fijo).
    10. *Cód. Estadístico* (Editable).
    11. *Niveles-Modalidades* (Selector interactivo con catálogo maestro).
    12. *Ubicación Geográfica* (Selector: Urbano / Rural).
    13. *Turno(s)* (Selector: Mañana, Tarde, Doble Turno, Integral, Nocturno, Sabatino).
    14. *Observaciones* (Editable).
    15. *Matrícula* (Cálculo automático de total).
  - **Trazabilidad y Auditoría Institucional:** Registro en Firestore de estampa de tiempo (`fecha_modificacion_datos`) e identificación del usuario (`modificado_por`), con sincronización en tiempo real de memoria activa y bloqueo automático en Modo Supervisión.

---

### v2.14.19 (24 de Septiembre de 2026)

- **Formato y Claridad en Mensajes de Autenticación y Despliegue:**
  - **Registro Exitoso:** Se aplicó formato en negritas para resaltar las directrices clave en la ventana de confirmación (`carpeta spam` y `para la aprobación`).
  - **Verificación de Correo en Espera:** Habilitación de renderizado HTML dinámico en la sala de espera (`#espera-view`) y resaltado en negritas de la indicación (`revisa tu carpeta de Spam`).
  - **Cierre Institucional por Fase de Despliegue:** Se desacopló del título genérico de revisión para mostrar explícitamente el encabezado **«Despliegue Institucional»** y destacar en negritas que el sistema **«no está habilitado para el municipio»** (o su plantel).
  - **Despliegue a Producción:** Compilación optimizada y publicación en Firebase Hosting (`https://sgh-merida.web.app`).

---

### v2.14.18 (24 de Septiembre de 2026)

- **Estandarización de Nomenclatura en Pizarra Administrativa:** Unificación definitiva de las etiquetas visuales del panel de control:
  - Títulos contextuales estandarizados a **Pizarra Municipal - [Municipio]** para Coordinadores Municipales (`munadmin`) y **Pizarra Estadal** para Coordinadores Zonales (`zonadmin`) y Superadministradores (`superadmin`).
  - Nombre de cabecera contextualizado para el rol Zonal (`userData.nombre || 'Pizarra Estadal'`).

---

### v2.14.17 (24 de Septiembre de 2026)

- **Buscador con Selectores en Cascada para Planteles:** Implementación de dos selectores interactivos en la barra de herramientas del módulo de Planteles:
  - **Selector de Municipios (`#filtro-municipio-plantel`):** Despliega los 23 municipios del estado para roles con competencia global (`superadmin` y `zonadmin`), o se fija de forma automática y protegida al municipio asignado para Coordinadores Municipales (`munadmin`).
  - **Selector de Parroquias en Cascada (`#filtro-parroquia-plantel`):** Al elegir un municipio, actualiza inmediatamente en cascada su listado mostrando únicamente las parroquias pertenecientes al mismo.
  - **Búsqueda Multicriterio Integrada (`#inp-buscar-plantel`):** El campo de texto y ambos selectores operan de manera simultánea en memoria del navegador (Zero-Cost), permitiendo filtrar por municipio, parroquia, código DEA y epónimo sin recargas de página.
- **Alineación y Armonización Visual:** Eliminación de márgenes inferiores heredados y ajuste de altura uniforme a 42px con `box-sizing: border-box`, garantizando alineación horizontal perfecta entre el buscador, los selectores y los botones de acción.

---

### v2.14.16 (24 de Septiembre de 2026)

- **Saneamiento Histórico de Epónimos con Fechas de Excel:** Corrección definitiva de los 13 planteles educativos cuyos nombres se encontraban corrompidos con números negativos y seriales de fecha generados por Excel durante la migración original (tales como `-28678`, `-31367`, `-32763`, `46307`, etc.).
- **Mapeo Institucional Exacto:** Se restituyeron formalmente sus nombres históricos y patrios oficiales (ej. `24 DE JUNIO DE 1821`, `12 DE FEBRERO DE 1814`, `19 DE ABRIL DE 1810`, `12 DE OCTUBRE`, etc.).
- **Escudo Preventivo y Filtro de Limpieza (`obtenerEponimoLimpioPlantel`):** Doble capa de validación en tiempo de ejecución para la tabla de planteles, búsqueda, ordenamiento alfabético, modal de edición y exportación de nómina a Excel, garantizando que nunca más se muestren valores numéricos.
- **Saneamiento Automatizado en Firestore:** Al cargar el módulo de planteles con credenciales de `superadmin` o `admin`, el sistema actualiza de forma transparente e imperceptible los documentos en la base de datos de Firebase.

---

### v2.14.15 (24 de Septiembre de 2026)

- **Corrección de Carga de Planteles para Superadmin y Zonadmin:** Optimización de la función de consulta en `admin.js` para usuarios estadales (`superadmin` y `zonadmin`), garantizando la descarga fluida y completa del universo de instituciones educativas sin bloqueos por ausencia de filtro municipal.
- **Sincronización en Memoria:** Corrección de hidratación de tablas y selectores parroquiales en la vista global.

---

### v2.14.14 (24 de Septiembre de 2026)

- **Discriminación Jerárquica de Usuarios por Rol:** Organización y visualización clasificada en el apartado de Usuarios según el rol de la sesión activa:
  - Para **Superadmin (`superadmin`)**: Presentación secuencial y ordenada en bloques: 1º Coordinadores Zonales (`zonadmin`), 2º Coordinadores Municipales (`munadmin`), y 3º Directores de Plantel (`plaadmin`).
  - Para **Coordinador Zonal (`zonadmin`)**: Restricción exclusiva para visualizar únicamente a los Coordinadores Municipales (`munadmin`).
  - Para **Coordinador Municipal (`munadmin`)**: Visualización restringida a Directores de Plantel (`plaadmin`) de su municipio.
- **Separadores Visuales e Insignias de Rol:** Inyección de barras divisorias con iconos y conteos por rol (🏛️ Zonales en morado, 🏢 Municipales en azul y 🏫 Directores en verde), acompañadas de insignias distintivas en cada registro.
- **Filtro Selectivo por Rol (`#filter-rol-usuario`):** Incorporación de selector para alternar entre la vista global clasificada o filtrar por un rol específico.
- **Actualización de Nomenclatura Institucional:** Ajuste formal de etiquetas en menú y encabezados a **Pizarra** (en lugar de Estadísticas/Métricas) y **Usuarios del Sistema** (en lugar de Validación de Usuarios).

---

### v2.14.13 (24 de Septiembre de 2026)

- **Visualización Prioritaria por Nuevo Epónimo en Tabla de Planteles:** Se modificó la columna principal de la tabla de planteles para mostrar de forma destacada el **Nuevo Epónimo** de cada institución educativa en sustitución del nombre tradicional.
- **Referencia Nominal Secundaria:** Para planteles con denominación histórica que difiera del nuevo epónimo, se incorporó una sutil referencia institucional `(Nominal: ...)` debajo del título.
- **Ordenamiento Alfabético Inteligente:** Clasificación automática de la tabla de la A a la Z según el Nuevo Epónimo.
- **Buscador Multicriterio Adaptado:** Actualización del filtro de búsqueda para indexar simultáneamente por Nuevo Epónimo, nombre nominal, código DEA, municipio y parroquia.

---

### v2.14.12 (24 de Septiembre de 2026)

- **Incorporación de 4ta Tarjeta de Estadísticas:** Creación de la tarjeta destacada **Total Matrícula** en la cuadrícula de métricas principales, discriminada dinámicamente como **Matrícula Municipal** para coordinadores municipales (`munadmin`) y **Matrícula Estadal** para autoridades (`superadmin` y `zonadmin`).
- **Arquitectura Zero-Cost Estadal en Tiempo Real:** Cómputo inteligente de carga escolar a nivel de todo el estado consultando únicamente planteles completados (`datos_completados == true`), eliminando el escaneo masivo de las 1.221 escuelas y consumiendo menos de 0.05% de la cuota diaria gratuita.
- **Estatus de Matrícula Interactivo (Doble Pestaña):** Activación de recuentos reales de planteles 'Cargados' y 'Pendientes' para autoridades estadales, con visualización por pestañas ("Planteles Cargados" con detalle de municipio y alumnos, y "Por Municipios" con el resumen de los 23 municipios).
- **Botón de Sincronización Estadal (`btn-sync-matricula-mun`):** Habilitación del botón "🔄 Sincronizar" para `superadmin` y `zonadmin` con depuración de caché en `sessionStorage` y recálculo instantáneo.

---

### v2.14.11 (24 de Septiembre de 2026)

- **Corrección de Sumatoria Global de Matrícula:** Se integraron los totales de las modalidades **Especial** y **Adulto** en el cómputo final de la institución (`total-gen-fem`, `total-gen-mas` y `total-gen`), asegurando que al guardar no se sobreescriban en cero ni sean eliminados por la escoba digital.
- **Detección y Estatus en Panel Administrativo (`munadmin` / `zonadmin`):** Optimización del verificador de matrícula para reconocer la estructura multinivel de Especial y Adulto, pasando el estatus institucional a 'Matrícula Declarada' y mostrando la cantidad exacta de alumnos en las métricas y en la ficha del plantel.
- **Sincronización de Campo Maestro:** Registro explícito del atributo `matricula-total` en Firestore e hidratación inmediata al consultar el formulario del plantel.

---

### v2.14.10 (23 de Septiembre de 2026)

- **Seguridad y Control de Acceso por Rol (RBAC):** Se restringió la visibilidad y el uso del botón "➕ Nuevo Plantel" exclusivamente a usuarios con roles **Superadmin** y **Coordinador Zonal (`zonadmin`)**.
- **Protección para Coordinadores Municipales (`munadmin`):** Ocultamiento estricto del botón de creación en la interfaz y bloqueo a nivel de validación lógica para impedir apertura o guardado no autorizado del modal de planteles.

---

### v2.14.9 (23 de Septiembre de 2026)

- **Soporte de Matrícula y Secciones por Grupos para Modalidad Adulto:** Implementación de captura dinámica de matrícula organizada en Grupos (Grupo A, Grupo B, Grupo C...) para instituciones de Educación de Adultos que no operan bajo planes de estudio tradicionales.
- **Motor Reactivo:** Input maestro "Cantidad de Grupos", generación automática de tarjetas con discriminación por sexo (FEM y MAS) y sumatoria en tiempo real a la matrícula general del colegio.
- **Ficha Administrativa:** Desglose detallado por grupo en el expediente del plantel dentro del panel administrativo.

---

### v2.14.8 (23 de Septiembre de 2026)

- **Soporte de Matrícula y Secciones por Grupos para Modalidad Especial:** Creación del bloque dinámico `#bloque-especial` que permite a las escuelas de Educación Especial ingresar matrícula y secciones organizadas en Grupos (Grupo A, B, C...).
- **Cálculo y Persistencia:** Sumatoria automática por género, cálculo instantáneo del total de la modalidad y almacenamiento estructurado en Firestore.
- **Estabilización de Jerarquía DOM:** Corrección estricta de balanceo de etiquetas HTML, resolviendo desalineaciones que causaban pantalla en blanco tras el inicio de sesión.
- **Robustecimiento de Enrutamiento:** Soporte integral para directores bajo roles `plaadmin` y `plant`.

---

### v2.14.7 (23 de Septiembre de 2026)

- **Persistencia de Sesión por Pestaña:** Configuración de `browserSessionPersistence` en Firebase Auth para preservar la sesión activa al presionar F5 o refrescar la pantalla en la misma pestaña del navegador.
- **Sincronización Global de Indicadores de Versión:** Unificación visual del badge de versión en Login, Navbar de Directores, Título de la pestaña (`<title>`) y cabecera del Panel Administrativo.

---

### v2.14.6 (23 de Septiembre de 2026)

- **Visualización Condicional para Planteles sin Plan de Estudio:** Ocultamiento total de formularios de matrícula y secciones para planteles regulares que no posean planes asignados.
- **Aviso Institucional:** Despliegue automático de tarjeta informativa destacada con la orientación: "Comuníquese con el responsable de Gestión Humana Municipal, para orientaciones".

---

### v2.14.5 (23 de Septiembre de 2026)

- **Flexibilización de Validaciones en Modal de Planteles:** Campos de Metros Cuadrados y Observaciones marcados como opcionales.
- **Validación Cruzada Nivel/Modalidad:** Exigencia de al menos uno de los dos campos (Nivel o Modalidad) sin obligar a llenar ambos.
- **Exención de Planes:** Selección de planes de estudio opcional para modalidades Especial y Adulto.

---

### v2.14.4 (23 de Septiembre de 2026)

- **Reorganización de Métricas Principales:** Reposicionamiento de la tarjeta de Usuarios del Sistema en primer lugar, seguida de Planteles y Personal.
- **Alineación y Centrado CSS:** Centrado horizontal armónico de la cuadrícula de métricas maestras (`.stats-grid`).

---

### v2.14.3 (23 de Septiembre de 2026)

- **Corrección de Inicialización en Pestaña Planteles:** Reubicación de variables de estado para evitar bloqueos por Zona Muerta Temporal (TDZ) y garantizar la carga inmediata de la tabla municipal.

---

### v2.14.2 (23 de Septiembre de 2026)

- **Estatus de Matrícula en Vivo con Escudo Zero-Cost:** Indicador interactivo de planteles con matrícula cargada vs pendiente, botón de sincronización manual y caché unificada en memoria (1 sola lectura a Firestore por sesión).

---

### v2.14.1 (23 de Septiembre de 2026)

- **Optimización de Desglose de Matrícula:** Reestructuración de la ficha de matrícula en modales para reflejar niveles Inicial, Primaria, Media General y Técnica con navegación fluida.

---

### v2.14.0 (23 de Septiembre de 2026)

- **Suite de Supervisión Institucional:** Modo supervisor de solo lectura para coordinadores municipales y ficha rápida de auditoría de planteles.

---

### v2.13.0 a v2.13.4 (22 de Septiembre de 2026)

- **Blindaje Zero-Cost en Estadísticas:** Ficha resumen precomputada para métricas globales y estadales con consumo nulo de cuotas en consultas masivas.
- **Contador Real de Usuarios:** Sincronización precisa de usuarios registrados.
- **Tratamiento Resiliente de Métricas:** Manejo elegante de estados pendientes de cómputo.

---

### v2.12.0 a v2.12.5 (21 y 22 de Septiembre de 2026)

- **Panel de Métricas Nivel Estadal (`zonadmin`):** Métricas consolidadas del estado Mérida con selectores dinámicos en cascada (Municipio / Parroquia).
- **Indicadores de Carga y Responsividad:** Spinners visuales corporativos, optimización UTF-8 sin caracteres corruptos y compatibilidad con dispositivos móviles.
- **Nombres Oficiales de Roles:** Estandarización de nomenclaturas institucionales en el panel de validación de usuarios.

---

### v2.11.0 a v2.11.27 (Septiembre de 2026)

- **Gestión de Planteles por Jurisdicción:** Filtro de planteles según el municipio del usuario `munadmin`.
- **Exportación de Nómina a Excel (.xlsx):** Descarga instantánea de los 55 campos de personal en formato Excel sin costos de lectura en Firestore.
- **Catálogos Maestros:** Selectores vinculados a catálogos centralizados en caché local.

---

### v2.6.0 a v2.8.1 (Agosto de 2026)

- **Módulo de Personal Existente:** Tabla resumen de personal previa al registro con scroll dinámico.
- **Buscador Client-Side Zero-Cost:** Filtrado en tiempo real por cédula y nombre con 0 lecturas adicionales a la base de datos.
- **Candado de Navegación y Formulario de Matrícula:** Validación jerárquica de acceso para planteles educativos.
