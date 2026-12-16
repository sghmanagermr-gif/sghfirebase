import { normalizarMunicipio, getVariantesMunicipio } from './geografia.js';
import './personalWizard.js';

window.showLoading = (msg) => {
    const modal = document.getElementById('global-loading-modal');
    if(modal) {
        document.getElementById('global-loading-text').textContent = (msg || 'CARGANDO...').toUpperCase();
        modal.style.display = 'flex';
        modal.style.opacity = '1';
    }
};
window.hideLoading = () => {
    const modal = document.getElementById('global-loading-modal');
    if(modal) {
        modal.style.opacity = '0';
        setTimeout(() => modal.style.display = 'none', 400);
    }
};

import { showToast, showAlert } from './uiUtils.js';
import { obtenerEponimoLimpioPlantel } from './admin.js';

// --- CAPA VISUAL: FORZAR MAYÚSCULAS GLOBALES ---
document.addEventListener('input', (e) => {
    if (e.target.tagName === 'INPUT' && (e.target.type === 'text' || e.target.type === 'search' || !e.target.type)) {
        // Ignorar campos de contraseña (incluso si están en texto visible)
        if (e.target.id.includes('password') || e.target.id.includes('pwd')) return;
        
        const start = e.target.selectionStart;
        const end = e.target.selectionEnd;
        e.target.value = e.target.value.toUpperCase();
        if(e.target.setSelectionRange) e.target.setSelectionRange(start, end);
    } else if (e.target.tagName === 'TEXTAREA') {
        const start = e.target.selectionStart;
        const end = e.target.selectionEnd;
        e.target.value = e.target.value.toUpperCase();
        if(e.target.setSelectionRange) e.target.setSelectionRange(start, end);
    } else if (e.target.tagName === 'INPUT' && e.target.type === 'email') {
        e.target.value = e.target.value.toLowerCase();
    }
});

import { safeSetDoc, safeUpdateDoc, safeAddDoc } from './dbUtils.js';
import { obtenerCatalogoPlanesCompleto } from './catalogosPlanes.js';
import './style.css';
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc, deleteField, onSnapshot, query, where, getDocs, collection } from 'firebase/firestore';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signOut, setPersistence, browserSessionPersistence } from 'firebase/auth';
import { initAuth } from './auth.js';

const firebaseConfig = {
    apiKey: "AIzaSyDSdDRB10kbtor5ROR50AsCxVmk0fOpqFo",
    authDomain: "sgh-merida.firebaseapp.com",
    projectId: "sgh-merida",
    storageBucket: "sgh-merida.firebasestorage.app",
    messagingSenderId: "873672016601",
    appId: "1:873672016601:web:3024d5b94ee3926c8e34c8"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);


// Variables de estado
let dictionaryData = {};
let currentPlantel = null;

// Referencias al DOM
const loginView = document.getElementById('login-view');
const dashboardView = document.getElementById('dashboard-view');
const lockScreen = document.getElementById('lock-screen');
const loginForm = document.getElementById('login-form');
const loginError = document.getElementById('login-error');
const userDisplayName = document.getElementById('user-display-name');
const btnLogout = document.getElementById('btn-logout');
const plantelForm = document.getElementById('plantel-form');

// --- Navegación ---
function showView(viewId) {
    if (window.hideLoading) window.hideLoading();
    const loader = document.getElementById('app-loader');
    if (loader && loader.style.display !== 'none') {
        loader.style.opacity = '0';
        setTimeout(() => {
            loader.style.display = 'none';
            document.body.style.overflow = '';
        }, 400);
    }
    
    // Al usar !important en .view, necesitamos sobreescribir el estilo inline temporalmente
    document.querySelectorAll('.view').forEach(v => {
        v.classList.remove('active');
        v.style.setProperty('display', 'none', 'important');
    });
    
    const target = document.getElementById(viewId);
    if(target) {
        target.classList.add('active');
        target.style.setProperty('display', 'flex', 'important');
    }
}

// Función para buscar un plantel directamente en Firestore
async function findPlantel(codigoDEA) {
    if (!codigoDEA) return null;
    try {
        const docRef = doc(db, 'planteles', codigoDEA.toUpperCase());
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
            const p = docSnap.data();
            p.municipio_nombre = p.municipio;
            p.parroquia_nombre = p.parroquia;
            return p;
        }
    } catch(e) {
        console.error("Error consultando plantel:", e);
    }
    return null;
}

// Load Municipios from Cache or Firestore
async function loadMunicipios() {
    const selectMun = document.getElementById('reg-municipio');
    let muns = JSON.parse(localStorage.getItem('sgh_catalogos_muns'));
    
    if(!muns) {
        try {
            const docSnap = await getDoc(doc(db, 'sistema', 'catalogos_maestros'));
            if(docSnap.exists() && docSnap.data().listas_desplegables) {
                muns = docSnap.data().listas_desplegables.municipios;
                localStorage.setItem('sgh_catalogos_muns', JSON.stringify(muns));
            }
        } catch(e) {
            console.error("Error cargando municipios:", e);
        }
    }

    if(muns && selectMun) {
        selectMun.innerHTML = '<option value="" disabled selected>Seleccione el Municipio</option>';
        muns.forEach(m => {
            const opt = document.createElement('option');
            opt.value = m; opt.textContent = m;
            selectMun.appendChild(opt);
        });
    }
}

// --- Lógica Central de Autenticación (Guardián) ---
initAuth(auth, db, {
  onLogout: () => {
    localStorage.removeItem('sgh_catalogos');
    sessionStorage.removeItem('sgh_despliegue_config');
    document.getElementById('login-form')?.reset();
    
    // Resetear UI del Dashboard para no dejar la "última pantalla" abierta
    if (typeof window.closeSidebar === 'function') {
        window.closeSidebar();
    }
    document.querySelectorAll('.sidebar-btn').forEach(b => {
        if(!b.classList.contains('accordion-btn')) b.classList.remove('active');
    });
    document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
    
    // Forzar Estadísticas como pestaña por defecto
    const btnDash = document.querySelector('[data-target="admin-tab-estadisticas"]');
    if(btnDash) btnDash.classList.add('active');
    const tabDash = document.getElementById('admin-tab-estadisticas');
    if(tabDash) tabDash.classList.add('active');
    
    // Cerrar acordeones
    document.querySelectorAll('.accordion-btn').forEach(b => {
        b.classList.remove('open');
        const arrow = b.querySelector('.arrow');
        if (arrow) arrow.style.transform = 'rotate(0deg)';
    });
    document.querySelectorAll('.accordion-content').forEach(c => {
        c.style.display = 'none';
    });

    showView('login-view');
  },
  onWait: (mensaje, titulo = 'Cuenta en Revisión', authUser = null) => {
    showView('espera-view');
    const tituloEl = document.querySelector('#espera-view h2');
    if (tituloEl) tituloEl.textContent = titulo;
    const msjEl = document.querySelector('#espera-view p');
    if (msjEl) msjEl.innerHTML = mensaje;

    const boxRecup = document.getElementById('box-completar-perfil');
    if (boxRecup) {
      if (authUser) {
        boxRecup.style.display = 'block';
        initRecuperacionPerfil(authUser);
      } else {
        boxRecup.style.display = 'none';
      }
    }

    // Botón para reenviar correo de verificación si el usuario aún no lo ha confirmado
    const boxReenvio = document.getElementById('box-verificacion-reenvio');
    const btnReenviar = document.getElementById('btn-reenviar-verificacion');
    if (boxReenvio) {
      const msjLower = (mensaje || '').toLowerCase();
      const requiereVerificacion = msjLower.includes('verificaci') || msjLower.includes('correo') || (auth.currentUser && !auth.currentUser.emailVerified);
      boxReenvio.style.display = requiereVerificacion ? 'block' : 'none';

      if (btnReenviar) {
        btnReenviar.onclick = async () => {
          if (!auth.currentUser) {
            showToast('Por favor vuelva a iniciar sesión para reenviar la verificación.', 'warning');
            return;
          }
          btnReenviar.disabled = true;
          btnReenviar.innerHTML = '<i class="bi bi-hourglass-split"></i> Enviando...';
          try {
            await sendEmailVerification(auth.currentUser);
            showToast('Correo de verificación reenviado exitosamente. Revise su bandeja y carpeta de Spam.', 'success');
            let cuentaAtras = 60;
            btnReenviar.innerHTML = `<i class="bi bi-clock"></i> Reintentar en ${cuentaAtras}s`;
            const timerReenvio = setInterval(() => {
              cuentaAtras--;
              if (cuentaAtras <= 0) {
                clearInterval(timerReenvio);
                btnReenviar.disabled = false;
                btnReenviar.innerHTML = '<i class="bi bi-envelope-arrow-up"></i> Reenviar Correo de Verificación';
              } else {
                btnReenviar.innerHTML = `<i class="bi bi-clock"></i> Reintentar en ${cuentaAtras}s`;
              }
            }, 1000);
          } catch (eMail) {
            console.error('Error reenviando verificación:', eMail);
            if (eMail.code === 'auth/too-many-requests') {
              showToast('Demasiadas solicitudes. Espere unos minutos antes de intentar de nuevo.', 'warning');
            } else {
              showToast('No se pudo reenviar el correo en este momento. Intente más tarde.', 'error');
            }
            btnReenviar.disabled = false;
            btnReenviar.innerHTML = '<i class="bi bi-envelope-arrow-up"></i> Reenviar Correo de Verificación';
          }
        };
      }
    }
  },

  onLogin: async (userData) => {
      window.sgh_user_data = userData;
      actualizarHeaderUsuarioUnificado(userData?.rol === 'plantadmin');
      if (userData.rol === 'plaadmin' || userData.rol === 'plant' || userData.rol === 'plantadmin') {
        const codPlantel = userData.jerarquia?.plantel_codigo || userData.plantel_codigo || userData.codigo_dependencia;
        const dp = await findPlantel(codPlantel);
        const esPlanta = userData.rol === 'plantadmin' || dp?.es_planta || dp?.denominacion === 'SEDE ADMINISTRATIVA';
        const nombrePlantel = dp ? (dp['nombre-plantel']?.nominal || dp.nombre_plantel || (esPlanta ? "Sede Administrativa" : "Plantel")) : (esPlanta ? "Sede Administrativa" : "Plantel");
        if (userDisplayName) userDisplayName.textContent = `${codPlantel || ''} - ${nombrePlantel}`;
        if (codPlantel) {
          await checkPlantelData(codPlantel);
        } else {
          showView('lock-screen');
        }
      } else {
        if (userDisplayName) userDisplayName.textContent = `${userData.nombre || ''}`;
        showView('lock-screen');
      }
  },

  onAdmin: async (userData) => {
    showView('admin-view');
    import('./admin.js').then(m => m.initAdminDashboard(db, userData));
  }
});

function initRecuperacionPerfil(authUser) {
    const rolSelect = document.getElementById('recup-rol');
    const boxDea = document.getElementById('recup-box-dea');
    const boxPlanta = document.getElementById('recup-box-planta');
    const boxMun = document.getElementById('recup-box-mun');
    const selMun = document.getElementById('recup-municipio');
    const selPlanta = document.getElementById('recup-dependencia-planta');
    const btnGuardar = document.getElementById('btn-completar-perfil');
    const errEl = document.getElementById('recup-error');

    if (selMun && selMun.options.length <= 1) {
        let muns = JSON.parse(localStorage.getItem('sgh_catalogos_muns'));
        if (muns && Array.isArray(muns)) {
            muns.forEach(m => {
                const opt = document.createElement('option');
                opt.value = m;
                opt.textContent = m;
                selMun.appendChild(opt);
            });
        }
    }

    if (rolSelect) {
        rolSelect.onchange = () => {
            if (rolSelect.value === 'munadmin') {
                if (boxDea) boxDea.style.display = 'none';
                if (boxPlanta) boxPlanta.style.display = 'none';
                if (boxMun) boxMun.style.display = 'block';
            } else if (rolSelect.value === 'plantadmin') {
                if (boxDea) boxDea.style.display = 'none';
                if (boxPlanta) boxPlanta.style.display = 'block';
                if (boxMun) boxMun.style.display = 'none';
            } else {
                if (boxDea) boxDea.style.display = 'block';
                if (boxPlanta) boxPlanta.style.display = 'none';
                if (boxMun) boxMun.style.display = 'none';
            }
        };
    }

    if (btnGuardar) {
        btnGuardar.onclick = async () => {
            if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
            const nombre = (document.getElementById('recup-nombre')?.value || '').trim();
            const cedula = (document.getElementById('recup-cedula')?.value || '').trim();
            const telefono = (document.getElementById('recup-telefono')?.value || '').trim();
            const rol = rolSelect ? rolSelect.value : 'plaadmin';
            let dea = (document.getElementById('recup-dea')?.value || '').trim().toUpperCase();
            if (rol === 'plantadmin') {
                dea = (selPlanta ? selPlanta.value : '').trim();
            }
            const mun = selMun ? selMun.value : '';

            if (!nombre || !cedula) {
                if (errEl) {
                    errEl.textContent = 'Por favor ingrese su Nombre y Cédula.';
                    errEl.style.display = 'block';
                }
                return;
            }

            let jerarquia = { estado: 'MERIDA' };
            if (rol === 'plaadmin') {
                if (!dea) {
                    if (errEl) {
                        errEl.textContent = 'Por favor ingrese el Código DEA de su plantel.';
                        errEl.style.display = 'block';
                    }
                    return;
                }
                const dp = await findPlantel(dea);
                if (!dp) {
                    if (errEl) {
                        errEl.textContent = 'El código DEA no existe en la base de datos institucional.';
                        errEl.style.display = 'block';
                    }
                    return;
                }
                const deaUpper = dea.trim().toUpperCase();
                const qPla = query(
                    collection(db, 'usuarios'),
                    where('jerarquia.plantel_codigo', '==', deaUpper)
                );
                const snapPla = await getDocs(qPla);
                const titularPla = snapPla.docs.map(d => ({ id: d.id, ...d.data() }))
                    .find(d => d.id !== authUser.uid && d.rol === 'plaadmin' && (d.estado_aprobacion === 'APROBADO' || d.estado_aprobacion === 'PENDIENTE'));
                if (titularPla) {
                    if (errEl) {
                        const estadoTxt = titularPla.estado_aprobacion === 'APROBADO' ? 'activo y aprobado' : 'en revisión';
                        errEl.innerHTML = `El plantel <b>${deaUpper}</b> ya cuenta con un Director ${estadoTxt} (<b>${titularPla.nombre || titularPla.email}</b>). No se permite duplicar directores por código DEA.`;
                        errEl.style.display = 'block';
                    }
                    return;
                }
                jerarquia.plantel_codigo = deaUpper;
                jerarquia.municipio = dp.municipio || dp.municipio_nombre || '';
            } else if (rol === 'plantadmin') {
                if (!dea) {
                    if (errEl) {
                        errEl.textContent = 'Por favor seleccione la división o dependencia central.';
                        errEl.style.display = 'block';
                    }
                    return;
                }
                const dp = await findPlantel(dea);
                if (!dp) {
                    if (errEl) {
                        errEl.textContent = 'La dependencia central seleccionada no existe en la base de datos.';
                        errEl.style.display = 'block';
                    }
                    return;
                }
                const depUpper = dea.trim().toUpperCase();
                const qPlant = query(
                    collection(db, 'usuarios'),
                    where('jerarquia.plantel_codigo', '==', depUpper)
                );
                const snapPlant = await getDocs(qPlant);
                const titularPlant = snapPlant.docs.map(d => ({ id: d.id, ...d.data() }))
                    .find(d => d.id !== authUser.uid && d.rol === 'plantadmin' && (d.estado_aprobacion === 'APROBADO' || d.estado_aprobacion === 'PENDIENTE'));
                if (titularPlant) {
                    if (errEl) {
                        const estadoTxt = titularPlant.estado_aprobacion === 'APROBADO' ? 'activo y aprobado' : 'en revisión';
                        errEl.innerHTML = `La dependencia <b>${depUpper}</b> ya cuenta con un Jefe de División ${estadoTxt} (<b>${titularPlant.nombre || titularPlant.email}</b>). No se permite duplicar usuarios por código de dependencia.`;
                        errEl.style.display = 'block';
                    }
                    return;
                }
                jerarquia.plantel_codigo = depUpper;
                jerarquia.municipio = 'LIBERTADOR';
                jerarquia.parroquia = 'SAGRARIO';
                jerarquia.plantel_nombre = dp['nombre-plantel']?.nominal || dp.nombre_plantel || 'SEDE ADMINISTRATIVA';
            } else if (rol === 'munadmin') {
                if (!mun) {
                    if (errEl) {
                        errEl.textContent = 'Por favor seleccione el municipio.';
                        errEl.style.display = 'block';
                    }
                    return;
                }
                const variantes = getVariantesMunicipio(mun);
                const qMun = query(
                    collection(db, 'usuarios'),
                    where('rol', '==', 'munadmin'),
                    where('jerarquia.municipio', 'in', variantes)
                );
                const snapMun = await getDocs(qMun);
                const titular = snapMun.docs.map(d => ({ id: d.id, ...d.data() }))
                    .find(d => d.id !== authUser.uid && (d.estado_aprobacion === 'APROBADO' || d.estado_aprobacion === 'PENDIENTE'));
                if (titular) {
                    if (errEl) {
                        const estadoTxt = titular.estado_aprobacion === 'APROBADO' ? 'activo y aprobado' : 'en revisión';
                        errEl.innerHTML = `El municipio <b>${mun}</b> ya cuenta con un Coordinador Municipal ${estadoTxt} (<b>${titular.nombre || titular.email}</b>). No se permite duplicar coordinadores.`;
                        errEl.style.display = 'block';
                    }
                    return;
                }
                jerarquia.municipio = mun;
            }

            try {
                btnGuardar.disabled = true;
                btnGuardar.textContent = 'Guardando perfil...';
                await safeSetDoc(doc(db, 'usuarios', authUser.uid), {
                    nombre,
                    cedula,
                    telefono,
                    email: authUser.email,
                    rol,
                    jerarquia,
                    estado_aprobacion: 'PENDIENTE',
                    creado_el: new Date().toISOString()
                });

                await showAlert("¡Ficha Creada!", "Su perfil institucional ha sido registrado con éxito. Su cuenta se encuentra en revisión para aprobación por su superior.", "success");
                window.location.reload();
            } catch (saveErr) {
                console.error("Error guardando perfil recuperado:", saveErr);
                if (errEl) {
                    errEl.textContent = 'Error al guardar los datos: ' + (saveErr.message || 'Intente de nuevo.');
                    errEl.style.display = 'block';
                }
                btnGuardar.disabled = false;
                btnGuardar.textContent = 'Guardar Perfil y Enviar a Revisión';
            }
        };
    }
}

// Toggle Password Visibility
const togglePwd = (toggleBtnId, inputId) => {
    const btn = document.getElementById(toggleBtnId);
    const inp = document.getElementById(inputId);
    if(btn && inp) {
        btn.addEventListener('click', () => {
            if(inp.type === 'password') {
                inp.type = 'text';
                btn.textContent = '🙈';
            } else {
                inp.type = 'password';
                btn.textContent = '👁️';
            }
        });
    }
}
togglePwd('toggle-login-pwd', 'login-password');
togglePwd('toggle-reg-pwd', 'reg-password');

// Switch Login/Register
document.getElementById('link-go-register')?.addEventListener('click', () => {
    showView('register-view');
    loadMunicipios();
});
document.getElementById('link-go-login')?.addEventListener('click', () => {
    showView('login-view');
});

// Dynamic form fields for Registration
document.getElementById('reg-rol')?.addEventListener('change', (e) => {
    const rol = e.target.value;
    document.getElementById('dynamic-munadmin')?.classList.add('hidden');
    document.getElementById('dynamic-plaadmin')?.classList.add('hidden');
    document.getElementById('dynamic-plantadmin')?.classList.add('hidden');
    if (document.getElementById('reg-municipio')) document.getElementById('reg-municipio').required = false;
    if (document.getElementById('reg-codigo-dea')) document.getElementById('reg-codigo-dea').required = false;
    if (document.getElementById('reg-dependencia-planta')) document.getElementById('reg-dependencia-planta').required = false;

    if(rol === 'munadmin') {
        document.getElementById('dynamic-munadmin')?.classList.remove('hidden');
        document.getElementById('reg-municipio').required = true;
    } else if(rol === 'plaadmin') {
        document.getElementById('dynamic-plaadmin')?.classList.remove('hidden');
        document.getElementById('reg-codigo-dea').required = true;
        const inpDea = document.getElementById('reg-codigo-dea');
        if (inpDea) {
            inpDea.placeholder = 'Código DEA del Plantel (Ej. OD01771401)';
        }
    } else if(rol === 'plantadmin') {
        document.getElementById('dynamic-plantadmin')?.classList.remove('hidden');
        document.getElementById('reg-dependencia-planta').required = true;
    }
});

// Botón de Cerrar Sesión (Sala Espera)
document.getElementById('btn-logout-espera')?.addEventListener('click', async () => {
    await signOut(auth);
});


// ==========================================
// LÓGICA DE RECUPERACIÓN DE CONTRASEÑA (ZERO-COST FIREBASE)
// ==========================================
const modalRecuperarPwd = document.getElementById('modal-recuperar-pwd');
const linkForgotPwd = document.getElementById('link-forgot-pwd');
const btnCerrarRecuperarPwd = document.getElementById('btn-cerrar-recuperar-pwd');
const formRecuperarPwd = document.getElementById('form-recuperar-pwd');
const inpRecuperarEmail = document.getElementById('recuperar-email');
const divRecuperarMsg = document.getElementById('recuperar-msg');
const btnEnviarRecuperar = document.getElementById('btn-enviar-recuperar');

let recuperarTimer = null;

function limpiarTimerRecuperar() {
    if (recuperarTimer) {
        clearInterval(recuperarTimer);
        recuperarTimer = null;
    }
}

function abrirModalRecuperarPwd() {
    limpiarTimerRecuperar();
    if (!modalRecuperarPwd) return;
    if (formRecuperarPwd) formRecuperarPwd.style.display = 'flex';
    // Si el usuario ya escribió algo en el campo de email del login, prellenarlo
    const loginEmailVal = document.getElementById('login-email')?.value?.trim();
    if (loginEmailVal && inpRecuperarEmail) {
        inpRecuperarEmail.value = loginEmailVal;
    }
    if (divRecuperarMsg) {
        divRecuperarMsg.style.display = 'none';
        divRecuperarMsg.innerHTML = '';
    }
    if (btnEnviarRecuperar) {
        btnEnviarRecuperar.disabled = false;
        btnEnviarRecuperar.textContent = 'Enviar Enlace de Recuperación';
    }
    modalRecuperarPwd.style.display = 'flex';
    setTimeout(() => inpRecuperarEmail?.focus(), 80);
}

function cerrarModalRecuperarPwd() {
    limpiarTimerRecuperar();
    if (!modalRecuperarPwd) return;
    modalRecuperarPwd.style.display = 'none';
    if (formRecuperarPwd) formRecuperarPwd.style.display = 'flex';
}

linkForgotPwd?.addEventListener('click', (e) => {
    e.preventDefault();
    abrirModalRecuperarPwd();
});

btnCerrarRecuperarPwd?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    cerrarModalRecuperarPwd();
});

modalRecuperarPwd?.addEventListener('click', (e) => {
    if (e.target === modalRecuperarPwd) {
        cerrarModalRecuperarPwd();
    }
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalRecuperarPwd && modalRecuperarPwd.style.display === 'flex') {
        cerrarModalRecuperarPwd();
    }
});

formRecuperarPwd?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = inpRecuperarEmail?.value?.trim();
    if (!email) return;

    try {
        limpiarTimerRecuperar();
        btnEnviarRecuperar.disabled = true;
        btnEnviarRecuperar.textContent = 'Enviando enlace seguro...';
        divRecuperarMsg.style.display = 'none';

        await sendPasswordResetEmail(auth, email);

        // Ocultar formulario para darle protagonismo a la confirmación
        if (formRecuperarPwd) formRecuperarPwd.style.display = 'none';

        divRecuperarMsg.style.display = 'block';
        divRecuperarMsg.style.background = 'rgba(16, 185, 129, 0.15)';
        divRecuperarMsg.style.border = '1px solid #10b981';
        divRecuperarMsg.style.color = '#065f46';
        divRecuperarMsg.innerHTML = `
            <div style="font-weight: bold; margin-bottom: 6px; font-size: 1rem;">✅ ¡Enlace enviado con éxito!</div>
            <div style="margin-bottom: 12px; line-height: 1.4; color: var(--text-main, #1e293b);">
                Hemos enviado un correo a <b>${email}</b>. Revisa tu bandeja de entrada (y tu carpeta de Spam o Correo no deseado) para definir tu nueva contraseña.
            </div>
            <div id="recuperar-countdown" style="font-size: 0.88rem; color: #047857; margin-bottom: 12px;">
                Volviendo al inicio de sesión en <b id="countdown-secs">5</b> segundos...
            </div>
            <div>
                <a id="link-volver-login" style="display: inline-block; font-weight: 600; text-decoration: underline; cursor: pointer; color: var(--primary-color, #1e3a8a); font-size: 0.92rem;">
                    ← Volver al Inicio de Sesión ahora
                </a>
            </div>
        `;

        document.getElementById('link-volver-login')?.addEventListener('click', (ev) => {
            ev.preventDefault();
            cerrarModalRecuperarPwd();
        });

        let remaining = 5;
        recuperarTimer = setInterval(() => {
            remaining--;
            const countEl = document.getElementById('countdown-secs');
            if (countEl) countEl.textContent = remaining;
            if (remaining <= 0) {
                limpiarTimerRecuperar();
                cerrarModalRecuperarPwd();
            }
        }, 1000);

    } catch (err) {
        console.error('Error enviando enlace de recuperación:', err);
        if (formRecuperarPwd) formRecuperarPwd.style.display = 'flex';
        divRecuperarMsg.style.display = 'block';
        divRecuperarMsg.style.background = 'rgba(239, 68, 68, 0.15)';
        divRecuperarMsg.style.border = '1px solid #ef4444';
        divRecuperarMsg.style.color = '#991b1b';

        let msg = 'Ocurrió un inconveniente al enviar el enlace. Por favor, intenta de nuevo.';
        if (err.code === 'auth/user-not-found') {
            msg = 'No existe ningún usuario registrado con este correo electrónico.';
        } else if (err.code === 'auth/invalid-email') {
            msg = 'El formato del correo electrónico ingresado no es válido.';
        } else if (err.code === 'auth/too-many-requests') {
            msg = 'Demasiadas solicitudes en poco tiempo. Por seguridad de tu cuenta, espera unos minutos antes de intentar de nuevo.';
        } else if (err.code === 'auth/network-request-failed') {
            msg = 'Error de conexión a internet. Verifica tu red e intenta nuevamente.';
        }

        divRecuperarMsg.innerHTML = `<div style="font-weight: bold;">⚠️ ${msg}</div>`;
        btnEnviarRecuperar.disabled = false;
        btnEnviarRecuperar.textContent = 'Intentar de Nuevo';
    }
});

// --- Lógica del Login ---
document.getElementById('login-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const loginError = document.getElementById('login-error');

  try {
    loginError.style.display = 'none';
    const btn = document.querySelector('#login-form button[type="submit"]');
    btn.innerHTML = 'Verificando...'; btn.disabled = true; window.showLoading("Autenticando y verificando permisos...");
    const loginFormElements = document.getElementById('login-form').querySelectorAll('input, button.toggle-password');
    loginFormElements.forEach(el => el.disabled = true);
    const linkRegister = document.getElementById('link-go-register');
    const linkForgot = document.getElementById('link-forgot-pwd');
    if (linkRegister) { linkRegister.style.pointerEvents = 'none'; linkRegister.style.opacity = '0.5'; }
    if (linkForgot) { linkForgot.style.pointerEvents = 'none'; linkForgot.style.opacity = '0.5'; }

    await setPersistence(auth, browserSessionPersistence);
    
    await signInWithEmailAndPassword(auth, email, password);
  } catch (error) {
    loginError.textContent = "Credenciales inválidas.";
    loginError.style.display = 'block';
  } finally {
        const btn = document.querySelector('#login-form button[type="submit"]');
        if(btn) {
            btn.innerHTML = 'Iniciar Sesión';
            btn.disabled = false;
            const loginFormElements = document.getElementById('login-form').querySelectorAll('input, button.toggle-password');
            loginFormElements.forEach(el => el.disabled = false);
            const linkRegister = document.getElementById('link-go-register');
            const linkForgot = document.getElementById('link-forgot-pwd');
            if (linkRegister) { linkRegister.style.pointerEvents = 'auto'; linkRegister.style.opacity = '1'; }
            if (linkForgot) { linkForgot.style.pointerEvents = 'auto'; linkForgot.style.opacity = '1'; }
        }
        // Solo quitamos el modal aquí si hubo un error visible. Si no hay error, el modal se quita al cambiar de pantalla.
        if (loginError.style.display === 'block') {
            window.hideLoading();
        }
    }
});

// --- Lógica del Registro ---
document.getElementById('register-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btn-submit-register');
    const err = document.getElementById('register-error');
    err.style.display = 'none';
    btn.disabled = true;
    btn.innerHTML = 'Registrando...'; window.showLoading("Creando cuenta y asignando rol...");
    // Inhabilitar campos
    const regForm = document.getElementById('register-form');
    const formElements = regForm.querySelectorAll('input, select');
    formElements.forEach(el => el.disabled = true);
    const linkLogin = document.getElementById('link-go-login');
    if (linkLogin) { linkLogin.style.pointerEvents = 'none'; linkLogin.style.opacity = '0.5'; }

    const nombre = document.getElementById('reg-nombre').value.trim();
    const cedula = document.getElementById('reg-cedula').value.trim();
    const telefono = document.getElementById('reg-telefono').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const pwd = document.getElementById('reg-password').value;
    const rol = document.getElementById('reg-rol').value;
    let municipio = document.getElementById('reg-municipio').value || "";
    let dea = (document.getElementById('reg-codigo-dea')?.value || '').trim().toUpperCase();
    if (rol === 'plantadmin') {
        dea = (document.getElementById('reg-dependencia-planta')?.value || '').trim();
    }
    const deaErr = document.getElementById('reg-dea-error');
    if (deaErr) deaErr.style.display = 'none';
    const plantaErr = document.getElementById('reg-planta-error');
    if (plantaErr) plantaErr.style.display = 'none';

    try {
        let dp = null;
        if(rol === 'plaadmin') {
            dp = await findPlantel(dea);
            if(!dp) {
                if (deaErr) {
                    deaErr.textContent = "El código DEA no existe en la base de datos.";
                    deaErr.style.display = 'block';
                }
                throw new Error("Invalid DEA");
            }
            municipio = dp.municipio || dp.municipio_nombre || '';
        } else if(rol === 'plantadmin') {
            if (!dea) {
                if (plantaErr) {
                    plantaErr.textContent = "Debe seleccionar una división o dependencia central.";
                    plantaErr.style.display = 'block';
                }
                throw new Error("Invalid Planta");
            }
            dp = await findPlantel(dea);
            if(!dp) {
                if (plantaErr) {
                    plantaErr.textContent = "La dependencia central seleccionada no existe en la base de datos.";
                    plantaErr.style.display = 'block';
                }
                throw new Error("Invalid Planta");
            }
            municipio = 'LIBERTADOR';
        }

        const cred = await createUserWithEmailAndPassword(auth, email, pwd);

        // --- BARRERA INSTITUCIONAL: ÚNICO COORDINADOR MUNICIPAL (munadmin) ---
        if (rol === 'munadmin') {
            const variantes = getVariantesMunicipio(municipio);
            const qMun = query(
                collection(db, 'usuarios'),
                where('rol', '==', 'munadmin'),
                where('jerarquia.municipio', 'in', variantes)
            );
            const snapMun = await getDocs(qMun);
            const titular = snapMun.docs.map(d => ({ id: d.id, ...d.data() }))
                .find(d => d.id !== cred.user.uid && (d.estado_aprobacion === 'APROBADO' || d.estado_aprobacion === 'PENDIENTE'));

            if (titular) {
                // Eliminar la credencial recién creada en Auth para no dejar huérfanos
                try {
                    await cred.user.delete();
                } catch(eDel) {
                    console.warn("Aviso al eliminar cuenta duplicada en Auth:", eDel);
                    await signOut(auth);
                }
                const estadoTxt = titular.estado_aprobacion === 'APROBADO' ? 'activo y aprobado' : 'en proceso de validación';
                const nombreTitular = titular.nombre || 'otro funcionario';
                await showAlert(
                    "Municipio Ya Cuenta con Coordinador",
                    `El municipio <b>${municipio}</b> ya cuenta con un Coordinador Municipal ${estadoTxt} (<b>${nombreTitular}</b>).<br><br>Por políticas institucionales del CDCE Mérida, no se permite más de un Coordinador Municipal para el mismo municipio. Si usted es el nuevo titular designado, por favor comuníquese con la Zona Educativa para su asignación.`,
                    "warning"
                );
                return;
            }
        }

        // --- BARRERA INSTITUCIONAL: ÚNICO DIRECTOR DE PLANTEL (plaadmin) ---
        if (rol === 'plaadmin') {
            const deaUpper = dea.trim().toUpperCase();
            const qPla = query(
                collection(db, 'usuarios'),
                where('jerarquia.plantel_codigo', '==', deaUpper)
            );
            const snapPla = await getDocs(qPla);
            const titularPla = snapPla.docs.map(d => ({ id: d.id, ...d.data() }))
                .find(d => d.id !== cred.user.uid && d.rol === 'plaadmin' && (d.estado_aprobacion === 'APROBADO' || d.estado_aprobacion === 'PENDIENTE'));

            if (titularPla) {
                try {
                    await cred.user.delete();
                } catch(eDel) {
                    console.warn("Aviso al eliminar cuenta duplicada en Auth:", eDel);
                    await signOut(auth);
                }
                const estadoTxt = titularPla.estado_aprobacion === 'APROBADO' ? 'activo y aprobado' : 'en proceso de validación';
                const nombreTitular = titularPla.nombre || 'otro directivo';
                const emailTitular = titularPla.email ? ` (${titularPla.email})` : '';
                await showAlert(
                    "Plantel Ya Cuenta con Director",
                    `El plantel con código DEA <b>${deaUpper}</b> ya cuenta con un Director ${estadoTxt}: <b>${nombreTitular}</b>${emailTitular}.<br><br>Por políticas institucionales del CDCE Mérida, no se permite más de un Director activo para el mismo código DEA. Si usted es el nuevo directivo designado o requiere actualizar su correo de acceso, por favor comuníquese con su Coordinador Municipal o la Sala Técnica del CDCE Mérida.`,
                    "warning"
                );
                return;
            }
        }

        // --- BARRERA INSTITUCIONAL: ÚNICO JEFE DE DIVISIÓN (plantadmin) ---
        if (rol === 'plantadmin') {
            const depUpper = dea.trim().toUpperCase();
            const qPlant = query(
                collection(db, 'usuarios'),
                where('jerarquia.plantel_codigo', '==', depUpper)
            );
            const snapPlant = await getDocs(qPlant);
            const titularPlant = snapPlant.docs.map(d => ({ id: d.id, ...d.data() }))
                .find(d => d.id !== cred.user.uid && d.rol === 'plantadmin' && (d.estado_aprobacion === 'APROBADO' || d.estado_aprobacion === 'PENDIENTE'));

            if (titularPlant) {
                try {
                    await cred.user.delete();
                } catch(eDel) {
                    console.warn("Aviso al eliminar cuenta duplicada en Auth:", eDel);
                    await signOut(auth);
                }
                const estadoTxt = titularPlant.estado_aprobacion === 'APROBADO' ? 'activo y aprobado' : 'en proceso de validación';
                const nombreTitular = titularPlant.nombre || 'otro funcionario';
                const emailTitular = titularPlant.email ? ` (${titularPlant.email})` : '';
                await showAlert(
                    "Dependencia Ya Cuenta con Jefe de División",
                    `La dependencia central con código <b>${depUpper}</b> ya cuenta con un Jefe de División ${estadoTxt}: <b>${nombreTitular}</b>${emailTitular}.<br><br>Por políticas institucionales, no se permite más de un usuario activo para el mismo código de dependencia. Si usted es el nuevo titular designado, por favor comuníquese con la Dirección de Zona o Gestión Humana.`,
                    "warning"
                );
                return;
            }
        }

        // --- BARRERA INSTITUCIONAL: CÉDULA ÚNICA Y GESTIÓN MULTI-PLANTEL ---
        if (cedula) {
            const cleanCedula = cedula.trim().toUpperCase();
            const qCed = query(
                collection(db, 'usuarios'),
                where('cedula', '==', cleanCedula)
            );
            const snapCed = await getDocs(qCed);
            const cuentasExistentes = snapCed.docs.map(d => ({ id: d.id, ...d.data() }))
                .filter(d => d.id !== cred.user.uid && (d.estado_aprobacion === 'APROBADO' || d.estado_aprobacion === 'PENDIENTE'));

            if (cuentasExistentes.length > 0) {
                // Caso Directores (plaadmin): Se permite la misma cédula para directores a cargo de múltiples planteles (códigos DEA distintos)
                if (rol === 'plaadmin') {
                    const deaUpper = (dea || '').trim().toUpperCase();
                    const cuentaMismoPlantel = cuentasExistentes.find(d => d.rol === 'plaadmin' && d.jerarquia?.plantel_codigo === deaUpper);
                    if (cuentaMismoPlantel) {
                        try {
                            await cred.user.delete();
                        } catch(eDel) {
                            console.warn("Aviso al eliminar cuenta duplicada en Auth:", eDel);
                            await signOut(auth);
                        }
                        await showAlert(
                            "Cuenta Ya Registrada Para Este Plantel",
                            `La cédula <b>${cleanCedula}</b> ya posee una cuenta registrada para el plantel <b>${deaUpper}</b> bajo el correo <b>${cuentaMismoPlantel.email}</b>.<br><br>No es necesario registrarse dos veces para la misma institución. Si no recuerda su clave, utilice la opción de recuperación de contraseña.`,
                            "warning"
                        );
                        return;
                    }
                    // Si la cuenta existente es para otro plantel diferente, se autoriza el registro institucional multi-plantel
                } else {
                    // Para otros roles institucionales (ej: munadmin), la cédula debe ser estrictamente única
                    const titularCed = cuentasExistentes[0];
                    try {
                        await cred.user.delete();
                    } catch(eDel) {
                        console.warn("Aviso al eliminar cuenta duplicada en Auth:", eDel);
                        await signOut(auth);
                    }
                    await showAlert(
                        "Cédula Ya Registrada",
                        `La cédula de identidad <b>${cleanCedula}</b> ya se encuentra registrada en el sistema bajo la cuenta <b>${titularCed.email}</b>.<br><br>No se permite registrar múltiples cuentas con la misma cédula para este rol.`,
                        "warning"
                    );
                    return;
                }
            }
        }

        let jerarquia = { estado: "MERIDA" };
        if(rol === 'munadmin') {
            jerarquia.municipio = municipio;
        } else if(rol === 'plaadmin' || rol === 'plantadmin') {
            jerarquia.municipio = municipio || (rol === 'plantadmin' ? 'LIBERTADOR' : '');
            jerarquia.plantel_codigo = dea;
            if (rol === 'plantadmin') {
                jerarquia.parroquia = 'SAGRARIO';
                jerarquia.plantel_nombre = dp?.['nombre-plantel']?.nominal || dp?.nombre_plantel || 'SEDE ADMINISTRATIVA';
            }
        }

        // Blindaje Crítico: Guardar en Firestore ANTES del correo para que la cuenta nunca quede huérfana
        await safeSetDoc(doc(db, 'usuarios', cred.user.uid), {
            nombre,
            cedula,
            telefono,
            email,
            rol,
            jerarquia,
            estado_aprobacion: "PENDIENTE",
            creado_el: new Date().toISOString()
        });

        // Intentar envío de correo sin romper el flujo si el servicio de email está ocupado
        try {
            await sendEmailVerification(cred.user);
        } catch(mailErr) {
            console.warn("Aviso al enviar verificación de correo:", mailErr);
        }

        if (rol === 'plantadmin') {
            const nomDep = dp?.['nombre-plantel']?.nominal || dp?.nombre_plantel || "Dependencia Central";
            await showAlert(
                "¡Solicitud Enviada con Éxito!",
                `Su registro para la <b>${nomDep}</b> ha sido recibido con éxito.<br><br>Su solicitud pasará a revisión de la <b>Dirección de Zona Educativa / Gestión Humana</b>. Una vez aprobada en el sistema, su acceso a la nómina y despacho quedará activo de forma inmediata.`,
                "success"
            );
        } else {
            await showAlert(
                "¡Registro Exitoso!",
                "Su solicitud ha sido registrada con éxito y está en espera de validación por su Coordinador Municipal. Una vez aprobada, su acceso quedará activo automáticamente.",
                "success"
            );
        }
        await signOut(auth);

    } catch (error) {
        if(error.message !== "Invalid DEA" && error.message !== "Invalid Planta") {
            console.error(error);
            if(error.code === 'auth/email-already-in-use') {
                try {
                    // Auto-recuperación de cuenta huérfana: si ya existe en Auth pero no tiene ficha en Firestore
                    const signInCred = await signInWithEmailAndPassword(auth, email, pwd);
                    const userDocSnap = await getDoc(doc(db, 'usuarios', signInCred.user.uid));
                    if (!userDocSnap.exists()) {
                        if (rol === 'munadmin') {
                            const variantes = getVariantesMunicipio(municipio);
                            const snapMun = await getDocs(query(collection(db, 'usuarios'), where('rol', '==', 'munadmin'), where('jerarquia.municipio', 'in', variantes)));
                            const titularMun = snapMun.docs.map(d => ({ id: d.id, ...d.data() })).find(d => d.id !== signInCred.user.uid && (d.estado_aprobacion === 'APROBADO' || d.estado_aprobacion === 'PENDIENTE'));
                            if (titularMun) {
                                await signOut(auth);
                                await showAlert("Municipio Ya Cuenta con Coordinador", `El municipio <b>${municipio}</b> ya cuenta con un coordinador registrado.`, "warning");
                                return;
                            }
                        } else if (rol === 'plaadmin') {
                            const deaUpper = dea.trim().toUpperCase();
                            const snapPla = await getDocs(query(collection(db, 'usuarios'), where('jerarquia.plantel_codigo', '==', deaUpper)));
                            const titularPla = snapPla.docs.map(d => ({ id: d.id, ...d.data() })).find(d => d.id !== signInCred.user.uid && d.rol === 'plaadmin' && (d.estado_aprobacion === 'APROBADO' || d.estado_aprobacion === 'PENDIENTE'));
                            if (titularPla) {
                                await signOut(auth);
                                await showAlert("Plantel Ya Cuenta con Director", `El plantel con código DEA <b>${deaUpper}</b> ya cuenta con un director registrado.`, "warning");
                                return;
                            }
                        } else if (rol === 'plantadmin') {
                            const depUpper = dea.trim().toUpperCase();
                            const snapPlant = await getDocs(query(collection(db, 'usuarios'), where('jerarquia.plantel_codigo', '==', depUpper)));
                            const titularPlant = snapPlant.docs.map(d => ({ id: d.id, ...d.data() })).find(d => d.id !== signInCred.user.uid && d.rol === 'plantadmin' && (d.estado_aprobacion === 'APROBADO' || d.estado_aprobacion === 'PENDIENTE'));
                            if (titularPlant) {
                                await signOut(auth);
                                await showAlert("Dependencia Ya Cuenta con Jefe", `La dependencia central con código <b>${depUpper}</b> ya cuenta con un jefe de división registrado.`, "warning");
                                return;
                            }
                        }

                        let jerarquia = { estado: "MERIDA" };
                        if(rol === 'munadmin') {
                            jerarquia.municipio = municipio;
                        } else if(rol === 'plaadmin' || rol === 'plantadmin') {
                            jerarquia.municipio = municipio || (rol === 'plantadmin' ? 'LIBERTADOR' : '');
                            jerarquia.plantel_codigo = dea;
                            if (rol === 'plantadmin') {
                                jerarquia.parroquia = 'SAGRARIO';
                                jerarquia.plantel_nombre = dp?.['nombre-plantel']?.nominal || dp?.nombre_plantel || 'SEDE ADMINISTRATIVA';
                            }
                        }
                        await safeSetDoc(doc(db, 'usuarios', signInCred.user.uid), {
                            nombre,
                            cedula,
                            telefono,
                            email,
                            rol,
                            jerarquia,
                            estado_aprobacion: "PENDIENTE",
                            creado_el: new Date().toISOString()
                        });
                        await signOut(auth);
                        await showAlert("¡Ficha Creada!", "Su cuenta de acceso ya existía y ahora se ha completado su perfil institucional con éxito. Su solicitud está en espera de aprobación.", "success");
                        return;
                    } else {
                        await signOut(auth);
                        err.textContent = "El correo ya se encuentra registrado con un perfil activo. Inicie sesión directamente.";
                        err.style.display = 'block';
                        return;
                    }
                } catch(eRecovery) {
                    console.warn("Intento de auto-recuperación falló:", eRecovery);
                    err.textContent = "El correo ya está en uso. Inicie sesión con su contraseña.";
                    err.style.display = 'block';
                    return;
                }
            } else {
                err.textContent = "Error al registrarse. Revise sus datos e intente de nuevo.";
                err.style.display = 'block';
            }
        }
    } finally {
        window.hideLoading();
        btn.disabled = false;
        btn.innerHTML = 'Registrarse';
        const formElements = document.getElementById('register-form').querySelectorAll('input, select');
    formElements.forEach(el => el.disabled = false);
    const linkLogin = document.getElementById('link-go-login');
    if (linkLogin) { linkLogin.style.pointerEvents = 'auto'; linkLogin.style.opacity = '1'; }
    }
});


// --- Lógica Dinámica de Matrícula (Fase 2) ---


function _distribuirSecciones(numSec, numGrados) {
    const base = Math.floor(numSec / numGrados);
    const resto = numSec % numGrados;
    const dist = [];
    for (let g = 0; g < numGrados; g++) {
        dist.push(base + (g < resto ? 1 : 0));
    }
    return dist;
}

function _letraGrupo(s) {
    if (s < 0) return 'A';
    if (s >= 26) return String.fromCharCode(65 + (s % 26));
    return String.fromCharCode(65 + s);
}

function _renderCajasInicial(tipo, numSec) {
    const cont = document.getElementById('cont-dinamico-' + tipo);
    if (!cont) return;
    
    numSec = Math.min(Math.max(0, parseInt(numSec) || 0), 10);
    
    // Preservar valores previos ingresados por el usuario
    const valoresPrevios = {};
    cont.querySelectorAll('.mat-input.mat-' + tipo).forEach(inp => {
        if (inp.value && inp.dataset.grupo && inp.dataset.sexo) {
            valoresPrevios[inp.dataset.grupo + '_' + inp.dataset.sexo] = inp.value;
        }
    });

    if (numSec === 0) {
        cont.innerHTML = '';
        if (typeof recalcularMatriculaTotalUI === 'function') recalcularMatriculaTotalUI();
        return;
    }

    let html = '<div style="margin-top: 15px;">';
    html += '<h4 style="font-size: 0.9rem; color: #475569; margin-bottom: 10px; text-transform: capitalize;">' + tipo + '</h4>';
    html += '<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 15px;">';

    for (let i = 0; i < numSec; i++) {
        const letra = numSec === 1 ? 'U' : _letraGrupo(i);
        const ident = tipo + '-' + letra;
        
        html += '<div style="border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; background: #f8fafc;">';
        html += '  <h5 style="margin: 0 0 8px; font-size: 0.85rem; color: #1e293b; text-align: center;">Grupo ' + letra + '</h5>';
        html += '  <div style="display: flex; gap: 10px;">';
        html += '    <div style="flex: 1;">';
        html += '      <label style="font-size: 0.65rem; color: #64748b; display: block; text-align: center;">FEM</label>';
        html += '      <input type="number" class="mat-input mat-' + tipo + '" data-grupo="' + ident + '" data-sexo="F" min="0" value="" style="width: 100%; padding: 0.3rem; text-align: center; border: 1px solid #cbd5e1; border-radius: 4px;">';
        html += '    </div>';
        html += '    <div style="flex: 1;">';
        html += '      <label style="font-size: 0.65rem; color: #64748b; display: block; text-align: center;">MAS</label>';
        html += '      <input type="number" class="mat-input mat-' + tipo + '" data-grupo="' + ident + '" data-sexo="M" min="0" value="" style="width: 100%; padding: 0.3rem; text-align: center; border: 1px solid #cbd5e1; border-radius: 4px;">';
        html += '    </div>';
        html += '  </div>';
        html += '</div>';
    }
    
    html += '</div></div>';
    cont.innerHTML = html;

    // Restaurar valores previos con soporte bidireccional U <-> A
    Object.keys(valoresPrevios).forEach(key => {
        const [grupo, sexo] = key.split('_');
        let inp = cont.querySelector(`.mat-input.mat-${tipo}[data-grupo="${grupo}"][data-sexo="${sexo}"]`);
        if (!inp) {
            if (grupo.endsWith('U')) {
                const alt = grupo.replace(/U$/, 'A');
                inp = cont.querySelector(`.mat-input.mat-${tipo}[data-grupo="${alt}"][data-sexo="${sexo}"]`);
            } else if (grupo.endsWith('A')) {
                const alt = grupo.replace(/A$/, 'U');
                inp = cont.querySelector(`.mat-input.mat-${tipo}[data-grupo="${alt}"][data-sexo="${sexo}"]`);
            }
        }
        if (inp && !inp.value) inp.value = valoresPrevios[key];
    });

    if (typeof recalcularMatriculaTotalUI === 'function') recalcularMatriculaTotalUI();
}

function _renderCajasPrimaria(config = null) {
    const cont = document.getElementById('cont-dinamico-primaria');
    if (!cont) return;

    let dist = [0, 0, 0, 0, 0, 0];

    if (Array.isArray(config)) {
        for (let i = 0; i < 6; i++) {
            dist[i] = Math.min(Math.max(0, parseInt(config[i]) || 0), 10);
            const inp = document.querySelector(`.sec-pri-grado-input[data-grado="${i + 1}"]`);
            if (inp) inp.value = dist[i] > 0 ? dist[i] : '';
        }
    } else if (typeof config === 'object' && config !== null) {
        for (let i = 0; i < 6; i++) {
            dist[i] = Math.min(Math.max(0, parseInt(config[String(i + 1)] || config[i + 1]) || 0), 10);
            const inp = document.querySelector(`.sec-pri-grado-input[data-grado="${i + 1}"]`);
            if (inp) inp.value = dist[i] > 0 ? dist[i] : '';
        }
    } else if (typeof config === 'number') {
        const d = _distribuirSecciones(Math.min(config, 60), 6);
        for (let i = 0; i < 6; i++) {
            dist[i] = Math.min(d[i], 10);
            const inp = document.querySelector(`.sec-pri-grado-input[data-grado="${i + 1}"]`);
            if (inp) inp.value = dist[i] > 0 ? dist[i] : '';
        }
    } else {
        // Leer directamente desde los 6 inputs de grado
        for (let i = 0; i < 6; i++) {
            const inp = document.querySelector(`.sec-pri-grado-input[data-grado="${i + 1}"]`);
            dist[i] = Math.min(Math.max(0, parseInt(inp?.value) || 0), 10);
        }
    }

    const totalSec = dist.reduce((a, b) => a + b, 0);
    const secPri = document.getElementById('secPri');
    if (secPri) secPri.value = totalSec;
    const lblTot = document.getElementById('lbl-tot-sec-pri');
    if (lblTot) lblTot.textContent = totalSec;

    // Preservar valores previos ingresados por el usuario
    const valoresPrevios = {};
    cont.querySelectorAll('.mat-input.mat-primaria').forEach(inp => {
        if (inp.value && inp.dataset.grupo && inp.dataset.sexo) {
            valoresPrevios[inp.dataset.grupo + '_' + inp.dataset.sexo] = inp.value;
        }
    });

    if (totalSec === 0) {
        cont.innerHTML = '';
        if (typeof recalcularMatriculaTotalUI === 'function') recalcularMatriculaTotalUI();
        return;
    }

    const ORDINALES = ['1er', '2do', '3er', '4to', '5to', '6to'];
    let html = '<div style="margin-top: 15px;">';
    html += '<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 15px;">';

    for (let g = 0; g < 6; g++) {
        if (dist[g] === 0) continue;
        
        const secsEnGrado = dist[g];
        for (let s = 0; s < secsEnGrado; s++) {
            const letra = secsEnGrado === 1 ? 'U' : _letraGrupo(s);
            const titulo = ORDINALES[g] + ' Grado ' + letra;
            const ident = 'primaria-' + (g + 1) + letra;
            
            html += '<div style="border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; background: #f8fafc;">';
            html += '  <h5 style="margin: 0 0 8px; font-size: 0.85rem; color: #1e293b; text-align: center;">' + titulo + '</h5>';
            html += '  <div style="display: flex; gap: 10px;">';
            html += '    <div style="flex: 1;">';
            html += '      <label style="font-size: 0.65rem; color: #64748b; display: block; text-align: center;">FEM</label>';
            html += '      <input type="number" class="mat-input mat-primaria" data-grupo="' + ident + '" data-sexo="F" min="0" value="" style="width: 100%; padding: 0.3rem; text-align: center; border: 1px solid #cbd5e1; border-radius: 4px;">';
            html += '    </div>';
            html += '    <div style="flex: 1;">';
            html += '      <label style="font-size: 0.65rem; color: #64748b; display: block; text-align: center;">MAS</label>';
            html += '      <input type="number" class="mat-input mat-primaria" data-grupo="' + ident + '" data-sexo="M" min="0" value="" style="width: 100%; padding: 0.3rem; text-align: center; border: 1px solid #cbd5e1; border-radius: 4px;">';
            html += '    </div>';
            html += '  </div>';
            html += '</div>';
        }
    }

    html += '</div></div>';
    cont.innerHTML = html;

    // Restaurar valores previos con soporte bidireccional U <-> A
    Object.keys(valoresPrevios).forEach(key => {
        const [grupo, sexo] = key.split('_');
        let inp = cont.querySelector(`.mat-input.mat-primaria[data-grupo="${grupo}"][data-sexo="${sexo}"]`);
        if (!inp) {
            if (grupo.endsWith('U')) {
                const alt = grupo.replace(/U$/, 'A');
                inp = cont.querySelector(`.mat-input.mat-primaria[data-grupo="${alt}"][data-sexo="${sexo}"]`);
            } else if (grupo.endsWith('A')) {
                const alt = grupo.replace(/A$/, 'U');
                inp = cont.querySelector(`.mat-input.mat-primaria[data-grupo="${alt}"][data-sexo="${sexo}"]`);
            }
        }
        if (inp && !inp.value) inp.value = valoresPrevios[key];
    });

    if (typeof recalcularMatriculaTotalUI === 'function') recalcularMatriculaTotalUI();
}
window._renderCajasPrimaria = _renderCajasPrimaria;

function _renderCajasEspecial(numGrupos) {
    const cont = document.getElementById('cont-dinamico-especial');
    if (!cont) return;

    // Preservar valores previos ingresados por el usuario
    const valoresPrevios = {};
    cont.querySelectorAll('.mat-input.mat-especial').forEach(inp => {
        if (inp.value && inp.dataset.grupo && inp.dataset.sexo) {
            valoresPrevios[inp.dataset.grupo + '_' + inp.dataset.sexo] = inp.value;
        }
    });

    if (numGrupos === 0) {
        cont.innerHTML = '';
        if (typeof recalcularMatriculaTotalUI === 'function') recalcularMatriculaTotalUI();
        return;
    }
    let html = '<div style="margin-top: 15px;">';
    html += '<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 15px;">';
    for (let i = 0; i < numGrupos; i++) {
        const letra = numGrupos === 1 ? 'U' : _letraGrupo(i);
        const ident = 'especial-' + letra;
        html += '<div style="border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; background: #f8fafc;">';
        html += '  <h5 style="margin: 0 0 8px; font-size: 0.85rem; color: #1e293b; text-align: center;">Grupo ' + letra + '</h5>';
        html += '  <div style="display: flex; gap: 10px;">';
        html += '    <div style="flex: 1;">';
        html += '      <label style="font-size: 0.65rem; color: #64748b; display: block; text-align: center;">FEM</label>';
        html += '      <input type="number" class="mat-input mat-especial" data-grupo="' + ident + '" data-sexo="F" min="0" value="" style="width: 100%; padding: 0.3rem; text-align: center; border: 1px solid #cbd5e1; border-radius: 4px;">';
        html += '    </div>';
        html += '    <div style="flex: 1;">';
        html += '      <label style="font-size: 0.65rem; color: #64748b; display: block; text-align: center;">MAS</label>';
        html += '      <input type="number" class="mat-input mat-especial" data-grupo="' + ident + '" data-sexo="M" min="0" value="" style="width: 100%; padding: 0.3rem; text-align: center; border: 1px solid #cbd5e1; border-radius: 4px;">';
        html += '    </div>';
        html += '  </div>';
        html += '</div>';
    }
    html += '</div></div>';
    cont.innerHTML = html;

    // Restaurar valores previos con soporte bidireccional U <-> A
    Object.keys(valoresPrevios).forEach(key => {
        const [grupo, sexo] = key.split('_');
        let inp = cont.querySelector(`.mat-input.mat-especial[data-grupo="${grupo}"][data-sexo="${sexo}"]`);
        if (!inp) {
            if (grupo.endsWith('U')) {
                const alt = grupo.replace(/U$/, 'A');
                inp = cont.querySelector(`.mat-input.mat-especial[data-grupo="${alt}"][data-sexo="${sexo}"]`);
            } else if (grupo.endsWith('A')) {
                const alt = grupo.replace(/A$/, 'U');
                inp = cont.querySelector(`.mat-input.mat-especial[data-grupo="${alt}"][data-sexo="${sexo}"]`);
            }
        }
        if (inp && !inp.value) inp.value = valoresPrevios[key];
    });

    if (typeof recalcularMatriculaTotalUI === 'function') recalcularMatriculaTotalUI();
}

function _renderCajasAdulto(numGrupos) {
    const cont = document.getElementById('cont-dinamico-adulto');
    if (!cont) return;

    // Preservar valores previos ingresados por el usuario
    const valoresPrevios = {};
    cont.querySelectorAll('.mat-input.mat-adulto').forEach(inp => {
        if (inp.value && inp.dataset.grupo && inp.dataset.sexo) {
            valoresPrevios[inp.dataset.grupo + '_' + inp.dataset.sexo] = inp.value;
        }
    });

    if (numGrupos === 0) {
        cont.innerHTML = '';
        if (typeof recalcularMatriculaTotalUI === 'function') recalcularMatriculaTotalUI();
        return;
    }
    let html = '<div style="margin-top: 15px;">';
    html += '<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 15px;">';
    for (let i = 0; i < numGrupos; i++) {
        const letra = numGrupos === 1 ? 'U' : _letraGrupo(i);
        const ident = 'adulto-' + letra;
        html += '<div style="border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; background: #f8fafc;">';
        html += '  <h5 style="margin: 0 0 8px; font-size: 0.85rem; color: #1e293b; text-align: center;">Grupo ' + letra + '</h5>';
        html += '  <div style="display: flex; gap: 10px;">';
        html += '    <div style="flex: 1;">';
        html += '      <label style="font-size: 0.65rem; color: #64748b; display: block; text-align: center;">FEM</label>';
        html += '      <input type="number" class="mat-input mat-adulto" data-grupo="' + ident + '" data-sexo="F" min="0" value="" style="width: 100%; padding: 0.3rem; text-align: center; border: 1px solid #cbd5e1; border-radius: 4px;">';
        html += '    </div>';
        html += '    <div style="flex: 1;">';
        html += '      <label style="font-size: 0.65rem; color: #64748b; display: block; text-align: center;">MAS</label>';
        html += '      <input type="number" class="mat-input mat-adulto" data-grupo="' + ident + '" data-sexo="M" min="0" value="" style="width: 100%; padding: 0.3rem; text-align: center; border: 1px solid #cbd5e1; border-radius: 4px;">';
        html += '    </div>';
        html += '  </div>';
        html += '</div>';
    }
    html += '</div></div>';
    cont.innerHTML = html;

    // Restaurar valores previos con soporte bidireccional U <-> A
    Object.keys(valoresPrevios).forEach(key => {
        const [grupo, sexo] = key.split('_');
        let inp = cont.querySelector(`.mat-input.mat-adulto[data-grupo="${grupo}"][data-sexo="${sexo}"]`);
        if (!inp) {
            if (grupo.endsWith('U')) {
                const alt = grupo.replace(/U$/, 'A');
                inp = cont.querySelector(`.mat-input.mat-adulto[data-grupo="${alt}"][data-sexo="${sexo}"]`);
            } else if (grupo.endsWith('A')) {
                const alt = grupo.replace(/A$/, 'U');
                inp = cont.querySelector(`.mat-input.mat-adulto[data-grupo="${alt}"][data-sexo="${sexo}"]`);
            }
        }
        if (inp && !inp.value) inp.value = valoresPrevios[key];
    });

    if (typeof recalcularMatriculaTotalUI === 'function') recalcularMatriculaTotalUI();
}

document.addEventListener('input', (e) => {
    if (e.target.classList.contains('sec-master-input')) {
        const val = parseInt(e.target.value) || 0;
        const plan = e.target.getAttribute('data-plan');
        
        if (plan === '20000') {
            const tipo = e.target.getAttribute('data-tipo');
            _renderCajasInicial(tipo, val);
        } else if (plan === '21000') {
            _renderCajasPrimaria(val);
        } else if (e.target.id === 'secEsp' || e.target.getAttribute('data-tipo') === 'especial') {
            _renderCajasEspecial(val);
        } else if (e.target.id === 'secAdu' || e.target.getAttribute('data-tipo') === 'adulto') {
            _renderCajasAdulto(val);
        }
        
        recalcularMatriculaTotalUI();
    }

    if (e.target.classList.contains('sec-pri-grado-input')) {
        _renderCajasPrimaria();
        recalcularMatriculaTotalUI();
    }
});

// --- Lógica del "Candado de Navegación" ---
// Motor centralizado de cálculo de matrícula y subtotales en memoria (100% Zero-Cost)
function recalcularMatriculaTotalUI() {
    const isVisible = (inp) => {
        if (!inp) return false;
        const b1 = inp.closest('div[id^="bloque-"]');
        const b2 = inp.closest('#cont-secciones-detalle');
        return (b1 && b1.style.display !== 'none') || (b2 && b2.style.display !== 'none');
    };

    const sumInputs = (selector) => {
        let sum = 0;
        document.querySelectorAll(selector).forEach(inp => {
            if (isVisible(inp)) {
                sum += Math.max(0, parseInt(inp.value || 0) || 0);
            }
        });
        return sum;
    };

    // Subtotales por nivel y modalidad
    const totMat = sumInputs('.mat-maternal');
    const totPre = sumInputs('.mat-preescolar');
    const totIni = totMat + totPre;
    
    const totPri = sumInputs('.mat-primaria');
    const totEsp = sumInputs('.mat-especial');
    const totAdu = sumInputs('.mat-adulto');
    
    // Subtotales dinámicos Media General y Media Técnica
    let sumMg = 0, sumMt = 0;
    document.querySelectorAll('.dyn-mg-fem, .dyn-mg-mas').forEach(i => {
        if (isVisible(i)) sumMg += Math.max(0, parseInt(i.value || 0) || 0);
    });
    document.querySelectorAll('.dyn-mt-fem, .dyn-mt-mas').forEach(i => {
        if (isVisible(i)) sumMt += Math.max(0, parseInt(i.value || 0) || 0);
    });

    // Actualización de elementos visuales de subtotales
    const elTotIni = document.getElementById('tot-inicial');
    if (elTotIni) elTotIni.textContent = totIni;

    const elTotPri = document.getElementById('tot-primaria');
    if (elTotPri) elTotPri.textContent = totPri;

    const elTotMg = document.getElementById('tot-media-gen');
    if (elTotMg) elTotMg.textContent = sumMg;

    const elTotMt = document.getElementById('tot-media-tec');
    if (elTotMt) elTotMt.textContent = sumMt;

    const elTotEsp = document.getElementById('tot-especial');
    if (elTotEsp) elTotEsp.textContent = totEsp;

    const elTotAdu = document.getElementById('tot-adulto');
    if (elTotAdu) elTotAdu.textContent = totAdu;

    // Conteo y sumas de secciones en Media si aplican
    let totalSecMg = 0, totalSecMt = 0;
    const planesSums = {};
    document.querySelectorAll('.sec-anio-input').forEach(inp => {
        if (isVisible(inp)) {
            const plan = inp.dataset.plan;
            const v = Math.max(0, parseInt(inp.value || 0) || 0);
            if (plan) {
                if (!planesSums[plan]) planesSums[plan] = 0;
                planesSums[plan] += v;
                if (plan.startsWith('3')) totalSecMg += v;
                if (plan.startsWith('4')) totalSecMt += v;
            }
        }
    });

    Object.keys(planesSums).forEach(p => {
        const el = document.getElementById('tot-sec-plan-' + p);
        if (el) el.textContent = planesSums[p];
    });

    const elTotSecMg = document.getElementById('tot-sec-media-gen');
    if (elTotSecMg) elTotSecMg.textContent = totalSecMg;

    const elTotSecMt = document.getElementById('tot-sec-media-tec');
    if (elTotSecMt) elTotSecMt.textContent = totalSecMt;

    // Gran Total de Matrícula (coherencia absoluta con bloques activos)
    let matTotal = 0;
    const bIni = document.getElementById('bloque-inicial');
    if (bIni && bIni.style.display !== 'none') matTotal += totIni;

    const bPri = document.getElementById('bloque-primaria');
    if (bPri && bPri.style.display !== 'none') matTotal += totPri;

    const bMg = document.getElementById('bloque-mediageneral');
    if (bMg && bMg.style.display !== 'none') matTotal += sumMg;

    const bMt = document.getElementById('bloque-mediatecnica');
    if (bMt && bMt.style.display !== 'none') matTotal += sumMt;

    const bEsp = document.getElementById('bloque-especial');
    if (bEsp && bEsp.style.display !== 'none') matTotal += totEsp;

    const bAdu = document.getElementById('bloque-adulto');
    if (bAdu && bAdu.style.display !== 'none') matTotal += totAdu;

    const lblMatTotal = document.getElementById('lbl-matricula-total');
    if (lblMatTotal) lblMatTotal.textContent = matTotal;

    const inpMatTotal = document.getElementById('inp-matricula-total');
    if (inpMatTotal) inpMatTotal.value = matTotal;

    return matTotal;
}
window.recalcularMatriculaTotalUI = recalcularMatriculaTotalUI;

// Cálculo automático de totales al interactuar con el formulario
document.getElementById('plantel-form')?.addEventListener('input', (e) => {
    recalcularMatriculaTotalUI();
});

// --- Lógicas Algorítmicas Migradas de sgh_gas ---
window._VACANTES_TEMP = {};

function _letraSec(s, nTotal) {
    return nTotal === 1 ? 'U' : String.fromCharCode(65 + s);
}



function _getGuardado(data, clavePrincipal) {
    if (!data) return 0;
    if (data[clavePrincipal]) {
        const valExacto = parseInt(data[clavePrincipal], 10) || 0;
        delete data[clavePrincipal];
        return valExacto;
    }
    return 0;
}

function _renderizarDetalleSecciones(planes, guardadas = null) {
    const cont = document.getElementById('cont-secciones-detalle');
    const contDinamico = document.getElementById('cont-secciones-dinamicas');
    if (!cont || !contDinamico) return;
    contDinamico.innerHTML = '';
    
    const planesArr = Object.keys(planes).sort();
    const mediaPlanes = planesArr.filter(p => p !== '20000' && p !== '21000');
    
    if (mediaPlanes.length === 0) {
        cont.style.display = 'none';
        return;
    }
    
    cont.style.display = 'block';
    let html = '';
    
    // Usamos las guardadas o un objeto vacío
    const seccionesGuardadas = guardadas || {}; 
    
    
      const planesMG = mediaPlanes.filter(p => p.startsWith('3'));
      const planesMT = mediaPlanes.filter(p => p.startsWith('4'));

      const renderPlan = (plan) => {
          const isMt = plan.startsWith('4');
          const anios = isMt ? 6 : 5;
          const info = planes[plan];
          let titulo = 'Plan ' + plan;
          if (info && info.mencion) titulo += ' (' + info.mencion + ')';
          
          html += '<div style="margin-bottom: 1.5rem; border: 1px solid #e5e7eb; border-radius: 8px; padding: 1rem; background: #f9fafb;">';
          html += '<h4 style="margin: 0 0 1rem; color: #1e40af; font-size: 0.95rem;">' + titulo + '</h4>';
          html += '<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 1rem;">';
          
          for (let i = 1; i <= anios; i++) {
              const planSec = seccionesGuardadas[plan] || {};
              const val = parseInt(planSec[i] !== undefined ? planSec[i] : (planSec[String(i)] !== undefined ? planSec[String(i)] : 0)) || 0;
              html += '<div style="display: flex; flex-direction: column; gap: 0.3rem;">';
              html += '<label style="font-size: 0.8rem; font-weight: 600; color: #374151;">' + i + 'º Año</label>';
              html += '<input type="number" class="sec-anio-input" data-plan="' + plan + '" data-anio="' + i + '" min="0" value="' + (val || '') + '" style="padding: 0.4rem; text-align: center; border: 1px solid #cbd5e1; border-radius: 4px;">';
              html += '</div>';
          }
          
          html += '</div>';
          html += '<div style="background: #f1f5f9; padding: 12px 20px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; margin-top: 15px;">';
          html += '<span style="font-size: 0.9rem; color: var(--primary-color); font-weight: 600;">Total Secciones (Plan ' + plan + ')</span>';
          html += '<span id="tot-sec-plan-' + plan + '" class="tot-sec-plan-label" data-plan="' + plan + '" style="font-size: 1.1rem; color: #0f172a; font-weight: bold;">0</span>';
          html += '</div>';
          html += '</div>';
      };

      if (planesMG.length > 0) {
          html += '<div style="background: #f8fafc; border-bottom: 1px solid #e2e8f0; padding: 12px 20px; display: flex; justify-content: space-between; align-items: center; margin: -20px -20px 20px -20px;"><div style="display: flex; align-items: center; gap: 10px;"><span style="font-size: 1.2rem;">👨‍🏫</span><h3 style="margin: 0; font-size: 1rem; color: #1e293b;">Cantidad de Secciones por Año - Media General</h3></div><div><span style="font-size: 0.9rem; color: var(--primary-color); font-weight: 600;">Total Secciones Media Gen: </span><span id="tot-sec-media-gen" style="font-size: 1.1rem; color: #0f172a; font-weight: bold;">0</span></div></div>';
          planesMG.forEach(renderPlan);
      }
      if (planesMT.length > 0) {
          html += '<div style="background: #f8fafc; border-bottom: 1px solid #e2e8f0; border-top: 1px solid #e2e8f0; padding: 12px 20px; display: flex; justify-content: space-between; align-items: center; margin: 0 -20px 20px -20px;"><div style="display: flex; align-items: center; gap: 10px;"><span style="font-size: 1.2rem;">⚙️</span><h3 style="margin: 0; font-size: 1rem; color: #1e293b;">Cantidad de Secciones por Año - Media Técnica</h3></div><div><span style="font-size: 0.9rem; color: var(--primary-color); font-weight: 600;">Total Secciones Media Téc: </span><span id="tot-sec-media-tec" style="font-size: 1.1rem; color: #0f172a; font-weight: bold;">0</span></div></div>';
          planesMT.forEach(renderPlan);
      }
      
      contDinamico.innerHTML = html;
}


function _renderizarMatriculaMedia(planes, guardadas = null) {
    const contMg = document.getElementById('cont-mat-media-general');
    const contMt = document.getElementById('cont-mat-media-tecnica');
    if (contMg) contMg.innerHTML = '';
    if (contMt) contMt.innerHTML = '';
    
    const matMedia = guardadas ? guardadas.media : null;
    const mgSaved = matMedia ? (matMedia["media-general"] || {}) : {};
    const mtSaved = matMedia ? (matMedia["media-tecnica"] || {}) : {};

    Object.keys(planes).sort().forEach(plan => {
        const info = planes[plan];
        let titulo = 'Plan ' + plan;
        if (info && info.mencion) titulo += ' (' + info.mencion + ')';

        if (plan.startsWith('3') && contMg) {
            const saved = mgSaved[plan] || {};
            let html = '<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; border: 1px solid #e2e8f0; padding: 15px; border-radius: 8px; background: #f8fafc;">';
            html += '<div style="grid-column: span 2;"><h4 style="margin: 0; color: #1e40af; font-size: 0.95rem;">' + titulo + '</h4></div>';
            html += '<div><label style="font-size: 0.75rem; color: #64748b;">Femenino</label><input type="number" class="mat-input mat-media dyn-mg-fem" data-plan="' + plan + '" min="0" value="' + (saved.fem || '') + '" style="background: white; color: #0f172a; border-color: #cbd5e1; width: 100%;" /></div>';
            html += '<div><label style="font-size: 0.75rem; color: #64748b;">Masculino</label><input type="number" class="mat-input mat-media dyn-mg-mas" data-plan="' + plan + '" min="0" value="' + (saved.mas || '') + '" style="background: white; color: #0f172a; border-color: #cbd5e1; width: 100%;" /></div>';
            html += '</div>';
            contMg.innerHTML += html;
        } else if (plan.startsWith('4') && contMt) {
            const saved = mtSaved[plan] || {};
            let html = '<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; border: 1px solid #e2e8f0; padding: 15px; border-radius: 8px; background: #f8fafc;">';
            html += '<div style="grid-column: span 2;"><h4 style="margin: 0; color: #1e40af; font-size: 0.95rem;">' + titulo + '</h4></div>';
            html += '<div><label style="font-size: 0.75rem; color: #64748b;">Femenino</label><input type="number" class="mat-input mat-media dyn-mt-fem" data-plan="' + plan + '" min="0" value="' + (saved.fem || '') + '" style="background: white; color: #0f172a; border-color: #cbd5e1; width: 100%;" /></div>';
            html += '<div><label style="font-size: 0.75rem; color: #64748b;">Masculino</label><input type="number" class="mat-input mat-media dyn-mt-mas" data-plan="' + plan + '" min="0" value="' + (saved.mas || '') + '" style="background: white; color: #0f172a; border-color: #cbd5e1; width: 100%;" /></div>';
            html += '</div>';
            contMt.innerHTML += html;
        }
    });

    if (typeof recalcularMatriculaTotalUI === 'function') {
        recalcularMatriculaTotalUI();
    }
}

// --- GESTOR DINÁMICO DE PLANES DE ESTUDIO DEL DIRECTOR ---
window._planesSeleccionadosDirector = {};
window._dataParcialTemp = null;

function actualizarUIPlanesDirector() {
    const planes = window._planesSeleccionadosDirector || {};
    const planesKeys = Object.keys(planes);
    const count = planesKeys.length;

    const badge = document.getElementById('badge-contador-planes');
    if (badge) {
        if (window._modoSupervision) {
            badge.textContent = `🔒 ${count} plan${count === 1 ? '' : 'es'} activo${count === 1 ? '' : 's'} (Modo Supervisión)`;
            badge.style.background = '#fef2f2';
            badge.style.color = '#dc2626';
            badge.style.border = '1px solid #fecaca';
        } else {
            badge.textContent = `${count} plan${count === 1 ? '' : 'es'} activo${count === 1 ? '' : 's'}`;
            badge.style.background = 'rgba(37,99,235,0.1)';
            badge.style.color = 'var(--primary-color)';
            badge.style.border = 'none';
        }
    }

    const tieneInicial = "20000" in planes;
    const tienePrimaria = "21000" in planes;
    let tieneMG = false;
    let tieneMT = false;

    planesKeys.forEach(k => {
        if (k.startsWith('3')) tieneMG = true;
        if (k.startsWith('4')) tieneMT = true;
    });

    const bIni = document.getElementById('bloque-inicial');
    const bPri = document.getElementById('bloque-primaria');
    const bMg = document.getElementById('bloque-mediageneral');
    const bMt = document.getElementById('bloque-mediatecnica');
    const contMat = document.getElementById('contenedor-matricula');
    const contAcc = document.getElementById('contenedor-acciones-matricula');
    const msgSin = document.getElementById('mensaje-sin-planes');

    if (bIni) bIni.style.display = tieneInicial ? 'block' : 'none';
    if (bPri) bPri.style.display = tienePrimaria ? 'block' : 'none';
    if (bMg) bMg.style.display = tieneMG ? 'block' : 'none';
    if (bMt) bMt.style.display = tieneMT ? 'block' : 'none';

    // Re-render Media
    if (typeof _renderizarMatriculaMedia === 'function') {
        _renderizarMatriculaMedia(planes, window._dataParcialTemp?.matricula);
    }
    if (typeof _renderizarDetalleSecciones === 'function') {
        _renderizarDetalleSecciones(planes, window._dataParcialTemp?.["secciones-planes"]);
    }

    const tieneBasica = tieneInicial || tienePrimaria;
    const contVac = document.getElementById('contenedor-pregunta-vacantes');
    if (contVac) contVac.style.display = tieneBasica ? 'flex' : 'none';

    const tieneAlgunPlan = count > 0;
    if (contMat) contMat.style.display = tieneAlgunPlan ? 'block' : 'none';
    if (contAcc) contAcc.style.display = tieneAlgunPlan ? 'flex' : 'none';
    if (msgSin) msgSin.style.display = tieneAlgunPlan ? 'none' : 'block';

    // Disparar recálculo de sumatoria en vivo
    if (typeof recalcularMatriculaTotalUI === 'function') {
        recalcularMatriculaTotalUI();
    }
}

function renderizarSelectorPlanesDirector(planesActivos = {}) {
    const grid = document.getElementById('plantel-planes-director-grid');
    if (!grid) return;
    grid.innerHTML = '';

    window._planesSeleccionadosDirector = { ...planesActivos };
    const allPlanes = obtenerCatalogoPlanesCompleto();
    const isSupervision = Boolean(window._modoSupervision);

    if (isSupervision) {
      const bannerLock = document.createElement('div');
      bannerLock.style.cssText = "background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 14px; margin-bottom: 12px; font-size: 0.82rem; color: #475569; display: flex; align-items: center; gap: 8px;";
      bannerLock.innerHTML = `<span>🔒</span><span><strong>Planes en Modo Supervisión:</strong> La selección de planes de estudio está protegida en modo solo lectura para la coordinación municipal/zonal.</span>`;
      grid.appendChild(bannerLock);
    }

    const curStyle = isSupervision ? 'default' : 'pointer';
    const peStyle = isSupervision ? 'none' : 'auto';
    const disAttr = isSupervision ? 'disabled' : '';
    const chkOpacity = isSupervision ? '0.75' : '1';

    // 1. Grupo Educación Básica
    const divBasica = document.createElement('div');
    divBasica.innerHTML = `
      <div style="font-size: 0.8rem; font-weight: 700; color: #1e3a8a; text-transform: uppercase; margin-bottom: 8px; display: flex; align-items: center; gap: 6px;">
        <span>🌱</span> Educación Básica (Inicial y Primaria)
      </div>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 10px;">
        <label class="card-plan-selector" style="display: flex; align-items: center; gap: 10px; padding: 10px 14px; border: 1.5px solid ${planesActivos['20000'] ? '#2563eb' : '#cbd5e1'}; background: ${planesActivos['20000'] ? '#eff6ff' : '#ffffff'}; border-radius: 8px; cursor: ${curStyle}; pointer-events: ${peStyle}; opacity: ${chkOpacity}; transition: all 0.2s;">
          <input type="checkbox" class="chk-plan-director" value="20000" ${planesActivos['20000'] ? 'checked' : ''} ${disAttr} style="width: 18px; height: 18px; accent-color: #2563eb; cursor: ${curStyle}; pointer-events: ${peStyle};">
          <div>
            <div style="font-weight: 700; font-size: 0.88rem; color: #0f172a;">Plan 20000</div>
            <div style="font-size: 0.75rem; color: #64748b;">EDUCACIÓN INICIAL (Maternal y Preescolar)</div>
          </div>
        </label>
        <label class="card-plan-selector" style="display: flex; align-items: center; gap: 10px; padding: 10px 14px; border: 1.5px solid ${planesActivos['21000'] ? '#2563eb' : '#cbd5e1'}; background: ${planesActivos['21000'] ? '#eff6ff' : '#ffffff'}; border-radius: 8px; cursor: ${curStyle}; pointer-events: ${peStyle}; opacity: ${chkOpacity}; transition: all 0.2s;">
          <input type="checkbox" class="chk-plan-director" value="21000" ${planesActivos['21000'] ? 'checked' : ''} ${disAttr} style="width: 18px; height: 18px; accent-color: #2563eb; cursor: ${curStyle}; pointer-events: ${peStyle};">
          <div>
            <div style="font-weight: 700; font-size: 0.88rem; color: #0f172a;">Plan 21000</div>
            <div style="font-size: 0.75rem; color: #64748b;">EDUCACIÓN PRIMARIA (1ero a 6to Grado)</div>
          </div>
        </label>
      </div>
    `;
    grid.appendChild(divBasica);

    // 2. Grupo Media General
    const divMG = document.createElement('div');
    divMG.innerHTML = `
      <div style="font-size: 0.8rem; font-weight: 700; color: #1e3a8a; text-transform: uppercase; margin-bottom: 8px; display: flex; align-items: center; gap: 6px;">
        <span>📚</span> Media General
      </div>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 10px;">
        <label class="card-plan-selector" style="display: flex; align-items: center; gap: 10px; padding: 10px 14px; border: 1.5px solid ${planesActivos['31059'] ? '#2563eb' : '#cbd5e1'}; background: ${planesActivos['31059'] ? '#eff6ff' : '#ffffff'}; border-radius: 8px; cursor: ${curStyle}; pointer-events: ${peStyle}; opacity: ${chkOpacity}; transition: all 0.2s;">
          <input type="checkbox" class="chk-plan-director" value="31059" ${planesActivos['31059'] ? 'checked' : ''} ${disAttr} style="width: 18px; height: 18px; accent-color: #2563eb; cursor: ${curStyle}; pointer-events: ${peStyle};">
          <div>
            <div style="font-weight: 700; font-size: 0.88rem; color: #0f172a;">Plan 31059</div>
            <div style="font-size: 0.75rem; color: #64748b;">CIENCIAS (Media General)</div>
          </div>
        </label>
        <label class="card-plan-selector" style="display: flex; align-items: center; gap: 10px; padding: 10px 14px; border: 1.5px solid ${planesActivos['31060'] ? '#2563eb' : '#cbd5e1'}; background: ${planesActivos['31060'] ? '#eff6ff' : '#ffffff'}; border-radius: 8px; cursor: ${curStyle}; pointer-events: ${peStyle}; opacity: ${chkOpacity}; transition: all 0.2s;">
          <input type="checkbox" class="chk-plan-director" value="31060" ${planesActivos['31060'] ? 'checked' : ''} ${disAttr} style="width: 18px; height: 18px; accent-color: #2563eb; cursor: ${curStyle}; pointer-events: ${peStyle};">
          <div>
            <div style="font-weight: 700; font-size: 0.88rem; color: #0f172a;">Plan 31060</div>
            <div style="font-size: 0.75rem; color: #64748b;">CIENCIAS Y TECNOLOGÍA (Media General)</div>
          </div>
        </label>
      </div>
    `;
    grid.appendChild(divMG);

    // 3. Grupo Media Técnica
    const divMT = document.createElement('div');
    const keysMT = Object.keys(allPlanes).filter(k => k.startsWith('4')).sort();
    let opcionesSelectMT = '<option value="">-- Seleccionar mención técnica para agregar --</option>';
    keysMT.forEach(k => {
      const p = allPlanes[k];
      const desc = p.mencion ? `${p.especialidad || 'TÉCNICA'} - ${p.mencion}` : (p.nombre || k);
      opcionesSelectMT += `<option value="${k}">Plan ${k}: ${desc}</option>`;
    });

    divMT.innerHTML = `
      <div style="font-size: 0.8rem; font-weight: 700; color: #1e3a8a; text-transform: uppercase; margin-bottom: 8px; display: flex; align-items: center; gap: 6px;">
        <span>⚙️</span> Media Técnica (Especialidades y Menciones)
      </div>
      <div id="lista-menciones-tecnicas-activas" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 10px; margin-bottom: 10px;">
      </div>
      <div style="display: ${isSupervision ? 'none' : 'flex'}; gap: 10px; align-items: center; flex-wrap: wrap;">
        <select id="sel-agregar-mencion-tecnica" ${disAttr} style="flex: 1; max-width: 500px; height: 40px; border: 1.5px solid #cbd5e1; border-radius: 8px; padding: 0 12px; font-size: 0.86rem; background: white; font-weight: 500; color: #1e293b; cursor: ${curStyle};">
          ${opcionesSelectMT}
        </select>
      </div>
    `;
    grid.appendChild(divMT);

    const renderMencionesTecnicas = () => {
      const contMT = document.getElementById('lista-menciones-tecnicas-activas');
      if (!contMT) return;
      contMT.innerHTML = '';
      const act = Object.keys(window._planesSeleccionadosDirector).filter(k => k.startsWith('4')).sort();
      if (act.length === 0) {
        contMT.innerHTML = '<p style="color: #64748b; font-size: 0.78rem; font-style: italic; margin: 4px 0 8px;">(Ninguna mención técnica activa. Si su plantel es Escuela Técnica, selecciónela en el menú de abajo)</p>';
        return;
      }
      act.forEach(cod => {
        const p = allPlanes[cod] || {};
        const desc = p.mencion ? `${p.especialidad || 'TÉCNICA'} - ${p.mencion}` : (p.nombre || cod);
        const card = document.createElement('div');
        card.style.cssText = "display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 12px; border: 1.5px solid #2563eb; background: #eff6ff; border-radius: 8px;";
        const btnHtml = isSupervision ? '' : `<button type="button" class="btn-quitar-plan-mt" data-plan="${cod}" style="background: #ef4444; color: white; border: none; width: 26px; height: 26px; border-radius: 50%; font-size: 0.8rem; cursor: pointer; display: flex; align-items: center; justify-content: center;" title="Quitar mención">✕</button>`;
        card.innerHTML = `
          <div>
            <div style="font-weight: 700; font-size: 0.85rem; color: #0f172a;">Plan ${cod}</div>
            <div style="font-size: 0.74rem; color: #475569;">${desc}</div>
          </div>
          ${btnHtml}
        `;
        contMT.appendChild(card);
      });

      if (!isSupervision) {
        contMT.querySelectorAll('.btn-quitar-plan-mt').forEach(btn => {
          btn.onclick = () => {
            const cod = btn.dataset.plan;
            delete window._planesSeleccionadosDirector[cod];
            renderMencionesTecnicas();
            actualizarUIPlanesDirector();
          };
        });
      }
    };

    renderMencionesTecnicas();

    if (!isSupervision) {
      const selAddMt = divMT.querySelector('#sel-agregar-mencion-tecnica');
      if (selAddMt) {
        selAddMt.onchange = () => {
          const val = selAddMt.value;
          if (!val) return;
          window._planesSeleccionadosDirector[val] = allPlanes[val] || { codigo: val, mencion: val };
          selAddMt.value = '';
          renderMencionesTecnicas();
          actualizarUIPlanesDirector();
        };
      }
    }

    grid.querySelectorAll('.chk-plan-director').forEach(chk => {
      if (isSupervision) {
        chk.disabled = true;
        return;
      }
      chk.onchange = () => {
        const cod = chk.value;
        const parentLabel = chk.closest('.card-plan-selector');
        if (chk.checked) {
          window._planesSeleccionadosDirector[cod] = allPlanes[cod] || { codigo: cod };
          if (parentLabel) {
            parentLabel.style.borderColor = '#2563eb';
            parentLabel.style.background = '#eff6ff';
          }
        } else {
          delete window._planesSeleccionadosDirector[cod];
          if (parentLabel) {
            parentLabel.style.borderColor = '#cbd5e1';
            parentLabel.style.background = '#ffffff';
          }
        }
        actualizarUIPlanesDirector();
      };
    });

    actualizarUIPlanesDirector();
}

async function _abrirModalVacantes() {
    let mat = parseInt(document.getElementById('secMat')?.value) || 0;
    let pre = parseInt(document.getElementById('secPre')?.value) || 0;
    let pri = parseInt(document.getElementById('secPri')?.value) || 0;

    const VAC = window._VACANTES_TEMP || {};

    // Auto-corrección
    if (mat === 0 && VAC['maternal'] && Object.keys(VAC['maternal']).length > 0) mat = Object.keys(VAC['maternal']).length;
    if (pre === 0 && VAC['preescolar'] && Object.keys(VAC['preescolar']).length > 0) pre = Object.keys(VAC['preescolar']).length;
    if (pri === 0 && VAC['primaria'] && Object.keys(VAC['primaria']).length > 0) pri = 6;

    if (mat === 0 && pre === 0 && pri === 0) {
        await showAlert('Secciones Requeridas', 'Primero declare las secciones en el formulario de matrícula para Educación Inicial o Primaria.', 'warning');
        return;
    }

    const contenido = document.getElementById('vacantes-contenido');
    if (!contenido) return;
    contenido.innerHTML = '';

    function _crearBloque(titulo, keyPlan, numSec, dataObj) {
        const tempData = dataObj ? JSON.parse(JSON.stringify(dataObj)) : {};
        const div = document.createElement('div');
        div.style.cssText = 'margin-bottom:1.2rem; border:1px solid #fde68a; border-radius:8px; padding:1rem; background:#fffbeb;';
        const h4 = document.createElement('h4');
        h4.textContent = titulo;
        h4.style.cssText = 'margin:0 0 0.75rem; font-size:0.95rem; color:#92400e; font-weight:700;';
        div.appendChild(h4);
        const grid = document.createElement('div');
        grid.style.cssText = 'display:grid; grid-template-columns:repeat(auto-fill,minmax(160px,1fr)); gap:0.5rem;';
        
        for (let s = 0; s < numSec; s++) {
            const letra = _letraSec(s, numSec);
            const guardado = _getGuardado(tempData, letra);
            const wrap = document.createElement('div');
            wrap.style.cssText = 'display:flex; align-items:center; justify-content:space-between; gap:0.5rem; background:#fff; padding:0.5rem 0.8rem; border-radius:4px; border:1px solid #e2e8f0;';
            
            const ident = keyPlan + '-' + letra;
            const inputsFemMas = document.querySelectorAll('.mat-input.mat-' + keyPlan + '[data-grupo="' + ident + '"]');
            let totalSec = 0;
            inputsFemMas.forEach(i => totalSec += (parseInt(i.value) || 0));
            
            const inp = document.createElement('input');
            inp.type = 'checkbox'; 
            inp.checked = (guardado !== 0 && guardado !== undefined && guardado !== "");
            inp.dataset.plan = keyPlan; inp.dataset.sec = letra;
            inp.className = 'vac-input';
            inp.style.cssText = 'width:18px; height:18px; cursor:pointer; accent-color:#f59e0b; margin:0 !important; padding:0 !important; flex-shrink:0;';
            inp.id = 'chk-vac-' + keyPlan + '-' + letra;
            
            const lbl = document.createElement('label');
            lbl.innerHTML = '<span style="color:#64748b; font-weight:normal; margin-right:4px;">(' + totalSec + ')</span> SECCIÓN ' + letra;
            lbl.style.cssText = 'font-size:0.85rem; color:#475569; font-weight:600; cursor:pointer; user-select:none; margin:0;';
            lbl.htmlFor = inp.id;
            
            wrap.appendChild(lbl); wrap.appendChild(inp);
            grid.appendChild(wrap);
        }
        div.appendChild(grid);
        return div;
    }

    if (mat > 0) contenido.appendChild(_crearBloque('MATERNAL', 'maternal', mat, VAC['maternal']));
    if (pre > 0) contenido.appendChild(_crearBloque('PREESCOLAR', 'preescolar', pre, VAC['preescolar']));

    if (pri > 0) {
        let dist = [];
        for (let i = 0; i < 6; i++) {
            const inp = document.querySelector(`.sec-pri-grado-input[data-grado="${i + 1}"]`);
            dist[i] = inp ? (parseInt(inp.value) || 0) : 0;
        }
        if (dist.every(x => x === 0)) {
            dist = _distribuirSecciones(pri, 6);
        }
        const ORDINALES = ['1ER','2DO','3ER','4TO','5TO','6TO'];
        const dataPri = VAC['primaria'] ? JSON.parse(JSON.stringify(VAC['primaria'])) : {};
        for (let g = 0; g < 6; g++) {
            if (dist[g] === 0) continue;
            const divG = document.createElement('div');
            divG.style.cssText = 'margin-bottom:1rem; border:1px solid #fde68a; border-radius:8px; padding:0.85rem; background:#fffbeb;';
            const hG = document.createElement('h4');
            hG.textContent = ORDINALES[g] + ' GRADO';
            hG.style.cssText = 'margin:0 0 0.6rem; font-size:0.9rem; color:#92400e; font-weight:700;';
            divG.appendChild(hG);
            const gridG = document.createElement('div');
            gridG.style.cssText = 'display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:0.4rem;';
            
            for (let s = 0; s < dist[g]; s++) {
                const letra = _letraSec(s, dist[g]);
                const clave = String(g + 1) + letra;
                const guardado = _getGuardado(dataPri, clave);
                const wrapG = document.createElement('div');
                wrapG.style.cssText = 'display:flex; align-items:center; justify-content:space-between; gap:0.5rem; background:#fff; padding:0.5rem 0.8rem; border-radius:4px; border:1px solid #e2e8f0;';
                
                const ident = 'primaria-' + (g + 1) + letra;
                const inputsFemMas = document.querySelectorAll('.mat-input.mat-primaria[data-grupo="' + ident + '"]');
                let totalSec = 0;
                inputsFemMas.forEach(i => totalSec += (parseInt(i.value) || 0));
                
                const inpG = document.createElement('input');
                inpG.type = 'checkbox'; 
                inpG.checked = (guardado !== 0 && guardado !== undefined && guardado !== "");
                inpG.dataset.plan = 'primaria'; inpG.dataset.grado = String(g + 1); inpG.dataset.sec = letra;
                inpG.className = 'vac-input';
                inpG.style.cssText = 'width:18px; height:18px; cursor:pointer; accent-color:#f59e0b; margin:0 !important; padding:0 !important; flex-shrink:0;';
                inpG.id = 'chk-vac-pri-' + (g+1) + '-' + letra;
                
                const lblG = document.createElement('label');
                lblG.innerHTML = '<span style="color:#64748b; font-weight:normal; margin-right:4px;">(' + totalSec + ')</span> ' + ORDINALES[g] + ' ' + letra;
                lblG.style.cssText = 'font-size:0.85rem; color:#475569; font-weight:600; cursor:pointer; user-select:none; margin:0;';
                lblG.htmlFor = inpG.id;
                
                wrapG.appendChild(lblG); wrapG.appendChild(inpG);
                gridG.appendChild(wrapG);
            }
            divG.appendChild(gridG);
            contenido.appendChild(divG);
        }
    }

    const modal = document.getElementById('modal-vacantes');
    modal.style.display = 'flex';
}

// Control del Modal de Vacantes
document.getElementById('btn-cancelar-vacantes')?.addEventListener('click', () => {
    document.getElementById('modal-vacantes').style.display = 'none';
});

document.getElementById('btn-confirmar-vacantes')?.addEventListener('click', () => {
    const inputs = document.querySelectorAll('#vacantes-contenido .vac-input');
    const vacFinal = { maternal: {}, preescolar: {}, primaria: {} };

    inputs.forEach(inp => {
        const val = inp.type === 'checkbox' ? (inp.checked ? 1 : 0) : (parseInt(inp.value, 10) || 0);
        if (val <= 0) return;
        const plan = inp.dataset.plan || '';
        const sec = inp.dataset.sec || '';
        const grado = inp.dataset.grado || '';

        if (plan === 'maternal' || plan === 'preescolar') {
            vacFinal[plan][sec] = val;
        } else if (plan === 'primaria') {
            vacFinal.primaria[grado + sec] = val;
        }
    });

    ['maternal', 'preescolar', 'primaria'].forEach(k => {
        if (Object.keys(vacFinal[k]).length === 0) delete vacFinal[k];
    });

    window._VACANTES_TEMP = vacFinal;
    document.getElementById('modal-vacantes').style.display = 'none';
    
    
});

// Selector de Vacantes SI/NO
document.getElementById('toggle-vacantes')?.addEventListener('click', (e) => {
    if (e.target.tagName.toLowerCase() === 'button') {
        const val = e.target.getAttribute('data-val');
        
        // Estilos del toggle
        document.querySelectorAll('#toggle-vacantes button').forEach(b => {
            b.style.background = 'transparent';
            b.style.color = 'var(--primary-color)';
            b.style.fontWeight = 'normal';
        });
        e.target.style.background = val === 'SI' ? '#fef3c7' : '#dcfce7';
        e.target.style.color = val === 'SI' ? '#b45309' : '#166534';
        e.target.style.fontWeight = 'bold';

        if (val === 'NO') {
            window._VACANTES_TEMP = {};
        } else if (val === 'SI') {
            _abrirModalVacantes();
        }
    }
});

// =============================================================================
// PIZARRA DE USUARIOS (ESCOLAR / DESPACHO) - V2.38.9
// =============================================================================

function actualizarHeaderUsuarioUnificado(esPlanta = false) {
  const u = window.sgh_user_data || {};
  const avatarEl = document.getElementById('user-header-avatar');
  const nameEl = document.getElementById('user-header-name');
  if (!nameEl) return;

  const rol = u.rol || '';
  let siglas = esPlanta ? 'PC' : 'DP';
  if (rol === 'superadmin' || rol === 'admin') siglas = 'SA';
  else if (rol === 'zonadmin') siglas = 'ZA';
  else if (rol === 'munadmin') siglas = 'CM';
  else if (rol === 'plantadmin' || esPlanta) siglas = 'PC';

  if (avatarEl) avatarEl.textContent = siglas;

  const mun = (u.jerarquia?.municipio || u.municipio || '').trim().toUpperCase();
  const nombreBase = (u.nombre || '').trim();
  const nombreTexto = (rol === 'munadmin' && mun)
    ? (nombreBase ? `${nombreBase} (${mun})` : `Coordinador (${mun})`)
    : (nombreBase || (esPlanta ? 'Planta Central' : 'Director de Plantel'));

  nameEl.style.display = 'block';
  nameEl.textContent = nombreTexto;
  nameEl.title = nombreTexto;

  const len = nombreTexto.length;
  if (len > 35) {
    nameEl.style.fontSize = '0.68rem';
    nameEl.style.lineHeight = '1.1';
    nameEl.style.maxWidth = '150px';
  } else if (len > 25) {
    nameEl.style.fontSize = '0.74rem';
    nameEl.style.lineHeight = '1.15';
    nameEl.style.maxWidth = '180px';
  } else if (len > 18) {
    nameEl.style.fontSize = '0.78rem';
    nameEl.style.maxWidth = '210px';
  } else {
    nameEl.style.fontSize = '0.85rem';
    nameEl.style.maxWidth = '250px';
  }
}

function configurarPizarraUsuario(codigoDEA, data, esPlanta) {
  actualizarHeaderUsuarioUnificado(esPlanta);
  const subnav = document.getElementById('subnav-usuario-container');
  if (subnav) subnav.style.display = 'flex';

  const tabMatricula = document.getElementById('tab-btn-matricula');
  const labelPersonal = document.getElementById('label-tab-personal');
  const badgeRol = document.getElementById('subnav-badge-rol');

  const contentEscolar = document.getElementById('pizarra-escolar-content');
  const contentDespacho = document.getElementById('pizarra-despacho-content');

  if (esPlanta) {
    if (tabMatricula) tabMatricula.style.display = 'none';
    if (labelPersonal) labelPersonal.textContent = 'Nómina del Despacho';
    if (badgeRol) {
      badgeRol.textContent = '🏢 Despacho Administrativo';
      badgeRol.style.background = '#faf5ff';
      badgeRol.style.color = '#7c3aed';
      badgeRol.style.borderColor = '#e9d5ff';
    }

    if (contentEscolar) contentEscolar.style.display = 'none';
    if (contentDespacho) contentDespacho.style.display = 'block';

    // Poblar Header Despacho
    const bCod = document.getElementById('pizarra-plant-badge-cod');
    const bTipo = document.getElementById('pizarra-plant-badge-tipo');
    const hNombre = document.getElementById('pizarra-plant-nombre');
    const pUbic = document.getElementById('pizarra-plant-ubicacion');

    if (bCod) bCod.textContent = codigoDEA || 'SEDE CENTRAL';
    if (bTipo) bTipo.textContent = data?.denominacion || 'ADMINISTRATIVO';
    const nomSede = (typeof data?.['nombre-plantel'] === 'object' && data?.['nombre-plantel'] !== null)
      ? (data['nombre-plantel'].nominal || '')
      : (data?.nombre_plantel || data?.nombre || data?.denominacion || 'Sede Administrativa');
    if (hNombre) hNombre.textContent = nomSede;
    if (pUbic) pUbic.textContent = `📍 Municipio ${data?.municipio || 'Libertador'} — Planta Central`;

  } else {
    if (tabMatricula) tabMatricula.style.display = 'inline-flex';
    if (labelPersonal) labelPersonal.textContent = 'Nómina de Personal';
    if (badgeRol) {
      badgeRol.textContent = '🏫 Plantel Educativo';
      badgeRol.style.background = '#e0f2fe';
      badgeRol.style.color = '#0284c7';
      badgeRol.style.borderColor = '#bae6fd';
    }

    if (contentEscolar) contentEscolar.style.display = 'block';
    if (contentDespacho) contentDespacho.style.display = 'none';

    // Poblar Header Escolar
    const bDea = document.getElementById('pizarra-pla-badge-dea');
    const bDep = document.getElementById('pizarra-pla-badge-dependencia');
    const bTur = document.getElementById('pizarra-pla-badge-turno');
    const hNombre = document.getElementById('pizarra-pla-nombre');
    const pUbic = document.getElementById('pizarra-pla-ubicacion');

    if (bDea) bDea.textContent = `DEA: ${codigoDEA || 'S/D'}`;
    if (bDep) bDep.textContent = (data?.dependencia || 'ESTADAL').toUpperCase();
    const turnoVal = (data?.['turno-plantel'] || data?.turno || 'MAÑANA').toUpperCase();
    if (bTur) bTur.textContent = turnoVal;
    
    const eponimoVal = (typeof data?.['nombre-plantel'] === 'object' && data?.['nombre-plantel'] !== null)
      ? (data['nombre-plantel']['nuevo-eponimo'] || data['nombre-plantel'].nominal || '')
      : (data?.nuevo_eponimo || data?.nombre_plantel || data?.nombre || 'Plantel Educativo');
    if (hNombre) hNombre.textContent = eponimoVal;
    if (pUbic) pUbic.textContent = `📍 Municipio ${data?.municipio || 'N/A'} — Parroquia ${data?.parroquia || 'N/A'}`;
  }

  if (typeof window.actualizarMetricasPizarraUsuario === 'function') {
    window.actualizarMetricasPizarraUsuario();
  }
  if (typeof window.renderizarSituacionLaboralPersonal === 'function') {
    window.renderizarSituacionLaboralPersonal();
  }
}

window.limpiarFiltrosPersonal = function() {
  const tbody = document.getElementById('tbody-personal-existente');
  const buscador = document.getElementById('buscador-personal');
  const bannerFiltro = document.getElementById('container-filtro-activo');
  const btnResetSit = document.getElementById('btn-reset-filtro-sit');

  if (buscador) buscador.value = '';
  if (bannerFiltro) bannerFiltro.style.display = 'none';
  if (btnResetSit) btnResetSit.style.display = 'none';
  window._filtroSoloPendientesRac = false;
  window._filtroSoloPendientesBienestar = false;
  const btnPendRac = document.getElementById('btn-filtrar-pendientes-rac');
  if (btnPendRac && btnPendRac.textContent.includes('Ver todos')) {
    const pendRows = tbody ? tbody.querySelectorAll('tr[data-pendiente-rac="true"]').length : 0;
    btnPendRac.textContent = pendRows > 0 ? `⚠️ Ver solo pendientes (${pendRows})` : '⚠️ Ver solo pendientes';
  }
  const btnPendBien = document.getElementById('btn-filtrar-pendientes-bienestar');
  if (btnPendBien && btnPendBien.textContent.includes('Ver todos')) {
    const pendBienRows = tbody ? tbody.querySelectorAll('tr[data-pendiente-bienestar="true"]').length : 0;
    btnPendBien.textContent = pendBienRows > 0 ? `⚠️ Ver incompletos Bienestar (${pendBienRows})` : '⚠️ Ver pendientes Bienestar';
  }

  if (!tbody) return;
  const noMatch = tbody.querySelector('#row-no-matches');
  if (noMatch) noMatch.remove();

  const rows = tbody.querySelectorAll('tr');
  rows.forEach(r => {
    if (r.cells.length > 1) {
      r.style.display = '';
    }
  });
};

window.verNominaCompleta = function() {
  window.cambiarTabUsuario('personal');
  window.limpiarFiltrosPersonal();
  const secPers = document.getElementById('seccion-personal-existente');
  if (secPers) {
    setTimeout(() => {
      secPers.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  }
};

window.activarPestanaFicha = function(tabId) {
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
};

window.cambiarTabUsuario = function(tabName) {
  const viewPizarra = document.getElementById('view-tab-pizarra');
  const viewPersonal = document.getElementById('view-tab-personal');
  const viewMatricula = document.getElementById('view-tab-matricula');

  const btnPizarra = document.getElementById('tab-btn-pizarra');
  const btnPersonal = document.getElementById('tab-btn-personal');
  const btnMatricula = document.getElementById('tab-btn-matricula');

  [btnPizarra, btnPersonal, btnMatricula].forEach(b => {
    if (b) b.classList.remove('active');
  });

  if (tabName === 'pizarra') {
    if (viewPizarra) viewPizarra.style.display = 'block';
    if (viewPersonal) viewPersonal.style.display = 'none';
    if (viewMatricula) viewMatricula.style.display = 'none';
    if (btnPizarra) btnPizarra.classList.add('active');
    if (typeof window.actualizarMetricasPizarraUsuario === 'function') {
      window.actualizarMetricasPizarraUsuario();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else if (tabName === 'personal') {
    if (viewPizarra) viewPizarra.style.display = 'none';
    if (viewPersonal) viewPersonal.style.display = 'block';
    if (viewMatricula) viewMatricula.style.display = 'none';
    if (btnPersonal) btnPersonal.classList.add('active');
    const secPers = document.getElementById('seccion-personal-existente');
    if (secPers) secPers.style.display = 'block';
    window.limpiarFiltrosPersonal();
    if (typeof window.renderizarSituacionLaboralPersonal === 'function') {
      window.renderizarSituacionLaboralPersonal();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else if (tabName === 'matricula') {
    if (viewPizarra) viewPizarra.style.display = 'none';
    if (viewPersonal) viewPersonal.style.display = 'none';
    if (viewMatricula) viewMatricula.style.display = 'block';
    if (btnMatricula) btnMatricula.classList.add('active');
    const cardPF = document.getElementById('card-plantel-form');
    if (cardPF) cardPF.style.display = 'block';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
};

window.renderizarSituacionLaboralPersonal = function() {
  const container = document.getElementById('grid-situacion-laboral-personal');
  const badgeTot = document.getElementById('badge-total-sit-personal');
  if (!container) return;

  const personal = window._personalPlantelData || [];
  if (personal.length === 0) {
    container.innerHTML = '<div style="grid-column: 1 / -1; color: #94a3b8; font-size: 0.85rem; text-align: center; padding: 12px;">Sin registros de personal cargados.</div>';
    if (badgeTot) badgeTot.textContent = '0 funcionarios';
    return;
  }

  const sitMap = {};
  let totalActivos = 0;
  personal.forEach(p => {
    let sit = (p['situacion-laboral'] || p['SITUACION LABORAL'] || 'ACTIVO').trim().toUpperCase();
    if (!sit) sit = 'ACTIVO';
    sitMap[sit] = (sitMap[sit] || 0) + 1;
    if (sit.includes('ACTIVO')) totalActivos++;
  });

  const pct = Math.round((totalActivos / personal.length) * 100);
  if (badgeTot) {
    badgeTot.textContent = `${pct}% Activos (${totalActivos}/${personal.length})`;
    badgeTot.style.color = pct >= 90 ? '#16a34a' : (pct >= 70 ? '#ea580c' : '#dc2626');
    badgeTot.style.borderColor = pct >= 90 ? '#bbf7d0' : (pct >= 70 ? '#fed7aa' : '#fecaca');
  }

  container.innerHTML = '';
  const entries = Object.entries(sitMap).sort((a, b) => b[1] - a[1]);
  entries.forEach(([sit, count]) => {
    const item = document.createElement('div');
    item.className = 'pill-situacion-laboral';
    item.style.cssText = 'background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 12px; display: flex; justify-content: space-between; align-items: center; cursor: pointer; transition: all 0.2s ease;';
    item.innerHTML = `
      <span style="color: #334155; font-size: 0.82rem; font-weight: 600;">${sit}</span>
      <span style="font-weight: 800; color: #0f172a; font-size: 0.9rem; background: #f1f5f9; padding: 2px 8px; border-radius: 6px; border: 1px solid #cbd5e1; margin-left: 6px;">${count}</span>
    `;
    item.onmouseover = () => {
      item.style.borderColor = '#0284c7';
      item.style.background = '#f0f9ff';
      item.style.transform = 'translateY(-1px)';
    };
    item.onmouseout = () => {
      item.style.borderColor = '#cbd5e1';
      item.style.background = '#ffffff';
      item.style.transform = 'none';
    };
    item.onclick = () => window.filtrarPersonalPorSituacion(sit);
    container.appendChild(item);
  });
};

window.verSituacionLaboral = function() {
  window.cambiarTabUsuario('personal');
  window.limpiarFiltrosPersonal();
  if (typeof window.renderizarSituacionLaboralPersonal === 'function') {
    window.renderizarSituacionLaboralPersonal();
  }
  const panel = document.getElementById('panel-situacion-laboral-personal');
  if (panel) {
    setTimeout(() => {
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  }
};

window.filtrarPersonalPorSituacion = function(sitBuscada) {
  const tbody = document.getElementById('tbody-personal-existente');
  const bannerFiltro = document.getElementById('container-filtro-activo');
  const txtFiltro = document.getElementById('texto-filtro-activo');
  const btnResetSit = document.getElementById('btn-reset-filtro-sit');

  if (!tbody) return;

  const noMatch = tbody.querySelector('#row-no-matches');
  if (noMatch) noMatch.remove();

  const norm = sitBuscada.trim().toUpperCase();
  const rows = tbody.querySelectorAll('tr');
  let matchCount = 0;
  rows.forEach(r => {
    if (r.cells.length <= 1) return;
    const sitRow = (r.dataset.situacion || '').toUpperCase();
    if (sitRow.includes(norm) || (norm === 'ACTIVO' && (!sitRow || sitRow.includes('ACTIVO')))) {
      r.style.display = '';
      matchCount++;
    } else {
      r.style.display = 'none';
    }
  });

  if (matchCount === 0) {
    const trEmpty = document.createElement('tr');
    trEmpty.id = 'row-no-matches';
    trEmpty.innerHTML = `<td colspan="5" style="text-align: center; padding: 25px; color: #64748b; font-weight: 500;">No se encontraron funcionarios en condición: ${sitBuscada}.</td>`;
    tbody.appendChild(trEmpty);
  }

  if (bannerFiltro && txtFiltro) {
    bannerFiltro.style.display = 'flex';
    txtFiltro.textContent = `💼 Filtrado por Condición: ${sitBuscada} (${matchCount})`;
  }
  if (btnResetSit) btnResetSit.style.display = 'inline-block';

  if (window.showToast) {
    window.showToast(`Mostrando ${matchCount} funcionario(s) en condición ${sitBuscada}`, 'info');
  }
};

window.filtrarPersonalAltoNivel = function() {
  window.cambiarTabUsuario('personal');
  const tbody = document.getElementById('tbody-personal-existente');
  const bannerFiltro = document.getElementById('container-filtro-activo');
  const txtFiltro = document.getElementById('texto-filtro-activo');
  const buscador = document.getElementById('buscador-personal');
  if (buscador) buscador.value = '';

  if (!tbody) return;

  const noMatch = tbody.querySelector('#row-no-matches');
  if (noMatch) noMatch.remove();

  const rows = tbody.querySelectorAll('tr');
  let matchCount = 0;
  rows.forEach(r => {
    if (r.cells.length <= 1) return;
    const isAlto = r.dataset.esAltoNivel === 'true'
      || (r.dataset.cargoPlanta && r.dataset.cargoPlanta !== 'OTROS')
      || ['210LNR', '240LNR', '140LNR', '150LNR'].includes(r.dataset.codRac || '')
      || (r.dataset.codRac || '').includes('LNR')
      || /(JEFE|COORDINADOR|DIRECTOR|DIRECTORA|SUPERVISOR|RESPONSABLE|ENCARGADUR|ALTO NIVEL)/.test((r.dataset.cargo || '') + ' ' + (r.textContent || ''));
    if (isAlto) {
      r.style.display = '';
      matchCount++;
    } else {
      r.style.display = 'none';
    }
  });

  if (matchCount === 0) {
    const trEmpty = document.createElement('tr');
    trEmpty.id = 'row-no-matches';
    trEmpty.innerHTML = '<td colspan="5" style="text-align: center; padding: 25px; color: #64748b; font-weight: 500;">No se encontraron funcionarios de Alto Nivel adscritos a esta sede.</td>';
    tbody.appendChild(trEmpty);
  }

  if (bannerFiltro && txtFiltro) {
    bannerFiltro.style.display = 'flex';
    txtFiltro.textContent = `🏛️ Filtrado: Cargos de Alto Nivel (${matchCount})`;
  }

  if (window.showToast) {
    window.showToast(`Mostrando ${matchCount} funcionario(s) de Alto Nivel`, 'info');
  }

  const secPers = document.getElementById('seccion-personal-existente');
  if (secPers) {
    setTimeout(() => {
      secPers.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  }
};

window.filtrarPersonalApoyo = function() {
  window.cambiarTabUsuario('personal');
  const tbody = document.getElementById('tbody-personal-existente');
  const bannerFiltro = document.getElementById('container-filtro-activo');
  const txtFiltro = document.getElementById('texto-filtro-activo');
  const buscador = document.getElementById('buscador-personal');
  if (buscador) buscador.value = '';

  if (!tbody) return;

  const noMatch = tbody.querySelector('#row-no-matches');
  if (noMatch) noMatch.remove();

  const rows = tbody.querySelectorAll('tr');
  let matchCount = 0;
  rows.forEach(r => {
    if (r.cells.length <= 1) return;
    const isAlto = r.dataset.esAltoNivel === 'true'
      || (r.dataset.cargoPlanta && r.dataset.cargoPlanta !== 'OTROS')
      || ['210LNR', '240LNR', '140LNR', '150LNR'].includes(r.dataset.codRac || '')
      || (r.dataset.codRac || '').includes('LNR')
      || /(JEFE|COORDINADOR|DIRECTOR|DIRECTORA|SUPERVISOR|RESPONSABLE|ENCARGADUR|ALTO NIVEL)/.test((r.dataset.cargo || '') + ' ' + (r.textContent || ''));
    if (!isAlto) {
      r.style.display = '';
      matchCount++;
    } else {
      r.style.display = 'none';
    }
  });

  if (matchCount === 0) {
    const trEmpty = document.createElement('tr');
    trEmpty.id = 'row-no-matches';
    trEmpty.innerHTML = '<td colspan="5" style="text-align: center; padding: 25px; color: #64748b; font-weight: 500;">No se encontraron funcionarios de apoyo adscritos a esta sede.</td>';
    tbody.appendChild(trEmpty);
  }

  if (bannerFiltro && txtFiltro) {
    bannerFiltro.style.display = 'flex';
    txtFiltro.textContent = `🏢 Filtrado: Personal de Apoyo (${matchCount})`;
  }

  if (window.showToast) {
    window.showToast(`Mostrando ${matchCount} funcionario(s) de Apoyo`, 'info');
  }

  const secPers = document.getElementById('seccion-personal-existente');
  if (secPers) {
    setTimeout(() => {
      secPers.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  }
};

window.actualizarMetricasPizarraUsuario = function() {
  const dp = window.currentPlantelInfo || window.currentPlantel || {};
  const esPlanta = window.sgh_user_data?.rol === 'plantadmin' 
    || dp.es_planta 
    || dp.denominacion === 'SEDE ADMINISTRATIVA'
    || window.currentPlantel?.es_planta
    || window.currentPlantel?.denominacion === 'SEDE ADMINISTRATIVA';

  const personal = window._personalPlantelData || [];

  if (esPlanta) {
    // === METRICAS PIZARRA DE DESPACHO ===
    const elPersonalNum = document.getElementById('stat-plant-personal-num');
    const elPersonalDesc = document.getElementById('stat-plant-personal-desc');
    const elAltoNivelNum = document.getElementById('stat-plant-altonivel-num');
    const elAltoNivelDesc = document.getElementById('stat-plant-altonivel-desc');
    const elApoyoNum = document.getElementById('stat-plant-apoyo-num');
    const elApoyoDesc = document.getElementById('stat-plant-apoyo-desc');
    const elCondicionNum = document.getElementById('stat-plant-condicion-num');
    const elCondicionDesc = document.getElementById('stat-plant-condicion-desc');

    let altoNivelCount = 0;
    let apoyoCount = 0;
    let activosCount = 0;

    personal.forEach(p => {
      const cargoPlanta = (p['cargo-planta'] || p.cargo_planta || '').toString().trim().toUpperCase();
      const codRac = (p['codigo-rac'] || p['codigo-cargo'] || '').toString().trim().toUpperCase();
      const cargo = (p.cargo || p['nombre-cargo'] || p['denominacion-cargo'] || '').toString().trim().toUpperCase();

      const esAlto = (cargoPlanta && cargoPlanta !== 'OTROS')
        || ['210LNR', '240LNR', '140LNR', '150LNR'].includes(codRac)
        || codRac.includes('LNR')
        || /(JEFE|COORDINADOR|DIRECTOR|DIRECTORA|SUPERVISOR|RESPONSABLE|ENCARGADUR|ALTO NIVEL)/.test(cargo);

      if (esAlto) {
        altoNivelCount++;
      } else {
        apoyoCount++;
      }

      const sit = (p['situacion-laboral'] || p['SITUACION LABORAL'] || '').toString().trim().toUpperCase();
      if (!sit || sit.includes('ACTIVO')) {
        activosCount++;
      }
    });

    if (elPersonalNum) elPersonalNum.textContent = personal.length;
    if (elPersonalDesc) elPersonalDesc.textContent = `${activosCount} funcionarios activos`;

    if (elAltoNivelNum) elAltoNivelNum.textContent = altoNivelCount;
    if (elAltoNivelDesc) elAltoNivelDesc.textContent = altoNivelCount === 1 ? '1 cargo de Alto Nivel' : `${altoNivelCount} cargos de Alto Nivel`;

    if (elApoyoNum) elApoyoNum.textContent = apoyoCount;
    if (elApoyoDesc) elApoyoDesc.textContent = `${apoyoCount} funcionarios de apoyo`;

    const pctActivos = personal.length > 0 ? Math.round((activosCount / personal.length) * 100) : 100;
    if (elCondicionNum) elCondicionNum.textContent = `${pctActivos}%`;
    if (elCondicionDesc) elCondicionDesc.textContent = `${activosCount} de ${personal.length} en servicio`;

  } else {
    // === METRICAS PIZARRA ESCOLAR ===
    const elPersonalNum = document.getElementById('stat-pla-personal-num');
    const elPersonalDesc = document.getElementById('stat-pla-personal-desc');
    const elMatriculaNum = document.getElementById('stat-pla-matricula-num');
    const elMatriculaDesc = document.getElementById('stat-pla-matricula-desc');
    const elEstatusNum = document.getElementById('stat-pla-estatus-num');
    const elEstatusDesc = document.getElementById('stat-pla-estatus-desc');
    const elSeccionesNum = document.getElementById('stat-pla-secciones-num');
    const elSeccionesDesc = document.getElementById('stat-pla-secciones-desc');

    let docentes = 0;
    let admin = 0;
    let obreros = 0;

    personal.forEach(p => {
      const tipo = (p['tipo-personal'] || p['TIPO PERSONAL'] || '').toString().trim().toUpperCase();
      if (tipo.includes('DOCENTE')) docentes++;
      else if (tipo.includes('ADMINISTRATIVO')) admin++;
      else if (tipo.includes('OBRERO')) obreros++;
    });

    if (elPersonalNum) elPersonalNum.textContent = personal.length;
    if (elPersonalDesc) elPersonalDesc.textContent = `${docentes} Docentes | ${admin} Admin | ${obreros} Obr`;

    // Matrícula
    const mat = dp.matricula || window.currentPlantel?.matricula || {};
    let varones = 0;
    let hembras = 0;
    let totalMat = 0;

    // Prioridad 1: Totales oficiales consolidados del objeto matrícula (fuente canónica del plantel)
    const directTot = parseInt(mat['total-gen'] ?? dp['matricula-total'] ?? window.currentPlantel?.['matricula-total'] ?? 0, 10);
    const directMas = parseInt(mat['total-gen-mas'] ?? dp['matricula-mas'] ?? dp.masculino ?? window.currentPlantel?.['total-gen-mas'] ?? -1, 10);
    const directFem = parseInt(mat['total-gen-fem'] ?? dp['matricula-fem'] ?? dp.femenino ?? window.currentPlantel?.['total-gen-fem'] ?? -1, 10);

    if (directTot > 0 && directMas >= 0 && directFem >= 0 && (directMas + directFem === directTot)) {
      totalMat = directTot;
      varones = directMas;
      hembras = directFem;
    } else {
      // 1. Sumar por secciones hoja ignorando nodos totalizadores, vacantes y alias duplicados (maternal/materna)
      function sumarSexos(obj) {
        if (!obj || typeof obj !== 'object') return;
        if (obj.mas !== undefined || obj.fem !== undefined) {
          varones += Number(obj.mas || 0);
          hembras += Number(obj.fem || 0);
          return;
        }
        for (const k in obj) {
          if (!Object.prototype.hasOwnProperty.call(obj, k)) continue;
          const kLower = String(k).toLowerCase();
          if (kLower.startsWith('total-') || kLower === 'total' || kLower.includes('resumen') || kLower.includes('vacante') || kLower.startsWith('vac_')) continue;
          // Evitar doble conteo por alias duplicado (maternal y materna guardados simultáneamente)
          if (kLower === 'materna' && obj.maternal) continue;
          if (typeof obj[k] === 'object' && obj[k] !== null) {
            sumarSexos(obj[k]);
          }
        }
      }
      sumarSexos(mat);

      totalMat = varones + hembras;

      // 2. Si no hubo desglose pero hay total consolidado
      if (totalMat === 0 && directTot > 0) {
        totalMat = directTot;
        varones = directMas >= 0 ? directMas : 0;
        hembras = directFem >= 0 ? directFem : 0;
      }
    }

    if (elMatriculaNum) elMatriculaNum.textContent = totalMat;
    if (elMatriculaDesc) {
      elMatriculaDesc.textContent = (varones + hembras > 0) ? `♂ ${varones} Varones | ♀ ${hembras} Hembras` : 'Total estudiantes';
    }

    // Estatus de Matrícula
    if (elEstatusNum && elEstatusDesc) {
      if (totalMat > 0) {
        elEstatusNum.innerHTML = '<span style="color: #16a34a;">Al Día</span>';
        elEstatusDesc.textContent = 'Jornada 2026 verificada';
      } else {
        elEstatusNum.innerHTML = '<span style="color: #dc2626;">Pendiente</span>';
        elEstatusDesc.textContent = 'Carga requerida en Paso 1';
      }
    }

    // Secciones / Aulas (Cálculo unificado por nivel/plan sin omitir Media cuando existe Inicial/Primaria)
    const countSecKeys = (obj) => {
      if (!obj || typeof obj !== 'object') return 0;
      return Object.keys(obj).filter(k => k.length === 1 && /^[A-Z]$/i.test(k)).length;
    };
    const countSpNode = (node) => {
      if (typeof node === 'number') return Math.min(Math.max(0, node), 15);
      if (!node || typeof node !== 'object') return 0;
      let acc = 0;
      for (const [subK, subVal] of Object.entries(node)) {
        if (subK.startsWith('total')) continue;
        if (typeof subVal === 'number') acc += Math.min(Math.max(0, subVal), 15);
        else if (subVal && typeof subVal === 'object') acc += countSecKeys(subVal);
      }
      return acc;
    };

    const sp = dp?.['secciones-planes'] || window.currentPlantel?.['secciones-planes'] || {};
    let totalSecciones = 0;

    // 1. Educación Inicial (Plan 20000: Maternal y Preescolar)
    const matObj = mat?.basica?.['20000']?.maternal || mat?.basica?.['20000']?.materna;
    let secMat = countSecKeys(matObj);
    if (secMat === 0 && (sp?.['20000']?.maternal || sp?.['20000']?.materna)) {
      secMat = countSpNode(sp['20000'].maternal || sp['20000'].materna);
    }
    let secPre = countSecKeys(mat?.basica?.['20000']?.preescolar);
    if (secPre === 0 && sp?.['20000']?.preescolar) {
      secPre = countSpNode(sp['20000'].preescolar);
    }
    totalSecciones += secMat + secPre;

    // 2. Educación Primaria (Plan 21000: 1ro a 6to grado)
    let secPri = 0;
    for (let g = 1; g <= 6; g++) {
      const deMat = countSecKeys(mat?.basica?.['21000']?.[String(g)]);
      if (deMat > 0) {
        secPri += deMat;
      } else if (sp?.['21000'] && typeof sp['21000'] === 'object') {
        secPri += Math.min(Math.max(0, parseInt(sp['21000'][String(g)] || 0) || 0), 15);
      }
    }
    if (secPri === 0 && typeof sp?.['21000'] === 'number') {
      secPri = Math.min(Math.max(0, sp['21000']), 15);
    }
    totalSecciones += secPri;

    // 3. Modalidades Especial y Adultos
    let secEsp = countSecKeys(mat?.modalidades?.especial?.grupos);
    if (secEsp === 0 && sp?.especial !== undefined) secEsp = countSpNode(sp.especial);
    let secAdu = countSecKeys(mat?.modalidades?.adulto?.grupos);
    if (secAdu === 0 && sp?.adulto !== undefined) secAdu = countSpNode(sp.adulto);
    totalSecciones += secEsp + secAdu;

    // 4. Media General y Media Técnica (las secciones por año viven en secciones-planes cuando mat.media solo guarda totales)
    const mediaPlanesContados = new Set();
    if (mat?.media) {
      ['media-general', 'media-tecnica'].forEach(mod => {
        if (!mat.media[mod]) return;
        for (const menc in mat.media[mod]) {
          if (menc.startsWith('total-')) continue;
          const mencObj = mat.media[mod][menc];
          if (typeof mencObj !== 'object' || mencObj === null) continue;
          let secMenc = 0;
          for (const yr in mencObj) {
            if (yr.startsWith('total-')) continue;
            const yrObj = mencObj[yr];
            if (typeof yrObj === 'object' && yrObj !== null) {
              secMenc += countSecKeys(yrObj);
            }
          }
          if (secMenc > 0) {
            totalSecciones += secMenc;
            mediaPlanesContados.add(menc);
          }
        }
      });
    }
    Object.keys(sp || {}).forEach(planId => {
      if (planId === '20000' || planId === '21000' || planId === 'especial' || planId === 'adulto') return;
      if (mediaPlanesContados.has(planId)) return;
      totalSecciones += countSpNode(sp[planId]);
    });



    if (elSeccionesNum) elSeccionesNum.textContent = totalSecciones;
    if (elSeccionesDesc) elSeccionesDesc.textContent = totalSecciones === 1 ? '1 aula activa' : `${totalSecciones} aulas activas`;
  }

  if (typeof window.renderizarSituacionLaboralPersonal === 'function') {
    window.renderizarSituacionLaboralPersonal();
  }
};

window.abrirFichaDesdePizarra = async function() {
  const dea = window.currentPlantelDEA;
  if (!dea) return;
  if (typeof window.abrirFichaAuditoria === 'function') {
    window.abrirFichaAuditoria(dea);
  } else {
    try {
      const m = await import('./admin.js');
      if (m && typeof m.abrirFichaAuditoria === 'function') {
        m.abrirFichaAuditoria(dea);
      } else {
        window.cambiarTabUsuario('matricula');
      }
    } catch (e) {
      console.warn("No se pudo cargar modal de ficha:", e);
      window.cambiarTabUsuario('matricula');
    }
  }
};

async function checkPlantelData(codigoDEA) {
  try {
    const docRef = doc(db, "planteles", codigoDEA);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      const data = docSnap.data();
      // Verificamos si los datos requeridos existen
      // Siempre mostrar la pantalla de datos del plantel (formulario de matrícula/secciones)
      // ya no enviamos al dashboard-view antiguo.
      currentPlantel = data;
        window.currentPlantelDEA = codigoDEA;
        mostrarCandado(codigoDEA, data);
      
      // Suscripción reactiva a cambios en Firestore para mantener el UI actualizado con los datos reales
      if (window._unsubPlantel) {
          window._unsubPlantel(); // Desuscribir el anterior si cambió de escuela
      }
      window._unsubPlantel = onSnapshot(docRef, (snap) => {
          if (snap.exists()) {
              const liveData = snap.data();
              console.log("🔥 [onSnapshot] Datos recibidos de Firestore:", liveData.matricula);
              const inpMatTotal = document.getElementById('inp-matricula-total');
              if (liveData.personal_resumen && liveData.personal_resumen.length > 0) {
                  const tbody = document.getElementById('tbody-lista-personal');
                  const seccionLista = document.getElementById('seccion-lista-personal');
                  if (tbody && seccionLista) {
                      seccionLista.style.display = 'block';
                      tbody.innerHTML = liveData.personal_resumen.map(p => 
                          '<tr style="border-bottom: 1px solid #f1f5f9;">' +
                          '<td style="padding: 12px; color: #334155;">' + (p.cedula || '') + '</td>' +
                          '<td style="padding: 12px; color: #334155; font-weight: 500;">' + (p.nombre || '') + '</td>' +
                          '<td style="padding: 12px; color: #64748b;">' + (p.cargo || '') + '</td>' +
                          '</tr>'
                      ).join('');
                  }
              } else {
                  const seccionLista = document.getElementById('seccion-lista-personal');
                  if (seccionLista) seccionLista.style.display = 'none';
              }
              
              if (inpMatTotal && liveData.matricula && liveData.matricula["total-gen"] !== undefined) {
                  inpMatTotal.value = liveData.matricula["total-gen"];
                  console.log("✅ [onSnapshot] Input de Matrícula Total actualizado a:", liveData.matricula["total-gen"]);
              }
              currentPlantel = liveData;
              if (typeof window.actualizarMetricasPizarraUsuario === 'function') {
                  window.actualizarMetricasPizarraUsuario();
              }
          }
      });
    } else {
      // El plantel no existe en la base de datos! (Caso de planteles faltantes en CSV)
      mostrarCandado(codigoDEA, null);
    }
  } catch (error) {
    console.error("Error validando plantel en Firestore:", error);
    console.warn("Mostrando candado por defecto debido a error (posible falta de permisos o sin conexión)");
    mostrarCandado(codigoDEA, null);
  }
}

async function mostrarCandado(codigoDEA, dataParcial) {
    showView('lock-screen');
    
    // ==========================================
    // SISTEMA DE COACCIÓN Y MODO SUPERVISIÓN
    // ==========================================
    let styleTag = document.getElementById('style-coaccion');
    if (!styleTag) {
        styleTag = document.createElement('style');
        styleTag.id = 'style-coaccion';
        document.head.appendChild(styleTag);
    }

    const esPlantAdmin = window.sgh_user_data?.rol === 'plantadmin' || dataParcial?.es_planta || dataParcial?.denominacion === 'SEDE ADMINISTRATIVA';
    actualizarHeaderUsuarioUnificado(esPlantAdmin);

    if (esPlantAdmin) {
        window._requierePaso1 = false;
        styleTag.innerHTML = `
            #card-plantel-form { display: none !important; }
            #plantel-form { display: none !important; }
            #banner-alerta-paso1-top { display: none !important; }
            #contenedor-seleccion-planes { display: none !important; }
            #mensaje-sin-planes { display: none !important; }
            #contenedor-matricula { display: none !important; }
            #contenedor-acciones-matricula { display: none !important; }
            #banner-candado-paso1 { display: none !important; }
            #btn-guardar-matricula { display: none !important; }
            #btn-incorporar-traslado { display: none !important; }
            #seccion-asistencia { display: none !important; }
            #seccion-cuadratura { display: none !important; }
            #container-detalle-pedagogico-rac { display: none !important; }
            #banner-progreso-pedagogico-rac { display: none !important; }
            #container-carga-horaria-academica { display: none !important; }
            #container-oficina { display: block !important; }
            #container-cargo-planta { display: block !important; }
            #container-estructura-municipal { display: none !important; }
            #container-cargo-estructura-municipal { display: none !important; }
            #seccion-personal-existente { display: block !important; }
        `;
        const cardPF = document.getElementById('card-plantel-form');
        if (cardPF) cardPF.style.display = 'none';
    } else if (window._modoSupervision) {
        styleTag.innerHTML = `
            #btn-guardar-matricula { display: none !important; }
            #plantel-form input:not([readonly]), #plantel-form select { pointer-events: none !important; opacity: 0.7 !important; }
            #seccion-registro-personal { display: none !important; }
            #seccion-personal-existente { display: block !important; }
            #contenedor-seleccion-planes { pointer-events: none !important; }
            #contenedor-seleccion-planes input, 
            #contenedor-seleccion-planes select, 
            #contenedor-seleccion-planes button,
            #contenedor-seleccion-planes label,
            .card-plan-selector { pointer-events: none !important; cursor: default !important; }
            #sel-agregar-mencion-tecnica { display: none !important; }
            .btn-quitar-plan-mt { display: none !important; }
            #btn-incorporar-traslado { display: none !important; }
        `;
        const secMatriculaForm = document.getElementById('plantel-form');
        if (secMatriculaForm) {
            const inputs = secMatriculaForm.querySelectorAll('input:not([readonly]), select');
            inputs.forEach(i => i.disabled = true);
        }
        const contPlanes = document.getElementById('contenedor-seleccion-planes');
        if (contPlanes) {
            contPlanes.querySelectorAll('input, select, button').forEach(i => i.disabled = true);
        }
    } else {
        let sessionConfig = sessionStorage.getItem('sgh_despliegue_config');
        if (!sessionConfig) {
            try {
                const snapDesp = await getDoc(doc(db, "configuracion", "despliegue"));
                if (snapDesp.exists()) {
                    sessionConfig = JSON.stringify(snapDesp.data());
                    sessionStorage.setItem('sgh_despliegue_config', sessionConfig);
                }
            } catch(e) {}
        }
        if (sessionConfig) {
            try {
                const config = JSON.parse(sessionConfig);
                const modo = config.modo_operacion || 'TOTAL';
                let cssRules = '';
                
                // CSS rules with !important override any inline .style.display = 'block' from other scripts
                if (modo === 'SOLO_MATRICULA') {
                    cssRules = `
                        #seccion-personal-existente { display: none !important; }
                        #seccion-registro-personal { display: none !important; }
                        #btn-nuevo-personal { display: none !important; }
                        #btn-incorporar-traslado { display: none !important; }
                        #banner-alerta-paso1-top, #banner-candado-paso1 { display: none !important; }
                    `;
                } 
                else if (modo === 'SOLO_AGREGAR_PERSONAL') {
                    cssRules = `
                        #btn-guardar-matricula { display: none !important; }
                        #plantel-form input:not([readonly]), #plantel-form select { pointer-events: none !important; opacity: 0.6 !important; }
                        #contenedor-seleccion-planes { pointer-events: none !important; opacity: 0.6 !important; }
                        #seccion-personal-existente { display: block !important; }
                        #seccion-personal-existente .btn-editar, #seccion-personal-existente .btn-eliminar { display: none !important; }
                        #btn-nuevo-personal { display: inline-flex !important; }
                        #banner-alerta-paso1-top, #banner-candado-paso1 { display: none !important; }
                    `;
                } 
                else if (modo === 'SOLO_EDITAR_PERSONAL') {
                    cssRules = `
                        #btn-guardar-matricula { display: none !important; }
                        #plantel-form input:not([readonly]), #plantel-form select { pointer-events: none !important; opacity: 0.6 !important; }
                        #contenedor-seleccion-planes { pointer-events: none !important; opacity: 0.6 !important; }
                        #seccion-personal-existente { display: block !important; }
                        #btn-nuevo-personal { display: none !important; }
                        #banner-alerta-paso1-top, #banner-candado-paso1 { display: none !important; }
                    `;
                } 
                else if (modo === 'SOLO_EDITAR_PERSONAL_Y_MATRICULA') {
                    cssRules = `
                        #btn-nuevo-personal { display: none !important; }
                    `;
                }
                else if (modo === 'PERSONAL_COMPLETO') {
                    cssRules = `
                        #btn-guardar-matricula { display: none !important; }
                        #plantel-form input:not([readonly]), #plantel-form select { pointer-events: none !important; opacity: 0.6 !important; }
                        #contenedor-seleccion-planes { pointer-events: none !important; opacity: 0.6 !important; }
                        #seccion-personal-existente { display: block !important; }
                        #btn-nuevo-personal { display: inline-flex !important; }
                        #banner-alerta-paso1-top, #banner-candado-paso1 { display: none !important; }
                    `;
                }
                else if (modo === 'TOTAL') {
                    cssRules = `
                        #btn-nuevo-personal { display: inline-flex !important; }
                        #banner-alerta-paso1-top, #banner-candado-paso1 { display: none !important; }
                    `;
                }
                
                styleTag.innerHTML = cssRules;

                // Also forcefully disable the inputs in the DOM to prevent 'Tab' key focusing
                const secMatriculaForm = document.getElementById('plantel-form');
                const disableMatricula = (modo !== 'TOTAL' && modo !== 'SOLO_MATRICULA' && modo !== 'SOLO_EDITAR_PERSONAL_Y_MATRICULA');
                if (secMatriculaForm) {
                    const inputs = secMatriculaForm.querySelectorAll('input:not([readonly]), select');
                    inputs.forEach(i => i.disabled = disableMatricula);
                }
                const contPlanes = document.getElementById('contenedor-seleccion-planes');
                if (contPlanes) {
                    contPlanes.querySelectorAll('input, select, button').forEach(i => i.disabled = disableMatricula);
                }
                
                // To be extra safe with the existing logic, apply inline disabling once
                const btnMatricula = document.getElementById('btn-guardar-matricula');
                if (btnMatricula) {
                    btnMatricula.disabled = disableMatricula;
                }

            } catch(e) { console.error("Error aplicando coacción CSS:", e); }
        }
    }
    
    // Poblar Datos de Solo Lectura desde el Diccionario
    const dp = await findPlantel(codigoDEA);
    if (dp) {
        window.currentPlantelInfo = dp;
        document.getElementById('inp-estado').value = "MÉRIDA";
        document.getElementById('inp-municipio').value = dp.municipio || '';
        document.getElementById('inp-parroquia').value = dp.parroquia || '';
        document.getElementById('inp-dependencia-plantel').value = dp.dependencia || '';
        document.getElementById('inp-codigo-plantel').value = dp.codigos?.plantel || dp.codigoPlantel || dp.codigoDEA || codigoDEA;
        document.getElementById('inp-cod-estadistico').value = dp.codigos?.estadistico || '';
        
        let codDep = dp.codigos?.dependencia;
        if (Array.isArray(codDep)) codDep = codDep.join(', ');
        document.getElementById('inp-cod-dependencia').value = codDep || '';

        document.getElementById('inp-denominacion').value = dp.denominacion || '';
        const nomVal = (typeof dp['nombre-plantel'] === 'object' && dp['nombre-plantel'] !== null)
          ? (dp['nombre-plantel'].nominal || '')
          : (dp.nombre_plantel || (typeof dp['nombre-plantel'] === 'string' ? dp['nombre-plantel'] : '') || dp.nombre || '');
        document.getElementById('inp-nombre-nominal').value = nomVal;
        document.getElementById('inp-nuevo-eponimo').value = obtenerEponimoLimpioPlantel(dp);

        const esPlantaInst = esPlantAdmin || dp.es_planta || dp.denominacion === 'SEDE ADMINISTRATIVA';
        if (esPlantaInst) {
            window._requierePaso1 = false;
            if (styleTag) {
                styleTag.innerHTML = `
                    #card-plantel-form { display: none !important; }
                    #plantel-form { display: none !important; }
                    #banner-alerta-paso1-top { display: none !important; }
                    #contenedor-seleccion-planes { display: none !important; }
                    #mensaje-sin-planes { display: none !important; }
                    #contenedor-matricula { display: none !important; }
                    #contenedor-acciones-matricula { display: none !important; }
                    #banner-candado-paso1 { display: none !important; }
                    #btn-guardar-matricula { display: none !important; }
                    #btn-incorporar-traslado { display: none !important; }
                    #seccion-asistencia { display: none !important; }
                    #seccion-cuadratura { display: none !important; }
            #container-detalle-pedagogico-rac { display: none !important; }
            #banner-progreso-pedagogico-rac { display: none !important; }
                    #container-carga-horaria-academica { display: none !important; }
                    #container-oficina { display: block !important; }
                    #container-cargo-planta { display: block !important; }
                    #container-estructura-municipal { display: none !important; }
                    #container-cargo-estructura-municipal { display: none !important; }
                    #seccion-personal-existente { display: block !important; }
                `;
            }
            const cardPF = document.getElementById('card-plantel-form');
            if (cardPF) cardPF.style.display = 'none';

            const tituloPers = document.querySelector('#seccion-personal-existente h2');
            if (tituloPers) {
                const nomSede = dp?.['nombre-plantel']?.nominal || dp?.nombre_plantel || dp?.denominacion || 'Sede Administrativa';
                tituloPers.innerHTML = `🏛️ Personal Registrado &mdash; <span style="color: var(--primary-color);">${nomSede}</span> <span style="font-size: 0.85rem; font-weight: 500; color: #64748b; background: rgba(0,0,0,0.05); padding: 3px 8px; border-radius: 6px; margin-left: 6px;">Cód. ${codigoDEA}</span>`;
            }

            ['inp-matricula-total', 'inp-metros-cuadrados', 'inp-turnos-plantel', 'inp-niveles-modalidades'].forEach(cid => {
                const el = document.getElementById(cid);
                if (el && el.parentElement) el.parentElement.style.display = 'none';
            });
        } else {
            const cardPF = document.getElementById('card-plantel-form');
            if (cardPF) cardPF.style.removeProperty('display');
        }

        const selNivMod = document.getElementById('inp-niveles-modalidades');
        if (selNivMod) {
            const nivVal = (dp.nivel || dp.modalidad || '').trim().toUpperCase();
            if (nivVal) {
                const existe = Array.from(selNivMod.options).some(o => o.value.toUpperCase() === nivVal);
                if (!existe) {
                    const opt = document.createElement('option');
                    opt.value = nivVal;
                    opt.textContent = nivVal;
                    selNivMod.appendChild(opt);
                }
                selNivMod.value = nivVal;
            } else {
                selNivMod.value = '';
            }

            selNivMod.onchange = (e) => {
                const val = (e.target.value || '').trim().toUpperCase();
                const esEsp = val.includes('ESPECIAL');
                const esAdu = val.includes('ADULTO');
                const contPlanes = document.getElementById('contenedor-seleccion-planes');
                const bEsp = document.getElementById('bloque-especial');
                const bAdu = document.getElementById('bloque-adulto');
                
                if (esEsp || esAdu) {
                    if (contPlanes) contPlanes.style.display = 'none';
                    if (bEsp) bEsp.style.display = esEsp ? 'block' : 'none';
                    if (bAdu) bAdu.style.display = esAdu ? 'block' : 'none';
                    ['bloque-inicial', 'bloque-primaria', 'bloque-mediageneral', 'bloque-mediatecnica'].forEach(id => {
                        const el = document.getElementById(id);
                        if (el) el.style.display = 'none';
                    });
                    const contSec = document.getElementById('cont-secciones-detalle');
                    if (contSec) contSec.style.display = 'none';
                    const contVac = document.getElementById('contenedor-pregunta-vacantes');
                    if (contVac) contVac.style.display = 'none';
                    const msgSin = document.getElementById('mensaje-sin-planes');
                    if (msgSin) msgSin.style.display = 'none';
                    const contMat = document.getElementById('contenedor-matricula');
                    if (contMat) contMat.style.display = 'block';
                    const contAcc = document.getElementById('contenedor-acciones-matricula');
                    if (contAcc) contAcc.style.display = 'flex';
                } else {
                    if (bEsp) bEsp.style.display = 'none';
                    if (bAdu) bAdu.style.display = 'none';
                    if (contPlanes) contPlanes.style.display = 'block';
                    if (!window._planesSeleccionadosDirector || Object.keys(window._planesSeleccionadosDirector).length === 0) {
                        const allPlanes = obtenerCatalogoPlanesCompleto();
                        if (!window._planesSeleccionadosDirector) window._planesSeleccionadosDirector = {};
                        if (val.includes('INICIAL') && allPlanes['20000']) window._planesSeleccionadosDirector['20000'] = allPlanes['20000'];
                        if (val.includes('PRIMARIA') && allPlanes['21000']) window._planesSeleccionadosDirector['21000'] = allPlanes['21000'];
                        if (val.includes('MEDIA GENERAL') && allPlanes['31059']) window._planesSeleccionadosDirector['31059'] = allPlanes['31059'];
                    }
                    renderizarSelectorPlanesDirector(window._planesSeleccionadosDirector);
                }
            };
        }
        
        const selUbic = document.getElementById('inp-ubicacion');
        if (selUbic) {
            const uVal = (dp['ubicacion-geografica'] || dp.ubicacion || '').trim().toUpperCase();
            selUbic.value = uVal || '';
        }
        
        const selTur = document.getElementById('inp-turnos-plantel');
        if (selTur) {
            const tVal = (dp['turno-plantel'] || dp.turno || '').trim().toUpperCase();
            selTur.value = tVal || '';
        }

        const m2Val = (dp.metros2 !== undefined && dp.metros2 !== null) ? dp.metros2 :
                      ((dp['metros-cuadrados'] !== undefined && dp['metros-cuadrados'] !== null) ? dp['metros-cuadrados'] : (dp.metros_cuadrados ?? ''));
        const inpM2 = document.getElementById('inp-metros-cuadrados');
        if (inpM2) inpM2.value = (m2Val !== '' && m2Val !== null && m2Val !== undefined) ? m2Val : '';

        const inpObs = document.getElementById('inp-observaciones-plantel');
        if (inpObs) inpObs.value = dp.observaciones || '';

        const totalGenDp = (dataParcial?.matricula?.['total-gen'] !== undefined) ? dataParcial.matricula['total-gen'] :
            ((dataParcial?.['matricula-total'] !== undefined) ? dataParcial['matricula-total'] :
            (dp.matricula?.['total-gen'] 
            || dp['matricula-total'] 
            || dp.matricula?.modalidades?.especial?.['total-especial'] 
            || dp.matricula?.modalidades?.adulto?.['total-adulto'] 
            || ''));
        document.getElementById('inp-matricula-total').value = totalGenDp;
        
        // Mantener el oculto para no romper compatibilidad en otras funciones
        const hiddenInp = document.getElementById('inp-nombre-plantel');
        if (hiddenInp) hiddenInp.value = dp['nombre-plantel']?.nominal || '';
    } else {
        document.getElementById('inp-codigo-plantel').value = codigoDEA;
        const hiddenInp = document.getElementById('inp-nombre-plantel');
        if (hiddenInp) hiddenInp.value = "Plantel no encontrado";
        document.getElementById('inp-nombre-nominal').value = "Plantel no encontrado";
    }

    // Lógica dinámica de visibilidad basada en planes_estudio y modalidad Especial
    window._dataParcialTemp = dataParcial || dp;
    const planesEstudioPrevios = dataParcial?.["planes-estudio"] || dataParcial?.planes_estudio || dp?.["planes-estudio"] || dp?.planes_estudio || {};
    window._planesSeleccionadosDirector = { ...planesEstudioPrevios };

    const modPlantel = (dataParcial?.modalidad || dp?.modalidad || dataParcial?.nivel || dp?.nivel || '').toUpperCase();
    const esEspecial = modPlantel.includes('ESPECIAL');
    const esAdulto = modPlantel.includes('ADULTO');

    const tieneConfigPrevias = Boolean(
        (dataParcial && (dataParcial.datos_completados || dataParcial["planes-estudio"] !== undefined || dataParcial.planes_estudio !== undefined)) ||
        (dp && (dp.datos_completados || dp["planes-estudio"] !== undefined || dp.planes_estudio !== undefined))
    );

    if (!esEspecial && !esAdulto && Object.keys(window._planesSeleccionadosDirector).length === 0 && !tieneConfigPrevias) {
        const allPlanes = obtenerCatalogoPlanesCompleto();
        const niv = (dataParcial?.nivel || dp?.nivel || '').toUpperCase();
        if (niv.includes('INICIAL') && allPlanes['20000']) window._planesSeleccionadosDirector['20000'] = allPlanes['20000'];
        if (niv.includes('PRIMARIA') && allPlanes['21000']) window._planesSeleccionadosDirector['21000'] = allPlanes['21000'];
        if (niv.includes('MEDIA GENERAL') && allPlanes['31059']) window._planesSeleccionadosDirector['31059'] = allPlanes['31059'];
    }
    
    const contMatricula = document.getElementById('contenedor-matricula');
    const msgSinPlanes = document.getElementById('mensaje-sin-planes');
    const contAcciones = document.getElementById('contenedor-acciones-matricula');
    const contSecDetalle = document.getElementById('cont-secciones-detalle');
    const contPlanesSelector = document.getElementById('contenedor-seleccion-planes');

    // Ocultar todos los bloques educativos inicialmente
    ['bloque-inicial', 'bloque-primaria', 'bloque-mediageneral', 'bloque-mediatecnica', 'bloque-especial', 'bloque-adulto'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    });

    if (esEspecial || esAdulto) {
        // REGLA: Plantel con Modalidad Especial o Adulto (opera por grupos sin plan formal)
        if (contPlanesSelector) contPlanesSelector.style.display = 'none';
        if (contMatricula) contMatricula.style.display = 'block';
        if (contAcciones) contAcciones.style.display = 'flex';
        if (msgSinPlanes) msgSinPlanes.style.display = 'none';
        if (contSecDetalle) contSecDetalle.style.display = 'none';

        if (esEspecial) {
            const bloqueEsp = document.getElementById('bloque-especial');
            if (bloqueEsp) bloqueEsp.style.display = 'block';
        }
        if (esAdulto) {
            const bloqueAdu = document.getElementById('bloque-adulto');
            if (bloqueAdu) bloqueAdu.style.display = 'block';
        }

        const contVacantes = document.getElementById('contenedor-pregunta-vacantes');
        if (contVacantes) contVacantes.style.display = 'none';
    } else {
        // REGLA: Plantel Regular con selector interactivo de planes de estudio
        if (contPlanesSelector) contPlanesSelector.style.display = 'block';
        renderizarSelectorPlanesDirector(window._planesSeleccionadosDirector);
    }
        
        /* button always enabled initially */
        

    // Cargar datos previos de Modalidad Especial si existen
    const espExistente = dataParcial?.matricula?.modalidades?.especial || dp?.matricula?.modalidades?.especial;
    if (esEspecial && espExistente) {
        const gruposObj = espExistente.grupos || {};
        const letras = Object.keys(gruposObj).filter(k => k.length === 1).sort();
        const numGrupos = letras.length || parseInt(dataParcial?.["secciones-planes"]?.especial || dp?.["secciones-planes"]?.especial || 0);
        if (numGrupos > 0) {
            if (document.getElementById('secEsp')) document.getElementById('secEsp').value = numGrupos;
            _renderCajasEspecial(numGrupos);
            letras.forEach(letra => {
                const f = document.querySelector('.mat-input.mat-especial[data-grupo="especial-' + letra + '"][data-sexo="F"]');
                const m = document.querySelector('.mat-input.mat-especial[data-grupo="especial-' + letra + '"][data-sexo="M"]');
                if (f) f.value = gruposObj[letra].fem || 0;
                if (m) m.value = gruposObj[letra].mas || 0;
            });
        }
    }

    // Cargar datos previos de Modalidad Adulto si existen
    const aduExistente = dataParcial?.matricula?.modalidades?.adulto || dp?.matricula?.modalidades?.adulto;
    if (esAdulto && aduExistente) {
        const gruposObj = aduExistente.grupos || {};
        const letras = Object.keys(gruposObj).filter(k => k.length === 1).sort();
        const numGrupos = letras.length || parseInt(dataParcial?.["secciones-planes"]?.adulto || dp?.["secciones-planes"]?.adulto || 0);
        if (numGrupos > 0) {
            if (document.getElementById('secAdu')) document.getElementById('secAdu').value = numGrupos;
            _renderCajasAdulto(numGrupos);
            letras.forEach(letra => {
                const f = document.querySelector('.mat-input.mat-adulto[data-grupo="adulto-' + letra + '"][data-sexo="F"]');
                const m = document.querySelector('.mat-input.mat-adulto[data-grupo="adulto-' + letra + '"][data-sexo="M"]');
                if (f) f.value = gruposObj[letra].fem || 0;
                if (m) m.value = gruposObj[letra].mas || 0;
            });
        }
    }

    if (dataParcial && dataParcial.matricula && typeof dataParcial.matricula === 'object' && Object.keys(dataParcial.matricula).length > 0) {
        const mat = dataParcial.matricula;
        const b20 = mat.basica ? (mat.basica["20000"] || {}) : {};
        const b21 = mat.basica ? (mat.basica["21000"] || {}) : {};
        
        // --- 1. MATERNAL ---
        const b20Mat = b20.maternal || b20.materna;
        if (b20Mat) {
            const numMat = Object.keys(b20Mat).filter(k => k.length === 1).length;
            if (document.getElementById('secMat')) document.getElementById('secMat').value = numMat;
            _renderCajasInicial('maternal', numMat);
            Object.keys(b20Mat).forEach(letra => {
                const f = document.querySelector('.mat-input.mat-maternal[data-grupo="maternal-' + letra + '"][data-sexo="F"]');
                const m = document.querySelector('.mat-input.mat-maternal[data-grupo="maternal-' + letra + '"][data-sexo="M"]');
                if (f) f.value = b20Mat[letra].fem || 0;
                if (m) m.value = b20Mat[letra].mas || 0;
            });
        }
        
        // --- 2. PREESCOLAR ---
        if (b20.preescolar) {
            const numPre = Object.keys(b20.preescolar).filter(k => k.length === 1).length;
            if (document.getElementById('secPre')) document.getElementById('secPre').value = numPre;
            _renderCajasInicial('preescolar', numPre);
            Object.keys(b20.preescolar).forEach(letra => {
                const f = document.querySelector('.mat-input.mat-preescolar[data-grupo="preescolar-' + letra + '"][data-sexo="F"]');
                const m = document.querySelector('.mat-input.mat-preescolar[data-grupo="preescolar-' + letra + '"][data-sexo="M"]');
                if (f) f.value = b20.preescolar[letra].fem || 0;
                if (m) m.value = b20.preescolar[letra].mas || 0;
            });
        }

        // --- 3. PRIMARIA ---
        const sp21 = dataParcial?.["secciones-planes"]?.["21000"] || dp?.["secciones-planes"]?.["21000"] || null;
        const distPorGrado = [0, 0, 0, 0, 0, 0];
        let hayDatosPrimaria = false;

        // 1. Secciones guardadas por grado en secciones-planes (Fuente de verdad)
        let tieneSpPorGrado = false;
        for (let g = 1; g <= 6; g++) {
            if (sp21 && sp21[String(g)] !== undefined) {
                const s = parseInt(sp21[String(g)]) || 0;
                if (s > 0) {
                    distPorGrado[g - 1] = s;
                    tieneSpPorGrado = true;
                    hayDatosPrimaria = true;
                }
            }
        }

        // 2. Solo si NO existía secciones-planes por grado, inferir de la matrícula b21 (planteles legados)
        if (!tieneSpPorGrado && Object.keys(b21).length > 0) {
            for (let g = 1; g <= 6; g++) {
                const gObj = b21[String(g)];
                if (gObj && typeof gObj === 'object') {
                    let maxLetraIdx = 0;
                    Object.keys(gObj).forEach(k => {
                        if (k === 'U') {
                            maxLetraIdx = Math.max(maxLetraIdx, 1);
                            hayDatosPrimaria = true;
                        } else if (k.length === 1 && k >= 'A' && k <= 'T') {
                            const idx = k.charCodeAt(0) - 64; // A=1, B=2, C=3...
                            if (idx > maxLetraIdx) maxLetraIdx = idx;
                            hayDatosPrimaria = true;
                        }
                    });
                    if (maxLetraIdx > distPorGrado[g - 1]) {
                        distPorGrado[g - 1] = maxLetraIdx;
                    }
                }
            }
        }

        // 3. Fallback legado si no había desglose por grado pero había un total
        if (!hayDatosPrimaria) {
            let legacyTotal = 0;
            if (document.getElementById('secPri')?.value) {
                legacyTotal = parseInt(document.getElementById('secPri').value) || 0;
            }
            if (!legacyTotal && dataParcial?.matricula_detalle?.secPri) {
                legacyTotal = parseInt(dataParcial.matricula_detalle.secPri) || 0;
            }
            if (legacyTotal > 0) {
                const d = _distribuirSecciones(legacyTotal, 6);
                for (let i = 0; i < 6; i++) distPorGrado[i] = d[i];
                hayDatosPrimaria = true;
            }
        }

        if (hayDatosPrimaria || Object.keys(b21).length > 0) {
            _renderCajasPrimaria(distPorGrado);

            for (let g = 1; g <= 6; g++) {
                if (!b21[String(g)]) continue;
                const secsEnGrado = distPorGrado[g - 1];
                Object.keys(b21[String(g)]).forEach(letra => {
                    if (letra === 'vacantes' || letra.length !== 1) return;
                    let targetLetra = letra;
                    if (secsEnGrado === 1) {
                        targetLetra = 'U';
                    } else if (secsEnGrado > 1 && letra === 'U') {
                        targetLetra = 'A';
                    }
                    const ident = 'primaria-' + g + targetLetra;
                    const f = document.querySelector('.mat-input.mat-primaria[data-grupo="' + ident + '"][data-sexo="F"]');
                    const m = document.querySelector('.mat-input.mat-primaria[data-grupo="' + ident + '"][data-sexo="M"]');
                    if (f) f.value = b21[String(g)][letra].fem || 0;
                    if (m) m.value = b21[String(g)][letra].mas || 0;
                });
            }
        }
        
        // --- 4. MEDIA GENERAL Y TECNICA ---
          // Now handled by _renderizarMatriculaMedia
    } else if (dataParcial && dataParcial.matricula_detalle) {
        // Fallback legado si el plantel aún no tiene el JSON dinámico v2
        const md = dataParcial.matricula_detalle;
        ['secMat', 'secPre',
         'secPri', 'mgFem', 'mgMas', 'secMg', 'mtFem', 'mtMas', 'secMt'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = md[id] || 0;
        });
    }
    
    // Restaurar vacantes
    if (dataParcial && dataParcial.vacantes !== undefined && Object.keys(dataParcial.vacantes).length > 0) {
        window._VACANTES_TEMP = dataParcial.vacantes;
        const keys = Object.keys(window._VACANTES_TEMP);
        // Si hay vacantes con datos, marcamos el toggle visualmente
        if (keys.length > 0 && keys.some(k => Object.keys(window._VACANTES_TEMP[k]).length > 0)) {
            const btnSi = document.querySelector('#toggle-vacantes button[data-val="SI"]');
            if (btnSi) btnSi.click();
        } else {
            const btnNo = document.querySelector('#toggle-vacantes button[data-val="NO"]');
            if (btnNo) btnNo.click();
        }
    }
    
    // Forzar recálculo inmediato de todos los subtotales y matrícula total (Zero-Cost)
    if (typeof recalcularMatriculaTotalUI === 'function') {
        recalcularMatriculaTotalUI();
    }

    // Verificación estricta de Matrícula Real: ¿El plantel tiene estudiantes registrados (> 0)?
    let hasData = false;
    const checkObjHasPositiveNumbers = (obj) => {
        if (!obj || typeof obj !== 'object') return false;
        for (let key in obj) {
            const val = obj[key];
            if (typeof val === 'number' && val > 0) return true;
            if (typeof val === 'string' && val.trim() !== '' && !isNaN(val) && Number(val) > 0) return true;
            if (typeof val === 'object' && val !== null) {
                if (checkObjHasPositiveNumbers(val)) return true;
            }
        }
        return false;
    };

    const matTotalData = Number(dataParcial?.["matricula-total"] ?? 0);
    const matTotalGen = Number(dataParcial?.matricula?.["total-gen"] ?? 0);
    const matTotalEsp = Number(dataParcial?.matricula?.modalidades?.especial?.["total-especial"] ?? 0);
    const matTotalAdu = Number(dataParcial?.matricula?.modalidades?.adulto?.["total-adulto"] ?? 0);

    const matTotalDp = Number(dp?.["matricula-total"] ?? 0);
    const matTotalGenDp = Number(dp?.matricula?.["total-gen"] ?? 0);
    const matTotalEspDp = Number(dp?.matricula?.modalidades?.especial?.["total-especial"] ?? 0);
    const matTotalAduDp = Number(dp?.matricula?.modalidades?.adulto?.["total-adulto"] ?? 0);

    const matTotalInput = parseInt(document.getElementById('inp-matricula-total')?.value || 0);

    if (matTotalData > 0 || matTotalGen > 0 || matTotalEsp > 0 || matTotalAdu > 0 ||
        matTotalDp > 0 || matTotalGenDp > 0 || matTotalEspDp > 0 || matTotalAduDp > 0 ||
        matTotalInput > 0) {
        hasData = true;
    } else {
        if (dataParcial?.matricula && checkObjHasPositiveNumbers(dataParcial.matricula)) {
            hasData = true;
        } else if (dp?.matricula && checkObjHasPositiveNumbers(dp.matricula)) {
            hasData = true;
        }
    }

    console.log("🏫 [SGH] ¿Plantel posee matrícula estudiantil verificada (> 0)?:", hasData);
    let sessionConfigActual = sessionStorage.getItem('sgh_despliegue_config');
    let modoDespliegue = 'TOTAL';
    if (sessionConfigActual) {
        try {
            modoDespliegue = JSON.parse(sessionConfigActual).modo_operacion || 'TOTAL';
        } catch(e) {}
    }

    const tienePlanes = esEspecial || esAdulto || (window._planesSeleccionadosDirector && Object.keys(window._planesSeleccionadosDirector).length > 0);
    const esModoSecuencial = (modoDespliegue === 'SOLO_EDITAR_PERSONAL_Y_MATRICULA');
    const requierePaso1 = (!window._modoSupervision && esModoSecuencial && !hasData);
    window._requierePaso1 = requierePaso1;

    // Actualizar Banners de Orientación y Botón del Paso 1
    const bannerPaso1Top = document.getElementById('banner-alerta-paso1-top');
    const bannerPaso1Bot = document.getElementById('banner-candado-paso1');
    const btnGuardarMat = document.getElementById('btn-guardar-matricula');

    if (bannerPaso1Top) bannerPaso1Top.style.display = requierePaso1 ? 'flex' : 'none';
    if (bannerPaso1Bot) bannerPaso1Bot.style.display = requierePaso1 ? 'flex' : 'none';
    if (btnGuardarMat) {
        if (requierePaso1) {
            btnGuardarMat.textContent = "💾 Guardar Matrícula y Habilitar Personal (Paso 1)";
            btnGuardarMat.style.background = "#0284c7";
        } else {
            btnGuardarMat.textContent = "💾 Guardar Datos del Plantel";
            btnGuardarMat.style.background = "#003399";
        }
    }

    const cardPFInit = document.getElementById('card-plantel-form');
    if (cardPFInit) cardPFInit.style.removeProperty('display');

    if (esPlantAdmin || dp?.es_planta || dp?.denominacion === 'SEDE ADMINISTRATIVA') {
        window._requierePaso1 = false;
        if (cardPFInit) cardPFInit.style.display = 'none';
        const secPersonal = document.getElementById('seccion-personal-existente');
        if (secPersonal) {
            secPersonal.style.removeProperty('display');
            secPersonal.style.display = 'block';
        }
        if (typeof window.cargarPersonalExistente === "function") {
            window.cargarPersonalExistente(codigoDEA);
        } else if (typeof window.mostrarFormularioPersonal === "function") {
            window.mostrarFormularioPersonal(false);
        }
    } else if (modoDespliegue === 'SOLO_MATRICULA') {
        const secPersonal = document.getElementById('seccion-personal-existente');
        if (secPersonal) secPersonal.style.display = 'none';
        const secReg = document.getElementById('seccion-registro-personal');
        if (secReg) secReg.style.display = 'none';
    } else if (window._modoSupervision || modoDespliegue === 'SOLO_EDITAR_PERSONAL' || modoDespliegue === 'PERSONAL_COMPLETO' || modoDespliegue === 'SOLO_AGREGAR_PERSONAL' || modoDespliegue === 'TOTAL') {
        const secPersonal = document.getElementById('seccion-personal-existente');
        if (secPersonal) {
            secPersonal.style.removeProperty('display');
            secPersonal.style.display = 'block';
        }
        if (typeof window.cargarPersonalExistente === "function") {
            window.cargarPersonalExistente(codigoDEA);
        } else if (typeof window.mostrarFormularioPersonal === "function") {
            window.mostrarFormularioPersonal(false);
        }
    } else if (esModoSecuencial) {
        if (hasData) {
            const secPersonal = document.getElementById('seccion-personal-existente');
            if (secPersonal) {
                secPersonal.style.removeProperty('display');
                secPersonal.style.display = 'block';
            }
            if (typeof window.cargarPersonalExistente === "function") {
                window.cargarPersonalExistente(codigoDEA);
            } else if (typeof window.mostrarFormularioPersonal === "function") {
                window.mostrarFormularioPersonal(false);
            }
        } else {
            // El plantel aún no posee matrícula: se mantiene oculta la tabla de personal hasta que guarde matrícula
            const secPersonal = document.getElementById('seccion-personal-existente');
            if (secPersonal) secPersonal.style.setProperty('display', 'none', 'important');
            const secReg = document.getElementById('seccion-registro-personal');
            if (secReg) secReg.style.setProperty('display', 'none', 'important');
        }
    } else if (tienePlanes && hasData && typeof window.mostrarFormularioPersonal === "function") {
        window.mostrarFormularioPersonal(false);
    } else {
        const secReg = document.getElementById('seccion-registro-personal');
        if (secReg) secReg.style.display = 'none';
        const secPersonal = document.getElementById('seccion-personal-existente');
        if (secPersonal) secPersonal.style.display = 'none';
    }

    // Configurar y activar Pizarra de Usuario (Escolar o Despacho)
    configurarPizarraUsuario(codigoDEA, dataParcial || dp, esPlantAdmin);
    window.cambiarTabUsuario('pizarra');

    // Guardar los datos cuando el director llene el form
    const form = document.getElementById('plantel-form');
    if (form) {
      form.onsubmit = async (e) => {
          e.preventDefault();
          if (window._modoSupervision) {
              if (window.showAlert) window.showAlert("Modo Supervisión", "Está en modo de supervisión (solo lectura). No se pueden guardar cambios.", "info");
              return;
          }
          const btn = form.querySelector('button[type="submit"]');
          if (!btn) return;
          btn.textContent = "Guardando...";
          btn.disabled = true;

          // ── HELPERS ───────────────────────────────────────────────────────
          /** Verifica si el input está dentro de un bloque visible del DOM */
          const isVisible = (el) => {
              const b1 = el.closest('div[id^="bloque-"]');
              const b2 = el.closest('#cont-secciones-detalle');
              return (b1 && b1.style.display !== 'none') || (b2 && b2.style.display !== 'none');
          };

          // ── GUARD: Datos Incompletos ──────────────────────────────────────
          let matTotal = 0;
          document.querySelectorAll('.mat-input, .dyn-mg-fem, .dyn-mg-mas, .dyn-mt-fem, .dyn-mt-mas').forEach(inp => {
              if (isVisible(inp)) {
                  matTotal += parseInt(inp.value || 0);
              }
          });
          if (document.getElementById('lbl-matricula-total')) document.getElementById('lbl-matricula-total').textContent = matTotal;
          if (document.getElementById('inp-matricula-total')) document.getElementById('inp-matricula-total').value = matTotal;

          let secTotal = 0;
          secTotal += parseInt(document.getElementById('secMat')?.value) || 0;
          secTotal += parseInt(document.getElementById('secPre')?.value) || 0;
          secTotal += parseInt(document.getElementById('secPri')?.value) || 0;
           secTotal += parseInt(document.getElementById('secEsp')?.value) || 0;
          document.querySelectorAll('.sec-anio-input').forEach(inp => {
              if (isVisible(inp)) {
                  secTotal += parseInt(inp.value || 0);
              }
          });

          if (matTotal === 0 && secTotal === 0 && !window._forceSaveIncompleta) {
              const modalInc = document.getElementById('modal-confirm-incompleta');
              if (modalInc) modalInc.style.display = 'flex';
              btn.textContent = "Guardar Datos y Continuar";
              btn.disabled = false;
              return;
          }
          window._forceSaveIncompleta = false;

          /** Escoba Digital: elimina claves con valor 0 u objetos vacíos */
          const sweepZeros = (obj) => {
              Object.keys(obj).forEach(key => {
                  // Lista blanca de propiedades globales que NO deben ser eliminadas aunque estén en 0 o vacías
                  const whitelist = []; // Zero-Cost Optimization
                  if (whitelist.includes(key)) return;

                  if (obj[key] === 0) {
                      delete obj[key];
                  } else if (typeof obj[key] === 'object' && obj[key] !== null) {
                      sweepZeros(obj[key]);
                      // No eliminar el objeto si es una de las llaves principales obligatorias
                      const reqKeys = []; // Zero-Cost Optimization
                      if (Object.keys(obj[key]).length === 0 && !reqKeys.includes(key)) {
                          delete obj[key];
                      }
                  }
              });
          };

          // ── SECCIONES-PLANES ──────────────────────────────────────────────
          const seccionesPlanes = {};

          // 20000/maternal: se cuenta 1 box-F por sección
          if (document.getElementById('bloque-inicial')?.style.display !== 'none') {
              document.querySelectorAll('.mat-input.mat-maternal[data-sexo="F"]').forEach(inp => {
                  if (!isVisible(inp)) return;
                  const secLetra = inp.dataset.grupo.split('-')[1];
                  if (!/^[A-Z]$/.test(secLetra) && secLetra !== 'U') return;
                  if (!seccionesPlanes['20000']) seccionesPlanes['20000'] = {};
                  if (!seccionesPlanes['20000'].maternal) seccionesPlanes['20000'].maternal = {};
                  seccionesPlanes['20000'].maternal[secLetra] = 1;
                  seccionesPlanes['20000'].materna = seccionesPlanes['20000'].maternal;
              });

              // 20000/preescolar
              document.querySelectorAll('.mat-input.mat-preescolar[data-sexo="F"]').forEach(inp => {
                  if (!isVisible(inp)) return;
                  const secLetra = inp.dataset.grupo.split('-')[1];
                  if (!/^[A-Z]$/.test(secLetra) && secLetra !== 'U') return;
                  if (!seccionesPlanes['20000']) seccionesPlanes['20000'] = {};
                  if (!seccionesPlanes['20000'].preescolar) seccionesPlanes['20000'].preescolar = {};
                  seccionesPlanes['20000'].preescolar[secLetra] = 1;
              });
          }

          // 21000/primaria: secciones por cada grado
          if (document.getElementById('bloque-primaria')?.style.display !== 'none') {
              if (!seccionesPlanes['21000']) seccionesPlanes['21000'] = {};
              for (let g = 1; g <= 6; g++) {
                  const inpG = document.querySelector(`.sec-pri-grado-input[data-grado="${g}"]`);
                  let val = Math.min(Math.max(0, parseInt(inpG?.value) || 0), 10);
                  // Si el input está vacío pero hay casillas visibles, contar las casillas de ese grado
                  if (val === 0) {
                      const boxes = document.querySelectorAll(`.mat-input.mat-primaria[data-grupo^="primaria-${g}"][data-sexo="F"]`);
                      if (boxes.length > 0) val = Math.min(boxes.length, 10);
                  }
                  if (val > 0) {
                      seccionesPlanes['21000'][String(g)] = val;
                  }
              }
          }

          // Media: secciones por año de cada plan
          document.querySelectorAll('.sec-anio-input').forEach(inp => {
              if (!isVisible(inp)) return;
              const plan = inp.dataset.plan;
              const anio = inp.dataset.anio;
              const val = parseInt(inp.value) || 0;
              if (val > 0) {
                  if (!seccionesPlanes[plan]) seccionesPlanes[plan] = {};
                  seccionesPlanes[plan][anio] = val;
              }
          });

          // ── MATRÍCULA ─────────────────────────────────────────────────────
          const matricula = {
              basica: {},
              media: {},
              modalidades: {
                  adulto: {},
                  especial: {}
              },
              'total-gen-fem': 0,
              'total-gen-mas': 0,
              'total-gen': 0,
              'total-vac-gen-fem': 0,
              'total-vac-gen-mas': 0,
              'total-vac-gen': 0
          };

          // ── 1. MATERNAL ───────────────────────────────────────────────────
          if (seccionesPlanes['20000']?.maternal) {
              const materna = {};
              let tMatMas = 0, tMatFem = 0;

              document.querySelectorAll('.mat-input.mat-maternal').forEach(inp => {
                  if (!isVisible(inp)) return;
                  const secLetra = inp.dataset.grupo.split('-')[1];
                  if (!/^[A-Z]$/.test(secLetra) && secLetra !== 'U') return;
                  const val = parseInt(inp.value) || 0;
                  if (!materna[secLetra]) materna[secLetra] = { mas: 0, fem: 0 };
                  if (inp.dataset.sexo === 'F') {
                      materna[secLetra].fem += val;
                      tMatFem += val;
                  } else {
                      materna[secLetra].mas += val;
                      tMatMas += val;
                  }
              });

              // Totales dentro de materna
              materna['total-mat-mas'] = tMatMas;
              materna['total-mat-fem'] = tMatFem;
              materna['total-mat']     = tMatMas + tMatFem;

              // Vacantes maternal
              const vacMat = window._VACANTES_TEMP?.maternal || {};
              const vMatObj = {};
              let vMatMas = 0, vMatFem = 0;
              Object.keys(materna).forEach(secLetra => {
                  if (secLetra.length !== 1) return;
                  if (vacMat[secLetra] === 1) {
                      vMatObj[secLetra] = { mas: materna[secLetra].mas, fem: materna[secLetra].fem };
                      vMatMas += materna[secLetra].mas;
                      vMatFem += materna[secLetra].fem;
                  }
              });
              if (Object.keys(vMatObj).length > 0) {
                  materna.vacantes              = vMatObj;
                  materna['total-vac-mat-mas']  = vMatMas;
                  materna['total-vac-mat-fem']  = vMatFem;
                  materna['total-vac-mat']      = vMatMas + vMatFem;
              }

              if (!matricula.basica['20000']) matricula.basica['20000'] = { 'total-20000': 0 };
              matricula.basica['20000'].maternal = materna;
              matricula.basica['20000'].materna  = materna;
              matricula.basica['20000']['total-20000'] += (tMatMas + tMatFem);
          }

          // ── 2. PREESCOLAR ─────────────────────────────────────────────────
          if (seccionesPlanes['20000']?.preescolar) {
              const preescolar = {};
              let tPreMas = 0, tPreFem = 0;

              document.querySelectorAll('.mat-input.mat-preescolar').forEach(inp => {
                  if (!isVisible(inp)) return;
                  const secLetra = inp.dataset.grupo.split('-')[1];
                  if (!/^[A-Z]$/.test(secLetra) && secLetra !== 'U') return;
                  const val = parseInt(inp.value) || 0;
                  if (!preescolar[secLetra]) preescolar[secLetra] = { mas: 0, fem: 0 };
                  if (inp.dataset.sexo === 'F') {
                      preescolar[secLetra].fem += val;
                      tPreFem += val;
                  } else {
                      preescolar[secLetra].mas += val;
                      tPreMas += val;
                  }
              });

              preescolar['total-pre-mas'] = tPreMas;
              preescolar['total-pre-fem'] = tPreFem;
              preescolar['total-pre']     = tPreMas + tPreFem;

              // Vacantes preescolar
              const vacPre = window._VACANTES_TEMP?.preescolar || {};
              const vPreObj = {};
              let vPreMas = 0, vPreFem = 0;
              Object.keys(preescolar).forEach(secLetra => {
                  if (secLetra.length !== 1) return;
                  if (vacPre[secLetra] === 1) {
                      vPreObj[secLetra] = { mas: preescolar[secLetra].mas, fem: preescolar[secLetra].fem };
                      vPreMas += preescolar[secLetra].mas;
                      vPreFem += preescolar[secLetra].fem;
                  }
              });
              if (Object.keys(vPreObj).length > 0) {
                  preescolar.vacantes              = vPreObj;
                  preescolar['total-vac-pre-mas']  = vPreMas;
                  preescolar['total-vac-pre-fem']  = vPreFem;
                  preescolar['total-vac-pre']      = vPreMas + vPreFem;
              }

              if (!matricula.basica['20000']) matricula.basica['20000'] = { 'total-20000': 0 };
              matricula.basica['20000'].preescolar = preescolar;
              matricula.basica['20000']['total-20000'] += (tPreMas + tPreFem);
          }

          // ── 3. PRIMARIA ───────────────────────────────────────────────────
          if (seccionesPlanes['21000']) {
              matricula.basica['21000'] = {
                  'total-21000-mas':     0,
                  'total-21000-fem':     0,
                  'total-21000':         0,
                  'total-vac-21000-mas': 0,
                  'total-vac-21000-fem': 0,
                  'total-vac-21000':     0
              };
              // Inicializar los 6 grados
              for (let g = 1; g <= 6; g++) matricula.basica['21000'][String(g)] = {};

              // Leer inputs
              document.querySelectorAll('.mat-input.mat-primaria').forEach(inp => {
                  if (!isVisible(inp)) return;
                  if (!inp.dataset.grupo) return;
                  const match = inp.dataset.grupo.match(/primaria-(\d)([A-Z])/);
                  if (!match) return;
                  const grado = match[1];
                  const secLetra = match[2];
                  const val = parseInt(inp.value) || 0;
                  if (!val) return;

                  const g = matricula.basica['21000'][grado];
                  if (!g[secLetra]) g[secLetra] = { mas: 0, fem: 0 };
                  if (inp.dataset.sexo === 'F') {
                      g[secLetra].fem += val;
                      matricula.basica['21000']['total-21000-fem'] += val;
                  } else {
                      g[secLetra].mas += val;
                      matricula.basica['21000']['total-21000-mas'] += val;
                  }
                  matricula.basica['21000']['total-21000'] += val;
              });

              // Vacantes primaria (key: gradoStr+secLetra, ej: "1A")
              const vacPri = window._VACANTES_TEMP?.primaria || {};
              for (let g = 1; g <= 6; g++) {
                  const gradoStr = String(g);
                  const gObj = matricula.basica['21000'][gradoStr];
                  if (!gObj || Object.keys(gObj).length === 0) continue;

                  const vGrado = {};
                  let vGMas = 0, vGFem = 0;
                  Object.keys(gObj).forEach(secLetra => {
                      if (secLetra.length !== 1) return;
                      if (vacPri[gradoStr + secLetra] === 1) {
                          vGrado[secLetra] = { mas: gObj[secLetra].mas, fem: gObj[secLetra].fem };
                          vGMas += gObj[secLetra].mas;
                          vGFem += gObj[secLetra].fem;
                      }
                  });
                  if (Object.keys(vGrado).length > 0) {
                      gObj.vacantes = vGrado;
                      matricula.basica['21000']['total-vac-21000-mas'] += vGMas;
                      matricula.basica['21000']['total-vac-21000-fem'] += vGFem;
                      matricula.basica['21000']['total-vac-21000']     += (vGMas + vGFem);
                  }
              }
          }

          // ── 4. MEDIA GENERAL ──────────────────────────────────────────────
          if (document.getElementById('bloque-mediageneral')?.style.display !== 'none') {
              const mediaGen = { 'total-med-fem': 0, 'total-med-mas': 0, 'total-med-gen': 0 };

              document.querySelectorAll('.dyn-mg-fem').forEach(inp => {
                  if (!isVisible(inp)) return;
                  const plan = inp.dataset.plan;
                  const fVal = parseInt(inp.value) || 0;
                  const mInp = document.querySelector(`.dyn-mg-mas[data-plan="${plan}"]`);
                  const mVal = mInp ? (parseInt(mInp.value) || 0) : 0;
                  if (!fVal && !mVal) return;

                  if (!mediaGen[plan]) mediaGen[plan] = { fem: 0, mas: 0, total: 0 };
                  mediaGen[plan].fem   += fVal;
                  mediaGen[plan].mas   += mVal;
                  mediaGen[plan].total += (fVal + mVal);

                  mediaGen[`total-med-${plan}-fem`] = (mediaGen[`total-med-${plan}-fem`] || 0) + fVal;
                  mediaGen[`total-med-${plan}-mas`] = (mediaGen[`total-med-${plan}-mas`] || 0) + mVal;
                  mediaGen[`total-med-${plan}`]     = (mediaGen[`total-med-${plan}`]     || 0) + (fVal + mVal);

                  mediaGen['total-med-fem'] += fVal;
                  mediaGen['total-med-mas'] += mVal;
                  mediaGen['total-med-gen'] += (fVal + mVal);
              });

              matricula.media['media-general'] = mediaGen;
          }

          // ── 5. MEDIA TÉCNICA ──────────────────────────────────────────────
          if (document.getElementById('bloque-mediatecnica')?.style.display !== 'none') {
              const mediaTec = { 'total-med-fem': 0, 'total-med-mas': 0, 'total-med-tec': 0 };

              document.querySelectorAll('.dyn-mt-fem').forEach(inp => {
                  if (!isVisible(inp)) return;
                  const plan = inp.dataset.plan;
                  const fVal = parseInt(inp.value) || 0;
                  const mInp = document.querySelector(`.dyn-mt-mas[data-plan="${plan}"]`);
                  const mVal = mInp ? (parseInt(mInp.value) || 0) : 0;
                  if (!fVal && !mVal) return;

                  if (!mediaTec[plan]) mediaTec[plan] = { fem: 0, mas: 0, total: 0 };
                  mediaTec[plan].fem   += fVal;
                  mediaTec[plan].mas   += mVal;
                  mediaTec[plan].total += (fVal + mVal);

                  mediaTec[`total-med-${plan}-fem`] = (mediaTec[`total-med-${plan}-fem`] || 0) + fVal;
                  mediaTec[`total-med-${plan}-mas`] = (mediaTec[`total-med-${plan}-mas`] || 0) + mVal;
                  mediaTec[`total-med-${plan}`]     = (mediaTec[`total-med-${plan}`]     || 0) + (fVal + mVal);

                  mediaTec['total-med-fem'] += fVal;
                  mediaTec['total-med-mas'] += mVal;
                  mediaTec['total-med-tec'] += (fVal + mVal);
              });

              matricula.media['media-tecnica'] = mediaTec;
          }

          // ── 6. MODALIDAD ESPECIAL (GRUPOS) ────────────────────────────────
          if (document.getElementById('bloque-especial')?.style.display !== 'none') {
              const espGrupos = {};
              let tEspMas = 0, tEspFem = 0;

              document.querySelectorAll('.mat-input.mat-especial').forEach(inp => {
                  if (!isVisible(inp)) return;
                  const secLetra = inp.dataset.grupo.split('-')[1];
                  if (!/^[A-Z]$/.test(secLetra) && secLetra !== 'U') return;
                  const val = parseInt(inp.value) || 0;
                  if (!espGrupos[secLetra]) espGrupos[secLetra] = { mas: 0, fem: 0 };
                  if (inp.dataset.sexo === 'F') {
                      espGrupos[secLetra].fem += val;
                      tEspFem += val;
                  } else {
                      espGrupos[secLetra].mas += val;
                      tEspMas += val;
                  }
              });

              const numGrupos = parseInt(document.getElementById('secEsp')?.value) || 0;
              if (numGrupos > 0) {
                  seccionesPlanes['especial'] = numGrupos;
              }

              if (Object.keys(espGrupos).length > 0 || numGrupos > 0) {
                  matricula.modalidades.especial = {
                      grupos: espGrupos,
                      'total-especial-mas': tEspMas,
                      'total-especial-fem': tEspFem,
                      'total-especial': tEspMas + tEspFem
                  };
                  matricula['total-gen-fem'] += tEspFem;
                  matricula['total-gen-mas'] += tEspMas;
                  matricula['total-gen']     += (tEspMas + tEspFem);
              }
          }

          // ── 7. MODALIDAD ADULTO (GRUPOS) ──────────────────────────────────
          if (document.getElementById('bloque-adulto')?.style.display !== 'none') {
              const aduGrupos = {};
              let tAduMas = 0, tAduFem = 0;

              document.querySelectorAll('.mat-input.mat-adulto').forEach(inp => {
                  if (!isVisible(inp)) return;
                  const secLetra = inp.dataset.grupo.split('-')[1];
                  if (!/^[A-Z]$/.test(secLetra) && secLetra !== 'U') return;
                  const val = parseInt(inp.value) || 0;
                  if (!aduGrupos[secLetra]) aduGrupos[secLetra] = { mas: 0, fem: 0 };
                  if (inp.dataset.sexo === 'F') {
                      aduGrupos[secLetra].fem += val;
                      tAduFem += val;
                  } else {
                      aduGrupos[secLetra].mas += val;
                      tAduMas += val;
                  }
              });

              const numGrupos = parseInt(document.getElementById('secAdu')?.value) || 0;
              if (numGrupos > 0) {
                  seccionesPlanes['adulto'] = numGrupos;
              }

              if (Object.keys(aduGrupos).length > 0 || numGrupos > 0) {
                  matricula.modalidades.adulto = {
                      grupos: aduGrupos,
                      'total-adulto-mas': tAduMas,
                      'total-adulto-fem': tAduFem,
                      'total-adulto': tAduMas + tAduFem
                  };
                  matricula['total-gen-fem'] += tAduFem;
                  matricula['total-gen-mas'] += tAduMas;
                  matricula['total-gen']     += (tAduMas + tAduFem);
              }
          }

          // ── 6. TOTAL GENERAL MEDIA ────────────────────────────────────────
          if (matricula.media['media-general'] || matricula.media['media-tecnica']) {
              const mgF = matricula.media['media-general']?.['total-med-fem'] || 0;
              const mgM = matricula.media['media-general']?.['total-med-mas'] || 0;
              const mtF = matricula.media['media-tecnica']?.['total-med-fem'] || 0;
              const mtM = matricula.media['media-tecnica']?.['total-med-mas'] || 0;
              matricula.media['total-gen-med'] = {
                  fem:   mgF + mtF,
                  mas:   mgM + mtM,
                  total: mgF + mtF + mgM + mtM
              };
          }

          // ── SUMA GLOBAL DE MATRÍCULA (Básica + Media) ─────────────────────
          let sumFem = 0, sumMas = 0, sumVacFem = 0, sumVacMas = 0;
          if (matricula.basica['20000']) {
              const matObj = matricula.basica['20000'].maternal || matricula.basica['20000'].materna;
              sumFem += (matObj?.['total-mat-fem'] || 0) + (matricula.basica['20000'].preescolar?.['total-pre-fem'] || 0);
              sumMas += (matObj?.['total-mat-mas'] || 0) + (matricula.basica['20000'].preescolar?.['total-pre-mas'] || 0);
              sumVacFem += (matObj?.['total-vac-mat-fem'] || 0) + (matricula.basica['20000'].preescolar?.['total-vac-pre-fem'] || 0);
              sumVacMas += (matObj?.['total-vac-mat-mas'] || 0) + (matricula.basica['20000'].preescolar?.['total-vac-pre-mas'] || 0);
          }
          if (matricula.basica['21000']) {
              sumFem += matricula.basica['21000']['total-21000-fem'] || 0;
              sumMas += matricula.basica['21000']['total-21000-mas'] || 0;
              sumVacFem += matricula.basica['21000']['total-vac-21000-fem'] || 0;
              sumVacMas += matricula.basica['21000']['total-vac-21000-mas'] || 0;
          }
          if (matricula.media['total-gen-med']) {
              sumFem += matricula.media['total-gen-med'].fem || 0;
              sumMas += matricula.media['total-gen-med'].mas || 0;
          }
          if (matricula.modalidades?.especial?.['total-especial']) {
              sumFem += (matricula.modalidades.especial['total-especial-fem'] || 0);
              sumMas += (matricula.modalidades.especial['total-especial-mas'] || 0);
          }
          if (matricula.modalidades?.adulto?.['total-adulto']) {
              sumFem += (matricula.modalidades.adulto['total-adulto-fem'] || 0);
              sumMas += (matricula.modalidades.adulto['total-adulto-mas'] || 0);
          }
          
          matricula['total-gen-fem'] = sumFem;
          matricula['total-gen-mas'] = sumMas;
          matricula['total-gen'] = sumFem + sumMas;
          matricula['total-vac-gen-fem'] = sumVacFem;
          matricula['total-vac-gen-mas'] = sumVacMas;
          matricula['total-vac-gen'] = sumVacFem + sumVacMas;

          // ── 7. ESCOBA DIGITAL + GUARDAR ───────────────────────────────────
          try {
              // Recolectar datos institucionales modificados por el Director (rol plaadmin)
              const denominacionVal = document.getElementById('inp-denominacion')?.value?.trim()?.toUpperCase() || '';
              const nominalVal = document.getElementById('inp-nombre-nominal')?.value?.trim()?.toUpperCase() || '';
              const eponimoVal = document.getElementById('inp-nuevo-eponimo')?.value?.trim()?.toUpperCase() || '';
              const nivelModVal = document.getElementById('inp-niveles-modalidades')?.value?.trim()?.toUpperCase() || '';
              const codEstadisticoVal = Number(document.getElementById('inp-cod-estadistico')?.value) || 0;
              const turnoVal = document.getElementById('inp-turnos-plantel')?.value?.trim()?.toUpperCase() || '';
              const ubicacionVal = document.getElementById('inp-ubicacion')?.value?.trim()?.toUpperCase() || '';
              const m2Raw = document.getElementById('inp-metros-cuadrados')?.value;
              const metros2Val = (m2Raw !== '' && m2Raw !== undefined && m2Raw !== null) ? (parseFloat(m2Raw) || 0) : null;
              const obsPlantelVal = document.getElementById('inp-observaciones-plantel')?.value?.trim() || '';

              const totalCalculado = sumFem + sumMas;
              const esEspecialOAdulto = nivelModVal.includes('ESPECIAL') || nivelModVal.includes('ADULTO');

              // Validación de Matrícula Obligatoria (Paso 1)
              if (!hasData && totalCalculado === 0) {
                  if (window.showAlert) {
                      window.showAlert("Matrícula Obligatoria (Paso 1)", "Para habilitar el acceso y actualización de la nómina de personal, debe registrar al menos un alumno en la matrícula estudiantil de su institución.", "warning");
                  } else {
                      showToast("Debe registrar al menos un estudiante en la matrícula para habilitar el personal.", "warning");
                  }
                  btn.textContent = "💾 Guardar Matrícula y Habilitar Personal (Paso 1)";
                  btn.disabled = false;
                  return;
              }

              sweepZeros(matricula);
              sweepZeros(seccionesPlanes);

              const docRef = doc(db, "planteles", codigoDEA);
              const payload = {
                  secciones:  deleteField(),
                  "secciones-planes": seccionesPlanes,
                  matricula:  matricula,
                  "matricula-total": sumFem + sumMas,
                  vacantes:   deleteField(),
                  datos_completados: true,
                  ultima_actualizacion: new Date().toISOString()
              };

              // Incorporar actualización de datos institucionales
              if (denominacionVal) payload["denominacion"] = denominacionVal;
              if (nominalVal || eponimoVal) {
                  payload["nombre-plantel"] = {
                      nominal: nominalVal,
                      "nuevo-eponimo": eponimoVal,
                      nuevo_eponimo: eponimoVal
                  };
                  payload["nuevo_eponimo"] = eponimoVal;
                  payload["nuevo-eponimo"] = eponimoVal;
                  payload["nombre_plantel"] = nominalVal;
              }
              if (codEstadisticoVal) {
                  const codigosActuales = (currentPlantel && currentPlantel.codigos) ? { ...currentPlantel.codigos } : { plantel: codigoDEA };
                  codigosActuales.estadistico = codEstadisticoVal;
                  payload["codigos"] = codigosActuales;
              }
              if (nivelModVal) {
                  if (nivelModVal.includes('ESPECIAL') || nivelModVal.includes('ADULTO')) {
                      payload["modalidad"] = nivelModVal;
                      payload["nivel"] = deleteField();
                  } else {
                      payload["nivel"] = nivelModVal;
                      payload["modalidad"] = deleteField();
                  }
              }
              if (turnoVal) {
                  payload["turno-plantel"] = turnoVal;
                  payload["turno"] = deleteField();
              }
              if (ubicacionVal) {
                  payload["ubicacion-geografica"] = ubicacionVal;
                  payload["ubicacion"] = deleteField();
              }
              if (metros2Val !== null) {
                  payload["metros2"] = metros2Val;
              }
              if (obsPlantelVal) {
                  payload["observaciones"] = obsPlantelVal;
              }

              // Incorporar planes de estudio actualizados por el director para este plantel
              if (!nivelModVal.includes('ESPECIAL') && !nivelModVal.includes('ADULTO')) {
                  payload["planes-estudio"] = window._planesSeleccionadosDirector || {};
                  payload["planes_estudio"] = deleteField();
              }

              // Huella de trazabilidad de modificación institucional
              payload["modificado_por"] = window.sgh_user_data?.email || window.sgh_user_data?.nombre || "DIRECTOR";
              payload["fecha_modificacion_datos"] = new Date().toISOString();

              // Usar safeUpdateDoc para reemplazar completamente el objeto de planes de este plantel y no fusionar subcampos anteriores
              try {
                  await safeUpdateDoc(docRef, payload);
              } catch (errUpdate) {
                  console.warn("safeUpdateDoc falló, intentando safeSetDoc:", errUpdate);
                  await safeSetDoc(docRef, payload, { merge: true });
              }

              // Sincronizar memoria activa
              if (window.currentPlantelInfo) {
                  if (denominacionVal) window.currentPlantelInfo.denominacion = denominacionVal;
                  if (nominalVal || eponimoVal) {
                      window.currentPlantelInfo['nombre-plantel'] = { nominal: nominalVal, 'nuevo-eponimo': eponimoVal, nuevo_eponimo: eponimoVal };
                  }
                  if (nivelModVal) {
                      if (nivelModVal.includes('ESPECIAL') || nivelModVal.includes('ADULTO')) {
                          window.currentPlantelInfo.modalidad = nivelModVal;
                          delete window.currentPlantelInfo.nivel;
                      } else {
                          window.currentPlantelInfo.nivel = nivelModVal;
                          delete window.currentPlantelInfo.modalidad;
                      }
                  }
                  if (!nivelModVal.includes('ESPECIAL') && !nivelModVal.includes('ADULTO') && window._planesSeleccionadosDirector) {
                      window.currentPlantelInfo['planes-estudio'] = { ...window._planesSeleccionadosDirector };
                      delete window.currentPlantelInfo['planes_estudio'];
                  }
                  if (turnoVal) window.currentPlantelInfo['turno-plantel'] = turnoVal;
                  if (ubicacionVal) window.currentPlantelInfo['ubicacion-geografica'] = ubicacionVal;
                  if (metros2Val !== null) window.currentPlantelInfo.metros2 = metros2Val;
                  if (obsPlantelVal) window.currentPlantelInfo.observaciones = obsPlantelVal;
              }
              if (currentPlantel) {
                  if (denominacionVal) currentPlantel.denominacion = denominacionVal;
                  if (nominalVal || eponimoVal) {
                      currentPlantel['nombre-plantel'] = { nominal: nominalVal, 'nuevo-eponimo': eponimoVal, nuevo_eponimo: eponimoVal };
                  }
                  if (nivelModVal) {
                      if (nivelModVal.includes('ESPECIAL') || nivelModVal.includes('ADULTO')) {
                          currentPlantel.modalidad = nivelModVal;
                          delete currentPlantel.nivel;
                      } else {
                          currentPlantel.nivel = nivelModVal;
                          delete currentPlantel.modalidad;
                      }
                  }
                  if (!nivelModVal.includes('ESPECIAL') && !nivelModVal.includes('ADULTO') && window._planesSeleccionadosDirector) {
                      currentPlantel['planes-estudio'] = { ...window._planesSeleccionadosDirector };
                      delete currentPlantel['planes_estudio'];
                  }
                  if (turnoVal) currentPlantel['turno-plantel'] = turnoVal;
                  if (ubicacionVal) currentPlantel['ubicacion-geografica'] = ubicacionVal;
                  if (metros2Val !== null) currentPlantel.metros2 = metros2Val;
                  if (obsPlantelVal) currentPlantel.observaciones = obsPlantelVal;
              }
              if (userDisplayName && (nominalVal || eponimoVal)) {
                  userDisplayName.textContent = `${codigoDEA} - ${nominalVal || eponimoVal}`;
              }

              // Invalidar cachés de sesión para que el panel de administración y supervisiones reflejen los cambios inmediatamente
              try {
                  sessionStorage.removeItem('sgh_cache_planteles_ESTADAL');
                  if (currentPlantel?.municipio) {
                      sessionStorage.removeItem('sgh_cache_planteles_' + currentPlantel.municipio.trim().toUpperCase());
                  }
                  if (window._cachePlantelesEstadal) delete window._cachePlantelesEstadal;
                  if (window._cacheSupervision) {
                      delete window._cacheSupervision[codigoDEA];
                  }
              } catch (eCache) {}

              const previaSinMatricula = !hasData;
              hasData = true;
              window._requierePaso1 = false;

              // Ocultar banners de aviso de Paso 1
              const bannerPaso1TopEl = document.getElementById('banner-alerta-paso1-top');
              const bannerPaso1BotEl = document.getElementById('banner-candado-paso1');
              if (bannerPaso1TopEl) bannerPaso1TopEl.style.display = 'none';
              if (bannerPaso1BotEl) bannerPaso1BotEl.style.display = 'none';

              // Actualizar texto del botón para futuras modificaciones
              const btnGuardarMat = document.getElementById('btn-guardar-matricula');
              if (btnGuardarMat) {
                  btnGuardarMat.textContent = "💾 Guardar Cambios de Matrícula";
                  btnGuardarMat.style.background = "#003399";
              }

              // Desplegar Formulario de Personal y Tabla de Personal automáticamente al guardar (si el modo lo permite)
              let sessionConfigActual = sessionStorage.getItem('sgh_despliegue_config');
              let modoDespliegue = 'TOTAL';
              if (sessionConfigActual) {
                  try {
                      modoDespliegue = JSON.parse(sessionConfigActual).modo_operacion || 'TOTAL';
                  } catch(e) {}
              }

              if (modoDespliegue !== 'SOLO_MATRICULA') {
                  const secPersonal = document.getElementById('seccion-personal-existente');
                  if (secPersonal) {
                      secPersonal.style.removeProperty('display');
                      secPersonal.style.display = 'block';
                      if (typeof window.cargarPersonalExistente === "function") {
                          window.cargarPersonalExistente(codigoDEA);
                      }
                      setTimeout(() => {
                          secPersonal.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }, 350);
                  }
                  if (previaSinMatricula && modoDespliegue === 'SOLO_EDITAR_PERSONAL_Y_MATRICULA') {
                      if (window.showAlert) {
                          window.showAlert("¡Paso 1 Completado!", "La matrícula estudiantil ha sido registrada con éxito. La nómina del personal ha sido habilitada para su revisión y actualización.", "success");
                      } else {
                          showToast("¡Matrícula registrada! Gestión de personal habilitada.", "success");
                      }
                  } else {
                      showToast("¡Datos del plantel y matrícula actualizados con éxito!", "success");
                  }
              } else {
                  showToast("¡Datos de matrícula actualizados con éxito!", "success");
              }

              if (typeof window.actualizarMetricasPizarraUsuario === 'function') {
                  window.actualizarMetricasPizarraUsuario();
              }

          } catch (error) {
              console.error("Error guardando el plantel:", error);
              showToast("Ocurrió un error al guardar los datos.", "error");
          } finally {
              if (btn) {
                  btn.textContent = hasData ? "💾 Guardar Cambios de Matrícula" : "💾 Guardar Matrícula y Habilitar Personal (Paso 1)";
                  btn.disabled = false;
              }
          }
      };
    }
}

// --- Cerrar Sesión ---
const handleLogoutAction = async () => {
    try {
        await signOut(auth);
    } catch (e) {
        console.error("Error al cerrar sesión:", e);
    }
};
document.getElementById('btn-logout')?.addEventListener('click', handleLogoutAction);
document.getElementById('btn-logout-lock')?.addEventListener('click', handleLogoutAction);
document.getElementById('btn-logout-lock-footer')?.addEventListener('click', handleLogoutAction);
document.getElementById('btn-sidebar-logout')?.addEventListener('click', handleLogoutAction);
document.getElementById('btn-logout-munic')?.addEventListener('click', handleLogoutAction);
document.getElementById('btn-logout-admin')?.addEventListener('click', handleLogoutAction);

// --- HAMBURGER MENU LOGIC (GLOBAL) ---
const btnHamburger = document.getElementById('btn-hamburger');
const sidebar = document.getElementById('admin-sidebar');
const overlay = document.getElementById('admin-sidebar-overlay');
const mainContent = document.getElementById('admin-main');

window.closeSidebar = function() {
   if(!sidebar) return;
   sidebar.style.transform = 'translateX(-100%)';
   if(overlay) {
      overlay.style.opacity = '0';
      setTimeout(() => overlay.style.display = 'none', 300);
   }
   if(mainContent) {
      mainContent.style.opacity = '1';
      mainContent.style.pointerEvents = 'auto';
   }
};

if (btnHamburger) {
   btnHamburger.addEventListener('click', () => {
      if(!sidebar) return;
      const isClosed = sidebar.style.transform === 'translateX(-100%)' || sidebar.style.transform === '';
      if (isClosed) {
         sidebar.style.transform = 'translateX(0)';
         if(overlay) {
            overlay.style.display = 'block';
            setTimeout(() => overlay.style.opacity = '1', 10);
         }
         if(mainContent) {
            mainContent.style.opacity = '0.5';
            mainContent.style.pointerEvents = 'none';
         }
      } else {
         window.closeSidebar();
      }
   });
}

if (overlay) overlay.addEventListener('click', window.closeSidebar);


// --- Modal Declaración Incompleta ---
document.getElementById('btn-cancelar-incompleta')?.addEventListener('click', () => {
    document.getElementById('modal-confirm-incompleta').style.display = 'none';
});
document.getElementById('btn-aceptar-incompleta')?.addEventListener('click', () => {
    document.getElementById('modal-confirm-incompleta').style.display = 'none';
    window._forceSaveIncompleta = true;
    
    const form = document.getElementById('plantel-form');
    if (form) {
        // Create and dispatch a submit event
        form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
});

// =========================================================================
// MÓDULO DE SUPERVISIÓN INSTITUCIONAL (OPCIÓN 1 - PANTALLA COMPLETA)
// =========================================================================
window.iniciarSupervisionPlantel = async function(codigoDEA, nombrePlantel) {
    if (!codigoDEA) return;
    try {
        if (window.showLoading) window.showLoading("Accediendo a supervisión del plantel...");
        window._modoSupervision = true;
        
        // Actualizar datos del banner de supervisión
        const titulo = document.getElementById('supervision-plantel-titulo');
        if (titulo) {
            titulo.textContent = `${nombrePlantel || codigoDEA} (${codigoDEA})`;
        }
        
        const banner = document.getElementById('banner-modo-supervision');
        if (banner) {
            banner.style.display = 'flex';
        }
        
        // Guardar DEA en el contexto global
        window.currentPlantelDEA = codigoDEA;
        
        // Cargar datos del plantel en la vista lock-screen
        await checkPlantelData(codigoDEA);
        
        // Asegurar que la tabla de personal esté visible y cargue el personal
        const secPersonal = document.getElementById('seccion-personal-existente');
        if (secPersonal) secPersonal.style.display = 'block';
        if (typeof window.cargarPersonalExistente === 'function') {
            await window.cargarPersonalExistente(codigoDEA);
        }
        
        window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
        console.error("Error iniciando supervisión:", e);
        if (window.showAlert) window.showAlert("Error", "No se pudo cargar la vista del plantel: " + e.message, "error");
    } finally {
        if (window.hideLoading) window.hideLoading();
    }
};

window.salirSupervisionPlantel = function() {
    window._modoSupervision = false;
    
    // Ocultar banner
    const banner = document.getElementById('banner-modo-supervision');
    if (banner) banner.style.display = 'none';
    
    // Desuscribir listener de cambios en tiempo real si existía
    if (window._unsubPlantel) {
        window._unsubPlantel();
        window._unsubPlantel = null;
    }
    
    // Limpiar estilos de coacción / supervisión
    const styleTag = document.getElementById('style-coaccion');
    if (styleTag) styleTag.innerHTML = '';
    
    // Volver inmediatamente a la vista de administración
    showView('admin-view');
};

// Conectar botón de salida del banner
document.getElementById('btn-salir-supervision')?.addEventListener('click', () => {
    window.salirSupervisionPlantel();
});

// Conectar botón para volver a la ficha desde el banner
document.getElementById('btn-volver-a-ficha')?.addEventListener('click', () => {
    const dea = window.currentPlantelDEA;
    window.salirSupervisionPlantel();
    if (dea && typeof window.abrirFichaAuditoria === 'function') {
        window.abrirFichaAuditoria(dea);
    }
});



