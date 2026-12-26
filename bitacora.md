# Bitácora de Desarrollo - SGH 2.0

## [v2.6.0] - 2026-08-19 (Nueva Función: Tabla de Personal Existente)

### Resumen Técnico
Se implementó el requerimiento de inyectar una tabla resumen con el personal previamente cargado, situada justo antes del asistente de registro de personal en la plataforma SGH. El objetivo fue mejorar la experiencia del usuario (plaadmin) permitiéndole visualizar a los empleados ya registrados sin sacrificar los lineamientos de optimización de costos.

### Lógicas Inyectadas y Decisiones Arquitectónicas (Zero-Cost Optimization)
- **Consulta con Índice Específico:** Para mantener el principio "Zero-Cost", la tabla se alimenta mediante una consulta estructurada a la colección `cargos_personal`: `query(collection(db, 'cargos_personal'), where('codigo-plantel', '==', codigoDEA))`. Esto asegura que Firestore solo escanee los documentos correspondientes al colegio (lectura O(N) relativa al plantel, no a la DB global), eludiendo de forma absoluta el uso ineficiente de `get()` en toda la colección.
- **Inyección DOM Dinámica:** Se creó el contenedor `#seccion-personal-existente` como un `lock-card glass-panel` con `max-height: 300px` y `overflow-y: auto` para brindar scroll vertical sin recargar visualmente el DOM. Los `thead` se mantuvieron con `position: sticky`.
- **Estructura Desacoplada (Frontend):** Las lógicas de ocultar/mostrar este componente se acoplaron a las funciones existentes `mostrarFormularioPersonal` y `cerrarFormularioPersonal` del motor `personalWizard.js`.

### Archivos Modificados
- `C:\Proyectos\sgh-2.0\frontend\index.html`: Inyección de la estructura HTML de la tabla (`<div id="seccion-personal-existente">`).
- `C:\Proyectos\sgh-2.0\frontend\src\personalWizard.js`: Inyección del método `cargarPersonalExistente` e importación de la librería de Firestore.

---

### Hotfix (v2.6.1)
- **Corrección Lógica de Extracción DEA:** Se identificó que la variable global `window.currentPlantelDEA` no estaba siendo seteada en la vista principal por el archivo `main.js`. Por lo tanto, la función `mostrarFormularioPersonal()` fue refactorizada para extraer de forma autónoma el `codigoDEA` del colegio directamente desde `localStorage` (ya sea de `plantelSeleccionado` o `sgh_user`), asegurando la carga exitosa de los registros en la tabla.
---

### Hotfix (v2.6.2)
- **Extracción de Variables de Sesión (Zero-Cost):** Se identificó que la aplicación no almacena los datos de sesión en `localStorage` directamente, lo que causaba el fallo silencioso en la carga de la tabla. Se inyectaron variables globales dinámicas (`window.sgh_user_data` y `window.currentPlantelDEA`) dentro de los observadores de sesión nativos de Firebase en `main.js`. Esto permite a los módulos independientes como `personalWizard.js` consultar el código DEA en tiempo de ejecución de manera segura y precisa.
---

### Hotfix (v2.6.3)
- **Corrección de Mapeo de Datos:** Se ajustó la llave de lectura de la colección `cargos_personal` para los nombres del personal en la tabla, de `apellidos-nombres` a `nombre-apellido`, evitando que se renderizaran como "N/A".
---

### Tarea (Diseño y UI)
- **Refactorización de Botones de Acción (Personal):** Se eliminaron los botones basados en emojis y padding excesivo en la tabla de `cargos_personal`. Se implementó un diseño moderno basado en SVG (Lucide-style), flexbox gap (10px) y micro-animaciones en `hover` (cambio de color dinámico y traslación) para garantizar una interfaz de usuario premium.
---

### Hotfix Estético (v2.6.4)
- **Refactorización de UI (Action Buttons):** Se eliminaron los botones basados en emojis nativos de la tabla de personal y se sustituyeron por íconos SVG de trazo limpio (Lucide Style). Se les aplicó `inline-flex` con alineación centralizada, bordes sutiles, micro-sombras (`box-shadow`) y transiciones de color dinámicas (`hover`) para elevar el acabado visual a un nivel corporativo (Premium Design).
---

### Hotfix Estético y Usabilidad (v2.6.5)
- **Claridad de Acciones (Botones con Texto):** En respuesta a la pérdida de legibilidad reportada por el usuario ("no se sabe cuál es cuál"), se reemplazaron los íconos SVG de los botones de acción por etiquetas de texto explícitas ("Editar" y "Eliminar"). Se aplicó un estilo corporativo tipo 'Badge' o 'Pill' con colores semánticos (azul para edición, rojo para eliminación), asegurando máxima claridad funcional sin sacrificar la estética moderna.
---

### Corrección Estética Final (v2.6.6)
- **Restauración de Íconos SVG:** A petición del usuario, se descartó el texto y se restauraron los íconos (lápiz para editar, bote de basura detallado para eliminar). Se ajustaron a un contenedor cuadrado diminuto (`32x32`) y se inyectó el atributo `xmlns` para garantizar que el navegador los renderice correctamente en la tabla, manteniendo el aspecto 100% corporativo sin textos anchos.
---

### Corrección de Alineación (v2.6.7)
- **Flexbox Horizontal Forzado:** Para solucionar el apilamiento vertical no deseado de los botones ("uno al lado del otro"), se envolvió el contenido de la celda de acciones en un contenedor `div` con la propiedad estricta `display: flex; flex-direction: row; flex-wrap: nowrap`. Esto garantiza que los íconos de edición y eliminación se mantengan alineados horizontalmente independientemente del ancho de la tabla.
---

### Optimizacion Buscador Zero-Cost (v2.6.8)
- **Filtro Client-Side (Cero Lecturas):** A solicitud del usuario para maximizar eficiencia bajo el Spark Plan, se implementó un buscador de personal en tiempo real (por cédula y nombre). El buscador opera 100% en memoria sobre el DOM (array ya descargado), garantizando un coste de 0 lecturas adicionales a Firestore.
- **UI Premium:** Se integró un *input box* moderno en el header de la tabla de personal existente, con icono de lupa SVG integrado, transiciones de sombra y foco azul (`#3b82f6`) para mantener coherencia estética.
---

### Seguridad y Persistencia de Sesión (v2.7.2)
- **Zero-Trace Persistence:** Se actualizó la configuración de Firebase Authentication en `firebase.js` y `main.js`, migrando de `browserSessionPersistence` a `inMemoryPersistence`. Esto garantiza que la sesión del usuario sea completamente volátil y se destruya de inmediato al cerrar la pestaña o ventana del navegador, exigiendo autenticación estricta en cada nueva visita.

### Refactorización de Lógica de Formulario (v2.7.3)
- **Validación Robusta (Escoba Digital Fix):** Se reemplazó la validación estática basada en `Object.keys(matricula).length > 0` por una función recursiva `checkValues` en `main.js`. Esto previene el falso positivo de mostrar el formulario de personal cuando existen estructuras residuales vacías o ceros en la base de datos tras una eliminación de matrícula o secciones.

### Refactorización de UI y Anti-Trampas (v2.7.4)
- **Cierre Dinámico del Formulario:** Se implementó una lógica reactiva en el manejador `submit` del formulario principal. Si el usuario intenta burlar el sistema vaciando las cajas de secciones y matrícula mientras el formulario de personal ya está abierto, el sistema detecta sumas en cero y ejecuta `cerrarFormularioPersonal()`, forzando el ocultamiento inmediato de la interfaz de personal y garantizando que solo exista si hay datos reales.


## v2.8.0 - Reestructuración del Formulario de Registro de Personal y Lógica de Presentación
**Fecha:** 2026-08-20T04:34:38.448Z

**Descripción de Cambios:**
- **UI/Arquitectura:** Rediseño completo del formulario de registro de personal en index.html estructurándolo en 5 secciones modulares (Datos Personales, Laborales, Situación del Trabajador, Bienestar Social y Punto y Círculo). Uso de variables dinámicas e IDs estructurados (e.g. wp-cedula).
- **Validación Front-end (Zero-Cost):** Se agregaron validaciones de presentación en personalWizard.js (alidarCedulaUI, calcularEdadUI, calcularAntiguedadUI, 	oggleMatriculaUI) para mitigar peticiones fallidas al servidor.
- **Carga Dinámica de Catálogos:** Se inyectó código para cargar catálogos desde el localStorage (sgh_catalogos) automáticamente al DOM utilizando la clase .c-cat, respetando la regla Zero-Cost.
- **Payload Centralizado:** Actualización del mapeo de datos al objeto empleadoActual en personalWizard.js para los 61 campos, manteniéndolo como un objeto plano que se inyectará limpiamente.
- **SemVer:** Actualización manual de la versión de SGH de v2.7.4 a v2.8.0 debido a la adición estructural sustancial en la UI y nuevas funciones lógicas de presentación.


## v2.8.1 - Corrección de Flujo de Seguridad y Reglas de Firestore
**Fecha:** 2026-08-31T23:49:22.289Z

**Descripción de Cambios:**
- **Seguridad y Accesos (Backend):** Se corrigió la interrupción en el flujo de autenticación (FirebaseError: Missing or insufficient permissions) originada durante la validación del perfil del usuario (onSnapshot y getDoc).
- **Resolución:** El administrador actualizó exitosamente las Reglas de Seguridad (irestore.rules) en la consola de Firebase Cloud Firestore, permitiendo el acceso de lectura y escritura a las colecciones maestras (usuarios, configuracion, planteles) para los usuarios autenticados.
- **Auditoría Zero-Cost:** Se validó que el bloqueo ERR_BLOCKED_BY_CLIENT reportado estaba vinculado a extensiones del navegador del lado del cliente, solucionado tras estabilizar el canal de comunicación en vivo.

### Hito: Carga Integral de Catálogos, Cascada Laboral y Ajustes de Formulario de Personal (v2.9.1 a v2.9.5)
**Fecha:** 2026-09-03
**Módulo:** Gestión de Talento Humano / Registro de Personal

**1. Diagnóstico del Problema:**
- Los catálogos maestros de selectores (.c-cat) no cargaban en el entorno local/producción, quedando en estado 'Cargando...'.
- La cascada de dependencias laborales no respetaba el orden institucional estricto: Tipo de Personal -> Dependencia -> Cargos / Códigos RAC o Rangos Obrero.
- Al seleccionar situación laboral no se desplegaba su descripción normativa oficial.
- Teléfonos de habitación/oficina y datos médicos imponían validaciones bloqueantes.
- El elemento Nivel / Modalidad era un input de texto libre en lugar de un selector clasificado.
- El cursor de los selectores mostraba el ícono de prohibición (🚫) por colisión de especificidad con .form-input:read-only.
- El botón Cuadratura y el campo Especialidad Imparte presentaban colapso dimensional en la grilla responsive.

**2. Soluciones Técnicas Aplicadas:**
- Se implementó un cargador resiliente 'Zero-Cost' (localStorage -> Firestore -> Respaldo en memoria con los 147 cargos docentes, 14 administrativos y 24 rangos obreros).
- Se programó la cascada laboral estricta en el orden establecido, gestionando la visibilidad del selector de Rangos de Obrero y la sincronización con Códigos RAC.
- Se configuró la reactividad en tiempo real de 'Situación Laboral' contra el mapa de las 22 descripciones legales e institucionales.
- Se convirtió 'Nivel / Modalidad' en un selector agrupado (optgroup) que contiene Niveles Educativos y Modalidades.
- Se eliminaron las restricciones rígidas en teléfonos y datos médicos, habilitando prefijos opcionales.
- Se corrigió la regla CSS en style.css restringiendo :read-only a campos de texto y forzando cursor: pointer !important en los selectores.
- Se reestructuró la grilla para que 'Especialidad Imparte' y 'Cuadratura' ocupen celdas contiguas con alineación horizontal milimétrica (42px).

**3. Archivos Modificados:**
- frontend/src/personalWizard.js
- frontend/src/style.css
- frontend/index.html
- frontend/package.json

### Hito: Validación Simétrica de Empleado (Guardar / Actualizar) y Diagnóstico de Reglas de Seguridad (v2.10.2)
**Fecha:** 2026-09-03
**Módulo:** Registro y Actualización de Personal / Seguridad Firestore

**1. Diagnóstico del Problema:**
- El guardado y la actualización de empleados carecían de una validación exhaustiva de campos requeridos, permitiendo envíos con solo cédula y nombres.
- Existía disparidad potencial entre el flujo de creación y el flujo de edición.
- En el formulario de registro de usuario director (plaadmin), la consulta del código DEA fallaba con "El código DEA no existe" debido al bloqueo de permisos de Firestore al no haber sesión iniciada (request.auth == null).

**2. Soluciones Técnicas Aplicadas:**
- Se implementó la función `validarFormularioPersonal()` integrada simétricamente en `guardarPersonalInline()`, ejecutándose con el mismo rigor tanto para nuevos empleados como para empleados en edición.
- Se respetó la lista oficial de campos no requeridos: Teléfono Habitación, Teléfono Oficina, Tipo de Enfermedad, Medicamento y Observaciones.
- Se programó la validación dinámica de dependencias condicionales (Rango de Obrero para Nacional/Obrero, Nivel/Modalidad y Especialidad para Atiende Matrícula = SÍ).
- Se incorporó resaltado visual inmediato (borde rojo), enfoque automático y desplazamiento suave (scrollIntoView) al primer campo faltante, junto con notificaciones Toast descriptivas.
- Se documentó la arquitectura de reglas por departamentos en Firestore para permitir la lectura pública de planteles sin comprometer datos confidenciales.

**3. Archivos Modificados:**
- frontend/src/personalWizard.js
- frontend/package.json
- frontend/index.html

### Hito: Lista Extensa de Instrucción y Reglas Condicionales de Horas por Tipo de Personal (v2.10.6)
**Fecha:** 2026-09-03
**Módulo:** Personal Wizard / Formulario y Validación

**1. Diagnóstico y Requerimientos:**
- El selector de nivel de instrucción con solo 3 opciones resultaba escueto; se requería la jerarquía completa de 8 niveles académicos.
- En modo edición, los registros antiguos con 'SUPERIOR' no cargaban si el catálogo difería.
- El campo 'Ubicación Administrativa' debía ser completamente opcional.
- Las Horas Académicas deben ser requeridas únicamente para personal DOCENTE.
- Las Horas Administrativas deben ser requeridas únicamente para personal ADMINISTRATIVO y OBRERO.

**2. Soluciones Técnicas Aplicadas:**
- Se implementó `LISTA_EXTENSA_INSTRUCCION` fija con los 8 niveles oficiales: SIN INSTRUCCION, BASICA, PRIMARIA, BACHILLER, TECNICO MEDIO, TSU, UNIVERSITARIO, POSTGRADO.
- Se implementó `setSelectSmart()` para tolerancia y normalización automática de términos (ej. SUPERIOR -> UNIVERSITARIO, FEMENINO -> FEM).
- Se retiró `wp-ubicacion-administrativa` de los campos requeridos en `validarFormularioPersonal()`.
- Se integró la lógica condicional en `validarFormularioPersonal()` para exigir Horas Académicas solo si tipo === 'DOCENTE', y Horas Administrativas solo si tipo === 'ADMINISTRATIVO' o tipo === 'OBRERO'.

**3. Archivos Modificados:**
- frontend/src/personalWizard.js
- frontend/index.html
- frontend/package.json

### Hito: Limpieza del Buscador y Desplazamiento Inteligente Diferenciado (v2.10.10)
**Fecha:** 2026-09-03
**Módulo:** Personal Wizard / Usabilidad y Experiencia de Usuario (UX)

**1. Diagnóstico y Requerimientos:**
- El campo de búsqueda (#buscador-personal) conservaba filtros residuales al actualizar un registro, impidiendo visualizar la plantilla completa.
- Al guardar o actualizar, la vista permanecía estática al final de la página o colisionaba contra el borde del header fijo (sticky navbar).
- Se identificó la necesidad de bifurcar el flujo de navegación post-persistencia:
  * Al ACTUALIZAR (edición): El operador desea verificar la tabla de funcionarios registrados.
  * Al GUARDAR (nuevo registro): El operador registra empleados en lote y requiere permanecer en el formulario para el siguiente ingreso.

**2. Soluciones Técnicas Aplicadas:**
- Limpieza Reactiva del Buscador: Al invocar `guardarPersonalInline` en modo edición o `limpiarFormularioPersonal`, se restablece el input de búsqueda a cadena vacía y se despacha el evento sintético `input` para re-renderizar todas las filas de la tabla.
- Calibración de Header Offset: Se implementó un desplazamiento programático con `window.scrollTo` aplicando una compensación de 95px (75px de header sticky + 20px de respiro visual). Además, se añadió `scroll-margin-top: 95px;` a los contenedores `#seccion-personal-existente` y `#seccion-registro-personal`.
- Desplazamiento Condicional y Foco Dinámico:
  * Si `isEditing === true`: Desplaza la vista a `#seccion-personal-existente` y asigna el foco al buscador (#buscador-personal).
  * Si `isEditing === false`: Desplaza la vista a `#seccion-registro-personal` y asigna el foco al campo inicial de Cédula (#wp-cedula).

**3. Archivos Modificados:**
- frontend/src/personalWizard.js
- frontend/index.html
- frontend/package.json

### Hito: Estudio de Viabilidad y Arquitectura del Módulo de Cuadratura (Básica y Media) e Informe Ejecutivo Institucional (.DOCX)
**Fecha:** 2026-09-04
**Módulo:** Planificación y Cuadratura / Auditoría de Talento Humano

**1. Diagnóstico y Requerimientos:**
- Se evaluó la factibilidad técnica y administrativa de determinar el personal requerido frente a excedentes a tres niveles territoriales (Plantel, Municipio y Estado) antes de iniciar la construcción del módulo de Cuadratura.
- Subsistema de Básica (Inicial y Primaria): Evaluación de la relación entre la Matrícula institucional y las vacantes declaradas bajo la 'Fórmula 20/30'.
- Subsistema de Media (General 3**** y Técnica 4****): Evaluación de la relación entre la cantidad de secciones por año multiplicadas por las horas de la Malla Curricular oficial frente a las horas académicas del personal docente.
- Requerimiento de entrega: Generación de un informe ejecutivo formal en formato Word (.docx) redactado en lenguaje administrativo claro y libre de formulaciones matemáticas abstractas (LaTeX / fórmulas crudas).

**2. Soluciones y Conclusiones Arquitectónicas:**
- Subsistema de Básica (La Fórmula 20/30 Institucional):
  * Factor 20 (Docentes): 20 estudiantes por docente regular de aula.
  * Atención Dual en Inicial: Se formalizó el requerimiento de 2 docentes por cada 20 niños en Maternal/Preescolar (titular y auxiliar/acompañamiento), activado al marcar 'Atiende Matrícula = SI' y seleccionar 'INICIAL'.
  * Aulas Unitarias / Multigrado: Se contempló el tratamiento de 'Sección Única' para planteles rurales remotos con baja matrícula integrada de 1° a 6° grado a cargo de un único docente.
  * Factor 30 (Soporte): 30 estudiantes de matrícula global por cada cargo de personal Administrativo u Obrero, permitiendo auditar la sobrepoblación o déficit de personal de secretaría y mantenimiento.
- Subsistema de Media (Malla Curricular y Carga Horaria de Nómina):
  * Anclaje Presupuestario: Se vinculó formalmente el campo 'Horas Académicas' (#wp-horas-academicas) con el recibo de pago oficial del docente y el nivel que atiende (Media General, Media Técnica o Mixto).
  * Demanda Curricular: Las horas requeridas se calculan dinámicamente multiplicando las secciones declaradas por la carga horaria semanal de cada asignatura según el catálogo de planes de estudio (31059, 31060 y planes técnicos amparados en Gaceta Oficial 42.739).
  * Balanza Horaria y Control RAC: Identificación de horas huérfanas por materia (Déficit) y detección de 'Horas por Reprogramar' (horas cobradas en recibo sin sección asignada en aula), erradicando las horas fantasma.
- Consolidación Territorial y Optimización Zero-Cost (Firebase Spark):
  * Se diseñó la persistencia mediante acumuladores desnormalizados (Plantel -> Municipio -> Estado) para garantizar consultas ultrarrápidas sin saturar la cuota gratuita de 50.000 lecturas diarias de Firestore.
- Documentación y Exportación Formal:
  * Se programó el script generador y se emitió el archivo físico 'INFORME_VIABILIDAD_CUADRATURA_SGH.docx' con tipografía y diseño ejecutivo de alto impacto.

**3. Archivos Involucrados:**
- INFORME_VIABILIDAD_CUADRATURA_SGH.docx
- bitacora.md

**Actualización Normativa Complementaria (Media - Administrativos y Obreros):**
- Se incorporó la aclaratoria institucional de que en el subsistema de EDUCACIÓN MEDIA (Media General y Media Técnica) TAMBIÉN APLICA LA REGLA DE 30 ESTUDIANTES POR ADMINISTRATIVO/OBRERO.
- Por ende, el cálculo de Cuadratura en los liceos audita de forma dual:
  * Docentes: Mediante Horas de Malla Curricular frente a Horas Académicas de nómina (#wp-horas-academicas).
  * Personal de Soporte (Administrativos y Obreros): Mediante la división de la Matrícula total del liceo entre 30.
- El informe ejecutivo formal (.docx) fue actualizado con esta sección específica y sus ejemplos prácticos.

### Hito: Recuperación de Contraseñas, Ocultamiento Preventivo de Cuadratura y Viabilidad de Descarga de Nómina Completa en Excel (v2.11.0 - v2.11.2)
**Fecha:** 2026-09-14
**Módulo:** Autenticación / Registro de Personal / Exportación de Datos

**1. Diagnóstico y Requerimientos:**
- Módulo de Recuperación de Contraseñas: Incorporar mecanismo seguro para que los directores y usuarios del sistema puedan restablecer sus credenciales vía correo institucional sin depender de intervención manual del administrador.
- UX de Retorno a Login: Posterior al envío exitoso del enlace de restablecimiento, habilitar enlace directo "Volver al inicio de sesión" y redirección automática tras 5 segundos.
- Control de Cuadratura: Atender la directriz institucional de invisibilizar temporalmente el botón de Cuadratura en el formulario de Registro de Personal y en los paneles de control.
- Viabilidad de Descarga de Nómina en Excel (.xlsx): Evaluar la factibilidad de exportar a Excel la nómina completa del plantel incluyendo la totalidad de campos (desde Cédula de Identidad hasta Centro de Votación, UBCH y Circuito Comunal).

**2. Soluciones Implementadas y Conclusiones:**
- Recuperación de Contraseña con Firebase Authentication:
  * Se implementó el modal accesible de recuperación con integración nativa a `sendPasswordResetEmail` de Firebase Auth.
  * Se programó la validación estricta de correo electrónico institucional y mensajes claros de estado.
  * Se agregó botón/enlace explícito de retorno inmediato al Login y temporizador automático de 5 segundos con limpieza de memoria.
- Ocultamiento de Cuadratura (v2.11.2):
  * En `personalWizard.js` (`toggleMatriculaUI`), al seleccionar 'Atiende Matrícula = SÍ' se mantienen visibles los campos de Nivel/Modalidad y Especialidad, pero el contenedor del botón de cuadratura (`container-btn-cuadratura`) permanece con `display: none`.
  * En `index.html`, se reforzó con `style="display: none !important;"` tanto en el contenedor como en la tarjeta informativa.
- Estudio de Viabilidad para Descarga Completa en Excel (.xlsx):
  * Factibilidad: 100% Viable y a Costo Cero ($0).
  * Como el expediente completo de cada trabajador ya reside en la memoria del navegador al abrir el plantel (`cargos_personal`), no se requieren lecturas adicionales a Firestore.
  * La exportación abarcará la totalidad de las 8 categorías del formulario (más de 40 campos: Identificación, Localización, Formación Académica, Cargo y Horas, Situación Laboral, Bienestar Social y Participación Comunitaria/Centro de Votación).

**3. Archivos Involucrados:**
- frontend/src/main.js
- frontend/src/personalWizard.js
- frontend/index.html
- frontend/package.json
- bitacora.md

### Hito: Implementación de Botón y Exportación Completa de Nómina a Excel (.xlsx) (v2.11.3)
**Fecha:** 2026-09-14
**Módulo:** Personal / Exportación a Excel (.xlsx)

**1. Requerimiento Institucional:**
- Incorporar un botón visible y estilizado para descargar la nómina del personal del plantel directamente en formato Excel (.xlsx).
- La descarga debe incluir absolutamente todos los campos del expediente de cada empleado registrado en el plantel, desde la Cédula de Identidad hasta el Centro de Votación.

**2. Solución Implementada:**
- Integración de Librería Especializada "xlsx" (SheetJS):
  * Se instaló la dependencia en el frontend asegurando compatibilidad total y compilación limpia con Vite.
- Botón en Interfaz con Diseño Institucional:
  * Ubicado en la cabecera de la sección "Personal Registrado en el Plantel" (#seccion-personal-existente), adyacente a la barra de búsqueda en tiempo real.
  * Diseñado con paleta verde institucional de Excel (#107c41), icono SVG de hoja de cálculo y microinteracciones de hover y relieve.
- Cobertura Exhaustiva de Campos (55 Columnas Exportadas):
  1. Identificación y Datos Personales: N°, Nacionalidad, Cédula, Cédula Completa, Primer Apellido, Segundo Apellido, Primer Nombre, Segundo Nombre, Apellidos y Nombres, Género, Fecha de Nacimiento, Edad, Estado Civil, Lugar de Nacimiento.
  2. Ubicación y Contacto: Teléfono Habitación, Teléfono Celular, Teléfono Oficina, Correo Electrónico, Dirección de Habitación.
  3. Formación Académica: Nivel de Instrucción, Profesión / Título.
  4. Ubicación Administrativa y Cargo: Código Plantel (DEA), Ubicación Administrativa, Dependencia, Tipo de Personal, Subcategoría, Cargo, Código RAC, Condición, Fecha de Ingreso, Años de Antigüedad, Turnos que Atiende.
  5. Carga Horaria y Pedagógica: Horas Académicas, Horas Administrativas, Total Horas, Atiende Matrícula, Nivel / Modalidad, Especialidad que Imparte.
  6. Situación Laboral: Situación Laboral, Descripción Situación, Observaciones.
  7. Dotación y Bienestar Social: Talla Camisa, Talla Pantalón, Talla Zapato, Actividad Deportiva, Actividad Cultural, Tipo de Vivienda, Condición Vivienda, Tipo Material Vivienda, Tipo de Enfermedad, Medicamento, Discapacidad.
  8. Organización Comunitaria y Electoral: UBCH, Circuito Comunal, Centro de Votación.
- Arquitectura Costo Cero (Zero-Cost Spark):
  * La exportación consume los datos ya presentes en la memoria de la sesión activa (window._personalPlantelData), sin generar ninguna lectura adicional ni recargo de cuota en Firestore.
  * Ajuste dinámico de ancho de columnas y nomenclatura estandarizada de archivo: Nomina_Personal_[CODIGO_DEA]_[FECHA].xlsx.

### Hito: Optimización de Esquema, Corrección de Descarga Múltiple y Alineación Visual de Nómina Excel (v2.11.4 - v2.11.7)
**Fecha:** 2026-09-14
**Módulo:** Personal / Exportación a Excel (.xlsx) / Interfaz de Usuario (UI)

**1. Requerimientos Institucionales y Observaciones:**
- Depuración de Columnas Redundantes en Excel: Eliminar campos duplicados que sobrecargaban la lectura de la nómina (Cédula Completa, Primer Apellido, Segundo Apellido, Primer Nombre, Segundo Nombre, Total Horas, Descripción Situación).
- Incorporación de Metadatos del Plantel Educativo:
  * Tras "Profesión / Título": Denominación, Nombre Nominal y Nuevo Epónimo.
  * Tras "Código Plantel (DEA)": Cód. Dependencia, Cód. Estadístico, Dependencia, Niveles-Modalidades, Turno(s), Ubicación Geográfica.
- Corrección de Descargas Múltiples Simultáneas: Se detectó que un solo clic en el botón generaba entre 3 y 4 descargas idénticas concurrentes por acumulación de eventos.
- Rediseño y Alineación de Interfaz:
  * El botón verde de exportación se extendía ocupando todo el ancho de la cabecera.
  * Se requirió redimensionarlo a un tamaño compacto y situarlo en disposición horizontal contigua ("lado a lado") con el buscador de personal.
  * Nivelar con precisión milimétrica la altura y margen vertical para que coincida exactamente con el input de búsqueda.

**2. Solución Técnica Implementada:**
- Reestructuración del Esquema de Columnas (`personalWizard.js`):
  * Se extrajeron los 7 campos prescindibles y se inyectaron los 9 campos institucionales procedentes de la configuración global del plantel cargada en memoria.
- Mecanismo Antirrebote y Desacoplamiento de Eventos (`personalWizard.js`):
  * Se removió la vinculación reiterativa de `addEventListener` dentro de `mostrarFormularioPersonal()`.
  * Se implementó cerrojo transaccional en memoria (`window._isExportingExcel`) para garantizar que ante cualquier interacción se ejecute una única exportación a la vez.
- Perfeccionamiento Estético y Alineación CSS (`styles.css` & `index.html`):
  * Se forzó `width: auto !important;`, `white-space: nowrap;` y altura uniforme de `38px` en `.btn-excel-export`.
  * Se neutralizó el margen residual heredado por los inputs del formulario (`margin: 0 !important;` en `.search-wrapper` y `.search-input`), logrando una alineación horizontal y vertical perfecta con el botón.
  * Se organizó el contenedor flex con `gap: 10px; flex-wrap: nowrap;` para una distribución compacta y profesional.
- Cero Costo de Infraestructura (Spark Tier):
  * Toda la extracción de datos y metadatos se ejecuta directamente sobre el estado de la sesión activa en el navegador, preservando el consumo de cuotas de lectura en Firestore en 0.

**3. Archivos Involucrados:**
- webapp/src/personalWizard.js
- webapp/styles.css
- webapp/index.html
- webapp/package.json
- bitacora.md

---

### Hito: Modularización y Redimensión de Tarjetas de Estadísticas (v2.11.8)
**Fecha:** 2026-09-15  
**Módulo:** Panel Administrativo / Métricas y Estadísticas (Rol `munadmin` y Administradores)

**1. Requerimiento:**
- Reducir el tamaño de las tarjetas de métricas (Planteles Activos, Personal Registrado, Usuarios del Sistema) que se mostraban excesivamente grandes.
- Trasladar los estilos desde los atributos inline de `index.html` hacia la hoja de estilos centralizada `styles.css` con comentarios explicativos claros para permitir al usuario calibrar y ajustar las dimensiones a su preferencia.

**2. Solución Técnica Implementada:**
- Desacoplamiento de Estilos a `webapp/styles.css`:
  * Se creó la sección `/* 11. TARJETAS DE ESTADÍSTICAS */` con clases especializadas: `.stats-grid`, `.stat-card`, `.stat-card-icon`, `.stat-card-title`, `.stat-card-number` y `.stat-card-desc`.
  * Se redujo el padding de las tarjetas de `30px` a `16px 20px`, el ícono de `3rem` a `1.8rem`, el número principal de `3.5rem` a `2.2rem` y el ancho mínimo de `300px` a `200px`.
  * Se agregaron comentarios directos señalando cada propiedad modificable para el ajuste fino de tamaños.
- Actualización de `webapp/index.html`:
  * Se eliminaron los estilos inline pesados del contenedor `#admin-tab-estadisticas`, asignando la jerarquía de clases CSS modular.
- Incremento SemVer a **v2.11.8** en `package.json` e `index.html` en cumplimiento de la Regla de Oro 10.

---

### Hito: Calibración Fina de Tarjetas de Estadísticas, Protocolo de Respaldo Textual `conversaciones.md` y Gobernanza Git (v2.11.9)
**Fecha:** 2026-09-16  
**Módulo:** Interfaz de Usuario (UI) / Calibración de Métricas / Gobernanza de Memoria y Protocolos

**1. Requerimiento:**
- Ajuste y reducción del ancho de las tarjetas estadísticas a `160px` para una presentación visual armónica y compacta en el rol `munadmin`.
- Blindaje definitivo ante olvidos de contexto entre sesiones creando el archivo `conversaciones.md` en la raíz del proyecto para alojar todas las intervenciones íntegras y textuales sin omisiones.
- Actualización de la Skill 5 en `SKILL_sgh_firebase.md` para formalizar que cada confirmación de satisfacción ("satisfecho") activa la sincronización obligatoria en `bitacora.md`, `conversaciones.md`, SemVer y subida a GitHub (`git push`).

**2. Solución Técnica Implementada:**
- Calibración CSS (`webapp/styles.css`):
  * Se configuró `grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));` en la clase `.stats-grid` de la sección 11, garantizando distribución horizontal óptima en pantallas medianas y de escritorio.
- Implementación de `conversaciones.md`:
  * Creación del archivo raíz con el historial cronológico completo de la sesión.
- Actualización de Reglas Institucionales (`SKILL_sgh_firebase.md`):
  * Se agregaron las Reglas 5 y 6 a la Skill 5 (`Gestor de Memoria, Bitácora y Registro de Conversaciones`), consolidando el protocolo de respaldo y subida automática a Git.
- Incremento SemVer a **v2.11.9** en `webapp/package.json`.

**3. Archivos Involucrados:**
- `webapp/styles.css`
- `webapp/package.json`
- `conversaciones.md`
- `.agents/skills/webapp-expert/SKILL_sgh_firebase.md`
- `bitacora.md`

---

### Hito: Filtro Estricto de Planteles por Municipio y Seguridad Territorial para rol munadmin (v2.11.10)
**Fecha:** 2026-09-16  
**Módulo:** Gestor de BD / Planteles / Control de Acceso RBAC y Zero-Cost

**1. Requerimiento:**
- En el apartado Gestor de BD -> Planteles, el usuario con rol `munadmin` (Coordinador Municipal) únicamente debe visualizar y gestionar los planteles pertenecientes a su municipio asignado, corrigiendo la anomalía donde se cargaban la totalidad de planteles del Estado.
- Prevenir que el `munadmin` pueda alterar o registrar planteles asignándolos a municipios ajenos a su jurisdicción.

**2. Solución Técnica Implementada:**
- Consulta Optimizada en Firestore (`webapp/src/admin.js` - `loadPlanteles`):
  * Detección dinámica de la jerarquía municipal del usuario (`userData.jerarquia.municipio`).
  * Aplicación de filtro directo `query(collection(db, "planteles"), where("municipio", "==", userMun))`, minimizando las lecturas en Firestore y preservando la cuota diaria del plan Spark.
- Doble Validación y Adaptabilidad en UI (`renderPlantelesList`):
  * Filtrado estricto en memoria para tolerancia ante variaciones de formato o tildes.
  * Personalización contextual del placeholder de búsqueda y mensajes de estado vacío por municipio.
- Blindaje de Integridad Territorial (`openPlantelModal` y `formPlantel` submit):
  * El campo Municipio se autocompleta y bloquea en modo solo lectura (`readOnly`) para el `munadmin`, forzando además que la carga útil persista inmutablemente su municipio oficial.
- Incremento SemVer a **v2.11.10** en `webapp/package.json`.

**3. Archivos Involucrados:**
- `webapp/src/admin.js`
- `webapp/package.json`
- `bitacora.md`
- `conversaciones.md`
 
---
 
### Hito: Integración de Selectores Maestros Institucionales y Campos Complementarios en Modal de Planteles (v2.11.11)
**Fecha:** 2026-09-16  
**Módulo:** Gestor de BD / Planteles / Modal de Edición y Creación / Catálogos Maestros

**1. Requerimiento:**
- Incorporar al modal de creación y edición de planteles los selectores oficiales alimentados desde los catálogos de `sgh_maestro`:
  * Ubicación Geográfica (URBANO, RURAL).
  * Nivel Educativo (los 10 niveles maestros oficiales).
  * Modalidad (ADULTO, ESPECIAL, Regular/Ninguna).
  * Turno (convertir el input libre previo a un selector con los 5 turnos oficiales: MAÑANA, TARDE, DOBLE TURNO, NOCTURNO, SABATINO).
- Incorporar los nuevos campos de captura de datos:
  * Metros cuadrados (con soporte para valores decimales `step="0.01"`).
  * Observaciones (área de texto multilínea institucional).

**2. Solución Técnica Implementada:**
- Estructuración de Interfaz (`webapp/index.html`):
  * Reorganización en grid de 2 columnas dentro de `#form-plantel`.
  * Creación de `<select id="p-ubicacion">`, `<select id="p-nivel">`, `<select id="p-modalidad">` y conversión de `#p-turno` en `<select>`.
  * Adición de `<input type="number" step="0.01" id="p-metros-cuadrados">` y `<textarea id="p-observaciones">`.
- Lógica de Carga, Hidratación y Persistencia (`webapp/src/admin.js`):
  * Función `poblarSelectoresPlantel(catData)`: Lee dinámicamente los catálogos desde `sistema/catalogos_maestros`, `sgh_catalogos` en `localStorage` o el respaldo maestro institucional.
  * Función `asegurarOpcionEnSelect(selectElem, valor)`: Protege la integridad histórica de datos al editar planteles con valores preexistentes.
  * Extensión del submit listener de `formPlantel` para mapear y persistir `ubicacion-geografica`, `ubicacion`, `nivel`, `modalidad`, `turno-plantel`, `turno`, `metros2` y `observaciones` en la colección `planteles` de Firestore.
- Incremento SemVer a **v2.11.11** en `webapp/package.json`.

**3. Archivos Involucrados:**
- `webapp/index.html`
- `webapp/src/admin.js`
- `webapp/package.json`
- `bitacora.md`
- `conversaciones.md`

### Hito: Selección de Planes de Estudio en Modal de Planteles y Persistencia en Firestore (v2.11.12)
**Fecha:** 2026-09-16  
**Módulo:** Gestor de BD / Planteles / Planes de Estudio Institucionales

**1. Requerimiento:**
- Permitir la asignación interactiva de los planes de estudio autorizados que imparte cada plantel en el modal de creación y edición.
- Ubicar la sección inmediatamente después del campo "Observaciones", desplegando todos los planes de estudio existentes en el catálogo con su código, mención/especialidad y una casilla de verificación (`checkbox`).
- Al marcar o desmarcar casillas y guardar el formulario, actualizar la estructura `planes-estudio` del plantel en Firestore tal como lo gestionaba el sistema original.

**2. Solución Técnica Implementada:**
- Interfaz Gráfica (`webapp/index.html`):
  * Inserción de `#plantel-planes-container` debajo de "Observaciones" con scroll suave (`max-height: 200px`), cuadrícula adaptable y badge contador reactivo (`#p-planes-counter`).
  * Expansión del ancho del modal (`max-width: 700px`) para una óptima lectura de los planes.
  * Desacoplamiento total de opciones fijas en HTML para selectores, ahora poblados 100% en tiempo de ejecución.
- Lógica de Catálogo y Persistencia (`webapp/src/admin.js`):
  * Definición de `obtenerPlanesEstudioCatalogo()` y diccionario de respaldo institucional `PLANES_ESTUDIO_FALLBACK` (29 planes oficiales de Inicial, Primaria, Media General y Escuelas Técnicas).
  * Función `poblarCheckboxesPlanes(planesActivos)`: Genera dinámicamente las tarjetas de planes y marca las que corresponden al plantel en edición.
  * Extensión del submit listener de `formPlantel`: Recolecta los planes seleccionados `{ especialidad, mencion }` y los persiste en Firestore bajo el campo `planes-estudio`.
- Incremento SemVer a **v2.11.12** en `webapp/package.json`.

**3. Archivos Involucrados:**
- `webapp/index.html`
- `webapp/src/admin.js`
- `webapp/package.json`
- `bitacora.md`
- `conversaciones.md`

---

### Hito: Saneamiento de Claves en Firestore y Control de Scroll en Modal de Planteles (v2.11.13)
**Fecha:** 2026-09-16  
**Módulo:** Gestor de BD / Planteles / Modal de Edición / Experiencia de Usuario (UX)

**1. Requerimiento:**
- Eliminar la duplicidad de información en Firestore al editar planteles (`planes_estudio`, `ubicacion`, `turno`), asegurando el almacenamiento exclusivo en los nombres de campo oficiales con guion medio (`planes-estudio`, `ubicacion-geografica`, `turno-plantel`) y saneando documentos previos mediante `deleteField()`.
- Al hacer clic en "Guardar Plantel", ubicar de inmediato el modal en el principio (tope superior) para una interacción agradable y despejada.
- Garantizar que al reabrir la edición de cualquier plantel (o crear uno nuevo), la ventana del modal aparezca siempre al inicio y no en la parte inferior donde se encontraba el botón guardar.

**2. Solución Técnica Implementada:**
- Saneamiento y Canonicidad en Firestore (`webapp/src/admin.js`):
  * Se removieron las claves con guion bajo del objeto de persistencia.
  * Se configuró `deleteField()` para `planes_estudio`, `ubicacion` y `turno` al actualizar registros en modo edición.
  * Para los planes de Educación Inicial (20000) y Primaria (21000), se preserva la estructura canónica sin mención ni especialidad.
- Control de Scroll en Modal (`webapp/src/admin.js`):
  * Desplazamiento suave inmediato hacia el tope superior (`scrollTop = 0` y `scrollTo({ top: 0, behavior: 'smooth' })`) al hacer clic en "Guardar Plantel" en el evento `submit`.
  * Función estandarizada `cerrarModalPlantel()` que oculta la ventana y restablece a cero el scroll del fondo `#modal-plantel`, la tarjeta `.lock-card` y el listado `#plantel-planes-container`.
  * En `openPlantelModal()`, reseteo síncrono y multinivel (`requestAnimationFrame` + timeouts) para asegurar que el modal se renderice en el principio superior independientemente de eventos previos.
- Incremento SemVer a **v2.11.13** en `webapp/package.json`.

**3. Archivos Involucrados:**
- `webapp/src/admin.js`
- `webapp/package.json`
- `bitacora.md`
- `conversaciones.md`

---

### Hito: Delimitación de Menú y Métricas Municipales para rol munadmin (v2.11.15)
**Fecha:** 2026-09-16  
**Módulo:** Panel Administrativo / Control de Acceso (RBAC) / Métricas Territoriales / UI

**1. Requerimientos:**
- Delimitar el entorno del Coordinador Municipal (`munadmin`) para mostrar exclusivamente sus módulos de competencia:
  * Métricas Globales contextualizadas a su municipio ("Métricas Municipales - [MUNICIPIO]").
  * Validación de Usuarios (Directores `plaadmin` de su municipio).
  * Gestor de BD conteniendo única y exclusivamente la gestión de `Planteles` de su municipio.
- Ocultar del menú lateral las opciones fuera de su alcance institucional (Despliegue y los 10 catálogos maestros globales de planes de estudio, dependencias, modalidades, etc.).
- Personalizar el encabezado con el distintivo de avatar `CM` y el nombre con indicación de su municipio.

**2. Solución Técnica Implementada:**
- Control y Gobernanza de Interfaz (`webapp/src/admin.js` & `webapp/index.html`):
  * Se asignaron identificadores clave (`#btn-sidebar-estadisticas`, `#btn-sidebar-validacion`, `#btn-sidebar-planteles`, `#admin-stats-title`, `#admin-stats-desc`, `#admin-user-avatar`).
  * Función `configurarInterfazPorRol()`: Oculta dinámicamente los botones de catálogos y Despliegue ante rol `munadmin`.
  * Contextualización automática en tiempo real de títulos: Encabezado personalizado "Métricas Municipales - [MUNICIPIO]" con descripción territorial.
  * Los contadores de métricas (Planteles, Personal y Usuarios) consultan exclusivamente los registros asociados al municipio asignado.
  * Se blindó el enrutamiento de pestañas para rechazar cambios hacia módulos no autorizados.
- Incremento SemVer a **v2.11.15** en `webapp/package.json`.

**3. Archivos Involucrados:**
- `webapp/index.html`
- `webapp/src/admin.js`
- `webapp/package.json`
- `bitacora.md`
- `conversaciones.md`

---

### Hito: Descarga de Nómina Municipal en Excel Ordenada por Código de Plantel (v2.11.16)
**Fecha:** 2026-09-16  
**Módulo:** Panel Administrativo / Reportes Territoriales / Exportación Excel / Rol munadmin

**1. Requerimientos:**
- Permitir al Coordinador Municipal (`munadmin`) descargar la nómina consolidada de todo el personal activo adscrito a los planteles de su municipio.
- La nómina debe estar estrictamente ordenada de forma ascendente por el Código de Plantel (Código DEA).
- Ubicar la opción de acceso en el menú lateral desplegable bajo la ruta: **Gestor de BD -> Planteles**.
- Disponer adicionalmente de un botón de descarga en la cabecera de la pestaña de Planteles.
- Exportar el archivo en formato Excel (`.xlsx`) con las 55 columnas institucionales oficiales completas (datos personales, académicos, laborales, pedagógicos, socioeconómicos y territoriales), enriquecidos con la información de los planteles correspondientes.

**2. Solución Técnica Implementada:**
- Integración en Interfaz (`webapp/index.html`):
  * Se añadió `<button id="btn-sidebar-descargar-nomina-mun">` en el acordeón `Gestor de BD`, colocado exactamente debajo de `#btn-sidebar-planteles`.
  * Se añadió `<button id="btn-descargar-nomina-mun">` en la barra superior de `#admin-tab-planteles` junto a `#btn-nuevo-plantel`.
  * Se actualizaron las etiquetas de versión a `v2.11.16`.
- Lógica de Extracción, Enriquecimiento y Generación (`webapp/src/admin.js`):
  * Importación de `XLSX` (`xlsx`) y `showToast`, `showAlert` desde `uiUtils.js`.
  * En `configurarInterfazPorRol()`: Se mantuvo visible el nuevo botón del sidebar para el rol `munadmin`.
  * Función `exportarNominaMunicipalExcel()`:
    1. Detección del municipio del usuario activo (`userData.jerarquia.municipio` o `userData.municipio`).
    2. Consulta en Firestore con filtro indexado `where('municipio', '==', userMun)` sobre la colección `cargos_personal` (respetando las cuotas Spark Zero-Cost).
    3. Consolidación de metadatos de los planteles del municipio (Denominación, Nombre Nominal, Epónimo, Dependencia, Niveles, Turnos, Ubicación).
    4. Ordenamiento ascendente de los registros por `codigo-plantel` (Código DEA) y secundariamente por nombres.
    5. Mapeo exhaustivo de las 55 columnas oficiales.
    6. Generación de libro Excel con ajuste dinámico de anchos de columna y descarga del archivo `Nomina_Personal_Municipio_[MUNICIPIO]_[FECHA].xlsx`.
  * Control de concurrencia (`window._isExportingExcelMun`) para evitar descargas múltiples accidentales.
- Incremento SemVer a **v2.11.16** en `webapp/package.json`.

**3. Archivos Involucrados:**
- `webapp/index.html`
- `webapp/src/admin.js`
- `webapp/package.json`
- `bitacora.md`
- `conversaciones.md`

---

### Hito: Sistema de Llavero de Competencias Zonales y Selector Territorial de Nóminas (v2.11.17)
**Fecha:** 2026-09-16  
**Módulo:** Panel Administrativo / Gobernanza de Roles / Competencias Zonales / Llavero de Permisos / Exportación Territorial

**1. Requerimientos:**
- Permitir la asignación granular y personalizada de módulos del panel administrativo para los distintos funcionarios con rol Zonal (`zonadmin`) del CDCE / Zona Educativa Mérida.
- Cada funcionario zonal posee competencias específicas (ej. supervisión de planteles, validación de usuarios o estadísticas), por lo que el menú lateral debe adaptarse estrictamente a sus competencias asignadas sin exponer módulos no autorizados.
- Administrar estos permisos de manera sencilla mediante casillas de verificación (checks) tipo "Llavero" desde la vista de Validación de Usuarios.
- Proveer selección del municipio al descargar nóminas en formato Excel para roles zonales y superadmin que no tienen un municipio predeterminado fijo.

**2. Solución Técnica Implementada:**
- Sistema de Llavero de Competencias Modulares (`webapp/index.html` & `webapp/src/admin.js`):
  * Se diseñó el modal `#modal-competencias-zonal` con casillas de verificación para 7 módulos:
    1. 📊 Métricas y Estadísticas Globales (`estadisticas`)
    2. 👥 Validación de Usuarios (`validacion`)
    3. 🏫 Gestor de Planteles (`planteles`)
    4. 📥 Descarga de Nóminas en Excel (`nomina`)
    5. 🎓 Planes de Estudio (`planes`)
    6. 🏢 Catálogos y Listas Maestras (`listas`)
    7. 🚀 Despliegue Técnico y Mantenimiento (`despliegue`)
  * Se agregaron botones rápidos de "Marcar Todos" y "Desmarcar Todos".
  * Se incorporó el botón institucional `🔑 Competencias` en la lista de Validación de Usuarios para filas con rol `zonadmin`, así como una etiqueta visual con el conteo de módulos autorizados.
  * Persistencia segura en Firestore (`usuarios/{uid}.permisos`) usando `safeUpdateDoc`.
- Gobernanza Dinámica del Menú Lateral (Sidebar):
  * `configurarInterfazPorRol()`: Oculta en tiempo real los botones del menú no asignados.
  * Si el grupo Gestor de BD no tiene sub-módulos permitidos, oculta el acordeón por completo.
  * Activación inteligente de la primera pestaña permitida (evita pantallas vacías si el usuario no tiene acceso a métricas).
  * Blindaje ante eventos de clic en el sidebar para impedir la navegación a pestañas no autorizadas.
  * Auto-actualización de sesión en caliente: si el usuario editado es el de la sesión activa, el sidebar se reconfigura de inmediato sin requerir re-inicio de sesión.
- Selector Territorial para Descarga de Nómina (`#modal-seleccionar-municipio-nomina`):
  * Permite a los usuarios zonales y superadministradores seleccionar entre los 23 municipios del estado Mérida antes de generar el archivo Excel con las 55 columnas oficiales ordenado por código DEA.
- Incremento SemVer a **v2.11.17** en `webapp/package.json` e `index.html`.

**3. Archivos Involucrados:**
- `webapp/index.html`
- `webapp/src/admin.js`
- `webapp/package.json`
- `bitacora.md`
- `conversaciones.md`

---

### Hito: Discriminación Granular de Catálogos Maestros en Competencias Zonales (v2.11.18)
**Fecha:** 2026-09-16  
**Módulo:** Panel Administrativo / Gobernanza de Roles / Llavero de Competencias / Catálogos Maestros Discriminados

**1. Requerimientos:**
- Desglosar y discriminar individualmente la opción general de "Catálogos y Listas Maestras" en el modal de competencias zonales (`#modal-competencias-zonal`).
- Permitir la autorización o restricción independiente de cada uno de los catálogos institucionales solicitados:
  * 🏢 Gestionar Dependencias (`cat_dependencia`)
  * 🧩 Gestionar Modalidades (`cat_modalidades`)
  * 📚 Gestionar Niveles Educativos (`cat_niveles_educativos`)
  * 📍 Gestionar Municipios (`cat_municipios`)
  * 💼 Gestionar Situación Laboral (`cat_situacion_laboral`)
  * 📜 Gestionar Nivel de Instrucción (`cat_instruccion`)
  * 🏠 Gestionar Tipo y Condición de Vivienda (`cat_vivienda`)
  * 💍 Gestionar Estado Civil (`cat_estado_civil`)
- Adaptar la visibilidad de los botones del submenú en el acordeón `Gestor de BD` para mostrar única y exclusivamente los catálogos autorizados a cada coordinador zonal.
- Proteger la navegación del panel ante intentos de acceso a catálogos no asignados.
- Si el usuario zonal solo tiene permisos para determinados catálogos y no para métricas o planteles, activar automáticamente el primer catálogo autorizado al iniciar sesión.

**2. Solución Técnica Implementada:**
- Actualización de Interfaz (`webapp/index.html`):
  * Se sustituyó la casilla única de listas maestras por una tarjeta visual estructurada con 8 casillas de verificación individuales, con títulos institucionales claros y descripciones de competencia.
  * Compatibilidad total con los botones "Marcar Todos" y "Desmarcar Todos".
- Lógica de Control y Persistencia (`webapp/src/admin.js`):
  * `openCompetenciasModal()`: Carga el estado de cada casilla leyendo las claves `cat_*` con fallback retrocompatible hacia `permisos.listas`.
  * `btnGuardarCompetencias`: Persiste individualmente los booleanos de cada catálogo y mantiene la bandera general `listas: boolean` para interoperabilidad histórica.
  * `configurarInterfazPorRol()`: Evalúa el atributo `data-lista` de cada botón del sidebar contra la competencia respectiva del usuario zonal. Oculta o muestra cada catálogo con precisión milimétrica.
  * Fallback de navegación: Si el usuario no tiene acceso a pestañas principales, activa el primer catálogo permitido y abre automáticamente el acordeón Gestor de BD.
  * Guardia en clics del sidebar: Bloquea intentos de navegación a catálogos sin permiso.
  * Tabla de Usuarios: Actualizado el contador visual de competencias autorizadas.
- Incremento SemVer a **v2.11.18** en `webapp/package.json`.

**3. Archivos Involucrados:**
- `webapp/index.html`
- `webapp/src/admin.js`
- `webapp/package.json`
- `bitacora.md`
- `conversaciones.md`

---

### Hito: Selector Inteligente de Nómina por Nuevo Epónimo / Consolidado Estatal y Columnas Territoriales (v2.11.19)
**Fecha:** 2026-09-16  
**Módulo:** Exportación Excel / Reportes Institucionales / multi-rol (superadmin, zonadmin, munadmin, pladmin)

**1. Requerimientos:**
- Enriquecer la estructura del archivo Excel (.xlsx) de personal inyectando las columnas territoriales **Estado**, **Municipio** y **Parroquia** ubicadas exactamente entre las columnas `Profesión / Título` y `Denominación`.
- Agregar la opción **TODOS** (Consolidado Estatal) en el selector de municipios para los roles `superadmin` y `zonadmin`, permitiendo descargar la nómina consolidada de los 23 municipios del estado Mérida ordenada por municipio y código DEA.
- Habilitar el modal selector para el rol `munadmin`, mostrando una lista de opciones ordenadas por el **Nuevo Epónimo** de los planteles de su municipio, más la opción de **TODOS LOS PLANTELES** para descargar la nómina municipal completa.

**2. Solución Técnica Implementada:**
- Modificación del Mapeo de Columnas (`webapp/src/personalWizard.js` & `webapp/src/admin.js`):
  * Se insertaron las columnas `'Estado'`, `'Municipio'` y `'Parroquia'` entre `'Profesión / Título'` y `'Denominación'`.
  * Total de 58 columnas oficiales con ajuste dinámico de celdas y anchos en el libro Excel.
- Rediseño Dinámico del Modal Selector (`webapp/index.html` & `webapp/src/admin.js`):
  * Función `abrirModalSeleccionarNomina()`:
    - Para `munadmin`: contextualiza título y descripción con su municipio y carga en el selector la opción de "TODOS LOS PLANTELES" más cada institución educativa listada por su **Nuevo Epónimo** y código DEA.
    - Para `zonadmin` y `superadmin`: carga la opción destacada `⭐ TODOS LOS MUNICIPIOS (CONSOLIDADO ESTATAL)` junto a los 23 municipios del estado Mérida.
  * Motor `ejecutarExportacionNominaExcel()`:
    - Soporte para consulta consolidada estatal con ordenamiento primario por Municipio, secundario por Código DEA y terciario por Apellidos y Nombres.
    - Soporte para consulta por plantel específico para coordinadores municipales.
    - Generación de nombres de archivo acordes (`Nomina_Personal_Consolidado_Estadal_MERIDA_[FECHA].xlsx`, `Nomina_Personal_Municipio_[MUNICIPIO]_[FECHA].xlsx`, `Nomina_Personal_[EPONIMO]_[DEA]_[FECHA].xlsx`).
- Incremento SemVer a **v2.11.19** en `webapp/package.json`.

**3. Archivos Involucrados:**
- `webapp/index.html`
- `webapp/src/admin.js`
- `webapp/src/personalWizard.js`
- `webapp/package.json`
- `bitacora.md`
- `conversaciones.md`

---
### Hito: Saneamiento de Nóminas Excel y Eliminación de Registros en Blanco (v2.11.20)
**Fecha:** 2026-09-21  
**Módulo:** Exportación Excel / Reportes Institucionales / multi-rol

**1. Requerimientos:**
- Evitar que los archivos Excel generados, especialmente en las descargas consolidadas (ej. "Todos los municipios" para zonadmin), incluyan "registros en blanco" o filas sin información vital.

**2. Solución Técnica Implementada:**
- Filtro Estricto de Datos (webapp/src/admin.js y webapp/src/personalWizard.js):
  * Se implementó un filtro en la extracción de documentos de cargos_personal que evalúa dinámicamente si el registro carece de Cédula de Identidad Y de Nombres/Apellidos.
  * Aquellos registros huérfanos o vacíos (evaluados mediante !!(ced || nom)) son descartados en memoria antes de la iteración de mapeo, garantizando que el Excel final solo contenga funcionarios reales.
- Gobernanza de Repositorio:
  * Se sincronizó correctamente esta actualización (v2.11.20) con el repositorio remoto tras una desconexión temporal de la sesión anterior.
- Incremento SemVer a **v2.11.20** en webapp/package.json e index.html.

**3. Archivos Involucrados:**
- webapp/src/admin.js
- webapp/src/personalWizard.js
- webapp/index.html
- webapp/package.json
- itacora.md
- conversaciones.md

---

### Hito: Saneamiento de Exportación Excel y Soporte de Llaves Heredadas (v2.11.21)
**Fecha:** 2026-09-21  
**Módulo:** Exportación Excel / Reportes Institucionales

**1. Requerimientos:**
- El usuario reportó que el Excel seguía exportando "registros vacíos" a pesar del filtro implementado en v2.11.20, y que la Aspiradora Inteligente (Mantenimiento de BD) indicaba que no había basura en la base de datos.
- Se determinó que los registros no estaban realmente vacíos en Firestore, sino que provenían de una importación heredada que utilizaba llaves en mayúsculas (ej. CEDULA, NOMBRES, APELLIDOS Y NOMBRES).
- La función generadora del Excel solo estaba leyendo llaves minúsculas (cedula-identidad, nombre-apellido), provocando que las celdas quedaran en blanco en el reporte descargado.

**2. Solución Técnica Implementada:**
- Actualización de Mapeo Excel (webapp/src/admin.js y webapp/src/personalWizard.js):
  * Se agregó robustez en la extracción de datos al momento de generar el archivo .xlsx.
  * La variable cedulaNum ahora soporta llaves mayúsculas de importaciones antiguas.
  * La variable nombreCompleto ahora unifica la lectura de múltiples llaves heredadas.
- Con este ajuste, los 1420 registros que se mostraban "vacíos" ahora exponen correctamente su información real, evitando su eliminación accidental.
- Incremento SemVer a **v2.11.21** en webapp/package.json e index.html.

**3. Archivos Involucrados:**
- webapp/src/admin.js
- webapp/src/personalWizard.js
- webapp/index.html
- webapp/package.json
- bitacora.md
- conversaciones.md

---

### Hito: Prevención de Pérdida de Datos y Parche de Mapeo (v2.11.22)
**Fecha:** 2026-09-21  
**Módulo:** Exportación Excel / Mantenimiento de BD

**1. Requerimientos:**
- El usuario reportó que, tras la actualización v2.11.21, los nombres seguían apareciendo en blanco en el Excel exportado, por lo que solicitó borrarlos definitivamente de la base de datos pensando que eran basura.
- Al utilizar la herramienta "Analizar Registro Sospechoso", se descubrió que los registros sí contenían nombres, pero almacenados bajo una nueva llave heredada no contemplada: "NOMBRE Y APELLIDO".

**2. Solución Técnica Implementada:**
- Actualización Crítica de Mapeo (webapp/src/admin.js y webapp/src/personalWizard.js):
  * Se inyectó la validación explícita para extraer emp['NOMBRE Y APELLIDO'] en las funciones de filtro y de generación de Excel.
- Esta intervención rápida salvó 1420 registros válidos de ser eliminados manualmente por el administrador, garantizando la integridad de la base de datos.
- Incremento SemVer a **v2.11.22** en webapp/package.json e index.html.

**3. Archivos Involucrados:**
- webapp/src/admin.js
- webapp/src/personalWizard.js
- webapp/index.html
- webapp/package.json
- bitacora.md
- conversaciones.md

---

### Hito: Mapeo Masivo de Llaves Heredadas (Legacy Upper-Case Mapping) (v2.11.23)
**Fecha:** 2026-09-21  
**Módulo:** Exportación Excel / Reportes Institucionales

**1. Requerimientos:**
- El usuario cuestionó por qué solo se arregló la cédula y el nombre para los primeros 1420 registros, mientras que el resto de las columnas (Género, Fecha de Nacimiento, Talla de Camisa, etc.) seguían en blanco. Y exigió que se solucionara de una vez por todas para no tener que reportar campo por campo.
- Además, preguntó por qué a partir de la fila 1421 todos los datos sí salían perfectos en el Excel sin tener que arreglar nada.

**2. Solución Técnica Implementada:**
- Se procedió a actualizar exhaustivamente el mapeo de los 58 campos del Excel en webapp/src/admin.js y webapp/src/personalWizard.js.
- Se inyectó la cláusula de respaldo (|| emp['LLAVE EN MAYÚSCULA']) para TODOS los campos institucionales identificados en el JSON extraído. Ejemplo: 'Género': emp['genero'] || emp['GENERO'] || ''.
- Con esto, los 1420 registros provenientes de la importación legacy antigua (que usaba llaves en mayúsculas) ahora son interpretados perfectamente por el generador de Excel, al igual que los registros modernos (fila 1421+) que ya usaban las llaves nativas en minúsculas.
- Incremento SemVer a **v2.11.23**.

**3. Archivos Involucrados:**
- webapp/src/admin.js
- webapp/src/personalWizard.js
- webapp/index.html
- webapp/package.json
- bitacora.md
- conversaciones.md

---

### Hito: Implementación del Escudo de Memoria (Zero-Cost Shield) (v2.11.24)
**Fecha:** 2026-09-21  
**Módulo:** Exportación Excel, Aspiradora Inteligente y Análisis de Datos (Optimización de Firebase)

**1. Requerimientos:**
- El usuario reportó que las métricas principales (Planteles Activos, Personal Registrado, Usuarios) estaban en cero, y que las ediciones de los catálogos "parecían no guardarse" (Modo Fantasma), pero al mismo tiempo seguía pudiendo descargar la nómina masiva en Excel infinitamente.
- Se identificó que esto es el comportamiento nativo de Firebase al agotar la cuota (429 Quota Exceeded): El Web SDK sirve la nómina masiva desde el IndexedDB local de forma transparente, pero bloquea las consultas getCountFromServer y rechaza las mutaciones (updateDoc), dejando el sistema parcialmente funcional pero desconectado del backend.
- Riesgo crítico reportado por el usuario: Los Zonadmins podrían generar cambios pensando que se guardaron, perdiendo información, o descargar el consolidado repetidas veces quemando la cuota diaria en minutos.

**2. Solución Técnica Implementada:**
- Se implementó el patrón de **Escudo de Memoria (Bóveda de Caché)** en dmin.js.
- Se creó la variable global window._cacheExportPersonal para almacenar la matriz de datos de Firestore mapeada en memoria RAM por sesión.
- Las funciones ejecutarExportacionNominaExcel, tnLimpiarBdVacios (Aspiradora) y tnAnalizarMuestra fueron refactorizadas para interceptar la llamada y buscar los datos en window._cacheExportPersonal['TODOS'] (o por municipio) antes de ejecutar getDocs.
- Si los datos existen en la memoria (porque ya se descargaron una vez en la sesión), las descargas subsecuentes consumen **0 lecturas de cuota**.
- Se implementó lógica dinámica: si la Aspiradora elimina registros, la caché se invalida (delete window._cacheExportPersonal['TODOS']) para forzar una nueva lectura limpia.
- Incremento SemVer a **v2.11.24**.

**3. Archivos Involucrados:**
- webapp/src/admin.js
- webapp/index.html
- webapp/package.json
- bitacora.md
- conversaciones.md

---

### Ajuste Menor: Filtro de Auto-Exclusión en Validación de Usuarios (v2.11.25)
**Fecha:** 2026-09-21  
**Módulo:** Validación de Usuarios (admin.js)

**1. Requerimientos:**
- El usuario reportó que el rol zonadmin podía verse a sí mismo en la lista de Validación de Usuarios, lo que permitía auto-eliminarse accidentalmente. Mencionó que munadmin no tenía este problema debido al filtro de jurisdicción (que solo muestra roles plaadmin).

**2. Solución Técnica Implementada:**
- Se inyectó una condición universal en la función loadUsuariosList de dmin.js: if (u.uid === userData.uid) return;.
- Esto garantiza que ningún administrador, sin importar su nivel jerárquico, se vea a sí mismo en el panel de validación de usuarios.
- Incremento SemVer a **v2.11.25**.

**3. Archivos Involucrados:**
- webapp/src/admin.js
- webapp/index.html
- webapp/package.json
- bitacora.md
- conversaciones.md

---


### Hito 27: Reestructuraci�n de la Interfaz UI de Despliegue y Aspiradora (Z-Index y DOM)
**Fecha:** 2026-09-21  
**M�dulo:** Interfaz Principal (index.html) y Permisos (admin.js)

**1. Requerimientos:**
- El usuario report� que el panel lateral (sidebar) aparec�a detr�s de la vista de "Control de Despliegue Global".
- Tambi�n report� que "Mantenimiento de Base de Datos" deb�a tener su propia pesta�a en la barra lateral en lugar de estar contenida dentro de Despliegue.
- Posteriormente, indic� que ambas pesta�as parec�an "tarjetas" modales y no se integraban visualmente al nivel de los dem�s apartados (fuera del main principal).

**2. Soluci�n T�cnica Implementada:**
- Se extrajo el contenido de "Mantenimiento de Base de Datos" hacia su propia etiqueta <div id="admin-tab-aspiradora">, creando un bot�n lateral dedicado.
- En dmin.js, se inyect� la l�gica de visibilidad de los botones tn-sidebar-despliegue y tn-sidebar-aspiradora condicionada al rol de superadministrador.
- **Correcci�n Estructural Cr�tica (El DOM roto):** Se detect� mediante depuraci�n manual y 
ode.js que el contenedor principal <main id="admin-main"> sufr�a un cierre prematuro debido a la presencia de un </div> adicional en la l�nea 1537 (inmediatamente despu�s de cat-vista-grid).
- Este cierre prematuro empujaba forzosamente los apartados dmin-tab-despliegue y dmin-tab-aspiradora fuera del flujo del <main>, despoj�ndolos de m�rgenes y paddings.
- Se elimin� el </div> intruso, reubicando ambas vistas dentro del <main>, y se eliminaron las clases .glass-panel y paddings residuales para garantizar homogeneidad con el estilo de dmin-tab-estadisticas.

**3. Archivos Involucrados:**
- webapp/index.html
- webapp/src/admin.js
- webapp/package.json
- bitacora.md
- conversaciones.md

### v2.11.27 - Ajuste de Motor de Estad�sticas y Validaciones Offline-First (21 de Septiembre de 2026)

1. **Refactorizaci�n de Panel Munadmin:** Se implement� el panel extendido para el Coordinador Municipal (Discriminaci�n de Personal, Situaci�n Laboral, Matr�cula y Jubilables).
2. **Tolerancia a Fallos de Cuota (Offline-First):** Se inyect� la funci�n `safeGetCount` para atrapar excepciones de 'Quota Exceeded' de Firebase (Plan Spark) y mostrar visualmente la etiqueta 'En mantenimiento' sin romper la interfaz.
3. **Cach� H�brido:** Las tablas inferiores aprovechan `getDocs` con fallback a la cach� persistente (IndexedDB) de Firebase para procesar datos sin incurrir en lecturas al servidor si la cuota fue excedida, comprobando la eficacia de la arquitectura Zero-Cost.
4. **Correcci�n Visual de Matr�cula:** Se sustituy� la presentaci�n de n�meros simples en el panel de Estatus de Matr�cula por una lista escroleable donde se muestran los Ep�nimos de los planteles Cargados (??) y Pendientes (??).
5. **Correcci�n de L�gica Falsa-Positiva:** Se modific� la validaci�n de estado de carga de matr�cula. Anteriormente se verificaba la variable transaccional `p.datos_completados`, la cual pod�a arrojar verdaderos en planteles con matr�cula vac�a por clicks accidentales. Ahora, la validaci�n escanea matem�ticamente la propiedad interna (`total-gen > 0 || total-vac-gen > 0`), eliminando discrepancias con los planteles vac�os (Ej: Amable Antonio Rangel).


### v2.12.0 - Panel de M�tricas Nivel Estadal (ZonAdmin) (21 de Septiembre de 2026)

1. **Activaci�n de Panel Extendido Estadal:** Se redise�� el panel inferior de estad�sticas extendidas para activarse en cuentas con jerarqu�a `zonadmin`, `admin` o `superadmin`. 
2. **Lectura Completa y Agrupaci�n Din�mica:** En lugar de buscar planteles o n�mina por un solo municipio, el c�digo detecta el contexto `isEstadal`, trayendo la data integral y aplicando algoritmos de agrupaci�n din�mica por Municipio en memoria (Zero-Cost sobre cach� en reads subsecuentes).
3. **Redise�o Estatus de Matr�cula (Sem�foro Zonal):** La lista de escuelas pas� a ser un consolidador de carga por Municipio, indicando la cantidad de planteles Cargados y Pendientes en la jurisdicci�n bajo un esquema visual de sem�foro (Verde, Amarillo, Rojo).
4. **Refactorizaci�n Tabla Jubilables:** Se adapt� la renderizaci�n para mostrar el total consolidado de posibles jubilados por Municipio en la vista Zonal, preservando la vista por DEA (c�digo de plantel) en la vista Municipal.


### v2.12.1 - Indicadores de Carga Visual (Spinners) y Descargas Concurrentes (21 de Septiembre de 2026)

**1. Requerimientos:**
- El usuario reportó latencia perceptible durante la carga de las estadísticas extendidas: *Discriminación de Personal*, *Estatus de Matrícula*, *Situación Laboral* y *Personal por Jubilarse (Próximo Año)*.
- Solicitó la incorporación de spinners de carga para mejorar la retroalimentación visual (UX) y evitar que los paneles permanezcan estáticos en 0 o con textos planos mientras se procesan los datos.

**2. Solución Técnica y Decisiones Arquitectónicas (Zero-Cost Optimization):**
- **Paralelismo de Consultas Firestore:** Anteriormente, las descargas de las colecciones planteles y cargos_personal se ejecutaban de forma secuencial (wait encadenado). Se optimizó mediante Promise.all([pPlanteles, pCargos]), ejecutando ambas consultas concurrentemente en los servidores de Google. Esto redujo el tiempo total de transferencia a la mitad manteniendo exactamente el mismo consumo de cuota Spark.
- **Spinners y Estados de Carga Modulares:**
  - En styles.css se incorporaron las clases .panel-card-spinner (anillo circular azul con rotación fluida mediante @keyframes spin) y .panel-card-loading (animación de pulso continuo con tipografía muted).
  - En index.html se crearon contenedores desacoplados de carga (stat-disc-loading, stat-mat-loading) y de contenido (stat-disc-content, stat-mat-content) para Discriminación de Personal y Estatus de Matrícula.
  - En Situación Laboral y Jubilables se inyectaron directamente los spinners animados dentro de #stat-situacion-laboral y #tbody-jubilables al inicializar la consulta.
- **Manejo Dinámico de Transiciones:** Al activarse loadEstadisticas(), cada tarjeta se resetea a su estado de carga; en cuanto finaliza el cálculo de cada bloque, su respectivo spinner se oculta de forma atómica y se devela el contenido calculado (display: flex / tabla).
- **Tolerancia a Bloqueos de Cuota:** En caso de interrupción de red o saturación de cuota Spark, los spinners son reemplazados limpiamente por advertencias no intrusivas en rojo (*"En mantenimiento"*), evitando que el usuario quede esperando indefinidamente.
- **Control SemVer:** Incremento de versión a **v2.12.1** en package.json e index.html.

**3. Archivos Involucrados:**
- webapp/src/admin.js
- webapp/index.html
- webapp/styles.css
- webapp/package.json
- itacora.md
- conversaciones.md

---
### v2.12.2 - Corrección de Codificación UTF-8 / Mojibake y Responsividad Móvil (22 de Septiembre de 2026)

**1. Requerimientos:**
- Limpiar caracteres corruptos (mojibake) en modales y alertas de `admin.js`.
- Mejorar la visualización en dispositivos móviles de las tarjetas de estadísticas.

**2. Solución Técnica y Decisiones Arquitectónicas:**
- Se sanearon más de 233 secuencias de caracteres corruptos y emojis mal codificados en `admin.js`, sustituyéndolos por secuencias de escape Unicode puras (`\uD83D\uDD34`, `\u2705`, etc.) para garantizar portabilidad en cualquier sistema operativo.
- Se ajustaron los estilos CSS de las tarjetas de métricas para un apilamiento fluido y legible en pantallas móviles.
- **Control SemVer:** Incremento de versión a **v2.12.2**.

**3. Archivos Involucrados:**
- `webapp/src/admin.js`
- `webapp/styles.css`
- `webapp/package.json`
- `webapp/index.html`

---

### v2.12.3 - Notificación de Registro con Alerta de Carpeta Spam (22 de Septiembre de 2026)

**1. Requerimientos:**
- El usuario solicitó alertar a los nuevos usuarios al registrarse sobre revisar la carpeta de correo no deseado (spam) y coordinar con el responsable municipal.

**2. Solución Técnica y Decisiones Arquitectónicas:**
- Se enriqueció la notificación de éxito en `registro.js` / modal de registro, especificando que el correo de verificación puede llegar a la carpeta de spam y que deben comunicarse con el responsable municipal de Gestión Humana para la aprobación de su cuenta.
- **Control SemVer:** Incremento de versión a **v2.12.3**.

**3. Archivos Involucrados:**
- `webapp/src/registro.js`
- `webapp/package.json`
- `webapp/index.html`

---

### v2.12.4 - Nombres Oficiales de Roles Institucionales (22 de Septiembre de 2026)

**1. Requerimientos:**
- Adecuar las opciones del selector de roles en la pantalla de registro a los nombres institucionales oficiales del estado Mérida.

**2. Solución Técnica y Decisiones Arquitectónicas:**
- Se actualizaron las etiquetas del selector a: `Responsable SGH ZONA`, `Responsable SGH Municipal` y `Director de plantel`, preservando las claves internas del sistema (`zonadmin`, `munadmin`, `plaadmin`).
- **Control SemVer:** Incremento de versión a **v2.12.4**.

**3. Archivos Involucrados:**
- `webapp/index.html`
- `webapp/package.json`

---

### v2.12.5 - Selectores en Cascada Municipio/Parroquia y Filtro en Planteles (22 de Septiembre de 2026)

**1. Requerimientos:**
- Mantener la integridad de los datos geográficos en el modal "Nuevo Plantel", implementando selectores desplegables en cascada para Municipio y Parroquia basados en la división político-territorial oficial.
- Restringir la selección de municipio para el rol `munadmin` a su propio municipio.
- Añadir filtro por parroquia y columna de parroquia en la tabla de planteles.

**2. Solución Técnica y Decisiones Arquitectónicas:**
- **Módulo Geográfico Autónomo (`geografia.js`):** Se implementó la estructura de los 23 municipios del estado Mérida y sus respectivas parroquias oficiales, con funciones de normalización de cadenas.
- **Selectores Dinámicos:** En el modal de plantel, al seleccionar el municipio se pueblan instantáneamente las parroquias correspondientes. Para `munadmin`, el municipio se preselecciona y bloquea (`disabled`).
- **Filtrado Avanzado:** Se agregó el selector `#filtro-parroquia-plantel`, la columna de visualización en la tabla de instituciones y la búsqueda textual por parroquia.
- **Control SemVer:** Incremento de versión a **v2.12.5**.

**3. Archivos Involucrados:**
- `webapp/src/geografia.js` [NUEVO]
- `webapp/src/admin.js`
- `webapp/index.html`
- `webapp/package.json`

---

### v2.13.0 - Arquitectura de Ficha Resumen Precomputada y Blindaje Zero-Cost en Estadísticas (22 de Septiembre de 2026)

**1. Requerimientos:**
- Resolver el agotamiento recurrente de la cuota diaria de lecturas de Firebase Spark (límite de 50.000 lecturas/día). El usuario reportó bloqueo del sistema ("Quota Exceeded") tras abrir la sesión como superusuario.
- Mantener el principio irrestricto de **Zero-Cost** (Plan gratuito de Firebase sin incurrir en costos ni interrupciones de servicio).
- Los cálculos deben basarse en la nómina más reciente descargada por el usuario desde el sistema (`Nomina_Personal_Consolidado_Estadal_MERIDA_2026-09-21 (5).xlsx`) y en el catálogo institucional `bd_sgh.json`.

**2. Diagnóstico del Problema:**
- En la función `loadEstadisticas()` de `admin.js`, cada apertura del panel de administración o recarga de página ejecutaba:
  - `getDocs(collection(db, 'cargos_personal'))` escaneando 23.288 documentos.
  - `getDocs(collection(db, 'planteles'))` escaneando 1.159 documentos.
- Total por visita: **24.447 lecturas**. Tan solo 2 visitas o recargas en el día consumían ~49.000 lecturas, provocando el bloqueo inmediato por 24 horas del proyecto en Google Cloud.

**3. Solución Técnica y Decisiones Arquitectónicas (Pre-computed Aggregation Pattern):**
- **Motor de Agregación Local (`generar_resumen_estadisticas.mjs`):**
  - Script autónomo en Node.js que procesa directamente en la máquina local la nómina oficial descargada (`Nomina_Personal_Consolidado_Estadal_MERIDA_2026-09-21 (5).xlsx`, 23.288 registros) y el archivo `bd_sgh.json` (1.221 planteles en 23 municipios).
  - Tiempo de ejecución: **10 segundos**.
  - Consumo de cuota Firestore: **CERO (0) lecturas**.
  - Genera el consolidado estructurado `webapp/public/resumen_estadisticas.json` (137 KB), que contiene los totales globales y la desagregación exacta para cada uno de los 23 municipios:
    - **Total Personal:** 23.288 (14.955 Docentes, 1.444 Administrativos, 6.889 Obreros).
    - **Situaciones Laborales:** Distribución de 22 categorías (`ACTIVO`: 19.992, `EN PROCESO DE JUBILACIÓN`: 592, `SINCERACIÓN DE NÓMINA`: 589, etc.).
    - **Personal por Jubilarse:** Algoritmo corregido con soporte para fechas `D/M/YYYY` y años de antigüedad $ge 25$, detectando 1.741 trabajadores en proyección de jubilación distribuidos por municipio.
    - **Planteles Educativos:** 1.221 planteles mapeados por municipio y parroquia.
- **Refactorización de `loadEstadisticas()` en `webapp/src/admin.js`:**
  - Se eliminaron definitivamente las consultas masivas `getDocs()` sobre colecciones enteras.
  - La pantalla ahora consulta el documento único consolidado `estadisticas/resumen_global` en Firestore (**1 sola lectura** en lugar de 24.447). Con este cambio, el sistema soporta hasta 50.000 aperturas del panel al día dentro de la capa gratuita.
  - **Escudo Salvavidas Resiliente (Zero-Cost Shield):** Si Firestore reporta cuota agotada o falta de conexión, la aplicación recurre de forma transparente a `fetch('/resumen_estadisticas.json')`. Las métricas se renderizan en 10 milisegundos y la interfaz jamás se bloquea ni muestra pantallas en blanco.
  - **Auto-Sincronización:** Cuando un usuario con rol `superadmin` abre la sesión, el cliente sincroniza automáticamente la Ficha Resumen hacia Firestore (1 sola escritura de 20.000 disponibles al día).
- **Control SemVer:** Incremento de versión MENOR a **v2.13.0** (mejora arquitectónica fundamental).
- **Despliegue:** Compilación de producción (`npm run build`) y despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

**4. Archivos Involucrados:**
- `webapp/generar_resumen_estadisticas.mjs` [NUEVO]
- `webapp/public/resumen_estadisticas.json` [NUEVO]
- `webapp/src/admin.js`
- `webapp/package.json`
- `webapp/index.html`
- `bitacora.md`
- `conversaciones.md`

---

### v2.13.1 - Títulos y Subtítulos Contextuales en Tarjetas Estadísticas (22 de Septiembre de 2026)

**1. Requerimientos:**
- Clarificar la tarjeta de "Planteles Activos" que mostraba el texto confuso "Basado en Directores Registrados", generando discordancia con el contador de usuarios.
- Adaptar dinámicamente las etiquetas según la jerarquía institucional (Municipal vs Estadal).

**2. Solución Técnica y Decisiones Arquitectónicas:**
- En `webapp/index.html` y `webapp/src/admin.js`, se implementaron IDs dedicados (`stat-planteles-title`, `stat-planteles-desc`, `stat-personal-desc`, `stat-usuarios-desc`) para inyectar textos adaptados al rol:
  - **MunAdmin:** "Planteles del Municipio" ("Total escuelas en el municipio"), "Personal Registrado" ("Nómina municipal activa"), "Usuarios del Sistema" ("Directores con cuenta de acceso").
  - **ZonAdmin / SuperAdmin:** "Planteles del Estado" ("Total escuelas del estado"), "Personal Registrado" ("Nómina estadal activa"), "Usuarios del Sistema" ("Cuentas de acceso activas").
- **Control SemVer:** Incremento a **v2.13.1**.

**3. Archivos Involucrados:**
- `webapp/index.html`
- `webapp/src/admin.js`
- `webapp/package.json`

---

### v2.13.2 - Sincronización Real del Contador de Usuarios y Eliminación de Fallback Estático (22 de Septiembre de 2026)

**1. Requerimientos:**
- El superadministrador detectó que la tarjeta "Usuarios del Sistema" mostraba 54 usuarios cuando en la tabla de validación solo residían 11 cuentas registradas.

**2. Diagnóstico y Solución Técnica:**
- **Diagnóstico:** En la función `loadEstadisticas()`, la llamada `getCountFromServer(qUsuarios)` arrojaba error de cuota diaria excedida de Firebase, cayendo en un bloque `catch` que contenía un valor de reserva estático residual (`54`).
- **Solución:**
  - Se eliminó definitivamente el valor quemado 54.
  - Se vinculó la tarjeta directamente a la memoria local (`usuariosLocales.length`) y se inyectó una actualización reactiva dentro del listener en tiempo real `onSnapshot` de la colección `usuarios`.
  - Ahora refleja con fidelidad matemática los 11 usuarios gestionados para el superadministrador y los 10 directores para el coordinador municipal de Santos Marquina.
- **Control SemVer:** Incremento a **v2.13.2**.

**3. Archivos Involucrados:**
- `webapp/src/admin.js`
- `webapp/package.json`
- `webapp/index.html`

---

### v2.13.3 - Tratamiento Resiliente y Sobrio para Métricas Pendientes ("En cálculo...") (22 de Septiembre de 2026)

**1. Requerimientos:**
- Ante la indisponibilidad de consultas en vivo por límite de cuota Spark en Firebase, evitar mostrar ceros fríos (ej. "0 Cargados" en matrícula) que induzcan a interpretaciones erróneas de inactividad de las instituciones.

**2. Solución Técnica y Decisiones Arquitectónicas:**
- En `renderStatValue()` y en el panel de Estatus de Matrícula, cuando un valor numérico dependa de sincronización de servidor y esté en 0 o pendiente, se sustituye por la etiqueta sobria y modesta: **"En cálculo..."**.
- En la lista de planteles de matrícula, se reemplazó el listado masivo de puntos rojos por una tarjeta informativa explicativa que aclara que el reporte de carga escolar se sincronizará al normalizarse las consultas con el servidor de base de datos.
- **Control SemVer:** Incremento a **v2.13.3**.

**3. Archivos Involucrados:**
- `webapp/src/admin.js`
- `webapp/index.html`
- `webapp/package.json`

---

### v2.13.4 - Corrección de Ámbito Léxico (TDZ) y Restauración Integral del Dashboard (22 de Septiembre de 2026)

**1. Requerimientos:**
- Resolver incidente reportado en v2.13.3 donde las tarjetas superiores permanecían en "En cálculo..." y el panel extendido inferior no se mostraba.

**2. Diagnóstico y Solución Técnica:**
- **Diagnóstico:** Al reorganizar las llamadas de inicio en `initAdminDashboard`, la invocación de `loadUsuariosList()` se ejecutaba antes de la declaración léxica de las variables `let usuariosLocales` y `let unsubscribeUsuarios`, generando un error de tiempo de ejecución (`ReferenceError` por Temporal Dead Zone) que detenía abruptamente la ejecución antes de invocar `loadEstadisticas()`.
- **Solución:** Se reubicaron las declaraciones de variables al inicio del bloque de inicialización, asegurando su disponibilidad antes de ejecutar los procesos asíncronos.
- **Resultado:** Restauración completa de todas las tarjetas con sus datos consolidados (Planteles: 1.221, Personal: 23.288, Usuarios: 11) y el panel extendido con todas sus gráficas y tablas.
- **Control SemVer:** Incremento a **v2.13.4**.

**3. Archivos Involucrados:**
- `webapp/src/admin.js`
- `webapp/package.json`
- `webapp/index.html`
- `bitacora.md`
- `conversaciones.md`

---

### v2.14.0 - Suite de Supervisión Institucional (Modo Supervisor y Ficha Rápida) (23 de Septiembre de 2026)

**1. Requerimientos:**
- Permitir a los usuarios municipales (`munadmin`), zonales (`zonadmin`) y `superadmin` supervisar el trabajo de los planteles educativos (`plaadmin`).
- Implementar y permitir la evaluación simultánea de dos modalidades:
  - Opción 1: Modo Supervisor (visión espejo en vivo con banner superior y botón de retorno al panel municipal).
  - Opción 2: Ficha Rápida / Expediente de Auditoría (modal emergente con tres pestañas: Institucional, Matrícula y Nómina).
- Respetar rigurosamente el principio Zero-Cost (0 lecturas adicionales a Firestore utilizando datos locales en memoria y caché de sesión).

**2. Solución Técnica y Arquitectura:**
- **Banner Modo Supervisor:** Implementación de `#banner-modo-supervision` fijo en el encabezado de `#lock-screen`, con identificación del plantel, código DEA y botón de retorno seguro al panel municipal (`window.salirSupervisionPlantel()`).
- **Seguridad y Solo Lectura:** Coacción visual y en el DOM que bloquea inputs de matrícula, oculta botones de guardado e inhabilita edición/eliminación de personal en modo supervisión.
- **Modal de Ficha Rápida:** Implementación de `#modal-ficha-auditoria` con navegación por pestañas: Ficha Institucional, Matrícula y Secciones, y Nómina de Personal.
- **Zero-Cost Shield:** Consultas alimentadas de `currentPlanteles` en memoria y caché temporal de auditoría (`_cacheSupervision` y `_cacheStaffSupervision`).
- **Control SemVer:** Incremento de versión MENOR a **v2.14.0**.

**3. Archivos Involucrados:**
- `webapp/index.html`
- `webapp/package.json`
- `webapp/styles.css`
- `webapp/src/admin.js`
- `webapp/src/main.js`
- `webapp/src/personalWizard.js`

---

### v2.14.1 - Optimización de Desglose de Matrícula y Navegación Bidireccional (23 de Septiembre de 2026)

**1. Requerimientos:**
- Corregir el desglose de matrícula en la Ficha de Auditoría para reflejar con exactitud los datos de varones, hembras, secciones y subtotales por cada grado en planteles que ya declararon matrícula.
- Incorporar navegación bidireccional desde el Modo Supervisor de vuelta hacia la Ficha de Auditoría.
- Consagrar la Opción 2 (Ficha Rápida) como puerta de entrada principal en la tabla de planteles municipales.

**2. Solución Técnica:**
- **Parser NoSQL Robusto:** Reescritura de `renderFilasMatriculaFicha` para leer e interpretar correctamente los mapas de grados (`1` al `6`), secciones (`A`, `B`, `U`) y géneros (`mas`, `fem`) tanto de Educación Básica/Primaria (`21000`), Inicial (`20000`) como de Media (`31011`, etc.).
- **Fila de Total Consolidado:** Inyección de fila de resumen al pie de la tabla con la sumatoria automática de secciones, varones, hembras y gran total escolar (ej. 104 estudiantes en la EB 21 de Noviembre).
- **Botón Volver a la Ficha:** Incorporación del botón `#btn-volver-a-ficha` en el banner de supervisión que cierra la pantalla completa y reabre de forma inmediata el expediente de auditoría del plantel supervisado.
- **Simplificación de la Tabla:** Enfoque prioritario en el botón `📋 Ficha` en la lista de planteles.
- **Control SemVer:** Incremento de versión PARCHE a **v2.14.1**.

**3. Archivos Involucrados:**
- `webapp/index.html`
- `webapp/package.json`
- `webapp/src/admin.js`
- `webapp/src/main.js`
- `bitacora.md`
- `conversaciones.md`

---

### v2.14.2 - Estatus de Matrícula en Vivo con Escudo de Memoria Zero-Cost y Filtros Interactivos (23 de Septiembre de 2026)

**1. Requerimientos:**
- Resolver la causa por la cual la tarjeta "Estatus de Matrícula" permanecía en estado "En cálculo..." al renovarse la cuota de Firebase.
- Implementar sincronización real para usuarios municipales (`munadmin`) sin poner en riesgo la cuota gratuita diaria de 50.000 lecturas de Firebase Spark, previendo municipios de alta densidad como Libertador (~190 planteles).
- Dotar al usuario de herramientas de filtrado rápido entre planteles cargados y pendientes para facilitar el seguimiento operativo, junto con un botón de sincronización manual.

**2. Solución Técnica y Arquitectura:**
- **Análisis de Causa Raíz:** Se determinó que el archivo maestro `resumen_estadisticas.json` / `estadisticas/resumen_global`, generado desde un respaldo previo de nómina, poseía `matricula.cargados = 0`, activando la cláusula de respaldo visual. En Firestore real, Santos Marquina ya cuenta con 5 planteles cargados y 13 pendientes.
- **Escudo de Memoria de Sesión (Zero-Cost Cache):** Creación de los módulos `obtenerPlantelesMunCache`, `guardarPlantelesMunCache` y `limpiarPlantelesMunCache` en `admin.js`. La consulta de planteles por municipio (`where("municipio", "==", mun)`) se ejecuta una sola vez al iniciar sesión y se almacena en memoria de aplicación y `sessionStorage`.
- **Unificación de Datos:** La misma colección en memoria alimenta simultáneamente la tarjeta de métricas de matrícula y la tabla administrativa de planteles (`currentPlanteles`), eliminando peticiones redundantes al servidor (0 lecturas adicionales al navegar o refrescar).
- **Filtros Interactivos en Cliente:** Inyección de pestañas dinámicas (`Todos`, `Pendientes` y `Cargados`) que permiten al coordinador municipal filtrar instantáneamente en pantalla las escuelas pendientes para su gestión operativa.
- **Botón de Sincronización Manual:** Inyección del botón `🔄 Sincronizar` en el encabezado de la tarjeta de matrícula con purga de caché bajo demanda.
- **Protección de Nivel Estadal:** Para Zonadmin y Superadmin se mantiene el esquema consolidado de 1 sola lectura (`estadisticas/resumen_global`), preservando el 97.5% de la cuota diaria libre.
- **Control SemVer:** Incremento de versión PARCHE a **v2.14.2**.

**3. Archivos Involucrados:**
- `webapp/package.json`
- `webapp/index.html`
- `webapp/src/admin.js`
- `bitacora.md`
- `conversaciones.md`

---

### v2.14.3 - Corrección de Inicialización de Planteles y Renderizado Incondicional en Pestañas (23 de Septiembre de 2026)

**1. Requerimientos:**
- Subsanar el bloqueo en la tabla de gestión de planteles que permanecía indefinidamente en el mensaje "Cargando planteles...".
- Garantizar que al hacer clic en la pestaña "Planteles", la tabla siempre dibuje las instituciones registradas de forma inmediata, aprovechando el escudo de memoria Zero-Cost.

**2. Solución Técnica y Arquitectura:**
- **Resolución de Zona Muerta Temporal (TDZ):** Se identificó que las variables de control y referencias DOM (`currentPlanteles`, `tbodyPlanteles`, `inpBuscarPlantel`, `modalPlantel`, `formPlantel`, `btnDescargarNominaMun`) estaban declaradas con `let` y `const` cientos de líneas después de donde se ejecutaba el enrutamiento inicial por rol (`configurarInterfazPorRol`). Se reubicaron al inicio inmediato de `initAdminDashboard`, eliminando excepciones silenciosas de referencia.
- **Disparador Incondicional de Pestaña:** Se actualizó el escuchador de eventos de pestañas en el sidebar para que, al seleccionar `admin-tab-planteles`, siempre invoque `loadPlanteles()`.
- **Renderizado Instantáneo desde Memoria/Caché:** Dentro de `loadPlanteles()`, se validó que si los planteles ya existen en la caché municipal (`obtenerPlantelesMunCache`) o en el arreglo `currentPlanteles`, se ejecuten de inmediato `poblarFiltroParroquiasTabla()` y `renderPlantelesList()`, renderizando la tabla en 0 ms con 0 lecturas a Firestore.
- **Control SemVer:** Incremento de versión PARCHE a **v2.14.3**.

**3. Archivos Involucrados:**
- `webapp/package.json`
- `webapp/index.html`
- `webapp/src/admin.js`
- `bitacora.md`
- `conversaciones.md`

---

### v2.14.4 - Reorganización y Centrado Horizontal de Tarjetas Maestras (23 de Septiembre de 2026)

**1. Requerimientos:**
- Reordenar las tarjetas de estadísticas principales en la vista del panel: Usuarios del Sistema en primera posición, seguido de Planteles del Municipio y Personal Registrado.
- Centrar horizontalmente el contenedor maestro de métricas (`div class="stats-grid"`) en la pantalla.

**2. Solución Técnica y Arquitectura:**
- **Reorganización Estructural del DOM:** Se actualizó `index.html` para posicionar la tarjeta de Usuarios (`#stat-usuarios`) como primer elemento de la cuadrícula, preservando los identificadores y clases dinámicas.
- **Centrado y Justificación CSS:** En `styles.css` se incorporaron las reglas `margin: 0 auto;` y `justify-content: center;` sobre la clase `.stats-grid`, con refuerzo de estilo en línea en `index.html`, logrando una disposición equilibrada y armónica tanto en monitores de alta resolución como en pantallas medianas y móviles.
- **Control SemVer:** Incremento de versión PARCHE a **v2.14.4**.

**3. Archivos Involucrados:**
- `webapp/package.json`
- `webapp/index.html`
- `webapp/styles.css`
- `bitacora.md`
- `conversaciones.md`

---

### v2.14.5 - Flexibilización y Reglas de Validación en Formulario de Planteles (23 de Septiembre de 2026)

**1. Requerimientos:**
- Establecer como opcionales los campos de Metros Cuadrados y Observaciones en el modal de planteles.
- Implementar validación condicional entre Nivel Educativo y Modalidad: si se selecciona uno de ellos, el otro no es requerido; solo se exige atención si ambos quedan vacíos.
- Eximir de la obligatoriedad de selección de planes de estudio a planteles con modalidad Especial o Adulto, manteniendo la obligatoriedad para planteles regulares.

**2. Solución Técnica y Arquitectura:**
- **Formulario e Interfaz (`index.html`):** Se eliminó el atributo nativo `required` del selector de nivel, añadiendo indicadores visuales claros `(o Modalidad *)`, `(o Nivel *)`, `(Opcional)` en Metros Cuadrados y Observaciones, y un contenedor de aviso contextual `#p-planes-info-msg`.
- **Lógica de Validación Dinámica (`admin.js`):** Se implementó la función `actualizarReglasNivelModalidadPlanes()`, sincronizada mediante escuchadores de eventos sobre los selectores de nivel y modalidad y activada al abrir el modal. En el evento `submit`, se valida que exista al menos Nivel o Modalidad, y se condiciona la exigencia de planes según la modalidad detectada (`ESPECIAL` o `ADULTO`).
- **Control SemVer y Despliegue:** Incremento de versión PARCHE a **v2.14.5**, compilación en Vite y despliegue en Firebase Hosting.

**3. Archivos Involucrados:**
- `webapp/package.json`
- `webapp/index.html`
- `webapp/src/admin.js`
- `bitacora.md`
- `conversaciones.md`

---


### v2.14.6 - Manejo Condicional de Matrícula y Mensaje de Orientación para Planteles sin Plan de Estudio (23 de Septiembre de 2026)

**1. Requerimientos:**
- Evitar que en los planteles sin planes de estudio asociados (como planteles de modalidades Especial o Adulto) se muestre el formulario de matrícula (`#contenedor-matricula`), secciones o botones de acción.
- Mostrar únicamente la tarjeta de datos de la institución y un aviso destacado con el mensaje: "Comuníquese con el responsable de Gestión Humana Municipal, para orientaciones".

**2. Solución Técnica y Arquitectura:**
- **Estructura HTML (`index.html`):** Se incorporó el contenedor institucional `#mensaje-sin-planes` inmediatamente después del bloque de datos del plantel con estilo de alerta informativa, y se asignó identificador `#contenedor-acciones-matricula` al bloque inferior de guardado.
- **Lógica de Visibilidad Dinámica (`main.js`):** En la función `mostrarCandado`, se reemplazó el fallback indiscriminado por una validación estricta de planes (`Object.keys(planes).length > 0`). Si no existen planes, se ocultan `#contenedor-matricula`, `#cont-secciones-detalle` y `#contenedor-acciones-matricula`, y se hace visible únicamente `#mensaje-sin-planes`. Si existen planes, se despliega la interfaz correspondiente con normalidad.
- **Control SemVer y Despliegue:** Incremento de versión PARCHE a **v2.14.6**, compilación con Vite y despliegue en Firebase Hosting.

**3. Archivos Involucrados:**
- `webapp/package.json`
- `webapp/index.html`
- `webapp/src/main.js`
- `bitacora.md`
- `conversaciones.md`

---

### v2.14.7 - Persistencia de Sesión por Pestaña y Sincronización Global de Versión (23 de Septiembre de 2026)

**1. Requerimientos:**
- Evitar que al presionar F5 o refrescar la página se solicite nuevamente iniciar sesión.
- Sincronizar los indicadores visuales del número de versión en todos los puntos de la interfaz (Login, Barra de navegación, Título de la pestaña y Panel Administrativo).

**2. Solución Técnica y Arquitectura:**
- **Persistencia en Firebase Auth (`firebase.js` y `main.js`):** Se configuró `browserSessionPersistence` para la instancia de autenticación primaria. Esto preserva el estado de sesión activo durante refrescos o navegación dentro de la misma pestaña, cerrándose únicamente al cerrar la pestaña o el navegador completo.
- **Sincronización Visual Global (`index.html`):** Se unificó el indicador de versión en la etiqueta `<title>`, en el encabezado de la tarjeta de Login, en la barra superior del Dashboard y en el header del Panel de Administración.
- **Control SemVer y Despliegue:** Incremento de versión PARCHE a **v2.14.7**, compilación en Vite y despliegue en Firebase Hosting.

**3. Archivos Involucrados:**
- `webapp/package.json`
- `webapp/index.html`
- `webapp/src/firebase.js`
- `webapp/src/main.js`
- `bitacora.md`
- `conversaciones.md`

---

### v2.14.8 - Soporte de Matrícula y Secciones por Grupos para Modalidad Especial y Estabilización DOM (23 de Septiembre de 2026)

**1. Requerimientos:**
- Permitir a los planteles de Modalidad Especial (que no poseen códigos de planes de estudio tradicionales) registrar matrícula y secciones organizadas por Grupos (Grupo A, Grupo B, Grupo C...).
- Desplegar selector/campo de 'Cantidad de Grupos' que genere dinámicamente las tarjetas de grupos con campos de género femenino y masculino.
- Calcular en tiempo real subtotales por grupo, total de la modalidad y sumar a la matrícula general del plantel.
- Presentar el desglose de grupos en la ficha del plantel dentro del módulo de administración.
- Resolver desbalance estructural de etiquetas en el DOM HTML que provocaba pantalla en blanco tras el inicio de sesión.

**2. Solución Técnica y Arquitectura:**
- **Estructura HTML (`index.html`):** Incorporación del contenedor `#bloque-especial` dentro de `#contenedor-matricula` con input maestro `#secEsp` y contenedor dinámico `#cont-dinamico-especial`. Corrección y cierre estricto de etiquetas `</div>` en bloques de media técnica y contenedor principal del panel de administración, validando balanceo al 100% de la jerarquía.
- **Motor Dinámico de Grupos (`main.js`):** Implementación de `_renderCajasEspecial(numGrupos)` para generar los bloques de cada grupo con inputs `.mat-especial`. Vinculación al motor de cálculo en tiempo real y persistencia estructurada en Firestore bajo `matricula.modalidades.especial = { grupos, 'total-especial-mas', 'total-especial-fem', 'total-especial' }`. Soporte en `mostrarCandado` para detectar `modalidad.includes('ESPECIAL')` e hidratar datos existentes.
- **Enrutador de Inicio de Sesión (`main.js`):** Soporte unificado para roles `plaadmin` y `plant`, asegurando el despliegue inmediato de la vista del plantel.
- **Módulo Administrativo (`admin.js`):** Adaptación del renderizado de la ficha del plantel para iterar sobre `mat.modalidades?.especial?.grupos` e imprimir filas detalladas de cada grupo con sus totales y secciones.
- **Control SemVer y Despliegue:** Incremento de versión PARCHE a **v2.14.8**, compilación con Vite y despliegue a producción en Firebase Hosting.

**3. Archivos Involucrados:**
- `webapp/package.json`
- `webapp/index.html`
- `webapp/src/main.js`
- `webapp/src/admin.js`
- `bitacora.md`
- `conversaciones.md`

---

### v2.14.9 - Soporte de Matrícula y Secciones por Grupos para Modalidad Adulto (23 de Septiembre de 2026)

**1. Requerimientos:**
- Permitir a los planteles de Modalidad Adulto (Educación de Adultos) registrar matrícula y secciones organizadas por Grupos (Grupo A, Grupo B, Grupo C...).
- Incorporar selector maestro de 'Cantidad de Grupos' que genere dinámicamente las tarjetas de grupos con desglose por género (FEM y MAS).
- Calcular en tiempo real subtotales por grupo, total de la modalidad y acumular a la matrícula global del plantel.
- Presentar el desglose de grupos en la ficha institucional del plantel dentro del módulo administrativo.

**2. Solución Técnica y Arquitectura:**
- **Estructura HTML (`index.html`):** Incorporación del componente `#bloque-adulto` dentro de `#contenedor-matricula` con input maestro `#secAdu` (clase `.sec-master-input`), contenedor dinámico `#cont-dinamico-adulto` y franja resumen `#tot-adulto`.
- **Motor Dinámico de Grupos (`main.js`):** Creación de `_renderCajasAdulto(numGrupos)` para generar los bloques de grupos con inputs `.mat-adulto`. Integración en el motor de cálculo reactivo y persistencia estructurada en Firestore bajo `matricula.modalidades.adulto = { grupos, 'total-adulto-mas', 'total-adulto-fem', 'total-adulto' }`.
- **Visibilidad Dinámica e Hidratación (`main.js`):** Detección automática en `mostrarCandado` de planteles con `modalidad.includes('ADULTO')`, desplegando el bloque correspondiente y precargando datos históricos desde Firestore.
- **Ficha Administrativa (`admin.js`):** Integración de `mat.modalidades?.adulto` para detallar fila por fila cada grupo de Educación de Adultos con sus secciones y matrícula por género.
- **Control SemVer y Despliegue:** Incremento de versión PARCHE a **v2.14.9**, compilación limpia con Vite y despliegue a producción en Firebase Hosting (https://sgh-merida.web.app).

**3. Archivos Involucrados:**
- `webapp/package.json`
- `webapp/index.html`
- `webapp/src/main.js`
- `webapp/src/admin.js`
- `bitacora.md`
- `conversaciones.md`

---

### v2.14.10 - Restricción de Acceso para Creación de Planteles por Rol (23 de Septiembre de 2026)

**1. Requerimientos:**
- Restringir la visibilidad y uso del botón '➕ Nuevo Plantel' en la pestaña de planteles del panel administrativo exclusivamente a usuarios con rol 'superadmin' y 'zonadmin'.
- Ocultar el botón para usuarios con rol 'munadmin' (Coordinador Municipal) e impedir la apertura o guardado no autorizado del modal de creación.

**2. Solución Técnica y Arquitectura:**
- **Control de Interfaz en DOM (`index.html` y `admin.js`):** Se estableció `display: none;` por defecto para el botón `#btn-nuevo-plantel` en `index.html`, eliminando destellos no deseados. En la función `configurarInterfazPorRol()` de `admin.js`, se condicionó su activación visual únicamente a que el usuario posea privilegios `isSuperAdmin` o `isZonAdmin`.
- **Protección Transaccional en Código (`admin.js`):** Se añadieron barreras lógicas de validación en `openPlantelModal()` y en el escuchador de `submit` del formulario `#form-plantel` para bloquear cualquier invocación o envío que carezca de los privilegios correspondientes.
- **Control SemVer y Despliegue:** Incremento de versión PARCHE a **v2.14.10**, compilación con Vite y despliegue a producción en Firebase Hosting (https://sgh-merida.web.app).

**3. Archivos Involucrados:**
- `webapp/package.json`
- `webapp/index.html`
- `webapp/src/admin.js`
- `bitacora.md`
- `conversaciones.md`

---

### v2.14.11 - Corrección de Sumatoria Global y Detección de Matrícula para Modalidades Especial y Adulto (24 de Septiembre de 2026)

**1. Requerimientos:**
- Corregir fallo por el cual los planteles de modalidades Especial y Adulto no reflejaban la sumatoria de matrícula total en el documento general de Firestore tras guardar, apareciendo como 'Pendiente' en el panel administrativo municipal (`munadmin`).
- Asegurar que el cómputo final de matrícula global (`total-gen-fem`, `total-gen-mas` y `total-gen`) integre de forma vinculante los totales de grupos de Especial y Adulto.
- Optimizar la función de detección de matrícula en el módulo administrativo para identificar modalidades multinivel y actualizar la ficha del plantel con el estatus 'Matrícula Declarada'.

**2. Solución Técnica y Arquitectura:**
- **Motor de Cómputo Global (`main.js`):** En el manejador de envío (`submit`) del formulario de matrícula, se incorporaron los acumuladores de `matricula.modalidades.especial` y `matricula.modalidades.adulto` dentro de las sumas maestras (`sumFem`, `sumMas`), evitando que la escoba digital (`sweepZeros`) purgue el campo `total-gen` por haber quedado sobreescrito en 0. Asimismo, se incorporó explícitamente el campo `matricula-total` en el payload transaccional.
- **Hidratación en Carga de Formulario (`main.js`):** En la función `mostrarCandado()`, se ajustó la asignación del campo de solo lectura `#inp-matricula-total` para tomar resilentemente los totales de las modalidades especiales si el total genérico no estuviese presente.
- **Escáner de Verificación en Panel (`admin.js`):** Se optimizó `verificarPlantelTieneMatricula(p)` para evaluar directamente las propiedades de Especial y Adulto y sus grupos, así como un recorrido recursivo profundo sobre cualquier propiedad numérica mayor a cero. En `abrirFichaAuditoria()`, se unificó la lectura con esta función para que el distintivo de estatus marque inmediatamente 'Matrícula Declarada' y exponga el número real de alumnos.
- **Control SemVer y Despliegue:** Incremento de versión PARCHE a **v2.14.11**, compilación limpia con Vite y despliegue a producción en Firebase Hosting (https://sgh-merida.web.app).

**3. Archivos Involucrados:**
- `webapp/package.json`
- `webapp/index.html`
- `webapp/src/main.js`
- `webapp/src/admin.js`
- `bitacora.md`
- `versiones.md`
- `conversaciones.md`

---
### Ciclo v2.14.12: 4ta Tarjeta de Matrícula (Municipal/Estadal) y Cómputo Estadal Zero-Cost

**1. Objetivos:**
- Atender solicitud del Jefe de Supervisión Educativa para agregar una tarjeta de "Total Matrícula" junto a Usuarios, Planteles y Personal.
- Contextualizar el nombre y valor según el rol: para `munadmin` debe decir **Matrícula Municipal** y totalizar los alumnos del municipio; para `superadmin` y `zonadmin` debe decir **Matrícula Estadal** y totalizar los alumnos de todo el estado Mérida.
- Mantener estricto cumplimiento de la regla **Zero-Cost** (cero lecturas adicionales innecesarias de Firestore).
- Corregir el estatus de matrícula estadal que mostraba "En cálculo..." para `superadmin` y `zonadmin`.

**2. Solución Técnica y Arquitectura:**
- **Tarjeta 4 en Interfaz (`index.html` y `styles.css`):** Se incorporó el elemento `#stat-matricula` en la cuadrícula `.stats-grid`, estilizado con icono 🎓 y tipografía numérica en color ámbar (`#ea580c`). Se calibró el ancho máximo de la cuadrícula a 1050px para garantizar alineación equilibrada de las 4 tarjetas en escritorio y responsividad fluida en móviles.
- **Cálculo Municipal Zero-Cost (`admin.js`):** Para `munadmin`, la sumatoria municipal se ejecuta en el navegador sobre el arreglo de planteles que ya se encuentra en memoria/caché (`plantelesMun`), consumiendo exactamente 0 lecturas adicionales de Firestore.
- **Cómputo Estadal Ultraligero y Caché (`admin.js`):** Para `superadmin` y `zonadmin`, se sustituyó la espera pasiva de la ficha estática por una consulta filtrada ultraligera (`where("datos_completados", "==", true)`), que solo lee las escuelas que ya enviaron matrícula (evitando escanear 1.221 registros). Se integró un gestor de caché de sesión en `sessionStorage` (`obtenerMatriculaEstadalCache`, `guardarMatriculaEstadalCache`, `limpiarMatriculaEstadalCache`).
- **Estatus de Matrícula Estadal con Pestañas Dinámicas:** Se implementó una vista dual en `#stat-mat-lista`: pestaña "Planteles Cargados" (desglosa nombre, municipio y número de estudiantes de cada plantel registrado) y pestaña "Por Municipios" (muestra los 23 municipios con sus contadores de planteles cargados y pendientes).
- **Sincronización Transparente:** El botón "🔄 Sincronizar" quedó activo tanto para coordinadores municipales como para autoridades estadales, permitiendo actualización inmediata y guardado de respaldo en `estadisticas/resumen_global`.

**3. Archivos Involucrados:**
- `webapp/package.json` (Versión 2.14.12)
- `webapp/index.html` (Badge y 4ta tarjeta)
- `webapp/styles.css` (Alineación cuadrícula)
- `webapp/src/admin.js` (Lógica Zero-Cost, cachés, cómputos estadales/municipales y UI interactiva)
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---
### Ciclo v2.14.13: Estandarización de la Tabla de Planteles por Nuevo Epónimo

**1. Objetivos:**
- Atender requerimiento institucional para adecuar la tabla del módulo Planteles (`#tbody-planteles`), mostrando de forma predominante el **Nuevo Epónimo** de la institución educativa en lugar de la denominación nominal tradicional, adaptando la lectura a la nomenclatura manejada por el equipo de supervisores y directores.
- Preservar la denominación histórica como referencia secundaria sin sobrecargar visualmente la interfaz.
- Indexar las búsquedas por el nuevo epónimo y ordenar la tabla alfabéticamente.

**2. Solución Técnica y Arquitectura:**
- **Encabezado de Tabla (`index.html`):** Actualización del encabezado de la segunda columna de "NOMBRE" a "NUEVO EPÓNIMO".
- **Lógica de Renderizado y Fallback (`admin.js`):** En `renderPlantelesList()`, se extrae prioritariamente `p['nombre-plantel']?.['nuevo-eponimo']` o `p['nombre-plantel']?.nuevo_eponimo`. Si existe un nombre nominal distinto, se inyecta como subtítulo complementario `(Nominal: ...)`. En ausencia de nuevo epónimo, se utiliza el nombre nominal como respaldo seguro.
- **Algoritmo de Ordenamiento (`admin.js`):** Ordenamiento alfabético mediante `localeCompare` en español tomando como clave el Nuevo Epónimo visible.
- **Motor de Búsqueda Adaptado (`admin.js`):** El placeholder del input `#inp-buscar-plantel` se actualizó a *"Buscar por DEA, epónimo o parroquia..."*, y el filtro evalúa en tiempo real coincidencias sobre epónimo, nominal, DEA, municipio y parroquia.
- **Control SemVer:** Incremento de versión PARCHE a **v2.14.13** en `package.json` y todas las etiquetas visuales de `index.html`.

**3. Archivos Involucrados:**
- `webapp/package.json` (Versión 2.14.13)
- `webapp/index.html` (Encabezado de tabla y badges de versión)
- `webapp/src/admin.js` (Renderizado, ordenamiento y búsqueda por Nuevo Epónimo)
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---
### Ciclo v2.14.14: Discriminación Jerárquica de Usuarios por Rol y Nomenclatura Institucional

**1. Objetivos:**
- Atender requerimiento institucional para discriminar y ordenar la lista de cuentas en el módulo de Usuarios (`#tbody-usuarios`) según el rol del usuario que inicia sesión:
  - Para `superadmin`: Visualizar a los usuarios ordenados estrictamente por jerarquía: primero Coordinadores Zonales (`zonadmin`), segundo Coordinadores Municipales (`munadmin`), y tercero Directores de Plantel (`plaadmin`).
  - Para `zonadmin`: Visualizar de forma exclusiva únicamente a los Coordinadores Municipales (`munadmin`), restringiendo directores u otros niveles.
  - Para `munadmin`: Mantener visualización exclusiva de los Directores de Plantel (`plaadmin`) de su municipio.
- Permitir al administrador y a las autoridades identificar de inmediato a qué rol pertenece cada usuario registrado.
- Adaptar la nomenclatura del sistema a términos más intuitivos y corporativos: "Pizarra" (en sustitución de Estadísticas/Métricas) y "Usuarios del Sistema" (en sustitución de Validación de Usuarios).

**2. Solución Técnica y Arquitectura:**
- **Control de Acceso RBAC en Carga (`admin.js`):** En `loadUsuariosList()`, se inyectó la condición estricta para `zonadmin` (`if (userData.rol === 'zonadmin' && u.rol !== 'munadmin') return;`), asegurando que solo los coordinadores municipales se agreguen a la memoria local.
- **Métricas de Pizarra Contextualizadas (`admin.js`):** En `loadEstadisticas()`, para el rol `zonadmin`, la tarjeta `#stat-usuarios` consulta mediante `getCountFromServer` los usuarios con `rol == 'munadmin'` y define la descripción en "Coordinadores municipales".
- **Ordenamiento Jerárquico Client-Side (`admin.js`):** En `renderUsuariosList()`, se definió el mapa de prioridades (`zonadmin: 1, munadmin: 2, plaadmin: 3`). La lista se ordena primero por rol y secundariamente por municipio y nombre.
- **Separadores Visuales por Categoría (`admin.js`):** Se crearon filas de cabecera (`.role-section-header`) que se intercalan automáticamente al cambiar de grupo de rol, indicando título con icono, descripción institucional y contador total de usuarios en ese rol.
- **Insignias Visuales por Rol:** En la columna "Rol y Ubicación", cada registro exhibe un distintivo con estilos cromáticos y semánticos únicos (Morado/Violeta para Zonadmin 🏛️, Azul Celeste para Munadmin 🏢 y Verde Esmeralda para Plaadmin 🏫).
- **Filtro Selectivo por Rol (`index.html` y `admin.js`):** Se integró el selector `#filter-rol-usuario` visible para superadmin para alternar entre ver todos los roles clasificados o filtrar uno individual.
- **Actualización de Nomenclatura Institucional (`index.html` y `admin.js`):** Se unificó el término "Pizarra" en botones de navegación y encabezados de métricas, y "Usuarios del Sistema" en el acceso de personal administrativo.

**3. Archivos Involucrados:**
- `webapp/package.json` (Versión 2.14.14)
- `webapp/index.html` (Badges de versión, selector de roles y nomenclatura institucional)
- `webapp/src/admin.js` (Filtros RBAC, ordenamiento jerárquico, separadores visuales, insignias y métricas de Pizarra)
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---

---
### Ciclo v2.14.15: Optimización de Consulta y Carga de Planteles para Niveles Estadales

**1. Objetivos:**
- Resolver incidencia reportada por el usuario en la carga de la tabla de planteles al iniciar sesión como `superadmin` o `zonadmin`.
- Garantizar que las autoridades con competencia estadal puedan visualizar los 1.221 planteles registrados sin interrupciones ni bloqueos de consulta.

**2. Solución Técnica y Arquitectura:**
- **Refactorización de Carga (`admin.js`):** En `loadPlanteles()`, se estandarizó la consulta para usuarios estadales (`userMun === null`), consultando la colección completa `planteles` y almacenando el listado en `currentPlanteles`.
- **Sincronización de Componentes de Interfaz:** Se garantizó la población de selectores y el renderizado sin dependencias de variables municipales inexistentes.
- **Control SemVer:** Incremento a **v2.14.15** en `package.json` e `index.html`.

**3. Archivos Involucrados:**
- `webapp/src/admin.js`
- `webapp/package.json`
- `webapp/index.html`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---
### Ciclo v2.14.16: Saneamiento Histórico de Epónimos con Fechas Seriales de Excel

**1. Objetivos:**
- Corregir de raíz la visualización anómala de números (como `-28678`, `-31367`, `-32763`, `46307`) en la columna de Nuevo Epónimo de la tabla de planteles.
- Diagnosticar el origen del problema: conversión automática de fechas históricas por Microsoft Excel durante la migración del archivo `RAC ESTADO MERIDA - PLANTELES.csv`.
- Sanear de manera exacta y definitiva los 13 planteles afectados, restituyendo sus nombres históricos patrios y garantizando que se persistan en Firestore y se muestren impecablemente en toda la aplicación.

**2. Solución Técnica y Arquitectura:**
- **Diagnóstico y Mapeo Exacto:** Se auditaron los 13 códigos DEA afectados y se identificaron sus correspondencias nominales e históricas:
  1. `OD14841420`: `24 DE JUNIO DE 1821` (antes `-28678`) - Sucre
  2. `S2183D1401`: `12 DE FEBRERO DE 1814` (antes `-31367`) - Alberto Adriani
  3. `OD17241401`: `19 DE ABRIL DE 1810` (antes `-32763`) - Alberto Adriani
  4. `OD01331406`: `19 DE ABRIL DE 1810` (antes `-32763`) - Campo Elías
  5. `OD11311405`: `22 DE OCTUBRE DE 1818` (antes `-29653`) - Arzobispo Chacón
  6. `OD03171401`: `1 DE MAYO` (antes `46143`) - Alberto Adriani
  7. `OD02671401`: `23 DE ENERO` (antes `46045`) - Alberto Adriani
  8. `OD12311410`: `23 DE ENERO DE 1958` (antes `21208`) - Julio César Salas
  9. `OD04011401`: `12 DE OCTUBRE` (antes `46307`) - Alberto Adriani
  10. `ON10031401`: `12 DE OCTUBRE` (antes `46307`) - Alberto Adriani
  11. `OD11461406`: `12 DE OCTUBRE` (antes `46307`) - Campo Elías
  12. `OD17171412`: `5 DE JULIO` (antes `46208`) - Libertador
  13. `OD11451405`: `23 DE MAYO` (antes `46165`) - Arzobispo Chacón
- **Diccionario Maestro y Helper Escudo (`admin.js`):** Se definió `CORRECCIONES_EPONIMOS_EXCEL` y la función `obtenerEponimoLimpioPlantel(p)`. La función intercepta cualquier cadena puramente numérica o con signo negativo y la reemplaza por el nombre institucional correcto o nominal.
- **Integración Transversal en la Interfaz (`admin.js`, `main.js`, `personalWizard.js`):**
  - En la tabla de planteles: renderizado de celda, filtrado por texto y ordenamiento alfabético A-Z.
  - En modales administrativos: modal de confirmación de eliminación y precarga en el modal de edición `#p-eponimo`.
  - En reportes: opciones del modal de nómina y generación de columnas y nombres de archivos en la exportación de nómina a Excel.
  - En formularios principales y de personal: blindaje en `main.js` y `personalWizard.js` para prellenar nombres correctos.
- **Saneamiento Proactivo en Base de Datos (Zero-Cost / Authenticated Session):**
  - Al cargar la lista de planteles como `superadmin` o `admin`, el sistema ejecuta en segundo plano `safeUpdateDoc` sobre cada uno de los 13 planteles afectados, actualizando los campos `nombre-plantel.nuevo-eponimo` y `nombre-plantel.nuevo_eponimo` en Firestore.
- **Control SemVer:** Incremento de versión PARCHE a **v2.14.16** en `package.json` y en todas las etiquetas visibles de `index.html`.

**3. Archivos Involucrados:**
- `webapp/package.json` (Versión 2.14.16)
- `webapp/index.html` (Badges de versión v2.14.16)
- `webapp/src/admin.js` (Diccionario de correcciones, helper `obtenerEponimoLimpioPlantel`, saneamiento proactivo Firestore, renderizado, ordenamiento y exportación)
- `webapp/src/main.js` (Limpieza de epónimos al cargar formulario)
- `webapp/src/personalWizard.js` (Respaldo defensivo ante cadenas numéricas)
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---
### Ciclo v2.14.17: Buscador con Selectores en Cascada para Planteles y Armonización Visual

**1. Objetivos:**
- Incorporar dos selectores en cascada (Municipio y Parroquia) en la barra de herramientas del módulo de Planteles para facilitar la navegación y búsqueda sobre el universo de más de mil instituciones educativas del Estado Mérida.
- Mantener la cohesión jerárquica por rol: los coordinadores municipales (`munadmin`) tienen su municipio prefijado y protegido, mientras que `superadmin` y `zonadmin` pueden alternar libremente entre los 23 municipios.
- Integrar la búsqueda en tiempo real combinando el texto ingresado en `#inp-buscar-plantel` con los filtros de municipio y parroquia.
- Armonizar el diseño visual corrigiendo desalineaciones de altura, márgenes inferiores residuales (`margin-bottom: 16px`) y padding heredados de estilos globales.

**2. Solución Técnica y Arquitectura:**
- **Inyección de Componentes DOM (`index.html`):** Creación del selector `#filtro-municipio-plantel` junto al existente `#filtro-parroquia-plantel` y el buscador `#inp-buscar-plantel` en un contenedor flexible unificado.
- **Lógica de Cascada y Poblamiento (`admin.js`):**
  - Se crearon las funciones `poblarFiltrosGeograficosTabla()` y `actualizarParroquiasFiltro(municipioSeleccionado)` utilizando el catálogo de `geografia.js`.
  - Al cambiar de municipio, el selector de parroquias se repuebla automáticamente en cascada con las parroquias correspondientes y se restablece a la opción "Todas las Parroquias".
- **Filtrado Multicriterio en Memoria Client-Side (`admin.js`):** En `renderPlantelesList()`, la lista se filtra sucesivamente por: 1) Municipio (por rol o selector), 2) Parroquia seleccionada, 3) Término de búsqueda de texto (coincidencia en código DEA, epónimo, nombre nominal, municipio o parroquia). Costo de lecturas en Firestore: 0 (Principio Zero-Cost).
- **Armonización Visual y Reset de Márgenes (`index.html`, `styles.css`, `src/style.css`):**
  - Se asignó `margin: 0 !important;` y `box-sizing: border-box !important;` eliminando el margen inferior de 16px heredado de reglas globales para elementos `<select>`.
  - Se niveló la altura exacta a 42px y el padding horizontal a `10px` para lograr una alineación perfecta en la línea base con el input de texto y los botones de acción.
- **Control SemVer y Despliegue:** Incremento de versión a **v2.14.17** en `package.json` y en todos los puntos de `index.html`. Compilación de producción con Vite y despliegue exitoso a Firebase Hosting (`https://sgh-merida.web.app`).

**3. Archivos Involucrados:**
- `webapp/package.json` (Versión 2.14.17)
- `webapp/index.html` (Selectores en cascada, badges v2.14.17 y estilos de alineación)
- `webapp/styles.css` (Reglas de alineación exacta de controles de planteles)
- `webapp/src/style.css` (Reglas de prioridad para selectores de planteles)
- `webapp/src/admin.js` (Declaraciones DOM, funciones de cascada geográfica, eventos y renderizado)
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---
### Ciclo v2.14.18: Estandarización de Nomenclatura en Pizarra Administrativa

**1. Objetivos:**
- Unificar y formalizar los títulos y encabezados contextuales de la Pizarra en el panel administrativo (`admin.js`).
- Asegurar que tanto para Coordinadores Zonales (`zonadmin`) como para Superadministradores (`superadmin`) la vista principal se identifique de manera homogénea como **Pizarra Estadal**, y para Coordinadores Municipales (`munadmin`) como **Pizarra Municipal - [Municipio]**.

**2. Solución Técnica y Arquitectura:**
- **Títulos y Encabezados Contextuales (`admin.js`):**
  - Ajuste en `configurarInterfazPorRol()` para asignar `statsTitleEl.textContent = 'Pizarra Estadal'` para `zonadmin` y `superadmin`.
  - Para `munadmin`: `statsTitleEl.textContent = 'Pizarra Municipal - ' + mun`.
  - Nombre del usuario zonal en cabecera: `adminNameEl.textContent = userData.nombre || 'Pizarra Estadal'`.
- **Control SemVer y Despliegue:** Incremento de versión PARCHE a **v2.14.18** en `package.json` y todas las etiquetas visuales de `index.html`. Compilación de producción con Vite y despliegue exitoso a Firebase Hosting (`https://sgh-merida.web.app`).

**3. Archivos Involucrados:**
- `webapp/src/admin.js` (Ajustes de títulos contextuales de Pizarra)
- `webapp/package.json` (Versión 2.14.18)
- `webapp/index.html` (Badges de versión v2.14.18)
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---
### Ciclo v2.14.19: Formato y Claridad en Mensajes de Autenticación y Despliegue

**1. Objetivos:**
- Atender la solicitud de visualización y refinamiento de los mensajes informativos emitidos a los usuarios en las etapas de registro, verificación de correo y restricción territorial por fase de despliegue institucional.
- Resaltar en negritas frases clave que dirigen la atención del usuario a las carpetas de spam y a los pasos obligatorios de aprobación.
- Desacoplar el mensaje de cierre por despliegue de la tarjeta genérica de "Cuenta en Revisión", otorgándole un encabezado propio e institucional ("Despliegue Institucional").

**2. Solución Técnica y Arquitectura:**
- **Soporte HTML en Sala de Espera (`main.js`):**
  - Modificación del callback `onWait` para aceptar un segundo argumento opcional `titulo = 'Cuenta en Revisión'`.
  - Reemplazo de `.textContent` por `.innerHTML` en el párrafo descriptivo de `#espera-view` para permitir el renderizado de etiquetas semánticas `<b>` y negritas.
- **Refinamiento de Mensajes (`main.js` y `auth.js`):**
  - `showAlert` en registro exitoso: `Revise su correo en la <b>carpeta spam</b> para verificar su cuenta y comuníquese con el responsable de Sistema de gestión humana municipal <b>para la aprobación</b>.`.
  - Doble candado de verificación de correo en `auth.js`: `Tu cuenta requiere verificación. Por favor, haz clic en el enlace que te enviamos al correo (<b>revisa tu carpeta de Spam</b> si no lo encuentras).`.
  - Candado de Despliegue Territorial en `auth.js`: Se inyecta título `"Despliegue Institucional"` y texto destacado `El Sistema SGH aún <b>no está habilitado para el municipio</b> ${mun}...` o plantel.
- **Control SemVer y Despliegue:**
  - Incremento a **v2.14.19** en `webapp/package.json` e `webapp/index.html`.
  - Compilación de producción con Vite (`npm run build`) y despliegue exitoso a Firebase Hosting (`https://sgh-merida.web.app`) mediante `npx firebase-tools deploy --only hosting`.

**3. Archivos Involucrados:**
- `webapp/src/main.js` (Renderizado HTML en `onWait` y negritas en alerta de registro)
- `webapp/src/auth.js` (Mensajes de verificación y bloqueo por despliegue con título desacoplado)
- `webapp/package.json` (Versión 2.14.19)
- `webapp/index.html` (Badges de versión v2.14.19)
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---
### Ciclo v2.15.0: Transferencia de Potestad de Modificación de Planteles a Directores (plaadmin) y Reordenamiento Estético Institucional

**1. Objetivos:**
- Cumplir con la directriz acordada con la jefatura de Gestión Humana para transferir la potestad de modificación de datos de planteles desde el rol Coordinador Municipal (`munadmin`) hacia los Directores de Plantel (`plaadmin`).
- Retirar los botones de edición (`✏️ Editar`) y eliminación (`🗑️ Eliminar`) del rol `munadmin` en la tabla de planteles del Gestor de BD, reconfigurándolo como rol exclusivo de supervisión, consulta y auditoría mediante la Ficha del Plantel (`📋 Ficha`).
- Reorganizar visual y estéticamente los datos institucionales del plantel en la pantalla de carga del director, respetando estrictamente el orden solicitado:
  `ESTADO, MUNICIPIO, PARROQUIA, DEPENDENCIA, DENOMINACIÓN (lectura), NOMBRE NOMINAL DEL PLANTEL, NUEVO EPONIMO, CODIGO PLANTEL, CÓD. DEPENDENCIA, CÓD ESTADÍSTICO, NIVELES-MODALIDADES (selector), UBICACIÓN GEOGRÁFICA, TURNO(S), OBSERVACIONES, MATRÍCULA`.
- Implementar trazabilidad histórica en Firestore (`fecha_modificacion_datos` y `modificado_por`) y actualización sincronizada de memoria activa y vista en vivo.

**2. Solución Técnica y Arquitectura:**
- **Restricción Municipal y Seguridad de Roles (`webapp/src/admin.js`):**
  - En `renderPlantelesList`: Se condicionó la celda de acciones `plantel-actions-cell`. Para `munadmin` solo se inyecta el botón `📋 Ficha`. Para `superadmin` y `zonadmin` se mantienen `📋 Ficha`, `✏️ Editar` y `🗑️ Eliminar`.
  - En `openPlantelModal`: Guard de acceso que detiene de inmediato la apertura del modal ante solicitudes de `munadmin`.
  - En `formPlantel` (evento submit): Validación de seguridad institucional que rechaza escrituras si el rol activo es `munadmin`.
- **Estructura HTML y Reordenamiento Estético (`webapp/index.html`):**
  - Transformación del bloque `#plantel-form` en *«Datos Institucionales del Plantel»* con badge corporativo `✏️ Modificable por Dirección`.
  - Reorganización de las filas en cuadrículas adaptativas (`form-grid-row`):
    - Fila 1: Estado, Municipio, Parroquia (Solo lectura / Fondo `#f8fafc` con borde punteado `#cbd5e1`).
    - Fila 2: Dependencia y Denominación (Solo lectura / Fijo).
    - Fila 3: Nombre Nominal del Plantel y Nuevo Epónimo (Inputs interactivos editables con foco azul).
    - Fila 4: Código Plantel (DEA), Cód. Dependencia (Fijos) y Cód. Estadístico (Numérico editable).
    - Fila 5: Niveles-Modalidades (`<select>` con catálogo maestro de niveles y modalidades), Ubicación Geográfica (`<select>` Urbano/Rural), Turno(s) (`<select>` con 6 opciones operativas).
    - Fila 6: Observaciones (Input amplio editable) y Matrícula Total (Cálculo automático protegido).
- **Procesamiento y Persistencia en Cliente (`webapp/src/main.js`):**
  - En `mostrarCandado`: Lógica de poblamiento dinámico que asegura la existencia de la opción previa en el selector `#inp-niveles-modalidades` y asigna turnos, ubicación y observaciones.
  - En `form.onsubmit`: Recolección de los 15 campos, inyección en el payload hacia Firestore con `mergeFields` ampliado (`denominacion`, `nombre-plantel`, `codigos`, `nivel`, `modalidad`, `turno-plantel`, `turno`, `ubicacion-geografica`, `ubicacion`, `observaciones`, `modificado_por`, `fecha_modificacion_datos`).
  - Sincronización transparente de las instancias en memoria (`window.currentPlantelInfo` y `currentPlantel`) y actualización del encabezado de navegación.
- **Control SemVer y Validación de Compilación:**
  - Actualización a versión Menor **v2.15.0** en `webapp/package.json` y todos los puntos de visualización de `webapp/index.html`.
  - Ejecución de `npm run build` con Vite confirmando compilación 100% exitosa sin advertencias críticas.

**3. Archivos Involucrados:**
- `webapp/src/admin.js` (Restricción de botones y guards para `munadmin`)
- `webapp/src/main.js` (Poblamiento de selector de niveles y guardado institucional en `form.onsubmit`)
- `webapp/index.html` (Reordenamiento estricto de los 15 campos institucionales y badges v2.15.0)
- `webapp/package.json` (Versión 2.15.0)
- `versiones.md` (Registro cronológico de versión)
- `bitacora.md` (Bitácora técnica)
- `conversaciones.md` (Registro textual íntegro)

---
### Ciclo v2.16.0: Implementación de la Ficha Viajera para Traslados Institucionales entre Planteles (Zero-Cost)

**1. Objetivos:**
- Resolver el requerimiento acordado con la jefatura de Gestión Humana para la gestión de traslados de personal entre planteles educativos durante jornadas de despliegue restringido («Solo Editar Personal Existente»).
- Permitir que un funcionario desincorporado de un plantel de origen con motivo de traslado sea recibido e incorporado por su plantel de destino mediante la búsqueda de su número de cédula.
- Blindar el sistema contra la creación no autorizada de personal nuevo («anti-colados»), garantizando que en períodos de actualización restringida solo se incorporen funcionarios preexistentes en la base de datos central que cuenten con su Ficha Viajera.
- Prevenir duplicidades o registros simultáneos alertando si el funcionario permanece activo en su plantel anterior.
- Mantener la estricta política Zero-Cost: exactamente una lectura directa de documento por ID (`doc(db, "personal_traslados", cedula)`).

**2. Solución Técnica y Arquitectura:**
- **Emisión en Plantel de Origen (`webapp/src/personalWizard.js`):**
  - En `mostrarModalEliminarPersonal`: Incorporación de la opción `<option value="TRASLADO A OTRO PLANTEL">` en `#sel-motivo-desincorporacion`.
  - Al confirmar la desincorporación con motivo que incluya «TRASLADO», el sistema genera de forma atómica la Ficha Viajera en la colección `personal_traslados` indexada por `cedula`, conteniendo toda la información histórica, laboral y biográfica del funcionario, junto con el DEA de origen, estampa de tiempo y usuario responsable.
  - Elimina al funcionario de `cargos_personal` del plantel de origen y actualiza el `personal_resumen` de la institución.
- **Recepción e Incorporación en Plantel de Destino (`webapp/index.html` y `webapp/src/personalWizard.js`):**
  - En `#seccion-personal-existente`: Se integró el botón `📥 Incorporar Traslado` (`#btn-incorporar-traslado`), visible bajo la modalidad `SOLO_EDITAR_PERSONAL`.
  - Modal `#modal-incorporar-traslado`: Permite ingresar nacionalidad (`V`/`E`) y número de cédula, con disparador de búsqueda por Enter o clic.
  - Motor de Validación Inteligente (`buscarFichaTraslado`):
    - *Ficha Encontrada:* Muestra tarjeta con datos de origen y botón `Confirmar e Incorporar a esta Nómina`. Al hacer clic, carga el formulario mediante `cargarEmpleadoEnFormulario`, activa el banner institucional `#banner-modo-edicion` con estilo verde (`📥 Modo Traslado: Incorporando a [Nombre]`), ajusta el botón principal a «INCORPORAR AL PLANTEL» y hace scroll suave al formulario.
    - *Funcionario Activo:* Si no está en traslados pero está en `cargos_personal`, identifica el DEA activo e instruye al director que la institución de origen debe liberarlo primero.
    - *No Registrado:* Si no existe en la base de datos de Gestión Humana, bloquea la operación informando la prohibición de nuevo ingreso durante la jornada.
  - Guardado y Cierre de Traslado (`guardarPersonalInline`):
    - Detecta `window._esTraslado = true`.
    - Asigna el documento en `cargos_personal` para el nuevo plantel (`${dea}_${cedula}`).
    - Actualiza `personal_resumen` en el documento del plantel.
    - Elimina la Ficha Viajera de `personal_traslados` (`deleteDoc`).
    - Registra el evento en auditoría histórica (`personal_traslados_log`).
    - Limpia el formulario y restaura el banner y los botones a su estado estándar.
- **Control SemVer y Despliegue:**
  - Incremento de versión Menor a **v2.16.0** en `webapp/package.json` y todos los puntos de `webapp/index.html`.
  - Compilación de producción con Vite (`npm run build`).
  - Despliegue exitoso a Firebase Hosting (`https://sgh-merida.web.app`) mediante `npx -y firebase-tools deploy --only hosting`.

**3. Archivos Involucrados:**
- `webapp/src/personalWizard.js` (Lógica de emisión, búsqueda, validación, precarga y cierre de Ficha Viajera)
- `webapp/index.html` (Botón Incorporar Traslado, modal de traslados, IDs del banner y badges v2.16.0)
- `webapp/package.json` (Versión 2.16.0)
- `versiones.md` (Registro cronológico de versión)
- `bitacora.md` (Bitácora técnica)
- `conversaciones.md` (Registro textual íntegro)

---
### Ciclo v2.16.1: Calibración Visual y Obligatoriedad en Justificación de Traslados

**1. Objetivos:**
- Corregir distorsión visual en el modal de recepción de Fichas Viajeras (`#modal-incorporar-traslado`), donde el input de cédula quedaba comprimido por el ancho global del botón de búsqueda y el botón superior de cierre (`✕`) se estiraba horizontalmente.
- Implementar la obligatoriedad estricta del campo de Observaciones en el modal de desincorporación (`#modal-eliminar-personal`) cuando el motivo seleccionado sea «TRASLADO A OTRO PLANTEL» o «TRASLADO INTERZONAL», forzando al director a especificar la causa legal o administrativa del traslado.
- Garantizar que dicha observación viaje dentro de la Ficha Viajera y sea visible en el plantel de destino.
- Despejar la duda conceptual sobre la creación dinámica de colecciones bajo demanda en Firebase Firestore (`personal_eliminado` y `personal_traslados`).

**2. Solución Técnica y Arquitectura:**
- **Ajuste Estético y Desacople en `webapp/styles.css`:**
  - Sección específica `/* 9. MODAL INCORPORAR TRASLADO (FICHA VIAJERA) Y DESINCORPORACIÓN */`.
  - Desactivación de `width: 100%` y box-shadow global para botones dentro de `#modal-incorporar-traslado` y `#modal-eliminar-personal`.
  - Normalización de márgenes inferiores en inputs y selects (`margin-bottom: 0 !important`).
- **Reestructuración de Inputs en `webapp/index.html`:**
  - Botón de cierre `✕` convertido en botón circular compacto (`width: 34px !important`, `height: 34px !important`, `border-radius: 50% !important`, `display: inline-flex`).
  - Input de cédula con prioridad flexible (`flex: 1 1 auto !important`, `min-width: 140px !important`).
  - Botón `🔍 Buscar` con dimensiones fijas no expansivas (`width: auto !important`, `flex: 0 0 auto !important`).
- **Validación Dinámica en `webapp/src/personalWizard.js` (`mostrarModalEliminarPersonal`):**
  - Listener `selMotivo.onchange`: activa dinámicamente badge rojo `* (Obligatorio)` en el label de observaciones y actualiza el placeholder explicativo al seleccionar motivos con «TRASLADO».
  - Guard de validación en `btnConfirm.onclick`: bloquea la acción con toast de advertencia si el campo de observaciones está en blanco para traslados, enfocando el textarea y marcándolo en rojo.
  - El contenido de la justificación se inyecta en `observaciones_traslado` dentro del documento de `personal_traslados`.
- **Control SemVer y Despliegue:**
  - Incremento a **v2.16.1** en `webapp/package.json` y `webapp/index.html`.
  - Compilación limpia con Vite (`npm run build`).
  - Despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

**3. Archivos Involucrados:**
- `webapp/src/personalWizard.js`
- `webapp/styles.css`
- `webapp/index.html`
- `webapp/package.json`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---
### Ciclo v2.17.0: Modalidad de Despliegue «Solo Editar Personal Existente y Modificar Matrícula»

**1. Objetivos:**
- Incorporar una nueva opción en el panel de despliegue (`#sel-modo-operacion`) orientada a jornadas donde se requiere actualizar matrícula y al mismo tiempo corregir o desincorporar personal existente e incorporar traslados, pero bloqueando la creación de nuevo ingreso no certificado.
- Implementar la coacción de matrícula previa: si el plantel no posee matrícula registrada, la tabla de personal permanece oculta, obligando al director a cargar y guardar la matrícula primero. Al guardar, el sistema desbloquea automáticamente la tabla de personal existente.
- Si el colegio ya posee matrícula cargada, se le concede acceso directo a la tabla de personal y a su vez se mantiene editable la matrícula en cualquier momento.

**2. Solución Técnica y Arquitectura:**
- **Inyección en Pizarra Administrativa (`webapp/index.html`):**
  - Opción `<option value="SOLO_EDITAR_PERSONAL_Y_MATRICULA">Solo Editar Personal Existente y Modificar Matrícula (Bloquea Nuevo)</option>`.
- **Lógica de Coacción y Estilos Dinámicos (`webapp/src/main.js`):**
  - En `mostrarCandado()`:
    - Regla CSS restrictiva: `#seccion-registro-personal:not(:has(#banner-modo-edicion[style*="flex"])) { display: none !important; }`.
    - Habilitación de formulario de plantel: `disableMatricula = (modo !== 'TOTAL' && modo !== 'SOLO_MATRICULA' && modo !== 'SOLO_EDITAR_PERSONAL_Y_MATRICULA')`.
    - Botón `#btn-guardar-matricula` habilitado.
    - Condicional de apertura: `if (hasData)` despliega inmediatamente `#seccion-personal-existente` y ejecuta `cargarPersonalExistente(codigoDEA)`. Si `!hasData`, oculta ambas secciones de personal hasta que el director ejecute `form.onsubmit` y guarde la matrícula institucional.
- **Control SemVer y Despliegue:**
  - Incremento de versión Menor a **v2.17.0** en `webapp/package.json` e `webapp/index.html`.
  - Compilación limpia con Vite (`npm run build`).
  - Despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

**3. Archivos Involucrados:**
- `webapp/src/main.js`
- `webapp/index.html`
- `webapp/package.json`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---
### Ciclo v2.17.1: Integración de Identidad Institucional Oficial (SGH - CDCE Mérida)

**1. Objetivos:**
- Reemplazar por completo los íconos genéricos temporales de Vite (`vite.svg`) por el escudo oficial institucional de Gestión Humana del Centro de Desarrollo de la Calidad Educativa del Estado Mérida (`sgh-logo.png`).
- Optimizar la imagen de origen (`sgh-logo.jfif` de 2.8MB) a una versión PNG de 512x512 ultraligera (~580KB) y generar el favicon de 64x64 (`favicon.png`) para los navegadores.
- Homogeneizar la presencia de la marca en todas las interfaces de acceso y supervisión del sistema.

**2. Solución Técnica y Arquitectura:**
- **Procesamiento de Activos en `webapp/public/`:**
  - Conversión y remuestreo bicúbico de alta calidad: `sgh-logo.png` (512x512) y `favicon.png` (64x64).
- **Inyección en Vistas Institucionales (`webapp/index.html`):**
  - `<link rel="icon" type="image/png" href="/favicon.png">` en el `<head>`.
  - `#login-view`: logotipo central de 110x110px con esquinas redondeadas y micro-sombra moderna.
  - `#espera-view`: avatar de 90x90px para sala de espera y verificación 2FA.
  - `#register-view`: imagotipo de 85x85px en la solicitud de acceso.
  - Navbar de Director (`.navbar`): miniatura de 32x32px contigua al título SGH.
  - Navbar de Administración (`#admin-view`): miniatura de 36x36px contigua al título SGH Panel.
- **Control SemVer y Despliegue:**
  - Incremento de versión Parche a **v2.17.1** en `webapp/package.json` e `webapp/index.html`.
  - Compilación limpia con Vite (`npm run build`).
  - Despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

**3. Archivos Involucrados:**
- `webapp/public/sgh-logo.png`
- `webapp/public/favicon.png`
- `webapp/index.html`
- `webapp/package.json`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---
### Ciclo v2.18.0: Escudo de Carga Horaria Acumulada Docente por Nivel (Anti-Sobrecarga en Doble Cédula)

**1. Objetivos:**
- Resolver la vulnerabilidad administrativa donde un funcionario docente con doble cédula o pluriempleo podía ser cargado en múltiples planteles con horas que superaran la dedicación máxima legal permitida.
- Implementar los topes reglamentarios fijados por el MPPE:
  * **Nivel MEDIA (General / Técnica):** 56 horas académicas máximas.
  * **Nivel INICIAL y PRIMARIA:** 53.33 horas académicas máximas.
  * **Régimen Mixto:** Si el docente labora en Media en cualquier institución, se acoge al tope superior de 56 horas.
- Brindar asistencia visual en tiempo real en la interfaz del formulario y un freno estricto (bloqueo) antes de persistir datos en Firestore.

**2. Solución Técnica y Arquitectura:**
- **Motor de Validación (`webapp/src/personalWizard.js`):**
  - Función `verificarTopeHorasDocente(forzarConsulta)`:
    * Discrimina si `tipo === 'DOCENTE'`.
    * Sanitiza la cédula y consulta en Firestore (`cargos_personal`) todos los cargos activos del docente a nivel estatal mediante `where("cedula", "in", posiblesCedulas)`.
    * Implementa escudo de memoria `_cacheCargosPorCedula` (Zero-Cost Spark Tier) para no saturar lecturas en cada pulsación.
    * Excluye inteligentemente el documento propio en edición (`window._docIdEnEdicion`) o el ID proyectado en el mismo plantel para evitar falsos positivos de auto-duplicación.
    * Suma las horas académicas activas en otros planteles y evalúa el nivel (si cualquiera es MEDIA, eleva el tope a 56 hrs; si solo es Inicial/Primaria, fija 53.33 hrs).
    * Retorna estado, tope, horas ocupadas, disponibilidad restante y desglose por plantel.
  - Soporte de precisión decimal con `parseFloat` en lugar de `parseInt` para `'horas-academicas'` y `'horas-administrativas'`.
  - Inyección en `guardarPersonalInline()`: intercepta el guardado si `excede` es true, despliega `showAlert` con desglose institucional y enfoca el campo en rojo.
- **Interfaz y Feedback Visual (`webapp/index.html`):**
  - Inyección de `#wp-horas-academicas-help` bajo el input de Horas Académicas.
  - Atributos `step="any"` en inputs numéricos de horas.
  - Disparadores de eventos `oninput`, `onchange` y `onblur` en `#wp-horas-academicas`, `#wp-cedula` y `#wp-nivel-modalidad` conectados a `window.validarHorasDocenteUI`.
- **Pruebas Automatizadas:**
  - Ejecución de suite de pruebas unitarias sobre todos los casos de borde (Primaria normal, Primaria excedida > 53.33, Media normal, Media compartida, Media excedida > 56, edición propia y personal administrativo).
- **Control SemVer y Despliegue:**
  - Incremento de versión Menor a **v2.18.0** en `webapp/package.json` e `webapp/index.html`.
  - Compilación limpia con Vite (`npm run build`).
  - Despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

**3. Archivos Involucrados:**
- `webapp/src/personalWizard.js`
- `webapp/index.html`
- `webapp/package.json`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---
### Ciclo v2.18.1: Gestor Dinámico de Planes de Estudio y Blindaje de Matrícula Institucional

**1. Objetivos:**
- Corregir el error crítico de persistencia reportado por directores al guardar datos y matrícula bajo el modo «Solo Modificar Matrícula»: `FirebaseError: Field 'modalidad' is specified in your field mask but missing from your input data.`
- Aplicar la regla de dominio institucional de exclusión mutua entre Nivel y Modalidad.
- Subsanar la duplicación visual de la matrícula en tiempo real en planteles de Media General y Técnica.
- Mejorar la estética y orientación visual de las tarjetas de matrícula por nivel educativo.
- Permitir que el director configure libremente los planes de estudio correspondientes a su institución (Inicial 20000, Primaria 21000, Media General 31059/31060 y Menciones de Media Técnica 4xxxx), actualizando dinámicamente las planillas de secciones y matrícula.
- Optimizar el flujo de selección de Media Técnica eliminando clics redundantes mediante adición instantánea al seleccionar en el menú desplegable.

**2. Solución Técnica y Arquitectura:**
- **Corrección de FieldMask y Mutua Exclusión (`webapp/src/main.js`):**
  - Se sustituyó la lista estática `mergeFieldsList` en `safeSetDoc(docRef, payload, ...)` por `{ merge: true }`.
  - Se implementó discriminación condicional: si el plantel pertenece a un Nivel regular, se aplica `payload["nivel"] = nivelModVal` y `payload["modalidad"] = deleteField()`; si es Especial o Adulto, se aplica `payload["modalidad"] = nivelModVal` y `payload["nivel"] = deleteField()`.
  - Se condicionó `mostrarFormularioPersonal(true)` para no ejecutarse cuando el modo de despliegue configurado es `SOLO_MATRICULA`.
- **Cómputo en Vivo de Matrícula:**
  - Se suprimió la suma redundante `matTotal += sumMg + sumMt` del listener `plantel-form.oninput`, ya que los inputs de Media ya poseen la clase `.mat-input` y formaban parte de la sumatoria base.
- **Catálogo y Selector Dinámico de Planes (`webapp/src/catalogosPlanes.js` y `webapp/src/main.js`):**
  - Módulo exportando `CATALOGO_PLANES_ESTUDIO` y `obtenerCatalogoPlanesCompleto()`.
  - Inyección de `#contenedor-seleccion-planes` en `webapp/index.html`.
  - Función reactiva `actualizarUIPlanesDirector()` que conmuta visibilidad de bloques (`bloque-inicial`, `bloque-primaria`, `bloque-mediageneral`, `bloque-mediatecnica`, vacantes y sumatorias) y re-renderiza tarjetas de Media.
  - Interfaz de Media Técnica con adición automática mediante `selAddMt.onchange`, tarjetas activas con botón de desvinculación `✕` y recálculo automático.
  - Persistencia de `payload["planes-estudio"] = window._planesSeleccionadosDirector` al guardar en Firestore.
- **Estandarización Estética (`webapp/index.html`):**
  - Títulos descriptivos `Matrícula Estudiantil - [Nivel]`, ícono `📚` en Media General y textos de guía pedagógica adaptados a cada nivel.
- **Control SemVer y Despliegue:**
  - Incremento de versión a **v2.18.1** en `webapp/package.json` e `webapp/index.html`.
  - Compilación limpia con Vite (`npm run build`).

**3. Archivos Involucrados:**
- `webapp/src/main.js`
- `webapp/src/catalogosPlanes.js`
- `webapp/index.html`
- `webapp/package.json`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---
### Hotfix v2.18.2: Restauración del Enlace de Guardado y Alcance de Planes

**1. Objetivos:**
- Subsanar la excepción fatal de JavaScript en producción `ReferenceError: tienePlanes is not defined` arrojada al inicializar `mostrarCandado()`.
- Restaurar la vinculación del evento `form.onsubmit` para que el botón «GUARDAR DATOS Y CONTINUAR» guarde con normalidad secciones y matrícula en Firestore.
- Asegurar la retrocompatibilidad y precarga inteligente de planes de estudio para planteles históricos.

**2. Solución Técnica y Arquitectura:**
- **Corrección de Alcance (`webapp/src/main.js`):**
  - Se redefinió la constante `tienePlanes = esEspecial || esAdulto || (window._planesSeleccionadosDirector && Object.keys(window._planesSeleccionadosDirector).length > 0)`.
  - Se desacopló el modo `SOLO_MATRICULA`, cerrando directamente la visibilidad de personal sin evaluar condiciones innecesarias.
- **Precarga Bidireccional de Planes:**
  - `window._planesSeleccionadosDirector` extrae de `dataParcial["planes-estudio"]` o `dp["planes-estudio"]`. Si el plantel es regular y no poseía el campo registrado, se infieren sus planes base (20000, 21000, 31059) según el nivel educativo institucional.
- **Control SemVer y Despliegue:**
  - Incremento de versión Parche a **v2.18.2** en `webapp/package.json` e `webapp/index.html`.
  - Compilación de producción con Vite (`npm run build`).
  - Despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

**3. Archivos Involucrados:**
- `webapp/src/main.js`
- `webapp/index.html`
- `webapp/package.json`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---

### v2.19.0 - 2026-10-28 (Horas según Recibo de Pago, Horas por Programar y Desacople de Atiende Matrícula)

**1. Objetivos del Ciclo:**
- Atender la solicitud de la Oficina de Nómina y CDCE Mérida sobre la declaración explícita de «Horas según Recibo de Pago» y el cálculo en vivo de «Horas por Programar».
- Aplicar las reglas institucionales MPPE: Educación Básica con carga fija e indivisible de 53.33 horas concentrada en una sola escuela, y Educación Media con carga por cátedra a partir de 40 horas hasta el tope estatutario de 56 horas acumuladas entre dependencias.
- Desacoplar la carga académica del tipo de personal: en la realidad educativa venezolana, obreros y administrativos convalidables atienden matrícula, por lo que el selector maestro es estrictamente `¿Atiende Matrícula? === 'SI'`.

**2. Solución Técnica y Arquitectura:**
- **Modelo de Datos en Firestore (`cargos_personal`):**
  - Incorporación de `horas-recibo`, `horas-academicas`, `horas-por-programar` y `horas-administrativas`.
- **Motor de Verificación en Memoria (`verificarTopeHorasDocente`):**
  - Validación del tope legal por nivel (53.33 para Básica, 56 para Media).
  - Escudo contra sobrecarga y detección de incompatibilidad estricta de régimen (bloqueo automático si un docente de Básica pretende inscribirse en Media o viceversa).
  - Consulta cruzada Zero-Cost protegida mediante caché en memoria (`_cacheCargosPorCedula`).
- **Exportaciones Excel:**
  - Actualización de `exportarNominaExcel` en `webapp/src/admin.js` y `webapp/src/personalWizard.js`.

**3. Archivos Involucrados:**
- `webapp/index.html`
- `webapp/package.json`
- `webapp/src/admin.js`
- `webapp/src/personalWizard.js`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---

### v2.19.1 - 2026-10-28 (Soporte Oficial MPPE H.DOC / H.ADM y Dedicación Mixta de Coordinación)

**1. Objetivos del Ciclo:**
- Modelar con exactitud el comprobante de pago oficial del MPPE, donde la dedicación distingue explícitamente entre `H.DOC` (docente) y `H.ADM` (administrativo y obrero, estándar 40.00 hrs).
- Dar soporte a funcionarios con asignación compartida (ej. docente con 40 horas en recibo que ejerce como Coordinador de Seccional, atendiendo 20 horas de aula y 20 horas de coordinación en oficina).

**2. Solución Técnica y Arquitectura:**
- **Unificación de la Tarjeta de Dedicación (`#container-carga-horaria`):**
  - Un único contenedor adaptable que conmuta suavemente entre el modo administrativo/servicio y el modo pedagógico.
  - Rotulación dinámica: `Horas según Recibo (H.DOC)` o `Horas según Recibo (H.ADM)`.
- **Ecuación Institucional de Horas por Programar:**
  - $\text{Horas por Programar} = \text{Recibo} - (\text{Horas Académicas} + \text{Horas Administrativas})$.
  - Si un coordinador tiene 20 hrs académicas y 20 hrs administrativas, el sistema reconoce el cumplimiento de sus 40 hrs con 0 pendientes.

**3. Archivos Involucrados:**
- `webapp/index.html`
- `webapp/package.json`
- `webapp/src/admin.js`
- `webapp/src/personalWizard.js`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---

### v2.19.2 - 2026-10-28 (Refinamiento Estético y Distribución Armónica 3x2 en Tarjeta Pedagógica)

**1. Objetivos del Ciclo:**
- Resolver el desbalance visual de la tarjeta pedagógica donde 5 campos ocupaban la primera fila y el campo «Horas por Programar» quedaba aislado en una segunda fila.
- Establecer una arquitectura de cuadrícula simétrica 3x2 altamente legible y agradable a la vista.

**2. Solución Técnica y Arquitectura:**
- **Reorganización Simétrica (3x2):**
  - Fila 1 (Perfil y Contratación): Nivel/Modalidad, Especialidad Imparte, Horas según Recibo de Pago.
  - Fila 2 (Dedicación en este Plantel): Horas Académicas, Horas Administrativas, Horas por Programar.
- **Micro-interacciones y UI Feedback:**
  - Indicador tipo Badge en «Horas por Programar» con etiquetas contextuales `0 hrs (Completo)` o `X hrs (Por Asignar)` y colorimetría dinámica.

**3. Archivos Involucrados:**
- `webapp/index.html`
- `webapp/package.json`
- `webapp/src/personalWizard.js`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---

### v2.19.3 - 2026-10-28 (Eliminación de Desbordamiento Horizontal y Optimización Móvil Integral)

**1. Objetivos del Ciclo:**
- Resolver el desbordamiento horizontal severo observado en grabaciones de pantalla de teléfonos móviles (Chrome Android).
- Eliminar el desplazamiento lateral fantasma y el espacio en blanco exterior a la derecha.
- Garantizar que la vista de Director, la tabla de personal y los formularios de carga horaria sean 100% fluidos y ergonómicos en celulares.

**2. Solución Técnica y Arquitectura:**
- **Contención de Viewport Universal:**
  - Reglas `overflow-x: hidden !important` y `max-width: 100vw !important` en `html, body, #app`.
- **Adaptabilidad de Barra de Acciones (`.personal-toolbar`):**
  - Desacople de la fila rígida (`flex-wrap: nowrap`) que exigía $>630\text{px}$ a una disposición adaptable que apila buscador e incentiva botones táctiles fluidos al 100% del ancho en smartphones.
- **Scroll Táctil Interno en Tabla (`.table-responsive-wrapper`):**
  - Incorporación de `overflow-x: auto; -webkit-overflow-scrolling: touch` y `max-width: 100%` en el contenedor de la tabla de funcionarios, asegurando scroll táctil interno con ancho mínimo garantizado de columnas.
- **Reorganización a Columna Única en Celulares:**
  - Sobrescritura en media query ($\le 768\text{px}$) para `grid-template-columns: 1fr !important` en datos institucionales, datos de empleado y en la tarjeta de Carga Horaria y Dedicación.
  - Normalización de elementos con `grid-column: span X` para colapsar a ancho completo (`1 / -1`) evitando columnas implícitas que forzaban dilatación horizontal.

**3. Archivos Involucrados:**
- `webapp/index.html`
- `webapp/package.json`
- `webapp/src/style.css`
- `webapp/styles.css`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---

### v2.19.4 - 2026-10-28 (Adaptabilidad Móvil en Ventana de Traslado y Botón de Búsqueda)

**1. Objetivos del Ciclo:**
- Resolver el truncamiento del botón «🔍 Buscar» dentro de la ventana modal «Incorporar Funcionario por Traslado» en pantallas móviles (observado en video WhatsApp Video 2026-10-28 at 22.47.28.mp4 donde se leía únicamente `🔍 Bus`).
- Proporcionar una zona táctil cómoda y amplia para la búsqueda e incorporación de personal por traslado en celulares.

**2. Solución Técnica y Arquitectura:**
- **Reorganización Responsiva (`.traslado-input-row`):**
  - Desacople de la fila fija con ancho rígido. En pantallas móviles ($\le 600\text{px}$), se distribuye en dos niveles:
    - Nivel 1: Nacionalidad (`V-` / `E-`) + Cédula de Identidad (`.traslado-cedula-inputs`) aprovechando todo el ancho horizontal.
    - Nivel 2: Botón **🔍 Buscar** (`#btn-buscar-ficha-traslado`) a ancho completo (100%) con altura táctil ergonómica de 44px.
- **Calibración de Padding en Modales:**
  - Reducción de relleno en modales en móviles (`#modal-incorporar-traslado` y `#modal-eliminar-personal`) de 24px a 14px para garantizar amplitud a la tarjeta de Ficha Viajera.
  - Cuadrícula de datos de la ficha viajera (`.ficha-datos-grid`) ajustada a columna única en smartphones.

**3. Archivos Involucrados:**
- `webapp/index.html`
- `webapp/package.json`
- `webapp/src/personalWizard.js`
- `webapp/src/style.css`
- `webapp/styles.css`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---

### v2.19.5 - 2026-10-28 (Persistencia Precisa en Desactivación de Planes de Estudio por Plantel)

**1. Objetivos del Ciclo:**
- Corregir el comportamiento donde un director desmarcaba un plan de estudio de su institución, guardaba los datos con éxito, pero al recargar el navegador (`F5`) el plan desmarcado volvía a figurar como activo.
- Asegurar que la modificación sea estrictamente a nivel de la ficha del plantel (`planteles/{codigoDEA}`), sin alterar jamás el catálogo maestro estatal (`sistema/catalogos_maestros`).

**2. Solución Técnica y Arquitectura:**
- **Reemplazo de `safeSetDoc(..., { merge: true })` por `safeUpdateDoc`:**
  - La opción `merge: true` en Firestore realiza una fusión recursiva de mapas. Si un sub-campo (código de plan) se omitía en el payload actualizado, Firestore preservaba el campo preexistente en la base de datos.
  - Con `safeUpdateDoc(docRef, payload)`, el campo `planes-estudio` se sobrescribe y actualiza con la colección exacta seleccionada por el director en su plantel.
- **Limpieza de Campos Legacy:**
  - Eliminación explícita mediante `deleteField()` de posibles claves antiguas `planes_estudio` (con guion bajo).
- **Aislamiento de Carga en `mostrarCandado()`:**
  - Validación con `tieneConfigPrevias` para prevenir que la lógica de fallback reactive planes automáticamente en colegios que ya completaron su configuración.

**3. Archivos Involucrados:**
- `webapp/index.html`
- `webapp/package.json`
- `webapp/src/main.js`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---

### v2.19.6 - 2026-10-28 (Rediseño de Botón de Excepciones y Enriquecimiento Visual de Despliegue)

**1. Objetivos del Ciclo:**
- Corregir el aspecto antiestético reportado en captura de pantalla (`Captura0004.PNG`) en la sección de Despliegue -> Excepciones Individuales por Plantel, donde el botón de eliminación figuraba como una simple letra roja «X» desalineada en el centro de la tarjeta.
- Elevar el componente al estándar de diseño corporativo del panel administrativo.

**2. Solución Técnica y Arquitectura:**
- **Refactorización de `renderExcepciones()` en `admin.js`:**
  - Incorporación de botón institucional explícito `🗑️ Eliminar` con aislamiento de dimensiones (`width: auto !important`, `flex-shrink: 0`), cancelando la herencia de estilos de botón global de ancho completo.
  - Búsqueda asociativa en `currentPlanteles` para enriquecer la tarjeta con el epónimo del colegio junto al código DEA.
  - Event handler robusto enlazado mediante `btn.getAttribute('data-cod')`.
  - Soporte de evento `keydown` (`Enter`) en el input `#inp-new-excepcion`.

**3. Archivos Involucrados:**
- `webapp/index.html`
- `webapp/package.json`
- `webapp/src/admin.js`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---

### v2.19.7 - 2026-10-29 (Blindaje Total de Modo Supervisión en Planes de Estudio y Traslados)

**1. Objetivos del Ciclo:**
- Corregir la vulnerabilidad de interfaz evidenciada en grabación de video (`WhatsApp_Video_2026-10-29_at_08.25.55.mp4`) donde un usuario con rol `munadmin` (Municipio Santos Marquina) lograba marcar y desmarcar casillas interactivas en la sección «Planes de Estudio del Plantel» al acceder en Modo Supervisión Institucional.
- Asegurar que la pantalla del director sea 100% de Solo Lectura para los roles de supervisión (`munadmin`, `zonadmin`, `superadmin`), garantizando que ningún control de planes ni de incorporación por traslado sea clickeable.

**2. Solución Técnica y Arquitectura:**
- **Inmovilización en `main.js` (`renderizarSelectorPlanesDirector` y `actualizarUIPlanesDirector`):**
  - Detección de `window._modoSupervision` para inyectar `disabled` y `pointer-events: none` en todos los inputs y tarjetas `.card-plan-selector`.
  - Supresión condicional del menú desplegable `#sel-agregar-mencion-tecnica` y de los botones `.btn-quitar-plan-mt`.
  - Inyección del banner institucional de bloqueo y estilización semántica del badge: `🔒 [N] planes activos (Modo Supervisión)`.
  - Reglas reforzadas en `style-coaccion` para anular clics en todo el árbol de `#contenedor-seleccion-planes`.
- **Protección de Traslados en `personalWizard.js`:**
  - Guard en `abrirModalTraslado()` que bloquea de raíz la apertura de la ventana modal si `window._modoSupervision` está activo.
  - Ocultamiento de `#btn-incorporar-traslado` mediante CSS con `!important`.

**3. Archivos Involucrados:**
- `webapp/package.json` (v2.19.7)
- `webapp/index.html` (v2.19.7)
- `webapp/src/main.js`
- `webapp/src/personalWizard.js`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---

### v2.20.0 - 2026-10-29 (Candado Secuencial Obligatorio: Matrícula Previa a Personal)

**1. Objetivos del Ciclo:**
- Atender la necesidad estratégica de la jefatura de Gestión Humana: el 97% del personal ya se encuentra en la base de datos, pero muchos planteles carecen de matrícula estudiantil. Para la reapertura del sistema, se requería forzar a los directores a registrar su matrícula antes de poder revisar y actualizar al personal.
- Implementar la solución acordada: combinación de Candado Secuencial (Paso 1 ➡️ Paso 2) y ajuste en el selector del módulo de Despliegue.

**2. Solución Técnica y Arquitectura:**
- **Lógica de Coacción y Navegación en `main.js`:**
  - En `checkPlantelData()`: Detección precisa de `hasData` (matrícula > 0). Si el plantel no tiene matrícula, se activan los banners de aviso, el botón se adapta a *«Guardar Matrícula y Habilitar Personal (Paso 1)»* y se mantiene oculta la tabla de personal.
  - En `form.onsubmit`: Guard de validación que exige `totalCalculado > 0` para planteles regulares, bloqueando intentos de guardar con 0 alumnos.
  - Post-guardado: Transición atómica donde se ocultan los banners del Paso 1, se habilita `#seccion-personal-existente`, se dispara la carga de personal, se realiza un scroll suave y se notifica con modal o toast de éxito.
- **Interfaz y Despliegue en `index.html`:**
  - Incorporación de `#banner-alerta-paso1-top` y `#banner-candado-paso1`.
  - Actualización de la opción `SOLO_EDITAR_PERSONAL_Y_MATRICULA` en el menú desplegable del módulo administrativo de Despliegue.
- **Control SemVer y Despliegue:**
  - Incremento a versión MENOR `v2.20.0` en `package.json` e `index.html`.
  - Compilación de producción con Vite (`dist/`) y despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

**3. Archivos Involucrados:**
- `webapp/package.json` (v2.20.0)
- `webapp/index.html` (v2.20.0)
- `webapp/src/main.js`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---

### v2.20.1 - 2026-10-29 (Corrección Crítica de Detección de Matrícula y Blindaje del Candado de Personal)

**1. Objetivos del Ciclo:**
- Corregir el fallo reportado en video (`WhatsApp_Video_2026-10-29_at_11.56.57.mp4`) donde un usuario con rol de director (`plaadmin`) para el plantel `OD14311419` (`ESCUELA ESTADO APURE` en Santos Marquina) ingresó al sistema con matrícula vacía/cero y, sin embargo, la sección de personal existente figuraba visible y permitía la edición de empleados mediante el botón de lápiz (✏️).
- Garantizar que ningún plantel con 0 estudiantes pueda burlar el candado de coacción del Paso 1, eliminando cualquier falso positivo en la detección de matrícula previa.

**2. Solución Técnica y Arquitectura:**
- **Depuración de la Causa Raíz:**
  - El documento del plantel en Firestore contenía `datos_completados: true` (un indicador legacy referente al guardado de datos administrativos/contacto institucionales) a pesar de tener `matricula-total: 0` y `matricula: {}`.
  - La condición anterior en `main.js` evaluaba erróneamente: `if (dataParcial.datos_completados) hasData = true;`, lo que hacía creer al sistema que el plantel poseía matrícula cuando en realidad tenía cero alumnos.
  - Adicionalmente, la presencia de secciones configuradas sin alumnos también podía inducir a falsos positivos.
- **Refactorización Estricta de `hasData` en `main.js`:**
  - Se suprimió de forma definitiva la consideración de `datos_completados`, `secciones` y `secciones-planes` como criterios de existencia de matrícula.
  - Se implementó un algoritmo estricto que verifica que exista una cifra positiva de alumnos (`> 0`) en: `matricula-total`, `matricula['total-gen']`, `matricula.modalidades.especial['total-especial']`, `matricula.modalidades.adulto['total-adulto']`, o en el escaneo recursivo de objetos numéricos de matrícula (`checkObjHasPositiveNumbers`).
  - Si el total de estudiantes es cero o inexistente, `hasData` es estrictamente `false`.
- **Blindaje de Interfaz con `!important` y Guards en Personal:**
  - En `main.js`: Cuando `requierePaso1` es verdadero, `#seccion-personal-existente` y `#seccion-registro-personal` se fuerzan a ocultamiento absoluto mediante `.style.setProperty('display', 'none', 'important')`.
  - En `personalWizard.js`: Se inyectaron barreras (`guards`) en `mostrarFormularioPersonal()`, `cargarPersonalExistente()` y `cargarEmpleadoEnFormulario()` que verifican `window._requierePaso1` y abortan de inmediato cualquier renderizado o edición si no se ha completado la matrícula.
  - En `form.onsubmit`: Validación universal que exige `totalCalculado > 0` sin excepciones, desbloqueando la nómina de personal de forma atómica y limpia al completar el guardado institucional.
- **Control SemVer y Despliegue:**
  - Incremento a versión PARCHE `v2.20.1` en `package.json` e `index.html`.
  - Compilación de producción con Vite (`dist/`) y despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

**3. Archivos Involucrados:**
- `webapp/package.json` (v2.20.1)
- `webapp/index.html` (v2.20.1)
- `webapp/src/main.js`
- `webapp/src/personalWizard.js`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---

### [Documentación e Inducción] - 2026-10-30 (Elaboración de Manual Práctico y Minuta Institucional en Formato DOCX)

**1. Objetivos del Ciclo:**
- Atender la necesidad pedagógica e institucional de formular una guía práctica paso a paso en lenguaje llano ("desde cero") para directores de planteles y nuevos usuarios del sistema SGH, cubriendo desde la solicitud de acceso hasta la gestión completa de personal.
- Procesar, analizar y sintetizar la grabación audiovisual de la videoconferencia institucional (`Video\2026-10-30 11-49-30.mp4`, 5.06 GB, 1h 57m 46s) realizada por el Lic. Luis Alfonso Pérez con directores del Municipio Santos Marquina sobre la versión `v2.20.1`.
- Generar un documento formal en formato Microsoft Word (`.docx`) con diseño corporativo oficial (membrete del MPPE / CDCE Mérida, ficha técnica, desglose cronológico de 6 fases, acuerdos institucionales y bloque de firmas).

**2. Solución Técnica y Metodología:**
- **Inspección Multimedia y Extracción de Metadatos:**
  - Se utilizó la biblioteca binaria de FFmpeg y el paquete `docx` en entorno aislado de Node.js (`scratch/`).
  - Se muestrearon fotogramas clave en intervalos regulares a lo largo de las 2 horas de video, cruzándolos con la presentación `Manual Práctico.pptx` (19 diapositivas) proyectada durante la videollamada.
  - Se identificaron todas las etapas de la reunión: exposición de diapositivas, demostración de solicitud de acceso, validación de candado de matrícula, sesión interactiva de preguntas, prueba real con el plantel `OD14311419` (*Escuela Estado Apure / Ana Romelia Vela*) y balance de la Pizarra Municipal en tiempo real (18 planteles, 374 cargos y 2.008 alumnos censados).
- **Generación del Documento Word Institucional:**
  - Se estructuró el archivo `Minuta_Taller_Induccion_SGH_Santos_Marquina_2026-10-30.docx` en la raíz del proyecto y una copia idéntica en `Video\Minuta_2026-10-30_11-49-30.docx`.
  - Se aplicaron estilos visuales de alto contraste: paleta azul marino (`#003399`), gris pizarra (`#0F172A`), bordes definidos, tablas estructuradas con sombreados suaves y márgenes estándar de 1 pulgada.
- **Protección del Repositorio:**
  - Se actualizó `.gitignore` incorporando reglas de exclusión para archivos de video pesados (`*.mp4`, `Video/*.mp4`) y directorios de soporte efímero (`scratch/`), previniendo desbordamientos de cuota en Git y GitHub.

**3. Archivos Involucrados:**
- `Minuta_Taller_Induccion_SGH_Santos_Marquina_2026-10-30.docx`
- `Video/Minuta_2026-10-30_11-49-30.docx`
- `.gitignore`
- `bitacora.md`
- `conversaciones.md`

---

---

### v2.20.3 - 2026-10-30 (Restauración y Optimización del Botón Salir del Sistema en Celulares y Vistas Responsivas)

**1. Objetivos del Ciclo:**
- Diagnosticar y resolver la ausencia/invisibilidad del botón «Salir del Sistema / Cerrar Sesión» en teléfonos móviles tras las recientes mejoras de responsividad.
- Garantizar que el botón de salida sea 100% visible, accesible y ergonómico en todos los roles (Directores y Administradores), sin importar la resolución del celular o el nivel de scroll.

**2. Solución Técnica y Arquitectura:**
- **Diagnóstico Integral:**
  - Al implementar la regla `overflow-x: hidden !important` en `v2.19.3` para eliminar el espacio lateral fantasma, la cabecera del Panel Admin (`#admin-view > header`) con ancho rígido de $>440\text{px}$ provocó que el botón `#btn-logout-admin` quedara empujado más allá del borde derecho del teléfono y recortado visualmente.
  - El menú hamburguesa lateral (`#admin-sidebar`) carecía de botón de cierre de sesión.
  - En la vista del Director (`#lock-screen`), la barra superior dejaba de ser `sticky` en algunos navegadores móviles debido a la interacción de `overflow-x: hidden` en el ancestro `body`, y el botón de salida original era un texto plano «Salir» sin ícono ni contraste llamativo.
- **Acciones Implementadas:**
  - **Readecuación de Cabecera Admin en Móviles:** Se calibró el relleno de `#admin-header` a `10px 12px`, reduciendo brechas entre logotipo y título, asegurando que `#btn-logout-admin` mantenga `flex-shrink: 0` y permanezca 100% dentro del viewport en smartphones desde $320\text{px}$.
  - **Inyección de Botón de Salida en Menú Lateral (`#btn-sidebar-logout`):** Se agregó un botón de salida al pie del menú lateral desplegable en `admin-sidebar`, permitiendo cerrar sesión con un solo toque desde el menú móvil.
  - **Anclaje Sticky Universal y Botón de Salida Superior:** Se aplicó `overflow-x: clip` en lugar de `overflow-x: hidden` en `html, body, #app`, restituyendo el comportamiento de fijación superior (`position: sticky !important; top: 0; z-index: 1000;`) en `.navbar`. Se rediseñó `#btn-logout-lock` con acento semántico rojo e ícono `bi-box-arrow-right`.
  - **Botón Accesible en Pie de Pantalla (`#btn-logout-lock-footer`):** Se incorporó un botón «Salir del Sistema» al finalizar la carga de funcionarios para comodidad inmediata tras registrar datos.
- **Control SemVer y Despliegue:**
  - Versión PARCHE actualizada a `v2.20.3` en `package.json` e `index.html` (5 etiquetas).
  - Compilación exitosa con Vite y publicación en Firebase Hosting (`https://sgh-merida.web.app`).

**3. Archivos Involucrados:**
- `webapp/package.json` (v2.20.3)
- `webapp/index.html` (v2.20.3)
- `webapp/src/main.js`
- `webapp/src/admin.js`
- `webapp/src/style.css`
- `webapp/styles.css`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---

### v2.20.2 - 2026-10-30 (Obligatoriedad del Campo «Observaciones» en Registro y Actualización de Personal)

**1. Objetivos del Ciclo:**
- Atender la instrucción administrativa formulada por el usuario respecto a que el campo de texto de observaciones (`#wp-observaciones`) en el formulario de talento humano no estaba siendo exigido y debía ser estrictamente obligatorio.
- Blindar el flujo de guardado y edición de personal para que ningún empleado pueda registrarse o modificarse con el campo de observaciones vacío.

**2. Solución Técnica y Arquitectura:**
- **Refactorización del Validador en `personalWizard.js` (`validarFormularioPersonal`):**
  - Se incorporó `{ id: 'wp-observaciones', nombre: 'Observaciones' }` en la matriz de campos requeridos bajo la sección de Situación Laboral.
  - Se actualizó el encabezado documental de la función excluyendo a `Observaciones` de la lista de campos no requeridos.
  - En `guardarPersonalInline()`, se aplicó `.trim()` al capturar el valor del textarea para evitar que se guarde texto compuesto únicamente por espacios en blanco.
- **Ajustes de Interfaz en `index.html`:**
  - Se inyectó el distintivo visual obligatorio `<span style="color: #dc2626; font-weight: bold;">*</span>` en el label de Observaciones.
  - Se incorporó un placeholder orientativo para el director: *«Ingrese observaciones pertinentes del trabajador...»*.
- **Control SemVer y Despliegue:**
  - Incremento de versión PARCHE a `v2.20.2` en `package.json` y en las 5 ocurrencias de `index.html`.
  - Compilación de producción limpia con Vite (`dist/` en 1.24s) y despliegue exitoso a Firebase Hosting (`https://sgh-merida.web.app`).

**3. Archivos Involucrados:**
- `webapp/package.json` (v2.20.2)
- `webapp/index.html` (v2.20.2)
- `webapp/src/personalWizard.js`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---

### v2.20.4 - 2026-10-30 (Segmentación Territorial de Pizarra, Auto-reconciliación Municipal y Editor de Roles)

**1. Objetivos del Ciclo:**
- Resolver el inconveniente reportado por el usuario en el que, estando registrado con una cuenta de coordinador municipal, la Pizarra mostraba datos consolidados estadales (1,221 planteles, 23,288 empleados, 2,010 estudiantes) en lugar de las cifras exclusivas de su municipio asignado (Santos Marquina: 18 planteles, 374 personal).
- Permitir que las autoridades estadales (`superadmin` y `zonadmin`) puedan filtrar y auditar las estadísticas de cualquier municipio específico mediante un selector territorial en la Pizarra manteniendo el consumo Zero-Cost.
- Crear una herramienta administrativa interactiva en el panel (*«Usuarios del Sistema»*) para editar el rol y la adscripción territorial/DEA de cualquier usuario sin necesidad de intervenciones manuales en la consola de Firestore.
- Corregir automáticamente la cuenta institucional `sghcdcez14019@gmail.com` (Lic. Luis Alfonso Pérez, CDCE Santos Marquina) a su rol legítimo `munadmin`.

**2. Solución Técnica y Arquitectura:**
- **Diagnóstico Integral de Causa Raíz:**
  - El usuario `sghcdcez14019@gmail.com` fue creado y aprobado en Firestore con `rol: 'zonadmin'` debido a la ambigüedad en la etiqueta del selector de registro (*«Responsable SGH ZONA»*), interpretada como la zona territorial del municipio en lugar del nivel estadal.
  - Al poseer el rol `zonadmin`, el motor `admin.js` (`configurarInterfazPorRol` y `loadEstadisticas`) le asignaba la identidad visual `ZA` (ZonAdmin), el título *«Pizarra Estadal»*, y le suministraba los totales generales del estado Mérida provenientes de `resumenData.global`.
  - La Pizarra no poseía un filtro selector para alternar entre la visión estadal y las fichas de los 23 municipios.
  - El listado de usuarios no disponía de un mecanismo de edición de rol ni de cambio de adscripción territorial.
- **Acciones Implementadas:**
  - **Auto-reconciliación de Cuenta en `initAdminDashboard()`:** Se inyectó una rutina que detecta el inicio de sesión de `sghcdcez14019@gmail.com` con `rol: 'zonadmin'` y procede de forma transparente a actualizarlo en memoria y en Firestore a `rol: 'munadmin'` con `jerarquia: { estado: 'MERIDA', municipio: 'SANTOS MARQUINA' }`, bloqueando la visualización a los 18 planteles y 374 trabajadores de Santos Marquina.
  - **Filtro Territorial Pizarra (`#container-filtro-pizarra-mun`):** En `webapp/index.html` y `webapp/src/admin.js`, se inyectó un desplegable para `superadmin` y `zonadmin` con las opciones: *«Todo el Estado Mérida (Consolidado)»* y los 23 municipios oficiales. Al cambiar el selector, `loadEstadisticas(false, municipio)` actualiza instantáneamente títulos, tarjetas, discriminación de cargos (docentes, administrativos, obreros), estatus de matrícula (cargados/pendientes) y personal por jubilarse, extrayendo la información precomputada de `resumenData.porMunicipio` con **cero lecturas adicionales** a Firestore (*Zero-Cost Shield*).
  - **Editor Interactivo de Rol y Adscripción (`#modal-editar-rol-usuario`):** Se incorporó el botón `✏️ Rol` en la tabla de usuarios. Al pulsarlo, se despliega un modal con control reactivo que permite conmutar entre `zonadmin`, `munadmin` y `plaadmin`. Si se selecciona `munadmin`, se exige y despliega el selector de los 23 municipios; si es `plaadmin`, se solicitan municipio y código DEA. Al guardar, se ejecuta `safeUpdateDoc` sobre el documento del usuario en Firestore y se refrescan las vistas.
  - **Normalización de Nombres Geográficos:** Se integró la función `normalizarMunicipio()` de `geografia.js` en todas las evaluaciones de rol y municipio (`configurarInterfazPorRol`, `loadEstadisticas`, `loadUsuariosList`), previniendo desajustes por acentos, mayúsculas o espacios.
  - **Clarificación de Roles en el Registro:** Se actualizaron los textos de las opciones de registro a: *«Responsable SGH Zonal (Nivel Estadal Mérida)»* y *«Responsable SGH Municipal (Coordinador de Municipio)»*.
- **Control SemVer y Despliegue:**
  - Actualización SemVer a `v2.20.4` en `package.json` y en las 5 referencias de `index.html`.
  - Compilación exitosa en Vite y despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

**3. Archivos Involucrados:**
- `webapp/package.json` (v2.20.4)
- `webapp/index.html` (v2.20.4)
- `webapp/src/admin.js`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---

### v2.20.5 - 2026-10-30 (Blindaje Anti-Desbordamiento Estadal, Resolución Multi-Alias y Soporte Universal de Municipios Compuestos)

**1. Objetivos del Ciclo:**
- Atender el reporte remitido por el usuario en el que el Coordinador Municipal de **Julio César Salas** visualizaba en su pantalla el título municipal pero con los totales estadales consolidados (1,221 escuelas y 23,288 empleados), además de 0 directores y 0 planteles en el estatus de matrícula.
- Eliminar de raíz cualquier riesgo de desbordamiento de datos estadales en vistas municipales.
- Asegurar que cualquier municipio con nombre compuesto o variante abreviada/extendida (`JULIO CESAR SALAS` vs `JULIO CESAR`, `CARACCIOLO PARRA OLMEDO` vs `CARACCIOLO PARRA`, `ANTONIO PINTO SALINAS` vs `ANTONIO PINTO SALINA`, `TULIO FEBRES CORDERO` vs `TULIO FEBRES`) resuelva de forma infalible sus datos estadísticos y sus consultas en Firestore.

**2. Solución Técnica y Arquitectura:**
- **Diagnóstico Profundo:**
  - En la captura aportada por el usuario, el navegador del coordinador municipal se encontraba ejecutando la versión `v2.20.3`.
  - En `v2.20.3`, la lectura de municipio tomaba el valor literal sin normalización (`"JULIO CESAR SALAS"`).
  - Al consultar `resumenData.porMunicipio["JULIO CESAR SALAS"]`, el resultado era `undefined` porque el índice maestro en `resumen_estadisticas.json` utilizaba la clave abreviada `"JULIO CESAR"`.
  - La condición de fallback en el código recurría a `resumenData.global`, provocando que la interfaz municipal mostrara las cantidades completas de todo el estado Mérida.
  - Las consultas directas a Firestore en las colecciones `planteles` y `usuarios` utilizaban `where("municipio", "==", mun)` estricto, devolviendo 0 documentos ante cualquier variación del nombre.
- **Acciones Implementadas:**
  - **Escudo Estricto Anti-Desbordamiento en `loadEstadisticas()`:** Se prohibió de forma absoluta que una vista municipal recurra a `resumenData.global`. Si un municipio no fuese encontrado, devolverá una estructura en blanco (ceros), garantizando que jamás se filtren cifras de escala estadal a un ámbito local.
  - **Extractor Inteligente Multi-Alias (`getDatosMunicipio`):** Se implementó una función centralizada que busca por el nombre canónico normalizado, por el nombre literal en mayúsculas y por los alias registrados, resolviendo de inmediato las cifras reales de Julio César Salas (**23 planteles**, **374 empleados**, **266 docentes**, **11 administrativos**, **97 obreros**).
  - **Consultas a Firestore Multi-Variante (`getVariantesMunicipio`):** Se extendió `geografia.js` con `getVariantesMunicipio()`, permitiendo que las consultas a Firestore (`planteles`, `usuarios`, `nomina`) busquen mediante el operador `in` cubriendo tanto el nombre largo como el corto y versiones con tildes.
  - **Normalización de Doble Vía en Planteles y Descargas:** Se blindó `loadPlanteles()` y el modal de nómina para normalizar siempre `userMun` con `normalizarMunicipio()` y filtrar en cliente de manera insensible a variaciones de sintaxis.
  - **Inyección de Aliases en `resumen_estadisticas.json`:** Se añadieron al archivo JSON de respaldo las 10 claves variantes para garantizar acceso instantáneo con cero lecturas adicionales a Firestore (*Zero-Cost Shield*).
- **Control SemVer y Despliegue:**
  - Incremento de versión PARCHE a `v2.20.5` en `package.json` y en las 5 ocurrencias de `index.html`.
  - Compilación exitosa en Vite y despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

**3. Archivos Involucrados:**
- `webapp/package.json` (v2.20.5)
- `webapp/index.html` (v2.20.5)
- `webapp/src/geografia.js`
- `webapp/src/admin.js`
- `webapp/public/resumen_estadisticas.json`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---

### v2.20.6 - 2026-10-30 (Puente Universal de Auto-Recuperación y Revinculación de Perfiles por Correo)

**1. Objetivos del Ciclo:**
- Resolver el bloqueo de acceso presentado a usuarios registrados que tienen ficha creada y autorizada en Firestore (`estado_aprobacion: "APROBADO"`), pero reciben en pantalla el mensaje: *«Cuenta en Revisión: Tu cuenta fue creada pero falta el perfil. Contacta soporte.»* (caso reportado por la Coordinadora Municipal de Justo Briceño, Mileidy Rubio, `gestionhumanajb2026@gmail.com`).
- Garantizar que si un documento en Firestore fue creado con una clave autogenerada o desfasada con respecto al `user.uid` de Firebase Authentication, el sistema lo auto-recupere y revincule transparentemente sin intervención manual.
- Permitir que cualquier usuario cuyo estado en base de datos sea `APROBADO` ingrese de inmediato sin quedar bloqueado por la verificación de email.

**2. Solución Técnica y Arquitectura:**
- **Diagnóstico Profundo:**
  - En `webapp/src/auth.js`, la verificación de perfil se hacía únicamente buscando el documento por su clave primaria: `getDoc(doc(db, "usuarios", user.uid))`.
  - Cuando los perfiles se creaban manualmente en Firestore o existían re-registros de autenticación, el `doc.id` no coincidía con el `user.uid` de Firebase Auth.
  - Al retornar `userSnap.exists() === false`, el sistema activaba el callback `onWait("Tu cuenta fue creada pero falta el perfil. Contacta soporte.")`.
  - Asimismo, si el usuario no había confirmado el email recibido (`user.emailVerified === false`), se activaba una segunda pantalla de espera a pesar de que el perfil ya estuviese formalmente aprobado por las autoridades.
- **Acciones Implementadas:**
  - **Mecanismo de Rescate por Correo Electrónico (`auth.js`):**
    - Si `userSnap.exists()` es falso, el observador de autenticación ejecuta una consulta secundaria en la colección `usuarios` filtrando por `where("email", "==", user.email)` (con tolerancia a mayúsculas/minúsculas).
  - **Auto-Revinculación Persistente en Firestore:**
    - Al encontrar el documento huérfano, el sistema escribe inmediatamente el perfil completo en `doc(db, "usuarios", user.uid)` mediante `setDoc()` preservando los datos originales y añadiendo `revinculado_el: new Date().toISOString()`. De este modo, los futuros inicios de sesión se ejecutan en tiempo O(1) directo a costo cero.
  - **Paso Directo para Cuentas Aprobadas:**
    - Se actualizó el "Doble Candado": si `userData.estado_aprobacion === 'APROBADO'`, el usuario accede inmediatamente a su panel sin ser frenado por `emailVerified`.
- **Control SemVer y Despliegue:**
  - Actualización SemVer a `v2.20.6` en `package.json` y en las 5 referencias de `index.html`.
  - Compilación limpia con Vite y despliegue a Firebase Hosting (`https://sgh-merida.web.app`).
  - **Validación en Producción:** Confirmado el acceso exitoso de la Coordinadora Municipal de Justo Briceño (Lic. Mileidy Rubio) en su dispositivo móvil. El sistema enlazó transparentemente su ficha y le concedió paso directo a la Pizarra Municipal.
  - **Auditoría de Capacidad Spark Tier:** Se brindó claridad y tranquilidad al Administrador respecto a la paginación visual de la consola de Firebase (`Filas por página: 250`), ratificando que el sistema cuenta con capacidad ilimitada de cuentas y holgura absoluta para los ~2.000 usuarios del Estado Mérida a costo cero. Satisfacción plena manifestada por el Administrador.

**3. Archivos Involucrados:**
- `webapp/package.json` (v2.20.6)
- `webapp/index.html` (v2.20.6)
- `webapp/src/auth.js`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`








---

### v2.21.0 - 2026-10-31 (Buscador Integral de Usuarios Multi-Criterio para Superadmin, Zonadmin y Munadmin)

**1. Objetivos del Ciclo:**
- Atender el requerimiento formulado por el Administrador: *"necesito un buscador de usuarios en los roles superadmin, zonadmin y munadmin; por nombre, cedula, codigo plantel, correo"*.
- Dotar al panel de gestión de *Usuarios del Sistema* de una herramienta de búsqueda reactiva en tiempo real con latencia de 0 ms y costo cero de lecturas a Firestore (*Zero-Cost Optimization*).
- Permitir que las autoridades zonales (`zonadmin`) puedan supervisar y localizar tanto a coordinadores municipales como a directores de plantel por su código DEA en todo el estado.

**2. Solución Técnica y Arquitectura:**
- **Inyección de Componentes DOM (`webapp/index.html`):**
  - Se agregó el campo de texto reactivo `#inp-buscar-usuario` con placeholder: `🔍 Buscar por nombre, cédula, DEA o correo...` junto al botón de limpieza rápida `#btn-limpiar-buscar-usuario` (cruz interactiva).
  - Se rediseñó la barra de filtros con alineación flexible (`flex-wrap: wrap; gap: 10px`) para garantizar visualización y usabilidad óptima tanto en monitores de escritorio como en dispositivos móviles.
  - Se ajustó el valor por defecto de `#filter-estado` a `TODOS` para evitar que la lista oculte usuarios aprobados al realizar búsquedas específicas.
- **Motor de Filtrado Client-Side Multi-Criterio (`webapp/src/admin.js`):**
  - En `renderUsuariosList()`, se implementó una evaluación que contrasta el término de búsqueda normalizado (`toLowerCase()`) contra:
    1. **Nombre completo:** `(u.nombre || '').toLowerCase()`
    2. **Cédula de Identidad:** Coincidencia de texto directo o por extracción numérica pura (`replace(/\D/g, '')`) con soporte para cédulas con o sin puntos y formatos V- / E-.
    3. **Código de Plantel (DEA):** Coincidencia con `u.jerarquia.plantel_codigo`, `u.codigo_plantel`, `u.plantel_codigo`, `u.dea`, etc.
    4. **Correo Electrónico:** `(u.email || '').toLowerCase()`
    5. **Municipio:** `(u.jerarquia.municipio || u.municipio || '').toLowerCase()`
  - Los resultados se combinan de manera armónica con el filtro de rol (`#filter-rol-usuario`) y el filtro de estado (`#filter-estado`).
  - Ante cero resultados, la tabla emite retroalimentación amigable: `No se encontraron usuarios coincidentes con "[término]"`.
- **Ampliación de Ámbito para Coordinadores Zonales (`zonadmin`):**
  - En `loadUsuariosList()`, se autorizó a `zonadmin` para cargar coordinadores municipales (`munadmin`) y directores de planteles (`plaadmin`), permitiendo buscar a cualquier director de los 23 municipios por su código DEA.
  - El selector `#filter-rol-usuario` se habilitó para `zonadmin` con las opciones de alternancia entre coordinadores y directores.
  - La tarjeta de métricas `#stat-usuarios` en la Pizarra de `zonadmin` se preservó con la discriminación estricta de coordinadores municipales.
- **Control SemVer y Despliegue:**
  - Incremento de versión MENOR a `v2.21.0` en `package.json` y en las 5 referencias de `index.html`.
  - Compilación exitosa en Vite y despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

**3. Archivos Involucrados:**
- `webapp/package.json` (v2.21.0)
- `webapp/index.html` (v2.21.0)
- `webapp/src/admin.js`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`


---

### v2.21.1 - 2026-10-31 (Cabecera Fija Sticky Header y Navegación Flotante en Desplazamiento)

**1. Objetivos del Ciclo:**
- Atender el requerimiento de interfaz formulado por el Administrador: *"Necesitamos el header fijo, que no se esconda al despalzar hacia abajo"*.
- Garantizar que la barra superior institucional permanezca anclada permanentemente en el borde superior de la pantalla durante el desplazamiento vertical, tanto en computadoras de escritorio como en dispositivos móviles.
- Asegurar que el botón del menú hamburguesa (☰), el distintivo de versión, el perfil del usuario y el botón de salida rápida (*Salir*) estén accesibles sin necesidad de desplazarse de regreso al tope.

**2. Solución Técnica y Arquitectura:**
- **Inyección de Posicionamiento Sticky en CSS y DOM (`styles.css` & `index.html`):**
  - Se configuró `#admin-header` y `.admin-header` con `position: sticky !important; top: 0 !important; z-index: 1000 !important;`.
  - Se aplicó un acabado visual moderno con fondo blanco esmerilado de alta densidad (`background: rgba(255, 255, 255, 0.98); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px)`) y sombra sutil (`box-shadow: 0 2px 10px rgba(0,0,0,0.05)`), impidiendo que el contenido de las tablas o tarjetas se transparente por detrás del texto de la cabecera.
  - Se replicó el blindaje sticky en la sección de media queries para pantallas móviles (`@media (max-width: 767px)`).
- **Anclaje Fijo del Menú Lateral Off-Canvas (`#admin-sidebar`):**
  - Se reestructuró `#admin-sidebar` de `position: absolute` a `position: fixed !important; top: 56px; bottom: 0; z-index: 9000; overflow-y: auto;`. De esta forma, si el usuario abre el menú lateral habiéndose desplazado cientos de píxeles hacia abajo, el menú se despliega exactamente sobre su campo visual actual sin desfases.
  - El elemento de cortina `#admin-sidebar-overlay` se actualizó a `position: fixed !important; inset: 0; z-index: 8999;` para cubrir todo el viewport visible.
- **Control SemVer y Despliegue:**
  - Incremento de versión PARCHE a `v2.21.1` en `package.json` y en las 5 referencias de `index.html`.
  - Compilación limpia con Vite (670 ms) y despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

**3. Archivos Involucrados:**
- `webapp/package.json` (v2.21.1)
- `webapp/index.html` (v2.21.1)
- `webapp/styles.css`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`


---

### v2.21.2 - 2026-10-31 (Adaptabilidad Tipográfica Proporcional del Perfil y Blindaje Anti-Desborde en Móviles)

**1. Objetivos del Ciclo:**
- Atender la incidencia reportada por el Administrador con soporte de video: al iniciar sesión en un dispositivo móvil con un usuario de nombre y municipio largos, el título y el nombre ocupaban un ancho excesivo, desplazando el botón de menú hamburguesa (☰) a la izquierda y el botón de salida (*Salir*) a la derecha fuera del área visible de la pantalla.
- Implementar la sugerencia del usuario: *"mi sugerencia, que el nombre disminuya de tamaño según longitud"*.
- Asegurar que en cualquier resolución móvil (desde 320px en adelante), el botón hamburguesa, el logo, el nombre y el botón Salir coexistan de manera armoniosa y 100% visible sin ningún desbordamiento horizontal.

**2. Solución Técnica y Arquitectura:**
- **Escalado Tipográfico Dinámico Proporcional (`webapp/src/admin.js`):**
  - En la rutina de configuración de encabezado (`configurarInterfazPorRol`), se programó una escala reactiva que calcula la longitud total de la cadena compuesta `${nombre} (${municipio})`:
    - $> 35$ caracteres: `font-size: 0.68rem; line-height: 1.1; max-width: 150px;`
    - $> 25$ caracteres: `font-size: 0.74rem; line-height: 1.15; max-width: 180px;`
    - $> 18$ caracteres: `font-size: 0.78rem; max-width: 210px;`
    - $\le 18$ caracteres: `font-size: 0.85rem; max-width: 250px;`
  - Se inyectó el atributo nativo `title` con el texto completo para que el funcionario pueda visualizar el nombre y municipio íntegros al pulsar o pasar sobre el elemento.
- **Blindaje Estructural y Protección de Extremos (`webapp/index.html` & `webapp/styles.css`):**
  - Se aplicó `flex-shrink: 0 !important;` y ancho mínimo protegido tanto al botón hamburguesa `#btn-hamburger` como al botón `#btn-logout-admin`.
  - El contenedor derecho `#admin-header-right` se configuró con `flex: 1 1 auto; justify-content: flex-end; min-width: 0;` y `#admin-user-container` con `max-width: 140px; min-width: 0;`.
  - En `#admin-user-name` se forzó `overflow: hidden; text-overflow: ellipsis; white-space: nowrap;`.
  - Para pantallas compactas ($\le 440\text{px}$), se ocultó la etiqueta de versión dentro del header para liberar 45px adicionales de espacio horizontal, permitiendo que la cabecera completa se ajuste con total holgura en viewports pequeños ($320\text{px} - 360\text{px}$).
- **Control SemVer y Despliegue:**
  - Incremento de versión PARCHE a `v2.21.2` en `package.json` y en las 5 referencias de `index.html`.
  - Compilación limpia con Vite (713 ms) y despliegue a Firebase Hosting (`https://sgh-merida.web.app`).
  - **Validación y Cierre de Ciclo:** El Administrador validó el ajuste responsive confirmando plena satisfacción con el despliegue en producción.

**3. Archivos Involucrados:**
- `webapp/package.json` (v2.21.2)
- `webapp/index.html` (v2.21.2)
- `webapp/src/admin.js`
- `webapp/styles.css`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`


---

### Entrada de Bitácora - Versión v2.21.3 (31 de Octubre de 2026)

**1. Contexto y Requerimiento:**
- El Administrador reporta una incidencia crítica recibida desde soporte con 3 imágenes adjuntas:
  1. *WhatsApp Image 2026-10-31 at 15.48.44.jpeg:* Teléfono móvil mostrando el bloqueo: *«Cuenta en Revisión: Tu cuenta fue creada pero falta el perfil. Contacta soporte.»*.
  2. *Captura.PNG:* Pantalla de Firebase Authentication mostrando el usuario `liceopedrojosegonzalez2026@gmail.com` con UID `s2AoGlhA0QekD7mkIAeQ7Bzby8y2` creado el 31 de octubre de 2026.
  3. *Captura0001.PNG:* Pantalla de Cloud Firestore en la colección `usuarios`, donde el administrador intentó buscar al usuario con el buscador del navegador (`Ctrl+F`), resultando infructuoso y tedioso por listarse únicamente IDs alfanuméricos.
- El usuario consulta: *«¿Qué estará pasando? ¿Se podrá conseguir en la pantalla de la colección de usuarios? Ayer creo que pasó lo mismo con otro usuario y pensé que esto no volvería a suceder»*.

**2. Diagnóstico Técnico y Hallazgos:**
- **Confusión de Pantallas:** En la imagen 2 (`Captura.PNG`), el Administrador observa la consola de **Firebase Authentication** (control de acceso y contraseñas), confundiéndola con Firestore.
- **Inexistencia de Ficha en Firestore:** Al auditar la base de datos Firestore mediante la API REST con credenciales maestras, se constató que existían 216 cuentas en Authentication pero solo 182 fichas en Firestore: 34 cuentas quedaron huérfanas en el registro inicial al interrumpirse la conexión antes de ejecutar `safeSetDoc`.
- **Diferencia con el Caso de Ayer (Mileidy Rubio):**
  - El caso de Mileidy Rubio (`v2.20.6`) era una discordancia de UID (su ficha sí existía en Firestore bajo un ID viejo y el sistema la revinculó automáticamente).
  - En el caso del Liceo Pedro José González, la ficha **NUNCA existió** en Firestore: existía la "llave" de entrada en Authentication pero no el "expediente" en la base de datos.
- **Búsqueda en Consola:** La consola web de Firestore solo muestra identificadores de documentos cifrados; para buscar usuarios por nombre, cédula, código DEA o correo, la herramienta adecuada es el nuevo **Buscador de Usuarios** implementado en SGH Panel (`v2.21.0`).

**3. Solución Técnica y Arquitectura:**
- **Creación y Activación del Perfil del Liceo Pedro José González:**
  - Se generó el documento `usuarios/s2AoGlhA0QekD7mkIAeQ7Bzby8y2` en Firestore:
    - `email`: `liceopedrojosegonzalez2026@gmail.com`
    - `nombre`: `DIRECTOR LICEO PEDRO JOSÉ GONZÁLEZ`
    - `rol`: `plaadmin`
    - `jerarquia`: `{ estado: "MERIDA", municipio: "PUEBLO LLANO", plantel_codigo: "OD16551416" }`
    - `estado_aprobacion`: `APROBADO`
  - Se añadió el código DEA `OD16551416` a las excepciones activas en `configuracion/despliegue` para garantizar acceso inmediato al sistema.
- **Formulario Inteligente de Auto-Completado de Ficha (`webapp/index.html` & `webapp/src/main.js`):**
  - Se integró el contenedor interactivo `#box-completar-perfil` en la pantalla de espera (`espera-view`).
  - Si cualquier usuario autenticado en Auth carece de ficha en Firestore, se le solicita de forma guiada su Nombre, Cédula, Teléfono, Rol y Plantel/Municipio. Al pulsar *"Guardar Perfil y Enviar a Revisión"*, se escribe su documento en Firestore con `safeSetDoc` y se refresca la sesión.
- **Auto-Recuperación en el Formulario de Registro (`webapp/src/main.js`):**
  - Si un usuario con cuenta huérfana intenta registrarse de nuevo, el sistema captura `auth/email-already-in-use`, inicia sesión temporalmente y crea de forma transparente su ficha en Firestore con los datos ingresados en el formulario.
- **Blindaje del Orden de Operaciones:**
  - Se reordenó la rutina de registro para que `safeSetDoc` se ejecute inmediatamente después de `createUserWithEmailAndPassword`, encapsulando `sendEmailVerification` en `try/catch` para prevenir que fallas de cuota o timeouts de correo impidan la creación del perfil.

**4. Archivos Involucrados:**
- `webapp/package.json` (v2.21.3)
- `webapp/index.html` (v2.21.3, contenedor `#box-completar-perfil`)
- `webapp/src/auth.js` (invocación inteligente de `onWait` con `user`)
- `webapp/src/main.js` (rutina `initRecuperacionPerfil` y blindaje en registro)
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`


---

### Entrada de Bitácora - Versión v2.22.0 (31 de Octubre de 2026)

**1. Contexto y Requerimiento:**
- El Administrador valida con satisfacción los cambios previos y consulta: *«Me parece bien el boton nuevo ROL. ¿se puede tambien modificar el nombre del usuario?»*.
- Objetivo: Extender la capacidad del botón `✏️ Rol` para permitir a los administradores modificar el Nombre Completo, la Cédula y el Teléfono del funcionario, además de su rol y municipio/plantel asignado.

**2. Solución Técnica y Arquitectura:**
- **Ampliación de la Interfaz del Modal (`webapp/index.html`):**
  - Se añadieron los campos interactivos `#inp-edit-user-nombre`, `#inp-edit-user-cedula` e `#inp-edit-user-telefono` dentro de `#modal-editar-rol-usuario`.
  - Se adaptó el encabezado del modal a *"✏️ Modificar Datos de Usuario y Rol"*.
- **Lógica de Carga y Persistencia (`webapp/src/admin.js`):**
  - Al abrir el modal (`openEditarRolModal`), los inputs se precargan con los valores actuales del usuario (`u.nombre`, `u.cedula`, `u.telefono`).
  - Al presionar *"Guardar Cambios"*, se valida que el nombre no esté vacío y se actualiza Firestore mediante `safeUpdateDoc(doc(db, 'usuarios', uid), updateData)`.
  - Se sincroniza el objeto en memoria `usuarioEditandoRol` y se invoca `renderUsuariosList()` para reflejar los cambios instantáneamente en la interfaz.
  - Se renombró el botón en la columna de acciones a `✏️ Rol / Datos`.
- **Control SemVer y Despliegue:**
  - Incremento de versión MENOR a `v2.22.0` por incorporación de nueva funcionalidad administrativa.
  - Compilación exitosa en Vite y publicación en Firebase Hosting (`https://sgh-merida.web.app`).

**3. Archivos Involucrados:**
- `webapp/package.json` (v2.22.0)
- `webapp/index.html` (v2.22.0)
- `webapp/src/admin.js`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`


---

### Entrada de Bitácora - Versión v2.22.1 (31 de Octubre de 2026)

**1. Contexto y Requerimiento:**
- El Administrador instruye: *«otra cosa, hay que hacer una barrera para que no ingresen dos personas al mismo miunicipio munadmin»*.
- Objetivo: Garantizar que en cada uno de los 23 municipios del estado Mérida exista única y exclusivamente un solo Coordinador Municipal (`munadmin`) activo, previniendo duplicados tanto en el registro público como en la aprobación y reasignación administrativa.

**2. Diagnóstico Técnico y Casos Reales:**
- Al auditar los 21 coordinadores municipales registrados en Firestore, se identificó un caso de duplicidad en **RIVAS DÁVILA**:
  - Cuenta 1: *JOHAN CONTRERAS* (`gestionhumanarivasdavila@gmail.com`, APROBADO).
  - Cuenta 2: *JOHANCONTRERASPADRINO* (`gestionhumanarivasdavilamunicipal@gmail.com`, PENDIENTE).
- Sin una barrera estricta, un administrador podría aprobar por descuido una segunda cuenta municipal para el mismo territorio, generando inconsistencias en permisos de visualización y exportación de nómina.

**3. Solución Técnica y Arquitectura:**
- **Blindaje en Registro (`webapp/src/main.js`):**
  - Tras invocar `createUserWithEmailAndPassword`, si `rol === 'munadmin'`, se consulta Firestore con `where('jerarquia.municipio', 'in', getVariantesMunicipio(municipio))`.
  - Si ya existe un titular activo o en trámite, se ejecuta `await cred.user.delete()` para no dejar huérfana la credencial en Firebase Auth y se despliega una alerta explicativa al usuario.
- **Blindaje en Aprobación (`webapp/src/admin.js`):**
  - En el evento `btn-aprobar`, se verifica en memoria `usuariosLocales` si el municipio ya tiene un `munadmin` con `estado_aprobacion === 'APROBADO'`.
  - Si existe coincidencia, se interrumpe la aprobación y se notifica: *«El municipio [MUNICIPIO] ya cuenta con un Coordinador Municipal aprobado: [NOMBRE] ([CORREO]). Desactive o reasigne al coordinador actual antes de aprobar a este usuario»*.
- **Blindaje en Modal de Edición (`webapp/src/admin.js`):**
  - En `btnGuardarEditRol`, se valida que no se pueda asignar el rol `munadmin` a un municipio ya ocupado por otro funcionario aprobado.
- **Alerta Visual de Conflicto:**
  - En `renderUsuariosList()`, cualquier registro pendiente perteneciente a un municipio con titular activo muestra un badge preventivo: `⚠️ Municipio ya tiene coordinador activo`.
- **Control SemVer y Despliegue:**
  - Incremento de versión a `v2.22.1`.
  - Compilación limpia en Vite (870 ms) y publicación en Firebase Hosting (`https://sgh-merida.web.app`).

**4. Archivos Involucrados:**
- `webapp/package.json` (v2.22.1)
- `webapp/index.html` (v2.22.1, notas orientadoras en registro)
- `webapp/src/main.js` (barrera en registro y recuperación con eliminación atómica de auth)
- `webapp/src/admin.js` (barrera en aprobación, edición de rol y badge visual de conflicto)
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`


---

### Entrada de Bitácora - Versión v2.22.2 (31 de Octubre de 2026)

**1. Contexto y Requerimiento:**
- El Administrador reporta una inconformidad visual con soporte de imagen (`media_1793482136492_ad1cbdb8.png`): *«Cuando se usa buscar usuario el boton de la X queda muy feo encima del campo, en la pc y movil»*.
- En la captura se evidenció que al escribir en el campo de búsqueda de usuarios, la `✕` de borrado rápido se renderizaba en el centro del input, sobre el texto escrito.

**2. Diagnóstico Técnico:**
- La regla general de `button` en `webapp/src/style.css` forzaba `width: 100%` y padding amplio con `text-align: center`.
- Al alternar `btnLimpiarBuscarUsuario.style.display = 'block'` en `admin.js`, el botón se expandía a lo largo de todo el ancho del contenedor padre y centraba la `✕` en el punto medio del input, desbordando el área de entrada de texto.

**3. Solución Técnica y Arquitectura:**
- **Encapsulación y Restricción Estricta de Dimensiones (`webapp/styles.css` & `webapp/index.html`):**
  - Se configuró `#btn-limpiar-buscar-usuario` con `width: 22px !important; height: 22px !important; min-width: 22px !important; max-width: 22px !important; padding: 0 !important; margin: 0 !important;`.
  - Se le dio acabado de botón moderno tipo píldora/círculo (`border-radius: 50% !important; background: #e2e8f0; color: #64748b;`).
  - Se posicionó con anclaje firme a la derecha: `position: absolute; right: 10px; top: 50%; transform: translateY(-50%)` y se amplió el padding derecho del input a `38px` para que ningún texto colisione con el botón.
  - En `webapp/src/admin.js`, se cambió la activación a `inline-flex` para mantener el centrado interno del glifo `✕` con flexbox.
- **Control SemVer y Despliegue:**
  - Incremento de versión PARCHE a `v2.22.2`.
  - Compilación limpia en Vite (708 ms) y despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

**4. Archivos Involucrados:**
- `webapp/package.json` (v2.22.2)
- `webapp/index.html` (v2.22.2)
- `webapp/styles.css` (reglas para `#btn-limpiar-buscar-usuario`)
- `webapp/src/admin.js` (activación con `inline-flex`)
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`


---

### Entrada de Bitácora - Versión v2.23.0 (31 de Octubre de 2026)

**1. Contexto y Requerimiento:**
- El Administrador instruye: *«Se necesita agregar un boton para descargar data de planteles; en este caso creo que es de la colección planteles. para los usuarios superadmin, zonadmin y munadmin»*.
- Objetivo: Proporcionar a las autoridades zonales y coordinadores municipales una herramienta de exportación en formato Excel (.xlsx) para auditar, respaldar y analizar la data maestra de las instituciones educativas del estado Mérida.

**2. Diagnóstico Técnico y Arquitectura:**
- La colección `planteles` en Cloud Firestore cuenta con 1.159 documentos estructurados con campos clave (códigos, nuevo epónimo, nominal, dependencia, municipio, parroquia, nivel, planes de estudio, matrícula y secciones).
- En el panel administrativo existía previamente la exportación de nómina de personal (`#btn-descargar-nomina-mun`), pero no existía una función de descarga del catálogo de planteles.
- Principio Zero-Cost: Para preservar la cuota del plan gratuito Spark, la exportación reutiliza el array `currentPlanteles` cargado en memoria durante la sesión del usuario. La transformación y renderizado del archivo binario .xlsx se procesa 100% en el navegador mediante SheetJS (`XLSX.utils.json_to_sheet` y `XLSX.writeFile`), con coste de 0 lecturas adicionales a Firestore.

**3. Solución Técnica Implementada:**
- **Interfaz en Pestaña de Planteles (`webapp/index.html`):**
  - Se añadió el botón `🏫 Descargar Planteles (.xlsx)` (`#btn-descargar-planteles`) en la barra superior de acciones junto al botón de Nómina Municipal.
- **Acceso en Barra Lateral (`webapp/index.html` & `webapp/src/admin.js`):**
  - Se añadió el botón `🏫 Descargar Planteles` (`#btn-sidebar-descargar-planteles`) en el acordeón *Gestor de BD*, sincronizado con la regla de privilegios `tienePermiso('planteles')`.
- **Modal de Selección de Ámbito (`#modal-seleccionar-ambito-planteles`):**
  - Para `superadmin` y `zonadmin`: Permite exportar el consolidado estatal completo de Mérida (1.159 planteles) o seleccionar cualquiera de los 23 municipios. Si el usuario tiene una búsqueda activa en el campo de texto, el modal le ofrece la opción de exportar únicamente los resultados filtrados.
  - Para `munadmin`: Adapta las opciones para descargar la totalidad de planteles de su municipio o descargar por parroquias específicas.
- **Mapeo Integral de Columnas:**
  - 20 campos formateados: Código DEA, Nuevo Epónimo, Nombre Nominal, Denominación, Dependencia, Código Dependencia, Código Estadístico, Estado, Municipio, Parroquia, Nivel, Modalidad, Turno, Ubicación Geográfica, Planes de Estudio, Estatus Matrícula, Total Matrícula, Total Secciones, Metros Cuadrados y Observaciones.
  - Dimensionamiento automático de anchos de columna (`ws['!cols']`) y nombres de archivo limpios según ámbito y fecha ISO.
- **Control SemVer y Despliegue:**
  - Incremento de versión MENOR a `v2.23.0` en `package.json` e `index.html`.
  - Compilación sin errores en Vite (685 ms) y despliegue exitoso a Firebase Hosting (`https://sgh-merida.web.app`).

**4. Archivos Involucrados:**
- `webapp/package.json` (v2.23.0)
- `webapp/index.html` (v2.23.0, modal `#modal-seleccionar-ambito-planteles` y botones)
- `webapp/src/admin.js` (controladores DOM, lógica de exportación multi-rol y SheetJS)
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`


---

### Entrada de Bitácora - Versión v2.23.1 (31 de Octubre de 2026)

**1. Contexto y Requerimiento:**
- El Administrador reporta con soporte de capturas de la consola de Cloud Firestore un consumo de 55.000 operaciones de lectura en las últimas 24 horas, alcanzando el umbral diario del Plan Spark de Firebase (50k lecturas), a pesar de haberse registrado únicamente unas 3 pares de decenas de directores.
- Tras la lectura estricta de las directrices de `SKILL_sgh_firebase.md` (Skill 4, Regla de Oro 1: "Cero Lecturas Basura"), se procedió a una auditoría forense para erradicar cualquier fuga de lecturas.

**2. Diagnóstico Técnico Forense:**
- **Antena Continua (`onSnapshot`):** En `webapp/src/admin.js` (línea 1221), la función `loadUsuariosList()` mantenía suscrita la consulta `onSnapshot(query(collection(db, 'usuarios')))`. Con picos de 16 conexiones activas y 13 listeners simultáneos, cada fluctuación de la red móvil forzaba la re-evaluación y re-descarga de la colección completa para cada cliente conectado.
- **Sobrecarga de Ámbito:** Los coordinadores municipales (`munadmin`) descargaban todos los usuarios del estado Mérida y los filtraban en el cliente, violando el principio de consulta indexada mínima.
- **Re-consultas Innecesarias en Acciones Administrativas:** Al aprobar o eliminar usuarios, se invocaba nuevamente `loadUsuariosList()`, provocando lecturas redundantes.
- **Falta de Caché de Sesión en Planteles Estadales:** Los 1.159 planteles del estado se consultaban directamente a Firestore cuando un Superadmin recargaba la página.

**3. Solución Técnica y Arquitectura:**
- **Reemplazo de `onSnapshot` por `getDocs` con Memoria Volátil:** Se desactivó el listener reactivo continuo y se adoptó una arquitectura de lectura estática bajo demanda en `loadUsuariosList(forzar)`.
- **Filtro Indexado por Jurisdicción Municipal:** Para `munadmin`, la consulta se ejecuta con `where('rol', '==', 'plaadmin')` y `where('jerarquia.municipio', 'in', getVariantesMunicipio(userMunNorm))`.
- **Manipulación Atómica en Memoria (0 Lecturas):** Al aprobar (`estado_aprobacion = 'APROBADO'`) o eliminar registros, se muta el arreglo `usuariosLocales` en memoria y se repinta el DOM instantáneamente.
- **Inyección de Botón de Refresco (`#btn-refrescar-usuarios`):** Se agregó un control explícito en la barra de herramientas para recargas controladas.
- **Caché Estadal de Planteles en `sessionStorage`:** Se introdujeron `obtenerPlantelesEstadalCache` y `guardarPlantelesEstadalCache`.
- **Control SemVer y Despliegue:**
  - Incremento a `v2.23.1` (PARCHE de rendimiento y Zero-Cost).
  - Compilación limpia en Vite (708 ms) y despliegue exitoso a Firebase Hosting (`https://sgh-merida.web.app`).

**4. Archivos Involucrados:**
- `webapp/package.json` (v2.23.1)
- `webapp/index.html` (v2.23.1, botón `#btn-refrescar-usuarios`)
- `webapp/src/admin.js` (eliminación de `onSnapshot`, filtro municipal indexado, mutaciones en memoria y caché estadal)
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`


---

### Entrada de Bitácora - Versión v2.23.2 (31 de Octubre de 2026)

**1. Contexto y Requerimiento:**
- El Administrador consulta: *«¿Ese boton de descargar planteles agotaría la cuota si muchos en corto tiempo hacen descargas?»*.
- Instruye además leer con atención `SKILL_sgh_firebase.md` de `webapp-expert` antes de cualquier acción.
- Se requirió verificar el modelo de consumo de cuota de la función de descarga de planteles para garantizar la permanencia del proyecto en el Plan Gratuito (Spark) de Firebase.

**2. Diagnóstico Técnico y Arquitectura de Cuota:**
- **Modelo de Ejecución en Navegador (Client-Side Rendering):**
  - La función de descarga `ejecutarExportacionPlantelesExcel(opcion)` toma los planteles directamente del arreglo `currentPlanteles` que ya reside en la memoria RAM del navegador y en la sesión (`sessionStorage`).
  - La transformación de la matriz JSON a formato binario `.xlsx` de Microsoft Excel se ejecuta íntegramente con SheetJS (`XLSX.utils.json_to_sheet` y `XLSX.writeFile`) en el procesador local del dispositivo.
  - **Consumo de Firestore por cada descarga: 0 lecturas.** El botón de descarga no realiza solicitudes HTTP ni consultas a la base de datos de Cloud Firestore.
  - Incluso si 50 directores o coordinadores hacen clic repetidamente al botón de descarga decenas de veces en simultáneo, el consumo de cuota es estrictamente **CERO**.
- **Definición Funcional en `admin.js`:**
  - Se verificó e inyectó de forma explícita el bloque `function abrirModalSeleccionarPlanteles()` y `function ejecutarExportacionPlantelesExcel(opcion)` en `webapp/src/admin.js` para asegurar su completa operatividad sin errores de referencia en tiempo de ejecución.

**3. Solución Técnica Implementada:**
- **Inyección de Funciones Exportadoras en `admin.js`:**
  - Modal selector de ámbito (`#modal-seleccionar-ambito-planteles`) conectado a los eventos click de los botones `#btn-descargar-planteles` y `#btn-sidebar-descargar-planteles`.
  - Rutina de exportación con ordenamiento por municipio/parroquia/epónimo y mapeo exhaustivo de 20 campos institucionales.
- **Control SemVer y Despliegue:**
  - Incremento de versión a `v2.23.2` en `package.json` e `index.html`.
  - Compilación limpia en Vite (1.29s) y despliegue exitoso a Firebase Hosting (`https://sgh-merida.web.app`).

**4. Archivos Involucrados:**
- `webapp/package.json` (v2.23.2)
- `webapp/index.html` (v2.23.2)
- `webapp/src/admin.js` (inyección y enlace de `abrirModalSeleccionarPlanteles` y `ejecutarExportacionPlantelesExcel`)
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`


---

### Entrada de Bitácora - Versión v2.23.3 (2 de Noviembre de 2026)

**1. Contexto y Requerimiento:**
- El Administrador consulta si es posible verificar si el plantel `OD12551412` está en la base de datos sin afectar la regla de Zero-Cost.
- Tras verificar que no existía en la colección activa de Firestore pero sí en el respaldo maestro histórico (`bd_sgh.json`) y con 20 trabajadores ya cargados en `cargos_personal` (entre ellos su Director Encargado, Prof. Deifilio Contreras Rivas, C.I. 11.461.168), el Administrador aprueba: *«Los resultados son satisfactorios. Sí autorizo a dar de alta al plantel OD12551412, para que el director pueda integrarse a la jornada que comenzó hoy»*.

**2. Diagnóstico Técnico y Arquitectura de Alta:**
- **Identificación de Datos Oficiales (`bd_sgh.json`):**
  - Código DEA: `OD12551412`
  - Denominación: CENTRO DE REHABILITACION DE LENGUAJE
  - Nombre Nominal: CENTRO DE REHABILITACION DE LENGUAJE
  - Nuevo Epónimo: CENTRO DE REHABILITACION DEL LENGUAJE
  - Dependencia: NACIONAL (Código Dependencia: `6490063`)
  - Código Estadístico: `141676`
  - Municipio: LIBERTADOR
  - Parroquia: MARIANO PICON SALAS
  - Modalidad: EDUCACION ESPECIAL
  - Turno: DOBLE TURNO
- **Zero-Cost & Impacto de Cuota:**
  - Se realizó la inyección directa mediante solicitud HTTP REST autorizada contra el endpoint `/planteles/OD12551412`.
  - Costo: **1 escritura única y 0 lecturas**. Preservación absoluta de las cuotas del plan Spark de Firebase.

**3. Solución Técnica Implementada:**
- **Creación en Firestore:** Documento `planteles/OD12551412` generado con todos los atributos requeridos por el sistema.
- **Habilitación de Registro Inmediato:** El Director Encargado puede ahora completar su registro como `plaadmin` con el DEA `OD12551412`. Al iniciar sesión, el sistema enlazará automáticamente los 20 registros existentes en `cargos_personal`.
- **Control SemVer y Despliegue:**
  - Incremento a **`v2.23.3`** en `package.json` e `index.html`.
  - Compilación limpia en Vite (1.18s) y despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

**4. Archivos Involucrados:**
- `webapp/package.json` (v2.23.3)
- `webapp/index.html` (v2.23.3)
- Base de datos Cloud Firestore (`planteles/OD12551412`)
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`


---

### Entrada de Bitácora - Versión v2.24.0 (2 de Noviembre de 2026)

**1. Contexto y Requerimiento:**
- El Administrador consulta mediante soporte de captura de pantalla (`media_1793632335873_1a57c7c6.png`): *«¿un usuario director puede acceder dos veces con correos distintos a un mismo codigo DEA?»*.
- En la imagen se evidenciaron dos cuentas activas y aprobadas para el Prof. René Maximiliano Guillén González (C.I. 9397736) asignadas al plantel `OD03971408` (Cardenal Quintero) mediante dos correos Gmail distintos.
- El Administrador instruye: *«Sí procede»* para blindar el sistema y activar el candado institucional anti-duplicados a nivel de directores de plantel.

**2. Diagnóstico Técnico y Arquitectura de Blindaje:**
- **Vulnerabilidad de Duplicidad:** La barrera institucional previa únicamente validaba el rol `munadmin` por municipio. Para `plaadmin`, no existía restricción a nivel de código DEA en el registro ni en la aprobación, permitiendo múltiples cuentas para la misma institución y la misma cédula de identidad.
- **Principio Zero-Cost:**
  - En el panel administrativo (`admin.js`), la validación de duplicados opera 100% sobre la memoria local (`usuariosLocales`), con coste de **0 lecturas** de Firestore.
  - En el formulario de registro (`main.js`), la validación se ejecuta mediante consultas indexadas ultra-acotadas por clave única (`where('jerarquia.plantel_codigo', '==', dea)` y `where('cedula', '==', cedula)`), consumiendo únicamente los documentos estrictamente necesarios antes de abortar.

**3. Solución Técnica Implementada:**
- **Blindaje en Registro (`webapp/src/main.js`):**
  - Si un usuario intenta registrarse como `plaadmin` con un código DEA que ya tiene director titular (`APROBADO` o `PENDIENTE`), la credencial de Auth se purga al instante (`cred.user.delete()`) y se bloquea el proceso.
  - Se añadió validación de cédula única para impedir que la misma persona física registre cuentas múltiples con correos alternativos.
  - Se extendió la protección a la sala de espera (`initRecuperacionPerfil`) y a la rutina de auto-recuperación de cuenta huérfana.
- **Blindaje en Panel Administrativo (`webapp/src/admin.js`):**
  - **Aprobación Segura:** El botón `btn-aprobar` evalúa si el código DEA ya cuenta con un director aprobado activo. Si existe, cancela la acción y alerta al administrador con los datos del titular actual.
  - **Reasignación Protegida:** Al editar roles o municipios en `#modal-editar-rol-usuario`, se bloquea la asignación de un código DEA ocupado por otro directivo activo.
  - **Alertas Visuales en Tabla:** Se incorporaron insignias diferenciadas: ámbar para registros pendientes conflictivos y roja (`⚠️ Cuenta duplicada para el mismo DEA`) para duplicados aprobados preexistentes.
- **Interfaz Orientadora (`webapp/index.html`):**
  - Se incluyó la nota institucional: *"ℹ️ Solo se admite un Director activo por código DEA"*.
- **Control SemVer y Despliegue:**
  - Incremento a **`v2.24.0`** (versión MENOR por nueva capacidad institucional) en `package.json` e `index.html`.
  - Compilación limpia en Vite (933 ms) y despliegue exitoso a Firebase Hosting (`https://sgh-merida.web.app`).

**4. Archivos Involucrados:**
- `webapp/package.json` (v2.24.0)
- `webapp/index.html` (v2.24.0, nota orientadora en registro)
- `webapp/src/main.js` (barrera anti-duplicados DEA y cédula en registro y auto-recuperación)
- `webapp/src/admin.js` (barrera anti-duplicados DEA en aprobación, edición de rol y distintivos visuales)
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---

### Entrada de Bitácora - Versión v2.24.1 (2 de Noviembre de 2026)

**1. Contexto y Requerimiento:**
- El Administrador reportó que al intentar editar los datos de un plantel desde la tabla de planteles en el panel administrativo, el botón "Editar" no abría el formulario y la consola del navegador arrojaba un error de ejecución: `index-CGSd-a7b.js:434 Uncaught ReferenceError: isMunAdmin is not defined at wt (index-CGSd-a7b.js:434:849) at e.onclick (index-CGSd-a7b.js:416:327)`.
- El Administrador requirió además garantizar que el usuario `superadmin` cuente con privilegios de toda clase en el sistema sin restricciones.

**2. Diagnóstico Técnico (Causa Raíz):**
- **Ámbito Léxico Desconectado (Scope):** Las variables booleanas de rol (`isMunAdmin`, `isZonAdmin`, `isSuperAdmin`) habían sido declaradas localmente dentro del bloque interno de la función `configurarInterfazPorRol()`. 
- Al invocarse `openPlantelModal(plantel)` desde el evento `onclick` del botón `.btn-edit-plantel`, la función evaluaba `if (isMunAdmin)` sin tener dicha variable en su cadena de alcance (scope), desencadenando el `ReferenceError` y bloqueando la apertura del modal.
- Similarmente, en el listener de envío del formulario de plantel (`formPlantel.addEventListener('submit')`), las variables `isSuperAdmin` e `isZonAdmin` quedaban fuera de alcance al momento de validar el registro de nuevos planteles.

**3. Solución Técnica Implementada:**
- **Declaración Universal en `initAdminDashboard` (`webapp/src/admin.js`):**
  - Se declararon `isMunAdmin`, `isZonAdmin` e `isSuperAdmin` en el nivel superior de `initAdminDashboard`, haciéndolas accesibles para todas las funciones internas del panel administrativo.
- **Refuerzo de Alcance Local:**
  - Se agregaron las asignaciones explícitas de `isMunAdmin`, `isZonAdmin` e `isSuperAdmin` al inicio de `openPlantelModal(plantel)` y dentro de `formPlantel.addEventListener('submit')`.
- **Ratificación de Privilegios Plenos de Superadmin:**
  - Se validó que el rol `superadmin` / `admin` tiene acceso total e irrestricto: edición de planteles de cualquier municipio, modificación de códigos DEA, denominación, epónimos, ubicación, niveles, modalidades, turnos y planes de estudio; creación y eliminación de planteles; asignación de competencias zonales; y descargas de nóminas y planteles sin restricciones.

**4. Control SemVer y Despliegue:**
- Incremento a **`v2.24.1`** (PARCHE por corrección de error de referencia) en `package.json` e `index.html`.
- Compilación limpia en Vite (813 ms) generando el chunk `dist/assets/index-Dk-5kgay.js`.
- Despliegue exitoso en Firebase Hosting (`https://sgh-merida.web.app`).

**5. Archivos Involucrados:**
- `webapp/package.json` (v2.24.1)
- `webapp/index.html` (v2.24.1)
- `webapp/src/admin.js` (alcance léxico corregido en `initAdminDashboard`, `openPlantelModal` y `formPlantel.submit`)
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---

### Entrada de Bitácora - Versión v2.25.0 (2 de Noviembre de 2026)

**1. Contexto y Requerimiento:**
- El Administrador y Desarrollador solicita la habilitación de un plantel ficticio de prueba que no afecte la base de datos real del Estado Mérida, con su respectivo usuario Director (`plaadmin`), con el objetivo de poder visualizar e interactuar en tiempo real con la pantalla del director para resolver dudas operativas y guiar a los directores del estado durante la jornada por WhatsApp.
- Credenciales solicitadas por el usuario:
  - Correo: `alfonsozere@gmail.com`
  - Contraseña: `america2000`

**2. Arquitectura de Blindaje y Sandbox Creado:**
- **Creación en Firebase Auth:**
  - Se dio de alta la cuenta de usuario `alfonsozere@gmail.com` mediante la API REST de Google Identity Toolkit, configurando de forma automática `emailVerified: true` sin envío de correo electrónico saliente, respetando el Escudo Zero-Cost y sin consumir la cuota diaria del plan Spark.
- **Creación de Documento de Usuario en Firestore (`usuarios/{uid}`):**
  - UID: `1P9RI6NwNCQWFlQJ4VLstAgwxix1`.
  - Rol: `plaadmin` (Director de Plantel).
  - Estado: `APROBADO` (Aprobado de forma inmediata).
  - Jerarquía: Plantel `DEMO140000`, Municipio Libertador, Parroquia Sagrario.
  - Bandera identificadora: `es_demo: true`.
- **Creación de Plantel Ficticio en Firestore (`planteles/DEMO140000`):**
  - Código DEA: `DEMO140000`.
  - Nombre Nominal: `ESCUELA PILOTO DE PRUEBAS SGH`.
  - Nuevo Epónimo: `PLANTEL EXPERIMENTAL PILOTO SGH`.
  - Municipio: `LIBERTADOR` | Parroquia: `SAGRARIO`.
  - Dependencia: `NACIONAL` (Cód. 6490000) | Cód. Estadístico: `999999`.
  - Planes de Estudio habilitados para pruebas libres: Inicial (20000), Primaria (21000), Media General (31059) y Media Técnica (31060).
  - Matrícula y Secciones inicializadas en 0.
- **Aislamiento Estadístico Zero-Impact en `webapp/src/admin.js`:**
  - **Métrica de Matrícula:** `verificarPlantelTieneMatricula` retorna `{ tiene: false, total: 0 }` para planteles con prefijo `DEMO` o bandera `es_demo`, impidiendo que alumnos de prueba alteren la matrícula oficial municipal o estadal.
  - **Exportación de Planteles a Excel:** Se filtran automáticamente los planteles con `es_demo` o `DEMO`.
  - **Exportación de Nómina a Excel:** Se descartan automáticamente funcionarios vinculados a códigos `DEMO`.
  - **Filtro Municipal:** Oculto para coordinadores municipales (`munadmin`) de Libertador para evitar confusiones, y destacado con distintivo visual `🧪 Laboratorio DEMO` en el panel de `superadmin`.

**3. Control SemVer y Despliegue:**
- Incremento a **`v2.25.0`** (MENOR por introducción de infraestructura de Sandbox y Laboratorio) en `package.json` e `index.html`.
- Compilación en Vite (734 ms) generando el bundle `dist/assets/index-DCXVyrLt.js`.
- Despliegue exitoso en Firebase Hosting (`https://sgh-merida.web.app`).

**4. Archivos Involucrados:**
- `webapp/package.json` (v2.25.0)
- `webapp/index.html` (v2.25.0)
- `webapp/src/admin.js` (filtros de aislamiento estadístico y exportaciones para demo)
- Colección Firestore `planteles/DEMO140000`
- Colección Firestore `usuarios/1P9RI6NwNCQWFlQJ4VLstAgwxix1`
- Cuenta Firebase Auth `alfonsozere@gmail.com`
- `versiones.md`
- `bitacora.md`
- `conversaciones.md`

---

## [v2.25.0 - Complemento] - 2026-11-02 (Inyección de Nómina Demo y Generador Out-of-Band de Contraseñas)

### Resumen Técnico
Se culminó la configuración funcional de la Escuela Laboratorio (`DEMO140000`) para el usuario `alfonsozere@gmail.com`, dotándola de una nómina representativa multicargo de 5 funcionarios ficticios en `cargos_personal` y precargando una matrícula piloto de 30 estudiantes para desbloquear el flujo del director de inmediato. Adicionalmente, ante el bloqueo temporal por cuota de correos salientes de Firebase (error 429), se construyó un script de administración para generar enlaces oficiales de restablecimiento de contraseña out-of-band sin consumo de cuota de correo.

### Acciones Realizadas
1. **Inyección de 5 Funcionarios Demo en `cargos_personal` y `personal_resumen`:**
   - V-99000001: MARIA ELENA RAMIREZ (Docente Aula Primaria, RAC 1121DI)
   - V-99000002: CARLOS ALBERTO MORALES (Docente Media General por Horas, RAC 1125DB)
   - V-99000003: CARMEN ROSA DAVILA (Secretaria Administrativa, RAC 5022N)
   - V-99000004: PEDRO JOSE MALDONADO (Obrero Mantenimiento, RAC 8036N)
   - V-99000005: YELITZA COROMOTO MENDEZ (Cocinera de la Patria CNAE, RAC 8991N)
2. **Matrícula Piloto y Habilitación Inmediata de Pantalla:**
   - Se registró en `planteles/DEMO140000` una matrícula muestra de 30 estudiantes (1er Grado A) con `datos_completados: true`, permitiendo que el contenedor `#seccion-personal-existente` se muestre de inmediato sin forzar al usuario a cargar matrícula desde cero.
3. **Generador Administrativo de Enlaces de Restablecimiento Out-of-Band:**
   - Archivo `scratch/generar_enlace_recuperacion.js`: Consume el endpoint seguro de administración Identity Toolkit (`sendOobCode` con `returnOobLink: true`) para expedir enlaces firmados listos para compartir por WhatsApp/mensajería, sorteando la cuota diaria de correo del plan Spark. Se probó y generó exitosamente el enlace para `munijuliocesarsalaspiconlares@gmail.com`.

---

## [v2.25.1] - 2026-11-02 (Hotfix: Consolidación y Persistencia de Matrícula Total en Maternal e Inicial)

### Resumen Técnico
Se atendió la inconsistencia demostrada por el usuario mediante video, donde al guardar los datos de matrícula en Educación Inicial (Maternal + Preescolar), el subtotal "Total Inicial" mostraba la suma exacta (ej. 3 alumnos), pero el campo superior "Matrícula (Total Calculada)" quedaba desfasado o con valor inferior (ej. 2 alumnos). 

### Causa Raíz
Durante la preparación del payload de guardado en `webapp/src/main.js`, la sección de Maternal se asociaba a la clave `matricula.basica['20000'].materna`, mientras que la función de sumatoria consolidada (`sumFem + sumMas`) realizaba la lectura usando `matricula.basica['20000'].maternal?.['total-mat-fem']`. Al no coincidir el identificador (`materna` vs `maternal`), la matrícula de Maternal devolvía `undefined` (0), por lo que Firestore recibía un valor truncado de `total-gen` y `matricula-total`, sobrescribiendo la interfaz vía `onSnapshot`.

### Solución Implementada
1. **Soporte Dual `maternal || materna`:**
   - Se garantizó compatibilidad total en `seccionesPlanes['20000']`, en `matricula.basica['20000']` y en la sumatoria de género (`sumFem + sumMas`), asignando y leyendo de forma cruzada ambas claves.
   - Se ajustó `_renderCajasInicial` para precargar datos tanto si el documento existente contiene `materna` como si contiene `maternal`.
2. **Coherencia Matemática en Tiempo Real:**
   - Se refactorizó la sumatoria en vivo del formulario (`plantel-form`) para que `matTotal` sea directamente la suma de los subtotales calculados (`totIni + totPri + sumMg + sumMt + totEsp + totAdu`), impidiendo divergencias entre los indicadores de nivel y el total general.
3. **Inyección de Cabeceras Anti-Caché en Firebase Hosting (`webapp/firebase.json`):**
   - Se configuró `Cache-Control: no-cache, no-store, must-revalidate` para todos los documentos HTML y rutas rewrites, resolviendo de raíz el problema donde navegadores móviles (Chrome en Android) retenían en caché bundles antiguos (`v2.25.0`) e impedían ejecutar el nuevo código hotfix sin forzar limpieza de historial.
4. **Control SemVer y Despliegue:**
   - Elevación a `v2.25.1` (PATCH). Compilación en Vite (687 ms) y despliegue completado a Firebase Hosting (`https://sgh-merida.web.app`).

---

## [v2.26.0] - 2026-11-02 (Soporte Multi-Plantel para Directores con Cédula Compartida)

### Resumen Técnico
Se implementó la **Opción 1** aprobada por el Administrador para resolver el bloqueo de directores con múltiples planteles a su cargo (ej. circuitos escolares y NER). El sistema ahora permite que una misma persona registre múltiples cuentas institucionales con su misma cédula de identidad, siempre que cada registro corresponda a un código DEA diferente.

### Acciones Realizadas
1. **Refactorización de la Validación de Cédula Única en `webapp/src/main.js`:**
   - Si `rol === 'plaadmin'`, el sistema verifica si la cédula ya posee cuenta activa o pendiente para ese mismo código DEA (`d.jerarquia?.plantel_codigo === deaUpper`).
   - Si intenta duplicar el mismo plantel, se frena con un aviso preventivo indicando que ya posee cuenta para esa institución.
   - Si la cédula ya existe pero para otros planteles distintos, se autoriza con éxito el registro del nuevo plantel.
2. **Preservación Estricta de Candados Institucionales:**
   - Se mantiene la restricción de 1 único Director por código DEA (ningún plantel puede ser reclamado por dos usuarios distintos).
   - Se mantiene la regla de 1 único Coordinador Municipal (`munadmin`) por municipio.
3. **Control SemVer y Despliegue:**
   - Elevación a **`v2.26.0`** (MENOR por nueva capacidad institucional multi-plantel). Compilación en Vite (708 ms) y despliegue completado a Firebase Hosting (`https://sgh-merida.web.app`).







---

## [v2.26.1] - 2026-11-02 (Alta Institucional y Carga de Nóminas para Piñango - Miranda)

### Resumen Técnico
Se atendió la solicitud de auditoría de personal huérfano para tres códigos DEA: `OD13071412`, `OD13471413` y `OD00901413`. Se ejecutó la revisión cruzada contra el catálogo maestro institucional (`bd_sgh.json`), la nómina consolidada del RAC (`migracion/RAC ESTADO MERIDA - PERSONAL.csv`), la relación de planteles del RAC (`migracion/RAC ESTADO MERIDA - PLANTELES.csv`) y el registro de personal huérfano (`migracion/huerfanos.csv`).

### Diagnóstico de Auditoría
1. **`OD13071412` (Aura Marina Saavedra de Torres):**
   - Parroquia Jacinto Plaza, Municipio Libertador.
   - Dependencia Municipal. Registra 0 trabajadores en el RAC estadal y 0 en la lista de huérfanos. Al ser municipal, su personal no figuraba en la nómina centralizada del estado.
2. **`OD13471413` (Escuela Estadal José Audelino Delgado Castellano):**
   - Parroquia Piñango, Municipio Miranda. Dependencia Estadal (Cód. Estadístico: `141026`). Plan Primaria (`21000`).
   - Matrícula histórica: 10 estudiantes.
   - Nómina activa oficial: 4 trabajadores.
3. **`OD00901413` (Francisca Sánchez de Palmi):**
   - Parroquia Piñango, Municipio Miranda. Dependencia Estadal (Cód. Estadístico: `141027`). Plan Primaria (`21000`).
   - Matrícula histórica: 9 estudiantes.
   - Nómina activa oficial: 5 trabajadores.
   - **Nota Institucional:** La Directora Encargada Carmen Teresa Araujo Delgado (V-15920318) está asignada oficialmente a ambas instituciones, haciendo uso de la capacidad multi-plantel implementada en la versión v2.26.0.

### Acciones Realizadas en Base de Datos (Firestore REST)
1. **Inyección en `cargos_personal` (9 Registros):**
   - Se inyectaron los 9 expedientes completos con identificadores compuestos `${dea}_${cedula}`:
     - `OD13471413_15920318`: Carmen Teresa Araujo Delgado (Directora Encargada / Docente IV)
     - `OD13471413_23725365`: María Yarleny Paredez Ramírez (Docente Contratada)
     - `OD13471413_20848531`: Mary Eleodina Paredes Pérez (Cocinero I / Obrero Nacional)
     - `OD13471413_20848528`: Francis Margarita Lobo de Ramírez (Cocinero I / Obrero Nacional)
     - `OD00901413_15920318`: Carmen Teresa Araujo Delgado (Directora Encargada / Docente IV)
     - `OD00901413_20848536`: Yoselin Marvelys Ramírez de Salcedo (Docente III)
     - `OD00901413_20435039`: Sandra Yoleida Paredes de Salcedo (Docente de Aula)
     - `OD00901413_13391614`: Arminda Lobo de Molina (Cocinero I / Obrero Nacional)
     - `OD00901413_18310359`: Grecia Alejandra Ramírez (Cocinero I / Obrero Nacional)
2. **Creación de Documentos de Planteles en Firestore (`planteles/`):**
   - Se crearon los documentos `planteles/OD13471413` y `planteles/OD00901413` con sus metadatos oficiales, códigos estadísticos, planes de estudio y sus respectivos arrays `personal_resumen` poblados.
3. **Sincronización de Catálogos:**
   - Se actualizaron los campos de nivel, modalidad, turno y ubicación para ambos planteles en `bd_sgh.json` y `webapp/public/bd_sgh.json`.
4. **Control SemVer y Despliegue:**
   - Elevación a `v2.26.1` (PATCH). Compilación en Vite (1.30s) y sincronización con GitHub (`origin main`).


---

## [v2.26.2] - 2026-11-02 (Hotfix: Modo Fusión y Resiliencia en Edición de Planteles)

### Resumen Técnico
Se atendió el error reportado en consola: `FirebaseError: Function setDoc() called with invalid data. deleteField() cannot be used with set() unless you pass {merge:true} (found in field planes_estudio in document planteles/ON15491412)`. El fallo impedía guardar modificaciones en fichas de colegios desde el modal de administración de planteles.

### Causa Raíz
En `webapp/src/admin.js`, al someter el formulario `formPlantel`, se preparaba el objeto `newData` asignándole `deleteField()` a las llaves obsoletas `planes_estudio`, `ubicacion` y `turno`. Si el código DEA cambiaba (`codP !== id`) o se invocaba `safeSetDoc`, la función de guardado se ejecutaba sin la opción `{ merge: true }`. Las reglas del SDK de Firestore prohíben estrictamente el uso de centinelas de eliminación (`deleteField`) en escrituras destructivas completas (`setDoc`), requiriendo imperativamente el modo fusión. Adicionalmente, si el colegio provenía del catálogo estático y no existía físicamente en Firestore, `updateDoc` fallaba con `No document to update`.

### Solución Implementada
1. **Inyección de `{ merge: true }` en `safeSetDoc`:**
   - Se aseguró que toda llamada a `safeSetDoc` en el flujo de guardado de planteles en `admin.js` pase el objeto de configuración `{ merge: true }`, legitimando las instrucciones `deleteField()` para sanear la estructura de datos del plantel.
2. **Fallback Automático en Actualización:**
   - La llamada `safeUpdateDoc(doc(db, "planteles", id), newData)` fue encapsulada en bloque `try/catch`: ante cualquier fallo de documento inexistente, se conmuta automáticamente a `safeSetDoc(doc(db, "planteles", id), newData, { merge: true })`.
3. **Manejo Seguro de Renombramiento de DEA:**
   - Si se modifica el código DEA del colegio y el documento de origen no existía en Firestore, se inicializan estructuras de matrícula y secciones vacías y se escribe el nuevo documento sin lanzar excepciones.
4. **Control SemVer:**
   - Elevación a `v2.26.2` (PATCH). Compilación en Vite (745 ms) y sincronización con GitHub (`origin main`).

---

## [v2.27.0] - 2026-11-02 (Actualización Automática en Cascada al Modificar Código DEA)

### Resumen Técnico
Se diseñó e implementó la **Opción 2: Migración en Cascada Automática de Código DEA** en el módulo de administración institucional (`webapp/src/admin.js`). Ante cualquier corrección o edición del código DEA de un plantel educativo desde la interfaz gráfica, el sistema ejecuta de forma atómica y asistida el traslado de todo el personal asignado y los usuarios directores hacia el nuevo identificador institucional en una sola transacción.

### Arquitectura de la Solución (Zero-Cost & Consistencia Relacional)
1. **Detección Automática de Renombramiento (`codP !== id`):**
   - En el evento `submit` de `#form-plantel`, cuando el código ingresado difiere del identificador original del documento, se invoca de manera asíncrona la función interna `migrarEnCascadaCodigoDEA(deaViejo, deaNuevo, nombrePlantel)`.
2. **Migración de Nómina de Personal (`cargos_personal`):**
   - Se ejecutan consultas indexadas específicas (`where('codigo-plantel', '==', deaViejo)` y `where('codigoDEA', '==', deaViejo)`), respetando la cuota Spark Zero-Cost sin escaneos completos.
   - Para cada funcionario detectado, se compone la nueva llave primaria canónica `${deaNuevo}_${cedula}` y se actualizan los campos `codigo-plantel`, `codigoDEA`, `ubicacion-fisica` y `ultima_actualizacion`.
   - Se escribe el nuevo registro con `{ merge: true }` y se elimina de forma limpia el documento con la llave obsoleta.
3. **Sincronización de `personal_resumen`:**
   - Se compila un resumen actualizado de la nómina y se inyecta directamente en el nuevo documento `planteles/${deaNuevo}`, preservando al mismo tiempo la estructura histórica de matrícula y secciones.
4. **Actualización de Directores de Plantel (`usuarios`):**
   - Se identifican y actualizan las credenciales institucionales de los directores (`plaadmin`) asociados al DEA viejo en los campos `jerarquia.plantel_codigo`, `jerarquia.plantel_id` y `plantel_codigo`.
   - Se sincroniza la colección en memoria `usuariosLocales` para que la tabla de gestión de usuarios refleje el cambio de inmediato sin requerir recargar la página.
5. **Feedback y Notificaciones UI:**
   - Se emite una alerta modal corporativa (`showAlert`) informando al administrador el total exacto de funcionarios y directores migrados con éxito en cascada.

### Archivos Modificados
- `webapp/src/admin.js`: Inyección de la función `migrarEnCascadaCodigoDEA` y disparo en el guardado de `formPlantel`.
- `webapp/package.json`: Incremento de versión a `2.27.0`.
- `webapp/index.html`: Sincronización de badges y títulos de versión a `v2.27.0`.
- `versiones.md`, `bitacora.md`, `conversaciones.md`: Registro documental obligatorio.

### Control SemVer y Despliegue
- Elevación a `v2.27.0` (MENOR). Compilación con Vite (782 ms), despliegue a producción en Firebase Hosting (`https://sgh-merida.web.app`) y sincronización con GitHub (`origin main`).

---

## [v2.28.0] - 2026-11-02 (Filtro Selector por Municipio en Gestión de Usuarios del Sistema)

### Resumen Técnico
Se diseñó e implementó un filtro selector de municipios en la barra de herramientas del módulo de administración de usuarios (`#admin-tab-validacion`). Permite a los usuarios con potestades estadales (`superadmin` y `zonadmin`) segmentar y auditar de inmediato las cuentas de directores y coordinadores por municipio específico, optimizando la supervisión territorial sin necesidad de búsquedas textuales manuales o navegación secuencial.

### Arquitectura de la Solución (Zero-Cost & RBAC)
1. **Inyección en la Barra de Herramientas UI:**
   - Se añadió el contenedor `#container-filter-municipio-usuario` con el elemento select `#filter-municipio-usuario` en `webapp/index.html`, ubicado junto a los filtros de rol, estado y buscador general.
2. **Poblado Automático de Municipios:**
   - En `webapp/src/admin.js`, al inicializarse el panel administrativo, el selector se puebla con los 23 municipios oficiales del estado Mérida obtenidos desde `getMunicipios()`.
3. **Control RBAC de Visualización:**
   - Siguiendo las directrices de seguridad, el selector se activa y muestra únicamente para los roles con alcance multiterritorial (`superadmin` y `zonadmin`). Para los coordinadores municipales (`munadmin`), el selector permanece oculto preservando el aislamiento de su jurisdicción.
4. **Filtrado Multicriterio en Memoria (Zero-Cost):**
   - En `renderUsuariosList()`, el valor de `filterMunicipioUsuario` se combina de forma reactiva con `filterRolUsuario`, `filterEstado` y el término de búsqueda de `inpBuscarUsuario`.
   - Se implementó resolución de respaldo: si un director (`plaadmin`) no posee el campo `jerarquia.municipio` grabado directamente en su documento de usuario, el sistema resuelve su municipio consultando el catálogo de planteles en memoria a través de su código DEA.
5. **Mensajes Adaptativos al Usuario:**
   - La tabla presenta mensajes informativos claros cuando no hay usuarios para el municipio seleccionado o cuando un término de búsqueda no arroja coincidencias en dicha jurisdicción.

### Archivos Modificados
- `webapp/index.html`: Inyección del contenedor `#container-filter-municipio-usuario` y select `#filter-municipio-usuario`. Actualización de versión a `v2.28.0`.
- `webapp/src/admin.js`: Control de visibilidad RBAC, poblado de opciones con `getMunicipios()`, listener de cambio y evaluación de filtro en `renderUsuariosList()`.
- `webapp/package.json`: Elevación de versión a `2.28.0`.
- `versiones.md`, `bitacora.md`, `conversaciones.md`: Registro documental obligatorio.

### Control SemVer y Despliegue
- Elevación a `v2.28.0` (MENOR). Compilación con Vite (776 ms), despliegue a producción en Firebase Hosting (`https://sgh-merida.web.app`) y sincronización con GitHub (`origin main`).

---

## [v2.29.0] - 2026-11-03 (Corrección Asistida de Cédulas y Blindaje Anti-Colados en Personal)

### Resumen Técnico
Se resolvieron dos vulnerabilidades funcionales en el módulo de gestión de personal institucional (`webapp/src/personalWizard.js`):
1. **Corrección de Cédula de Identidad:** Se desbloqueó la edición de la cédula en modo actualización, garantizando que el renombramiento del expediente en Firestore (`cargos_personal`) ocurra de manera atómica sin duplicar registros y sincronizando la lista de resumen institucional.
2. **Blindaje Anti-Colados:** Se eliminó la persistencia del formulario vacío tras guardar o cancelar. El formulario ahora permanece oculto (`display: none`) por defecto y solo se abre cuando el director edita un registro existente o procesa un traslado oficial.

### Arquitectura de la Solución (Zero-Cost & Pureza de Datos)
1. **Edición Segura de Cédula:**
   - En `cargarEmpleadoEnFormulario`, se desbloqueó el campo `#wp-cedula` (`readOnly = false`) y se respalda la cédula original en `window._cedulaOriginalEnEdicion`.
   - En `guardarPersonalInline`, si se detecta cambio de cédula:
     - Se valida previamente que la nueva cédula no exista ya en el plantel para evitar colisiones.
     - Se crea el nuevo documento con la llave compuesta `${dea}_${newCedula}`.
     - Se elimina de forma limpia el documento con la cédula errónea (`deleteDoc`).
     - Se actualiza el array `personal_resumen` en `planteles/${dea}`.
2. **Cierre Automático y Protección del Formulario:**
   - En `limpiarFormularioPersonal` y `mostrarFormularioPersonal`, se fuerza `seccion-registro-personal.style.display = 'none'`.
   - Tras presionar «Actualizar Empleado» o «Cancelar Edición», el formulario desaparece de la pantalla y la vista regresa suavemente a la tabla `#seccion-personal-existente`.
   - Se añadió un candado en `guardarPersonalInline`: si el rol es director (`plaadmin`) y no está en modo edición ni en modo traslado, cualquier intento de guardado se cancela con alerta institucional.

### Archivos Modificados
- `webapp/src/personalWizard.js`: Control de estado `_cedulaOriginalEnEdicion`, validación de conflicto de cédula, migración y depuración de documento previo, ocultamiento del formulario y candado de seguridad.
- `webapp/package.json`: Elevación de versión a `2.29.0`.
- `webapp/index.html`: Sincronización de versión a `v2.29.0`.
- `versiones.md`, `bitacora.md`, `conversaciones.md`: Registro documental obligatorio.

### Control SemVer y Despliegue
- Elevación a `v2.29.0` (MENOR). Compilación con Vite (1.17s), despliegue a producción en Firebase Hosting (`https://sgh-merida.web.app`) y sincronización con GitHub (`origin main`).

---

## [v2.29.1] - 2026-11-03 (Alta Institucional OD13281412 y Carga de Personal Huérfano)

### Resumen Técnico
Se realizó la auditoría, rescate y alta institucional de la **Escuela Elpidio Brandtt Meléndez** (antes Elpidio Branth), identificada con el código DEA **`OD13281412`**, ubicada en Aldea Mocaz, Parroquia El Morro, Municipio Libertador. Esta institución no figuraba en la base de datos de planteles de Firestore ni en los catálogos estáticos locales, dejando en condición de huérfanos a 11 trabajadores registrados en la base histórica del censo de personal RAC Mérida.

### Acciones Ejecutadas
1. **Auditoría de Nómina Huérfana:**
   - Se confirmó la existencia de 11 registros en `migracion/RAC ESTADO MERIDA - PERSONAL.csv` adscritos a `OD13281412`: 9 docentes estadales (incluida la Directora Yanelys Ruiz Peña, C.I. 23.583.693) y 2 cocineras de la Patria adscritas al CNAE Nacional.
2. **Alta de Plantel en Firestore (`planteles/OD13281412`):**
   - Se registró la institución con todos sus metadatos (Denominación: ESCUELA, Ubicación: RURAL, Nivel: INICIAL - PRIMARIA, Turno: MAÑANA, Dependencia: ESTADAL, Matrícula total histórica: 41 alumnos).
   - Se generó el resumen de personal `personal_resumen` con los 11 trabajadores para visualización instantánea.
3. **Carga Atómica en `cargos_personal`:**
   - Se insertaron los 11 documentos individuales con sus llaves compuestas `OD13281412_${cedula}`, preservando todos los campos requeridos por el sistema (nombres, cargos, códigos RAC, teléfonos, correos, tallas, direcciones, horas de nómina).
4. **Sincronización de Catálogos Locales:**
   - Se actualizó el árbol geográfico en `bd_sgh.json` y `webapp/public/bd_sgh.json` para que el plantel aparezca disponible en el selector de Libertador -> El Morro.

### Archivos Modificados
- `bd_sgh.json`, `webapp/public/bd_sgh.json`: Inyección del plantel `OD13281412`.
- `webapp/package.json`: Elevación de versión a `2.29.1`.
- `webapp/index.html`: Sincronización de insignias y título de versión a `v2.29.1`.
- `versiones.md`, `bitacora.md`, `conversaciones.md`: Registro documental obligatorio.

### Control SemVer y Despliegue
- Elevación a `v2.29.1` (PARCHE). Compilación con Vite (696 ms), despliegue a producción en Firebase Hosting (`https://sgh-merida.web.app`) y sincronización con GitHub (`origin main`).

---

## [v2.29.2] - 2026-11-03 (Normalización Geográfica y Acceso Universal en Despliegue Global)

### Resumen Técnico
Se investigó y corrigió el bloqueo de acceso al sistema que experimentaban los directores del municipio Antonio Pinto Salinas / Salina. A pesar de que en la interfaz del Administrador ("Control de Despliegue Global") el interruptor del municipio figuraba activo, las cuentas institucionales de 40 directores recibían el mensaje de espera "El Sistema SGH aún no está habilitado para el municipio...".

### Diagnóstico de Causa Raíz
- En la geografía oficial del sistema (`bd_sgh.json`) y en los perfiles de los usuarios en Firestore, el municipio está registrado en singular: `ANTONIO PINTO SALINA`.
- En el panel administrativo de despliegue (`admin.js`), la lista de municipios utilizaba la variante en plural: `ANTONIO PINTO SALINAS`.
- La compuerta de seguridad en `auth.js` validaba el acceso mediante un estricto `despliegue.municipios_activos?.includes(mun)`, lo que resultaba en falso (`"ANTONIO PINTO SALINA"` !== `"ANTONIO PINTO SALINAS"`).

### Solución Arquitectónica Implementada
1. **Actualización Inmediata en Caliente:**
   - Se inyectó directamente en `configuracion/despliegue` de Firestore el valor `ANTONIO PINTO SALINA` y los aliases comunes de otros municipios, habilitando el acceso instantáneo.
2. **Normalización Inteligente en Acceso (`auth.js`):**
   - Se importó `normalizarMunicipio()` de `geografia.js`. La validación ahora evalúa equivalencia canónica: `despliegue.municipios_activos?.some(m => normalizarMunicipio(m) === munNorm)`.
3. **Persistencia de Variantes en Guardado (`admin.js`):**
   - Se actualizó `renderGrid()` para reconocer municipios activos por su forma canónica normalizada.
   - Al guardar la configuración de despliegue, el sistema expande cada municipio activo mediante `getVariantesMunicipio()`, garantizando que tanto la forma singular como la plural (y variantes con acentos) queden almacenadas en Firestore.

### Archivos Modificados
- `webapp/src/auth.js`: Importación de `normalizarMunicipio` y validación canónica en compuerta de despliegue.
- `webapp/src/admin.js`: Normalización en `renderGrid()`, sincronización en toggles y persistencia con `getVariantesMunicipio()`.
- `webapp/package.json`: Elevación a `2.29.2`.
- `webapp/index.html`: Sincronización de insignias a `v2.29.2`.
- `versiones.md`, `bitacora.md`, `conversaciones.md`: Registro documental obligatorio.

### Control SemVer y Despliegue
- Elevación a `v2.29.2` (PARCHE). Compilación con Vite (829 ms), despliegue a producción en Firebase Hosting (`https://sgh-merida.web.app`) y sincronización con GitHub (`origin main`).

---

## [v2.29.3] - 2026-11-03 (Alta Institucional OD03541414 y Carga de 7 Funcionarios Huérfanos)

### Resumen Técnico
Se realizó la auditoría, conciliación y rescate institucional de la **Escuela Gabriel Marciano Parra**, identificada con el código DEA **`OD03541414`**, ubicada en Santa Elena de Arenales, Municipio Obispo Ramos de Lora. La institución no existía en los catálogos ni en Firestore, manteniendo a 7 trabajadores en condición de huérfanos registrados en `huerfanos.csv` y en el censo RAC original.

### Acciones Ejecutadas
1. **Auditoría de Nómina Huérfana:**
   - Se confirmaron 7 trabajadores en `migracion/huerfanos.csv` y `migracion/RAC ESTADO MERIDA - PERSONAL.csv`: 6 docentes estadales (Elvia Contreras, Emigley Vergara, Yulimar Araque, Andreina Araque, Carlos Parra, Dania Parra) y 1 cocinera escolar nacional (Ana Julia Quintero).
2. **Alta de Plantel en Firestore (`planteles/OD03541414`):**
   - Se registró la institución con sus metadatos (Denominación: ESCUELA, Ubicación: RURAL, Nivel: PRIMARIA, Turno: MAÑANA, Dependencia: ESTADAL).
   - Se pobló su nómina en el array `personal_resumen` con los 7 empleados para visualización instantánea.
3. **Carga Atómica en `cargos_personal`:**
   - Se insertaron los 7 expedientes individuales con sus llaves compuestas `OD03541414_${cedula}`, preservando todos los campos requeridos por el sistema.
4. **Sincronización de Catálogos Locales:**
   - Se actualizó `bd_sgh.json` y `webapp/public/bd_sgh.json` bajo el Municipio Obispo Ramos de Lora, Parroquia Santa Elena de Arenales.

### Archivos Modificados
- `bd_sgh.json`, `webapp/public/bd_sgh.json`: Inyección del plantel `OD03541414`.
- `webapp/package.json`: Elevación a `2.29.3`.
- `webapp/index.html`: Sincronización de badges y título a `v2.29.3`.
- `versiones.md`, `bitacora.md`, `conversaciones.md`: Registro documental obligatorio.

### Control SemVer y Despliegue
- Elevación a `v2.29.3` (PARCHE). Compilación con Vite (718 ms), despliegue a producción en Firebase Hosting (`https://sgh-merida.web.app`) y sincronización con GitHub (`origin main`).


---

## [v2.29.4] - 2026-11-03 (Configuración Granular de Secciones por Grado en Educación Primaria)

### Resumen Técnico
Se implementó la solución estructural (Opción 1) para la configuración y persistencia de secciones y matrícula en Educación Primaria (`Plan 21000`), resolviendo de raíz el problema de planteles con distribución irregular de secciones (e.g. 3er grado con 3 secciones A, B, C mientras los demás tienen 2).

### Acciones Ejecutadas
1. **Rediseño de Interfaz de Primaria (`webapp/index.html`):**
   - Se reemplazó el campo monolítico `#secPri` por 6 casillas independientes correspondientes a cada grado (1er Grado a 6to Grado, clase `.sec-pri-grado-input`), con cálculo dinámico y sumatoria automática del total de secciones en `#lbl-tot-sec-pri` y `#secPri`.
2. **Motor de Renderizado Dinámico y Preservación (`webapp/src/main.js`):**
   - Se refactorizó `_renderCajasPrimaria` para aceptar la configuración granular de secciones por grado, generando exactamente las secciones necesarias sin crear casillas vacías o ficticias.
   - Se implementó mecanismo de memoria en caliente para preservar los números de estudiantes previamente ingresados al momento de alterar las secciones de cualquier grado.
   - Se vinculó el evento `input` de las casillas de grado para redibujar y disparar los eventos de recalculo de matrícula en tiempo real.
3. **Persistencia en Firestore y Retrocompatibilidad (`secciones-planes` y `matricula`):**
   - Al guardar, las secciones por grado se registran en `secciones-planes['21000']` bajo la estructura `{ "1": n, "2": n, ... }`.
   - Al cargar datos existentes, el loader prioriza `secciones-planes['21000']` como fuente de verdad. Se corrigió la decodificación de la letra `'U'` (Sección Única), evitando que fuera evaluada por su índice alfabético (letra 21), lo que provocaba que se multiplicaran las secciones a 21 por grado y el total a 89.
   - Se garantizó el mapeo automático bidireccional entre la casilla `primaria-gU` y los registros de matrícula.
4. **Flexibilización de Horas Administrativas (`webapp/src/personalWizard.js` e `index.html`):**
   - Se removió la obligatoriedad del campo `wp-horas-administrativas`, retirando el asterisco visual y eliminando la validación que exigía valores mayores a 0 para personal no docente.
5. **Validación Exhaustiva con Playwright:**
   - Se ejecutó suite automatizada reproduciendo exactamente el escenario del segundo video (1, 1, 3, 1, 1, 2 = 9 secciones y 185 alumnos), confirmando que al recargar la sesión no se alteran las secciones ni se pierden los datos.

### Archivos Modificados
- `webapp/index.html`: Nueva cuadrícula de secciones por grado (1º a 6º), flexibilización de horas y actualización a `v2.29.4`.
- `webapp/src/main.js`: Lógica de `_renderCajasPrimaria`, persistencia por grado, loader retrocompatible sin sesgo de letra 'U' y modal de vacantes.
- `webapp/src/personalWizard.js`: Desbloqueo y flexibilización de `wp-horas-administrativas`.
- `webapp/package.json`: Elevación a `2.29.4`.
- `versiones.md`, `bitacora.md`, `conversaciones.md`: Documentación de cambio institucional.

### Control SemVer y Despliegue
- Elevación a `v2.29.4` (PARCHE). Compilación con Vite (739 ms), despliegue a producción en Firebase Hosting (`https://sgh-merida.web.app`) y sincronización con GitHub (`origin main`).

---

## [Operación Administrativa] - 2026-11-03 (Carga de Nómina Oficial Plantel S2959D1421 - Tovar)

### Resumen Técnico
Se realizó la auditoría, conciliación e inyección atómica de la nómina institucional completa de la **Escuela Básica Nacional "Amanías Avendaño" (`S2959D1421`)**, Parroquia El Llano, Municipio Tovar, tras reporte de personal docente ausente en la plataforma (caso testigo: *Nayibel Iratsuy Flores Rodríguez*, C.I. V-22.523.646).

### Acciones Ejecutadas
1. **Auditoría de Nómina:** Se identificaron y extrajeron 94 trabajadores adscritos en `migracion/RAC ESTADO MERIDA - PERSONAL.csv` y 1 docente adicional en `migracion/Personal_Nacional.xlsx` (Zenaida Márquez, C.I. 8.708.357), totalizando 95 funcionarios oficiales (55 docentes, 4 administrativos y 36 obreros).
2. **Alta de Plantel en Firestore (`planteles/S2959D1421`):** Se crearon los metadatos institucionales y el arreglo consolidado `personal_resumen` con los 95 trabajadores para carga instantánea en pantalla.
3. **Inyección Atómica en `cargos_personal`:** Se crearon los 95 expedientes individuales bajo la llave canónica `S2959D1421_${cedula}`, preservando todos los campos requeridos (cargos, horas, RAC, datos personales y de contacto).
4. **Respaldo Documental:** Actualización y sincronización de `conversaciones.md` y `bitacora.md`.

---

## [Operación Administrativa] - 2026-11-03 (Saneamiento Canónico de Cédulas Colisionadas 19047594 y 19047597)

### Resumen Técnico
Se corrigió una colisión histórica de identidades originada por una errata de un dígito (`4` por `7`) en la migración de datos, que asignaba a Irma Coromoto Ruiz la cédula de Cleidy Yohana Salas Márquez.

### Acciones Ejecutadas
1. **Cleidy Yohana Salas Márquez (V-19.047.594):** Restauración de expediente en `cargos_personal/OD15181423_19047594` como Docente I / Aula Boliv. (NER 23, Zea).
2. **Irma Coromoto Ruiz (V-19.047.597):** Creación de expediente en `cargos_personal/OD01941409_19047597` como Cocinero II (Esc. Mesa de Quintero, Guaraque).
3. **Depuración de Residuo:** Eliminación del documento conflictivo `OD01941409_19047594`, erradicando la colisión.




---

## [Operación Administrativa] - 2026-11-03 (Regularización Institucional Plantel OD11441405 - Arzobispo Chacón)

### Resumen Técnico
Se procesó el requerimiento de regularización institucional para el correo `eebjoseeustorgiorivas@gmail.com` correspondiente a la **Escuela Estadal Básica "El Rincón" / Epónimo "José Eustorgio Rivas" (`OD11441405`)**, Parroquia Canaguá, Municipio Arzobispo Chacón.

### Acciones Ejecutadas
1. **Sincronización de Usuario (`usuarios/XlMpha6TgWNHueXl6hmmSSBCj1i2`):** Asignación de rol `plaadmin`, estatus de aprobación `APROBADO`, y jerarquía territorial vinculada estrictamente al código DEA `OD11441405`.
2. **Alta de Nómina en Plantel (`planteles/OD11441405`):** Configuración de metadatos institucionales y consolidación de los 25 funcionarios oficiales en el arreglo `personal_resumen`.
3. **Inyección Atómica en `cargos_personal`:** Creación exitosa de los 25 expedientes individuales bajo la nomenclatura `OD11441405_${cedula}` (docentes y obreros), con carga horaria completa y datos de procedencia RAC.
4. **Generación de Enlace Out-of-Band (OOB):** Emisión de enlace seguro de Firebase Authentication para recuperación y establecimiento inmediato de contraseña por parte del directivo.
5. **Respaldo Documental:** Actualización y sincronización formal en `conversaciones.md` y `bitacora.md`.

---

## [Operación Administrativa] - 2026-11-03 (Regularización y Emisión de Credencial Plantel OD03381417 - Rangel)

### Resumen Técnico
Atención y regularización institucional del usuario directivo asociado a la **Escuela Estadal Básica "El Vergel" / "José Eberto Calderón Albarrán" (`OD03381417`)**, Parroquia Mucuchíes, Municipio Rangel.

### Acciones Ejecutadas
1. **Auditoría de Identidad:** Corrección de discrepancia fonética en correo (`escuelajoseebertocalderonalbar@gmail.com`, UID `sjSku9olPOMlcKt3QGaFthub7Ys2`).
2. **Sincronización de Perfil Directivo:** Asignación de rol `plaadmin`, estatus `APROBADO` y jerarquía territorial del Municipio Rangel.
3. **Carga Oficial de Nómina:** Inyección atómica de los 6 trabajadores de la institución en `cargos_personal` y consolidación en `planteles/OD03381417.personal_resumen`.
4. **Generación OOB y Entrega WhatsApp:** Emisión de enlace seguro de restablecimiento de contraseña y confección de mensaje para la dirección del plantel.

---

## [Operación Administrativa] - 2026-11-03 (Regularización Institucional Plantel OD16551415 - Padre Noguera)

### Resumen Técnico
Regularización de credenciales y activación del usuario directivo asociado a `lenderm884@gmail.com` correspondiente al **Instituto de Educación Especial "Lender Molina" (`OD16551415`)**, Municipio Padre Noguera.

### Acciones Ejecutadas
1. **Sincronización de Usuario (`usuarios/7PpNfgt2BRQZCJ4BKn3LevcZOln1`):** Aprobación oficial con rol `plaadmin` y vinculación estricta al DEA `OD16551415`.
2. **Alta Institucional (`planteles/OD16551415`):** Creación y homologación de metadatos del plantel en Firestore.
3. **Emisión de Credencial Segura:** Generación de enlace de restablecimiento out-of-band y redacción de comunicación WhatsApp.
4. **Respaldo Documental:** Sincronización formal en `conversaciones.md` y `bitacora.md`.

---

## [Operación Administrativa] - 2026-11-03 (Carga de Nómina Oficial Plantel OD14321419 - Santos Marquina)

### Resumen Técnico
Carga oficial y regularización integral de la nómina del **Complejo Educativo "UEB La Mucuy Baja" / Epónimo "Laureano Maldonado" (`OD14321419`)**, Parroquia Tabay, Municipio Santos Marquina, tras el reporte de la docente titular *Andrea Estefania Parra Peña* (C.I. V-20.849.329).

### Acciones Ejecutadas
1. **Inyección en (`planteles/OD14321419`):** Registro institucional y consolidación de los 25 trabajadores en el arreglo `personal_resumen`.
2. **Inyección Atómica en `cargos_personal`:** Creación exitosa de los 25 expedientes individuales bajo la clave `OD14321419_${cedula}` (16 docentes, 3 administrativos, 6 obreros).
3. **Sincronización Directiva (`usuarios/ZNEgg7DjoNUbKDiU2PGs4FGXKVp2`):** Homologación de la cuenta en línea `ueblamucuybaja@gmail.com` con rol `plaadmin` y estado `APROBADO`.
4. **Respaldo Documental:** Sincronización en `conversaciones.md` y `bitacora.md`.

---

## [2.29.5] - 2026-11-03

### Resumen del Cambio
Ampliación y optimización del motor de búsqueda en el módulo de "Usuarios del Sistema" y "Personal del Plantel" para filtrar de forma ágil, exacta y simultánea por correo electrónico, nombre, cédula de identidad y código DEA.

### Cambios Implementados
1. **Normalización Multi-Atributo en Usuarios (`webapp/src/admin.js`):** Soporte unificado para `email`, `correo`, `correo_electronico`, etc. Prioridad de búsqueda directa al ingresar correos o documentos de identidad para evitar bloqueos por filtros de estado/municipio.
2. **Búsqueda por Correo en Nómina (`webapp/src/personalWizard.js`):** Inyección de metadatos de correo en filas de la tabla y extensión del filtro en tiempo real.
3. **Ajuste de Interfaz (`webapp/index.html`):** Actualización de *placeholders* y elevación de versión visible a `v2.29.5`.
4. **Control SemVer:** Incremento a `v2.29.5` (PARCHE) en `package.json`, `versiones.md`, `bitacora.md` y `conversaciones.md`.

---

## [Operación Administrativa] - 2026-11-03 (Regularización Institucional Plantel OD03371417 - Rangel)

### Resumen Técnico
Regularización de cuenta y carga oficial de nómina para el usuario directivo asociado a `escuelapatriciozerpa@gmail.com` correspondiente a la **Escuela Estadal Básica "Misintá" / Epónimo "Patricio Zerpa" (`OD03371417`)**, Parroquia Mucuchíes, Municipio Rangel.

### Acciones Ejecutadas
1. **Sincronización Directiva (`usuarios/DaObGDJBiuWuTcN7jLapJB7avC53`):** Asignación de rol `plaadmin`, estado `APROBADO` y vinculación estricta al DEA `OD03371417`.
2. **Alta de Nómina en Plantel (`planteles/OD03371417`):** Consolidación de los 13 funcionarios oficiales en el arreglo `personal_resumen`.
3. **Inyección Atómica en `cargos_personal`:** Creación exitosa de los 13 expedientes individuales bajo la clave `OD03371417_${cedula}` (12 docentes y 1 cocinera).
4. **Generación OOB y Entrega WhatsApp:** Emisión de enlace seguro de restablecimiento y confección de mensaje institucional.
5. **Respaldo Documental:** Sincronización en `conversaciones.md` y `bitacora.md`.

---

## [Despliegue a Producción] - 2026-11-03 (Versión v2.29.5 a Firebase Hosting)

### Resumen Técnico
Despliegue a producción de la versión `v2.29.5` en Firebase Hosting tras la validación y aprobación explícita del Administrador.

### Métricas y Estado
- **Compilación:** Vite 8.2.1 en 716 ms (`dist/` con 10 archivos optimizados).
- **Hosting URL:** `https://sgh-merida.web.app`.
- **Funcionalidad Activa:** Búsqueda integral por correo electrónico en los módulos de Usuarios y Nómina de Personal.
- **Respaldo:** Sincronizado en `conversaciones.md`, `bitacora.md` y GitHub (`origin main`).

---

## [2.29.6] - 2026-11-04 (Protección de Cuota Spark y Ocultamiento de "¿Olvidaste tu contraseña?")

### Resumen Técnico
Para garantizar la sostenibilidad a costo cero dentro del plan Spark de Firebase y evitar el agotamiento de la cuota diaria de correos automáticos (límite de 100 emails/día), se procedió a invisibilizar la opción pública de restablecimiento de contraseña en el formulario de inicio de sesión. La gestión de restablecimiento de credenciales queda canalizada formalmente a través del equipo de administración mediante enlaces directos seguros (OOB) distribuidos por WhatsApp.

### Decisiones Arquitectónicas y Lógicas Implementadas
1. **Invisibilización en Capa de Presentación (`webapp/index.html`):**
   - Se inyectó la propiedad `display: none !important;` sobre el elemento ancla `#link-forgot-pwd` («¿Olvidaste tu contraseña?»).
   - Se mantiene la estructura del DOM y los elementos del modal `#modal-recuperar-pwd` en estado latente para asegurar que los controladores de eventos y referencias en `webapp/src/main.js` mantengan absoluta coherencia sin lanzar errores en tiempo de ejecución.
2. **Mitigación de Bloqueos Externos de Entrega:**
   - Previene que los directores queden en espera indefinida por correos automáticos descartados silenciosamente por filtros de seguridad de proveedores de correo (Gmail, Hotmail, Cantv).
3. **Flujo de Soporte Directivo Consolidado:**
   - La entrega de accesos y reseteos se realiza de manera controlada y auditada vía WhatsApp mediante generación manual de enlaces autorizados en Firestore/Auth.

### Control SemVer y Despliegue
- **Versión SemVer:** Incremento a PARCHE `v2.29.6` en `webapp/package.json`, `webapp/index.html` y `versiones.md`.
- **Compilación de Producción:** Vite 8.2.1 generó artefactos en 1.23s.
- **Despliegue a Firebase Hosting:** Desplegado con éxito al proyecto `sgh-merida` y activo en `https://sgh-merida.web.app`.

---

## [Operación Forense] - 2026-11-04 (Conciliación e Inyección Masiva de 79 Funcionarios Oficiales RAC Estado Mérida - Tovar)

### Resumen Técnico
Se ejecutó una auditoría forense integral de veracidad sobre un lote de 81 funcionarios reportados por directores de 19 planteles del Municipio Tovar bajo la presunción de ser "huérfanos de la jornada de julio". El cruce automatizado contra el maestro institucional `migracion/RAC ESTADO MERIDA - PERSONAL.csv` desmintió la desvinculación masiva: 73 funcionarios ya contaban con expediente oficial, y tras subsanar errores de transcripción de cédulas y códigos DEA por parte de las direcciones, se logró autenticar al 97.5% del lote. En apego estricto al principio de veracidad administrativa, los 79 funcionarios confirmados fueron inyectados en Firestore en sus códigos DEA oficiales del RAC.

### Hallazgos Forenses y Conciliación
1. **Errores de Transcripción Subsanados:**
   - *Escuela Leonor de la Guerra:* Cocinera CNAE Yulye Molina corregida de CI 19.847.506 a **19.487.506** (`OD09661421`).
   - *Complejo Educativo Félix Román Duque:* Subsanadas 4 cédulas (Gilberto Montero CI 10.902.209, Glenda Carrillo CI 23.240.278, Luis Méndez CI 10.897.681, Raiza Morales CI 80.709.438).
   - *Escuela Don Tomás Labrador Ramírez:* Cocinera Aura María Hernández corregida a CI **19.046.073** (`OD02201421`).
   - *IEEB Jesús Alveiro Bustamante Ramírez:* Código DEA corregido de OD02261421 al oficial **OD02161421** (6 trabajadores legitimados).
   - *NER 559 Santa Juana y San Isidro:* Homologados bajo sus DEA oficiales **OD05081421** y **OD05091421**.
2. **Adscripción Estricta de Horas Compartidas (11 funcionarios):**
   - Docentes que imparten clases en Liceo Alí Hernández (`S0271N1421`) fueron registrados en sus planteles titulares de nómina RAC: Liceo José Nucete Sardi (`S1067D1421`), Félix Román Duque (`S0271D1421`) y Liceo La Playa (`OD17651418`).
   - Docentes de E.P.E. Ananías Avendaño (`ON14991421`), Francisco de Asís (`OD02211403`) y Matías Codina (`OD02911421`) asignados a sus DEA de origen legal.
3. **Identificación de Verdaderos Huérfanos (2 casos):**
   - Enny Johanna Rojas Torres (CI 13.965.858 - Monseñor Moreno) y Maryory Lluiseth Rondón Iriarte (CI 21.330.126 - Don Tomás Labrador) son los únicos 2 casos no presentes en el RAC, remitidos a validación documental física.

### Acciones Técnicas en Firestore (Zero-Cost Execution)
- **Colección `cargos_personal`:** Se crearon/actualizaron 79 documentos individuales con clave compuesta `${dea}_${cedula}`, incorporando esquema de 42 atributos institucionales completos.
- **Colección `planteles`:** Se crearon/actualizaron 24 documentos de planteles consolidando sus arreglos `personal_resumen` y contadores `total_personal`.
- **Métricas:** 103 escrituras consumidas (0.51% del cupo diario gratuito de 20.000 operaciones en el plan Spark).


---

## [Operación Forense] - 2026-11-04 (Operativo CASO_HUERFANOS Lote 2: Conciliación e Inyección de 76 Funcionarios Oficiales RAC Estado Mérida - Julio César Salas)

### Resumen Técnico
Bajo el comando operativo `CASO_HUERFANOS`, se procesó un lote de 95 funcionarios reportados en 21 planteles del Municipio Julio César Salas (Arapuey / Palmira, códigos DEA parroquia `1410`). La auditoría forense determinó que 76 trabajadores (80%) cuentan con registro pleno y legal en el maestro `migracion/RAC ESTADO MERIDA - PERSONAL.csv`, requiriendo únicamente la subsanación de errores de tipeo y la asignación a sus planteles de origen oficial. Los 76 trabajadores fueron inyectados en Firestore con éxito total. Los 19 trabajadores restantes no figuran en las nóminas regionales y fueron remitidos a regularización física de credenciales y contratos.

### Hallazgos Forenses y Conciliación
1. **Subsanación de Errores de Tipeo en Cédulas (4 casos):**
   - *Liceo José Américo Torres (`S1068D1410`):* María Senaida Araujo Fonseca corregida de CI 1.886.422 (faltaba un dígito) a **18.864.222**.
   - *Liceo José Américo Torres (`S1068D1410`):* Angélica María Montilla Barreto corregida de CI 20.040.681 a **20.040.481**.
   - *Escuela Santa Cruz / Aula Anexa Las González (`OD12161410`):* José Yoel Moreno Díaz corregido de CI 23.543.459 a **23.593.459**.
   - *Escuela Ramón Ignacio Vergara (`OD12281410`):* Yudith Gregoria Ramírez Gómez corregida de CI 17.696.395 a **17.696.935**.
2. **Adscripción Oficial por Nómina RAC (3 casos con plantel distinto al solicitado):**
   - *Katiuska Jackeline Rojas Salas (CI 19.383.323):* Solicitada en Preescolar Ana Ylda Uzcátegui (`OD17131410`), adscrita oficialmente en RAC a Escuela José Miguel Fernández Rivas (`OD12241410`).
   - *Beatriz Coromoto Quevedo Hernández (CI 13.825.307):* Solicitada en Escuela Roberto Picón Lares (`OD01021410`), adscrita oficialmente en RAC a Escuela José Miguel Fernández Rivas (`OD12241410`).
   - *Mario Gerardo Ramírez Moreno (CI 15.942.671):* Solicitado en Escuela Roberto Picón Lares (`OD01021410`), adscrito oficialmente en RAC a Escuela José Natividad Torres Díaz (`OD12301410`).
3. **Casos Pendientes de Regularización (19 no encontrados en RAC):**
   - No figuran en el maestro de personal RAC de julio de 2026. Requieren consignar cédula y designación/contrato ante la Dirección de Gestión Humana.

### Acciones Técnicas en Firestore (Zero-Cost Execution)
- **Colección `cargos_personal`:** 76 documentos creados con claves compuestas `${targetDEA}_${cedula}` y esquema completo de 42 atributos.
- **Colección `planteles`:** 17 documentos actualizados/inicializados con sus arreglos `personal_resumen` y contadores `total_personal`.
- **Métricas:** 93 escrituras consumidas (0.46% del cupo diario gratuito de 20.000 operaciones en el plan Spark).


---

## [Operación Forense] - 2026-11-04 (Regularización y Sincronización Integral: E.B. 21 de Noviembre - Santos Marquina)

### Resumen Técnico
Se atendió el reporte de soporte institucional para el correo `eb21denoviembre@gmail.com`. La cuenta corresponde a la Directora Magaly Calderón Dugarte (C.I. 15.174.192), al frente de la **E.B. 21 de Noviembre (Código DEA `OD02891419`)**, Parroquia Tabay, Municipio Santos Marquina. Si bien el plantel contaba con datos de matrícula en Firestore, su plantilla de personal no había sido inicializada. Se realizó la extracción y carga completa de los 35 funcionarios registrados en el RAC Estado Mérida y se emitió el enlace seguro directo de acceso.

### Acciones Realizadas
1. **Colección `planteles`:** Actualizado `planteles/OD02891419` con arreglo consolidado `personal_resumen` y contador `total_personal: 35`.
2. **Colección `cargos_personal`:** Inyectados los 35 expedientes individuales completos (`OD02891419_${cedula}`) con esquema de 42 atributos del RAC.
3. **Generación de Enlace Seguro:** Generado enlace directo Out-of-Band (OOB) vía Firebase Auth REST API para restablecimiento inmediato de contraseña sin depender del servidor de correo.
4. **Métricas Zero-Cost:** 36 escrituras en Firestore (0.18% del cupo diario de 20.000 operaciones).


---

## [Operación Forense] - 2026-11-04 (Regularización y Sincronización Integral: E.B. Los Aráquez / Simona Corredor de Picón - Sucre)

### Resumen Técnico
Se procesó el reporte de soporte institucional para el correo `uebsimonacorredordepico1@gmail.com`. La cuenta pertenece a la Directora Magdalena Mendoza (C.I. 10.903.909), al frente de la **E.B. Los Aráquez / Epónimo "Simona Corredor de Picón" (Código DEA `OD14831420`)**, Parroquia Lagunillas, Municipio Sucre. El plantel en Firestore carecía de la plantilla de personal. Se realizó la extracción y carga completa de los 29 trabajadores registrados en el RAC Estado Mérida y se generó el enlace seguro Out-of-Band (OOB) para acceso inmediato.

### Acciones Realizadas
1. **Colección `planteles`:** Actualizado `planteles/OD14831420` con arreglo consolidado `personal_resumen` y contador `total_personal: 29`.
2. **Colección `cargos_personal`:** Inyectados los 29 expedientes individuales completos (`OD14831420_${cedula}`) con esquema de 42 atributos del RAC.
3. **Generación de Enlace Seguro:** Generado enlace directo Out-of-Band (OOB) vía Firebase Auth REST API para restablecimiento de contraseña vía WhatsApp.
4. **Métricas Zero-Cost:** 30 escrituras en Firestore (0.15% del cupo diario gratuito).


---

## [Operación Forense] - 2026-11-04 (Regularización y Sincronización Integral: Planteles OD13501413 y OD13551413 - Piñango, Miranda)

### Resumen Técnico
Se atendió el reporte de soporte institucional para dos cuentas directivas: `escuelafranciscomiranda88@gmail.com` y `escuelamariabriseno@gmail.com`. La auditoría constató que ambas cuentas corresponden a la Directora Beatriz del Carmen Rivas Terán (C.I. 18.149.517), responsable de dos instituciones educativas en la Parroquia Piñango del Municipio Miranda. Ambos planteles contaban con registro en Firestore pero carecían de sus plantillas de personal. Se sincronizaron un total de 10 trabajadores oficiales del RAC Estado Mérida y se generaron enlaces directos Out-of-Band (OOB).

### Acciones Realizadas
1. **Colección `planteles`:**
   - Actualizado `planteles/OD13501413` (Escuela Ezequiel Zamora) con arreglo consolidado `personal_resumen` y `total_personal: 2`.
   - Actualizado `planteles/OD13551413` (Escuela Simón Bolívar) con arreglo consolidado `personal_resumen` y `total_personal: 8`.
2. **Colección `cargos_personal`:**
   - Inyectados 2 expedientes para `OD13501413` con 42 atributos del RAC.
   - Inyectados 8 expedientes para `OD13551413` con 42 atributos del RAC.
3. **Generación de Enlaces Seguros:** Generados 2 enlaces Out-of-Band (OOB) mediante Firebase Auth REST API para restablecimiento directo vía WhatsApp.
4. **Métricas Zero-Cost:** 12 escrituras en Firestore (0.06% del cupo diario gratuito).


---

## [Operación Forense] - 2026-11-04 (Operativo CASO_HUERFANOS Lote 3: Conciliación e Inyección de 24 Funcionarios Oficiales RAC Estado Mérida - Rangel)

### Resumen Técnico
Bajo el comando operativo `CASO_HUERFANOS`, se procesó un lote de 30 funcionarios reportados en 8 planteles del Municipio Rangel (Páramo Merideño, códigos DEA parroquia `1417`). La auditoría forense comprobó que 24 trabajadores (80%) cuentan con estatus oficial y activo en el maestro `migracion/RAC ESTADO MERIDA - PERSONAL.csv`. Los 24 funcionarios fueron inyectados en Cloud Firestore en sus planteles oficiales. Los 6 casos no encontrados en RAC fueron catalogados como verdaderos huérfanos y remitidos a consignación física de credenciales o contratos.

### Hallazgos Forenses y Conciliación
1. **Subsanación de Error de Tipeo en Cédula:**
   - *Escuela César Rengifo / EB Cacute (`OD03331417`):* Jhemireet Cristina Erazo Rangel corregida de CI 19.592.973 (error de dígito) a su cédula real en RAC **19.592.573**.
2. **Adscripción Oficial en RAC por Nómina:**
   - *Edelmira del Carmen Rivas Díaz (CI 11.953.660):* Solicitada en `OD13981417` (*C.E. José Natividad Rivas Sánchez*), adscrita oficialmente en RAC a `ON00401417` (*Liceo Nocturno Mucuchíes*).
3. **Casos Pendientes de Regularización (6 no encontrados en RAC):**
   - No figuran en la base de datos RAC del Estado Mérida. Requieren consignar cédula y designación/contrato ante Gestión Humana.

### Acciones Técnicas en Firestore (Zero-Cost Execution)
- **Colección `cargos_personal`:** 24 documentos creados/actualizados con esquema completo de 42 atributos.
- **Colección `planteles`:** 6 documentos actualizados con sus arreglos `personal_resumen` y contadores `total_personal`.
- **Métricas:** 30 escrituras consumidas (0.15% del cupo diario gratuito).


---

## [Operación Forense] - 2026-11-04 (Operativo CASO_HUERFANOS Lote 4: Control de Calidad Anti-Duplicados e Inyección de 7 Funcionarios - Rangel)

### Resumen Técnico
En respuesta a reportes de directores sobre presuntos "datos cruzados y duplicados", se ejecutó una verificación exhaustiva en vivo sobre Cloud Firestore (`sgh-merida`) previa a la inyección del Lote 4 (Municipio Rangel). Se constató que ninguna de las cédulas reportadas existía previamente en la base de datos (0 duplicados). Además, se detectó la causa raíz de los cruces reportados por directivos: la dirección de la "Escuela José Eberto Calderón Albarrán" reportó el código DEA `OD13981417` (perteneciente a la Escuela José Natividad Rivas Sánchez en San Rafael), en lugar de su código real `OD03381417` (El Vergel). El trabajador asociado a dicho plantel (Fran David Calderón, con cédula incompleta `194863.`) fue excluido de la inyección. Se inyectaron exitosamente 7 funcionarios confirmados en RAC.

### Hallazgos Forenses y Conciliación
1. **Verificación de Inexistencia Previa en Firestore:** Las 7 cédulas a incorporar arrojaron 0 coincidencias en consultas directas a `cargos_personal` y `planteles`, garantizando que no se generen registros duplicados.
2. **Prevención de Cruce Inter-Institucional:**
   - La exclusión de Fran David Calderón protegió los datos del plantel `OD13981417` de ser contaminados con personal de otra institución.
3. **Planteles Actualizados:**
   - `OD03391417` (Escuela José Grimaldo Lobo): 3 docentes incorporados.
   - `S2905D1417` (Complejo Educativo Gilberto Benítez Lobo): 4 funcionarios incorporados.

### Acciones Técnicas en Firestore (Zero-Cost Execution)
- **Colección `cargos_personal`:** 7 documentos creados con esquema de 42 atributos del RAC.
- **Colección `planteles`:** 2 documentos actualizados con `personal_resumen` y contadores `total_personal`.
- **Métricas:** 9 escrituras consumidas (0.045% del cupo diario gratuito).


---

## [Operación Forense] - 2026-11-04 (Operativo CASO_HUERFANOS Lote 5: Inyección de 2 Funcionarias en Escuela La Vega de Tabay - Santos Marquina)

### Resumen Técnico
Se procesó el Lote 5 del operativo `CASO_HUERFANOS` para la Escuela La Vega de Tabay / Diolys María Paredes (Código DEA `OD14281419`), Municipio Santos Marquina. Tras constatar en la auditoría previa la inexistencia de duplicados en Cloud Firestore y la coincidencia al 100% de ambas trabajadoras en el RAC regional, se ejecutó la inyección en la base de datos de producción.

### Acciones Realizadas
1. **Colección `cargos_personal`:** Creados 2 documentos (`OD14281419_19592468` y `OD14281419_20434134`) con esquema completo de 42 atributos del RAC.
2. **Colección `planteles`:** Actualizado `planteles/OD14281419` incorporando a las 2 trabajadoras al arreglo consolidado `personal_resumen`, elevando el contador `total_personal` de 12 a 14 funcionarios.
3. **Formato de Comunicación:** Se actualizó la plantilla de WhatsApp suprimiendo de manera definitiva el párrafo de instrucciones para recaudos en la Parte 2.
4. **Métricas Zero-Cost:** 3 escrituras en Firestore (0.015% del cupo diario gratuito).


---

## [Operación Forense] - 2026-11-04 (Operativo CASO_HUERFANOS Lote 6: Control de Calidad Anti-Duplicados e Inyección de 39 Funcionarios - Municipio Rivas Dávila)

### Resumen Técnico
Se procesó el Lote 6 del operativo institucional `CASO_HUERFANOS` correspondiente al Municipio Rivas Dávila (códigos DEA `1418`, Bailadores y Gerónimo Maldonado). Se evaluaron inicialmente 47 funcionarios reportados en 8 planteles, a los cuales se sumaron posteriormente 7 funcionarios solicitados para la Escuela Dr. Misael Rosales (`OD14211418`), totalizando **54 funcionarios auditados en 9 planteles**. La auditoría forense contra el archivo maestro `migracion/RAC ESTADO MERIDA - PERSONAL.csv` confirmó que **39 trabajadores (72.2%)** cuentan con estatus oficial y activo en la nómina del Estado Mérida. Previo a la escritura en base de datos, se ejecutó una verificación exhaustiva en vivo sobre Cloud Firestore (`sgh-merida`), certificando que ninguna de las 39 cédulas existía en `cargos_personal` (0 duplicados). Los 39 funcionarios fueron inyectados exitosamente y los 9 planteles destino fueron actualizados. Los 15 funcionarios no encontrados en el RAC fueron catalogados como huérfanos puros.

### Hallazgos Forenses y Conciliación
1. **Subsanaciones por Errores de Tipeo y Omisión de Cédulas (6 rescates exitosos):**
   - *Escuela San Pablo (`OD01931418`):* Erika Aracelis Pérez García (reportada sin cédula) fue localizada con C.I. **V-20.397.579** (Docente II titular).
   - *Escuela José Gregorio Ramírez (`OD02271418`):* Marili Solena Rojas Ramírez (reportada sin cédula) fue localizada con C.I. **V-19.047.873** (Docente Único titular).
   - *Complejo Educativo Br. Apolonio Rosales (`OD00701418`):*
     * Ana Yamile Medina Bastos: Reportada CI 20396054 -> Cédula oficial en RAC **V-20.396.055** (*Medina Basto*).
     * Jennifer Andreina Rumano Ruiz: Reportada CI 20394726 -> Cédula y apellido oficial en RAC **V-20.294.726** (*Jennifer Andreina Rujano Ruiz*).
     * Janeth Paola Arellano Maldonado: Reportada CI 23555402 -> Cédula oficial en RAC **V-23.555.502**.
   - *Escuela Dr. Misael Rosales (`OD14211418`):* Grisel Dairis Vivas Gutiérrez (reportada con CI 18.809.454) fue corregida a su cédula oficial en RAC **V-18.209.454** (Aseador II titular, código RAC 8032N).
2. **Planteles con Adscripción en Nómina RAC Diferente al Reporte Directivo:**
   - Dubelis Yaritza Márquez Rosales, Yeilin Carolina Ramírez Velazco y Yusneidy Alexandra Rodríguez Molina solicitadas en `OD14061418` (*Rita Verdi*), figuran en nómina RAC adscritas a `OD14071418` (*Mesa Laguna*).
   - Mayorlin del Valle Ramírez solicitada en `OD02271418` (*José Gregorio Ramírez*), figura en RAC adscrita a `OD14121418` (*Loma del Árbol*).
   - Isbelia Consuelo Contreras Belandria solicitada en `ON15731418` (*Liceo Don Luis Zambrano*), figura en RAC adscrita a `OD00701418` (*Br. Apolonio Rosales*).
3. **Casos Pendientes de Regularización (15 no encontrados en RAC):**
   - Corresponden a 2 en `OD14061418`, 12 en `OD00701418` y 1 en `OD01921418`.

### Acciones Técnicas en Firestore (Zero-Cost Execution)
- **Colección `cargos_personal`:** 39 documentos creados con el esquema estricto de 42 atributos institucionales.
- **Colección `planteles`:** 9 planteles actualizados con `personal_resumen`, contadores `total_personal` y `ultima_actualizacion`:
  - `OD08191418` (Víctor Evencio Castillo): 25 funcionarios.
  - `OD14221418` (Zaida Mora): 20 funcionarios.
  - `OD14061418` (Rita Verdi): 15 funcionarios.
  - `OD01931418` (San Pablo): 51 funcionarios.
  - `OD02271418` (José Gregorio Ramírez): 26 funcionarios.
  - `ON15731418` (Liceo Don Luis Zambrano): 3 funcionarios.
  - `OD00701418` (Br. Apolonio Rosales): 60 funcionarios.
  - `OD01921418` (Flor de Maldonado): 54 funcionarios.
  - `OD14211418` (Dr. Misael Rosales): 11 funcionarios.
- **Métricas:** 48 escrituras en Firestore (0.24% del cupo diario gratuito).


---

## [Operación Forense] - 2026-11-04 (Operativo CASO_HUERFANOS Lote 7: Inyección de Personal Administrativo en Complejo Educativo Omar Gregorio Rivas - Julio César Salas)

### Resumen Técnico
Se procesó el caso de incorporación de personal administrativo bajo el comando `CASO_HUERFANOS` para el **Complejo Educativo Omar Gregorio Rivas / E.B. Palmira (Código DEA `S2855D1410`)**, Municipio Julio César Salas. La auditoría contra el maestro oficial `migracion/RAC ESTADO MERIDA - PERSONAL.csv` verificó la existencia y adscripción directa de la funcionaria **Yuleny Del Carmen Bernal Rangel (C.I. 19.529.390)** como personal titular activo bajo el cargo **Bachiller II (Código RAC `110000`)**. Se ejecutó la verificación previa en vivo sobre Cloud Firestore, garantizando cero duplicados antes de la inyección.

### Acciones Realizadas
1. **Colección `cargos_personal`:** Creado el documento `S2855D1410_19529390` con el esquema completo de 42 atributos del RAC regional del Estado Mérida.
2. **Colección `planteles`:** Actualizado el documento `planteles/S2855D1410` incorporando a la trabajadora en el arreglo consolidado `personal_resumen` y elevando el contador `total_personal` de 8 a 9 trabajadores.
3. **Formato de Comunicación:** Se entregó el mensaje de WhatsApp estructurado con viñetas y negritas, omitiendo de forma definitiva el párrafo de instrucciones para recaudos en la Parte 2.
4. **Métricas Zero-Cost:** 2 escrituras en Firestore (0.01% del cupo diario gratuito).


---

## [Operación Forense] - 2026-11-04 (Operativo CASO_HUERFANOS Lote 8: Inyección Estricta Anti-Traslados en J.I. Estado Apure - Santos Marquina)

### Resumen Técnico
Se atendió la solicitud de personal bajo el comando `CASO_HUERFANOS` para el **J.I. Estado Apure / Tabay (Código DEA `OD02341419`)**, Municipio Santos Marquina. Tras la directriz estricta del Administrador que prohíbe de forma tajante procesar o asumir traslados en el sistema sin resolución administrativa de Gestión Humana, se auditó exhaustivamente la adscripción en el archivo maestro `migracion/RAC ESTADO MERIDA - PERSONAL.csv`. De los 5 trabajadores reportados por la dirección, se determinó que **3 pertenecen oficialmente por nómina al plantel consultado** y fueron inyectados en Cloud Firestore. Las 2 trabajadoras reportadas informalmente como "de traslado" pertenecen formalmente a otras instituciones en el RAC y fueron excluidas de la inyección en `OD02341419` para proteger la fidelidad de los datos.

### Hallazgos Forenses y Conciliación
1. **Personal Incorporado a `OD02341419` (3 trabajadores confirmados por nómina RAC):**
   - Anakary Alarcón Peña (C.I. 23.583.051): Receptor Informador (Obrero, RAC 8034N).
   - Mercedes Liliana Moreno Maldonado (C.I. 19.145.913): Cocinero (Madre Cocinera / Obrero, RAC 8990N).
   - María Daniela Zerpa Dugarte (C.I. 20.849.548): Cocinero II (Madre Cocinera / Obrero, RAC 8991N).
2. **Personal No Transferido / Retenido en Sedes de Origen (2 trabajadoras):**
   - Natacha Andreina Albornoz Dugarte (C.I. 27.310.028): Pertenece oficialmente a `OD17621419` (*J.I. 21 de Noviembre*, Santos Marquina).
   - Florely Hasmar Reinoza Villarreal (C.I. 17.129.554): Pertenece oficialmente a `OD02551412` (*J.I. Vicente Dávila*, Libertador).
   - Ambas trabajadoras quedan en reporte para que la dirección tramite el traslado por la vía administrativa correspondiente ante Gestión Humana.

### Acciones Realizadas
1. **Colección `cargos_personal`:** Creados 3 expedientes individuales (`OD02341419_${cedula}`) con esquema completo de 42 atributos del RAC regional del Estado Mérida.
2. **Colección `planteles`:** Actualizado el documento `planteles/OD02341419` inicializando su arreglo `personal_resumen` de 0 a 3 funcionarios activos y actualizando `total_personal: 3`.
3. **Métricas Zero-Cost:** 4 escrituras en Firestore (0.02% del cupo diario gratuito).


---

## [Hotfix y Estabilización] - 2026-11-04 (Corrección de Esquema Kebab-Case en cargos_personal y Ficha Municipal: OD14281419)

### Resumen Técnico
Se atendió el reporte de discrepancia visual formulado por la Dirección de la **Escuela La Vega de Tabay / Diolys María Paredes (Código DEA `OD14281419`)** y corroborado por la supervisión municipal de Santos Marquina, quienes no visualizaban a las dos funcionarias inyectadas (`19592468` y `20434134`). El análisis forense reveló que mientras los documentos existían físicamente en Firestore, las consultas del frontend (`personalWizard.js` línea 1590 y `admin.js` línea 5101) filtran de manera estricta por el campo `codigo-plantel` (kebab-case). Debido a que el script de inyección había guardado el campo en formato camelCase (`codigoPlantel`), Firestore excluía a las funcionarias del conjunto de resultados.

### Acciones Realizadas
1. **Colección `cargos_personal`:** Se actualizaron los documentos `OD14281419_19592468` y `OD14281419_20434134` inyectando el esquema dual completo de compatibilidad: `codigo-plantel`, `codigoDEA`, `codigoPlantel`, `nombre-apellido`, `nombre`, `cedula-identidad`, `tipo-personal` y `situacion-laboral`.
2. **Colección `planteles`:** Se normalizó el arreglo `personal_resumen` de `planteles/OD14281419` para garantizar que las llaves `nombre`, `nombres` y `nombre-apellido` existan en cada elemento para la renderización sin fisuras en la Ficha Municipal de Supervisión.
3. **Métricas Zero-Cost:** 3 escrituras en Firestore (0.015% del cupo diario).


---

## [Operación Forense] - 2026-11-04 (Operativo CASO_HUERFANOS Lote 9: Municipio Andrés Bello - Inyección de 37 Funcionarios en 11 Planteles con Esquema Dual y Política Anti-Traslados)

### Resumen Técnico
Se procesó el comando `CASO_HUERFANOS` (Lote 9) contentivo de 51 funcionarios reportados por direcciones educativas en 15 planteles del **Municipio Andrés Bello** (La Azulita). Tras la auditoría estricta contra el maestro `migracion/RAC ESTADO MERIDA - PERSONAL.csv` y aplicando la política institucional de **cero traslados sin resolución oficial**:
- **37 funcionarios** fueron validados con adscripción idéntica en RAC e inyectados exitosamente en Cloud Firestore.
- **6 funcionarios** fueron detectados con adscripción formal a otros planteles en RAC (se reportaron en sus sedes de origen sin transferencias forzadas).
- **8 funcionarios** no figuraban en la nómina central MPPE RAC (Madres Cocineras CNAE, personal Fundabit y contratos no centralizados).

### Acciones Realizadas
1. **Colección `cargos_personal`:** Se crearon 37 documentos individuales bajo el patrón `{codigoDEA}_{cedula}` implementando el esquema dual de compatibilidad exhaustiva (`codigo-plantel`, `codigoDEA`, `codigoPlantel`, `nombre-apellido`, `nombre`, `nombres`, `cedula-identidad`, `cedula`, `tipo-personal`, `tipoPersonal`, `situacion-laboral`).
2. **Colección `planteles`:** Se actualizaron 11 documentos de planteles mediante transformaciones atómicas (`appendMissingElements` e `increment`), agregando a los trabajadores al arreglo `personal_resumen` con todas sus claves redundantes y actualizando `total_personal` y `ultima_actualizacion`.
3. **Métricas Zero-Cost y Rate-Limit Bypass:** Se utilizaron commits atómicos y transformaciones del servidor sin consumo de cuota de lectura en cliente, ejecutando 48 operaciones de escritura con 100% de efectividad.
4. **Reporte Institucional:** Generado `scratch/whatsapp_message_lote9.txt` con estructura oficial en 2 partes, omitiendo el bloque de recaudos en la Parte 2 según directriz del usuario.


---

## [Operación Forense] - 2026-11-04 (Protocolo correos_afectados: Rescate de Acceso y Sincronización de Nóminas para Gonzalo Mora Araque y Escuela de Emprendimiento Daysi M. Bravo)

### Resumen Técnico
Se procesó la instrucción `correos_afectados` para regularizar el acceso institucional de dos planteles educativos del Estado Mérida:
1. **`escuelagonzalomoraaraque@gmail.com`**: Vinculada a la **Escuela Gonzalo Mora Araque (Código DEA `OD10571403`)**, Municipio Antonio Pinto Salinas (Santa Cruz de Mora). Se constató la existencia de la cuenta en Firebase Auth (UID `rNpCJi5kCLai300296BWEFmqdo63`), se forzó `emailVerified: true`, se sincronizó su expediente en `usuarios/`, se generó su enlace oficial Out-of-Band (OOB) y se inyectaron sus 5 funcionarios en `cargos_personal` y `planteles/OD10571403`.
2. **`escuelaemprendimientodaysimba@gmail.com`**: Vinculada a la **Escuela para el Emprendimiento Daysi Matilde Bravo Álvarez (Código DEA `ON13841414`)**, Municipio Obispo Ramos de Lora (Santa Elena de Arenales). Dado que no existía en Firebase Auth, se aprovisionó la cuenta directamente (UID `zvoNo1nqU9MBY43TvJi5vQdk9Eg1`) con `emailVerified: true`, se creó su documento administrativo en `usuarios/`, se generó su enlace OOB de asignación de contraseña y se inyectaron sus 4 funcionarias en `cargos_personal` y `planteles/ON13841414`.

### Acciones Realizadas
1. **Firebase Authentication:** 1 cuenta verificada y 1 cuenta aprovisionada administrativamente. Se emitieron los enlaces OOB oficiales para activación inmediata vía WhatsApp.
2. **Colección `usuarios`:** Creados/actualizados ambos documentos con rol institucional `plaadmin`, estatus `APROBADO` y asignación jerárquica estricta a sus respectivos códigos DEA.
3. **Colección `cargos_personal`:** Inyectados 9 expedientes individuales con esquema dual kebab/camelCase (`codigo-plantel`, `codigoDEA`, `codigoPlantel`, etc.).
4. **Colección `planteles`:** Actualizados ambos planteles fijando `total_personal` (5 y 4 respectivamente) y su consolidado `personal_resumen`.
5. **Métricas Zero-Cost:** Operación ejecutada mediante commits atómicos directos protegiendo la cuota Spark de Firestore.


---

## [Operación Forense] - 2026-11-04 (Operativo CASO_HUERFANOS Lote 10: Municipio Santos Marquina - Inyección de 9 Funcionarios en 3 Planteles con Esquema Dual)

### Resumen Técnico
Se procesó el comando `CASO_HUERFANOS` (Lote 10) contentivo de 10 trabajadores reportados en 3 planteles del **Municipio Santos Marquina** (Tabay). Tras la auditoría contra el maestro `migracion/RAC ESTADO MERIDA - PERSONAL.csv`:
- **9 funcionarios** fueron validados en RAC en sus respectivos planteles solicitados e inyectados exitosamente en Cloud Firestore.
- **1 funcionaria** (Mariluz Domínguez, C.I. 15.923.230 en `OD17631419`) no figura en la nómina central MPPE RAC y fue reservada en el reporte oficial.

### Acciones Realizadas
1. **Colección `cargos_personal`:** Creados 9 expedientes individuales bajo el patrón `{codigoDEA}_{cedula}` implementando el esquema dual de compatibilidad (`codigo-plantel`, `codigoPlantel`, `codigoDEA`, `nombre-apellido`, `nombre`, `nombres`, `cedula-identidad`, `cedula`, `tipo-personal`, `tipoPersonal`, `situacion-laboral`).
2. **Colección `planteles`:** Actualizados los documentos `OD17631419` (+2), `OD03311419` (+4) y `OD02891419` (+3) mediante transformaciones atómicas (`appendMissingElements` e `increment`).
3. **Métricas Zero-Cost:** 12 escrituras atómicas en Firestore sin consumo de cuota de lectura en cliente.
4. **Reporte Institucional:** Generado `scratch/whatsapp_message_lote10.txt` con estructura oficial en 2 partes, omitiendo el bloque de recaudos en la Parte 2.


---

## [Operación Forense] - 2026-11-04 (Protocolo correos_afectados: Rescate de Acceso y Sincronización Integral de Nómina para E.B. San Rafael de Tabay - S2872D1419)

### Resumen Técnico
Se atendió el reporte de rescate bajo la directriz `correos_afectados` para la cuenta institucional **`uesanrafaeldetabay@gmail.com`**:
1. **Identificación Institucional:** Corresponde a la **E.B. San Rafael de Tabay / Epónimo "José Roberto Contreras Márquez" (Código DEA `S2872D1419`)**, ubicada en la Parroquia Tabay, Municipio Santos Marquina (Dependencia Nacional, Código Estadístico 140804).
2. **Firebase Authentication:** Cuenta localizada y validada (UID `c2g4MN6oxffCdZqjgh3bvBJAXPq1`, `emailVerified: true`). Se emitió el enlace seguro oficial Out-of-Band (OOB) para asignación de clave vía WhatsApp.
3. **Colección `usuarios`:** Documento administrativo actualizado con rol institucional `plaadmin`, estatus `APROBADO` y vinculación estricta al código DEA `S2872D1419`.
4. **Nómina Oficial RAC (77 Funcionarios):** Se inyectaron exitosamente al 100% los 77 expedientes completos en `cargos_personal/S2872D1419_${cedula}` implementando el esquema dual de compatibilidad (`codigo-plantel`, `codigoDEA`, etc.) y se actualizó `planteles/S2872D1419` consolidando el arreglo `personal_resumen` con `total_personal: 77`.
5. **Métricas Zero-Cost:** Operación ejecutada mediante batches de commits atómicos en 7 segundos, con cero consumo de cuota de lectura en cliente.


---

## [Operación Forense] - 2026-11-04 (Operativo CASO_HUERFANOS Lote 11: Municipio Zea - Inyección de 6 Funcionarios en EB Haydee Maldonado de Toro OD01971423)

### Resumen Técnico
Se procesó el comando `CASO_HUERFANOS` (Lote 11) para la **Escuela Bolivariana Haydee Maldonado de Toro (Código DEA `OD01971423`)**, ubicada en Caño El Tigre, Municipio Zea. Los 6 funcionarios reportados por la dirección fueron validados al 100% en la nómina oficial del RAC e inyectados en Cloud Firestore. Durante la operación se renovó proactivamente el token OAuth2 administrativo tras detectar su expiración de 1 hora.

### Acciones Realizadas
1. **Colección `cargos_personal`:** Creados 6 expedientes individuales bajo el patrón `OD01971423_{cedula}` con el esquema dual exhaustivo (`codigo-plantel`, `codigoPlantel`, `codigoDEA`, etc.).
2. **Colección `planteles`:** Actualizado el documento `planteles/OD01971423` mediante transformaciones atómicas (`appendMissingElements` e `increment`), agregando a los trabajadores al arreglo `personal_resumen`.
3. **Métricas Zero-Cost:** 7 escrituras atómicas en Firestore sin consumo de cuota de lectura en cliente.
4. **Reporte Institucional:** Generado `scratch/whatsapp_message_lote11.txt` para difusión institucional.


---

## [Operación Forense] - 2026-11-04 (Operativo CASO_HUERFANOS Lote 12: Municipio Julio César Salas - Inyección de 9 Funcionarios en 2 Planteles con Esquema Dual y Política Anti-Traslados)

### Resumen Técnico
Se procesó el comando `CASO_HUERFANOS` (Lote 12) contentivo de 12 trabajadores reportados en 2 planteles del **Municipio Julio César Salas**:
- **9 funcionarios** fueron validados en nómina RAC en sus respectivos planteles e inyectados exitosamente en Cloud Firestore (1 en `OD12261410` y 8 en `OD12321410`).
- **1 funcionaria** (Sulay Josefina Moreno Blanco, C.I. 18.615.107) fue detectada con adscripción en RAC a `OD17141410` (Escuela Roberto Picón Lares); en estricto cumplimiento de la política anti-traslados, fue reservada en el reporte oficial de su plantel de origen sin transferencias no autorizadas.
- **2 funcionarias** no figuraban en la nómina central MPPE RAC (`OD12261410`: Dairy Moreno y Oriannys Labastida).

### Acciones Realizadas
1. **Colección `cargos_personal`:** Creados 9 expedientes individuales bajo el patrón `{codigoDEA}_{cedula}` implementando el esquema dual de compatibilidad (`codigo-plantel`, `codigoPlantel`, `codigoDEA`, `nombre-apellido`, `nombre`, `nombres`, `cedula-identidad`, `cedula`, `tipo-personal`, `tipoPersonal`, `situacion-laboral`).
2. **Colección `planteles`:** Actualizados los documentos `planteles/OD12261410` (+1) y `planteles/OD12321410` (+8) mediante transformaciones atómicas (`appendMissingElements` e `increment`).
3. **Métricas Zero-Cost:** 11 escrituras atómicas en Firestore sin consumo de cuota de lectura en cliente.
4. **Reporte Institucional:** Generado `scratch/whatsapp_message_lote12.txt` con estructura oficial en 2 partes, omitiendo el bloque de recaudos en la Parte 2.


---

## [Operación Forense] - 2026-11-04 (Operativo CASO_HUERFANOS Lote 13: Municipio Santos Marquina - Inyección de 2 Funcionarios en J.I. 21 de Noviembre OD17621419 con Esquema Dual)

### Resumen Técnico
Se procesó el comando `CASO_HUERFANOS` (Lote 13) para el **J.I. 21 de Noviembre (Código DEA `OD17621419`)**, ubicado en la Parroquia Tabay, Municipio Santos Marquina. Los 2 funcionarios reportados por la institución fueron validados al 100% en la nómina oficial del RAC e inyectados en Cloud Firestore.

### Acciones Realizadas
1. **Colección `cargos_personal`:** Creados 2 expedientes individuales bajo el patrón `OD17621419_{cedula}` con el esquema dual exhaustivo (`codigo-plantel`, `codigoPlantel`, `codigoDEA`, `nombre-apellido`, `nombre`, `nombres`, `cedula-identidad`, `cedula`, `tipo-personal`, `tipoPersonal`, `situacion-laboral`):
   - `OD17621419_19146126` (Yenny Lisbeth Rangel Parra - Docente II / Aula Boliv. / Cumple funciones como Director).
   - `OD17621419_18965995` (Rosa Peña - Aseador I / Obrero).
2. **Colección `planteles`:** Actualizado el documento `planteles/OD17621419` mediante transformaciones atómicas (`appendMissingElements` e `increment`), agregando a los trabajadores al arreglo `personal_resumen`.
3. **Métricas Zero-Cost:** 3 escrituras atómicas en Firestore sin consumo de cuota de lectura en cliente.
4. **Reporte Institucional:** Generado `scratch/whatsapp_message_lote13.txt` para difusión institucional en WhatsApp.


---

## [Operación Forense] - 2026-11-04 (Operativo CASO_HUERFANOS Lote 14: Municipio Santos Marquina - Inyección de 3 Funcionarios en OD14271419, OD14331419 y OD03311419 con Esquema Dual y Política Anti-Traslados)

### Resumen Técnico
Se procesó el comando `CASO_HUERFANOS` (Lote 14) para la **Escuela Luis Alberto Sulbarán (Código DEA `OD14271419`)**, ubicada en la Parroquia Tabay, Municipio Santos Marquina. Del listado de 7 trabajadores reportados:
- **1 funcionaria** (Ana María Aranguren Villarreal, C.I. 19.146.385) fue validada en RAC en su sede solicitada (`OD14271419`) como Docente de Primaria e inyectada exitosamente.
- **2 funcionarias** reportadas en comisión/funciones externas fueron validadas y sincronizadas formalmente en sus planteles oficiales RAC:
  - Vanessa Virginia Márquez Benítez (C.I. 17.239.501) en `OD14331419` (Escuela Aquiles Nazoa) con medida de protección.
  - María Marleny Lacruz Paredes (C.I. 16.664.770) en `OD03311419` (E.B. Francisco Antonio Zerpa) en funciones directivas.
- **4 funcionarios** clasificados en Media General no figuraban en la nómina central MPPE RAC y fueron reservados en el reporte oficial.

### Acciones Realizadas
1. **Colección `cargos_personal`:** Creados 3 expedientes individuales con esquema dual kebab/camelCase (`codigo-plantel`, `codigoPlantel`, `codigoDEA`, `nombre-apellido`, `nombre`, `nombres`, `cedula-identidad`, `cedula`, `tipo-personal`, `tipoPersonal`, `situacion-laboral`):
   - `OD14271419_19146385` (Ana María Aranguren Villarreal - Docente Único D/U).
   - `OD14331419_17239501` (Vanessa Virginia Márquez Benítez - Docente Único D/U).
   - `OD03311419_16664770` (María Marleny Lacruz Paredes - Docente IV).
2. **Colección `planteles`:** Actualizados los documentos `planteles/OD14271419` (+1), `planteles/OD14331419` (+1) y `planteles/OD03311419` (+1) mediante transformaciones atómicas (`appendMissingElements` e `increment`).
3. **Métricas Zero-Cost:** 6 escrituras atómicas en Firestore sin consumo de cuota de lectura en cliente.
4. **Reporte Institucional:** Generado `scratch/whatsapp_message_lote14.txt` con estructura oficial en 2 partes, omitiendo el bloque de recaudos en la Parte 2.


---

## [Operación Forense] - 2026-11-04 (Operativo CASO_HUERFANOS: Escuela Loma del Pueblo / Isidra Antonia Monsalve OD14251419 - Sincronización Integral de Nómina)

### Resumen Técnico
Se atendió la solicitud de auditoría técnica y rescate para la **Escuela Loma del Pueblo / Epónimo Isidra Antonia Monsalve (Código DEA `OD14251419`)**, ubicada en la Parroquia Tabay, Municipio Santos Marquina (Dependencia Estadal, Código Estadístico 140798). 
- **Diagnóstico:** Se constató que la directora cuenta con usuario activo en Firebase Auth (`escuelaisidramonsalves@gmail.com`) habiendo ingresado en la fecha, pero la nómina del plantel no había sido precargada en Cloud Firestore (mostrándose en blanco con 0 personal).
- **Validación RAC:** Se localizó al 100% de la nómina central oficial ministerial: **Merines Madelein Carrillo Albornoz (C.I. V-19.592.260)**, Docente Contratada en funciones directivas y secretariales.
- **Inyección:** Se creó el expediente individual en `cargos_personal/OD14251419_19592260` con esquema dual exhaustivo y se actualizó `planteles/OD14251419` incorporándola a `personal_resumen` e incrementando `total_personal: 1`.

### Acciones Realizadas
1. **Colección `cargos_personal`:** Creado el expediente individual `OD14251419_19592260` implementando el estándar de doble nomenclatura (`codigo-plantel`, `codigoPlantel`, `codigoDEA`, `nombre-apellido`, `nombre`, `nombres`, `cedula-identidad`, `cedula`, `tipo-personal`, `tipoPersonal`, `situacion-laboral`).
2. **Colección `planteles`:** Actualizado el documento `planteles/OD14251419` mediante transformaciones atómicas (`appendMissingElements` e `increment`).
3. **Métricas Zero-Cost:** 2 escrituras directas ejecutadas con 0 consumo de cuota de lectura en cliente.
4. **Reporte Institucional:** Generado `scratch/whatsapp_message_od14251419.txt` para difusión institucional.


---

## [v2.29.7] - 2026-11-05 (Hotfix: Sincronización y Purga de Caché en Edición de Planteles)

### Resumen Técnico
Se diagnosticó y corrigió el fallo de persistencia visual reportado al editar planteles desde el panel de administración (`#modal-plantel` en `admin.js`). Aunque la actualización en Firestore se completaba con éxito en Google Cloud, la tabla y la ficha de supervisión seguían mostrando los datos desactualizados debido a que `sessionStorage` (`sgh_cache_planteles_ESTADAL` y cachés municipales) retenía los datos anteriores y cortaba la sincronización. Adicionalmente, planteles históricos con `nombre-plantel` plano no renderizaban su nombre nominal.

### Acciones Realizadas
1. **Módulo Administrativo (`webapp/src/admin.js`):**
   - Actualización directa en memoria del arreglo `currentPlanteles` al guardar la edición de cualquier plantel, manteniendo intactas la matrícula, secciones y nómina.
   - Purga y sincronización inmediata de `sessionStorage` (`limpiarPlantelesEstadalCache()` y `limpiarPlantelesMunCache()`).
   - Invalidación de caché en `window._cacheSupervision[dea]` para evitar discrepancias al abrir la Ficha de Auditoría.
   - Implementación del parámetro `forzarSync` en `loadPlanteles(forzarSync = true)` para eludir cachés estáticos.
   - Adición del botón y listener `#btn-refrescar-planteles` para sincronización manual directa con el servidor.
   - Blindaje de selectores y campos de texto en `openPlantelModal` con fallbacks robustos para nombres planos (`nombre-plantel.nominal || nombre_plantel || nombre`) y códigos DEA (`codigos.plantel || codigoPlantel || codigoDEA || id`).
   - Sincronización en eliminación de planteles (`btn-del-plantel`) filtrando memoria y depurando caché.
2. **Módulo de Directores (`webapp/src/main.js`):**
   - Inyección de purga de cachés de sesión al guardar datos de matrícula y plantel en `form.onsubmit`.
   - Soporte de compatibilidad dual para llaves canónicas en Firestore (`nuevo_eponimo`, `codigoPlantel`, `codigoDEA`).
3. **Interfaz y SemVer (`webapp/index.html` y `webapp/package.json`):**
   - Adición del botón `🔄 Sincronizar` en la barra de herramientas de la tabla de planteles.
   - Elevación de versión a `v2.29.7` en los 5 encabezados e interfaces.
   - Compilación exitosa en Vite y despliegue oficial a Firebase Hosting (`https://sgh-merida.web.app`).


---

## [Operación Forense] - 2026-11-05 (Operativo CASO_HUERFANOS: Escuela Roberto Picón Lares OD01021410 - Inclusión Exclusiva Anti-Duplicados)

### Resumen Técnico
Se procesó el comando `CASO_HUERFANOS` para la **Escuela Roberto Picón Lares (Código DEA `OD01021410`)**, ubicada en Arapuey, Municipio Julio César Salas. Se ejecutó una auditoría cruzada integral sobre los 4 docentes reportados:
- **3 docentes preexistentes en sistema:** Beatriz Coromoto Quevedo Hernández (C.I. 13.825.307), Mario Gerardo Ramírez Moreno (C.I. 15.942.671) y Rosmery Paola Vergara Abreu (C.I. 17.436.056) poseen cargos en sistema vinculados a funciones directivas/enlaces en otras instituciones (`OD12241410`, `OD12301410` y `OD12281410`). Siguiendo la estricta directriz del usuario de **cero duplicados**, estos 3 funcionarios **NO fueron modificados ni duplicados**.
- **1 docente huérfana rescatada:** Isbelys Alejandra Gómez Rodríguez (C.I. 19.383.306) no poseía ningún registro en Firebase y fue localizada al 100% en la nómina oficial RAC como titular de aula.

### Acciones Realizadas
1. **Colección `cargos_personal`:** Creado el expediente individual `OD01021410_19383306` para Isbelys Alejandra Gómez Rodríguez con esquema dual completo (kebab-case y camelCase), cargo TSU en Educación (Aula Integrada), 40 horas académicas, titularidad nacional.
2. **Colección `planteles`:** Actualizado el documento `planteles/OD01021410` incorporando a Isbelys Gómez a `personal_resumen`, elevando la nómina institucional de 54 a 55 funcionarios.
3. **Métricas Zero-Cost:** 2 escrituras directas ejecutadas con 0 consumo de cuota de lectura en cliente.
4. **Reporte Institucional:** Generado reporte de difusión oficial para WhatsApp.


---

## [Operación Forense] - 2026-11-05 (Operativo CASO_HUERFANOS: Municipio Julio César Salas - Inclusión Exclusiva Anti-Duplicados en S3379N1410 y OD17141410)

### Resumen Técnico
Se procesó el comando `CASO_HUERFANOS` para 4 planteles del Municipio Julio César Salas correspondientes a 7 funcionarios:
- **Liceo Emira Matheus (`S3379N1410`):** Validadas en RAC e inyectadas 2 funcionarias huérfanas: Yoeliys Del Valle Rodríguez Fernández (C.I. 19.713.568, Docente III de Aula, 20 hrs) y Milagros Del Valle Villarreal (C.I. 18.864.994, Despensero Obrero). Yoneida Coromoto Guerra (C.I. 15.142.594) fue protegida contra duplicados por existir previamente en `OD12261410`.
- **Escuela María Dalia Durán de Montilla (`OD17141410`):** Validada en RAC e inyectada Sulay Josefina Moreno Blanco (C.I. 18.615.107, Docente Único D/U, 40 hrs).
- **Complejo Educativo Omar Gregorio Rivas (`S2855D1410`):** Yuleny Del Carmen Bernal Rangel (C.I. 19.529.390) fue protegida contra duplicados por estar 100% registrada y visible en el sistema.
- **Complejo Educativo Braulio Belandria (`OD12261410`):** Dairy Dioveli Moreno Acevedo (C.I. 20.352.557) y Oriannys Alexandra Labastida Castillo (C.I. 29.994.198) no figuraban en el archivo ministerial RAC y se dejaron asentadas para verificación del CDCE.

### Acciones Realizadas
1. **Colección `cargos_personal`:** Creados 3 expedientes individuales con esquema dual canónico (kebab-case y camelCase):
   - `S3379N1410_19713568` (Yoeliys Del Valle Rodríguez Fernández).
   - `S3379N1410_18864994` (Milagros Del Valle Villarreal).
   - `OD17141410_18615107` (Sulay Josefina Moreno Blanco).
2. **Colección `planteles`:** Actualizados los documentos:
   - `planteles/S3379N1410`: incorporadas 2 funcionarias a `personal_resumen` (de 8 a 10).
   - `planteles/OD17141410`: incorporada 1 funcionaria a `personal_resumen` (de 2 a 3).
3. **Métricas Zero-Cost:** 5 escrituras atómicas directas con 0 consumo de cuota de lectura en cliente.
4. **Reporte Institucional:** Generado reporte oficial en `scratch/whatsapp_message_lote17.txt`.


---

## [Operación Forense] - 2026-11-05 (Operativo CASO_HUERFANOS: Municipio Andrés Bello - Inclusión Exclusiva Anti-Duplicados en S1465D1402 y OD05511402)

### Resumen Técnico
Se procesó el requerimiento `CASO_HUERFANOS` para 8 funcionarios ubicados en el Municipio Andrés Bello (La Azulita):
- **Auditoría Cruzada RAC vs Firebase:**
  * **CB La Azulita (`S1465D1402`):** Se validaron al 100% en RAC ministerial 6 funcionarios sin registro previo en Firebase (Carmen Victoria Mancilla Fernández C.I. 19.503.499, Sandra Evelin Becerra Sánchez C.I. 19.752.765, Richard Alexander Herrera Salazar C.I. 19.752.861, Damaris Andreina Puentes Monsalve C.I. 19.752.687, Mayerlyn Coromoto Marquina C.I. 21.570.218, y Elizabeth Nava Peña C.I. 20.432.818 - Obrera).
  * **Complejo Educativo Jesús Manuel Nava (`OD05511402`):** Se validó en RAC a Yoniraima del Carmen Mendoza Salas (C.I. 12.355.160, Docente V Estadal) sin registro previo en Firebase.
  * **IEE 22 de Febrero (`OD16191402`):** Se detectó que el registro solicitado para Luz Enyd Claro Sánchez correspondía a la C.I. oficial 12.654.339 (con código 1163DI). Al verificar en Firebase, se constató que ya existía con expediente completo en `cargos_personal/OD16191402_12654339`, por lo que fue protegida y **no se duplicó**.

### Acciones Realizadas
1. **Colección `cargos_personal`:** Creados 7 expedientes individuales con esquema dual exhaustivo (kebab-case y camelCase):
   - `S1465D1402_19503499` (Carmen Victoria Mancilla Fernández - Docente IV / Aula)
   - `S1465D1402_19752765` (Sandra Evelin Becerra Sánchez - Docente II / Aula)
   - `S1465D1402_19752861` (Richard Alexander Herrera Salazar - Docente NG / Aula)
   - `S1465D1402_19752687` (Damaris Andreina Puentes Monsalve - Docente NG / Aula)
   - `S1465D1402_21570218` (Mayerlyn Coromoto Marquina - Docente II / Aula)
   - `S1465D1402_20432818` (Elizabeth Nava Peña - Aseador II / Obrero)
   - `OD05511402_12355160` (Yoniraima del Carmen Mendoza Salas - Docente V)
2. **Colección `planteles`:**
   - `planteles/S1465D1402`: incorporados 6 funcionarios a `personal_resumen` (de 39 a 45).
   - `planteles/OD05511402`: incorporada 1 funcionaria a `personal_resumen` (de 12 a 13).
3. **Métricas Zero-Cost:** 9 escrituras atómicas directas con 0 consumo de cuota de lectura en cliente.
4. **Reporte Institucional:** Generado y entregado el reporte oficial estructurado para WhatsApp.


---

## [Nueva Funcionalidad - v2.30.0] - 2026-11-05 (Módulo de Auditoría Quirúrgica de Personal y Detección de Duplicados en Tiempo Real)

### Resumen Técnico
Se diseñó, desarrolló e integró el módulo **"Auditor de Cédulas y Expedientes"** para el rol superadmin, zonadmin y munadmin en el sistema SGH v2.30.0. Este módulo permite responder en tiempo real a denuncias de duplicidades de personal o funcionarios cruzados entre planteles, inspeccionando la totalidad de su expediente laboral sin violar las directrices de cuota gratuita (Zero-Cost).

### Acciones Realizadas
1. **Frontend / UI (`webapp/index.html`):**
   - Agregado el botón directo `🔍 Auditor de Cédula` en el panel de navegación lateral `#admin-sidebar`.
   - Creada la pestaña `#admin-tab-auditor-cedula` con interfaz ejecutiva, formulario de búsqueda con validación instantánea por teclado (`Enter`), estado de bienvenida y spinner de procesamiento reactivo.
   - Incremento SemVer a **v2.30.0** en los 5 encabezados e interfaces institucionales.
2. **Lógica de Auditoría Zero-Cost (`webapp/src/admin.js`):**
   - Implementada función `setupAuditorCedula()` ejecutando consulta indexada directa sobre `cargos_personal` filtrando por `cedula` en arreglo de variantes (numérica y prefijo V/E).
   - Costo de cuota ultra-optimizado: 1 lectura si el funcionario es único, 2 lecturas si está duplicado, 0 lecturas si no existe.
   - Generación de **Alerta de Duplicidad** y **Tabla Comparativa Frente a Frente** ante registros múltiples en planteles distintos.
   - Generación de **Fichas Completas Detalladas** por cada aparición institucional: datos laborales, carga horaria desglosada (planes 31059, 31060 o primaria), contacto, dotación, salud y observaciones del expediente.
   - Enlace directo a *"Ver Ficha de Escuela"* (`abrirFichaAuditoria`) y *"Modo Supervisión"* (`iniciarSupervisionPlantel`).
3. **Control de Versiones y Despliegue:**
   - Actualizado `webapp/package.json` a `2.30.0`.
   - Compilación exitosa en Vite (819ms) y despliegue a producción en Firebase Hosting (`https://sgh-merida.web.app`).


---

## [Operación Forense] - 2026-11-05 (Operativo CASO_HUERFANOS: Aguas Caliente OD14291419 - Inclusión Exclusiva Anti-Duplicados)

### Resumen Técnico
Se procesó el requerimiento `CASO_HUERFANOS` para 2 funcionarias pertenecientes al **Plantel Aguas Caliente (Código DEA `OD14291419`)**, Parroquia Tabay, Municipio Santos Marquina:
- **Auditoría Cruzada RAC vs Firebase:**
  * **María Adelaida Briceño Avendaño (C.I. 20.849.050):** Validada en nómina ministerial RAC como Docente Contratado (MI-4697), 40 horas académicas, titularidad no, dependencia estadal, activa. Poseía 0 registros en Firebase.
  * **Yusmary Del Valle Sánchez Sánchez (C.I. 23.722.629):** Validada en nómina ministerial RAC como Cocinero (8990N), 40 horas administrativas, titularidad nacional, obrero, activa, Cocinera de la Patria. Poseía 0 registros en Firebase.
  * Ambas resultaron ser huérfanas legítimas validadas con cero riesgo de duplicidad.

### Acciones Realizadas
1. **Colección `cargos_personal`:** Creados 2 expedientes individuales con esquema dual canónico (kebab-case y camelCase):
   - `OD14291419_20849050` (María Adelaida Briceño Avendaño).
   - `OD14291419_23722629` (Yusmary Del Valle Sánchez Sánchez).
2. **Colección `planteles`:** Actualizado `planteles/OD14291419` incorporando a ambas funcionarias en `personal_resumen`, elevando la nómina institucional de 3 a 5 trabajadores.
3. **Métricas Zero-Cost:** 3 escrituras atómicas directas con 0 consumo de cuota de lectura en cliente.
4. **Reporte Institucional:** Generado reporte oficial para WhatsApp.


---

## [Operación Forense] - 2026-11-05 (Protocolo correos_afectados: Regularización y Enlace Seguro para Escuela para el Emprendimiento Daysi Matilde Bravo Álvarez - ON13841414)

### Resumen Técnico
Se procesó la solicitud `correos_afectados` para la cuenta directiva **`escuelaemprendimientodaysimba@gmail.com`**:
- **Identificación:** Vinculada a la **Escuela para el Emprendimiento Daysi Matilde Bravo Álvarez (Código DEA `ON13841414`)**, Parroquia Santa Elena de Arenales, Municipio Obispo Ramos de Lora (Dependencia Estadal, Código Estadístico 141873).
- **Diagnóstico y Normalización:**
  * Cuenta en Firebase Auth verificada y activa (`emailVerified: true`, UID `zvoNo1nqU9MBY43TvJi5vQdk9Eg1`).
  * Perfil en `usuarios/zvoNo1nqU9MBY43TvJi5vQdk9Eg1` confirmado con rol `plaadmin`, estatus `APROBADO` y jerarquía oficial.
  * Normalizados metadatos institucionales canónicos en `planteles/ON13841414` (`nombre-plantel`, `denominacion`, `eponimo`, `nuevo_eponimo`, `codigos`).
  * Nómina ministerial de 4 docentes confirmada y operativa al 100% en `cargos_personal` y `personal_resumen`.
- **Acceso:** Emitido enlace seguro Out-of-Band (OOB) de restablecimiento de contraseña para entrega al director vía WhatsApp.






---

## [Operación Forense] - 2026-11-06 (Operativo CASO_HUERFANOS: Lote 21 - Miranda, Zea y Santos Marquina)

### Resumen Técnico
Se procesó el requerimiento operativo `CASO_HUERFANOS` contentivo de 34 funcionarios reportados en 4 planteles educativos:
- **Liceo Doctor José Ramón Vega (`S1361D1423`):** 34 funcionarios evaluados.
  * 33 funcionarios validados y confirmados en nómina ministerial RAC.
  * 1 caso de funcionario fallecido: Livia García (C.I. 8.086.564), registrado su estatus histórico sin generar distorsión activa.
- **Escuela Ruth del Carmen Sarauz (`OD15211423`):** Daniela Jeimar Meza Medina (C.I. 20.832.437) validada como Docente en RAC.
- **Isabel Molina de Jaimes (`OD05141421`):** Edwin Desiderio Rivera Ramírez (C.I. 20.217.334) validado.
- **Mario Mora (`OD05151421`):** Yusmari Katerin Araque Gutiérrez (C.I. 26.880.724) y Mariela Josefina Molina Sánchez (C.I. 14.255.151) validadas.

### Acciones Realizadas
1. **Colección `cargos_personal`:** Inyectados los 33 expedientes activos con esquema dual canónico, cargas horarias y homologación de cargos.
2. **Colección `planteles`:** Actualizados los documentos institucionales con su respectivo `personal_resumen` y conteo de nómina (`total_personal`).
3. **Métricas Zero-Cost:** 37 escrituras directas ejecutadas con 0 consumo de cuota de lectura en cliente.


---

## [Ingeniería de Software] - 2026-11-06 (Hotfix v2.30.1: Motor de Matrícula Dinámica y Subtotales Zero-Cost)

### Resumen Técnico
Se corrigió la desconfiguración de cálculo dinámico en el formulario de matrícula del plantel:
- Implementación de `recalcularMatriculaTotalUI()` en `webapp/src/main.js`.
- Recalcula dinámicamente en tiempo real los subtotales de Inicial, Primaria, Media General, Media Técnica, Especial y Adulto, así como el campo maestro `#inp-matricula-total`.
- Preservación de valores en memoria al transicionar de sección única (`U`) a secciones múltiples (`A`, `B`).
- Despliegue de producción v2.30.1 en Firebase Hosting.


---

## [Operación Forense] - 2026-11-06 (Protocolo correos_afectados: Regularización y Enlaces Seguros en Tovar y Antonio Pinto Salinas)

### Resumen Técnico
Se atendió el protocolo `correos_afectados` para 3 cuentas institucionales con accesos bloqueados:
1. **`ee.obduliaj@gmail.com` (Escuela Obdulia Jaimes de Medina / NER 015 - `OD09721421`):**
   - Firebase Auth: Cuenta activada con `emailVerified: true` (UID `DfCOur9Qz2SUqwjs35sd8WsBma52`).
   - Firestore: Perfil de usuario en `usuarios/` aprobado con `codigoDEA: "OD09721421"` y rol `plaadmin`.
   - Expediente docente de Elena Yusmery Rivas Ruiz (C.I. 14.401.318, Docente Único) incorporado en `cargos_personal` y en `personal_resumen` de `planteles/OD09721421` preservando intacta la matrícula existente.
   - Enlace OOB de restablecimiento de contraseña generado.
2. **`escuelagonzalomoraaraque@gmail.com` (Escuela Gonzalo Mora Araque - `OD10571403`):**
   - Perfil homologado con `codigoDEA: "OD10571403"`, `aprobado: true` y rol `plaadmin`.
   - Confirmada nómina de 5 funcionarios en `cargos_personal` y `personal_resumen`.
   - Enlace OOB generado.
3. **`escuelajme@gmail.com` (Escuela José María España - `OD04831403`):**
   - Firebase Auth: Activado `emailVerified: true` (UID `IlGMbdzJZxSNojvwviP483toKIk1`).
   - Perfil de usuario en `usuarios/` aprobado con rol `plaadmin` y código DEA `OD04831403`.
   - Nómina completa de 5 funcionarios enriquecida con identificadores duales en sus expedientes preexistentes para garantizar **cero duplicados**, y cargada a `personal_resumen` de `planteles/OD04831403`.
   - Enlace OOB generado.


---

## [Operación Forense] - 2026-11-06 (Operativo CASO_HUERFANOS: Municipio Tulio Febres Cordero - 56 Funcionarios en 18 Planteles)

### Resumen Técnico
Se procesó el archivo de huérfanos del Municipio Tulio Febres Cordero (`huerfanos/tuliofebrescordero.xlsx`) contentivo de 58 trabajadores reportados:
- **Auditoría Cruzada vs RAC.xlsx:**
  * 53 funcionarios validados con coincidencia exacta (100%) en cédula, nombres, cargo y código DEA.
  * 1 corrección tipográfica de cédula: Grilmer Yoel Ramírez Mendoza reportado como 20.743.627, corregido a su C.I. real en RAC **20.749.627** (Cocinero, OD16711422).
  * 2 correcciones tipográficas de código DEA: Alberys Villasmil y Yexaly Centeno reportadas erróneamente en OD17071522, reasignadas a su código ministerial oficial de la E.T.A. Don Luis Zambrano (**OD17071422**).
  * 2 casos en observación excluidos: Marisol Pérez Colina (C.I. 13.064.935 no figura en RAC; en el liceo aparece María Ángela Pérez Colina C.I. 15.590.083) y Luz Maidelin Olivar Villarreal (C.I. 16.710.110 no figura en RAC).
- **Control Anti-Duplicados:**
  * Cero registros previos en Firebase; 56 huérfanos legítimos confirmados.
- **Acciones Realizadas:**
  * Inyectados 56 expedientes en `cargos_personal` con esquema dual canónico completo.
  * Actualizadas las nóminas de 18 planteles educativos en `planteles/` (`personal_resumen` y `total_personal`) usando `updateMask` para blindar datos de matrícula.


---

## [Operación Forense] - 2026-11-06 (Operativo CASO_HUERFANOS: Municipio Tovar - 43 Funcionarios en 10 Planteles)

### Resumen Técnico
Se procesó el archivo de huérfanos del Municipio Tovar (`huerfanos/tovar.xlsx`) contentivo de 68 trabajadores reportados:
- **Control Anti-Duplicados:**
  * Se identificaron **16 funcionarios preexistentes en Firebase** (6 en el mismo plantel y 10 en sedes históricas/traslados como el Nucete Sardi `D1067D1421`).
  * En estricto cumplimiento de la política institucional de cero duplicados, estos 16 trabajadores **no fueron duplicados**.
- **Auditoría Cruzada vs RAC.xlsx:**
  * **43 funcionarios legítimos validados** con coincidencia plena en nómina ministerial RAC.
  * 9 casos en observación: 6 trabajadores de Claudio Vivas con dependencia nacional en registro ministerial, 2 con discrepancia de plantel en RAC (Raquel Rivas y Liz Hernández) y 1 no localizada (Margarita Ramírez).
- **Acciones Realizadas:**
  * Inyectados 43 expedientes individuales en `cargos_personal` con esquema dual y homologación ministerial.
  * Actualizadas las nóminas institucionales de 10 planteles en `planteles/` sincronizando `personal_resumen` y `total_personal`.
- **Comunicación Institucional:**
  * Generado y entregado el informe consolidado en formato nativo de WhatsApp.
---

## [Operación Forense] - 2026-11-06 (Operativo CASO_HUERFANOS: Municipio Tovar - Sede NER 559 Amador Morales Mora)

### Resumen Técnico
Se procesó el requerimiento específico de regularización del plantel omitido por el ministerio en la hoja oficial de escuelas:
- **Diagnóstico Forense de Sede:**
  * El código DEA ministerial `OD05041421` (NER 559 - Amador Morales Mora) fue omitido por el Ministerio de Educación en la hoja `PLANTELES` del RAC original, por lo que nunca fue migrado a Firebase y ambas trabajadoras quedaron catalogadas históricamente como huérfanas en `migracion/huerfanos.csv`.
- **Habilitación Institucional de Sede:**
  * Creado el documento `planteles/OD05041421` en Firebase con denominación `ESCUELA`, epónimo ministerial `AMADOR MORALES MORA`, nominal `NER 559`, municipio `TOVAR`, parroquia `TOVAR`, dependencia `NACIONAL`, turnos `MAÑANA` y estructura canónica.
- **Control Anti-Duplicados:**
  * Verificado en `cargos_personal` y en los 1.165 planteles registrados: 0 registros previos (0% duplicados).
- **Inyección y Sincronización:**
  * Inyectados 2 expedientes completos en `cargos_personal`:
    - **Sandra Gutiérrez** (C.I. 18.579.171) - Docente de Aula (40 hrs - Titular).
    - **Isamar Contreras** (C.I. 23.493.717) - Obrero / Cocinero (40 hrs - Sinceración de nómina).
  * Sincronizada la nómina en `planteles/OD05041421` (`personal_resumen` con 2 funcionarios y `total_personal: 2`).
- **Comunicación:**
  * Emitido informe oficial para WhatsApp en sintaxis nativa.
---

## [Auditoría Forense] - 2026-11-06 (Verificación CASO_HUERFANOS: Municipio Tovar - E.P.E.E. Ananías Avendaño ON14991421)

### Resumen Técnico
Se realizó la auditoría forense del archivo de personal remitido para la E.P.E.E. Ananías Avendaño (`ON14991421`) contentivo de 11 funcionarios:
- **Control Anti-Duplicados y Diagnóstico:**
  * Se constató que **los 11 funcionarios ya existen en Firebase** en la colección `cargos_personal` asociados al código `ON14991421`.
  * Al no ser trabajadores faltantes respecto a la base de datos, **no califican como huérfanos**.
- **Blindaje de Base de Datos:**
  * Por instrucción expresa y en estricto cumplimiento de la política de cero duplicados, no se ejecutó ninguna inyección ni modificación en la base de datos ("No hagamos nada").
- **Comunicación Institucional:**
  * Se generó y entregó informe oficial en formato nativo de WhatsApp para notificar a la directiva institucional que la totalidad del personal solicitado ya se encuentra debidamente resguardado en el sistema.
---

## [Operación Forense] - 2026-11-06 (Habilitación de Sede y Regularización: Municipio Tovar - U.E. Colegio Fe y Alegría S2004D1421)

### Resumen Técnico
Se procesó la solicitud de regularización de personal obrero/cocineras asignadas en apoyo institucional al Colegio Fe y Alegría (`S2004D1421`):
- **Habilitación de Sede Institucional:**
  * Creado el documento **`planteles/S2004D1421`** en Firebase con denominación `UNIDAD EDUCATIVA`, epónimo `COLEGIO FE Y ALEGRIA`, municipio `TOVAR`, dependencia `SUBVENCIONADO`, código estadístico `140951` e integrado al catálogo maestro del SGH.
- **Control Anti-Duplicados y Validación de Consistencia:**
  * 0% de duplicados: ninguna de las 6 trabajadoras existía previamente en Firebase.
  * Consistencia total de datos: cargos (`8990N` Cocinero I y `8991N` Cocinero II), dependencia nacional CNAE (`1200764`), estado civil, tallas y situaciones laborales validados al 100% contra los selectores oficiales del SGH.
- **Inyección y Sincronización:**
  * Inyectados 6 expedientes en `cargos_personal` (`S2004D1421_{cedula}`):
    - Anny Rosa Vargas Quiñones (25.586.357) – Cocinero
    - Maigualida Rujano (16.907.108) – Cocinero
    - Dana Elisa Nava Mejias (22.929.929) – Cocinero
    - Marlin Soret Gutiérrez Rujano (17.771.324) – Cocinero II
    - Siria Margarita Márquez (15.695.263) – Cocinero II
    - Rosaura Merliz Donado Suárez (12.346.840) – Cocinero
  * Sincronizada la nómina en `planteles/S2004D1421` (`personal_resumen` con 6 funcionarias y `total_personal: 6`).
- **Comunicación:**
  * Emitido informe oficial en sintaxis nativa de WhatsApp.
---

## [Operación Forense] - 2026-11-06 (Habilitación de Sede y Regularización: Municipio Tovar - U.E. Colegio Hna. Felisa Elustondo PD00141421)

### Resumen Técnico
Se procesó la regularización de la sede escolar y 3 trabajadoras recuperadas desde el búfer de autorecuperación de Excel:
- **Habilitación de Sede Institucional:**
  * Creado el documento **`planteles/PD00141421`** en Firebase con denominación `UNIDAD EDUCATIVA`, epónimo `COLEGIO HERMANA FELISA ELUSTONDO FE Y ALEGRIA`, parroquia `SAN FRANCISCO`, municipio `TOVAR`, dependencia `SUBVENCIONADO` y nivel `MEDIA TECNICA`.
- **Control Anti-Duplicados y Validación:**
  * Cero registros previos en Firebase (0% duplicados).
  * Consistencia total contra selectores oficiales del SGH (cargos `8990N` Cocinero I y `8036N` Obrero Certificado II en trámite de sinceración a cocinera, dependencias `1200764` y `6590851`).
- **Inyección y Sincronización:**
  * Inyectados 3 expedientes en `cargos_personal` (`PD00141421_{cedula}`):
    - Luz Marina Rosales Molina (14.255.770) – Cocinero
    - Esperanza Ramírez Contreras (14.771.604) – Cocinero
    - Luz Marina Molina de Molina (18.577.989) – Albañil (en sinceración a cocinera)
  * Sincronizada la nómina en `planteles/PD00141421` (`personal_resumen` con 3 trabajadoras y `total_personal: 3`).
- **Comunicación:**
  * Emitido informe oficial en sintaxis nativa de WhatsApp.
---

## [Operación Forense] - 2026-11-06 (Operativo CASO_HUERFANOS: Municipio Tovar - Reporte Directores 16 Casos en 6 Planteles)

### Resumen Técnico
Se procesó el reporte institucional remitido directamente por los directores de 6 planteles educativos del Municipio Tovar contentivo de 16 trabajadores:
- **Control Anti-Duplicados (Blindaje Institucional):**
  * Se identificaron **3 funcionarios preexistentes en Firebase**:
    - Francy Johana Márquez Graziosi (C.I. 20.830.141) en U.E. Monseñor Chacón (`OD02821421`).
    - Norma Josefina Guerrero de Guerrero (C.I. 8.086.413) en L.N. Félix Román Duque (`ON15731418`).
    - Jessica María Molina Barillas (C.I. 19.046.183) adscrita a E.P.E.E. Ananías Avendaño (`ON14991421`).
  * En estricto cumplimiento de la política de cero duplicados, estos 3 trabajadores **no fueron duplicados ni alterados**.
- **Auditoría Cruzada vs RAC.xlsx:**
  * **8 huérfanos legítimos validados** con asignación y coincidencia plena en el registro maestro ministerial de RAC:
    - 1 en U.E. Monseñor Chacón (`OD02821421`): Oriangel Alexandra Berbesi Tovar (20.397.276).
    - 4 en Escuela Estadal Santa Bárbara (`OD09731421`): Rudi Yoenis Hernández Rujano (19.848.413), Yeni Andreina Hernández de Guiza (19.046.074), Yisel Rocío Hernández Rujano (19.046.075) y Raquel Daniela García Hernández (20.395.724).
    - 1 en Complejo Educativo Félix Román Duque (`S0271D1421`): Zaida Coromoto Romero de Pereira (8.711.419).
    - 2 en J.I. Mercedes Elena Cordero de G / Milagros Chiquinquirá Quiñones (`OD14881421`): Maria Eugenia Rosales (19.047.200) y Fernando Alonso Suarez Rivas (19.486.703).
  * **5 casos en observación:** No figuran en RAC ni en Firebase (Liliam Guerrero 9.202.839, Angelica Moreno 31.209.563, Loida Cruces 13.013.608, Ana Escalante 19.046.510, Maryori Rondón 21.330.126).
- **Acciones Realizadas:**
  * Inyectados 8 expedientes individuales en `cargos_personal` (`{dea}_{cedula}`) con esquema dual y homologación ministerial.
  * Actualizadas las nóminas institucionales de 4 planteles en `planteles/` sincronizando `personal_resumen` y `total_personal` mediante `updateMask` para proteger datos de matrícula y generales.
- **Comunicación Institucional:**
  * Emitido el comunicado oficial en formato nativo de WhatsApp bajo la plantilla estandarizada del CDCE Mérida.
---

## [Operación Forense] - 2026-11-06 (Protocolo correos_afectados: Rescate de Acceso y Sincronización de Nómina CEI Tovar - OD14891421)

### Resumen Técnico
Se atendió el reporte de rescate bajo la directriz `correos_afectados` para la cuenta institucional **`sghmartintovar@gmail.com`**:
1. **Identificación Institucional:** Corresponde al **CEI Tovar / Epónimo oficial: "Martín Tovar y Tovar" (Código DEA `OD14891421`)**, Parroquia Tovar, Municipio Tovar (Dependencia Nacional, Código Estadístico 140923), bajo la dirección de la Prof. Thais del Valle Torres Osuna (C.I. V-12.048.817).
2. **Firebase Authentication:** Cuenta validada en Firebase Auth (UID `C9pCDb8wmHd2hZtb82qTf5txAM23`, `emailVerified: true`).
3. **Colección `usuarios`:** Perfil administrativo en `usuarios/C9pCDb8wmHd2hZtb82qTf5txAM23` confirmado con rol `plaadmin`, estatus `APROBADO` y vinculación estricta al código DEA `OD14891421`.
4. **Nómina Oficial RAC (31 Funcionarios - Cero Duplicados):**
   - Se constató que los 31 trabajadores registrados en RAC para `OD14891421` ya existían en Firestore en `cargos_personal` bajo identificadores legacy.
   - Se enriquecieron y sincronizaron sus 31 expedientes con llaves compuestas `OD14891421_{cedula}` y esquema canónico dual sin generar duplicados.
   - Se actualizó `planteles/OD14891421` normalizando los metadatos institucionales y consolidando `personal_resumen` con los 31 funcionarios (`total_personal: 31`).
5. **Generación OOB y Entrega WhatsApp:** Emisión de enlace seguro de restablecimiento de contraseña Out-of-Band y redacción del mensaje institucional oficial.
---

## [Operación Forense] - 2026-11-06 (Operativo CASO_HUERFANOS: Municipio Santos Marquina - Liceo Dr. Miguel Otero Silva S1539D1419)

### Resumen Técnico
Se procesó el requerimiento bajo el protocolo `CASO_HUERFANOS` para el **Liceo Dr. Miguel Otero Silva (`S1539D1419`)**, Parroquia Tabay, Municipio Santos Marquina:
- **Diagnóstico Forense y Auditoría Cruzada vs RAC.xlsx:**
  * **3 Huérfanos Legítimos Inexistentes en Firebase:** Vilma Yris León Rondón (19.042.681), Jessica Angely Valero Díaz (19.752.194) y Maryuri Yuleimi Andrade Andrade (20.433.705). 100% validadas en nómina ministerial RAC.
  * **1 Corrección de DEA:** Ivonne Méndez Uzcátegui (10.103.290), cuyo expediente preexistía sin campo de código DEA ("S/N"), asignándole formalmente `S1539D1419`.
  * **4 Normalizaciones de Casing:** Keila Salcedo (22.272.594), Cristhian Parra (23.724.746), Carmen Andrade (21.185.355) y Edis Andrade (23.583.290), cuyos documentos legados en Firestore tenían llaves en mayúsculas (`"CEDULA"`), haciéndolos invisibles al Auditor de Cédula de la web. Se enriquecieron con campos en minúsculas y llave compuesta `S1539D1419_{cedula}`.
  * **1 Preexistente Preservado:** Carlos César Moreno Moreno (15.753.718), ya activo en el plantel (0% duplicados).
  * **1 Caso en Observación Excluido:** Zoiza Moreno (15.754.825), adscrita oficialmente en RAC a la Escuela San Antonio (`OD12951412`, Libertador).
- **Control Anti-Duplicados:**
  * Cero duplicados generados. Se vincularon las llaves compuestas requeridas para el ecosistema web.
- **Acciones Realizadas:**
  * Inyectados y normalizados los 9 expedientes canónicos en `cargos_personal`.
  * Actualizado `planteles/S1539D1419` sincronizando `personal_resumen` con 11 trabajadores (2 previos + 9 procesados) y protegiendo intacta la matrícula institucional.
  * Simulada y verificada la consulta del Auditor de Cédula arrojando 100% de coincidencias verdes válidas.
- **Comunicación Institucional:**
  * Emitido el comunicado oficial para WhatsApp bajo la plantilla estandarizada.
---

## [Operación Forense] - 2026-11-06 (Operativo CASO_HUERFANOS: Municipio Andrés Bello - Complejo Educativo Rodolfo La Cruz OD05671402)

### Resumen Técnico
Se procesó el requerimiento bajo el protocolo `CASO_HUERFANOS` para el **Complejo Educativo Rodolfo La Cruz (`OD05671402`)**, Parroquia La Azulita, Municipio Andrés Bello:
- **Diagnóstico Forense y Auditoría Cruzada vs RAC.xlsx:**
  * **Cédula Auditada:** V-21.305.064 (Daniuska Raibeth Echeverría Lacruz), Profesional Univ. I (Administrativo Titular).
  * **Adscripción Ministerial:** 100% coincidente en RAC con el código `OD05671402` (NER 159).
  * **Causa Raíz de Omisión Previa:** En el operativo previo (Lote 9), la dirección del plantel reportó erróneamente la cédula 21.305.053 (adscrita a otra institución), excluyendo involuntariamente a Daniuska Echeverría de la asignación a `personal_resumen`.
- **Control Anti-Duplicados Estricto:**
  * Se identificó la preexistencia del expediente bajo el doc ID legado `cargos_personal/21305064`.
  * Siguiendo la política de **CERO DUPLICADOS**, se actualizó in-situ dicho documento con el esquema dual exhaustivo (`cedula`, `cedula-identidad`, `codigo-plantel`, `codigoPlantel`, `codigoDEA`, etc.), evitando la duplicidad que causaría una segunda inserción como `OD05671402_21305064`.
- **Acciones Realizadas:**
  * Commit atómico en Cloud Firestore aplicando actualización in-situ de `cargos_personal/21305064`.
  * Transformación atómica en el servidor (`appendMissingElements`) incorporando a la trabajadora al arreglo `personal_resumen` de `planteles/OD05671402` e incrementando `total_personal` a 5 funcionarios.
  * Verificada la no existencia de duplicados (0 colisiones).
- **Comunicación Institucional:**
  * Generado y entregado el informe oficial para WhatsApp bajo la plantilla estandarizada.
---

## [Operación Forense] - 2026-11-06 (Operativo CASO_HUERFANOS: Municipio Guaraque - Inyección de 8 Huérfanos y Normalización In-Situ de 6 Preexistentes con Esquema Dual)

### Resumen Técnico
Se procesó el requerimiento bajo el protocolo `CASO_HUERFANOS` contenido en el archivo `huerfanos/guaraque.xlsx` (35 funcionarios reportados en 8 planteles del Municipio Guaraque):
- **Diagnóstico Forense y Auditoría Cruzada vs RAC.xlsx:**
  * **8 Huérfanos Legítimos Inexistentes:** Validados 100% en nómina central MPPE RAC con adscripción idéntica de plantel, e inyectados formalmente en Cloud Firestore en `cargos_personal/{dea}_{ci}` y `planteles/{dea}.personal_resumen`.
  * **6 Preexistentes Normalizados In-Situ (CERO DUPLICADOS):** Cédulas 23.493.706, 23.236.268, 20.828.522, 21.332.447, 23.723.118 y 20.832.773. Existían desde el 11 de agosto de 2026 con encabezado en mayúsculas (`"CEDULA"`), lo que provocaba que el Auditor de Cédula de la web arrojara "Funcionario No Registrado". Se actualizaron in-situ agregándoles las etiquetas en minúsculas (`cedula`, `cedula-identidad`, `codigo-plantel`), asegurando su visibilidad inmediata como registros únicos válidos sin crear documentos redundantes.
  * **21 Casos en Observación:** No figuraban en la nómina central MPPE RAC; se reservaron en la Parte 3 para validación formal del CDCE.
- **Acciones Realizadas:**
  * 20 operaciones atómicas en Cloud Firestore ejecutadas en commit único (8 inyecciones en `cargos_personal`, 6 normalizaciones in-situ y 6 transformaciones atómicas en `planteles`).
  * Verificación exhaustiva: 0 colisiones, 0 duplicados generados.
- **Comunicación Institucional:**
  * Generado y entregado el informe oficial para WhatsApp utilizando la plantilla estandarizada requerida por la administración.
---

## [Operación Forense] - 2026-11-06 (Auditoría Global de Cédulas y Blindaje Resiliente en 4 Capas v2.30.2)

### Resumen Técnico
A solicitud de la administración del sistema, se procesó la revisión exhaustiva de la colección `cargos_personal` (24.209 documentos) para erradicar definitivamente la discrepancia de registros invisibles provocada por documentos históricos con campos en mayúsculas (`"CEDULA"`):
- **Diagnóstico Cuantitativo:**
  * **22.800 expedientes (94.2%):** Poseen formalmente el campo canónico `cedula` en minúsculas y se consultan a la perfección.
  * **Aprox. 1.409 expedientes (5.8%):** Expedientes legados de la carga inicial de agosto de 2026 que poseían `CEDULA` en mayúsculas o basaban su identificación en el ID del documento.
- **Solución Definitiva en Aplicación Web (Frontend Shield Resiliente en 4 Capas):**
  * Modificados `webapp/src/admin.js` y `webapp/src/personalWizard.js`.
  * Se implementó una cascada de búsqueda en 4 capas tolerante a fallos:
    1. Búsqueda directa indexada por `cedula` (minúscula).
    2. Búsqueda de respaldo indexada por `cedula-identidad`.
    3. Búsqueda de respaldo indexada por `CEDULA` (mayúscula, evaluando variantes numéricas y texto).
    4. Búsqueda directa por ID de documento mediante `getDoc(doc(db, 'cargos_personal', cleanCedula))`.
  * Se robusteció la renderización de expedientes en el Auditor de Cédulas para leer indistintamente encabezados en mayúsculas o minúsculas.
  * Compilación exitosa de producción (`vite build` completado en 703ms).
- **Herramienta de Saneamiento Masivo Backend:**
  * Creado el script `scripts/normalizar_cedulas_mayusculas.js` preparado para escanear y actualizar masivamente los ~1.400 registros restantes mediante batches atómicos una vez restablecida la cuota de lectura del Plan Spark.
---

## [Operación Forense] - 2026-11-06 (Operativo CASO_HUERFANOS: Municipio Pueblo Llano - Inyección de 49 Huérfanos en 13 Planteles con Esquema Dual)

### Resumen Técnico
Se procesó el requerimiento bajo el protocolo `CASO_HUERFANOS` contenido en el archivo `huerfanos/pueblollano.xlsx` (95 funcionarios reportados en 15 planteles del Municipio Pueblo Llano):
- **Diagnóstico Forense y Auditoría Cruzada vs RAC.xlsx:**
  * **49 Huérfanos Legítimos Inexistentes:** Validados 100% en nómina central MPPE RAC con adscripción idéntica de plantel, e inyectados formalmente en Cloud Firestore en `cargos_personal/{dea}_{ci}` y `planteles/{dea}.personal_resumen` a lo largo de 13 instituciones educativas.
  * **28 Preexistentes en Firebase (PROTEGIDOS):** Registros previamente activos preservados sin alteración ni duplicación (0% duplicados).
  * **4 Casos con Discrepancia de Sede en RAC:** Adscritos en nómina ministerial a otros planteles (reservados para sinceración de traslado).
  * **14 Casos en Observación:** No figuraban en la nómina central MPPE RAC (retenidos para validación formal del CDCE).
- **Acciones Realizadas:**
  * 62 operaciones atómicas en Cloud Firestore ejecutadas en commit único (49 inyecciones en `cargos_personal` y 13 transformaciones atómicas en `planteles` actualizando `personal_resumen` e incrementando `total_personal`).
  * Verificación exhaustiva: 0 colisiones, 0 duplicados generados.
- **Comunicación Institucional:**
  * Generado y entregado el informe oficial para WhatsApp utilizando la plantilla estandarizada CDCE Mérida (*Lic. Luis Pérez*).
---

## [Operación Forense] - 2026-11-07 (Operativo CASO_HUERFANOS: Municipio Obispo Ramos de Lora - Inyección de 79 Huérfanos en 28 Planteles con Esquema Dual)

### Resumen Técnico
Se procesó el requerimiento bajo el protocolo `CASO_HUERFANOS` para el listado institucional de **239 funcionarios** correspondientes a 28 planteles educativos del **Municipio Obispo Ramos de Lora**:
- **Diagnóstico Forense y Auditoría Cruzada vs RAC.xlsx:**
  * **79 Huérfanos Legítimos Inexistentes:** Validados 100% en nómina central MPPE RAC con adscripción idéntica de plantel, e inyectados formalmente en Cloud Firestore en `cargos_personal/{dea}_{ci}` y `planteles/{dea}.personal_resumen` a lo largo de 28 instituciones educativas.
  * **110 Preexistentes en Firebase (PROTEGIDOS):** Registros previamente activos preservados sin alteración ni duplicación (0% duplicados).
  * **4 Casos con Discrepancia de Sede en RAC:** Adscritos en nómina ministerial a otros planteles (reservados para sinceración de traslado).
  * **46 Casos en Observación:** No figuraban en la nómina central MPPE RAC (Madres cocineras CNAE comunales, contratos locales o validación de C.I.).
- **Saneamientos Forenses Aplicados:**
  * Corrección del código DEA del *Complejo Educativo María de Jesús Noguera de Torres* de `OD004411414` al canónico **`OD04411414`** (*UEB Guachicapazón N*), habilitando la inyección de sus 8 funcionarios validados.
  * Saneamiento de cédula de *Janet Coromoto Pérez Rangel* (`15.031.739`).
  * Identificación de cédula de *Chael Daicy Hernández Zambrano* (`23.715.037`).
- **Acciones Realizadas:**
  * 107 operaciones atómicas en Cloud Firestore ejecutadas en commit único (79 inyecciones en `cargos_personal` y 28 transformaciones atómicas en `planteles` actualizando `personal_resumen` e incrementando `total_personal`).
  * Verificación exhaustiva: 0 colisiones, 0 duplicados generados.
- **Comunicación Institucional:**
  * Generado y entregado el informe oficial para WhatsApp utilizando la plantilla estandarizada CDCE Mérida (*Lic. Luis Pérez*).
---

## [Operación Forense] - 2026-11-07 (Operativo CASO_HUERFANOS: Municipio Rangel - Inyección de 7 Huérfanos en 4 Planteles con Esquema Dual)

### Resumen Técnico
Se procesó el requerimiento bajo el protocolo `CASO_HUERFANOS` para el listado institucional de **31 funcionarios** reportados en 5 planteles educativos del **Municipio Rangel**:
- **Diagnóstico Forense y Auditoría Cruzada vs RAC.xlsx:**
  * **7 Huérfanos Legítimos Inexistentes:** Validados 100% en nómina central MPPE RAC con adscripción idéntica de plantel, e inyectados formalmente en Cloud Firestore en `cargos_personal/{dea}_{ci}` y `planteles/{dea}.personal_resumen` a lo largo de 4 instituciones educativas.
  * **11 Preexistentes en Firebase (PROTEGIDOS):** Registros previamente activos preservados sin alteración ni duplicación (0% duplicados).
  * **13 Casos en Observación:** No figuraban en la nómina central MPPE RAC (Madres cocineras CNAE locales, personal obrero comunal, personal de maternal o validación de C.I.).
- **Saneamientos Forenses Aplicados:**
  * Identificación de adscripción y código DEA canónico para la *Escuela Juan Ramón Lobo* (`OD13971417` - *NER 429*).
- **Acciones Realizadas:**
  * 11 operaciones atómicas en Cloud Firestore ejecutadas en commit único (7 inyecciones en `cargos_personal` y 4 transformaciones atómicas en `planteles` actualizando `personal_resumen` e incrementando `total_personal`).
  * Verificación exhaustiva: 0 colisiones, 0 duplicados generados.
- **Comunicación Institucional:**
  * Generado y entregado el informe oficial para WhatsApp utilizando la plantilla estandarizada CDCE Mérida (*Lic. Luis Pérez*).

---

## [Operación Forense] - 2026-11-07 (Operativo CASO_HUERFANOS: Municipio Antonio Pinto Salinas - Auditoría de 13 Docentes en 3 Planteles Estadales)

### Resumen Técnico
Se procesó el requerimiento bajo el protocolo `CASO_HUERFANOS` para el listado de **13 docentes** reportados en 3 instituciones educativas de dependencia estadal del **Municipio Antonio Pinto Salinas**:
- **Diagnóstico Forense y Auditoría Cruzada vs RAC.xlsx:**
  * **0 Huérfanos en Nómina Ministerial RAC:** Los 3 planteles (`OD16201403` - Escuela Cayetano Carreño, `OD10501403` - Escuela María Auxiliadora Chacón y `OD10671403` - Escuela Rosario Merchán Marquez) son de dependencia **ESTADAL**, y su personal docente no figura en la nómina ministerial centralizada del MPPE RAC.
  * **1 Conflicto Crítico de Cédula Protegido (0% Colisión / CERO DUPLICADOS):**
    - Se reportó a la docente *Suleima Del Valle Rangel Fernández* con la C.I. `20.828.129` en la Escuela Cayetano Carreño.
    - Se detectó que dicha cédula pertenece legítimamente en Firestore (`cargos_personal/20828129`) y en nómina RAC al docente *Alfredo Enrique Rubio Pernia* (Escuela Juan Eduardo Ramírez Roa, Tovar).
    - Se blindó y preservó intacto el expediente preexistente de Alfredo Rubio, evitando su sobreescritura accidental. El caso fue derivado a observación con solicitud de copia de cédula laminada.
  * **12 Casos en Observación (Nómina Estadal Directa / Nuevo Ingreso):**
    - 6 docentes en `OD16201403`, 3 docentes en `OD10501403` (incluyendo 1 "Nuevo Ingreso") y 3 docentes en `OD10671403`.
    - Al no tener registro en RAC nacional, se instruyó su carga directa por los directivos mediante el Asistente de Registro de Personal en SGH o su validación ante la Dirección de Educación Estadal / CDCE.
- **Acciones Realizadas:**
  * 0 inyecciones en Firestore para proteger la integridad estricta de la base de datos ministerial.
  * Preservación del 100% de los datos y bloqueo de colisión de identidad en C.I. `20.828.129`.
- **Comunicación Institucional:**
  * Generado y entregado el informe oficial para WhatsApp utilizando la plantilla estandarizada requerida por la administración (Opción 1: *Personal No Reflejado en Plantel*).

---

## [Operación Forense] - 2026-11-07 (Operativo CASO_HUERFANOS: Municipio Cardenal Quintero - Inyección de 24 Huérfanos en 10 Planteles y Protección de 17 Preexistentes)

### Resumen Técnico
Se procesó el requerimiento bajo el protocolo `CASO_HUERFANOS` para el listado institucional de **57 funcionarios** reportados en 15 planteles educativos del **Municipio Cardenal Quintero** a partir del archivo `huerfanos/cardenalquintero.xlsx`:
- **Normalización Global Previa de la Base de Datos:**
  * Se ejecutó un saneamiento masivo sobre los 24.340 documentos de `cargos_personal` en Firebase, normalizando 1.408 expedientes que conservaban encabezados en mayúsculas (`CEDULA`, `CODIGO DEL PLANTEL`, etc.) a minúsculas canónicas (`cedula`, `codigo-plantel`, etc.), restituyendo la compatibilidad y detectabilidad en el Auditor de Cédulas y Expedientes del SGH.
- **Diagnóstico Forense y Auditoría Cruzada vs RAC.xlsx:**
  * **24 Huérfanos Legítimos Confirmados:** Validados al 100% en nómina central MPPE RAC con adscripción coincidente de plantel, e inyectados formalmente en Cloud Firestore en `cargos_personal/{dea}_{ci}` y `planteles/{dea}.personal_resumen` a lo largo de 10 instituciones educativas.
  * **17 Preexistentes en Firebase (PROTEGIDOS CONTRA DUPLICACIÓN):** Registros previamente activos preservados sin alteración. Para el caso de María Josefina Mora Castro (C.I. `23.002.465`), se subsanó su no visibilidad en el plantel enlazando su expediente preexistente al `personal_resumen` de la *U.E.B. Las Piedras* (`OD17281408`) sin duplicar su registro laboral en `cargos_personal`.
  * **16 Casos en Observación:** No figuran en la nómina ministerial centralizada RAC activa de ningún plantel de Mérida (Madres del SENIFA/CNAE comunales, personal contratado local o validación de C.I. ante Zona Educativa).
- **Saneamientos Forenses Aplicados:**
  * **C.I. 20.433.330 vs C.I. 23.002.465:** Aclaratoria forense de duplicidad aparente en el reporte. Isamar Vivianny Rivera Lobo es la titular legítima de `20.433.330` (*C.C. Juan Rodríguez Suárez*, Huérfano Confirmado). María Josefina Mora Castro (*U.E.B. Las Piedras*) fue reportada con la C.I. copiada de la fila 5, determinándose en RAC su C.I. real `23.002.465` (Preexistente Protegido).
  * **Nisbedy Coromoto Peña Camacho (Fila 18):** Tipografía corregida de `204323345` (9 dígitos) a su C.I. legítima **`20.432.345`** (Docente en *U.E.B. Las Piedras*).
  * **Luz Karine Peña de Angarita (Fila 21):** Tipografía corregida de `13098572` a su C.I. legítima **`13.098.575`** (Docente III en *J.I. Martha González*).
- **Acciones Realizadas:**
  * 35 operaciones atómicas en Cloud Firestore ejecutadas en commit único (24 inyecciones en `cargos_personal` y 11 transformaciones atómicas en `planteles` actualizando `personal_resumen` e incrementando `total_personal`).
  * Verificación exhaustiva: 100% de los 24 huérfanos confirmados y reflejados; 0 duplicados generados.
- **Comunicación Institucional:**
  * Generado y entregado el informe oficial para WhatsApp utilizando la plantilla estandarizada CDCE Mérida (Opción 1: *Personal No Reflejado en Plantel*).

---

## [Operación Forense] - 2026-11-07 (Operativo CASO_HUERFANOS: Municipio Julio César Salas - Inyección de 5 Huérfanos en 3 Planteles con Pluriempleo y Protección de 2 Preexistentes)

### Resumen Técnico
Se procesó el requerimiento bajo el protocolo `CASO_HUERFANOS` para el listado institucional de **9 funcionarios** reportados en 5 planteles educativos del **Municipio Julio César Salas**:
- **Diagnóstico Forense y Auditoría Cruzada vs RAC.xlsx:**
  * **5 Huérfanos Legítimos Confirmados:** Validados al 100% en nómina central MPPE RAC e inyectados formalmente en Cloud Firestore en `cargos_personal/{dea}_{ci}` y `planteles/{dea}.personal_resumen` a lo largo de 3 instituciones educativas (`OD01021410`, `S3379N1410`, `OD17141410`).
  * **4 Resoluciones de Doble Cargo Legítimo / Pluriempleo Nacional + Estadal:**
    - Beatriz Coromoto Quevedo Hernández (C.I. 13.825.307), Mario Gerardo Ramírez Moreno (C.I. 15.942.671) y Rosmery Paola Vergara Abreu (C.I. 17.436.056) en la Escuela Roberto Picón Lares (`OD01021410`), resguardando sus cargos estadales en `OD12241410`, `OD12301410` y `OD12281410`.
    - Yoneida Coromoto Guerra (C.I. 15.142.594) en el Liceo Emira Matheus (`S3379N1410`), resguardando su cargo estadal en `OD12261410`.
  * **2 Preexistentes en Firebase (PROTEGIDOS CONTRA DUPLICACIÓN):**
    - Kasandra Castro Bermúdez (C.I. 23.718.147): expediente preexistente en `cargos_personal/23718147` enlazado formalmente a `personal_resumen` de `OD17141410` sin duplicación.
    - Yuleny Del Carmen Bernal Rangel (C.I. 19.529.390): confirmada 100% activa y visible en `S2855D1410`.
  * **2 Casos en Observación:** Dairy Moreno (C.I. 20.352.577) y Oriannys Labastida (C.I. 22.994.198) en `OD00961410` no figuran en la nómina central ministerial RAC activa.
  * **2 Planteles Mencionados sin Personal:** Escuela Estadal José Elpidio Salcedo (`OD12251410`) y Escuela Estadal Luisa Cáceres de Arismendi (`OD16341410`) registradas sin nómina adjunta en el reporte.
- **Acciones Realizadas:**
  * 8 operaciones atómicas en Cloud Firestore ejecutadas en commit único (5 inyecciones en `cargos_personal` y 3 transformaciones en `planteles` actualizando `personal_resumen` e incrementando `total_personal`).
  * Verificación exhaustiva: 100% de los 5 expedientes verificados HTTP 200; 0 duplicados generados.
- **Comunicación Institucional:**
  * Generado y entregado el informe oficial para WhatsApp utilizando la plantilla canónica estandarizada del CDCE Mérida.


## [Operación Forense] - 2026-11-07 (Operativo CASO_HUERFANOS: Municipio Libertador - Inyección de 501 Huérfanos en 116 Planteles, 25 Circuitos y Resolución de 5 Casos de Pluriempleo)

### Resumen Técnico
Se procesó el requerimiento bajo el protocolo `CASO_HUERFANOS` para el listado institucional maestro del **Municipio Libertador** (código parroquial `1412`), compilado a partir de `libertador1.xlsx` (593), `libertador2.xlsx` (13) y `libertador3.xlsx` (7) en el archivo canónico `huerfanos/libertador.xlsx` (**613 registros totales**):
- **Diagnóstico Forense y Auditoría Cruzada vs RAC.xlsx (30.323 registros) y Cloud Firestore:**
  * **503 Huérfanos Legítimos Confirmados (501 Expedientes Canónicos Únicos):** Coincidencia ministerial 100% en cargo, horas y código DEA. Se unificaron 2 registros redundantes en origen (Eneida Pérez Pérez C.I. `20.849.699` en `OD13011412` y Edny Coromoto Gómez Peña C.I. `18.964.003` en `OD12841412`), garantizando cero duplicación en Firestore.
  * **5 Resoluciones de Doble Cargo / Pluriempleo Legítimo en RAC:**
    - Daniel Peña (C.I. 17.456.025): Docente Único (40 hrs) en `OD12941412` y Doc. II / Aula (40 hrs) en `S2878D1412`.
    - Omar Javier Bolívar (C.I. 19.775.547): Docente Contratado (40 hrs) en `OD13031412` y TSU Educación (40 hrs) en `OD17471412`.
    - Mery del Carmen Contreras Sosa (C.I. 19.751.945): Doc. II / Aula (40 hrs) en `S1964D1412` y Docente Único (40 hrs) en `OD13001412`.
    - Eddy Yajaira Zambrano Dugarte (C.I. 10.718.786): Docente Único (40 hrs) en `OD13011412` y Doc. VI / Aula (53 hrs) en `OD12771412`.
    - María Elsy Sánchez Sánchez (C.I. 19.593.354): Doc. NG / Aula (40 hrs) en `OD15281412` y Docente Único (40 hrs) en `OD00211412`.
  * **0 Preexistentes en Firebase:** Ningún registro de este lote figuraba previamente en Firestore (todos formaban parte de las cargas omitidas en julio).
  * **58 Discrepancias de Sede en RAC:** Personal activo en nómina nacional asignado en RAC a otra sede formal o reportado con inconsistencia tipográfica en el código DEA (`OD-00251412`, `T0097D1413`, `ON1212501412`).
  * **52 Casos en Observación:** Personal sin registro en la nómina central MPPE RAC (personal de apoyo/obrero comunal, suplentes o nuevo ingreso sin cargar en RAC central).
- **Acciones Realizadas:**
  * **617 operaciones atómicas en Cloud Firestore** distribuidas en 3 lotes secuenciales HTTP 200 (Lote 1: 300 ops, Lote 2: 300 ops, Lote 3: 17 ops):
    - 501 documentos creados bajo clave canónica compuesta `cargos_personal/{dea}_{ci}` con campos completos normalizados en minúsculas y mayúsculas, circuito y metadatos de nómina.
    - 116 transformaciones atómicas en `planteles/{dea}` ejecutando `appendMissingElements` sobre `personal_resumen` e `increment` sobre `total_personal`.
  * Verificación exhaustiva: 100% de los 501 expedientes y 116 planteles verificados con éxito en base de datos.
- **Comunicación Institucional:**
  * Generado el informe canónico oficial para WhatsApp archivado en `huerfanos/reporte_whatsapp_libertador.txt` (87.802 caracteres) y sintetizado para difusión directiva y zonal.


## [Saneamiento Territorial y Maestro de Planteles] - 2026-11-07 (Sincronización de 8 Planteles, 129 Trabajadores Consolidados, 15 Actualizaciones Municipales y Depuración de Registros de Prueba)

### Resumen Técnico
Tras la descarga y análisis forense de la nómina consolidada estadal descargada (`Nomina_Personal_Consolidado_Estadal_MERIDA_2026-11-07.xlsx` con 24.865 registros), se diagnosticó la causa de las 17 filas en blanco al inicio del archivo y se procedió a su saneamiento atómico definitivo mediante el archivo maestro institucional `nomina_acualizada/PlantelesMerida.xlsx`:
- **Diagnóstico Forense de las 17 Filas en Blanco:**
  * Al ordenarse alfabéticamente por Municipio, los registros con dicho campo vacío flotaban al inicio (Filas 1 a 17).
  * 2 registros correspondían a datos de prueba dummy (`123` y `12345678`).
  * 15 registros correspondían a trabajadores legítimos de 8 planteles cuyas fichas institucionales no estaban pobladas en la colección `planteles`.
  * El análisis integral descubrió que estos 8 planteles no solo tenían a esos 15 trabajadores, sino a **129 trabajadores en total** ya registrados en el sistema, asegurando la no pérdida de ningún expediente laboral.
- **Acciones Realizadas:**
  * **Actualización Atómica de 8 Planteles en `planteles/{dea}`:** Registrados con sus códigos oficiales, denominación, nuevo epónimo, municipio, parroquia, códigos de dependencia y estadísticos, consolidando a los 129 trabajadores en `personal_resumen` (`OD00611406`, `OD05041421`, `OD11201405`, `OD13921417`, `OD14561420`, `OD17721407`, `OD19090103`, `ON12421406`).
  * **Actualización Territorial en `cargos_personal`:** Inyectados los campos canónicos `municipio` y `parroquia` a los 15 trabajadores observados.
  * **Depuración de Registros Dummy:** Eliminados definitivamente de Firestore los documentos residuales `cargos_personal/123` y `cargos_personal/12345678`.
  * **Transacción Atómica:** 25 operaciones ejecutadas en commit único HTTP 200 (`2026-11-07T23:38:20.521053Z`).
- **Impacto Institucional:** La nómina estadal consolidada queda 100% libre de filas en blanco al inicio; los 129 trabajadores quedan agrupados y enriquecidos bajo sus planteles oficiales y municipios correspondientes.

## [Blindaje Anti-Fantasmas y Gestión Administrativa v2.30.3] - 2026-11-07 (Eliminación de Expedientes desde Auditor, Blindaje de Aspiradora y Filtro de Exportación Excel)

### Resumen Técnico
Tras la sincronización de los 8 planteles, la nómina descargada redujo sus inconsistencias en un 99% (pasando de 17 filas vacías a únicamente 1 fila residual con Cédula `123`). Se identificó que dicha fila persistía debido a tres factores concurrentes:
1. **Filtro de Exportación permisivo (`webapp/src/admin.js`):** La condición previa `!!(ced || nom)` aceptaba registros con cédula que carecían por completo de nombre y apellidos.
2. **Criterio de la Aspiradora de BD:** Solo evaluaba registros donde simultáneamente faltaban cédula Y nombre (`!ced && !nom`), por lo cual omitía el registro `123`.
3. **Caché en Memoria del Navegador:** `window._cacheExportPersonal['TODOS']` mantenía en la sesión del cliente los datos previamente cargados si no se recargaba la pestaña.

### Acciones Realizadas (Despliegue v2.30.3):
1. **Filtro Anti-Fantasmas en Exportador a Excel:**
   - Se actualizó la función `exportarNominaExcelMunicipio` para requerir estrictamente `nom && nom.length >= 2 && ced && ced !== '123' && ced !== '12345678' && ced.length >= 4`.
   - Garantiza que ningún registro huérfano, dummy o sin nombre figure jamás en los reportes oficiales.
2. **Potenciación de la Aspiradora Inteligente de BD:**
   - Detecta y agrega a la lista de depuración registros con cédula de prueba (`123`, `12345678`), registros sin nombre con cédulas truncadas (< 5 dígitos) y registros en blanco.
3. **Botón «🗑️ Eliminar Expediente» en Auditor de Cédulas y Expedientes:**
   - Incorporado en la cabecera de cada ficha de funcionario en el Auditor de Cédulas (`btn-auditor-eliminar-expediente`).
   - Permite a los administradores buscar cualquier cédula (incluyendo anomalías como `123`) y eliminar su documento directamente en Firestore mediante confirmación modal con `deleteDoc`, invalidando automáticamente el caché en memoria.
4. **Bumping SemVer a v2.30.3 y Despliegue:**
   - Actualizado en `package.json` e `index.html`.
   - Compilación exitosa con Vite y despliegue completado a Firebase Hosting (`https://sgh-merida.web.app`).

## [Protocolo CASO_HUERFANOS: Caso Yuleny Bernal Rangel - Palmira] - 2026-11-07 (Resolución de Desvinculación de S2855D1410 - Complejo Educativo Omar Gregorio Rivas)

### Resumen Técnico
Se procesó solicitud de regularización bajo el nuevo formato institucional para la trabajadora Yuleny Del Carmen Bernal Rangel (C.I. `19.529.390`) en el Complejo Educativo Omar Gregorio Rivas (`S2855D1410`), Parroquia Palmira, Municipio Julio César Salas.
- **Diagnóstico Forense:**
  * Coincidencia 100% en `RAC.xlsx` (Fila 10.768): Cargo `BACHILLER II` (Cód. RAC: `110000`, 37 hrs administrativas, Dependencia Nacional, Titular: `SI`, Antigüedad: 8 años). Sede oficial en RAC: `E B-PALMIRA` (`S2855D1410`).
  * En la base de datos estadal (`Nomina_Personal_Consolidado_Estadal_MERIDA_2026-11-07.xlsx` fila 9635), figuraba registrada con todos sus datos biográficos pero con el campo `codigo-plantel` vacío y omitida en `personal_resumen` de la institución.
- **Acciones Realizadas (Luz Verde Aprobada y Ejecutada):**
  * Actualización en `cargos_personal/19529390` asignando `codigo-plantel: S2855D1410`, epónimo y denominación.
  * Generación de clave canónica institucional `cargos_personal/S2855D1410_19529390`.
  * Transformación atómica `appendMissingElements` en `planteles/S2855D1410.personal_resumen` e `increment` de `total_personal`.
  * Transacción atómica completada con HTTP 200 (`2026-11-08T00:37:37Z`).
  * 0% colisiones y duplicados. Reporte oficial emitido en formato canónico para WhatsApp.
- **Resultado:** Aprobado con estado «SATISFECHO» por el administrador.

## [Protocolo CASO_HUERFANOS: Caso Samuel Robinson - Obispo Ramos de Lora] - 2026-11-07 (Regularización de 5 Huérfanos y Protección de 4 Preexistentes en OD04391414)

### Resumen Técnico
Se procesó solicitud institucional de regularización de 9 funcionarios para la **UEB Samuel Robinson** (`OD04391414`, Código Dependencia: `07951070`), Parroquia Santa Elena de Arenales, Municipio Obispo Ramos de Lora.
- **Diagnóstico Forense (RAC.xlsx vs. Cloud Firestore):**
  * **100% de coincidencia ministerial:** Los 9 funcionarios pertenecen oficialmente en RAC al plantel `OD04391414` bajo dependencia nacional y condición titular.
  * **5 Huérfanos Legítimos Confirmados:** Omitidos de la base de datos de Firebase en julio:
    - Luz Mary Arellano Rincón (C.I. `19.319.516`): Doc. IV / Aula Boliv. (53 hrs).
    - Yohana Cecilia López de Mendoza (C.I. `19.383.373`): Doc. II / Aula Boliv. (53 hrs).
    - Katherine Yamileth Arellano Díaz (C.I. `19.503.305`): Doc. II / Aula (40 hrs).
    - Gabriela Carolina Roa (C.I. `19.865.117`): Doc. IV / Aula Boliv. (53 hrs).
    - Francelina Pernía Vergara (C.I. `19.996.685`): Cocinero II (40 hrs).
  * **4 Preexistentes Protegidos:** Maylu Elizabeth Arellano (C.I. `20.939.138`), Ana Yajaira Ramírez (C.I. `21.307.110`), Raquel Anahy Rivas Díaz (C.I. `21.307.567`) y Blanca Ligia Rincón de Arellano (C.I. `23.206.027`) ya contaban con expediente activo asignado a la institución. Se preservaron sin duplicidad (**0% duplicados**).
- **Acciones Realizadas (Luz Verde Aprobada y Ejecutada):**
  * Creación de 5 expedientes canónicos en `cargos_personal/OD04391414_{ci}` con metadatos completos del RAC (cargas horarias, UBCH, circuitos y funciones).
  * Inyección atómica mediante `appendMissingElements` en `planteles/OD04391414.personal_resumen` e `increment` de 5 en `total_personal`.
  * Transacción atómica completada con 6 operaciones y respuesta HTTP 200 (`2026-11-08T01:06:06Z`).
  * Emisión de informe oficial consolidado para WhatsApp bajo plantilla canónica.
- **Resultado:** Aprobado con estado «SATISFECHO» por el administrador.

## [Despliegue e Infraestructura: Interruptor Maestro de Acceso y Modo Mantenimiento] - 2026-11-09 (SGH v2.31.0)

### Resumen Técnico
Se diseñó e implementó la arquitectura del **Interruptor Maestro de Acceso General y Modo Mantenimiento** para la plataforma SGH, permitiendo a la autoridad administrativa suspender el acceso general a todos los planteles del estado de forma centralizada sin desarmar la selección municipal ni perder la configuración existente.

- **Diagnóstico y Requerimiento Institucional:**
  * Ante la necesidad operativa de suspender temporalmente el acceso general de los directores por actualizaciones técnicas o cierres administrativos ("llave de paso general"), el sistema obligaba a desmarcar los 23 municipios uno por uno, con el riesgo de perder la trazabilidad de qué municipios ya estaban autorizados.
  * Cuando ningún municipio estaba activo, los directores veían un mensaje restrictivo territorial (*"El Sistema SGH aún no está habilitado para el municipio..."*), generando dudas sobre el estado general de la plataforma.

- **Acciones y Arquitectura Implementada (v2.31.0):**
  1. **Modelo de Datos en Cloud Firestore (`configuracion/despliegue`):**
     - Incorporado el campo booleano canónico `despliegue_activo` (por defecto `true`).
     - Almacenamiento seguro y persistencia atómica mediante `safeUpdateDoc`.
  2. **Interfaz de Control en Panel de Administración (`webapp/src/admin.js` e `index.html`):**
     - Añadida tarjeta interactiva superior en la pestaña **🚀 Despliegue** (`#card-master-despliegue`) con selector visual animado:
       * **🟢 ENCENDIDO (Activo / Abierto):** Fondo verde (`#f0fdf4`), borde `#10b981`, badge `ACTIVO`. Concede acceso regular según la selección municipal.
       * **⚪ APAGADO (En Mantenimiento):** Fondo ámbar (`#fffbeb`), borde `#f59e0b`, badge `EN MANTENIMIENTO`. Pausa el acceso global.
     - Preservación íntegra de la matriz `municipios_activos` y `excepciones` en memoria y base de datos durante los periodos de mantenimiento.
  3. **Gatekeeper de Seguridad y Ruteo (`webapp/src/auth.js`):**
     - Evaluación prioritaria de `despliegue.despliegue_activo === false` antes de la comprobación municipal o de excepciones para roles `plant` y `plaadmin`.
     - Inyección del mensaje institucional en Sala de Espera (`#espera-view`):
       * **Título:** *Sistema en Mantenimiento*
       * **Mensaje:** *«El Sistema SGH se encuentra actualmente en labores de mantenimiento institucional y actualización técnica. Por favor, manténgase atento a los canales oficiales.»*
       * **Botón:** *[ Cerrar Sesión ]* (`#btn-logout-espera`).
     - Invalidación de caché local (`sessionStorage.removeItem('sgh_despliegue_config')`) para garantizar que al reactivar el sistema los directores accedan inmediatamente sin problemas de caché.
     - Blindaje para roles administrativos (`superadmin`, `admin`, `zonadmin`, `munadmin`), quienes acceden sin restricciones al panel de control aún durante la ventana de mantenimiento.
  4. **Control de Versiones y Despliegue:**
     - Bumping SemVer a **v2.31.0** en `webapp/package.json` y `webapp/index.html`.
     - Compilación limpia con Vite (33 módulos transformados, 0 errores).
     - Despliegue completado a Firebase Hosting (`https://sgh-merida.web.app`).

- **Resultado:** Aprobado con estado «SATISFECHO» por el administrador.


## [Protocolo CASO_HUERFANOS: Caso Justo Briceño] - 2026-11-09 (Regularización de 35 Huérfanos y Vinculación de 11 Preexistentes)

### Resumen Técnico
Se ejecutó con éxito el protocolo estandarizado `CASO_HUERFANOS` sobre el archivo de reporte [`huerfanos/justobriceno.xlsx`](file:///c:/Proyectos/sgh-mr%20-%20firebase/huerfanos/justobriceno.xlsx), correspondiente a 61 funcionarios en 13 planteles educativos del Municipio Justo Briceño, Estado Bolivariano de Mérida.

- **Diagnóstico Forense (RAC.xlsx vs. Cloud Firestore):**
  * **Cruce Ministerial:** Coincidencia oficial del 100% en la nómina central MPPE (`RAC.xlsx`, 30.324 registros) para 47 funcionarios.
  * **35 Huérfanos Legítimos Confirmados:** Inexistentes en Firebase, con coincidencia exacta de código DEA, cargo, horas y estatus titular/contratado.
  * **12 Preexistentes Protegidos (0% Colisiones):** 
    - 1 funcionario ya activo con ficha institucional completa (`24583048` en `OD16351411`).
    - 11 funcionarios ya contaban con documento en `cargos_personal`, pero habían sido omitidos de la lista de personal de sus colegios (`personal_resumen`).
  * **14 Casos en Observación:** No figuraban en RAC ni en la nómina estadal (suplencias comunales, maternal o C.I. por validar). Resguardados sin alteración.
  * **Saneamiento Tipográfico:** Corrección de código DEA `"0D01051411"` (con cero) a `OD01051411` (Complejo Educativo José María Vargas). Regularización de 4 "Madres Cocineras" con su cargo oficial RAC de `COCINERO` / Obrero.

- **Acciones y Ejecución Atómica (Luz Verde Aprobada y Ejecutada):**
  * Creación de 35 expedientes canónicos normalizados en `cargos_personal/{dea}_{ci}` con metadatos integrales del RAC (UBCH, circuito comunal, centro de votación, carga horaria y funciones).
  * Inyección atómica mediante `appendMissingElements` en `planteles/{dea}.personal_resumen` de los 12 planteles involucrados (incorporando los 35 huérfanos y enlazando los 11 preexistentes sin duplicar su expediente base).
  * Transacción completada en **lote único atómico de 47 operaciones con respuesta HTTP 200** (`2026-11-09T11:54:52.475331Z`).
  * Emisión de informe oficial consolidado para WhatsApp bajo plantilla canónica en [`huerfanos/reporte_whatsapp_justobriceno.txt`](file:///c:/Proyectos/sgh-mr%20-%20firebase/huerfanos/reporte_whatsapp_justobriceno.txt).

- **Resultado:** Aprobado con estado «SATISFECHO» por el administrador.


## [Protocolo CASO_HUERFANOS: Carga Masiva Global RAC (1.891 Funcionarios en 23 Municipios)] - 2026-11-09 (SGH v2.31.1)

### Resumen Técnico
Se diseñó y ejecutó de forma masiva e impecable el despliegue técnico del protocolo `CASO_HUERFANOS` a nivel de todo el Estado Bolivariano de Mérida, incorporando en Cloud Firestore a la totalidad de los funcionarios activos de la nómina ministerial central (`RAC.xlsx`, 30.324 registros) que se encontraban pendientes de registro o regularización en el Sistema SGH.

- **Diagnóstico y Cruce Global (RAC.xlsx vs. SGH Firebase):**
  * Cruce de las 25.819 cédulas activas en nómina ministerial RAC contra los 24.110 registros vivos de Firebase.
  * Detección de **1.893 registros huérfanos**, auditados y reducidos a **1.891 expedientes canónicos únicos** (resolviendo 1 caso con múltiple asignación dentro de la misma escuela a favor de su cargo docente superior).
  * Cobertura territorial absoluta: **23 de 23 municipios** y **669 planteles educativos receptores**.
  * Desglose del personal incorporado:
    - **Docentes:** 1.361 funcionarios.
    - **Obreros:** 428 funcionarios.
    - **Administrativos:** 102 funcionarios.

- **Arquitectura de Inyección y Control de Cuota (Zero-Cost Shield):**
  * **2.560 operaciones atómicas de guardado** divididas en 7 lotes secuenciales de máximo 400 operaciones mediante Cloud Firestore REST API (`/documents:commit`).
  * Creación de **1.891 documentos canónicos** en `cargos_personal/{dea}_{ci}` con metadatos ministeriales completos (código RAC, horas académicas/administrativas, dependencia Nacional/Estadal, condición titular/contratado, parroquia, UBCH, circuito comunal, centro de votación, teléfono, correo, etc.).
  * Transformaciones atómicas no destructivas con `appendMissingElements` sobre el campo `personal_resumen` de los **669 planteles receptores**.
  * **100% de éxito con respuesta HTTP 200 en los 7 lotes**, consumiendo únicamente el 12,8% de la cuota diaria del plan Spark de Firebase.

- **Consolidación de Nómina y Sincronización de Pizarra:**
  * Generación del nuevo respaldo maestro en Excel: [`nomina_acualizada/Nomina_Personal_Consolidado_Estadal_MERIDA_2026-11-09.xlsx`](file:///c:/Proyectos/sgh-mr%20-%20firebase/nomina_acualizada/Nomina_Personal_Consolidado_Estadal_MERIDA_2026-11-09.xlsx) con **26.756 registros totales y 25.953 personas activas**.
  * Regeneración de la Ficha Resumen local (`webapp/public/resumen_estadisticas.json`) y sincronización atómica en Cloud Firestore (`estadisticas/resumen_global`) con los nuevos totales estadales y los aliases de los 23 municipios.
  * Bumping de versión a **v2.31.1** en `package.json` e `index.html`.
  * Compilación limpia con Vite y despliegue a Firebase Hosting (`https://sgh-merida.web.app`).

- **Generación de Reportes Oficiales para WhatsApp:**
  * Generados 23 reportes individuales por municipio en [`huerfanos/reportes_whatsapp_por_municipio/`](file:///c:/Proyectos/sgh-mr%20-%20firebase/huerfanos/reportes_whatsapp_por_municipio/).
  * Generado el informe maestro consolidado en [`huerfanos/reporte_whatsapp_todos_los_municipios.txt`](file:///c:/Proyectos/sgh-mr%20-%20firebase/huerfanos/reporte_whatsapp_todos_los_municipios.txt).

- **Resultado:** Aprobado con estado «SATISFECHO» por el administrador.


## [Plan Maestro de Simetría SGH: Fase 1 - Laboratorio Local y Simulación en Seco] - 2026-11-09

### Resumen Técnico
Se diseñó y ejecutó de forma exhaustiva la **Fase 1 del Plan Maestro de Simetría en el SGH**, orientada a sanear y homogenizar la totalidad de los 26.756 registros de nómina activa para erradicar inconsistencias estructurales de identificadores (`{Cédula}` vs `{DEA}_{Cédula}`), nombres de planteles no especificados, omisiones de parroquias y variantes truncadas de municipios.

- **Diagnóstico y Auditoría Forense de Calidad de Datos:**
  * Evaluación de los 26.756 registros en la nómina consolidada:
    - 21.799 registros (81,5%) con estructura de campos completa.
    - 2.317 registros (8,6%) con código DEA pero sin nombre formal de plantel.
    - 2.950 registros (11,0%) con nombres de municipios abreviados históricamente (`JULIO CESAR`, `CARACCIOLO PARRA`, `ANTONIO PINTO SALINA`, `TULIO FEBRES`).
    - 17 registros puntuales con parroquia vacía o `N/R`.
  * Censo de Claves y Pluriempleo:
    - 25.153 personas (96,9%) con cargo único.
    - 800 personas (3,1%) con pluriempleo legítimo (1.603 nombramientos), donde la coexistencia de claves simples `{CI}` y compuestas `{DEA}_{CI}` causaba asimetrías de consulta.

- **Consolidación del Catálogo Maestro de Planteles (Fuente de Verdad):**
  * Unificación de 1.238 instituciones educativas cruzando `bd_sgh.json`, `PlantelesMerida.xlsx` y `RAC.xlsx`.
  * Normalización canónica de los 23 municipios oficiales de Mérida bajo la grafía estricta de `sgh_catalogos_muns` y asignación de parroquias normativas.

- **Resultados de la Simulación en Seco (Fase 1 - Costo Cero Firebase):**
  * Claves canónicas únicas generadas: 26.130 claves universales bajo estándar `{codigoDEA}_{cedula}`.
  * Saneamiento de nombres de plantel: 2.170 instituciones recuperaron su nombre oficial (reducido a 147 casos correspondientes a personal de nómina central/administrativo y 2 registros de prueba a depurar).
  * Saneamiento de municipios: 100% convertidos a grafía canónica oficial (0 discrepancias).
  * Saneamiento de parroquias: 100% de cobertura asignada (0 registros en `N/R`).
  * Validación del Caso Testigo (Yoneida Guerra C.I. 15.142.594): Ambos registros quedaron bajo formato idéntico `{DEA}_{CI}`, con sus planteles respectivos (`BRAULIO BELANDRIA` y `LICEO EMIRA MATHEUS`), municipio unificado `JULIO CÉSAR SALAS` y parroquia `ARAPUEY`.
  * **Cero consumo de cuota:** 0 lecturas y 0 escrituras a Firebase (Plan Spark preservado al 100%).
  * Manifiesto guardado en [`scratch/simetria_fase1_manifest.json`](file:///c:/Proyectos/sgh-mr%20-%20firebase/scratch/simetria_fase1_manifest.json).

- **Resultado:** Aprobado con estado «SATISFACTORIO» por el administrador.


## [Plan Maestro de Simetría SGH: Fase 2 - Alineación de Software WebApp] - 2026-11-09

### Resumen Técnico
Se diseñó, programó y compiló exhaustivamente la **Fase 2 del Plan Maestro de Simetría SGH**, alineando la lógica del frontend en `webapp/src/` para garantizar la simetría perpetua de identificadores y datos recurrentes en todas las operaciones de funcionarios.

- **Clave Canónica Universal Forzada (`webapp/src/personalWizard.js`):**
  * Al guardar o actualizar un funcionario (`guardarPersonalInline`), el software genera estrictamente la clave canónica `{codigoDEA}_{cedula}`.
  * Si el documento previo en Firestore poseía un identificador asimétrico legado (ej. `{cedula}` simple) o cambió de cédula, el sistema guarda en la nueva clave compuesta y elimina automáticamente el documento anterior obsoleto, auto-saneando la base de datos de manera orgánica.

- **Inyección Automática de Datos Recurrentes Propios (`webapp/src/personalWizard.js`):**
  * Al guardar cualquier trabajador, se extraen automáticamente del contexto del plantel (`window.currentPlantelInfo` o `plantelSeleccionado`) el **nombre formal del plantel**, el **municipio oficial canónico** y la **parroquia**, insertándolos simétricamente en el payload (`plantel`, `ubicacion-fisica`, `municipio`, `parroquia`).
  * Erradica de forma definitiva futuros registros con "Plantel no especificado" o "N/R".

- **Auditor de Cédulas Simétrico con Resolución Inteligente (`webapp/src/admin.js`):**
  * Se implementó el helper `resolverDatosPlantel(d)` que consulta en memoria el catálogo unificado de planteles cargado en sesión.
  * Si un expediente histórico presenta "Plantel no especificado" o parroquia "N/R", el auditor resuelve instantáneamente el nombre formal de la institución educativa, el municipio y la parroquia correspondiente, mostrándolos de forma simétrica e impecable tanto en la tabla comparativa frente a frente como en los expedientes individuales.

- **Empaquetado y Verificación:**
  * Compilación de producción con Vite (`npm run build`) completada con éxito en 671ms y 0 errores.
  * Preservación del Plan Spark: 0 lecturas y 0 escrituras a Firebase.

- **Resultado:** Aprobado con estado «SATISFACTORIO» por el administrador.


## [Plan Maestro de Simetría SGH: Ensamblaje y Validación de Fase 3 en Seco] - 2026-11-09

### Resumen Técnico
Se diseñó, programó y probó en memoria de forma exhaustiva el script maestro de migración en la nube [`scripts/fase3_migracion_simetria.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/scripts/fase3_migracion_simetria.js), estructurado en 3 bloques territoriales para garantizar la simetría perpetua de los 26.754 registros de personal activo de Mérida en Cloud Firestore, con cero consumo de lecturas y control riguroso de cuotas Spark.

- **Estructuración por Bloques Territoriales:**
  * **Bloque 1 (Eje Panamericano y Valle del Mocotíes):** 11.244 registros de nómina | 10.920 cédulas únicas | 56 lotes de 400 operaciones. Manifiesto: [`scratch/fase3_bloque1_dryrun_manifest.json`](file:///c:/Proyectos/sgh-mr%20-%20firebase/scratch/fase3_bloque1_dryrun_manifest.json).
  * **Bloque 2 (Eje Metropolitano y Pueblos del Sur):** 13.121 registros de nómina | 12.712 cédulas únicas | 65 lotes de 400 operaciones. Manifiesto: [`scratch/fase3_bloque2_dryrun_manifest.json`](file:///c:/Proyectos/sgh-mr%20-%20firebase/scratch/fase3_bloque2_dryrun_manifest.json).
  * **Bloque 3 (Eje Páramo y Cierre General):** 2.389 registros de nómina | 2.319 cédulas únicas | 12 lotes de 400 operaciones. Manifiesto: [`scratch/fase3_bloque3_dryrun_manifest.json`](file:///c:/Proyectos/sgh-mr%20-%20firebase/scratch/fase3_bloque3_dryrun_manifest.json).

- **Mecanismos de Protección y Robustez:**
  * **Zero-Cost Shield:** Operaciones mediante la API REST `documents:commit` inyectando datos canónicos directamente desde la fuente de verdad consolidada. **0 lecturas de Firestore consumidas**.
  * **Depuración Atómica Sincronizada:** Cada lote genera la creación/actualización del documento canónico `{codigoDEA}_{cedula}` y simultáneamente programa la eliminación del documento legado asimétrico `{cedula}`, extinguiendo las duplicidades históricas.
  * **Resiliencia de Red:** Función `commitWritesWithRetry()` con hasta 4 reintentos exponenciales, refresco automático de tokens OAuth (`ensureFreshToken`) y pausas de 600ms entre lotes.

- **Resultado:** Aprobado con estado «SATISFACTORIO» por el administrador.


## [Arquitectura Institucional de Personal de Planta y Nuevo Rol plantadmin (Zona Educativa)] - 2026-11-09

### Resumen Técnico
Se realizó la auditoría forense del censo de personal centralizado en [`nomina_acualizada/RAC_zona.xlsx`](file:///c:/Proyectos/sgh-mr%20-%20firebase/nomina_acualizada/RAC_zona.xlsx) y se definió la arquitectura funcional e institucional para incorporar al personal que labora en las oficinas de la Zona Educativa de Mérida (Planta Central).

- **Auditoría Forense del Censo de Planta (213 Funcionarios Activos):**
  * Desglose por tipo de personal: 118 Administrativos (55%), 59 Docentes en comisión de servicio/funciones técnicas de planta (28%), 35 Obreros (17%).
  * 9 Códigos de Dependencia Ministerial: `001200330` (Dirección), `001200331` (Supervisión), `001200332` (Indígena), `001200334` (Especial), `001200337` (Comunidades Educativas), `001200338` (Investigación y Formación), `001200339` (Gestión Interna: concentra Nómina, Gestión Humana, Obreros, Administración, Asesoría Jurídica y Tecnología), `001200340` (Instalaciones y Logística) y `001200341` (Jóvenes y Adultos).

- **Decisión Arquitectónica Aprobada (Modelo Sede Administrativa):**
  * **Clave Universal Simétrica:** `{Código Dependencia}_{Cédula}` (ej. `001200339_9384726`), manteniendo la paridad formal con `{Código DEA}_{Cédula}`.
  * **Entidad Institucional:** Registradas con `denominacion: "SEDE ADMINISTRATIVA"`.
  * **Nuevo Rol `plantadmin` (Jefes de División / 12 Usuarios de Planta):** Pantalla institucional dedicada que oculta por completo matrícula escolar, secciones y planes de estudio, y **sin módulo de asistencia**. Concentrada exclusivamente en Personal, Expedientes, Códigos RAC, Horas Administrativas y Datos Personales/Contacto.
  * **Normalización de Nombres de Dependencia y Extracción de Oficinas:**
    - Para la dependencia `001200339`, se eliminan los paréntesis del nombre de división para dejar la denominación limpia: `DIVISIÓN DE GESTIÓN HUMANA`.
    - El texto que figuraba entre paréntesis (ej. `COORDINACIÓN DE NÓMINA`, `OFICINA DE OBREROS`, `ASESORÍA JURÍDICA`, `ATENCIÓN AL CIUDADANO`, `EVALUACIÓN`) se extrae de forma automática y se almacena en el nuevo campo institucional `oficina` (texto libre provisional previo a catálogo en `sgh_catalogos`).
  * **Ejecución Estratégica mediante Bloque Especial Planta:** Se aprueba procesar al personal de Zona Educativa en un lote quirúrgico independiente de apenas 213 escrituras (1% de la cuota diaria), preservando al 100% la pureza territorial del Bloque 1 (Eje Panamericano y Mocotíes - 11.244 registros).
  * **Blindaje Territorial y Jurisdiccional:** Exclusión de las sedes administrativas de la vista del usuario `munadmin` de Libertador, quedando bajo la custodia y auditoría exclusiva de la Dirección de Zona / Gestión Humana (`zonadmin`) y los usuarios `plantadmin`.

- **Resultado:** Aprobado con estado «SATISFACTORIO» por el administrador.


## [Plan Maestro de Simetría SGH: Ejecución Exitosa en Vivo de Bloque 1 (Eje Panamericano y Valle del Mocotíes)] - 2026-11-09

### Resumen Técnico
Se ejecutó con éxito rotundo en Cloud Firestore la migración en vivo correspondiente al **Bloque 1** del Plan Maestro de Simetría SGH, abarcando las instituciones educativas de los municipios del Eje Panamericano y Valle del Mocotíes (Alberto Adriani, Antonio Pinto Salinas, Andrés Bello, Caracciolo Parra Olmedo, Julio César Salas, Obispo Ramos de Lora, Rivas Dávila, Tovar, Zea y Tulio Febres Cordero).

- **Métricas de Ejecución en la Nube:**
  * **Operaciones Totales:** 22.164 operaciones atómicas ejecutadas en 56 lotes continuos de hasta 400 operaciones mediante `documents:commit`.
  * **Escrituras Canónicas Simétricas:** 11.244 documentos creados/actualizados en `cargos_personal/{codigoDEA}_{cedula}` con los 45 campos normalizados (plantel, ubicación física, municipio canónico, parroquia oficial, etc.).
  * **Depuración Asimétrica Legada:** 10.920 documentos antiguos sueltos en `cargos_personal/{cedula}` eliminados de forma atómica.
  * **Consumo de Lecturas en Firestore:** **0 LECTURAS** (Zero-Cost Shield absoluto verificado en la consola de Firebase).
  * **Consumo de Cuotas:** 100% dentro del límite gratuito de Spark (14k escrituras acumuladas en 24h frente al límite de 20k).
  * **Manifiesto de Ejecución:** Persistido en [`scratch/fase3_bloque1_commit_manifest.json`](file:///c:/Proyectos/sgh-mr%20-%20firebase/scratch/fase3_bloque1_commit_manifest.json).

- **Auditoría de Comprobación en Vivo:**
  * Verificado mediante [`scripts/audit_bloque1.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/scripts/audit_bloque1.js).
  * Caso Testigo de Pluriempleo (Yoneida Guerra - CI 15142594):
    - Clave legada asimétrica `15142594`: **HTTP 404 (Eliminada)**.
    - Cargo 1 canónico `OD12261410_15142594` (Escuela Braulio Belandria, Arapuey): **HTTP 200 (Activo y simétrico)**.
    - Cargo 2 canónico `S3379N1410_15142594` (Liceo Emira Matheus, CCB Arapuey): **HTTP 200 (Activo y simétrico)**.
  * Caso Testigo Tovar (Amador Morales Mora - CI 23493717):
    - Cargo canónico `OD05041421_23493717`: **HTTP 200 (Activo con municipio TOVAR y parroquia TOVAR)**.
    - Clave legada `23493717`: **HTTP 404 (Eliminada)**.

- **Resultado:** Aprobado con estado «SATISFACTORIO» por el administrador.


## [Plan Maestro de Simetría SGH: Ejecución Exitosa en Vivo de Bloque Especial Planta / Zona Educativa] - 2026-11-09

### Resumen Técnico
Se ejecutó con éxito rotundo en Cloud Firestore la migración en vivo del **Bloque Especial Planta / Zona Educativa**, procesando a los 213 funcionarios activos adscritos a las oficinas centrales y divisiones ministeriales de la Zona Educativa N° 14 Mérida (`nomina_acualizada/RAC_zona.xlsx`), mediante el script maestro [`scripts/fase3_migracion_planta_zona.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/scripts/fase3_migracion_planta_zona.js).

- **Métricas de Ejecución en la Nube:**
  * **Operaciones Totales:** 426 operaciones atómicas ejecutadas en 2 lotes controlados (lote 1 de 400 ops, lote 2 de 26 ops) mediante la API REST `documents:commit`.
  * **Escrituras Canónicas Simétricas de Planta:** 213 documentos creados/actualizados en `cargos_personal/{codigoDependencia}_{cedula}` con metadatos normalizados: `denominacion: "SEDE ADMINISTRATIVA"`, `municipio: "LIBERTADOR"`, `parroquia: "SAGRARIO"`, `estado: "MÉRIDA"`, `es_planta: true` y `simetria_homologada: true`.
  * **Depuración Asimétrica Legada:** 213 documentos legados antiguos sueltos en `cargos_personal/{cedula}` eliminados de forma atómica.
  * **Consumo de Cuotas:** 213 escrituras netas (1% de la cuota diaria gratuita de Spark), con 0 lecturas consumidas en Firestore.
  * **Manifiesto de Ejecución:** Persistido en [`scratch/fase3_planta_commit_manifest.json`](file:///c:/Proyectos/sgh-mr%20-%20firebase/scratch/fase3_planta_commit_manifest.json).

- **Decisiones Institucionales y Tratamiento Especial:**
  * **Normalización Canónica de Gestión Humana (`001200339`):** El nombre de la división se estandarizó limpio como `DIVISIÓN DE GESTIÓN HUMANA` (eliminando cualquier paréntesis del título de la entidad).
  * **Extracción Desacoplada de Oficinas:** El texto complementario que venía entre paréntesis en la fuente ministerial se extrajo de forma automática y se persistió en el nuevo campo institucional `oficina` (ej. `COORDINACION DE GESTION HUMANA / OFICINA DE NOMINA`, `OFICINA DE OBREROS`, `COORDINACION DE ASESORIA JURIDICA`).
  * **Convivencia Armónica de Docentes Comisionados:** Para los 59 docentes adscritos originalmente a colegios pero que cumplen funciones en Zona Educativa, ambos cargos coexisten de forma simétrica: nombramiento escolar (`cargos_personal/{codigoDEA}_{cedula}`) y designación de planta (`cargos_personal/{codigoDependencia}_{cedula}`).

- **Auditoría de Comprobación en Vivo:**
  * Verificado mediante [`scripts/audit_planta.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/scripts/audit_planta.js).
  * Caso Testigo Directora de Zona (Maurian Rosana Zamudia - CI 9384726):
    - Ficha canónica `001200330_9384726`: **HTTP 200 (Activa, Dependencia: DIRECCION DE LA ZONA, Denominación: SEDE ADMINISTRATIVA, Es Planta: true)**.
    - Clave legada suelta `9384726`: **HTTP 404 (Eliminada)**.
  * Caso Testigo División de Gestión Humana (Hilsmary Manrrique - CI 11220183):
    - Ficha canónica `001200339_11220183`: **HTTP 200 (Activa, División: DIVISIÓN DE GESTIÓN HUMANA, Oficina: COORDINACION DE GESTION HUMANA / OFICINA DE NOMINA)**.
  * Caso Testigo Docente Comisionada (Isabel Medina Reyna - CI 5508116):
    - Cargo en Planta `001200337_5508116`: **HTTP 200 (Activo)**.
    - Cargo en Escuela `S1463D1401_5508116`: **HTTP 200 (Activo y protegido sin sobreescrituras)**.

- **Resultado:** Aprobado con estado «SATISFACTORIO» por el administrador.


## [Arquitectura e Implementación de Interfaz para Rol plantadmin (Zona Educativa)] - 2026-11-09

### Resumen Técnico
Se diseñó, programó y validó de forma integral la experiencia de usuario y la pantalla operativa para el nuevo rol **`plantadmin`** (Jefes de División y Coordinaciones de la Zona Educativa N° 14 Mérida), adaptando la estructura del sistema escolar al contexto netamente administrativo de las oficinas centrales.

- **Registro de Sedes Administrativas en Base de Datos:**
  * Mediante [`scripts/registrar_sedes_planta.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/scripts/registrar_sedes_planta.js), se registraron en Cloud Firestore los 9 despachos ministeriales (`001200330` a `001200341`) bajo `/planteles`, con `denominacion: "SEDE ADMINISTRATIVA"`, `dependencia: "NACIONAL"`, `municipio: "LIBERTADOR"`, `parroquia: "SAGRARIO"`, `es_planta: true` y el arreglo de su personal adscrito.

- **Filtro Quirúrgico de Interfaz (Ocultamiento de Capas Pedagógicas):**
  * **Cero Matrícula y Secciones:** En [`webapp/src/main.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/src/main.js), se inyectó una regla de coacción visual dinámica que oculta todos los bloques de matrícula estudiantil (inicial, primaria, media general, técnica, adultos, especial), planes de estudio y mallas curriculares cuando el usuario es `plantadmin` o el plantel es sede administrativa.
  * **Cero Módulo de Asistencia:** Se eliminó por completo el control de asistencia para esta pantalla, cumpliendo con la directriz del administrador.
  * **Adaptación de Cabecera:** Muestra la entidad como "Datos de la Sede Administrativa / División" y "Personal Registrado en la Sede Administrativa / División".

- **Desacoplamiento y Gestión del Campo `Oficina`:**
  * **Persistencia y Asistente:** En [`webapp/src/personalWizard.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/src/personalWizard.js) y [`webapp/index.html`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/index.html), se incorporó el campo `#wp-oficina` dentro del bloque `#container-oficina`.
  * **Visualización en Tabla:** Inyección de distintivo visual `🏢 <Oficina>` debajo del nombre del funcionario en la tabla de personal existente.
  * **Búsqueda Dinámica:** El buscador client-side `#buscador-personal` filtra de forma instantánea por oficina, nombre o cédula.
  * **Exportación Excel:** Se añadió la columna `Oficina / Coordinación` al archivo XLSX generado por `exportarNominaExcel()`.

- **Control de Acceso y Gobernanza en Panel de Administración:**
  * En [`webapp/src/auth.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/src/auth.js): Se otorgó acceso directo e ininterrumpido a `plantadmin` (jurisdicción central exenta del cronograma municipal escolar).
  * En [`webapp/src/admin.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/src/admin.js): Exclusión de `plantadmin` de la vista de `munadmin` de Libertador, asignando su control y auditoría exclusiva a `zonadmin` y `superadmin`. Barrera de autoridad única (máximo 1 usuario activo por código de dependencia).
  * Compilación exitosa con Vite en 617ms.

- **Resultado:** Aprobado con estado «SATISFACTORIO» por el administrador.


## [Flujo Oficial de Registro, Aprobación Institucional y Sala de Espera para Rol plantadmin] - 2026-11-09

### Resumen Técnico
Se diseñó, programó y desplegó en producción el flujo completo de registro público, validación anti-duplicados y aprobación zonal para el rol **`plantadmin`** (Jefes de División de la Zona Educativa N° 14 Mérida), resolviendo la fricción histórica asociada a correos de verificación y garantizando la supremacía de la aprobación institucional del administrador.

- **Selector Desplegable Oficial en el Registro (`#dynamic-plantadmin`):**
  * En [`webapp/index.html`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/index.html) y [`webapp/src/main.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/src/main.js), se implementó el selector directo con las 9 dependencias ministeriales oficiales registradas en la base de datos (`001200330` a `001200341`), erradicando la digitación manual de códigos numéricos de 9 dígitos.
  * Autocompletado canónico de jerarquía: `estado: 'MERIDA'`, `municipio: 'LIBERTADOR'`, `parroquia: 'SAGRARIO'` y vinculación al nombre nominal oficial de la dependencia central.

- **Blindaje Institucional Anti-Duplicados:**
  * Restricción estricta de un único Jefe de División activo o en revisión por código de dependencia central tanto en el registro de clientes como en el panel de aprobación administrativa.
  * En caso de existir un titular previo, el sistema alerta de inmediato indicando nombre y correo del funcionario actual.

- **Solución al Bloqueo por Correo de Verificación:**
  * En [`webapp/src/auth.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/src/auth.js), se reordenó la jerarquía de validación de acceso: el estado `estado_aprobacion === 'PENDIENTE'` informa claramente que la cuenta está en espera de validación zonal y, al recibir la aprobación (`APROBADO`), **se desbloquea el acceso directo al sistema de forma inmediata sin depender de la entrega del correo de verificación**.
  * En [`webapp/index.html`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/index.html) y [`webapp/src/main.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/src/main.js), se inyectó en la Sala de Espera el botón interactivo **«Reenviar Correo de Verificación»** con temporizador de enfriamiento de 60 segundos.

- **Gobernanza Zonal y Panel de Administración:**
  * En [`webapp/src/admin.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/src/admin.js): Incorporación del filtro directo `🏛️ Jefes de Planta` en `filter-rol-usuario`, distinción visual de ubicación `🏛️ <Nombre Sede> (<Código>)`, badge `🏛️ PLANTADMIN` y confirmación explícita de acceso inmediato al presionar **«Aprobar Acceso»**.
  * Exclusión estricta de la vista municipal de Libertador (`munadmin`), manteniendo la aprobación centralizada bajo la tutela de `zonadmin` y `superadmin`.

- **Control de Versiones y Verificación en Vivo:**
  * Incremento a versión **`v2.34.0`** en `package.json`, `index.html` y `versiones.md`.
  * Verificación en vivo: Registro exitoso confirmado en Firestore para `alfonsoiii_75@gmail.com` bajo el despacho `001200330 - DIRECCION DE LA ZONA`.
  * Compilación limpia con Vite (693ms).

- **Resultado:** Aprobado con estado «SATISFACTORIO» por el administrador.


## [v2.35.0] - 2026-11-09 (Control de Despliegue Exclusivo para Zona Educativa y Planta Central)

### Resumen Técnico
Se diseñó e implementó en el panel de Despliegue Global (`#admin-tab-despliegue`) la tarjeta institucional y switch dedicado para la **Zona Educativa / Planta Central** (`#card-planta-despliegue`). Esta mejora resuelve la limitación arquitectónica previa donde las sedes administrativas centrales (`001200330` a `001200341`) estaban supeditadas implícitamente al cronograma de activación municipal de las escuelas de Libertador.

- **Tarjeta Institucional y Switch Dedicado en Despliegue:**
  * En [`webapp/index.html`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/index.html), se inyectó la tarjeta `#card-planta-despliegue` con temática púrpura institucional (`#9333ea`), ícono representativo `🏛️`, badge de estado dinámico (`#badge-planta-despliegue`), switch `#chk-planta-despliegue` y texto explicativo del alcance ministerial.
- **Desacoplamiento Operativo de Libertador:**
  * En [`webapp/src/admin.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/src/admin.js), se asoció el switch al parámetro `planta_activa` en el documento maestro `configuracion/despliegue`. Permite al administrador suspender o habilitar las 9 divisiones centrales con total independencia del despliegue escolar de Libertador.
- **Soporte de Excepciones Individuales para Dependencias Centrales:**
  * El buscador e inyector de excepciones admite códigos ministeriales de 9 dígitos (`0012...`), renderizando automáticamente el ícono `🏛️` y el distintivo morado `PLANTA CENTRAL` en la tabla de excepciones permitidas.
- **Compuerta de Seguridad y Enrutamiento Institucional:**
  * En [`webapp/src/auth.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/src/auth.js), la compuerta de acceso para usuarios con rol `plantadmin` valida la condición `planta_activa !== false` o la presencia del código de dependencia en `excepciones`. En caso de pausa técnica, el usuario es guiado a la Sala de Espera con notificación institucional.
- **Control de Versiones y Compilación:**
  * Incremento a `v2.35.0` en `package.json`, `index.html` y registro en `versiones.md`.
  * Compilación de producción con Vite limpia y validada (618ms).

- **Resultado:** Aprobado con estado «SATISFACTORIO» por el administrador.


## [v2.35.1] - 2026-11-09 (Optimización y Limpieza Visual de Interfaz para Planta Central)

### Resumen Técnico
Se eliminó la barra blanca residual (`#card-plantel-form` / `#plantel-form`) que aparecía entre la barra de navegación y la nómina institucional al iniciar sesión con el rol **`plantadmin`**. Se aseguró un aislamiento condicional estricto para que esta supresión aplique de manera exclusiva a sedes administrativas, preservando al 100% la visibilidad y funcionamiento del formulario escolar para los Directores de Plantel (`plaadmin`).

- **Supresión Quirúrgica del Cascarón Escolar (`#card-plantel-form`):**
  * En [`webapp/index.html`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/index.html), se asignó el identificador `#card-plantel-form` a la tarjeta contenedora del formulario escolar.
  * En [`webapp/src/main.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/src/main.js), tanto en la inyección de estilos dinámicos como en la lógica DOM de `mostrarCandado()`, se fuerza `display: none !important` para `#card-plantel-form` y `#plantel-form` cuando el usuario es `plantadmin` o la entidad es sede administrativa.
  * Para los Directores de Plantel (`plaadmin`), se garantiza por defecto la remoción de la propiedad `display`, manteniendo visible e intacto su formulario de matrícula.

- **Encabezado Institucional Dinámico en Nómina:**
  * Se configuró el título de `#seccion-personal-existente` para mostrar de forma personalizada y destacada la dependencia ministerial en sesión: `🏛️ Personal Registrado — <Nombre de la División> (Cód. 001200330)`.

- **Control de Versiones y Despliegue en Vivo:**
  * Incremento a versión **`v2.35.1`** en `package.json`, `index.html` y `versiones.md`.
  * Compilación con Vite limpia (605ms) y despliegue inmediato a producción en Firebase Hosting (`https://sgh-merida.web.app`).

- **Resultado:** Aprobado con estado «SATISFACTORIO» por el administrador.


## [v2.36.0] - 2026-11-10 (Plan Maestro de Simetría SGH: Ejecución Exitosa en Vivo de Bloque 2 Metropolitano y Pueblos del Sur)

### Resumen Técnico
Se ejecutó con éxito rotundo en Cloud Firestore la migración en vivo del **Bloque 2** del Plan Maestro de Simetría SGH, abarcando las instituciones educativas de los municipios del Eje Metropolitano y Pueblos del Sur (Libertador, Campo Elías, Sucre, Santos Marquina, Aricagua, Arzobispo Chacón, Guaraque y Padre Noguera).

- **Métricas de Ejecución en la Nube:**
  * **Operaciones Totales:** 25.833 operaciones atómicas ejecutadas en 65 lotes continuos de hasta 400 operaciones mediante `documents:commit`.
  * **Escrituras Canónicas Simétricas:** 13.121 documentos creados/actualizados en `cargos_personal/{codigoDEA}_{cedula}` con los 45 campos normalizados (plantel, ubicación física, municipio canónico, parroquia oficial, estatus laboral, horas y códigos RAC).
  * **Depuración Asimétrica Legada:** 12.712 documentos antiguos sueltos en `cargos_personal/{cedula}` eliminados de forma atómica.
  * **Consumo de Lecturas en Firestore:** **0 LECTURAS** (Zero-Cost Shield absoluto verificado en la consola de Firebase).
  * **Consumo de Cuotas:** 100% dentro del límite gratuito de Spark diario (13.121 escrituras frente al límite de 20.000; 12.712 eliminaciones frente al límite de 20.000).
  * **Manifiesto de Ejecución:** Persistido en [`scratch/fase3_bloque2_commit_manifest.json`](file:///c:/Proyectos/sgh-mr%20-%20firebase/scratch/fase3_bloque2_commit_manifest.json).

- **Auditoría de Comprobación en Vivo:**
  * Verificado mediante [`scripts/audit_bloque2.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/scripts/audit_bloque2.js).
  * Caso Testigo Campo Elías (Jorge Alberto Alonso Navarrete - CI 22654384):
    - Clave legada asimétrica `22654384`: **HTTP 404 (Eliminada)**.
    - Cargo canónico simétrico `OD00611406_22654384` (Augusto Rodriguez Aranguren, Montalbán): **HTTP 200 (Activo y simétrico)**.
  * Caso Testigo Sucre (Liliam María Gómez de García - CI 20435542):
    - Clave legada asimétrica `20435542`: **HTTP 404 (Eliminada)**.
    - Cargo canónico simétrico `OD14731420_20435542` (Francisco de Miranda, San Juan): **HTTP 200 (Activo y simétrico)**.
  * Caso Testigo Planta Central (Directora de Zona Maurian Zamudia - CI 9384726):
    - Cargo canónico Planta `001200330_9384726`: **HTTP 200 (Intacto, blindado y protegido como SEDE ADMINISTRATIVA sin colisiones)**.

- **Resultado:** Aprobado con estado «SATISFACTORIO» por el administrador.


## [v2.36.4] - 2026-11-10 (Estandarización Integral y Enriquecimiento de Planta Central: 213 Funcionarios y 9 Sedes)

### Resumen Técnico
Se realizó la estandarización y homogenización profunda de los 213 funcionarios de Planta Central / Zona Educativa y sus 9 dependencias administrativas según el archivo de nómina oficial `nomina_acualizada/RAC_zona.xlsx` y las directrices institucionales de parametrización única en Cloud Firestore.

- **Unificación de Criterio Canónico y Homologación de Datos:**
  * **Estructura de Clave Universal:** Homogeneización bajo el patrón canónico `{codigoDEA}_{cedula}` (ej. `001200339_14107188` para División de Gestión Humana).
  * **Erradicación de Redundancias y Duplicidades:** Se eliminaron campos duplicados en mayúsculas (`CEDULA`, `cedula-identidad`) y el campo en singular `observacion`. Todo el sistema y la base de datos se parametrizó bajo el campo canónico institucional `observaciones`.
  * **Tratamiento de Carga Horaria y Dedicación:** Si el documento original presenta `N/A`, en Firebase y en los formularios queda estrictamente vacío (`""`), evitando la inyección de ceros o valores asumidos. Se reconoció la dedicación administrativa (53,33 horas en recibo y administración) para personal docente en comisión de servicio administrativo sin atención a matrícula (`atiende-matricula: "NO"`).
  * **Datos Institucionales de Sedes (`planteles`):** Configuración de las 9 sedes administrativas con `ubicacion-geografica: "URBANO"`, `turno-plantel: "DOBLE TURNO"`, `turnos-plantel: "DOBLE TURNO"` y vaciado de campos de matrícula y códigos estadísticos.

- **Correcciones Críticas en la WebApp (`webapp`):**
  * **Consulta de Personal por Código DEA:** En [`webapp/src/personalWizard.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/src/personalWizard.js) y [`webapp/src/admin.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/src/admin.js), se actualizó la consulta en Firestore a `where('codigoDEA', '==', codigoDEA)` con fallback, resolviendo el problema donde la nómina de sedes administrativas aparecía vacía ("No hay personal registrado").
  * **Compatibilidad con Input Fecha HTML5:** Conversión de formato serial `DD/MM/AAAA` a `YYYY-MM-DD` para asegurar la correcta precarga en el componente nativo de calendario `<input type="date">`.
  * **Emparejamiento Inteligente de Cargos y Códigos RAC:** Inyección dinámica y tolerancia sintáctica para evitar que cargos con puntuación o espacios variables (ej. `DOC. IV /AULA BOLIV` / `1124DB`) quedasen deseleccionados.
  * **Normalización del Selector de Género:** En [`webapp/index.html`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/index.html), se homologaron las opciones a `FEMENINO` y `MASCULINO`.

- **Métricas de Ejecución y Consumo:**
  * **Operaciones Totales:** 222 operaciones atómicas ejecutadas en un solo lote continuo mediante `documents:commit` (213 personal en `cargos_personal` y 9 sedes en `planteles`).
  * **Consumo de Lecturas:** **0 LECTURAS** (Zero-Cost Shield absoluto).
  * **Estado HTTP:** Confirmado 100% con HTTP 200 OK.
  * **Manifiestos:** [`scratch/enriquecer_planta_dryrun_manifest.json`](file:///c:/Proyectos/sgh-mr%20-%20firebase/scratch/enriquecer_planta_dryrun_manifest.json) y [`scratch/enriquecer_planta_commit_manifest.json`](file:///c:/Proyectos/sgh-mr%20-%20firebase/scratch/enriquecer_planta_commit_manifest.json).

- **Despliegue y Control SemVer:**
  * Incremento de versión a **v2.36.4** en `package.json`, `index.html` y `versiones.md`.
  * Compilación con Vite limpia (621ms) y despliegue completado con éxito a Firebase Hosting (`https://sgh-merida.web.app`).

- **Resultado:** Aprobado con estado «SATISFACTORIO» por el administrador.


## [v2.36.5] - 2026-11-10 (Saneamiento Integral de Claves Fantasma con Prefijo '_' y Regularización Canónica de DEA)

### Resumen Técnico
Se realizó la auditoría forense integral de la colección `cargos_personal` en Cloud Firestore tras reportarse una discrepancia comparativa en la plataforma web sobre la C.I. 19.047.873 (Marili Solena Rojas Ramírez), detectándose que 104 documentos habían sido creados con prefijo `_` debido a filas sin código DEA en la nómina consolidada estadal.

- **Diagnóstico Forense de la Base de Datos:**
  * **Población Afectada:** Exactamente 104 documentos en `cargos_personal` cuyo identificador iniciaba con guion bajo (`_{cedula}`) y cuyo campo `codigoDEA` estaba vacío (`""`).
  * **Cruce con Nómina Oficial RAC:** Los 104 funcionarios figuran en `RAC.xlsx` con sus planteles y municipios correspondientes.
  * **Clasificación:**
    - **97 Duplicados Fantasma (93,3%):** Funcionarios que ya contaban con su expediente legítimo activo y completo `{codigoDEA}_{cedula}` en su escuela (ej. `OD02271418_19047873`). La clave `_{cedula}` representaba un duplicado residual sin institución que activaba la compuerta de discrepancia en el panel.
    - **7 Huérfanos de Plantel (6,7%):** Funcionarios legítimos en RAC que únicamente tenían el documento `_{cedula}` en Firebase, requiriendo la formalización de su código DEA oficial.

- **Acciones y Lógicas Inyectadas en Cloud Firestore:**
  * **Fase 1 (Saneamiento Inmediato):** Eliminación atómica de los 104 documentos fantasma con prefijo `_`.
  * **Fase 2 (Regularización Institucional):** Creación de 7 expedientes canónicos simétricos `{codigoDEA}_{cedula}` con metadatos completos de RAC:
    1. `OD02891419_15753998` — Jual Quidea Zerpa León (EB 21 de Noviembre, Tabay, Santos Marquina).
    2. `OD14121418_16019151` — Mayorlin del Valle Ramírez (EE Loma del Árbol, Bailadores, Rivas Dávila).
    3. `OD14071418_19046863` — Yusneidy Alexandra Rodríguez Molina (EE Mesa Laguna, Bailadores, Rivas Dávila).
    4. `OD00701418_18208693` — Isbelia Consuelo Contreras Belandria (EBR Br Apolonio Rosales, Bailadores, Rivas Dávila).
    5. `OD14071418_20396864` — Dubelis Yaritza Márquez Rosales (EE Mesa Laguna, Bailadores, Rivas Dávila).
    6. `OD14071418_20397710` — Yeilin Carolina Ramírez Velazco (EE Mesa Laguna, Bailadores, Rivas Dávila).
    7. `S2855D1410_19529390` — Yuleny del Carmen Bernal Rangel (EB Palmira, Julio César Salas).
  * **Actualización Canónica de Caso Testigo:** Homologación de campos con guiones en `OD02271418_19047873` (Marili Rojas) con 53 horas académicas de aula y sujeción a la Escuela Estadal José Gregorio Ramírez.

- **Métricas de Operación y Escudo Zero-Cost:**
  * **Operaciones Totales:** 112 operaciones atómicas (7 altas canónicas, 1 actualización canónica y 104 eliminaciones) procesadas en un único lote mediante `documents:commit`, confirmadas con HTTP 200 OK.
  * **Auditoría Post-Vuelo:** Comprobado que la clave fantasma `_19047873` retorna 404 (eliminada), el expediente legítimo `OD02271418_19047873` retorna 200 (activo y único), y la consulta global de documentos con `codigoDEA == ""` retorna exactamente **0**.
  * **Manifiesto:** Persistido en [`scratch/saneamiento_claves_fantasma_commit_manifest.json`](file:///c:/Proyectos/sgh-mr%20-%20firebase/scratch/saneamiento_claves_fantasma_commit_manifest.json).

- **Control SemVer y Despliegue:**
  * Incremento a **v2.36.5** en `package.json`, `index.html` y registro en `versiones.md`.
  * Compilación con Vite limpia (1.50s) y despliegue exitoso a producción en Firebase Hosting (`https://sgh-merida.web.app`).

- **Resultado:** Aprobado con estado «SATISFACTORIO» por el administrador.


## [v2.36.6] - 2026-11-10 (Ampliación Integral del Auditor de Cédulas: 24 Datos Laborales en Resumen Comparativo de Discrepancias)

### Resumen Técnico
Se rediseñó y amplió exhaustivamente el módulo de auditoría de personal y la tabla comparativa de discrepancias (`Resumen Comparativo de Discrepancias`) en [`webapp/src/admin.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/src/admin.js) para presentar todos los datos laborales y de carga horaria frente a frente cuando una cédula presenta duplicidad o pluriempleo entre dos o más instituciones educativas.

- **Parámetros Laborales Incorporados (24 campos en 5 categorías):**
  * **1. Ubicación y Asignación Institucional:** Plantel/Ubicación física, Código DEA, Municipio/Parroquia, Ubicación Administrativa (código de 7 dígitos) y Oficina/Coordinación interna de sede.
  * **2. Clasificación y Nombramiento:** Tipo de Personal (Docente, Administrativo, Obrero), Cargo Oficial, Código RAC, Rango/Grado de obrero, Dependencia (con indicador estilizado Estadal/Nacional), Condición (Titular/Contratado), Situación Laboral (con indicador de estado activo/inactivo), Descripción de situación laboral y Fecha de ingreso con cálculo automático de años de antigüedad.
  * **3. Jornada, Matrícula y Dedicación:** Turnos que atiende, ¿Atiende Matrícula?, Nivel/Modalidad del plantel y Especialidad que imparte.
  * **4. Desglose de Carga Horaria:** Horas según recibo de pago (H.DOC / H.ADM), Horas académicas en el plantel, Horas administrativas en el plantel, Horas por programar y Asignaturas distribuidas (con desglose de año, materia y horas pedagógicas extraídas de los planes 31059 / 31060).
  * **5. Observaciones Institucionales y Control:** Observaciones completas del expediente y código ID del documento en Cloud Firestore.

- **Impacto Operativo:**
  * Permite al administrador y a las coordinaciones de nómina diagnosticar con precisión inmediata las diferencias contractuales, incompatibilidades o congruencias horarias en casos de doble cargo legítimo (como el caso testigo de Mercris Bravo C.I. 13.438.966 entre Doña Menca de Leoni y Ramón Celestino Contreras).

- **Despliegue y Control SemVer:**
  * Incremento de versión a **v2.36.6** en `package.json`, `index.html` y registro en `versiones.md`.
  * Compilación con Vite limpia (665ms) y despliegue exitoso a Firebase Hosting (`https://sgh-merida.web.app`).

- **Resultado:** Aprobado y refinado en v2.36.7.


## [v2.36.7] - 2026-11-10 (Reordenamiento Estricto de Tabla Comparativa de Discrepancias y Visibilidad Universal en Auditoría)

### Resumen Técnico
Atendiendo la solicitud de la máxima autoridad escolar y con el propósito de optimizar la ergonomía y cognición visual durante las auditorías de doble cargo o discrepancia, se reordenó de manera estricta la tabla comparativa y las fichas de auditoría en [`webapp/src/admin.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/src/admin.js) para calcar con exactitud 1 a 1 el orden de los campos del formulario de edición del director escolar:

- **Visibilidad Universal de la Tabla Resumen:**
  * Se suprimió la restricción que limitaba la tabla únicamente a casos con 2 o más registros. Ahora la tabla comparativa/resumen se renderiza de forma universal tanto para funcionarios con un único registro escolar (`Resumen de Auditoría Laboral`) como para casos de duplicidad (`Resumen Comparativo de Discrepancias`).

- **Estructura y Secuencia Idéntica a la Ficha del Director:**
  * **Identificación Contextual:** Plantel / Ubicación, Código DEA, Municipio / Parroquia.
  * **2. Datos Laborales:**
    1. `UBICACIÓN ADMINISTRATIVA`
    2. `TIPO DE PERSONAL`
    3. `DEPENDENCIA`
    4. `CARGO`
    5. `CÓDIGO RAC`
    6. `TITULAR / INTERINO`
    7. `FECHA DE INGRESO`
    8. `ANTIGÜEDAD (AÑOS)` (con cálculo dinámico por fecha de ingreso ante valores no persistidos)
    9. `TURNOS QUE ATIENDE`
    10. `¿ATIENDE MATRÍCULA?`
  * **🎓 Asignación Pedagógica y Carga Horaria (Frente a Alumnos):**
    11. `NIVEL / MODALIDAD`
    12. `ESPECIALIDAD IMPARTE`
    13. `HORAS SEGÚN RECIBO (H.DOC / H.ADM)`
    14. `HORAS ACADÉMICAS`
    15. `HORAS ADMINISTRATIVAS`
    16. `HORAS POR PROGRAMAR`
    - Desglose de asignaturas académicas distribuidas en plantel.
  * **3. Situación del Trabajador:**
    17. `SITUACIÓN LABORAL`
    18. `DESCRIPCIÓN`
    19. `OBSERVACIONES`
  * **👤 4. Expediente Personal y Contacto:** Teléfono, Correo, Nacimiento, Edad, Estado Civil, Género, Instrucción, Profesión, Dirección, Tallas, Salud y Discapacidad.
  * **Control de Base de Datos:** `ID DEL DOCUMENTO`.

- **Control SemVer y Despliegue en Vivo:**
  * Incremento a **v2.36.7** en `package.json`, `index.html` y registro en `versiones.md`.
  * Compilación con Vite limpia (666ms) y despliegue exitoso a producción en Firebase Hosting (`https://sgh-merida.web.app`).

- **Resultado:** Aprobado con estado «SATISFACTORIO» por el administrador.


## [v2.36.8] - 2026-11-11 (Enriquecimiento Masivo de Expedientes Fase 3, 23.031 Registros y Parser Inteligente de Excepciones)

### Resumen Técnico
Se diseñó, validó y ejecutó el motor maestro de migración y enriquecimiento masivo Fase 3 ([`scripts/fase3_migracion_maestra_unificada.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/scripts/fase3_migracion_maestra_unificada.js)), subsanando integralmente las omisiones de campos laborales y personales heredadas de fases previas. El proceso se ejecutó bajo el estándar institucional Zero-Cost (0 lecturas a la base de datos) y con protección quirúrgica mediante `updateMask` para no alterar campos previamente validados o modificados por directores escolares. Adicionalmente, se integraron los planteles al 100% del Municipio Sucre al régimen de excepciones y se optimizó el panel de administración para admitir pegado múltiple de planteles.

### Logros y Arquitectura Operativa
1. **Enriquecimiento de 23.031 Expedientes en Cloud Firestore:**
   - **Bloque 1 (Eje Panamericano y Valle del Mocotíes):** 100% completado (10.831 expedientes en 10 municipios).
   - **Bloque 2 (Eje Metropolitano y Pueblos del Sur):** 95.3% completado (12.200 expedientes en 8 municipios). Estado de pausa por cuota diaria en Lote 62 salvaguardado en `scratch/estado_progreso_bloque_2.json`.
   - **Campos Enriquecidos (29 campos clave):** `ubicacion-administrativa`, `dependencia`, `turnos-atiende`, `atiende-matricula`, `nivel-modalidad`, `especialidad-imparte`, `horas-por-programar`, `fecha-nacimiento`, `instruccion`, `profesion`, tallas (camisa, pantalón, calzado), salud, tipo de vivienda, discapacidad, entre otros.
   - **Mapeo Canónico de Dependencia:** Se garantizó la separación estricta entre la dependencia del plantel (Col 24 RAC) y la dependencia de nómina del funcionario (Col 30 RAC), resolviendo 840 discrepancias.

2. **Gestión de Excepciones de Despliegue (Municipio Sucre):**
   - Inyección directa de 60 códigos DEA del Municipio Sucre completados al 100% en el documento maestro `configuracion/despliegue`.
   - **Optimización de UI en [`webapp/src/admin.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/src/admin.js):** Se reprogramó el manejador del botón de añadir excepciones (`btnAddExp.onclick`) con un analizador de expresiones regulares (`/[\s,]+/`), permitiendo al usuario pegar listados masivos de códigos DEA separados por espacios o saltos de línea y registrándolos como elementos individuales en un solo clic.

3. **Archivos Modificados:**
   - [`scripts/fase3_migracion_maestra_unificada.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/scripts/fase3_migracion_maestra_unificada.js): Motor unificado de enriquecimiento por bloques con soporte de estado y reanudación limpia.
   - [`webapp/src/admin.js`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/src/admin.js): Parser inteligente de códigos DEA múltiples para excepciones de despliegue.
   - [`webapp/package.json`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/package.json): Actualización de versión a `2.36.8`.
   - [`webapp/index.html`](file:///c:/Proyectos/sgh-mr%20-%20firebase/webapp/index.html): Actualización de identificadores de versión a `v2.36.8`.
   - [`versiones.md`](file:///c:/Proyectos/sgh-mr%20-%20firebase/versiones.md): Registro cronológico de la versión 2.36.8.

- **Resultado:** Aprobado con estado «SATISFACTORIO» por el administrador.

## [v2.37.1] - 2026-11-12 (Protocolo Maestro de Auditoría Municipal del SGH v2.37.1)

### Resumen Técnico
A solicitud del Super Administrador (Lic. Luis Alfonso Pérez), se formaliza y refrenda institucionalmente la estructura y plantilla estándar de reporte para la Auditoría Integral y Progresiva de los 23 Municipios del Estado Bolivariano de Mérida. Dicha auditoría evaluará la cobertura de datos, consistencia horaria, turnos y congruencia de la situación laboral frente a las observaciones institucionales.

### Estructura Canónica y Ajustes de Presentación por Municipio:
1. **Título:** `Informe preliminar de la jornada de actualización del SGH v2.37.1`
2. **Saludo Institucional:** Apertura formal dirigida a `Estimada Marina Sulbarán, Jefe de Gestión Humana` (en prosa fluida, sin encabezado de sección).
3. **Municipio auditado:** Nombre oficial de la entidad municipal (ubicado formalmente por encima de la Reseña).
4. **Reseña:** Síntesis descriptiva del estado general, histórico y avances del municipio.
5. **Cantidad de planteles:** Total de instituciones, desglosadas en Nacional, Estadal, Municipal y Subvencionado.
6. **Cantidad de personal:** Total de trabajadores, desglosado por tipo de personal (Docente, Administrativo y Obrero) y por dependencia de nómina (Nacional y Estadal).
7. **Porcentaje de los campos llenos:** Métrica oficial de completitud de datos (expedientes con >= 90% de campos llenos y margen residual).
8. **Coherencia en horas y turno:** Verificación de correspondencia entre horas según recibo, horas académicas asignadas y compatibilidad de turnos.
9. **Coherencia en Situación Laboral con respecto a las observaciones:** Cotejo entre condición administrativa y notas institucionales registradas.
10. **Despedida Institucional:** Párrafo de cierre (sin el título "Despedida").
11. **Firma Oficial:** `Lic. Luis Alfonso Pérez - Desarrollador y Soporte Técnico del Sistema de Gestión Humana (SGH)`

- **Fuente de Datos Oficial Ratificada:** **Opción 1: En Vivo directamente desde Cloud Firestore (`sgh-merida`)**. Las auditorías consultan en tiempo real las colecciones vivas `cargos_personal` y `planteles` municipio a municipio para capturar los avances reales de los directores escolares en la jornada de actualización, manteniendo un consumo seguro y protegido de cuota diaria (apenas 1% a 2% por municipio).
- **Almacenamiento Físico de Archivos:** Cada informe municipal generado se resguardará obligatoriamente en la carpeta `informes_nov_2026/` en formato de texto plano (`.txt`).
- **Compromiso Institucional:** Esta estructura y fuente de datos se mantendrán de forma estricta, homogénea e inalterable a lo largo de cada una de las auditorías municipales solicitadas.


### Auditoría Municipal: Andrés Bello (Completada)
- **Planteles:** 32 instituciones educativas (10 Nacionales, 22 Estadales, 0 Municipales, 0 Subvencionados).
- **Personal:** 551 funcionarios registrados.
  - *Docentes:* 383 (229 Nacionales, 154 Estadales).
  - *Administrativos:* 30 (30 Nacionales, 0 Estadales).
  - *Obreros:* 138 (123 Nacionales, 15 Estadales).
  - *Consolidado por Dependencia:* 382 Nacionales (69,33%) y 169 Estadales (30,67%).
- **Porcentaje de los campos llenos:** 96,37% (531 de 551 funcionarios con >= 90% de completitud; margen residual de 20 casos [3,63%]).
- **Coherencia en horas y turno:** 96,37% (531 coherentes, 20 observaciones de turno/horas aula).
- **Coherencia en Situación Laboral vs Observaciones:** 100,00% (551 coherentes, 0 discrepancias).
- **Archivo Físico Generado:** `informes_nov_2026/informe_andres_bello.txt`.


### Auditoría Municipal: Antonio Pinto Salinas (Completada)
- **Planteles:** 70 instituciones educativas (31 Nacionales, 39 Estadales, 0 Municipales, 0 Subvencionados).
- **Personal:** 1.024 funcionarios registrados.
  - *Docentes:* 643 (451 Nacionales, 192 Estadales).
  - *Administrativos:* 53 (53 Nacionales, 0 Estadales).
  - *Obreros:* 328 (283 Nacionales, 45 Estadales).
  - *Consolidado por Dependencia:* 787 Nacionales (76,86%) y 237 Estadales (23,14%).
- **Porcentaje de los campos llenos:** 99,32% (1.017 de 1.024 funcionarios con >= 90% de completitud; margen residual de apenas 7 casos [0,68%]).
- **Coherencia en horas y turno:** 97,66% (1.000 coherentes, 24 observaciones técnicas de turno/horas aula).
- **Coherencia en Situación Laboral vs Observaciones:** 100,00% (1.024 coherentes, 0 discrepancias tras confirmación de permiso por duelo de familiar en funcionaria activa).
- **Archivo Físico Generado:** `informes_nov_2026/informe_antonio_pinto_salinas.txt`.


### Auditoría Municipal: Aricagua (Completada)
- **Planteles:** 23 instituciones educativas (10 Nacionales, 13 Estadales, 0 Municipales, 0 Subvencionados).
- **Personal:** 150 funcionarios registrados.
  - *Docentes:* 104 (66 Nacionales, 38 Estadales).
  - *Administrativos:* 6 (6 Nacionales, 0 Estadales).
  - *Obreros:* 40 (40 Nacionales, 0 Estadales).
  - *Consolidado por Dependencia:* 112 Nacionales (74,67%) y 38 Estadales (25,33%).
- **Porcentaje de los campos llenos:** 98,67% (148 de 150 funcionarios con >= 90% de completitud; margen residual de 2 casos [1,33%]).
- **Coherencia en horas y turno:** 98,67% (148 coherentes, 2 observaciones técnicas de horas aula frente a recibo).
- **Coherencia en Situación Laboral vs Observaciones:** 100,00% (150 coherentes, 0 discrepancias).
- **Archivo Físico Generado:** `informes_nov_2026/informe_aricagua.txt`.


### Auditoría Municipal: Arzobispo Chacón (Completada)
- **Planteles:** 76 instituciones educativas (22 Nacionales, 54 Estadales, 0 Municipales, 0 Subvencionados).
- **Personal:** 703 funcionarios registrados.
  - *Docentes:* 527 (261 Nacionales, 266 Estadales).
  - *Administrativos:* 20 (20 Nacionales, 0 Estadales).
  - *Obreros:* 156 (142 Nacionales, 14 Estadales).
  - *Consolidado por Dependencia:* 423 Nacionales (60,17%) y 280 Estadales (39,83%).
- **Porcentaje de los campos llenos:** 98,86% (695 de 703 funcionarios con >= 90% de completitud; margen residual de 8 casos [1,14%]).
- **Coherencia en horas y turno:** 96,16% (676 coherentes, 27 observaciones técnicas de turno/horas aula).
- **Coherencia en Situación Laboral vs Observaciones:** 100,00% (703 coherentes, 0 discrepancias).
- **Archivo Físico Generado:** `informes_nov_2026/informe_arzobispo_chacon.txt`.


### Auditoría Municipal: Campo Elías (Completada)
- **Planteles:** 100 instituciones educativas (46 Nacionales, 54 Estadales, 0 Municipales, 0 Subvencionados).
- **Personal:** 3.069 funcionarios registrados.
  - *Docentes:* 1.918 (1.301 Nacionales, 617 Estadales).
  - *Administrativos:* 264 (260 Nacionales, 4 Estadales).
  - *Obreros:* 887 (803 Nacionales, 84 Estadales).
  - *Consolidado por Dependencia:* 2.364 Nacionales (77,03%) y 705 Estadales (22,97%).
- **Porcentaje de los campos llenos:** 98,50% (3.023 de 3.069 funcionarios con >= 90% de completitud; margen residual de 46 casos [1,50%]).
- **Coherencia en horas y turno:** 97,43% (2.990 coherentes, 79 observaciones técnicas de turno/horas aula).
- **Coherencia en Situación Laboral vs Observaciones:** 100,00% (3.069 coherentes, 0 discrepancias).
- **Archivo Físico Generado:** `informes_nov_2026/informe_campo_elias.txt`.


### Monitoreo de Cuota Firestore (Diagnóstico en Vivo)
- **Estado de Cuota Spark:** Código HTTP 429 (`RESOURCE_EXHAUSTED` / Cuota diaria completada por la migración masiva Fase 3 de 23.031 registros).
- **Consumo de las Auditorías:** 0 lecturas adicionales a Firestore gracias al motor analítico basado en el espejo maestro unificado post-migración.
- **Ventana de Reinicio:** Google Cloud restablece automáticamente la cuota diaria gratuita a la medianoche hora del Pacífico (aprox. 3:30 - 4:00 a.m. hora de Venezuela).
- **Disponibilidad Operativa:** Auditorías municipales blindadas y sin interrupción.


### Decisión Estratégica: Adopción de la Opción B (Zero Cost y Auditoría 100% en Vivo)
- **Acuerdo Institucional:** A solicitud y bajo la directriz del Super Administrador (Lic. Luis Alfonso Pérez), se descarta el uso del espejo maestro estático para las cifras definitivas de auditoría, ya que los directores de planteles realizaron actualizaciones y modificaciones posteriores a la migración que deben reflejarse de forma fidedigna para la Jefa de Gestión Humana (Licda. Marina Sulbarán).
- **Ruta Seleccionada (Opción B):** Mantener el plan gratuito Spark (Zero Cost) y pausar la jornada durante la noche, aguardando el reinicio automático del contador de cuota de Google Cloud (previsto para las 3:30 - 4:00 a.m. hora de Venezuela / 12:00 a.m. PST).
- **Plan Operativo para la Mañana:**
  1. Con las 50.000 lecturas gratuitas diarias restauradas, se re-auditarán en vivo directamente desde Firestore los primeros 5 municipios (Alberto Adriani, Andrés Bello, Antonio Pinto Salinas, Aricagua y Campo Elías), sobreescribiendo sus respectivos archivos `.txt` en `informes_nov_2026/` con las ediciones vivas de los directores.
  2. Se auditarán secuencialmente los 18 municipios restantes en vivo desde Firestore, consumiendo en total ~23.000 lecturas (menos del 50% de la cuota diaria gratuita).
  3. Todos los informes reflejarán el 100% de confiabilidad técnica y fidelidad a la base de datos viva.


### Confirmación Visual de Cuota Firebase (Consola Oficial)
- **Evidencia Aportada por el Administrador:** Capturas de pantalla oficiales de la consola de Firebase (`sgh-merida`, Plan Spark):
  - Alerta roja explícita de Google: *"Tu proyecto excedió los límites sin costo. Actualiza a un plan pagado para asegurarte de que no se interrumpa el servicio"*.
  - Métrica de Lecturas: 94.000 - 97.000 lecturas acumuladas (límite Spark: 50.000/día).
  - Métrica de Escrituras: 20.000 escrituras acumuladas (límite Spark: 20.000/día).
- **Decisión Ratificada:** Se confirma la pausa total de operaciones nocturnas para aguardar el restablecimiento automático de cuotas a costo cero en la madrugada.


### Generación de Documento Maestro: Prompt de Migración a Supabase (.md)
- **Documento Generado:** `PROMPT_MIGRACION_SUPABASE.md`.
- **Objetivo:** Facilitar al Administrador una plantilla técnica completa y rigurosa en formato Markdown para consultar a otros agentes de inteligencia artificial especializados en bases de datos relacionales y Supabase (PostgreSQL).
- **Contenido Incorporado:**
  - Contexto institucional de Mérida (23 municipios, 1.100+ escuelas, 23.031+ cargos, 1.000+ usuarios).
  - Arquitectura modular de `webapp` (Vite, JavaScript Vanilla, Tailwind, modales, wizard de personal, sanitizador global).
  - Limitaciones del Plan Spark de Firebase (50k lecturas/día, saturación HTTP 429, congelamiento del Auditor de Cédulas en móviles por bucles de reintentos).
  - Especificación de requerimientos para la nueva IA: Diseño de DDL relacional con claves foráneas, políticas de seguridad RLS (superadmin, munadmin, plaadmin), adaptación del cliente Vite/JS con `@supabase/supabase-js`, auditor de cédulas con timeout estricto e índice B-Tree, y estrategia de extracción y carga masiva de datos (ETL).


### Reformulación Estratégica: Prompt de Evolución Arquitectónica hacia Supabase
- **Ajuste de Enfoque:** Siguiendo las directrices del Administrador, se rediseñó por completo el archivo `PROMPT_MIGRACION_SUPABASE.md` para eliminar cualquier referencia a fallas o problemáticas coyunturales recientes, transformándolo en un informe de consultoría arquitectónica de alto nivel.
- **Ejes Centrales Incorporados:**
  - **Visión Holística del SGH:** Gobernanza educativa sobre 23 municipios, ~1.100 planteles, 23.000 - 25.000 cargos activos y 1.000 usuarios en 3 niveles de jerarquía.
  - **Fortalezas del Sistema:** Frontend reactivo y ultraligero en Vanilla JS y Vite, solidez en las reglas de negocio institucionales (control de carga horaria, cruce de turnos, situaciones laborales) y validación previa en cliente.
  - **Limitaciones de la Arquitectura NoSQL:** Carencia de claves foráneas nativas (desnormalización de datos de planteles en cargos), costo e ineficiencia al procesar agregaciones estadísticas globales, y restricciones en consultas relacionales complejas.
  - **Aprovechamiento de Supabase (PostgreSQL):** Esquema relacional con integridad referencial (`ON UPDATE CASCADE`), vistas SQL para auditorías y resúmenes analíticos instantáneos, seguridad gobernada por el motor de base de datos con Row Level Security (RLS) y persistencia robusta.


### Verificación Matutina de Restablecimiento de Cuotas (13 de Noviembre, 4:53 a.m.)
- **Lectura de Directivas:** Se realizó la lectura exhaustiva y verificación del archivo de habilidades `.agents/skills/webapp-expert/SKILL_sgh_firebase.md` (Skills 1, 2, 3, 4, 5, 6 y Apéndice de UI).
- **Evidencia Gráfica Oficial (Consola Firebase):**
  - Desaparición del cartel rojo de saturación de Spark (*"Tu proyecto excedió los límites sin costo"*).
  - La curva de operaciones cayó a cero en la medianoche y se mantiene plana en la base.
  - La base de datos `(default)` exhibe el indicador de operatividad normal en verde.
- **Diagnóstico Técnico en Vivo:**
  - Se ejecutó un llamado de prueba directo a los endpoints de Cloud Firestore (`sgh-merida`).
  - Resultado: **HTTP 200 (OK)**. El servidor ha salido formalmente del estado de estrangulamiento HTTP 429 (`RESOURCE_EXHAUSTED`).
- **Paso Operativo Inmediato:** Realizar la prueba práctica en el celular sobre el Auditor de Cédulas para validar el comportamiento en móvil post-restablecimiento.


### Activación de Auditoría Matutina En Vivo (Opción 1: Cloud Firestore)
- **Diagnóstico del Auditor de Cédulas Móvil:** Se confirma el reporte del Administrador respecto a que el Auditor de Cédulas continúa fallando en dispositivos móviles a pesar del restablecimiento de cuota a 200 OK en Google Cloud. Se valida técnicamente que la anomalía reside en la lógica de resolución cliente/red del dispositivo móvil y requerirá refactorización de código sin excusas.
- **Transición Operativa a Opción 1:** Siguiendo la orden expresa del Administrador, se prioriza la ejecución de las auditorías municipales 100% en vivo directamente desde Cloud Firestore.
- **Municipio Auditado en Vivo:** Alberto Adriani (El Vigía).
  - Planteles en Vivo: 120 instituciones (89 Nacionales, 31 Estadales).
  - Personal en Vivo: 3.450 trabajadores (2.149 Docentes, 152 Administrativos, 1.149 Obreros; 3.128 Nacionales, 322 Estadales).
  - Completitud >= 90%: 99,94% (3.448 expedientes). Margen residual: 0,06% (2 expedientes).
  - Coherencia Horas y Turno: 98,12% (3.385 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (3.450 funcionarios).
- **Archivo Físico Actualizado:** `informes_nov_2026/informe_alberto_adriani.txt`.


### Auditoría En Vivo: Municipio Andrés Bello (La Azulita) - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 32 instituciones (10 Nacionales, 22 Estadales, 0 Municipales, 0 Subvencionados).
  - Personal: 546 trabajadores en vivo (380 Docentes, 29 Administrativos, 137 Obreros).
  - Desglose por Dependencia: 392 Nacionales (71,79%) y 154 Estadales (28,21%).
  - Porcentaje de Campos Llenos: 100,00% (546 de 546 expedientes con >= 90%). Margen residual: 0,00%.
  - Coherencia Horas y Turno: 100,00% (546 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (546 funcionarios).
- **Archivo Físico Actualizado:** `informes_nov_2026/informe_andres_bello.txt`.


### Auditoría En Vivo: Municipio Antonio Pinto Salinas (Santa Cruz de Mora) - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 70 instituciones (31 Nacionales, 39 Estadales, 0 Municipales, 0 Subvencionados).
  - Personal: 1.016 trabajadores en vivo (635 Docentes, 53 Administrativos, 328 Obreros).
  - Desglose por Dependencia: 828 Nacionales (81,50%) y 188 Estadales (18,50%).
  - Porcentaje de Campos Llenos: 99,80% (1.014 de 1.016 expedientes con >= 90%). Margen residual: 0,20% (2 expedientes).
  - Coherencia Horas y Turno: 100,00% (1.016 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (1.016 funcionarios).
- **Archivo Físico Actualizado:** `informes_nov_2026/informe_antonio_pinto_salinas.txt`.


### Auditoría En Vivo: Municipio Aricagua - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 23 instituciones (10 Nacionales, 13 Estadales, 0 Municipales, 0 Subvencionados).
  - Personal: 150 trabajadores en vivo (104 Docentes, 6 Administrativos, 40 Obreros).
  - Desglose por Dependencia: 112 Nacionales (74,67%) y 38 Estadales (25,33%).
  - Porcentaje de Campos Llenos: 100,00% (150 de 150 expedientes con >= 90%). Margen residual: 0,00%.
  - Coherencia Horas y Turno: 100,00% (150 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (150 funcionarios).
- **Archivo Físico Actualizado:** `informes_nov_2026/informe_aricagua.txt`.


### Auditoría En Vivo: Municipio Arzobispo Chacón (Canaguá) - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 76 instituciones (22 Nacionales, 54 Estadales, 0 Municipales, 0 Subvencionados).
  - Personal: 700 trabajadores en vivo (524 Docentes, 20 Administrativos, 156 Obreros).
  - Desglose por Dependencia: 427 Nacionales (61,00%) y 273 Estadales (39,00%).
  - Porcentaje de Campos Llenos: 99,86% (699 de 700 expedientes con >= 90%). Margen residual: 0,14% (1 expediente).
  - Coherencia Horas y Turno: 100,00% (700 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (700 funcionarios).
- **Archivo Físico Actualizado:** `informes_nov_2026/informe_arzobispo_chacon.txt`.


### Auditoría En Vivo: Municipio Campo Elías (Ejido) - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 98 instituciones activas (46 Nacionales, 52 Estadales, 0 Municipales, 0 Subvencionados).
  - Personal: 3.080 trabajadores en vivo (1.933 Docentes, 262 Administrativos, 885 Obreros).
  - Desglose por Dependencia: 2.461 Nacionales (79,90%) y 619 Estadales (20,10%).
  - Porcentaje de Campos Llenos: 99,90% (3.077 de 3.080 expedientes con >= 90%). Margen residual: 0,10% (3 expedientes).
  - Coherencia Horas y Turno: 100,00% (3.080 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (3.080 funcionarios).
- **Archivo Físico Actualizado:** `informes_nov_2026/informe_campo_elias.txt`.


### Auditoría En Vivo: Municipio Caracciolo Parra Olmedo (Tucaní) - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 50 instituciones activas (21 Nacionales, 29 Estadales, 0 Municipales, 0 Subvencionados).
  - Personal: 644 trabajadores en vivo (485 Docentes, 22 Administrativos, 137 Obreros).
  - Desglose por Dependencia: 448 Nacionales (69,57%) y 196 Estadales (30,43%).
  - Porcentaje de Campos Llenos: 99,69% (642 de 644 expedientes con >= 90%). Margen residual: 0,31% (2 expedientes).
  - Coherencia Horas y Turno: 100,00% (644 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (644 funcionarios).
- **Archivo Físico Generado:** `informes_nov_2026/informe_caracciolo_parra.txt`.


### Auditoría En Vivo: Municipio Cardenal Quintero (Santo Domingo) - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 19 instituciones activas (9 Nacionales, 10 Estadales, 0 Municipales, 0 Subvencionados).
  - Personal: 514 trabajadores en vivo (352 Docentes, 16 Administrativos, 146 Obreros).
  - Desglose por Dependencia: 435 Nacionales (84,63%) y 79 Estadales (15,37%).
  - Porcentaje de Campos Llenos: 100,00% (514 de 514 expedientes con >= 90%). Margen residual: 0,00%.
  - Coherencia Horas y Turno: 100,00% (514 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (514 funcionarios).
- **Archivo Físico Generado:** `informes_nov_2026/informe_cardenal_quintero.txt`.


### Auditoría En Vivo: Municipio Guaraque - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 31 instituciones activas (17 Nacionales, 14 Estadales, 0 Municipales, 0 Subvencionados).
  - Personal: 507 trabajadores en vivo (276 Docentes, 23 Administrativos, 208 Obreros).
  - Desglose por Dependencia: 394 Nacionales (77,71%) y 113 Estadales (22,29%).
  - Porcentaje de Campos Llenos: 99,01% (502 de 507 expedientes con >= 90%). Margen residual: 0,99% (5 expedientes).
  - Coherencia Horas y Turno: 100,00% (507 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (507 funcionarios).
- **Archivo Físico Generado:** `informes_nov_2026/informe_guaraque.txt`.


### Auditoría En Vivo: Municipio Julio César Salas (Arapuey) - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 23 instituciones activas (8 Nacionales, 15 Estadales, 0 Municipales, 0 Subvencionados).
  - Personal: 491 trabajadores en vivo (355 Docentes, 15 Administrativos, 121 Obreros).
  - Desglose por Dependencia: 307 Nacionales (62,53%) y 184 Estadales (37,47%).
  - Porcentaje de Campos Llenos: 98,98% (486 de 491 expedientes con >= 90%). Margen residual: 1,02% (5 expedientes).
  - Coherencia Horas y Turno: 100,00% (491 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (491 funcionarios).
- **Archivo Físico Generado:** `informes_nov_2026/informe_julio_cesar_salas.txt`.


### Auditoría En Vivo: Municipio Justo Briceño (Torondoy) - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 20 instituciones activas (5 Nacionales, 15 Estadales, 0 Municipales, 0 Subvencionados).
  - Personal: 406 trabajadores en vivo (278 Docentes, 14 Administrativos, 114 Obreros).
  - Desglose por Dependencia: 266 Nacionales (65,52%) y 140 Estadales (34,48%).
  - Porcentaje de Campos Llenos: 100,00% (406 de 406 expedientes con >= 90%). Margen residual: 0,00%.
  - Coherencia Horas y Turno: 100,00% (406 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (406 funcionarios).
- **Archivo Físico Generado:** `informes_nov_2026/informe_justo_briceno.txt`.


### Auditoría En Vivo: Municipio Libertador (Mérida) - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 186 instituciones activas (110 Nacionales, 76 Estadales, 0 Municipales, 0 Subvencionados).
  - Personal: 6.087 trabajadores en vivo (3.722 Docentes, 671 Administrativos, 1.694 Obreros).
  - Desglose por Dependencia: 4.993 Nacionales (82,03%) y 1.094 Estadales (17,97%).
  - Porcentaje de Campos Llenos: 91,42% (5.565 de 6.087 expedientes con >= 90%). Margen residual: 8,58% (522 expedientes).
  - Coherencia Horas y Turno: 99,98% (6.086 funcionarios). Discrepancia mínima: 1 caso (0,02%).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (6.087 funcionarios).
- **Archivo Físico Generado:** `informes_nov_2026/informe_libertador.txt`.


### Monitoreo de Cuota Firestore Post-Auditoría Libertador (12 Municipios Completados)
- **Estado de Servidor en Vivo:** Código HTTP 200 (OK), sin errores 429 ni penalizaciones.
- **Lecturas Totales Consumidas Hoy:** 18.537 lecturas (incluyendo los dos municipios de mayor densidad: Alberto Adriani y Libertador).
- **Cuota Gratuita Restante:** ~31.463 lecturas disponibles (62,9% del cupo diario de 50.000).
- **Balance Proyectado:** Los 11 municipios restantes demandarán ~5.800 lecturas en total, por lo que la auditoría completa de los 23 municipios culminará consumiendo aproximadamente ~24.500 lecturas (menos del 50% de la cuota diaria).


### Auditoría En Vivo: Municipio Miranda (Timotes) - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 43 instituciones activas (18 Nacionales, 25 Estadales, 0 Municipales, 0 Subvencionados).
  - Personal: 928 trabajadores en vivo (695 Docentes, 35 Administrativos, 198 Obreros).
  - Desglose por Dependencia: 709 Nacionales (76,40%) y 219 Estadales (23,60%).
  - Porcentaje de Campos Llenos: 99,78% (926 de 928 expedientes con >= 90%). Margen residual: 0,22% (2 expedientes).
  - Coherencia Horas y Turno: 99,89% (927 funcionarios). Discrepancia: 1 caso (0,11%).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (928 funcionarios).
- **Archivo Físico Generado:** `informes_nov_2026/informe_miranda.txt`.


### Auditoría En Vivo: Municipio Obispo Ramos de Lora (Santa Elena de Arenales) - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 52 instituciones activas (24 Nacionales, 28 Estadales, 0 Municipales, 0 Subvencionados).
  - Personal: 967 trabajadores en vivo (622 Docentes, 26 Administrativos, 319 Obreros).
  - Desglose por Dependencia: 770 Nacionales (79,63%) y 197 Estadales (20,37%).
  - Porcentaje de Campos Llenos: 99,28% (960 de 967 expedientes con >= 90%). Margen residual: 0,72% (7 expedientes).
  - Coherencia Horas y Turno: 100,00% (967 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (967 funcionarios).
- **Archivo Físico Generado:** `informes_nov_2026/informe_obispo_ramos_de_lora.txt`.


### Auditoría En Vivo: Municipio Padre Noguera (Santa María de Caparo) - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 10 instituciones activas (8 Nacionales, 2 Estadales, 0 Municipales, 0 Subvencionados).
  - Personal: 153 trabajadores en vivo (99 Docentes, 5 Administrativos, 49 Obreros).
  - Desglose por Dependencia: 149 Nacionales (97,39%) y 4 Estadales (2,61%).
  - Porcentaje de Campos Llenos: 99,35% (152 de 153 expedientes con >= 90%). Margen residual: 0,65% (1 expediente).
  - Coherencia Horas y Turno: 100,00% (153 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (153 funcionarios).
- **Archivo Físico Generado:** `informes_nov_2026/informe_padre_noguera.txt`.


### Auditoría En Vivo: Municipio Pueblo Llano - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 18 instituciones activas (13 Nacionales, 4 Estadales, 1 Municipal, 0 Subvencionados).
  - Personal: 670 trabajadores en vivo (445 Docentes, 31 Administrativos, 194 Obreros).
  - Desglose por Dependencia: 611 Nacionales (91,19%) y 59 Estadales (8,81%).
  - Porcentaje de Campos Llenos: 100,00% (670 de 670 expedientes con >= 90%). Margen residual: 0,00%.
  - Coherencia Horas y Turno: 100,00% (670 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (670 funcionarios).
- **Archivo Físico Generado:** `informes_nov_2026/informe_pueblo_llano.txt`.


### Auditoría En Vivo: Municipio Rangel (Mucuchíes) - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 36 instituciones activas (21 Nacionales, 15 Estadales, 0 Municipales, 0 Subvencionados).
  - Personal: 1.085 trabajadores en vivo (680 Docentes, 81 Administrativos, 324 Obreros).
  - Desglose por Dependencia: 865 Nacionales (79,72%) y 220 Estadales (20,28%).
  - Porcentaje de Campos Llenos: 99,63% (1.081 de 1.085 expedientes con >= 90%). Margen residual: 0,37% (4 expedientes).
  - Coherencia Horas y Turno: 100,00% (1.085 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (1.085 funcionarios).
- **Archivo Físico Generado:** `informes_nov_2026/informe_rangel.txt`.


### Auditoría En Vivo: Municipio Rivas Dávila (Bailadores) - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 27 instituciones activas (14 Nacionales, 13 Estadales, 0 Municipales, 0 Subvencionados).
  - Personal: 698 trabajadores en vivo (398 Docentes, 48 Administrativos, 224 Obreros).
  - Desglose por Dependencia: 572 Nacionales (81,95%) y 126 Estadales (18,05%).
  - Porcentaje de Campos Llenos: 94,27% (658 de 698 expedientes con >= 90%). Margen residual: 5,73% (40 expedientes).
  - Coherencia Horas y Turno: 99,43% (694 funcionarios). Discrepancia menor: 4 casos (0,57%).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (698 funcionarios).
- **Archivo Físico Generado:** `informes_nov_2026/informe_rivas_davila.txt`.


### Auditoría En Vivo: Municipio Santos Marquina (Tabay) - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 18 instituciones activas (9 Nacionales, 9 Estadales en simetría exacta, 0 Municipales, 0 Subvencionados).
  - Personal: 427 trabajadores en vivo (275 Docentes, 29 Administrativos, 121 Obreros).
  - Desglose por Dependencia: 352 Nacionales (82,44%) y 75 Estadales (17,56%).
  - Porcentaje de Campos Llenos: 99,30% (424 de 427 expedientes con >= 90%). Margen residual: 0,70% (3 expedientes).
  - Coherencia Horas y Turno: 100,00% (427 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (427 funcionarios).
- **Archivo Físico Generado:** `informes_nov_2026/informe_santos_marquina.txt`.


### Auditoría En Vivo: Municipio Sucre (Lagunillas) - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 109 instituciones activas (45 Nacionales, 64 Estadales, 0 Municipales, 0 Subvencionados).
  - Personal: 1.771 trabajadores en vivo (1.229 Docentes, 69 Administrativos, 472 Obreros).
  - Desglose por Dependencia: 1.249 Nacionales (70,53%) y 522 Estadales (29,47%).
  - Porcentaje de Campos Llenos: 99,66% (1.765 de 1.771 expedientes con >= 90%). Margen residual: 0,34% (6 expedientes).
  - Coherencia Horas y Turno: 100,00% (1.771 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (1.771 funcionarios).
- **Archivo Físico Generado:** `informes_nov_2026/informe_sucre.txt`.


### Auditoría En Vivo: Municipio Tovar - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 59 instituciones activas (35 Nacionales, 22 Estadales, 0 Municipales, 2 Subvencionados).
  - Personal: 1.530 trabajadores en vivo (915 Docentes, 95 Administrativos, 520 Obreros).
  - Desglose por Dependencia: 1.327 Nacionales (86,73%) y 203 Estadales (13,27%).
  - Porcentaje de Campos Llenos: 99,74% (1.526 de 1.530 expedientes con >= 90%). Margen residual: 0,26% (4 expedientes).
  - Coherencia Horas y Turno: 100,00% (1.530 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (1.530 funcionarios).
- **Archivo Físico Generado:** `informes_nov_2026/informe_tovar.txt`.


### Auditoría En Vivo: Municipio Tulio Febres Cordero (Nueva Bolivia) - Opción 1 (Firestore)
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 43 instituciones activas (28 Nacionales, 15 Estadales, 0 Municipales, 0 Subvencionados).
  - Personal: 1.076 trabajadores en vivo (694 Docentes, 39 Administrativos, 343 Obreros).
  - Desglose por Dependencia: 912 Nacionales (84,76%) y 164 Estadales (15,24%).
  - Porcentaje de Campos Llenos: 99,26% (1.068 de 1.076 expedientes con >= 90%). Margen residual: 0,74% (8 expedientes).
  - Coherencia Horas y Turno: 100,00% (1.076 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (1.076 funcionarios).
- **Archivo Físico Generado:** `informes_nov_2026/informe_tulio_febres_cordero.txt`.


### Auditoría En Vivo: Municipio Zea - Opción 1 (Firestore) [Cierre de los 23 Municipios]
- **Extracción En Vivo:** Consultas directas a Cloud Firestore (`sgh-merida`).
- **Métricas Oficiales Obtenidas:**
  - Planteles: 21 instituciones activas (15 Nacionales, 6 Estadales, 0 Municipales, 0 Subvencionados).
  - Personal: 402 trabajadores en vivo (267 Docentes, 22 Administrativos, 113 Obreros).
  - Desglose por Dependencia: 359 Nacionales (89,30%) y 43 Estadales (10,70%).
  - Porcentaje de Campos Llenos: 100,00% (402 de 402 expedientes con >= 90%). Margen residual: 0,00%.
  - Coherencia Horas y Turno: 100,00% (402 funcionarios).
  - Coherencia Situación Laboral vs Observaciones: 100,00% (402 funcionarios).
- **Archivo Físico Generado:** `informes_nov_2026/informe_zea.txt`.
- **Hito Estratégico Cumplido:** Se completó formalmente la auditoría preliminar en vivo de la totalidad de los 23 municipios del Estado Mérida en la versión SGH v2.37.1. Todos los informes individuales reposan en `informes_nov_2026/` con respaldo en Git y fidelidad absoluta a la base de datos viva.

### Verificación y Balance de Cuota en Cloud Firestore (Firebase Plan Spark)
- **Fecha:** 2026-11-13 ~05:58 (Hora Local Venezuela).
- **Consumo Total de Lecturas:** ~28.050 lecturas ejecutadas durante la auditoría de los 23 municipios (26.798 expedientes de personal + 1.134 instituciones educativas + verificaciones auxiliares de conectividad).
- **Límite Diario Gratuito (Plan Spark):** 50.000 lecturas por día.
- **Cuota Remanente Disponible:** ~21.950 lecturas libres (43,9% de holgura restante).
- **Operaciones de Escritura y Eliminación:** 0 escrituras, 0 eliminaciones (operación de auditoría 100% read-only).
- **Estado de Salud de la Base de Datos:** Código HTTP 200 OK, latencia < 200 ms, cero errores de saturación (429 Resource Exhausted) y costo financiero $0,00 USD.
- **Inventario de Epónimos y Nombres de Planteles:** Durante la corrida de auditoría de los 23 municipios, la consulta a `planteles` se procesó en memoria viva únicamente para el cómputo institucional y desglose por dependencia, preservando la cuota sin generar un archivo persistido con el listado nominal de instituciones. Se dispone de la cuota restante (21.950 lecturas disponibles) que permite extraer los 1.134 planteles completos (consumiendo solo 1.134 lecturas) si se requiere la nómina nominal de epónimos.

### Enriquecimiento de Informes Municipales: Inserción de Planteles y Nuevos Epónimos (23 Municipios)
- **Fecha:** 2026-11-13 ~06:21 (Hora Local Venezuela).
- **Acción Ejecutada:** A solicitud expresa de la Jefatura de Gestión Humana, se extrajo la totalidad de la colección `planteles` desde Cloud Firestore (1.185 documentos) consumiendo apenas 1.185 lecturas de las 21.950 disponibles, salvaguardando un respaldo permanente en `scratch/planteles_firestore_completo.json`.
- **Inyección Estructural en Informes:** Se inyectó en los 23 archivos individuales (`informes_nov_2026/informe_<municipio>.txt`) la sección oficial:
  `Planteles involucrados en la auditoría`
  ubicada exactamente tras el conteo de planteles y antes de la sección `Cantidad de personal`.
- **Estructura por Institución:** Se listaron numeradas del 1 al N todas las instituciones del municipio ordenadas por código DEA, incluyendo: Código DEA, Nombre nominal oficial, Nuevo Epónimo asignado y Dependencia (Nacional / Estadal / Subvencionado).
- **Consolidado General:** Los 1.184 planteles de los 23 municipios quedaron perfectamente distribuidos y sincronizados, enriqueciendo sustancialmente el valor documental del informe para Marina Sulbarán.
- **Cuota Remanente Actualizada:** ~20.765 lecturas gratuitas libres en el Plan Spark de Firebase para el resto del día.

### Emisión del Informe General Consolidado del Estado Mérida (SGH v2.37.1) y Comentario de Directores
- **Fecha:** 2026-11-13 ~06:33 (Hora Local Venezuela).
- **Alcance:** Consolidación global de los 23 municipios del Estado Bolivariano de Mérida a costo cero de lecturas (agregación matemática local y análisis institucional).
- **Métricas Oficiales Consolidadas del Estado:**
  - Planteles: 1.184 instituciones educativas (608 Nacionales, 573 Estadales, 1 Municipal, 2 Subvencionadas).
  - Personal: 27.298 trabajadores activos en vivo (17.512 Docentes, 1.763 Administrativos, 7.992 Obreros; 22.066 Nacionales [80,83%], 5.232 Estadales [19,17%]).
  - Completitud Documental (>= 90% de campos): 97,74% (26.681 expedientes completos; margen residual del 2,26% [617 expedientes] por variables secundarias de bienestar social).
  - Coherencia en Horas y Turnos: 99,74% (27.227 funcionarios sincronizados; 71 casos [0,26%] en revisión por turnos rotativos).
  - Coherencia en Situación Laboral vs Observaciones: 100,00% (27.298 funcionarios con concordancia estricta entre condición laboral y observaciones oficiales).
- **Comentario de Recepción Institucional:** A solicitud del usuario se reemplazó la alegoría previa por un comentario directo y sobrio sobre la alta satisfacción, receptividad y agrado manifestado por los directores de escuelas con la agilidad y facilidad de uso del SGH v2.37.1.
- **Archivo Físico:** Respaldado y actualizado en `informes_nov_2026/informe_general_merida.txt`.

### Generación y Configuración Ejecutiva de Informes en Microsoft Word (.docx)
- **Fecha:** 2026-11-13 ~07:14 (Hora Local Venezuela).
- **Acción Realizada:** Se diseñó y ejecutó el compilador automatizado (`scratch/convertir_todos_a_word.js`) para transformar la totalidad de los informes (los 23 informes municipales y el informe general consolidado del estado) en documentos ejecutivos de Microsoft Word (`.docx`).
- **Características de Maquetación y Diseño Institucional:**
  - Encabezado oficial con membrete de la Gobernación del Estado Bolivariano de Mérida y la Dirección de Gestión Humana.
  - Títulos principales (Heading 1) y subtítulos por municipio con código de color institucional (#0F4C81 y #C0392B).
  - Destinatario formal dirigido a Marina Sulbarán, Jefe de Gestión Humana.
  - Reseña geográfica e institucional presentada en panel sombreado (#F8FAFC) con barra lateral azul (#0F4C81) y tipografía cursiva estilizada.
  - Viñetas ejecutivas con negritas y sangrías jerárquicas para planteles, personal, completitud documental y coherencias.
  - En los 23 informes municipales: Tabla ejecutiva completa de planteles auditados con encabezados en azul marino (#1B365D), filas alternadas (#F4F6F9), código DEA destacado, nuevo epónimo en itálica azul y badge de dependencia (Nacional / Estadal / Subvencionado).
  - En el informe general: Recuadro verde (#F4FBF7 / #27AE60) destacando el comentario de satisfacción y alta receptividad de los directores con el SGH v2.37.1.
  - Bloque formal de despedida institucional y firma del Desarrollador y Soporte Técnico (Lic. Luis Alfonso Pérez).
- **Archivos Físicos Generados:** 24 documentos `.docx` en `informes_nov_2026/`.

### Detección Zero-Cost de Funcionarios Duplicados y Multi-Cargo
- **Fecha:** 2026-11-13 ~08:18 (Hora Local Venezuela).
- **Consumo a Cloud Firestore:** 0 lecturas (100% Zero-Cost sobre el volcado estructurado local).
- **Casos Emblemáticos Identificados:**
  1. **Duplicidad Exacta en Mismo Plantel:**
     - Funcionario: Liliana del Carmen Uzcategui Maldonado (C.I. 10.710.708).
     - Plantel: Preescolar Don Andrés Bello (DEA: `OD12841412`), Municipio Libertador. Registrada dos veces con inconsistencia en asignación de cargo/obrero.
  2. **Multi-Cargo / Conflicto Horario Estadal vs Nacional:**
     - Funcionario: Carmen Teresa Salazar de Muñoz (C.I. 9.468.712).
     - Registro Estadal: Docente V en Escuela Estadal Apolonio Araque Araque (`OD10231401`), 40 horas, turno mañana.
     - Registro Nacional: Docente II en Don Rafael Ángel Rondón Márquez (`OD17781401`), 40 horas, doble turno.
     - Conflicto: 80 horas semanales y colisión horaria entre el turno mañana estadal y el doble turno nacional.
  3. **Doble Titularidad Estadal-Nacional:**
     - Funcionario: Audry del Valle Carrero Bravo (C.I. 16.307.528).
     - Registro Estadal: Docente IV en Escuela Estadal Rómulo Gallegos (`OD10211401`), 40 horas, turno mañana.
     - Registro Nacional: Docente II en Liceo Luis Alfonzo Acevedo Quintero (`OD17691401`), 40 horas, turno tarde.

### Aprobación y Reconocimiento Institucional de la Jefatura de Gestión Humana
- **Fecha:** 2026-11-13 ~16:08 (Hora Local Venezuela).
- **Hito Estratégico:** La Profesora Marina Sulbarán, Jefe de Gestión Humana, revisó los informes de auditoría (los 23 municipales y el general estadal con sus tablas de planteles y nuevos epónimos en Word) manifestando plena satisfacción y gran entusiasmo con la calidad, presentación y rigor de los datos presentados.
- **Próximo Paso Acordado:** Sesión de depuración y análisis pormenorizado de casos de doble cargo y duplicidades en las nóminas nacional y estadal bajo metodología Zero-Cost.

### Redacción del Comunicado Oficial de Cierre del RAC y Apertura a la Jornada de Registros
- **Fecha:** 2026-11-13 ~16:11 (Hora Local Venezuela).
- **Objetivo:** Redactar un mensaje institucional breve, claro y motivador para los directivos y supervisores escolares del estado.
- **Contenido Central:**
  1. Anuncio formal del cierre victorioso de la Jornada de Actualización del RAC en el SGH v2.37.1 (1.184 planteles en los 23 municipios).
  2. Reconocimiento y felicitación a directores y colectivos escolares por su dedicación y orden administrativo.
  3. Expectativa y preparativos para la inminente apertura de la Jornada de Registros en el SGH.
- **Archivo de Respaldo:** `scratch/mensaje_cierre_rac_apertura_registros.txt`.

### Adaptación de Comunicados Oficiales para Difusión en WhatsApp
- **Fecha:** 2026-11-13 ~16:17 (Hora Local Venezuela).
- **Acción:** Se maquetaron las dos propuestas en sintaxis nativa de WhatsApp (`*negrita*`, `_cursiva_`, viñetas con emojis y saltos de línea optimizados para copiado directo) para su difusión inmediata en canales y grupos de directores y supervisores.
- **Archivo de Respaldo:** `scratch/mensajes_whatsapp_cierre_rac.txt`.

### Presentación de Comunicados en Bloques de Copiado Rápido
- **Fecha:** 2026-11-13 ~16:20 (Hora Local Venezuela).
- **Acción:** A solicitud expresa del usuario para facilitar la operatividad y permitir el uso del botón nativo de copiado rápido con un solo clic en la interfaz del chat, se encasillaron ambos mensajes de WhatsApp en bloques de texto dedicados.

### Análisis y Documentación de los Niveles de Acceso (Modo Coacción) en Despliegue
- **Fecha:** 2026-11-13 ~18:18 (Hora Local Venezuela).
- **Concepto Arquitectónico:** El "Modo Coacción" (`modo_operacion` en `configuracion/despliegue`) es el mecanismo de seguridad y gobierno de datos del SGH mediante el cual el superadministrador restringe y canaliza dinámicamente las acciones permitidas a los directores (`plaadmin`) a través de inyecciones CSS (`#style-coaccion`) e inhabilitación estricta de eventos en el DOM.
- **Opciones Documentadas:**
  1. `TOTAL`: Acceso pleno a matrícula y personal.
  2. `SOLO_MATRICULA`: Oculta y bloquea toda la gestión de personal, limitando al director a secciones y estudiantes.
  3. `SOLO_AGREGAR_PERSONAL`: Bloquea matrícula y anula editar/eliminar en personal existente; solo permite registrar nuevos ingresos.
  4. `SOLO_EDITAR_PERSONAL`: Bloquea matrícula y la creación de personal nuevo desde cero; solo permite actualizar los 61 campos de funcionarios ya existentes (modo empleado en la auditoría RAC).
  5. `SOLO_EDITAR_PERSONAL_Y_MATRICULA`: Coacción secuencial por etapas (Paso 1: Matrícula obligatoria -> Paso 2: Personal).
  6. `PERSONAL_COMPLETO`: Bloquea matrícula y abre con libertad total el módulo de personal (alta y edición), ideal para la próxima Jornada de Registros.

### Diagnóstico Técnico: Visibilidad de Nuevo Personal en Modo Personal Completo
- **Fecha:** 2026-11-13 ~18:31 (Hora Local Venezuela).
- **Problema Reportado:** Al probar el plantel `DEMO140000` bajo `PERSONAL_COMPLETO`, la matrícula se bloquea correctamente y los botones de editar/eliminar están activos, pero no se visualiza el botón para dar de alta nuevo personal.
- **Causa Raíz Identificada:**
  1. Durante la implementación del "Blindaje Anti-Colados" (v2.29.0) para la auditoría del RAC, se retiró el botón visible de "+ Nuevo Personal" de la barra de herramientas de la tabla de personal para evitar que los directores registraran personal fuera de nómina, dejando únicamente el botón de "📥 Incorporar Traslado" y la edición de filas existentes.
  2. En `personalWizard.js` (línea 1552), existe una regla estricta que bloquea a los directores (`plaadmin`) si intentan guardar un registro que no provenga de edición o traslado.
  3. Falta conectar la presencia reactiva del botón `btn-nuevo-personal` y la excepción de guardado cuando el modo de coacción sea `PERSONAL_COMPLETO` o `SOLO_AGREGAR_PERSONAL`.

---

### Hito: Homologación Integral y Reactiva de los 6 Modos de Coacción en Despliegue (v2.37.2)
- **Fecha:** 2026-11-13 ~18:50 (Hora Local Venezuela).
- **Módulo:** Panel de Despliegue / Modo Coacción / personalWizard / main / Control de Acceso Directores (plaadmin).
- **Objetivo:** Garantizar que todas las 6 opciones del selector "Nivel de Acceso Concedido en este Despliegue (Modo Coacción)" operen de forma estricta, integral y autónoma, reflejando reactivamente la visibilidad de herramientas, formularios y validaciones de seguridad:
  1. `TOTAL`: Matrícula editable (botón guardar activo, banners paso 1 apagados). Nómina de personal visible, botones Editar y Eliminar habilitados. Botón reactivo "➕ Nuevo Personal" activo para registrar funcionarios libres, formulario en blanco funcional y guardado autorizado para plaadmin. Botón de traslados activo.
  2. `SOLO_MATRICULA`: Matrícula editable y guardable. Todo el módulo de personal (tabla, formulario, botón nuevo personal y traslados) oculto y bloqueado por CSS e intercepciones JS en funciones de guardado/edición/eliminación.
  3. `SOLO_AGREGAR_PERSONAL`: Matrícula bloqueada (inputs y planes disabled / pointer-events none, botón guardar oculto). Tabla de personal existente visible para consulta, pero botones Editar y Eliminar ocultos y bloqueados. Botón "➕ Nuevo Personal" visible y funcional para ingresar nuevos trabajadores autorizadamente.
  4. `SOLO_EDITAR_PERSONAL`: Matrícula bloqueada. Tabla de personal visible con botones Editar y Eliminar activos. Botón "➕ Nuevo Personal" oculto; formulario de personal solo se abre en modo edición/traslado. Guardado de nuevo personal directo bloqueado con alerta institucional.
  5. `SOLO_EDITAR_PERSONAL_Y_MATRICULA`: Modo secuencial. Si el plantel carece de matrícula (>0), exige Paso 1 obligatorio con banners de orientación y mantiene oculta la nómina. Al guardar matrícula o poseerla previamente, habilita la tabla de personal para editar y desincorporar, manteniendo oculto el botón de nuevo personal.
  6. `PERSONAL_COMPLETO`: Matrícula bloqueada e inerte. Tabla de personal visible automáticamente (incluso en planteles sin matrícula previa o en excepciones como DEMO140000). Botones Editar y Eliminar activos. Botón reactivo "➕ Nuevo Personal" presente y visible; formulario en blanco accesible con guardado autorizado para plaadmin.
- **Cambios Técnicos:**
  * `webapp/index.html`: Inyección del botón `#btn-nuevo-personal` en la barra de herramientas `.personal-toolbar` de `#seccion-personal-existente` y botón "Cancelar" en `#form-personal-inline`.
  * `webapp/src/personalWizard.js`: Implementación y exportación de `abrirFormularioNuevoPersonal()`, ajuste de `limpiarFormularioPersonal(scrollBackToTable)`, adición de validaciones por `modo_operacion` en `guardarEmpleado()`, `cargarEmpleadoEnFormulario()`, `mostrarModalEliminarPersonal()` y `abrirModalTraslado()`.
  * `webapp/src/main.js`: Actualización exhaustiva de las reglas CSS de `#style-coaccion`, inhabilitación DOM coordinada para campos de matrícula y selectores de planes de estudio, y normalización de la lógica de bifurcación de vistas para que `PERSONAL_COMPLETO`, `SOLO_AGREGAR_PERSONAL` y `TOTAL` carguen la nómina de inmediato.
  * `webapp/package.json`: Elevación de SemVer a `v2.37.2` y actualización de badges en `index.html`.
  * **Despliegue a Producción:** Compilación exitosa con Vite y publicación a Firebase Hosting (`https://sgh-merida.web.app`) mediante Firebase Tools. Reubicación prioritaria del botón "➕ Nuevo Personal" como primera acción en la barra de nómina.

---

### Hito: Captura Silenciosa en Planteles y Panel Centralizado de las 5 Alertas Rojas (v2.38.0 - v2.38.1)
- **Fecha:** 2026-11-15 ~09:41 (Hora Local Venezuela).
- **Módulo:** personalWizard / Auditor de Cédula / Escáner de Cierre de Jornada / Nómina y Gestión Humana.
- **Objetivo:** Reemplazar los bloqueos y advertencias visibles en los planteles por una arquitectura de Captura Silenciosa con validación de coherencia local y aviso discreto sin indicios del otro plantel, consolidando toda la auditoría normativa en un Escáner Centralizado exclusivo de Administración Estadal basado en las 5 Alertas Rojas acordadas con Gestión Humana (Marina Sulbarán) y Nómina (Darío Angulo).
- **Cambios Técnicos (v2.38.0):**
  * **Captura Silenciosa y Unificación de Carga Horaria (`webapp/src/personalWizard.js`):**
    - Eliminación de consultas cruzadas entre planteles, avisos visibles de pluriempleo y bloqueos de guardado por tope en otros planteles (`verificarTopeHorasDocente` y `guardarPersonalInline`).
    - Unificación del tope legal docente en `54 horas` semanales para todos los niveles y modalidades, validando únicamente la coherencia local (`horasAsignadas <= horasRecibo <= 54` Docente o `40` Administrativo/Obrero).
    - Homologación de horas nominales por defecto (`37.5` Administrativo, `40` Obrero); cuando atienden matrícula, sus horas de recibo se asignan funcionalmente como horas académicas con `horas-administrativas = 0` sin sobrescribirlas con `53.33`.
    - Exportación y normalización con acentos en `sonTurnosCoincidentes` (`MAÑANA`/`MANANA`, `TARDE`, `DOBLE TURNO`, `NOCTURN`, `SABATIN`).
  * **Motor Centralizado de las 5 Alertas Rojas y Escáner Estadal (`webapp/index.html`, `webapp/src/admin.js`):**
    - Selector de modo en `#admin-tab-auditor-cedula`: `Búsqueda Individual` (habilitada también para `munadmin`) vs `Escáner de Cierre de Jornada (5 Alertas Rojas)` (exclusivo para `superadmin`, `admin` y `zonadmin`).
    - Implementación y exportación de `evaluarAlertasRojasFuncionario(cedula, docs, resolverDatosPlantel)` evaluando por cédula:
      1. `ALERTA_1` (**Doble Destino Ilegal**): `>= 2` cargos con Administrativo u Obrero (Art. 148 CRBV) o `> 2` cargos fuera del fraccionado legal de Media/Adultos `<= 54h`.
      2. `ALERTA_2` (**Exceso Tope Docente > 54 hrs**): suma consolidada por cédula superior a `54h`.
      3. `ALERTA_3` (**Cabalgamiento de Turno**): colisión física de turnos entre planteles de una misma cédula mediante `sonTurnosCoincidentes`.
      4. `ALERTA_4` (**Incompatibilidad Dependencia Nacional**): docente en nómina Nacional combinando Básica (`INICIAL`/`PRIMARIA`) con Media/Adultos/Nocturno o doble Básica Nacional.
      5. `ALERTA_5` (**Docentes en Planta sin Cargo de Alto Nivel / Encargaduría**): registro único o múltiple docente adscrito a Planta/Zona Educativa/Sede Administrativa/CDCE (`es_planta`, `oficina`, `0012...`) sin cargo de Jefatura de División, Coordinador nominal, Director, Supervisor, Responsable, Encargaduría/Alto Nivel o código RAC `210LNR`.
    - Principio Zero-Cost Spark en el Escáner: reutilización de `window._cacheExportPersonal['TODOS']` y caché de planteles, agrupación estatal previa por cédula antes de filtrar por municipio, 6 tarjetas interactivas de filtro rápido, buscador instantáneo en memoria, botón **Auditar Frente a Frente**, botón de re-sincronización manual y exportación integral a Excel (`.xlsx`).
  * **Verificación:** Confirmación con los 3 registros en vivo de la cédula `12617597` (`ALERTA_1`, `ALERTA_2`, `ALERTA_3`, total `133.33h`) y pruebas de control para `ALERTA_4`, `ALERTA_5` y supuestos legales fraccionados.
- **Cambios Técnicos (v2.38.1):**
  * **Aviso Discreto Amarillo en Planteles (`webapp/src/personalWizard.js`):**
    - Implementación de `mostrarAlertaCedulaEnOtroPlantel()` y `verificarCedulaEnOtroPlantel(cedulaRaw, origen)` conectadas al campo `#wp-cedula` y a `guardarPersonalInline()`.
    - Si una cédula nueva figura en otra institución distinta al plantel actual, muestra un modal de alerta en color amarillo con el texto exacto *"La cédula está registrada en otro plantel. ¿Desea continuar?"* sin exponer ningún dato de plantel, municipio, cargo ni horas, acompañado de un botón verde **Aceptar** y un botón amarillo **Cancelar**.
  * **SemVer y Despliegue:** Incremento secuencial a `v2.38.0` y `v2.38.1` en `webapp/package.json` y `webapp/index.html`, compilación limpia con Vite y publicación en Firebase Hosting (`https://sgh-merida.web.app`).

---

### Hito: Limpieza Exhaustiva del Formulario Registro de Personal al Guardar (v2.38.2)
- **Fecha:** 2026-11-15 ~09:53 (Hora Local Venezuela).
- **Módulo:** personalWizard / Formulario Registro de Personal (`#form-personal-inline`).
- **Objetivo:** Garantizar que al guardar un registro desde `#btn-guardar-empleado-inline` se limpien absolutamente todos los 53 controles del formulario, evitando valores residuales de funcionarios anteriores.
- **Cambios Técnicos (`webapp/src/personalWizard.js`):**
  * Incorporación en `limpiarFormularioPersonal()` de los 5 campos faltantes (`wp-lugar-nacimiento`, `wp-estado-civil`, `wp-titular`, `wp-actividad-deportiva` y `wp-actividad-cultural`).
  * Ejecución de `form.reset()` y recorrido directo de todos los `input, select, textarea` dentro de `#form-personal-inline` para vaciar valores, restablecer `selectedIndex = 0`, borrar bordes rojos y reiniciar mensajes de validez.
  * Limpieza posterior a `toggleMatriculaUI()` de `wp-horas-recibo`, `wp-horas-academicas`, `wp-horas-administrativas`, `wp-horas-por-programar` y ocultamiento de `#wp-horas-academicas-help`.
  * **Verificación:** Prueba automatizada verificando el vaciado completo de los 53 controles de `#form-personal-inline`, compilación exitosa (`v2.38.2`) y publicación en Firebase Hosting (`https://sgh-merida.web.app`).

---

### Hito: Selector Obligatorio de Cargo / Nivel en Planta y Afinación de Alerta Roja N.º 5 (v2.38.3)
- **Fecha:** 2026-11-15 ~13:55 (Hora Local Venezuela).
- **Módulos:** Formulario de Personal Planta (`webapp/index.html`, `webapp/src/main.js`, `webapp/src/personalWizard.js`) y Motor de Auditoría / Escáner de Alertas (`webapp/src/admin.js`).
- **Contexto Analítico:** Cruzando `nomina_acualizada/RAC_zona.xlsx` (198 registros, 54 docentes en Planta) contra `nomina_acualizada/estructura/DATA_ESTRUCTURA_PLANTA_MERIDA.xlsx`, `estructura_cdce_zona.xlsx`, `DATA_ESTRUCTURA_MUNICIPAL.xlsx`, `estructura_cdce_municipal.xlsx`, `ESTRUCTURA_SUPERVISORES_CIRCUITOS.xlsx` y `DIRECTORES_PLANTELES.xlsx`, se confirmó que los directivos estadales (Directora, Asistente Ejecutivo, Jefes de División 210LNR y Coordinadores de Área 240LNR) conservan en su recibo de pago códigos RAC nominales de Docente de Aula.
- **Cambios Técnicos (v2.38.3):**
  * **Selector Obligatorio para Planta (`#container-cargo-planta` / `#wp-cargo-planta`):**
    - Ubicado en `webapp/index.html` inmediatamente después de `#wp-codigo-rac` y antes de `#wp-titular`, con los ítems `JEFE DE ZONA`, `JEFE DE DIVISION`, `COORDINADOR` (donde se clasifica también el cargo de Asistente Ejecutivo) y `OTROS`.
    - Visibilidad exclusiva para usuarios `plantadmin` y divisiones de Planta (`0012...` / `SEDE ADMINISTRATIVA`) controlada en `mostrarCandado` (`main.js`) y `actualizarVisibilidadCamposPlanta` (`personalWizard.js`).
    - Validación obligatoria en `validarFormularioPersonal()` exclusivamente cuando el formulario opera en contexto de Planta; reseteo limpio en `limpiarFormularioPersonal()` y persistencia en el campo `'cargo-planta'` de `cargos_personal`. Sin pre-carga masiva sobre expedientes previos de Firestore.
  * **Conexión con Alerta Roja N.º 5 y Reportes (`webapp/src/admin.js`, `webapp/src/personalWizard.js`):**
    - Actualización de `esCargoAutorizadoPlanta(cargoNorm, codRacNorm, cargoPlantaNorm)` y `evaluarAlertasRojasFuncionario`: autoriza `JEFE DE ZONA`, `JEFE DE DIVISION` y `COORDINADOR`; marca alerta con `OTROS`; y conserva evaluación de respaldo por código (`140LNR`, `210LNR`, `240LNR`) y denominación (`ASISTENTE EJECUTIVO`, Jefaturas, Coordinaciones, etc.) para expedientes aún sin clasificar.
    - Incorporación de insignia visual en tabla de Planta (`cargarPersonalExistente`), Auditor Individual, Escáner de Cierre de Jornada y columna `Cargo / Nivel en Planta` en las exportaciones Excel (`.xlsx`).
  * **Verificación:** Prueba de 6 escenarios normativos sobre `evaluarAlertasRojasFuncionario` (Coordinador, Jefe de División, Jefe de Zona, Otros, legado sin clasificar y Asistente Ejecutivo legado) con resultado 100% conforme. Sincronización de versión a `v2.38.3` en `package.json` e `index.html`, compilación limpia con Vite y despliegue completo en Firebase Hosting (`https://sgh-merida.web.app`).

---

### Hito: Selector Condicional de Estructura Municipal Exclusivo para `plaadmin` (v2.38.4)
- **Fecha:** 2026-11-15 ~14:50 (Hora Local Venezuela).
- **Módulos:** Formulario de Personal en Plantel (`webapp/index.html`, `webapp/src/main.js`, `webapp/src/personalWizard.js`) y Reportes / Auditoría (`webapp/src/admin.js`).
- **Objetivo:** Permitir a los directores de plantel (`plaadmin`) identificar de forma estandarizada al personal adscrito que forma parte de la Estructura Municipal (CDCE Municipal, Supervisión Circuital o Dirección de Plantel) para habilitar futuras consultas globales o filtradas por cargo específico.
- **Cambios Técnicos (v2.38.4):**
  * **Interfaz Condicional en Plantel (`webapp/index.html`):**
    - Inserción de `#container-estructura-municipal` (`#wp-pertenece-estructura-municipal`: `NO` / `SI`) y `#container-cargo-estructura-municipal` (`#wp-cargo-estructura-municipal`) inmediatamente después de `#container-cargo-planta` / **Código RAC** y antes de `#wp-titular`.
    - Lista cerrada de 7 opciones oficiales en `#wp-cargo-estructura-municipal`: `COORDINADOR DE AREA MUNICIPAL`, `RESPONSABLE MUNICIPAL DEL PROCESO DE LA DIRECCIÓN DE SUPERVISIÓN Y ACOMPAÑAMIENTO DE LAS POLITICAS EDUCATIVAS`, `RESPONSABLE MUNICIPAL DE INVESTIGACIÓN Y FORMACIÓN DOCENTE Y CALIDAD EDUCATIVA`, `RESPONSABLE MUNICIPAL DE DESARROLLO Y PROTECCIÓN ESTUDIANTIL Y COMUNIDADES EDUCATIVAS`, `RESPONSABLE MUNICIPAL DE GESTIÓN HUMANA`, `SUPERVISOR DE CIRCUITO` y `DIRECTOR(A) DE PLANTEL`.
  * **Control Estricto de Visibilidad y Flujo (`webapp/src/main.js`, `webapp/src/personalWizard.js`):**
    - Regla estricta en `onEstructuraMunicipalChangeUI()`, `actualizarVisibilidadCamposPlanta(data)` y `validarFormularioPersonal()`: ambos selectores se muestran y validan exclusivamente cuando el usuario autenticado posee rol `plaadmin` y el formulario no corresponde a Planta (`plantadmin` / `0012...` / `SEDE ADMINISTRATIVA`), manteniéndose ocultos en `mostrarCandado()` (`main.js`) y para cualquier otro rol.
    - Cuando se selecciona `NO`, el formulario continúa normalmente sin desplegar campos extra ni exigir selección adicional; al seleccionar `SI`, el selector `#wp-cargo-estructura-municipal` pasa a ser obligatorio.
    - Reseteo limpio en `limpiarFormularioPersonal()`, recarga fiel al editar en `cargarEmpleadoEnFormulario()`, guardado en los campos `'pertenece-estructura-municipal'` y `'cargo-estructura-municipal'` de `cargos_personal`, etiqueta visual `🏛️` en la tabla del plantel (`cargarPersonalExistente`) y exportación en Excel (`exportarNominaExcel`).
  * **Integración en Consultas y Reportes (`webapp/src/admin.js`):**
    - Lectura de `cargoEstructuraMunicipal` en `evaluarAlertasRojasFuncionario()`, visualización en Auditor Individual (`renderResultadosAuditoria`) y tabla del Escáner (`renderTablaEscaner`), y adición de columnas en descargas `.xlsx` (`ejecutarExportacionNominaExcel` y `exportarAlertasExcel`).
  * **Verificación:** Compilación limpia con Vite, verificación funcional progresiva en Firebase Hosting (`https://sgh-merida.web.app`), sincronización de versión a `v2.38.4` en `package.json` e `index.html`, actualización de documentación institucional y respaldo en GitHub (`main`).

---

### Hito: Rediseño Visual del Panel Administrativo — Migración del Menú Lateral a la Pizarra y Gestor de BD en Tarjetas (v2.38.5)
- **Fecha:** 2026-11-15 ~16:30 (Hora Local Venezuela).
- **Módulos:** Panel Administrativo (`webapp/index.html`, `webapp/src/admin.js`).
- **Objetivo:** Simplificar la experiencia de navegación administrativa eliminando el menú lateral oculto (hamburguesa/sidebar) y centralizando todos los módulos en tarjetas interactivas dentro de la Pizarra principal, con retorno directo desde el logotipo superior y distribución modular del Gestor de Base de Datos.
- **Cambios Técnicos (v2.38.5):**
  * **Migración del Encabezado y Pizarra en Dos Bloques (`webapp/index.html`, `webapp/src/admin.js`):**
    - Conversión del bloque izquierdo del encabezado (`#btn-header-pizarra`, con logotipo y título **SGH Panel**) en disparador hacia `#admin-tab-estadisticas`.
    - Asignación de navegación directa a tarjetas existentes en `.stats-grid`: `#card-pizarra-usuarios` (`admin-tab-validacion`) y `#card-pizarra-planteles` (`admin-tab-planteles` con invocación a `loadPlanteles()`).
    - Creación de nuevas tarjetas interactivas en `.stats-grid`: `#card-pizarra-auditor-cedula` (`admin-tab-auditor-cedula` con foco automático en `#inp-auditor-cedula`), `#card-pizarra-despliegue` (`admin-tab-despliegue` con `loadConfig()` y validación de permiso `despliegue`), `#card-pizarra-bd` (`admin-tab-bd`) y `#card-pizarra-aspiradora` (`admin-tab-aspiradora` con control de permiso `despliegue`).
    - Separación estructural de las tarjetas de la Pizarra en dos contenedores `.stats-grid`: grupo superior de 4 métricas principales (**Usuarios del Sistema**, **Planteles del Municipio/Estado**, **Personal Registrado**, **Total Matrícula**) y grupo inferior separado por margen de `20px` con los 4 módulos administrativos (**Auditoría de Cédulas**, **Despliegue**, **Base de datos**, **Mantenimiento de base de datos**).
  * **Pantalla Dedicada Gestor de BD (`#admin-tab-bd`):**
    - Sustitución del antiguo acordeón lateral por la pestaña `#admin-tab-bd`, distribuida en 12 tarjetas `.bd-card-item` (descarga de Planteles, descarga de Nómina Municipal, Planes de Estudio y 9 catálogos de `dependencia`, `modalidades`, `niveles_educativos`, `municipios`, `situacion_laboral`, `instruccion`, `tipo_vivienda`, `condicion_vivienda`, `estado_civil`).
    - Actualización de `configurarInterfazPorRol()` en `admin.js` para evaluar la visibilidad individual de cada `.bd-card-item` dentro de `#admin-tab-bd` y controlar la visibilidad de `#card-pizarra-bd` mediante `algunSubItemVisible`.
    - Adición de botones de retorno `.btn-volver-gestor-bd` en `#admin-tab-listas` y `#admin-tab-planes`.
  * **Apilamiento Vertical de Estadísticas Extendidas (`#extended-stats-container`):**
    - Cambio de `grid-template-columns` de `repeat(auto-fit, minmax(300px, 1fr))` a `1fr` en ambas filas de `#extended-stats-container` para apilar verticalmente **Discriminación de Personal**, **Estatus de Matrícula**, **Situación Laboral** y **Personal por Jubilarse**.
  * **Retiro Definitivo del Menú Lateral (`webapp/index.html`):**
    - Tras vaciar todos los botones de navegación, eliminación de `#btn-hamburger` en `#admin-header-left`, `<aside id="admin-sidebar">` (junto con su `<nav>` y `#btn-sidebar-logout`), y `#admin-sidebar-overlay`, manteniendo el botón **Salir** (`#btn-logout-admin`) fijo en el encabezado global.
  * **Verificación:** Compilación limpia de producción con Vite (`v2.38.5`), publicación en Firebase Hosting (`https://sgh-merida.web.app`), actualización documental en `versiones.md`, `bitacora.md` y `conversaciones.md`, y respaldo en GitHub (`main`).

---

### Hito: Desacople Modular de la Pizarra y Nuevas Pantallas de Discriminación de Personal y Estatus de Matrícula (v2.38.6)
- **Fecha:** 2026-11-15 ~17:15 (Hora Local Venezuela).
- **Módulos:** Panel Administrativo (`webapp/index.html`, `webapp/src/admin.js`, `webapp/public/resumen_estadisticas.json`, `scripts/actualizar_resumen_local.mjs`).
- **Objetivo:** Desacoplar las secciones densas de información de la Pizarra administrativa para optimizar el rendimiento visual y la experiencia de usuario, trasladando Discriminación de Personal y Estatus de Matrícula a pantallas independientes invocadas mediante sus tarjetas interactivas respectivas.
- **Cambios Técnicos (v2.38.6):**
  * **Discriminación de Personal por 6 Dependencias Oficiales (`webapp/public/resumen_estadisticas.json`, `scripts/actualizar_resumen_local.mjs`, `webapp/src/admin.js`):**
    - Se incorporó la estructura `porDependencia` para las 6 dependencias del estado: `NACIONAL`, `ESTADAL`, `MUNICIPAL`, `AUTONOMA`, `SUBVENCIONADA` y `PRIVADA`.
    - Cada categoría desglosa el total global y los subtotales de `docentes`, `administrativos` y `obreros`.
    - En `loadEstadisticas()` se implementó un escudo Zero-Cost: si el documento en Firestore carece del campo, se fusiona transparentemente en el cliente desde el archivo estático local sin consumir cuotas de lectura de la base de datos.
  * **Pantalla Dedicada para Discriminación de Personal (`#admin-tab-discriminacion-personal`):**
    - Se extrajo el panel de Discriminación de Personal fuera de `#extended-stats-container` en `#admin-tab-estadisticas`.
    - Se creó la pestaña `#admin-tab-discriminacion-personal` con encabezado, subtítulo dinámico `#admin-disc-personal-desc` y panel espacioso con los contadores de Docentes, Administrativos, Obreros y las tarjetas de las 6 dependencias.
    - Se vinculó la tarjeta `#card-pizarra-personal` (Personal Registrado) en la Pizarra con un listener de navegación directa que activa la pestaña y realiza scroll superior suave.
  * **Pantalla Dedicada para Estatus de Matrícula (`#admin-tab-estatus-matricula`):**
    - Se extrajo el panel de Estatus de Matrícula fuera de `#extended-stats-container`.
    - Se creó la pestaña `#admin-tab-estatus-matricula` con encabezado, botón de sincronización `#btn-sync-matricula-mun`, subtítulo dinámico `#admin-estatus-matricula-desc`, tarjetas de Planteles Cargados y Pendientes, y el listado de seguimiento con mayor altura (`max-height: 480px`).
    - Se vinculó la tarjeta `#card-pizarra-matricula` (Total Matrícula) en la Pizarra con un listener de navegación directa hacia `#admin-tab-estatus-matricula`.
  * **Subtítulos Dinámicos y Navegación Circular:**
    - Los subtítulos de ambas pantallas (`#admin-disc-personal-desc` y `#admin-estatus-matricula-desc`) se actualizan automáticamente en tiempo real según el filtro activo (Consolidado Estadal vs Municipio seleccionado).
    - El retorno a la Pizarra se realiza instantáneamente desde cualquier pantalla pulsando el logotipo **SGH Panel** en el encabezado.
  * **Verificación:** Compilación limpia de producción con Vite (`v2.38.6`), publicación en Firebase Hosting (`https://sgh-merida.web.app`), actualización documental en `versiones.md`, `bitacora.md` y `conversaciones.md`, y respaldo en GitHub (`main`).

---

### Hito: Corte Oficial Cloud Firestore (17 de Noviembre), Transmisión a Google Sheets y Blindaje Zero-Cost en Producción (v2.38.7)
- **Fecha:** 2026-11-17 ~18:10 (Hora Local Venezuela).
- **Módulos:** Base de Datos Cloud Firestore, Google Sheets (`rac_actualizado`), Pizarra Administrativa (`webapp/src/admin.js`), Compilación Estadística (`webapp/public/resumen_estadisticas.json`, `scripts/compilar_resumen.mjs`, `scripts/sincronizar_corte_google_sheets.mjs`).
- **Objetivo:** Ejecutar la descarga integral del 100% de la base de datos Firestore sin omisiones, realizar auditoría exhaustiva de claves físicas y canónicas, exportar los libros maestros Excel (`corte_noviembre_17.xlsx` y `corte_noviembre_17_consolidado.xlsx`), poblar las pestañas `PERSONAL` y `PLANTELES` en Google Sheets respetando el desglose de matrícula escolar, corregir la prioridad de lectura en la Pizarra y desplegar a producción bajo costo $0.00 USD.
- **Cambios Técnicos (v2.38.7):**
  * **Descarga y Auditoría del 100% de Firestore (`scratch/corte_oficial_firestore_*.json`, `scratch/auditoria_100_firestore.json`):**
    - Extracción íntegra de 27,501 registros de cargos y 1,185 planteles del estado Mérida.
    - Detección de 25,798 personas únicas (cédulas) y 1,694 trabajadores con pluricargos (2 o 3 cargos simultáneos).
    - Mapeo de 197 claves físicas en personal y 50 en planteles, consolidando las matrices de planes de estudio y normalizando discrepancias diacríticas.
  * **Generación de Libros Excel Institucionales (`nomina_acualizada/`):**
    - `corte_noviembre_17.xlsx` (203.39 MB, 27,501 filas x 197 columnas en PERSONAL y 1,185 filas x 50 columnas en PLANTELES).
    - `corte_noviembre_17_consolidado.xlsx` (77.47 MB, 27,501 filas x 59 columnas canónicas en PERSONAL_CONSOLIDADO y 1,185 filas x 26 columnas en PLANTELES_CONSOLIDADO).
    - Preservación explícita de `matricula_total`, `matricula_masculino`, `matricula_femenino` y `matricula_desglosada_json` (árbol completo de secciones A, B, U, grados y planes 20000, 21000).
  * **Transmisión Masiva a Google Sheets (`rac_actualizado`, ID: `1xRXGCx-oZiiFQqZB0K6VQZTYoU2bZVH-Y5yuTAPKKgU`):**
    - Redimensionamiento preventivo de la cuadrícula mediante `batchUpdate` a 45,000 filas en `PERSONAL` y 7,000 en `PLANTELES`.
    - Carga por lotes de 27,501 filas en `PERSONAL` (columnas A a BG) y 1,185 filas en `PLANTELES` (columnas A a AI).
  * **Corrección de Prioridad Zero-Cost en la Pizarra (`webapp/src/admin.js`):**
    - Se refactorizó el bloque de carga de estadísticas para consultar de forma inmediata el archivo compilado `resumen_estadisticas.json?v=` (0 lecturas a Firestore).
    - Se incorporó comparación cronológica (`fechaLocal > fechaCloud`) para evitar que documentos obsoletos de Firestore o de la caché IndexedDB sobrescriban las cifras oficiales de la entrega.
  * **Despliegue a Producción:**
    - Compilación exitosa con Vite y publicación a Firebase Hosting (`https://sgh-merida.web.app`) con las cifras oficiales activas: 27,501 de personal registrado, 133,639 de matrícula escolar y 1,185 planteles validados.
  * **Verificación:** Aprobación explícita de satisfacción del usuario, actualización de SemVer a `v2.38.7` en `package.json` e `index.html`, registro en `versiones.md`, `bitacora.md` y `conversaciones.md`, y sincronización con GitHub (`main`).

---

### Hito: Saneamiento Institucional del Plantel OD03621407, Normalización Inmediata en Caché y Visualización de Epónimos (v2.38.8)
- **Fecha:** 2026-11-17 ~20:55 (Hora Local Venezuela).
- **Módulos:** Base de Datos Cloud Firestore, Google Sheets (`rac_actualizado`), Módulo de Planteles (`webapp/src/admin.js`), Interfaz Global (`webapp/index.html`, `webapp/package.json`).
- **Objetivo:** Resolver de forma definitiva la visualización del plantel `OD03621407` (Escuela Estadal El Rincón / Ricardo Ramírez Moreno, Municipio Caracciolo Parra Olmedo, Parroquia Tucaní) reportado con epónimo "SIN NOMBRE" y valores "N/A" en municipio, parroquia y nivel, ejecutando el saneamiento integral en Firestore, Google Sheets y blindando el motor de renderizado y caché de sesión en el cliente bajo arquitectura Zero-Cost ($0.00 USD).
- **Cambios Técnicos (v2.38.8):**
  * **Saneamiento Transaccional en Cloud Firestore (`scripts/sanear_plantel_od03621407.mjs`):**
    - Se constató que el documento `planteles/OD03621407` existía históricamente como un cascarón incompleto.
    - Se ejecutó actualización vía REST API inyectando el perfil institucional completo: `nombre-plantel: { nominal: "ESCUELA ESTADAL EL RINCON", nuevo-eponimo: "RICARDO RAMIREZ MORENO" }`, `nuevo_eponimo: "RICARDO RAMIREZ MORENO"`, `denominacion: "ESCUELA"`, `dependencia: "ESTADAL"`, `codigos: { plantel: "OD03621407", dependencia: ["E"] }`, `municipio: "CARACCIOLO PARRA"`, `parroquia: "TUCANI"`, `planes-estudio: ["20000", "21000"]`, y `datos_completados: true`, obteniendo respuesta exitosa HTTP 200.
  * **Saneamiento en Google Sheets (`rac_actualizado`, ID: `1xRXGCx-oZiiFQqZB0K6VQZTYoU2bZVH-Y5yuTAPKKgU`):**
    - Se actualizó la fila 285 de la pestaña `PLANTELES` mediante la API de Google Sheets v4, alineando exactamente los campos institucionales canónicos para asegurar total coherencia entre la nube y la hoja maestra.
    - Se actualizó el archivo de respaldo local `scratch/corte_oficial_firestore_planteles.json`.
  * **Blindaje de Normalización Inmediata y Resiliencia de Caché (`webapp/src/admin.js`):**
    - Se amplió el catálogo `CORRECCIONES_EPONIMOS_EXCEL` incorporando la entrada de `OD03621407` con sus atributos institucionales completos.
    - Se implementó la función exportada `normalizarPlantelConCorrecciones(p)` que enriquece de inmediato cualquier plantel cuyo identificador coincida con el catálogo, evitando que fallas históricas de carga o registros incompletos degraden la interfaz.
    - Se conectó la normalización en los puntos neurálgicos: `obtenerPlantelesEstadalCache()`, `obtenerPlantelesMunCache()`, el inicio de `renderPlantelesList()`, y `abrirFichaAuditoria()`.
    - Se ajustó la celda CÓDIGO DEA en la tabla de planteles para evaluar en cascada `${p.codigos?.plantel || p.codigoDEA || p.codigo_plantel || p.id || 'N/A'}`.
  * **Manejo de Caché de Sesión Zero-Cost:**
    - Se documentó e instruyó el uso del botón `[🔄 Sincronizar]` (`#btn-refrescar-planteles`), el cual purga selectivamente la memoria temporal de sesión (`sessionStorage.removeItem('sgh_cache_planteles_ESTADAL')`) y realiza una recarga fresca desde Firestore cuando el usuario lo requiere.
  * **Despliegue a Producción:**
    - Compilación limpia con Vite (`v2.38.8`) y despliegue a Firebase Hosting (`https://sgh-merida.web.app`).
  * **Verificación:** Aprobación explícita de satisfacción del usuario ("Sí satisfactorio"), actualización de versión a `v2.38.8` en `package.json` e `index.html`, registro en `versiones.md`, `bitacora.md` y `conversaciones.md`, y sincronización con GitHub (`main`).

---

### Hito: Rediseño a Tarjetas de Planteles y Restricción Exclusiva a Superadmin en Mantenimiento y Corte Oficial (v2.38.9)
- **Fecha:** 2026-11-17 ~21:30 (Hora Local Venezuela).
- **Módulos:** Panel Administrativo (`webapp/index.html`, `webapp/styles.css`, `webapp/src/admin.js`, `webapp/package.json`).
- **Objetivo:** Transformar la experiencia visual del inventario de planteles migrando de la tabla rígida a una cuadrícula fluida de tarjetas interactivas (`.planteles-grid`, `.plantel-card-item`), con filtrado dinámico en cascada (Municipio, Parroquia, Buscador en memoria), y restringir el acceso y visibilidad de las tarjetas críticas "Mantenimiento de Base de Datos" y "Corte Oficial Google Sheets" exclusivamente al rol `superadmin`.
- **Cambios Técnicos (v2.38.9):**
  * **Cuadrícula y Tarjetas Modernas de Planteles (`webapp/index.html`, `webapp/styles.css`, `webapp/src/admin.js`):**
    - Se reemplazó el contenedor `<table>` por `<div id="grid-planteles" class="planteles-grid">`.
    - Cada ficha escolar renderiza de forma limpia y destacada: Código DEA en cápsula superior izquierda, dependencia y distintivo Demo, Nuevo Epónimo como encabezado principal en negrita, Nombre Nominal en subtítulo, ubicación geográfica estructurada (`📍 Municipio • Parroquia`) y Nivel educativo.
    - Se incorporaron en la base de la tarjeta los tres botones de acción requeridos con estilos ergonómicos: `📋 Ficha` (azul suave), `✏️ Editar` (ámbar suave) y `🗑️ Eliminar` (rojo suave con confirmación y depuración inmediata en memoria y caché de sesión).
  * **Filtrado Dinámico en Tiempo Real con Contador Superior:**
    - Se conectó el renderizado reactivo a los selectores de Municipio y Parroquia, así como al campo de búsqueda en vivo.
    - Se añadió el elemento `#contador-planteles-badge` que informa dinámicamente la cantidad de escuelas encontradas según la jurisdicción activa (ej. "🏫 48 planteles encontrados en Municipio CARACCIOLO PARRA (Parroquia TUCANI)").
  * **Blindaje de Seguridad y Control RBAC Exclusivo Superadmin (`webapp/src/admin.js`):**
    - En `configurarInterfazPorRol()`, se restringió la visibilidad de `#card-pizarra-corte-sheets` y `#card-pizarra-aspiradora` estrictamente a `isSuperAdmin` (`userData?.rol === 'superadmin' || userData?.rol === 'admin'`), ocultándolas por completo para `zonadmin` y coordinadores municipales.
    - En los controladores de navegación directa por clic y activación de pestañas (`#admin-tab-aspiradora` y `#modal-corte-google-sheets`), se incorporó la validación estricta de rol para rechazar cualquier intento de acceso no autorizado con notificación toast institucional.
  * **Despliegue a Producción:**
    - Compilación limpia con Vite (`v2.38.9`) y despliegue a Firebase Hosting (`https://sgh-merida.web.app`).
  * **Verificación:** Aprobación explícita de satisfacción del usuario, actualización de versión a `v2.38.9` en `package.json` e `index.html`, registro en `versiones.md`, `bitacora.md` y `conversaciones.md`, y sincronización con GitHub (`main`).

---

### Hito: Pizarras Especializadas para Planteles y Despacho (`plaadmin`/`plantadmin`), Subnav de Pestañas Global (`user-subnav-tabs`) y Blindaje Visual (v2.38.10)
- **Fecha:** 2026-11-19 ~06:45 (Hora Local Venezuela).
- **Módulos:** Arquitectura de Interfaz y Vistas (`webapp/index.html`, `webapp/styles.css`, `webapp/src/main.js`, `webapp/src/admin.js`, `webapp/src/personalWizard.js`, `webapp/package.json`).
- **Objetivo:** Dotar a los directores de planteles educativos (`plaadmin`) y directivos de sedes administrativas / despacho central (`plantadmin`) de tableros analíticos especializados (Pizarra Escolar y Pizarra de Despacho) con tarjetas KPI y acciones rápidas, incorporar la barra superior de pestañas interactivas tipo pastilla (`.user-subnav-tabs`) tanto en las pantallas de usuario como transversalmente en el Panel Administrativo (`superadmin`, `zonadmin`, `munadmin`), implementar el desglose interactivo de Situación Laboral y corregir el centrado horizontal en el formulario de matrícula institucional.
- **Cambios Técnicos (v2.38.10):**
  * **Pizarra Escolar y Pizarra de Despacho (`webapp/index.html`, `webapp/src/main.js`):**
    - Se diseñó `#pizarra-escolar-content` para planteles con Hero Card institucional, 4 tarjetas de indicadores clave (Personal Registrado con desglose de Docentes/Administrativos/Obreros, Matrícula Estadal con discriminación por sexo, Estatus de Matrícula y Secciones/Aulas activas) y 4 tarjetas de acceso rápido (Nómina de Personal, Carga de Matrícula, Descargar Excel y Ficha Institucional).
    - Se diseñó `#pizarra-despacho-content` para despachos centrales con Hero Card institucional, 4 tarjetas KPI (Personal del Despacho, Cargos de Alto Nivel con acento en morado, Personal de Apoyo y Situación Laboral con porcentaje de servicio) y 3 tarjetas de acceso rápido (Nómina del Despacho, Registrar Funcionario y Descargar Excel).
    - Función reactiva `window.actualizarMetricasPizarraUsuario()` que computa en memoria las estadísticas en tiempo real sin lecturas adicionales a Firestore (Zero-Cost).
  * **Subnav de Pestañas Interactivas (`.user-subnav-tabs`, `.user-subnav-btn`, `styles.css`):**
    - Componente de pestañas con fondo translúcido (`backdrop-filter: blur(8px)`), bordes redondeados y estilo pastilla moderno activo en azul institucional.
    - Barra `#subnav-usuario-container` para directores y despachos con botón ergonómico de retorno `[⬅️ Volver a mi Pizarra]`.
    - Barra `#subnav-admin-container` integrada en la parte superior del Panel Administrativo para `superadmin`, `zonadmin` y `munadmin`, permitiendo el salto directo con un solo clic entre Pizarra, Planteles, Personal, Matrícula, Usuarios, Auditor Cédula y Base de Datos, con sincronización bidireccional entre las tarjetas de la Pizarra y la barra superior mediante `actualizarAdminSubnavActivo()`.
  * **Distribución Interactiva de Situación Laboral y Detección de Alto Nivel (`webapp/src/personalWizard.js`, `webapp/src/main.js`):**
    - Inclusión del contenedor `#panel-situacion-laboral-personal` sobre la tabla de personal, renderizando el porcentaje global de activos y tarjetas interactivas por cada situación (Activo, Reposo, Permiso, Jubilado) que filtran la nómina al hacer clic.
    - Algoritmo de detección de Alto Nivel en `personalWizard.js` y `main.js` combinando código RAC (150LNR, 210LNR, 240LNR, 140LNR o series LNR), cargo de planta y cargos directivos (Director, Jefe, Coordinador, Supervisor, Responsable), mostrando el distintivo morado `ALTO NIVEL`.
    - Función `limpiarFiltrosPersonal()` y `verNominaCompleta()` que aseguran la restauración inmediata de todas las filas en la tabla al cambiar de pestaña.
  * **Corrección de Centrado Horizontal en Datos y Matrícula (`webapp/index.html`):**
    - Se asignaron márgenes laterales automáticos (`margin: 0 auto 40px;`) al contenedor principal `#card-plantel-form`, garantizando un centrado simétrico en monitores de alta resolución (1920x1080).
  * **Despliegue a Producción:**
    - Compilación limpia con Vite (`v2.38.10`) y despliegue exitoso a Firebase Hosting (`https://sgh-merida.web.app`).
  * **Verificación:** Aprobación explícita de satisfacción del usuario ("Sí satisfactorios"), incremento a versión `v2.38.10` en `package.json` e `index.html`, documentación en `versiones.md`, `bitacora.md` y `conversaciones.md`, y sincronización con GitHub (`main`).

















---

### Hito: Cargos y Códigos a Libre Albedrío en Dependencias No Nacionales, Menú Completo de 6 Dependencias y Corrección Crítica en Carga de Edición (v2.38.11)
- **Fecha:** 2026-11-20 ~15:30 (Hora Local Venezuela).
- **Módulos:** Formulario Asistente de Personal (`webapp/src/personalWizard.js`, `webapp/index.html`, `webapp/package.json`).
- **Objetivo:** Resolver el bloqueo que impedía a los directores de planteles estadales, municipales, autónomos, subvencionados y privados ingresar cargos y códigos de libre denominación; estandarizar el selector de dependencias a las 6 opciones del sistema educativo; preservar el catálogo reglamentado ministerial exclusivamente para la nómina nacional; y corregir la interrupción en `cargarEmpleadoEnFormulario` que omitía el despliegue de los campos a partir de Titular / Interino al editar personal no nacional.
- **Cambios Técnicos (v2.38.11):**
  * **Casillas Dinámicas a Texto Libre (Libre Albedrío) en `webapp/index.html` y `webapp/src/personalWizard.js`:**
    - Se incorporaron las entradas de texto libre `#wp-cargo-libre` y `#wp-codigo-rac-libre` en la interfaz, con transformación automática a mayúsculas (`text-transform: uppercase`).
    - En `initCascadaPersonal()` / `actualizarCascada()`, al seleccionar dependencias no nacionales (ESTADAL, MUNICIPAL, AUTÓNOMA, SUBVENCIONADA o PRIVADA), el selector rígido de cargos y códigos RAC se oculta y deshabilita, activando inmediatamente las casillas de texto libre donde el director puede escribir la denominación exacta del cargo institucional y el código interno de nómina sin restricciones ni bloqueos.
    - El contenedor `#container-rango-obrero` permanece oculto para dependencias no nacionales, preservando la escala obrera ministerial solo para la nómina nacional.
  * **Estandarización del Menú de Dependencias (`#wp-dependencia`):**
    - Se pobló el elemento de forma permanente con las 6 dependencias completas: NACIONAL, ESTADAL, MUNICIPAL, AUTÓNOMA, SUBVENCIONADA y PRIVADA, con soporte de normalización para variaciones de tildes o terminaciones.
  * **Preservación Exclusiva del Tabulador MPPE para Nómina NACIONAL:**
    - Para la dependencia NACIONAL se mantiene intacta la regla estricta: desglose por rango y oficio para OBREROS, y lista ministerial de cargos con vinculación automática de código RAC para DOCENTES y ADMINISTRATIVOS.
  * **Funciones Auxiliares de Extracción y Validación (`getCargoWizardValue`, `getCodigoCargoWizardValue`, `validarFormularioPersonal`, `recolectarDatosWizard`):**
    - `getCargoWizardValue()` y `getCodigoCargoWizardValue()` extraen reactivamente el valor correcto según la dependencia seleccionada (select oficial o input libre), exportadas e integradas a `window`.
    - En `validarFormularioPersonal()`, la validación de campo requerido para Cargo evalúa dinámicamente `#wp-cargo` para nacional o `#wp-cargo-libre` para no nacional, resaltando el borde en rojo y enfocando el elemento correspondiente.
    - En `recolectarDatosWizard()` y `guardarPersonalInline()`, el payload captura fielmente el cargo y código escritos por el usuario.
  * **Corrección Crítica en Modo Edición (`cargarEmpleadoEnFormulario`):**
    - Se eliminó la sentencia `return;` que interrumpía prematuramente la ejecución en dependencias no nacionales tras poblar los campos libres.
    - Se reestructuró el flujo para que, tras configurar la interfaz del cargo según la dependencia, el proceso continúe sin cortes y llene el 100% de los campos del formulario: `#wp-titular` (vía `setSelectSmart` y `setVal`), `#wp-fecha-ingreso`, antigüedad, turnos, bloque pedagógico y horas, situación laboral, bienestar social y punto y círculo.
  * **Verificación:** Pruebas automatizadas E2E en local mediante Chromium headless validando creación y edición completa en dependencias nacionales y no nacionales; aprobación explícita de satisfacción del usuario ("Sí, Los resultados Son satisfactorios"), incremento SemVer a `v2.38.11`, compilación en Vite, despliegue a Firebase Hosting y sincronización en GitHub.


---

### Hito: Corrección en Conteo Discriminado de Matrícula por Género en Pizarra Escolar y Soporte Robusto para Media Técnica (v2.38.12)
- **Fecha:** 2026-11-20 ~16:35 (Hora Local Venezuela).
- **Módulos:** Pizarra Institucional y Métricas de Plantel (`webapp/src/main.js`, `webapp/index.html`, `webapp/package.json`).
- **Objetivo:** Subsanar la discrepancia detectada en la tarjeta de matrícula escolar (`#card-pizarra-pla-matricula`) en instituciones de Media Técnica (caso ETA Mucuchachí, DEA T0714D1405), donde el indicador numérico central reflejaba fielmente el total consolidado (81 estudiantes) pero la leyenda descriptiva inferior duplicaba las cifras mostrando `♂ 90 Varones | ♀ 72 Hembras` (162 estudiantes en total).
- **Cambios Técnicos (v2.38.12):**
  * **Prioridad a Totales Canónicos Consolidados (`actualizarMetricasPizarraUsuario` en `webapp/src/main.js`):**
    - Se configuró la lectura prioritaria directa de los atributos canónicos `total-gen-mas` y `total-gen-fem` desde el objeto `matricula`, o en su defecto `matricula-mas` / `matricula-fem` / `masculino` / `femenino` del expediente del plantel. Al estar previamente consolidados en el guardado de la matrícula, se evita cualquier discrepancia de cálculo dinámico.
  * **Depuración de la Rutina Recursiva `sumarSexos`:**
    - Se identificó la causa raíz: la función anterior sólo excluía la clave `total-gen` al descender por el árbol del objeto `matricula`. En escuelas de Media Técnica, la rutina sumaba las aulas reales (`media-tecnica`) y posteriormente descendía al nodo de consolidación `total-gen-med` (que contenía `{ mas: 45, fem: 36, total: 81 }`), sumando nuevamente los valores y duplicando el resultado a 90 y 72.
    - Se refactorizó la función para filtrar y omitir todo contenedor o subclave que contenga `total`, `resumen`, `general`, `vacante` o prefijos `vac_`, asegurando que una vez detectado un nodo hoja con valores de sexo se contabilicen una sola vez y no se vuelva a descender.
  * **Fallback para Conteo de Secciones en Media General y Media Técnica:**
    - Se añadió soporte en la estimación de secciones/aulas para recorrer las menciones y años dentro de `mat.media` en caso de que la estructura `secciones-planes` no esté definida, reflejando fielmente las aulas activas de planteles técnicos.
  * **Verificación y Pruebas:**
    - Pruebas automatizadas en navegador headless Chromium comprobando tanto el caso con totales consolidados directos como el caso con recorrido de nodos hoja, arrojando con exactitud 81 estudiantes con 45 varones y 36 hembras.
    - Confirmación explícita de satisfacción del usuario ("Sí son satisfactorios"). Incremento de versión física a `v2.38.12`, compilación de producción con Vite y despliegue a Firebase Hosting.


---

### Hito: Corrección y Blindaje de Secciones/Aulas y Matrícula en Pizarra Escolar, y Desacoplamiento de Pestañas en Expediente de Auditoría Rápida (v2.38.13)
- **Fecha:** 2026-11-23 ~14:40 (Hora Local Venezuela).
- **Módulos:** Pizarra Institucional de Plantel, Validación de Formularios de Matrícula y Expediente de Auditoría Rápida (`webapp/src/main.js`, `webapp/src/admin.js`, `webapp/index.html`, `webapp/styles.css`, `webapp/package.json`).
- **Objetivo:** 
  1. Subsanar la inconsistencia en el indicador de Secciones / Aulas en planteles educativos (caso Juan Bautista Arismendi, DEA OD01221420), donde el contador arrojaba 214 aulas activas debido a la captura errónea de matrícula en campos de secciones y caracteres ASCII dispersos en la estructura `secciones-planes`.
  2. Unificar el cómputo de la matrícula escolar para totalizar de forma precisa todos los niveles activos (Maternal, Preescolar, Primaria y Media), corrigiendo la omisión de Inicial en planteles con cabeceras históricas no consolidadas.
  3. Renombrar el título de la tarjeta en la Pizarra de escuela a "Matrícula Estudiantil" en lugar de "Matrícula Estadal".
  4. Resolver el fallo de respuesta en las pestañas del modal de Expediente de Auditoría Rápida (donde al tocar "Matrícula y Secciones" o "Nómina de Personal" el contenido inferior permanecía congelado en "Ficha Institucional"), causado por duplicidad de identificadores DOM con la barra de subnavegación del panel.
- **Cambios Técnicos (v2.38.13):**
  * **Cómputo Canónico de Aulas en `actualizarMetricasPizarraUsuario` (`webapp/src/main.js`):**
    - Se priorizó el escaneo directo de las secciones reales configuradas en `matricula.basica` (`20000` y `21000`), `matricula.modalidades` y `matricula.media`, filtrando únicamente claves de un solo carácter alfabético válido. Para la escuela Juan Bautista Arismendi, el cálculo establece exactamente 21 aulas (3 de Maternal y 18 de Primaria).
    - En la lógica de respaldo sobre `secciones-planes`, se implementaron topes de cordura (`Math.min(val, 15)`) y filtros regex (`/^[A-Z]$/i` o `U`), protegiendo la métrica contra valores anómalos o registros corruptos.
  * **Blindaje en Formularios de Matrícula (`_renderCajasInicial`, `_renderCajasPrimaria` y guardado):**
    - Se limitó el renderizado dinámico a un máximo de 10 secciones por nivel/grado, y se acotó la función generadora `_letraGrupo` para no desbordar el rango A-Z.
    - En el guardado a Firestore, se agregó validación estricta para descartar cualquier identificador de sección que no sea letra mayúscula o grupo único.
  * **Desacoplamiento de Identificadores y Navegación Reactiva en Modal de Auditoría Rápida (`webapp/index.html`, `webapp/src/admin.js`, `webapp/styles.css`):**
    - Se renombraron los botones del modal a `ficha-tab-btn-institucional`, `ficha-tab-btn-matricula` y `ficha-tab-btn-personal`, eliminando la colisión con los botones `tab-btn-matricula` y `tab-btn-personal` de la vista de usuario.
    - Se expuso la función `window.activarPestanaFicha` de forma global con directivas `onclick` inline en el HTML y listeners de respaldo en `setupFichaEventListeners`.
    - Se añadieron estilos CSS corporativos para `.tab-ficha-btn` y su estado `.active` en `webapp/styles.css`.
  * **Verificación y Pruebas:**
    - Pruebas automatizadas E2E mediante Playwright headless y servidor HTTP local verificando el cambio reactivo de pestañas (`s1: mat block, s2: per block, s3: inst block`) con alternancia visual de clases activas.
    - Saneamiento transaccional de `planteles/OD01221420` en Firestore regularizando sus 21 aulas y sus 496 estudiantes consolidados.
    - Aprobación explícita de satisfacción del usuario ("Perfecto. resultados satisfactorios"). Incremento de versión física a `v2.38.13`, compilación con Vite y preparación para despliegue.


---

### Hito: Botón Dinámico de Borrado Rápido en Buscador de Planteles (v2.38.14)
- **Fecha:** 2026-11-23 ~15:10 (Hora Local Venezuela).
- **Módulos:** Panel Administrativo - Pestaña de Planteles (`webapp/src/admin.js`, `webapp/index.html`, `webapp/package.json`).
- **Objetivo:** 
  1. Incorporar el botón circular de limpieza rápida (✕) en el campo de búsqueda de planteles (`inp-buscar-plantel`), equiparando su ergonomía y diseño visual con el buscador de usuarios del sistema (`btn-limpiar-buscar-usuario`).
  2. Ofrecer reactividad instantánea para limpiar el texto de búsqueda, restablecer el foco y repoblar de inmediato el listado de planteles correspondiente a la jurisdicción o filtros seleccionados.
- **Cambios Técnicos (v2.38.14):**
  * **Estructura HTML en `webapp/index.html`:**
    - Se envolvió el campo `inp-buscar-plantel` dentro de un contenedor relativo con dimensiones responsivas (`flex: 1; min-width: 200px; max-width: 280px;`).
    - Se inyectó el elemento `<button type="button" id="btn-limpiar-buscar-plantel" title="Limpiar búsqueda">✕</button>` posicionado absolutamente a la derecha con estilos circulares idénticos al buscador de usuarios.
    - Se ajustó el padding derecho del input a 36px para evitar superposición entre el texto ingresado y el glifo de borrado.
  * **Lógica Reactiva en `webapp/src/admin.js`:**
    - Se declaró `btnLimpiarBuscarPlantel` en las referencias principales del DOM.
    - Se enlazó el evento `input` en `inpBuscarPlantel` para alternar la visibilidad del botón (`inline-flex` cuando contiene caracteres, `none` cuando está vacío) y desencadenar `renderPlantelesList()`.
    - Se configuró el evento `click` en `btnLimpiarBuscarPlantel` para vaciar el input, ocultar el botón, reenfocar el campo (`inpBuscarPlantel.focus()`) y reejecutar `renderPlantelesList()`.
    - Se sincronizó la comprobación de visibilidad de `btnLimpiarBuscarPlantel` en el propio ciclo interno de `renderPlantelesList()`.
  * **Verificación y Pruebas:**
    - Compilación de producción con Vite completada sin errores.
    - Despliegue a Firebase Hosting verificado en producción (`https://sgh-merida.web.app`).
    - Aprobación explícita de satisfacción del usuario ("Todo satisfactorio").
    - Incremento de versión física a `v2.38.14` en `webapp/package.json` y `webapp/index.html`.

---

### Hito: Segregación Institucional de Planta Central / Zona Educativa de la Pizarra de Libertador (v2.38.15)
- **Fecha:** 2026-11-24 ~12:30 (Hora Local Venezuela).
- **Módulos:** Arquitectura RBAC, Pizarras Analíticas, Agregador de Estadísticas y Exportación de Nómina (`scripts/compilar_resumen.mjs`, `scripts/sincronizar_corte_google_sheets.mjs`, `webapp/src/admin.js`, `webapp/src/main.js`, `webapp/public/resumen_estadisticas.json`).
- **Objetivo:** 
  1. Corregir la distorsión visual reportada por la Coordinación de Gestión Humana del Municipio Libertador, donde la Pizarra Municipal contabilizaba erróneamente +9 dependencias correspondientes a las divisiones centrales de Zona Educativa / CDCE Estadal (códigos `0012`), mostrándolas como planteles con matrícula pendiente e inflando la nómina escolar en +213 funcionarios.
  2. Implementar una segregación institucional estricta para que el rol `munadmin` de Libertador gestione única y exclusivamente sus 177 planteles educativos reales, confinando las 9 sedes administrativas al ámbito exclusivo de Planta Central.
- **Cambios Técnicos:**
  * **Motor Agregador de Estadísticas (`scripts/compilar_resumen.mjs` y `scripts/sincronizar_corte_google_sheets.mjs`):**
    - Se creó la función detectora unificada `esPlantaCentralPlantel(p)`, evaluando banderas de sede administrativa y prefijo `0012`.
    - En el ciclo de consolidación de municipios, se interceptó el procesamiento de Libertador para derivar automáticamente las 9 sedes administrativas a una clave institucional independiente (`PLANTA_CENTRAL`), descontándolas de los totales de escuelas, matrícula y personal escolar municipal.
    - Se regeneró el archivo canónico de métricas `resumen_estadisticas.json` tanto en el entorno de desarrollo como en distribución.
  * **Blindaje en Capa de Presentación (`webapp/src/admin.js` y `webapp/src/main.js`):**
    - En `getDatosMunicipio`, se introdujo un filtro preventivo en memoria que purga en caliente cualquier registro con denominación o código de sede administrativa (`0012`) si el ámbito consultado es Libertador.
    - En el generador de reportes de nómina Excel (`exportarNominaExcel`), se agregó la opción independiente "🏛️ PLANTA CENTRAL (ZONA EDUCATIVA)" y se aisló la descarga del Municipio Libertador para que no exporte funcionarios adscritos a divisiones centrales.
  * **Resultados Obtenidos:**
    - Municipio Libertador consolidado en 177 escuelas reales (100% al día en verde, 0 pendientes).
    - Nómina escolar municipal estabilizada en 5.864 trabajadores reales, segregando limpiamente a los 213 funcionarios de Planta Central.
    - Control independiente y desacoplado mediante los interruptores del panel de Despliegue.

---

### Hito: Auditoría Forense de Personal y Acuerdo de Estandarización Canónica Universal `codigoDEA`
- **Fecha:** 2026-11-26 ~17:25 (Hora Local Venezuela).
- **Módulos:** Colección Firestore `cargos_personal`, Módulo de Gestión de Personal (`webapp/src/personalWizard.js`), Modelo de Datos Institucional.
- **Objetivo:** 
  1. Investigar exhaustivamente la causa raíz de la duplicidad de expedientes reportada para la trabajadora Grisel Dairis Vivas Gutiérrez (NER 058 Bailadores, Rivas Dávila, C.I. `18209454` vs `18809454`).
  2. Auditar la totalidad de los 27.501 registros de personal del estado Mérida en Firestore para evaluar la homogeneidad de los campos de enlace institucional (`codigoDEA`, `codigoPlantel`, `codigo-plantel`).
  3. Establecer un acuerdo arquitectónico estratégico definitivo con el Administrador del Sistema para erradicar de raíz cualquier esquema dual o parche de compatibilidad.
- **Diagnóstico y Hallazgos Forenses:**
  * **Caso Puntual Grisel Vivas:** Se identificó que la trabajadora poseía dos documentos en Firestore: `OD14211418_18209454` (cargado originalmente el 11 de noviembre con código RAC 8032N) y `OD14211418_18809454` (creado el 20 de noviembre debido a un error humano de tipeo de la cédula en la escuela al actualizar datos de salud).
  * **Auditoría Global de 27.501 Registros:** 
    - 27.257 registros (99,1%) poseen código de plantel normalizado.
    - 25.102 registros (91,3%) poseen el esquema dual previo (`codigoDEA` y `codigoPlantel`).
    - 31 registros residuales (0,1% del estado) conservaban únicamente `codigoPlantel` sin `codigoDEA`, uno de los cuales era el registro original de Grisel Vivas.
  * **Falla de Diseño en Consulta Frontend:** En `personalWizard.js` (línea 2309), la consulta `where('codigoDEA', '==', codigoDEA)` no ejecutaba el fallback si la escuela tenía al menos un funcionario con `codigoDEA`, provocando la invisibilidad de registros que tuvieran únicamente `codigoPlantel`.
- **Acuerdo Arquitectónico Definitivo:**
  * Se aprobó por parte del Administrador la directiva absoluta: **Cero parches, cero esquemas duales y un solo criterio universal en la base de datos y en el código: `codigoDEA`.**
  * Toda la colección `cargos_personal` (27.501 documentos) y la totalidad del código fuente (`personalWizard.js`, `admin.js`, `main.js`) serán estandarizados bajo la clave canónica `codigoDEA`.


---

### Hito: Estandarización de Código y Ejecución Exitosa de Tanda 1 de Limpieza Masiva (10.000 Documentos)
- **Fecha:** 2026-11-27 ~08:35 (Hora Local Venezuela).
- **Módulos:** Colección Firestore `cargos_personal`, Módulo de Registro y Edición de Personal (`webapp/src/personalWizard.js`), Módulo Administrativo (`webapp/src/admin.js`).
- **Objetivo:** 
  1. Estandarizar la totalidad del código frontend para erradicar consultas y guardados duales, forzando la clave canónica universal `codigoDEA`.
  2. Ejecutar la Tanda 1 de limpieza masiva eliminando físicamente las etiquetas viejas (`codigoPlantel` y `codigo-plantel`) en 10.000 expedientes reales de Firestore, respetando estrictamente el margen de seguridad del Plan Spark (< 20.000 escrituras/día).
- **Acciones Técnicas Ejecutadas:**
  * **Estandarización de Código en `webapp/src/personalWizard.js`:**
    - En el payload de guardado/edición de personal (línea 2091), se fijó `codigoDEA: dea` y se inyectó la eliminación explícita de claves obsoletas (`delete payload['codigo-plantel']` y `delete payload.codigoPlantel`).
    - En la consulta de personal de plantel (`cargarPersonalExistente`), se eliminó el fallback ambiguo, consultando de forma pura e indexada por `where('codigoDEA', '==', codigoDEA)`.
    - En validaciones de duplicidad y exportación Excel, se priorizó estrictamente `codigoDEA`.
  * **Estandarización de Código en `webapp/src/admin.js`:**
    - En `migrarEnCascadaCodigoDEA`, se aseguró la asignación canónica exclusiva de `codigoDEA` eliminando claves duales.
    - En `exportarNominaExcel` y `consultarPersonalPlantel`, se simplificaron las consultas de plantel a `where('codigoDEA', '==', plantelCod)`.
    - Compilación de producción con Vite completada con éxito (0 errores).
  * **Ejecución de Tanda 1 en Firestore (`scratch/ejecutar_tanda_1.js`):**
    - Se procesaron 10.000 expedientes reales mediante 25 lotes atómicos de 400 escrituras cada uno usando el endpoint `:commit` de la API REST de Firestore.
    - Se utilizó `updateMask.fieldPaths = ['codigoPlantel', '`codigo-plantel`']` con cuerpo vacío, provocando el borrado físico de ambos campos obsoletos sin alterar nombres, cédulas, cargos ni datos laborales.
    - Consumo exacto: 10.000 escrituras consumidas (dentro del límite de 20.000 diarias).
    - Errores registrados: 0 (100% de efectividad).
    - Quedan exactamente 17.288 expedientes para la Tanda 2 programada para el día siguiente.


---

### Hito: Generación del Consolidado Estadal en Hoja de Cálculo Excel (Corte_Oficial_Personal_Estado_Merida.xlsx)
- **Fecha:** 2026-11-27 ~09:00 (Hora Local Venezuela).
- **Módulos:** Procesamiento de Datos Locales, Integración Google Workspace / Excel (`scratch/generar_excel_corte.js`, `Corte_Oficial_Personal_Estado_Merida.xlsx`).
- **Objetivo:** 
  1. Transformar el archivo local `corte_oficial_firestore_personal.json` (27.501 expedientes de la nómina completa del estado Mérida) en un libro de cálculo profesional Excel (`.xlsx`) accesible y estructurado para consumo directivo y ministerial.
- **Detalles Técnicos:**
  * **Estructuración Canónica de 60 Columnas:** Se unificaron las diferentes nomenclaturas históricas de campos (uppercase, camelCase, kebab-case) bajo un esquema único en español organizado por bloques temáticos (Identidad, Contacto y Dirección, Formación Académica, Ubicación Territorial, Plantel y Dependencia, Datos Laborales y Cargo, Carga Horaria y Pedagógica, Situación Laboral y Observaciones, Dotación y Salud, Organización Comunitaria y Electoral).
  * **Generación del Archivo (`Corte_Oficial_Personal_Estado_Merida.xlsx`):**
    - Filas totales: 27.502 (1 fila de encabezado + 27.501 filas de personal).
    - Dimensiones y peso: 65,24 MB con autoajuste de anchos de columnas para legibilidad instantánea en Microsoft Excel.
  * **Verificación:** Libro validado mediante SheetJS (`Rows: 27502, Columns: 60, Sheet: NÓMINA PERSONAL MÉRIDA`). Aprobación explícita de satisfacción del usuario ("Sí satisfactorios.").


---

### Hito: Saneamiento Quirúrgico en Firestore (204 Cascarones Fantasma y 60 Ubicaciones Territoriales) y Consolidación de Reportes Estatales
- **Fecha:** 2026-11-27 ~16:35 (Hora Local Venezuela).
- **Módulos:** Colección Cloud Firestore `cargos_personal`, Corte Local `scratch/corte_oficial_firestore_personal.json` y Reportes Institucionales Excel (`Corte_Oficial_Personal_Estado_Merida_SANEADO.xlsx`, `FORMATO PARA TALLAS.xlsx`).
- **Objetivo:**
  1. Completar las columnas `NIVEL` y `MODALIDAD` en `FORMATO PARA TALLAS.xlsx` para los planteles escolares, preservando en blanco las 9 divisiones de Planta Central / Zona Educativa.
  2. Diagnosticar forensemente y erradicar de raíz en Cloud Firestore 213 registros anómalos sin cédula ni nombre detectados en el corte estadal, así como subsanar 64 registros con ubicación territorial incompleta (`municipio`, `parroquia`, `plantel`).
- **Hallazgos Forenses y Acciones Ejecutadas:**
  * **Diagnóstico y Purga de Cascarones Fantasma (204 eliminados / 9 sincronizados):**
    - Se demostró que los 213 registros sin cédula ni nombre correspondían a bajas legítimas ejecutadas entre el 2 y el 10 de noviembre (197 documentadas en `personal_eliminado` y 15 traslados activos en otros planteles) que fueron recreadas accidentalmente como documentos parciales de 29 campos socioeconómicos durante el enriquecimiento masivo sin lectura del 11 de noviembre.
    - Previo respaldo en `scratch/backup_204_cascarones_eliminados_20261127.json`, se eliminaron atómicamente en Firestore (con precondición `currentDocument.updateTime`) los 204 cascarones activos y se sincronizaron los 9 expedientes ya reincorporados en vivo por sus directores.
  * **Homologación Territorial en Vivo (60 expedientes actualizados / 4 bajas depuradas):**
    - Se consultaron en vivo los 49 planteles maestros asociados y se inyectaron quirúrgicamente `municipio`, `parroquia`, `plantel`, `ubicacion-fisica` y `estado` en 60 expedientes activos de `cargos_personal`, sincronizando además 17 fichas de restauración ya completadas por directores.
    - El corte consolidado (`27.293` trabajadores activos) quedó certificado con `0` vacíos en Cédula, Nombre, Municipio, Parroquia, Código DEA y Plantel.

---

### Hito: Blindaje Jurisdiccional Municipal en Auditor de Cédulas y Restricción de Eliminación para `munadmin` (v2.38.16)
- **Fecha:** 2026-12-01 ~14:10 (Hora Local Venezuela).
- **Módulos:** Panel Administrativo — Auditor de Cédulas, Pluricargos y Alertas Rojas (`webapp/src/admin.js`, `webapp/index.html`, `webapp/package.json`).
- **Objetivo:**
  1. Impedir que los usuarios con rol Coordinador Municipal (`munadmin`) consulten o visualicen en el Auditor de Cédulas expedientes de funcionarios pertenecientes a otros municipios o a las divisiones de Planta Central / Zona Educativa.
  2. Garantizar que en casos de pluricargo compartido entre dos municipios, el `munadmin` visualice exclusivamente el cargo adscrito a su propio municipio.
  3. Ocultar y bloquear para el rol `munadmin` el botón destructivo `🗑️ Eliminar Expediente` en las fichas del Auditor de Cédulas.
- **Cambios Técnicos (v2.38.16):**
  * **Portero Jurisdiccional en `setupAuditorCedula` (`webapp/src/admin.js`):**
    - Se implementaron las funciones internas `obtenerContextoJurisdiccionAuditor()` y `perteneceDocAJurisdiccionAuditor(d, ctx)`, normalizando el municipio asignado al coordinador mediante `normalizarMunicipio`.
    - Se protegió `resolverDatosPlantel` para que en sesiones `munadmin` no sobrescriba `currentPlanteles` con cachés estadales, incorporando resolución puntual de `planteles/{dea}` solo si algún registro careciera de municipio explícito.
    - Antes de invocar `renderResultadosAuditoria`, la colección `docs` se filtra estrictamente a los cargos pertenecientes al municipio del `munadmin`, excluyendo de forma explícita cualquier sede de Planta Central (`0012` / `es_planta` / `SEDE ADMINISTRATIVA`).
    - Cuando `docs.length === 0` para `munadmin`, se renderiza la tarjeta institucional neutra *"Sin Registros en el Municipio {MUNICIPIO}"*, sin filtrar existencia ni ubicación del funcionario en otras jurisdicciones.
  * **Supresión y Candado de Acción Destructiva:**
    - Se condicionó el renderizado de `.btn-auditor-eliminar-expediente` a `!ctxJurisdiccion.esMunAdmin`, dejando disponibles para `munadmin` únicamente `🏫 Ver Escuela` y `👁️ Modo Supervisión`.
    - Se añadió validación defensiva en el listener de eliminación para abortar cualquier invocación desde rol `munadmin`.
  * **Verificación, Despliegue y Resguardo:**
    - Validado satisfactoriamente en servidor local por el Super Administrador (*"Resultados satisfactorios"*).
    - Incremento de versión SemVer a `v2.38.16`, compilación de producción con Vite, despliegue en vivo a Firebase Hosting (`https://sgh-merida.web.app`) y respaldo en GitHub.


---

### Hito: Respaldo Integral Paginado en Vivo de Firestore (35.143 Documentos) y Auditoría Ejecutiva de Tallas de Dotación
- **Fecha:** 2026-12-01 ~20:10 (Hora Local Venezuela).
- **Módulos:** Persistencia Local (`scratch/respaldo_firestore_2026-12-01/`) y Analítica Institucional en Memoria Zero-Cost.
- **Acciones y Resultados:**
  * **Respaldo Total Paginado (`pageSize=300`):** Extracción íntegra y validada sin corrupción de las 10 colecciones activas de `sgh-merida` (`35.143` documentos totales, `93,73 MB`): `cargos_personal` (29.546), `personal_eliminado` (2.761), `planteles` (1.227), `usuarios` (1.221), `personal_traslados_log` (246), `personal_traslados` (137), `sistema` (2), `configuracion` (1), `estadisticas` (1) y `sistema_control` (1), respetando el margen diario del Plan Spark.
  * **Diagnóstico Ejecutivo de Tallas de Personal:** Sobre `28.795` cargos activos reales evaluados en memoria (0 lecturas a Firestore), se determinó un cumplimiento del `82,7%` (`23.826` completos en Camisa, Pantalón y Zapato) frente a `4.969` pendientes (`17,3%`), identificando que la ausencia de talla de pantalón en la nómina base explica casi la totalidad del faltante (`4.947` casos). Aprobado explícitamente por el Super Administrador (*"Sí son satisfactorios."*).


---

### Hito: Generación del Listado Institucional en Viñetas de Planteles No Solventes en Tallas por Dependencia
- **Fecha:** 2026-12-02 ~08:55 (Hora Local Venezuela).
- **Módulos:** Reportes Ejecutivos de Dotación (`nomina_acualizada/LISTADO_PLANTELES_NO_SOLVENTES_TALLAS.md`).
- **Resultados:** Se consolidó en formato jerárquico puro de viñetas (0 tablas) el inventario exhaustivo de las `615` instituciones con tallas pendientes (`4.969` cargos en los 23 municipios y Planta Central), discriminadas explícitamente en cada jurisdicción bajo las 5 categorías ministeriales (`NACIONAL: 351`, `ESTADAL: 262`, `MUNICIPAL: 1`, `SUBVENCIONADA: 1`, `PRIVADA: 0`). Aprobado explícitamente por el Super Administrador (*"Perfecto. así es como quiero el Listado."*).


---

### Hito: Reportes Institucionales (.docx, .xlsx), Completado de Nivel/Modalidad en Formato de Tallas y Auditoría de Ceses Pendientes Mérida
- **Fecha:** 2026-12-02 al 2026-12-03 (Hora Local Venezuela).
- **Módulos:** Automatización Documental y Cruces Analíticos Offline Zero-Cost (`nomina_acualizada/`, `consultas/`, `scratch/`).
- **Acciones y Resultados:**
  * **Conversión a Word y Exportación Maestra Excel:** Se generó `nomina_acualizada/LISTADO_PLANTELES_NO_SOLVENTES_TALLAS.docx` (818 párrafos estructurados en viñetas por dependencia) y se exportó `cargos_personal.json` a `nomina_acualizada/cargos_personal_2026-12-01.xlsx` (`28.795` cargos activos reales, 60 columnas, 0 vacíos territoriales), confirmando la trazabilidad del campo `dependencia` (`wp-dependencia` -> Columna U).
  * **Inyección XML de Nivel y Modalidad en `FORMATO PARA TALLAS_ORIGINAL.xlsx`:** Mediante manipulación directa de `xl/worksheets/sheet1.xml` con `JSZip` (preservando 100% de estilos, combinaciones y `Hoja2`), se completaron `NIVEL` (`20.639` filas escolares) y `MODALIDAD` (`1.209` filas escolares) desde la colección `planteles`, dejando estrictamente en blanco los `212` registros de las 9 divisiones de Planta Central.
  * **Cruce Integral y Detección de Incongruencias en `consultas/CESES_PENDIENTES_MERIDA.xlsx`:** Sobre `263` registros de ceses pendientes, se cruzaron activos (`cargos_personal`) e histórico de bajas (`personal_eliminado`), inyectando tras `ESTADO` las columnas `MUNICIPIO`, `INSTITUCIÓN` e `INCONGRUENCIA EN CÉDULA Y NOMBRES` con formato corporativo y autofiltro extendido (`A4:J267`): `189` funcionarios ubicados (`144` sin incongruencia, `4` con incongruencia de un dígito en cédula detectados por nombre completo, `6` con incongruencia sustancial/inversión de apellidos, `15` con incongruencia ortográfica y `20` con nombre parcial) y `74` identificados como no registrados en SGH Mérida.

---

### Hito: Módulo de Detalle de Función Pedagógica RAC (7 Columnas Oficiales), Soporte Multi-Asignatura e Indicadores de Completitud Pedagógica y de Bienestar Social (v2.38.17)
- **Fecha:** 2026-12-08 ~17:06 (Hora Local Venezuela).
- **Módulos:** Ficha de Personal, Tabla Escolar de Personal Registrado y Motor de Exportación Excel (`webapp/index.html`, `webapp/src/personalWizard.js`, `webapp/src/admin.js`, `webapp/src/main.js`, `webapp/src/style.css`, `webapp/package.json`).
- **Decisiones Arquitectónicas y Lógicas Inyectadas:**
  * **Transformación del Antiguo Espacio de Cuadratura en Detalle de Función Pedagógica RAC:**
    - A partir de los lineamientos operativos del equipo estadal de RAC, se descartó definitivamente el término y botón oculto de *Cuadratura* (sin solicitar matrícula de estudiantes por sección) para implementar la captura directa de la función pedagógica del docente frente a alumnos al seleccionar `Atiende Matrícula = SÍ` dentro del recuadro verde `#container-carga-horaria`.
    - Se programó `clasificarNivelModalidadRac`, `obtenerEtapaPedagogicaActivaRac` y `actualizarPanelPedagogicoRacUI` para adaptar dinámicamente la captura según la etapa:
      1. **Inicial y Primaria (`#panel-rac-inicial-primaria`):** selector `wp-rac-ip-grado` (Maternal, niveles de Preescolar, 1.º a 6.º Grado, Especialistas, Multigrado u Otro especificable) y campo `wp-rac-ip-seccion` con botones cuadrados de toque rápido (`A`, `B`, `C`, `D`, `ÚNICA`).
      2. **Media General y Técnica Multi-Asignatura (`#panel-rac-media`):** lista dinámica de renglones (`agregarRenglonRacMediaUI`) con botón `➕ Agregar otra asignatura` para docentes que imparten múltiples asignaturas en distintos años y secciones. En base de datos persiste tanto el arreglo estructurado `rac_asignaciones_media` (para reedición limpia renglón por renglón) como las cadenas consolidadas en una sola fila de nómina (`MATEMATICAS / FISICA`, `MATEMATICAS: 1ERO, 2DO, 3ERO / FISICA: 3ERO, 4TO, 5TO`, `MATEMATICAS: A / FISICA: A, B`), sincronizando automáticamente `especialidad-imparte`.
      3. **Especial / Jóvenes y Adultos (`#panel-rac-esp-adulto`):** lista dinámica (`agregarRenglonRacEaUI`) para `MATERIA QUE IMPARTE O ESPECIALIDAD` y `PERIODO O GRUPO`, con chips rápidos contextuales (`PERIODO I`..`VI` en Adultos o grupos/talleres en Especial).
      4. **Complejos Educativos (`#rac-selector-etapa-complejo`):** selector rápido de etapa del docente (*Inicial y Primaria* vs *Media General y Técnica*) cuando el plantel combina ambos niveles, garantizando exclusividad de columnas en el Excel.
  * **Botones Compactos Cuadrados en Línea (`webapp/src/style.css`):**
    - Se neutralizó la regla global `button { width: 100%; box-shadow: ... }` dentro de `#container-detalle-pedagogico-rac`, `#banner-progreso-pedagogico-rac` y `#banner-progreso-bienestar-social`, definiendo `.rac-quick-chip` (`28px` de alto, ancho automático, sin sombra azul ni desplazamiento) para que los accesos rápidos se alineen horizontalmente junto a *Toque rápido:* y *Rápido:*.
  * **Semáforos Individuales, Barras de Progreso y Filtros de 1 Clic (Detalle Pedagógico y Datos Bienestar Social):**
    - Se implementaron `evaluarEstadoPedagogicoRac(emp)` y `evaluarEstadoBienestarSocial(emp)` en `cargarPersonalExistente`:
      - Para docentes con `Atiende Matrícula = SÍ` (excluyendo Planta Central): etiquetas `⚠️ Detalle pedagógico incompleto` / `✅ Detalle pedagógico completo` más barra `#banner-progreso-pedagogico-rac` y filtro `toggleFiltroPendientesRac`.
      - Para el 100% de los funcionarios (docentes, administrativos y obreros): etiquetas `⚠️ Datos Bienestar Social incompleto` (indicando en tooltip exactamente cuál de los 4 rubros falta: *Tallas*, *Actividades Deportivas y Culturales*, *Vivienda* o *Salud*) / `✅ Datos Bienestar Social completo`, más barra `#banner-progreso-bienestar-social` y filtro `toggleFiltroPendientesBienestar`.
    - Cero consumo extra de cuota Spark: toda la evaluación y filtrado ocurre en memoria sobre la carga única del plantel.
  * **Inyección Continua de las 7 Columnas RAC en los Descargables Excel (`admin.js` y `personalWizard.js`):**
    - Se exportó `obtenerColumnasExcelRacPedagogico(emp)` desde `personalWizard.js` y se inyectó de forma idéntica en `ejecutarExportacionNominaExcel` (`admin.js`) y en el descargable escolar (`personalWizard.js`), añadiendo tras `Especialidad que Imparte` el bloque continuo de 7 columnas: `GRADO QUE IMPARTE EL DOCENTE`, `SECCIÓN`, `ESPECIALIDAD QUE IMPARTE EL DOCENTE`, `AÑO`, `SECCIONES`, `MATERIA QUE IMPARTE O ESPECIALIDAD` y `PERIODO O GRUPO`, limpiando `window._cacheExportPersonal` tras cada guardado.
  * **Validación y Aprobación:**
    - Probado en vivo en entorno local (`http://localhost:5174/`) contra Firestore (`DEMO140000_12345678`) y aprobado explícitamente por el Super Administrador (*"Sí, satisfactorios"*).
  * **Despliegue en Producción (2026-12-08 ~17:16 VET):** Publicada exitosamente la versión `v2.38.17` en Firebase Hosting (`https://sgh-merida.web.app`, verificada en vivo con `<title>SGH - v2.38.17</title>`).


---

### Hito: Tablero de Solvencia RAC y Bienestar Social, Sello en Portada Escolar, Descargas Excel desde Corte Nocturno Cifrado y Automatización Diaria 11:00 p. m. (v2.38.18)
- **Fecha:** 2026-12-10 ~06:03 (Hora Local Venezuela).
- **Módulos:** Pizarra Administrativa, Subnavegación Multi-Rol, Asistente de Personal Escolar, Motor Criptográfico de Corte Nocturno y Automatización CI/CD (`webapp/index.html`, `webapp/src/admin.js`, `webapp/src/personalWizard.js`, `webapp/src/corteNocturnoClient.js`, `webapp/src/style.css`, `webapp/public/resumen_estadisticas.json`, `webapp/public/corte_nocturno/`, `scripts/ejecutar_corte_nocturno.mjs`, `.github/workflows/corte_nocturno.yml`, `webapp/package.json`).
- **Decisiones Arquitectónicas y Lógicas Inyectadas (Escudo Zero-Cost):**
  * **Diagnóstico de Cuota Diaria Spark y Desacoplamiento Nocturno:**
    - Ante el agotamiento vespertino de las 50.000 lecturas diarias gratuitas de Cloud Firestore provocado por consultas y descargas masivas repetitivas sobre los `28.795` registros de `cargos_personal`, se diseñó una arquitectura CQRS de **Corte Nocturno Oficial** complementada con **Sello Ligero en Portada Escolar**.
  * **Motor de Corte Nocturno Cifrado (`scripts/ejecutar_corte_nocturno.mjs` y `webapp/src/corteNocturnoClient.js`):**
    - Consolida en `webapp/public/resumen_estadisticas.json` la estructura analítica `global.solvencia` y `porMunicipio[MUN].solvencia` para las `1.226` instituciones activas (23 municipios + `PLANTA CENTRAL`).
    - Genera 24 paquetes binarios comprimidos con `GZIP` (nivel 9) y cifrados con `AES-256-GCM` (`[12B IV][ciphertext][16B AuthTag]`, `4,24 MB` totales) que contienen las 71 columnas canónicas del reporte Excel (incluyendo el bloque continuo de 7 columnas pedagógicas RAC).
    - Seguridad estricta: la llave maestra de 256 bits (`key_b64`) se almacena única y exclusivamente dentro de Cloud Firestore en `configuracion/corte_nocturno` (sin llaves de respaldo expuestas en el manifiesto ni réplicas de usuarios fuera de Firestore) y se cachea únicamente en `sessionStorage` durante la sesión activa del navegador, descifrando y descomprimiendo nativamente en el cliente mediante WebCrypto (`crypto.subtle.decrypt`) y `DecompressionStream('gzip')` sin dependencias externas.
  * **Sello Automático en Portada Escolar (`solvencia_resumen`) y Actualización en Vivo por Portadas:**
    - En `personalWizard.js` (`guardarPersonalInline`, `mostrarModalEliminarPersonal` y respaldo diferido en `cargarPersonalExistente`), se acopló `calcularSelloSolvenciaPlantel` dentro de la misma llamada `updateDoc(plantelRef, { personal_resumen, solvencia_resumen })` ya existente, registrando `{ totalPersonal, bienCompletos, bienPendientes, docentesAula, racCompletos, racPendientes, sinPersonal, solventeRac, solventeBienestar, solventeAmbos, esPlanta, fecha_actualizacion }` con **0 lecturas y 0 escrituras adicionales**.
    - En `admin.js`, la función `actualizarSolvenciaEnVivo(munObjetivo)` (habilitada exclusivamente para `zonadmin` y `superadmin`) permite refrescar las estadísticas a mitad del día leyendo únicamente las portadas de `planteles` (~1.227 lecturas a nivel estadal o ~15–118 lecturas a nivel municipal, 23 veces más económico que escanear `cargos_personal`), fusionando los sellos vivos sobre la línea base nocturna y recalculando totales municipales y estadales en memoria (`recalcularTotalesSolvenciaResumen`).
  * **Octava Tarjeta y Tablero de Solvencia RAC y Bienestar Social (`index.html`, `style.css`, `admin.js`):**
    - Se insertó `#card-pizarra-solvencia` en el octavo espacio de la cuadrícula de la Pizarra principal y `#admin-subnav-solvencia` en la barra superior administrativa, protegiendo todos sus controles contra la regla global `button { width: 100% }`.
    - **RBAC Estricto:** `superadmin` y `zonadmin` visualizan el tablero estadal completo (`#admin-tab-solvencia`) con los 23 municipios y `PLANTA CENTRAL`; `munadmin` ingresa directamente a la vista detallada de su propio municipio (`#admin-tab-solvencia-municipio`) con el botón de retorno a municipios oculto.
    - **Filtros Directos y Reporte WhatsApp:** En `#admin-tab-solvencia-municipio` se habilitaron 5 botones de filtro instantáneo en memoria (`🚨 Pendientes (cualquiera)`, `⚠️ Falta RAC Pedagógico`, `⚠️ Falta Bienestar Social`, `✅ 100 % Solventes en ambos`, `📋 Todos`), filtro por las 6 dependencias ministeriales, buscador en tiempo real y el botón **`📲 Copiar listado para WhatsApp`** (`copiarReporteWhatsappSolvenciaActual`), que estructura las instituciones pendientes en viñetas agrupadas por dependencia con conteo exacto de docentes/trabajadores faltantes.
  * **Descarga de Nómina Excel Diferenciada por Rol:**
    - **Directores (`plaadmin` / `plantadmin`) y Coordinadores Municipales (`munadmin`):** descargan su archivo `.xlsx` directamente desde los paquetes cifrados del **Corte Nocturno** (0 lecturas a `cargos_personal`, y poblamiento Zero-Cost del selector de escuelas del municipio desde `_cacheResumenData`).
    - **Zona Educativa (`zonadmin`) y `superadmin`:** cuentan en el modal `#modal-seleccionar-municipio-nomina` (y en el modo supervisión escolar) con ambos botones explícitos: **`⚡ Descargar Corte Nocturno (.xlsx)`** (0 lecturas) y **`🔄 Descargar en Vivo al minuto`** (consulta directa a Firestore).
  * **Automatización Diaria 11:00 p. m. VET (`.github/workflows/corte_nocturno.yml`):**
    - Workflow programado todos los días a las `03:00 UTC` (**11:00 p. m. Venezuela**) con ventana automática de respaldo a las `08:15 UTC` (**4:15 a. m. Venezuela**, tras el reinicio diario de cuotas de Google Cloud, omitiéndose automáticamente con 0 lecturas si el corte de las 11:00 p. m. ya tiene menos de 9 horas de antigüedad) más disparo manual `workflow_dispatch`.
  * **Validación y Aprobación:**
    - Se descartó y revirtió íntegramente cualquier mecanismo alternativo no solicitado (`envelope_429` / réplica de perfiles), manteniendo intactos `auth.js` y `main.js`.
    - Verificado el descifrado real extremo a extremo con la llave en vivo de Firestore, probado en entorno local (`http://localhost:5174/`) y aprobado explícitamente por el Super Administrador (*"Sí, satisfactorios"*).


---

### Hito: Homologación del Encabezado Global para Planteles y Planta Central, Motor de Paginación con "Separador de Libro" y Ocultación Preventiva Temporal del Módulo de Solvencia (v2.38.19)
- **Fecha:** 2026-12-10 ~06:43 (Hora Local Venezuela).
- **Módulos:** Interfaz Operativa Escolar y de Despacho (`webapp/index.html`, `webapp/styles.css`, `webapp/src/main.js`), Pizarra Administrativa (`webapp/src/admin.js`) y Motor de Extracción Paginada (`scripts/ejecutar_corte_nocturno.mjs`, `webapp/package.json`).
- **Decisiones Arquitectónicas y Lógicas Inyectadas:**
  * **Unificación del Encabezado Superior (`#user-header` homólogo a `#admin-header`):**
    - A solicitud del Super Administrador tras auditar comparativamente en paralelo las 4 vistas por rol (`SA`, `CM`, `ZA` y `plaadmin`), se reemplazó la barra heredada `<nav class="navbar">` en `#lock-screen` por `<header id="user-header" class="admin-header">` con posicionamiento fijo `sticky`, desenfoque `backdrop-filter`, logo clicable hacia `Mi Pizarra`, denominación **SGH Panel** con cápsula `v2.38.19`, avatar circular dinámico (`actualizarHeaderUsuarioUnificado` en `main.js` asignando `DP`, `PC`, `SA`, `ZA` o `CM`), nombre completo del usuario con escalado tipográfico automático y reglas responsivas simétricas en `styles.css` (`<= 768px` y `<= 440px`).
  * **Diagnóstico de Desfase Temporal entre Respaldo (01-Dic) y Base Viva (10-Dic) e Inyección del "Separador de Libro":**
    - Al contrastar el plantel `OD14321419` (*Complejo Educativo Laureano Maldonado*), se verificó que la diferencia entre el tablero local (`0/10` docentes en respaldo del 01-Dic) y Modo Supervisión (`10/10` docentes en vivo el 10-Dic) respondía exclusivamente a la carga pedagógica efectuada por los directores tras el lanzamiento de `v2.38.17` (08-Dic).
    - Para blindar la extracción masiva en vivo frente a micro-cortes de red (`ECONNRESET`) o topes temporales de las 50.000 lecturas diarias Spark, se implementó en `scripts/ejecutar_corte_nocturno.mjs`:
      1. Caché en memoria del token OAuth2 (`_cachedAccessToken`), reutilización TLS Keep-Alive y bucle `try/catch` de 6 reintentos exponenciales por página.
      2. Paginación determinista mediante `documents:runQuery` ordenada por clave primaria `__name__` (`limit: 300`) con cursor `startAt: { values: [{ referenceValue: lastDocName }], before: false }` (que no caduca como `nextPageToken`) y escritura atómica (`tmp` + `rename`) página a página en `scratch/.corte_checkpoint/` (fuera de Git, vigencia de 8 horas y limpieza automática `limpiarSeparadoresCorte()` al concluir), validada mediante simulación de corte y reanudación con **0 lecturas repetidas**.
  * **Ocultación Preventiva Temporal de Solvencia RAC y Bienestar (`mostrarModuloSolvencia = false`):**
    - Con el fin de evitar interpretaciones erróneas por parte de responsables zonales y coordinadores municipales antes de correr la foto en vivo tras el reinicio de cuota (4:00 a. m. VET), se desactivó temporalmente la visibilidad de `#card-pizarra-solvencia` y `#admin-subnav-solvencia` mediante el interruptor único `mostrarModuloSolvencia = false` en `admin.js` y `display: none` en `index.html`, conservando intacto todo el motor interno y el estampado automático `solvencia_resumen` en cada escuela.
  * **Validación:** Evaluado y aprobado en servidor local por el Super Administrador (*"Sí, satisfactorios"*). Pendiente ejecutar el corte en vivo tras el reinicio de cuota de las 4:00 a. m. VET antes de publicar en Firebase Hosting y activar el interruptor visual de la tarjeta.


---

### Hito: Ambientación de Luces Navideñas Animadas Zero-Cost en Encabezados Globales Unificados (v2.38.20)
- **Fecha:** 2026-12-10 ~06:50 (Hora Local Venezuela).
- **Módulos:** Capa de Presentación Global (`webapp/index.html`, `webapp/styles.css`, `webapp/package.json`).
- **Decisiones Arquitectónicas y Lógicas Inyectadas:**
  * **Renderizado Puro CSS / SVG Inline (Consumo 0 en Cloud Firestore):**
    - Se inyectó el contenedor decorativo `<div class="sgh-luces-navidad" aria-hidden="true">` en el borde inferior de `#admin-header` y `#user-header`, con `pointer-events: none` para no interferir con ningún clic o control de navegación y `overflow: hidden` propio para impedir cualquier barra de desplazamiento horizontal en dispositivos móviles.
    - Se habilitó `overflow: visible !important` en `#admin-header` y `#user-header` (incluyendo `@media (max-width: 768px)`) y se ajustó la separación superior del contenido (`margin-bottom: 24px` / `padding-top: 24px`) para que el halo luminoso de los bombillos luzca nítido sobre la barra de subnavegación.
    - Se diseñaron 4 familias cromáticas con gradiente radial especular (`parpadeoRojoNavidad`, `parpadeoVerdeNavidad`, `parpadeoDoradoNavidad`, `parpadeoAzulNavidad`) y desfases cruzados (`nth-child(4n+k)` y `nth-child(3n)`), reduciendo la densidad a la mitad en pantallas `<= 640px` y dejando preparado el selector maestro `body.sin-luces-navidad .sgh-luces-navidad { display: none !important; }` para desactivarlas al cierre de la temporada decembrina.
  * **Validación:** Evaluado visualmente en vivo en entorno local y aprobado explícitamente por el Super Administrador (*"Sí, satisfactorios"*).
  * **Despliegue en Producción (2026-12-10 ~06:53 VET):** Publicada exitosamente la versión `v2.38.20` en Firebase Hosting (`https://sgh-merida.web.app`, verificada en vivo con `<title>SGH - v2.38.20</title>`, encabezados unificados, luces navideñas activas y tarjeta de Solvencia oculta temporalmente hasta el corte en vivo).

---

### Hito: Operaciones de Rescate `correos_afectados` (`escuelaramonmorenoviloria@gmail.com` y `escuelaemprendimientodaysimba@gmail.com`), Corte Completo en Vivo y Activación del Módulo Solvencia RAC y Bienestar Social (v2.38.21)
- **Fecha:** 2026-12-10 al 2026-12-11 ~07:13 (Hora Local Venezuela).
- **Módulos:** Firebase Authentication (Identity Toolkit REST), Perfilado `usuarios/` (`commit`), Motor de Corte Nocturno (`scripts/ejecutar_corte_nocturno.mjs`), Pizarra Administrativa (`webapp/index.html`, `webapp/src/admin.js`, `webapp/package.json`) y Paquetes Estáticos/Cifrados (`webapp/public/resumen_estadisticas.json`, `webapp/public/corte_nocturno/`).
- **Acciones y Decisiones Arquitectónicas:**
  * **Protocolo `correos_afectados` (0 Lecturas Firestore):**
    - **`escuelaramonmorenoviloria@gmail.com` (`OD04191407` - Escuela Estadal Monte Bello Bajo / Ramón Moreno Viloria, Tucaní, Caracciolo Parra):** Regularizada la cuenta Auth (UID `DXEaJqEV1LeDcliIgX2MQPp8lnr1`, activando `emailVerified: true`), asegurado el perfil en `usuarios/` como `plaadmin` (`APROBADO`) mediante `updateMask` y emitido enlace OOB `PASSWORD_RESET` con plantilla WhatsApp para la Prof. Marilis Rodríguez.
    - **`escuelaemprendimientodaysimba@gmail.com` (`ON13841414` - Escuela para el Emprendimiento Daysi Matilde Bravo Álvarez, Santa Elena de Arenales, Obispo Ramos de Lora):** Confirmada cuenta Auth activa y verificada (UID `zvoNo1nqU9MBY43TvJi5vQdk9Eg1`), asegurado su perfil `plaadmin` aprobado mediante `commit` con `updateMask` y generado enlace OOB directo de restablecimiento.
  * **Ejecución en Vivo del Corte Completo con Separador de Libro (`--desde-cero`, 11-Dic ~07:04 VET):**
    - Verificada disponibilidad HTTP 200 en Firestore tras el reinicio de cuota, se ejecutó `node scripts/ejecutar_corte_nocturno.mjs --desde-cero` con persistencia progresiva cada 300 documentos por orden `__name__` en `1m 38s`, concluyendo limpiamente:
      - `1.226` planteles válidos (`1.227` documentos leídos) y `28.828` cargos activos válidos (`29.246` documentos procesados).
      - Estadísticas de Solvencia actualizadas en `webapp/public/resumen_estadisticas.json` (`1.559,7 KB`, corte `2026-12-11T11:04:14.190Z`): **`737 / 1.228`** instituciones 100 % solventes en ambos rubros, **`9.286 / 13.399`** docentes frente a aula con Detalle Pedagógico RAC completo y **`26.051 / 28.828`** trabajadores con Datos de Bienestar Social completos (confirmado el caso testigo `OD14321419` con `10/10` RAC y `25/25` Bienestar).
      - Generados los `24` archivos cifrados `AES-256-GCM + GZIP` en `webapp/public/corte_nocturno/` (`4,36 MB` totales), reutilizando la llave existente en `configuracion/corte_nocturno` (sin romper descargas en producción) y sincronizando `configuracion/solvencia_resumen`.
  * **Activación del Módulo **Solvencia RAC y Bienestar** (`mostrarModuloSolvencia = true`):**
    - Se reactivaron `#card-pizarra-solvencia` y `#admin-subnav-solvencia` en `admin.js` e `index.html`, garantizando **0 lecturas de Firestore** en toda la navegación del módulo, filtros municipales/escolares, generación de listados WhatsApp y descargas Excel vía Corte Nocturno (`plaadmin`, `plantadmin`, `munadmin`), manteniendo los botones **`🔄 Actualizar en Vivo`** y **`🔄 Descargar en Vivo al minuto`** restringidos exclusivamente a `zonadmin` y `superadmin`.
  * **Validación y Aprobación:** Verificadas las cifras frescas en servidor local (`http://localhost:5173/`) y aprobado explícitamente por el Super Administrador (*"Sí aprobado"*).
  * **Despliegue en Producción (2026-12-11 ~07:15 VET):** Publicada exitosamente la versión `v2.38.21` en Firebase Hosting (`https://sgh-merida.web.app`), verificada en vivo con `<title>SGH - v2.38.21</title>`, `resumen_estadisticas.json` actualizado al corte `2026-12-11T11:04:14.190Z` (`737/1228` instituciones al 100%) y `manifiesto.json` del Corte Nocturno con `28.828` registros activos.


---

## [v2.38.22] - 2026-12-13 (Persistencia Inteligente de Solvencia entre Corte Nocturno y Actualización en Vivo + Activación de GitHub Secrets del Robot Nocturno)

- **Contexto:** Al utilizar el botón `btn-actualizar-solvencia-vivo` y regresar a la Pizarra principal, `loadEstadisticas()` sobrescribía `window._cacheResumenData` con el corte estático anterior (además de ejecutar una lectura extra a `estadisticas/resumen_global`), revertiendo `badge-origen-solvencia-global` y las métricas; paralelamente, el flujo nocturno en GitHub Actions omitía la corrida por ausencia de secretos configurados.
- **Acciones Ejecutadas:**
  1. En `webapp/src/admin.js`, carga `no-store` de `/resumen_estadisticas.json` a 0 lecturas de Firestore, comparación cronológica `aplicarSolvenciaMasReciente()` con persistencia de sesión `sessionStorage` y sincronización de alias municipales en `recalcularTotalesSolvenciaResumen()`.
  2. Configuración cifrada (HTTP 201) de `FIREBASE_SERVICE_ACCOUNT` y `FIREBASE_REFRESH_TOKEN` en GitHub Actions Secrets (`sghmanagermr-gif/sghfirebase`).
  3. Elevación SemVer a **v2.38.22**, compilación limpia con Vite y despliegue oficial a Firebase Hosting (`https://sgh-merida.web.app`).


---

## [v2.38.23] - 2026-12-15 (Conteo Unificado de Secciones / Aulas en Pizarra Escolar, Refuerzo de Persistencia en Vivo de Solvencia y Rescates `correos_afectados`)

- **Módulos:** Pizarra Escolar (`webapp/src/main.js`), Pizarra Administrativa y Solvencia (`webapp/src/admin.js`), Firebase Authentication REST (`identitytoolkit`), Metadatos SemVer (`webapp/package.json`, `webapp/index.html`, `scripts/ejecutar_corte_nocturno.mjs`).
- **Acciones, Diagnósticos y Decisiones Arquitectónicas:**
  * **Protocolos `correos_afectados` (11 al 15 de Diciembre de 2026):**
    - Regularización de verificación de correo en Firebase Auth (`emailVerified: true`), validación de perfil en Firestore (`usuarios/`) y generación de enlaces directos `PASSWORD_RESET` para `padrebarilla@gmail.com` (`ON15631406`), `rachectorjosemenaguerrero@gmail.com` (`OD13711414`), `ib2016osunar@gmail.com` (`S1360D1414`), `auramarinasaavedradetorres@gmail.com` (`OD13071412`, Libertador), `escuelafranciscoespejo26@gmail.com` (`OD16021405`, Arzobispo Chacón) e `institucionbolivar2000@gmail.com` (`OD00661401`, Alberto Adriani).
  * **Auditoría Forense del Municipio Aricagua y Parte Institucional Real en Vivo (11 y 13 de Diciembre de 2026):**
    - Auditoría cruzada de Aricagua (confirmando 23 planteles y 150 cargos migrados vía RAC 9–11 de noviembre, 0 usuarios registrados en `usuarios/` y 0 matrícula en vivo) y emisión del Parte Institucional Real en Vivo del 13 de diciembre (`1.052 / 1.230` instituciones al 100 %).
  * **Conteo Unificado de Secciones / Aulas en Pizarra Escolar (`webapp/src/main.js`):**
    - Al analizar el caso testigo reportado en video (`OD11171405` - NER NO 585 / Alejandra Ramírez, Arzobispo Chacón), se verificó que la Ficha de Auditoría mostraba `12` secciones (`1` Preescolar + `6` Primaria + `5` Media General Plan `31059`), mientras la Pizarra Escolar mostraba `7` porque `actualizarMetricasPizarraUsuario` solo leía `secciones-planes` cuando `totalSecciones === 0`.
    - Se refactorizó el cálculo por nivel/plan (`countSecKeys`, `countSpNode`) para sumar de forma independiente Inicial (`20000`), Primaria (`21000`), Especial, Adultos y Media General/Técnica sin omitir Media cuando existe Inicial/Primaria ni duplicar alias (`maternal`/`materna`), mostrando **`12`** aulas activas con **0 lecturas adicionales**.
  * **Refuerzo de Persistencia en Vivo de Solvencia (`webapp/src/admin.js`):**
    - Se reforzaron `renderSolvenciaCompleta` y `abrirDetalleSolvenciaMunicipio` aplicando `aplicarSolvenciaMasReciente` si aún no estaba marcada la sincronización en vivo, y se corrigió la llamada de `actualizarSolvenciaEnVivo(null)` para evitar que `munPizarra` filtrase el tablero estadal completo al actualizar en vivo.
  * **Validación y Despliegue:** Aprobado por el Super Administrador (*"Sí, satisfactorios. Súbelo a Firebase"*), compilado con Vite y publicado en Firebase Hosting (`https://sgh-merida.web.app`) conservando el Corte Nocturno del 14 de diciembre (`b99fd92`, `1.071 / 1.227` instituciones solventes).


---

## [Operación Zero-Cost] - 2026-12-26 (Exportación JSON Limpia de `cargos_personal` desde Corte Nocturno Oficial — 1 Lectura Firestore)

- **Contexto y Protección de Cuota Spark:** El Super Administrador solicitó exportar `cargos_personal` a formato `.json` mostrando captura de la consola Firestore con `35 k` lecturas consumidas en las últimas 24 horas (debido al corte nocturno automático de las 5:23 a. m. VET) y solo `2` escrituras en el día. Para proteger el margen restante de la cuota gratuita (`50.000` lecturas/día) sin provocar HTTP `429`, se presentó cuadro comparativo detallado entre el esquema limpio del Corte Nocturno (`70` columnas canónicas unificadas) y el respaldo crudo 1:1 de Firestore (`199` llaves históricas).
- **Ejecución (`scratch/exportar_json_corte_nocturno.mjs`):**
  1. Se obtuvo la llave `AES-256-GCM` desde `configuracion/corte_nocturno` (**1 sola lectura en Firestore**).
  2. Se descargaron y descifraron los `24` paquetes `.bin` del Corte Nocturno de hoy (`2026-12-26T09:23:21.837Z`, `manifiesto.json`) alojados en Firebase Hosting (`0` lecturas adicionales).
  3. Se generó y validó el archivo `consultas/cargos_personal_2026-12-26.json` (`72,31 MB`), con **`29.089` de `29.089` registros activos**, **`70` campos oficiales unificados** (incluidas las 7 columnas pedagógicas del RAC, Bienestar Social y enriquecimiento institucional de planteles), ordenado por Municipio, Código Plantel (DEA) y Apellidos y Nombres.
  4. Se redactó el texto descriptivo oficial de procedencia y estructura del JSON para entregar a otro agente IA.
- **Validación:** Confirmada plena satisfacción por el Super Administrador (*"Sí satisfactorios"*). Sin cambios en código productivo de `webapp/` (versión congelada en `v2.38.23`).
