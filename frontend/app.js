// ==========================================================================
// ÍNDICE DEL CONTROLADOR FRONTEND (APP.JS) - EMME BEAUTY
// ==========================================================================
// 1. UTILIDADES GLOBALES Y SEGURIDAD (Login, Toasts, Confirmaciones)
// 2. INICIALIZACIÓN GLOBAL (Eventos de arranque de la SPA)
// 3. NAVEGACIÓN Y ROUTER (Menú Lateral y Cambio de Vistas)
// 4. MÓDULO DE TURNOS Y AGENDA (Diaria, Semanal y Validaciones)
// 5. MÓDULO DE COBROS Y CHECK-OUT (Señas, Extras, Descuentos)
// 6. MÓDULO DE CLIENTAS (CRM, Retención e Historial Estético)
// 7. MÓDULO DE EMPLEADAS (Liquidaciones, Saldos y Mis Pagos)
// 8. MÓDULO DE FINANZAS (Registro de Gastos e Ingresos manuales)
// 9. MÓDULO DE DASHBOARD Y MÉTRICAS (Gráficos)
// 10. MÓDULO DE CONFIGURACIÓN (Servicios, Áreas, Horarios, Pagos)
// 11. MÓDULO DE WHATSAPP BOT (Estado, QR y Envío de Mensajes)
// ==========================================================================

// ==========================================================================
// 1. UTILIDADES GLOBALES Y SEGURIDAD (Login, Toasts, Confirmaciones)
// ==========================================================================

// --- Normalización de Nombres y Apellidos (Title Case completo) ---
function formatearNombrePropio(valor) {
    if (valor === null || valor === undefined) return '';
    const limpio = String(valor).normalize('NFC').trim().replace(/\s+/g, ' ');
    if (!limpio) return '';
    return limpio
        .toLocaleLowerCase('es-AR')
        .replace(/(^|[\s\-('"])(\p{L})/gu, (match, sep, letra) => sep + letra.toLocaleUpperCase('es-AR'));
}

// Normaliza texto para búsquedas sin distinguir tildes ni mayúsculas
function normalizarTextoBusqueda(valor) {
    return String(valor || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
        .replace(/\s+/g, ' ');
}

function escaparHtmlTexto(valor) {
    return String(valor || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// --- Sistema de Notificaciones (Toasts) ---
function mostrarNotificacion(mensaje, tipo = 'success') {
    const contenedor = document.getElementById('toastContainer');
    if (!contenedor) return null;

    const toast = document.createElement('div');
    toast.classList.add('toast', tipo);
    toast.textContent = mensaje;

    contenedor.appendChild(toast);

    let temporizador = setTimeout(() => {
        cerrarToast(toast);
    }, 3500);

    const cerrar = () => {
        if (temporizador) {
            clearTimeout(temporizador);
            temporizador = null;
        }
        cerrarToast(toast);
    };

    return { elemento: toast, cerrar };
}

function cerrarToast(toast) {
    if (!toast || !toast.parentNode) return;
    toast.style.animation = 'deslizarDesaparecer 0.4s forwards';
    setTimeout(() => {
        if (toast.parentNode) {
            toast.remove();
        }
    }, 400);
}

// --- Sistema de Confirmación Personalizado ---
function pedirConfirmacion(mensaje, opciones = {}) {
    return new Promise((resolve) => {
        const modalConf = document.getElementById('modalConfirmacion');
        const textoConf = document.getElementById('textoConfirmacion');
        const btnAceptar = document.getElementById('btnAceptarConfirmacion');
        const btnCancelar = document.getElementById('btnCancelarConfirmacion');

        if (opciones.esHtml) {
            textoConf.innerHTML = mensaje;
        } else {
            textoConf.textContent = mensaje;
        }

        btnAceptar.style.backgroundColor = opciones.colorBoton || '#d9534f';
        btnAceptar.textContent = opciones.textoBoton || 'Sí, confirmar';

        modalConf.classList.add('active');

        const cerrar = (resultado) => {
            modalConf.classList.remove('active');
            resolve(resultado);
        };

        btnAceptar.onclick = () => cerrar(true);
        btnCancelar.onclick = () => cerrar(false);
        modalConf.onclick = (e) => {
            if (e.target === modalConf) cerrar(false);
        };
    });
}

// --- Seguridad, Almacenamiento de Sesión y Renovación Automática ---
const UMBRAL_AVISO_EXPIRACION_MS = 60 * 60 * 1000; // 1 hora antes de vencer
const MAX_TIMEOUT_SEGURO_MS = 2147483647; // Límite de 32 bits de setTimeout (~24.8 días)

let appInicializada = false;
let sesionExpiradaMostrada = false;
let usuarioPrevioSesion = '';
let rolPrevioSesion = null;
let tokenAvisoPospuesto = null;
let timeoutAvisoSesion = null;
let timeoutExpiracionSesion = null;
let intervaloVigilanciaSesion = null;

function obtenerTokenSesion() {
    return window.localStorage.getItem('emme_token') || window.sessionStorage.getItem('emme_token');
}

function obtenerRolSesion() {
    return window.localStorage.getItem('emme_rol') || window.sessionStorage.getItem('emme_rol');
}

function decodificarPayloadJWT(token) {
    if (!token || typeof token !== 'string') return null;
    try {
        const partes = token.split('.');
        if (partes.length !== 3) return null;
        const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(
            atob(base64)
                .split('')
                .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                .join('')
        );
        return JSON.parse(jsonPayload);
    } catch (e) {
        return null;
    }
}

function esSesionRecordada() {
    if (window.localStorage.getItem('emme_recordarme') === 'true') return true;
    const tokenPersistente = window.localStorage.getItem('emme_token');
    if (tokenPersistente) {
        const payload = decodificarPayloadJWT(tokenPersistente);
        if (payload && typeof payload.recordarme === 'boolean') {
            return payload.recordarme;
        }
        return true;
    }
    return false;
}

function guardarSesionActiva({ token, rol, recordarme, username }) {
    const payload = decodificarPayloadJWT(token);
    const usarPersistente = (typeof recordarme === 'boolean')
        ? recordarme
        : (payload && typeof payload.recordarme === 'boolean' ? payload.recordarme : esSesionRecordada());

    const rolFinal = rol || payload?.rol || obtenerRolSesion() || '';
    const usuarioFinal = username || payload?.username || '';

    if (usarPersistente) {
        window.sessionStorage.removeItem('emme_token');
        window.sessionStorage.removeItem('emme_rol');
        window.sessionStorage.removeItem('emme_ultimo_usuario');

        window.localStorage.setItem('emme_token', token);
        if (rolFinal) window.localStorage.setItem('emme_rol', rolFinal);
        window.localStorage.setItem('emme_recordarme', 'true');
        if (usuarioFinal) window.localStorage.setItem('emme_ultimo_usuario', usuarioFinal);
    } else {
        window.localStorage.removeItem('emme_token');
        window.localStorage.removeItem('emme_rol');
        window.localStorage.removeItem('emme_recordarme');

        window.sessionStorage.setItem('emme_token', token);
        if (rolFinal) window.sessionStorage.setItem('emme_rol', rolFinal);
        if (usuarioFinal) window.sessionStorage.setItem('emme_ultimo_usuario', usuarioFinal);
    }

    sesionExpiradaMostrada = false;
    tokenAvisoPospuesto = null;
    cerrarModalExtenderSesion();
    programarVigilanciaSesion();
}

function limpiarCredencialesToken() {
    window.localStorage.removeItem('emme_token');
    window.localStorage.removeItem('emme_rol');
    window.localStorage.removeItem('emme_recordarme');
    window.sessionStorage.removeItem('emme_token');
    window.sessionStorage.removeItem('emme_rol');
}

function detenerVigilanciaSesion() {
    if (timeoutAvisoSesion) {
        clearTimeout(timeoutAvisoSesion);
        timeoutAvisoSesion = null;
    }
    if (timeoutExpiracionSesion) {
        clearTimeout(timeoutExpiracionSesion);
        timeoutExpiracionSesion = null;
    }
    if (intervaloVigilanciaSesion) {
        clearInterval(intervaloVigilanciaSesion);
        intervaloVigilanciaSesion = null;
    }
}

function cerrarModalExtenderSesion() {
    const modal = document.getElementById('modalExtenderSesion');
    if (modal) modal.classList.remove('active');
}

function mostrarModalExtenderSesion(msRestantes) {
    const modal = document.getElementById('modalExtenderSesion');
    const texto = document.getElementById('textoExtenderSesion');
    if (!modal) return;

    const minutos = Math.max(1, Math.ceil(msRestantes / 60000));
    if (texto) {
        texto.textContent = minutos <= 1
            ? 'Tu sesión finalizará en menos de 1 minuto. ¿Querés extenderla ahora para seguir trabajando sin interrupciones?'
            : `Tu sesión finalizará en ${minutos} minutos. ¿Querés extenderla para seguir trabajando sin interrupciones?`;
    }
    modal.classList.add('active');
}

function posponerAvisoExtenderSesion() {
    tokenAvisoPospuesto = obtenerTokenSesion();
    cerrarModalExtenderSesion();
}

async function extenderSesionActiva() {
    const token = obtenerTokenSesion();
    if (!token) {
        manejarSesionExpirada();
        return;
    }

    const btn = document.getElementById('btnConfirmarExtenderSesion');
    const textoOriginal = btn ? btn.textContent : 'Extender sesión';
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Extendiendo...';
    }

    try {
        const recordarmeActual = esSesionRecordada();
        const respuesta = await fetch('/api/auth/refresh', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ recordarme: recordarmeActual })
        });

        if (respuesta.status === 401) {
            manejarSesionExpirada();
            return;
        }

        const datos = await respuesta.json();
        if (respuesta.ok && datos.token) {
            guardarSesionActiva({
                token: datos.token,
                rol: datos.rol,
                recordarme: Boolean(datos.recordarme),
                username: datos.username
            });
            mostrarNotificacion(
                datos.recordarme
                    ? "¡Sesión extendida por 30 días más!"
                    : "¡Sesión extendida por 12 horas más!",
                "success"
            );
        } else {
            mostrarNotificacion(datos.error || "No se pudo extender la sesión.", "error");
        }
    } catch (error) {
        console.error("Error extendiendo sesión:", error);
        mostrarNotificacion("Error de conexión al intentar extender la sesión.", "error");
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = textoOriginal;
        }
    }
}

function verificarEstadoSesion() {
    const token = obtenerTokenSesion();
    if (!token) {
        if (appInicializada && !sesionExpiradaMostrada) {
            manejarSesionExpirada();
        }
        return;
    }

    const payload = decodificarPayloadJWT(token);
    if (!payload || !payload.exp) {
        manejarSesionExpirada();
        return;
    }

    const msRestantes = (payload.exp * 1000) - Date.now();
    if (msRestantes <= 0) {
        manejarSesionExpirada();
        return;
    }

    if (msRestantes <= UMBRAL_AVISO_EXPIRACION_MS) {
        if (tokenAvisoPospuesto !== token) {
            mostrarModalExtenderSesion(msRestantes);
        }
    } else {
        cerrarModalExtenderSesion();
    }
}

function programarVigilanciaSesion() {
    detenerVigilanciaSesion();
    const token = obtenerTokenSesion();
    if (!token) return;

    const payload = decodificarPayloadJWT(token);
    if (!payload || !payload.exp) {
        manejarSesionExpirada();
        return;
    }

    const msRestantes = (payload.exp * 1000) - Date.now();
    if (msRestantes <= 0) {
        manejarSesionExpirada();
        return;
    }

    const msHastaAviso = msRestantes - UMBRAL_AVISO_EXPIRACION_MS;
    if (msHastaAviso <= 0) {
        verificarEstadoSesion();
    } else {
        timeoutAvisoSesion = setTimeout(() => {
            verificarEstadoSesion();
        }, Math.min(msHastaAviso + 250, MAX_TIMEOUT_SEGURO_MS));
    }

    timeoutExpiracionSesion = setTimeout(() => {
        verificarEstadoSesion();
    }, Math.min(msRestantes + 250, MAX_TIMEOUT_SEGURO_MS));

    // Chequeo periódico liviano (actualiza los minutos del modal y detecta suspensión de PC)
    intervaloVigilanciaSesion = setInterval(verificarEstadoSesion, 30000);
}

function manejarSesionExpirada(mensajePersonalizado) {
    if (sesionExpiradaMostrada) return;
    sesionExpiradaMostrada = true;

    const tokenViejo = obtenerTokenSesion();
    const payloadViejo = decodificarPayloadJWT(tokenViejo);
    const recordarmePrevio = esSesionRecordada();

    usuarioPrevioSesion = payloadViejo?.username
        || window.sessionStorage.getItem('emme_ultimo_usuario')
        || window.localStorage.getItem('emme_ultimo_usuario')
        || '';
    rolPrevioSesion = payloadViejo?.rol || obtenerRolSesion() || null;

    detenerVigilanciaSesion();
    cerrarModalExtenderSesion();
    if (typeof intervaloRefrescoAlertas !== 'undefined' && intervaloRefrescoAlertas) {
        clearInterval(intervaloRefrescoAlertas);
    }
    limpiarCredencialesToken();

    const pantallaLogin = document.getElementById('pantallaLogin');
    const avisoExpirada = document.getElementById('avisoSesionExpirada');
    const inputUsuario = document.getElementById('loginUsuario');
    const inputPassword = document.getElementById('loginPassword');
    const checkRecordarme = document.getElementById('loginRecordarme');

    if (avisoExpirada) {
        avisoExpirada.textContent = mensajePersonalizado || (
            appInicializada
                ? 'Tu sesión expiró. Ingresá tu contraseña para continuar donde estabas.'
                : 'Tu sesión anterior expiró. Iniciá sesión nuevamente.'
        );
        avisoExpirada.style.display = 'block';
    }

    if (inputUsuario && usuarioPrevioSesion) {
        inputUsuario.value = usuarioPrevioSesion;
    }
    if (inputPassword) {
        inputPassword.value = '';
    }
    if (checkRecordarme) {
        checkRecordarme.checked = Boolean(recordarmePrevio);
    }

    if (pantallaLogin) {
        pantallaLogin.style.display = 'flex';
        pantallaLogin.style.opacity = '1';
    }

    setTimeout(() => {
        if (usuarioPrevioSesion && inputPassword) {
            inputPassword.focus();
        } else if (inputUsuario) {
            inputUsuario.focus();
        }
    }, 80);
}

// Interceptor global de fetch para inyectar el JWT y detectar vencimiento (HTTP 401)
(function instalarInterceptorFetchAutenticacion() {
    const fetchNativo = window.fetch.bind(window);
    window.fetch = async function(input, init = {}) {
        const urlStr = typeof input === 'string'
            ? input
            : (input instanceof URL ? input.toString() : (input && input.url ? input.url : ''));

        const esRutaApi = urlStr.startsWith('/api/') || urlStr.includes('/api/');
        const esRutaPublicaAuth = urlStr.includes('/api/auth/login') || urlStr.includes('/api/auth/register');

        let opciones = init ? { ...init } : {};
        if (esRutaApi && !esRutaPublicaAuth) {
            const tokenActual = obtenerTokenSesion();
            if (tokenActual) {
                const headersExistentes = new Headers(
                    opciones.headers || (input instanceof Request ? input.headers : undefined) || {}
                );
                if (!headersExistentes.has('Authorization') && !headersExistentes.has('x-access-token')) {
                    headersExistentes.set('Authorization', `Bearer ${tokenActual}`);
                }
                opciones.headers = headersExistentes;
            }
        }

        const respuesta = await fetchNativo(input, opciones);

        if (esRutaApi && !esRutaPublicaAuth && respuesta.status === 401) {
            manejarSesionExpirada();
        }

        return respuesta;
    };
})();

// Revalidar estado inmediatamente al volver a la pestaña o despertar el dispositivo
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && obtenerTokenSesion()) {
        verificarEstadoSesion();
    }
});
window.addEventListener('focus', () => {
    if (obtenerTokenSesion()) {
        verificarEstadoSesion();
    }
});

async function validarSesionConServidor() {
    const token = obtenerTokenSesion();
    if (!token) return false;
    try {
        const respuesta = await fetch('/api/auth/perfil', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (respuesta.status === 401 || respuesta.status === 404) {
            manejarSesionExpirada('Tu sesión caducó o el usuario ya no está activo. Iniciá sesión nuevamente.');
            return false;
        }
        return respuesta.ok;
    } catch (e) {
        console.warn('No se pudo validar la sesión en segundo plano:', e);
        return true;
    }
}

async function iniciarSesion() {
    const inputUsuarioEl = document.getElementById('loginUsuario');
    const inputPasswordEl = document.getElementById('loginPassword');
    const checkRecordarmeEl = document.getElementById('loginRecordarme');
    const btn = document.getElementById('btnIniciarSesion') || (typeof event !== 'undefined' ? event?.currentTarget : null);

    const inputUsuario = (inputUsuarioEl?.value || '').trim();
    const inputPassword = (inputPasswordEl?.value || '').trim();
    const recordarme = Boolean(checkRecordarmeEl?.checked);

    if (!inputUsuario || !inputPassword) {
        mostrarNotificacion("Completá todos los campos", "warning");
        return;
    }

    const textoOriginal = btn ? btn.textContent : 'Ingresar';
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Verificando...';
        btn.style.opacity = '0.7';
    }

    try {
        const respuesta = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                Username: inputUsuario,
                Password: inputPassword,
                recordarme
            })
        });

        const datos = await respuesta.json();

        if (respuesta.ok) {
            const mismoUsuarioRenovando = appInicializada
                && (!rolPrevioSesion || rolPrevioSesion === datos.rol)
                && (!usuarioPrevioSesion || usuarioPrevioSesion.toLowerCase() === inputUsuario.toLowerCase());

            guardarSesionActiva({
                token: datos.token,
                rol: datos.rol,
                recordarme: Boolean(datos.recordarme),
                username: datos.username || inputUsuario
            });

            const avisoExpirada = document.getElementById('avisoSesionExpirada');
            if (avisoExpirada) avisoExpirada.style.display = 'none';

            if (mismoUsuarioRenovando) {
                // Renovación en caliente: ocultamos el login sin recargar la página para no perder formularios abiertos
                const pantallaLogin = document.getElementById('pantallaLogin');
                if (pantallaLogin) pantallaLogin.style.display = 'none';
                if (inputPasswordEl) inputPasswordEl.value = '';
                usuarioPrevioSesion = datos.username || inputUsuario;
                rolPrevioSesion = datos.rol;

                if (datos.rol !== 'Empleada' && typeof inicializarSistemaAlertas === 'function') {
                    inicializarSistemaAlertas();
                }

                mostrarNotificacion("¡Sesión renovada! Podés continuar donde estabas.", "success");
            } else {
                mostrarNotificacion("¡Bienvenida al sistema!", "success");
                setTimeout(() => {
                    window.location.reload();
                }, 600);
            }
        } else {
            mostrarNotificacion(datos.error || "Error al iniciar sesión", "error");
        }
    } catch (error) {
        console.error("Error:", error);
        mostrarNotificacion("Error de conexión con el servidor", "error");
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = textoOriginal;
            btn.style.opacity = '1';
        }
    }
}

function aplicarPermisos(rol) {
    console.log("Configurando interfaz para rol:", rol);

    const botonesMenu = document.querySelectorAll('.menu-item');
    const btnNuevoTurno = document.getElementById('btnNuevoTurno'); 
    
    // Elementos del nuevo Dashboard
    const dashboardAdmin = document.getElementById('dashboardAdmin');
    const dashboardEmpleada = document.getElementById('dashboardEmpleada');
    const subtituloDashboard = document.getElementById('subtituloDashboard');

    if (rol === 'Empleada') {
        document.body.classList.add('is-empleada');
    } else {
        document.body.classList.remove('is-empleada');
    }

    botonesMenu.forEach(boton => {
        const textoMenu = boton.textContent.trim();
        if (rol === 'Empleada') {
            if (['Clientas', 'Gastos', 'Ingresos', 'Empleados', 'Empleadas'].includes(textoMenu)) {
                boton.style.display = 'none';
            } else {
                boton.style.display = 'flex'; 
            }
        } else {
            if (textoMenu === 'Mis Pagos') {
                boton.style.display = 'none';
            } else {
                boton.style.display = 'flex';
            }
        }
    });

    // Pestañas y vistas dentro de Configuración según rol
    const tabsSoloAdminConfig = [
        'btnVistaConfigGastos',
        'btnVistaConfigServicios',
        'btnVistaConfigHorarios',
        'btnVistaConfigPagos',
        'btnVistaConfigBot',
        'btnVistaConfigAlertas'
    ];
    tabsSoloAdminConfig.forEach(idBtn => {
        const btn = document.getElementById(idBtn);
        if (btn) {
            if (rol === 'Empleada') {
                btn.style.setProperty('display', 'none', 'important');
            } else {
                btn.style.removeProperty('display');
            }
        }
    });
    if (rol === 'Empleada' && typeof cambiarVistaConfig === 'function') {
        cambiarVistaConfig('perfil');
    }

    // Campanita de alertas: exclusiva de Administradoras
    const contenedorCampana = document.getElementById('contenedorCampanaAlertas');
    if (contenedorCampana) {
        contenedorCampana.style.display = (rol === 'Empleada') ? 'none' : 'inline-flex';
    }

    if (rol === 'Empleada') {
        if (btnNuevoTurno) btnNuevoTurno.style.display = 'none';
    } else {
        if (btnNuevoTurno) btnNuevoTurno.style.display = 'block';
    }

    if (rol === 'Empleada') {
        const botonesTabs = document.querySelectorAll('.btn-tab');
        botonesTabs.forEach(btn => {
            const textoBoton = btn.textContent.trim();
            if (textoBoton === 'Agenda Diaria') {
                btn.style.setProperty('display', 'none', 'important'); 
            }
            if (textoBoton === 'Agenda Semanal') {
                btn.classList.add('active');
            }
        });
    }

    // ==========================================
    // NUEVO: Control de Vistas del Dashboard
    // ==========================================
    if (rol === 'Empleada') {
        if (dashboardAdmin) dashboardAdmin.style.display = 'none';
        if (dashboardEmpleada) dashboardEmpleada.style.display = 'block';
        if (subtituloDashboard) subtituloDashboard.textContent = 'Métricas de tu rendimiento personal';
    } else {
        if (dashboardAdmin) dashboardAdmin.style.display = 'block';
        if (dashboardEmpleada) dashboardEmpleada.style.display = 'none';
        if (subtituloDashboard) subtituloDashboard.textContent = 'Métricas y rendimiento financiero del local';
    }
}

function cerrarSesion() {
    detenerVigilanciaSesion();
    limpiarCredencialesToken();
    window.localStorage.removeItem('emme_seccion_activa');
    window.localStorage.removeItem('emme_ultimo_usuario');
    window.sessionStorage.removeItem('emme_ultimo_usuario');
    window.location.reload(); 
}

// Cerrar el menú lateral en celulares después de hacer clic en una opción
document.querySelectorAll('.menu-item').forEach(item => {
    item.addEventListener('click', () => {
        const sidebar = document.getElementById('sidebar');
        if (window.innerWidth <= 768 && sidebar.classList.contains('activa')) {
            sidebar.classList.remove('activa');
        }
    });
});

// ==========================================================================
// 2. INICIALIZACIÓN GLOBAL (Eventos de arranque de la SPA)
// ==========================================================================

window.addEventListener('DOMContentLoaded', async () => {
    // 2.1. CHEQUEO DE SEGURIDAD Y VALIDEZ DEL TOKEN
    const token = obtenerTokenSesion();
    const rol = obtenerRolSesion();
    const pantallaLogin = document.getElementById('pantallaLogin');
    const checkRecordarme = document.getElementById('loginRecordarme');
    if (checkRecordarme) checkRecordarme.checked = false;

    if (!token || !rol) {
        limpiarCredencialesToken();
        pantallaLogin.style.display = 'flex';
        pantallaLogin.style.opacity = '1';
    } else {
        const payload = decodificarPayloadJWT(token);
        const tokenExpirado = !payload || !payload.exp || (payload.exp * 1000) <= Date.now();

        if (tokenExpirado) {
            manejarSesionExpirada('Tu sesión anterior expiró. Iniciá sesión nuevamente.');
            return;
        }

        pantallaLogin.style.display = 'none';
        appInicializada = true;
        usuarioPrevioSesion = payload.username || '';
        rolPrevioSesion = rol;

        aplicarPermisos(rol);
        programarVigilanciaSesion();
        validarSesionConServidor();
        
        // 2.2. CARGA DE DATOS BASE
        cargarClientas();
        cargarEmpleadas();
        cargarServicios();
        cargarCategoriasGasto();
        cargarExtrasDisponibles();
        cargarMediosDePago();
        cargarDatosDashboard();
        if (rol !== 'Empleada' && typeof inicializarSistemaAlertas === 'function') {
            inicializarSistemaAlertas();
        }

        // 2.3. INICIALIZACIÓN DE CALENDARIOS (Agenda)
        inicializarFechaAgenda();
        inicializarControlesAgenda();
        if (rol === 'Empleada') {
            await cambiarVistaAgenda('semanal');
        } else {
            await inicializarAgendaDiaria();
        }
        
        // 2.4. INICIALIZACIÓN DE FILTROS FLATPICKR (Rango de Fechas)
        const inputRango = document.getElementById('rangoFechasCustomDash');
        if (inputRango) {
            flatpickr(inputRango, {
                mode: "range", locale: "es", dateFormat: "Y-m-d", 
                onChange: function(selectedDates) {
                    if (selectedDates.length === 2) {
                        const desde = formatoFechaSQL(selectedDates[0]);
                        const hasta = formatoFechaSQL(selectedDates[1]);
                        cargarDatosDashboard(desde, hasta); 
                    }
                }
            });
        }

        const inputRangoCobros = document.getElementById('rangoFechaCobros');
        if (inputRangoCobros) {
            flatpickr(inputRangoCobros, {
                mode: "range", locale: "es", dateFormat: "Y-m-d",
                onChange: function(selectedDates) {
                    if (selectedDates.length === 2 || selectedDates.length === 0) {
                        aplicarFiltrosCobros();
                    }
                }
            });
        }

        const inputRangoGastos = document.getElementById('rangoFechaGastos');
        if (inputRangoGastos) {
            flatpickr(inputRangoGastos, {
                mode: "range", locale: "es", dateFormat: "Y-m-d",
                onChange: function(selectedDates) {
                    if (selectedDates.length === 2) aplicarFiltrosGastos();
                }
            });
        }

        const inputRangoIngresos = document.getElementById('rangoFechaIngresos');
        if (inputRangoIngresos) {
            flatpickr(inputRangoIngresos, {
                mode: "range", locale: "es", dateFormat: "Y-m-d",
                onChange: function(selectedDates) {
                    if (selectedDates.length === 2) filtrarIngresos(); 
                }
            });
        }

        // Lógica del desplegable rápido del Dashboard
        const selectFiltroDash = document.getElementById('filtroRapidoDash');
        if (selectFiltroDash) {
            selectFiltroDash.addEventListener('change', (e) => {
                if (e.target.value === 'personalizado') {
                    inputRango.style.display = 'block';
                } else {
                    inputRango.style.display = 'none';
                    cargarDatosDashboard(); 
                }
            });
        }

        // 2.5. RESTAURAR ÚLTIMA SECCIÓN VISITADA
        const seccionGuardada = localStorage.getItem('emme_seccion_activa');
        const botonesMenu = document.querySelectorAll('.menu-item'); 
        
        if (seccionGuardada) {
            const botonSeleccionado = Array.from(botonesMenu).find(b => b.textContent.trim() === seccionGuardada);
            if (botonSeleccionado) {
                botonSeleccionado.click();
            } else if (botonesMenu.length > 0) {
                botonesMenu[0].click(); 
            }
        } else if (botonesMenu.length > 0) {
            botonesMenu[0].click();
        }
    }
});

// Inicialización de FullCalendar (Alternativa de Agenda Visual)
document.addEventListener('DOMContentLoaded', function() {
    const calendarEl = document.getElementById('calendario');
    if (calendarEl) {
        const calendar = new FullCalendar.Calendar(calendarEl, {
            initialView: 'timeGridWeek', locale: 'es', height: 'auto',
            headerToolbar: { left: 'prev,next today', center: 'title', right: 'timeGridWeek,timeGridDay' },
            slotMinTime: '09:30:00', slotMaxTime: '21:30:00', allDaySlot: false, 
            events: '/api/turnos', eventColor: 'var(--mostaza)'
        });
        calendar.render();
    }
});

// Control del Menú Lateral (Mobile Drawer & Desktop Collapse)
function abrirMenuMovil() {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    if (sidebar) sidebar.classList.add('activa');
    if (backdrop) backdrop.classList.add('activo');
}

function cerrarMenuMovil() {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    if (sidebar) sidebar.classList.remove('activa');
    if (backdrop) backdrop.classList.remove('activo');
}

document.addEventListener('DOMContentLoaded', () => {
    const btnMenu = document.getElementById('btnToggleMenu');
    const sidebar = document.getElementById('sidebar');

    if (btnMenu && sidebar) {
        btnMenu.addEventListener('click', () => {
            if (window.innerWidth <= 768) {
                cerrarMenuMovil();
            } else {
                sidebar.classList.toggle('collapsed');
            }
        });
    }

    // Normalizar automáticamente nombres y apellidos al salir del campo (blur)
    const idsInputsNombres = [
        'nombreInput',
        'apellidoInput',
        'nombreExpress',
        'apellidoExpress',
        'nombreEmpleadaInput',
        'perfilNombreInput'
    ];
    idsInputsNombres.forEach((idInput) => {
        const el = document.getElementById(idInput);
        if (el) {
            el.addEventListener('blur', () => {
                if (el.value) {
                    el.value = formatearNombrePropio(el.value);
                }
            });
        }
    });
});


// ==========================================================================
// 3. NAVEGACIÓN Y ROUTER (Menú Lateral y Cambio de Vistas)
// ==========================================================================

const botonesMenu = document.querySelectorAll('.menu-item');
const seccionTurnos = document.getElementById('seccionTurnos');
const seccionClientas = document.getElementById('seccionClientas');
const seccionEmpleados = document.getElementById('seccionEmpleados');
const seccionGastos = document.getElementById('seccionGastos');
const seccionIngresos = document.getElementById('seccionIngresos');
const seccionResumenes = document.getElementById('seccionResumenes');
const seccionConfiguracion = document.getElementById('seccionConfiguracion');

const tituloHeader = document.querySelector('.header h1');
const btnNuevoTurno = document.getElementById('btnNuevoTurno');
const btnNuevaClienta = document.getElementById('btnNuevaClienta');
const buscadorClientas = document.getElementById('buscadorClientas');
const buscadorEmpleadas = document.getElementById('buscadorEmpleadas');
const btnNuevaEmpleada = document.getElementById('btnNuevaEmpleada');
const btnNuevoGasto = document.getElementById('btnNuevoGasto');
const btnNuevoIngreso = document.getElementById('btnNuevoIngreso');

const rutas = {
    '/': 'seccionTurnos',
    '/turnos': 'seccionTurnos',
    '/clientas': 'seccionClientas',
    '/empleados': 'seccionEmpleados',
    '/gastos': 'seccionGastos',
    '/ingresos': 'seccionIngresos',
    '/resumenes': 'seccionResumenes',
    '/configuracion': 'seccionConfiguracion',
    '/mis-pagos': 'seccion-mis-pagos'
};

function router() {
    let path = window.location.pathname.replace('/frontend/index.html', '') || '/';
    if (path === '') path = '/';

    let idSeccion = rutas[path] || 'seccionTurnos';
    if (path === '/mis-pagos') idSeccion = 'seccion-mis-pagos';

    const todasLasSecciones = [
        'seccionTurnos', 'seccionClientas', 'seccionEmpleados', 
        'seccionGastos', 'seccionIngresos', 'seccionResumenes', 'seccionConfiguracion',
        'seccion-mis-pagos' 
    ];
    
    todasLasSecciones.forEach(id => {
        const elemento = document.getElementById(id);
        if (elemento) elemento.style.display = 'none';
    });

    const seccionActiva = document.getElementById(idSeccion);
    if (seccionActiva) seccionActiva.style.display = 'block';

    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.remove('active');
        if (item.getAttribute('data-link') === path) {
            item.classList.add('active');
        }
    });

    actualizarCabecera(path);

    if (path === '/mis-pagos') {
        cargarMisPagos();
    }
}

function actualizarCabecera(ruta) {
    const tituloHeader = document.querySelector('.header h1');
    
    document.getElementById('buscadorClientas').style.display = 'none';
    document.getElementById('buscadorEmpleadas').style.display = 'none';
    document.getElementById('btnNuevaClienta').style.display = 'none';
    document.getElementById('btnNuevoTurno').style.display = 'none';
    document.getElementById('btnNuevaEmpleada').style.display = 'none';
    document.getElementById('btnNuevoGasto').style.display = 'none';
    document.getElementById('btnNuevoIngreso').style.display = 'none';

    switch (ruta) {
        case '/':
        case '/turnos':
            if (tituloHeader) tituloHeader.textContent = 'Gestión de Turnos';
            document.getElementById('btnNuevoTurno').style.display = 'block';
            break;
        case '/clientas':
            if (tituloHeader) tituloHeader.textContent = 'Gestión de Clientas';
            document.getElementById('buscadorClientas').style.display = 'block';
            document.getElementById('btnNuevaClienta').style.display = 'block';
            break;
        case '/empleados':
            if (tituloHeader) tituloHeader.textContent = 'Gestión de Profesionales';
            document.getElementById('buscadorEmpleadas').style.display = 'block';
            document.getElementById('btnNuevaEmpleada').style.display = 'block';
            break;
        case '/gastos':
            if (tituloHeader) tituloHeader.textContent = 'Gestión de Gastos';
            document.getElementById('btnNuevoGasto').style.display = 'block';
            break;
        case '/ingresos':
            if (tituloHeader) tituloHeader.textContent = 'Gestión de Ingresos';
            if (typeof vistaIngresosActual === 'undefined' || vistaIngresosActual === 'caja') {
                document.getElementById('btnNuevoIngreso').style.display = 'block';
            }
            break;
        case '/resumenes':
            if (tituloHeader) tituloHeader.textContent = 'Panel de Control';
            break;
        case '/configuracion':
            if (tituloHeader) tituloHeader.textContent = 'Configuración del Sistema';
            break;
        case '/mis-pagos':
            if (tituloHeader) tituloHeader.textContent = 'Mis Pagos y Liquidaciones';
            break;
    }
}

botonesMenu.forEach(boton => {
    boton.addEventListener('click', () => {
        const opcionSeleccionada = boton.textContent.trim();
        const rolActualMenu = obtenerRolSesion();
        if (rolActualMenu === 'Empleada' && ['Clientas', 'Empleados', 'Empleadas', 'Gastos', 'Ingresos'].includes(opcionSeleccionada)) {
            const btnTurnos = Array.from(botonesMenu).find(b => b.textContent.trim() === 'Turnos');
            if (btnTurnos && btnTurnos !== boton) btnTurnos.click();
            return;
        }

        botonesMenu.forEach(b => b.classList.remove('active'));
        boton.classList.add('active');

        if (window.innerWidth <= 768) {
            cerrarMenuMovil();
        }

        seccionTurnos.style.display = 'none';
        seccionClientas.style.display = 'none';
        seccionEmpleados.style.display = 'none';
        seccionGastos.style.display = 'none';
        if(seccionIngresos) seccionIngresos.style.display = 'none';
        if(seccionResumenes) seccionResumenes.style.display = 'none';
        if(seccionConfiguracion) seccionConfiguracion.style.display = 'none';
        
        const seccionMisPagos = document.getElementById('seccion-mis-pagos');
        if(seccionMisPagos) seccionMisPagos.style.display = 'none';

        btnNuevoTurno.style.display = 'none';
        btnNuevaClienta.style.display = 'none';
        btnNuevaEmpleada.style.display = 'none';
        btnNuevoGasto.style.display = 'none';
        buscadorClientas.style.display = 'none';
        if (btnNuevoIngreso) btnNuevoIngreso.style.display = 'none';
        if (buscadorEmpleadas) buscadorEmpleadas.style.display = 'none'; 

        localStorage.setItem('emme_seccion_activa', opcionSeleccionada);

        if (opcionSeleccionada === 'Turnos') {
            seccionTurnos.style.display = 'block';
            tituloHeader.textContent = 'Gestión de Turnos';
            btnNuevoTurno.style.display = 'block'; 

        } else if (opcionSeleccionada === 'Clientas') {
            seccionClientas.style.display = 'block';
            tituloHeader.textContent = 'Gestión de Clientas';
            btnNuevaClienta.style.display = 'block'; 
            buscadorClientas.style.display = 'block'; 
            cargarClientas();

        } else if (opcionSeleccionada === 'Empleados') {
            seccionEmpleados.style.display = 'block';
            tituloHeader.textContent = 'Gestión de Empleados';
            btnNuevaEmpleada.style.display = 'block'; 
            if (buscadorEmpleadas) buscadorEmpleadas.style.display = 'block';
            cargarEmpleadas();

        } else if (opcionSeleccionada === 'Gastos') {
            seccionGastos.style.display = 'block';
            tituloHeader.textContent = 'Gestión de Gastos';
            btnNuevoGasto.style.display = 'block'; 
            cargarGastos(); 
            
        } else if (opcionSeleccionada === 'Ingresos') {
            if(seccionIngresos) seccionIngresos.style.display = 'block';
            tituloHeader.textContent = 'Gestión de Ingresos';
            if (btnNuevoIngreso) {
                btnNuevoIngreso.style.display = (vistaIngresosActual === 'turnos') ? 'none' : 'block';
            }
            cargarIngresos();
            
        } else if (opcionSeleccionada === 'Resúmenes') {
            if(seccionResumenes) seccionResumenes.style.display = 'block';
            tituloHeader.textContent = 'Panel de Control';
            cargarDatosDashboard();
            
        } else if (opcionSeleccionada === 'Configuración') {
            if(seccionConfiguracion) seccionConfiguracion.style.display = 'block';
            const rolActual = obtenerRolSesion();
            if (rolActual === 'Empleada') {
                tituloHeader.textContent = 'Mi Perfil y Seguridad';
                cambiarVistaConfig('perfil');
            } else {
                tituloHeader.textContent = 'Configuración General';
                const btnPerfil = document.getElementById('btnVistaConfigPerfil');
                if (btnPerfil && btnPerfil.classList.contains('active')) {
                    cargarDatosPerfil();
                } else {
                    cargarTablaConfigCategorias();
                }
            }
            
        } else if (opcionSeleccionada === 'Mis Pagos') {
            if(seccionMisPagos) seccionMisPagos.style.display = 'block';
            tituloHeader.textContent = 'Mis Pagos y Liquidaciones';
            cargarMisPagos(); 
        }
    });
});


// ==========================================================================
// 4. MÓDULO DE TURNOS Y AGENDA (Diaria, Semanal y Validaciones)
// ==========================================================================

let listaServiciosGlobal = [];
let empleadasAgendaGlobal = [];
let horariosAgendaGlobal = [];
let filtroAgendaActual = 'Todo';
let horaPreseleccionadaGrilla = '';
let empleadaPreseleccionadaGrilla = '';

const modalTurno = document.getElementById('modalNuevoTurno');
const btnNuevaExpress = document.getElementById('btnNuevaClientaExpress');
const btnCancelarExpress = document.getElementById('btnCancelarExpress');
const grupoSeleccion = document.getElementById('grupoSeleccionClienta');
const grupoExpress = document.getElementById('grupoClientaExpress');
const inputNombreExpress = document.getElementById('nombreExpress');
const inputApellidoExpress = document.getElementById('apellidoExpress');
const inputFechaTurno = document.getElementById('fechaTurnoInput');

if (modalTurno) {
    modalTurno.addEventListener('click', function(e) {
        if(e.target === modalTurno) cerrarModalTurno();
    });
}

if (inputFechaTurno) {
    const hoyObj = new Date();
    const hoy = `${hoyObj.getFullYear()}-${String(hoyObj.getMonth() + 1).padStart(2, '0')}-${String(hoyObj.getDate()).padStart(2, '0')}`;
    inputFechaTurno.setAttribute('min', hoy);
}

const selectHoraTurnoGlobal = document.getElementById('horaTurnoInput');
if (selectHoraTurnoGlobal) {
    selectHoraTurnoGlobal.addEventListener('change', (e) => {
        if (e.target.value) {
            horaPreseleccionadaGrilla = e.target.value;
        }
    });
}

const selectEmpleadaTurnoGlobal = document.getElementById('empleadaTurno');
if (selectEmpleadaTurnoGlobal) {
    selectEmpleadaTurnoGlobal.addEventListener('change', (e) => {
        empleadaPreseleccionadaGrilla = e.target.value || '';
    });
}

if (btnNuevaExpress) {
    btnNuevaExpress.addEventListener('click', () => {
        grupoSeleccion.style.display = 'none';
        grupoExpress.style.display = 'block';
        if (typeof actualizarAvisoDuplicadosExpress === 'function') {
            actualizarAvisoDuplicadosExpress();
        }
    });
}

if (btnCancelarExpress) {
    btnCancelarExpress.addEventListener('click', () => {
        grupoExpress.style.display = 'none';  
        grupoSeleccion.style.display = 'block';
        inputNombreExpress.value = '';
        inputApellidoExpress.value = '';
        if (typeof limpiarAvisoDuplicadosExpress === 'function') {
            limpiarAvisoDuplicadosExpress();
        }
    });
}

function abrirModalTurno() {
    horaPreseleccionadaGrilla = '';
    empleadaPreseleccionadaGrilla = '';

    document.getElementById('modalNuevoTurno').querySelector('h2').textContent = 'Agendar Nuevo Turno';
    const btnGuardarModal = document.querySelector('#modalNuevoTurno .modal-footer .btn-primary');
    if (btnGuardarModal) btnGuardarModal.textContent = 'Agendar';

    document.getElementById('idTurnoAEditarOculto').value = '';
    document.getElementById('btnNuevaClientaExpress').style.display = 'block';
    document.getElementById('selectClientaTurno').disabled = false;
    document.getElementById('selectClientaTurno').value = '';
    document.getElementById('inputBuscarClientaTurno').disabled = false;
    document.getElementById('inputBuscarClientaTurno').value = '';

    if (grupoExpress && grupoSeleccion) {
        grupoExpress.style.display = 'none';
        grupoSeleccion.style.display = 'block';
        if (inputNombreExpress) inputNombreExpress.value = '';
        if (inputApellidoExpress) inputApellidoExpress.value = '';
        if (typeof limpiarAvisoDuplicadosExpress === 'function') limpiarAvisoDuplicadosExpress();
    }

    const btnLimpiar = document.getElementById('btnLimpiarClienta');
    if (btnLimpiar) btnLimpiar.style.display = 'none';
    const dropdown = document.getElementById('dropdownClientas');
    if (dropdown) dropdown.style.display = 'none';
    if (typeof limpiarBannerAlertasNuevoTurno === 'function') limpiarBannerAlertasNuevoTurno();

    const selectArea = document.getElementById('areaTurno');
    const selectServicio = document.getElementById('servicioTurno');
    const selectEmpleada = document.getElementById('empleadaTurno');
    const inputFecha = document.getElementById('fechaTurnoInput');
    const selectHora = document.getElementById('horaTurnoInput');
    const inputSena = document.getElementById('senaTurnoInput');

    if (selectArea) selectArea.value = '';
    if (selectServicio) {
        selectServicio.innerHTML = '<option value="">Primero elija un área...</option>';
        selectServicio.disabled = true;
        selectServicio.style.backgroundColor = '#f8f9fa';
    }
    if (selectEmpleada) {
        selectEmpleada.innerHTML = '<option value="">Primero elija un servicio...</option>';
        selectEmpleada.disabled = true;
        selectEmpleada.style.backgroundColor = '#f8f9fa';
    }
    if (inputFecha) {
        const hoyObj = new Date();
        const hoyStr = `${hoyObj.getFullYear()}-${String(hoyObj.getMonth() + 1).padStart(2, '0')}-${String(hoyObj.getDate()).padStart(2, '0')}`;
        inputFecha.setAttribute('min', hoyStr);
        const fechaAgenda = document.getElementById('fechaAgendaInput')?.value || '';
        inputFecha.value = (fechaAgenda && fechaAgenda >= hoyStr) ? fechaAgenda : hoyStr;
    }
    if (selectHora) {
        selectHora.innerHTML = '<option value="">Elija fecha y profesional...</option>';
        selectHora.disabled = true;
        selectHora.style.backgroundColor = '#f8f9fa';
    }
    if (inputSena) {
        inputSena.disabled = false;
        inputSena.value = '0';
    }

    const checkNotif = document.getElementById('checkNotificarProfesionalTurno');
    const textoCheckNotif = document.getElementById('textoCheckNotificarProfesional');
    if (checkNotif) checkNotif.checked = true;
    if (textoCheckNotif) textoCheckNotif.textContent = 'Avisar a la profesional por WhatsApp';

    const checkNotifClienta = document.getElementById('checkNotificarClientaTurno');
    const textoCheckNotifClienta = document.getElementById('textoCheckNotificarClienta');
    if (checkNotifClienta) checkNotifClienta.checked = true;
    if (textoCheckNotifClienta) textoCheckNotifClienta.textContent = 'Confirmar a la clienta por WhatsApp';

    document.getElementById('modalNuevoTurno').classList.add('active');
}

async function abrirModalTurnoDesdeGrilla({ fecha, hora, idEmpleada = '' } = {}) {
    const rolActual = obtenerRolSesion();
    if (rolActual === 'Empleada') return;

    abrirModalTurno();

    horaPreseleccionadaGrilla = hora || '';
    empleadaPreseleccionadaGrilla = idEmpleada ? String(idEmpleada) : '';

    const inputFecha = document.getElementById('fechaTurnoInput');
    const selectHora = document.getElementById('horaTurnoInput');
    const selectArea = document.getElementById('areaTurno');
    const selectEmpleada = document.getElementById('empleadaTurno');

    if (inputFecha && fecha) {
        inputFecha.value = fecha;
    }

    if (selectHora && hora) {
        selectHora.innerHTML = `<option value="${hora}" selected>${hora}</option>`;
        selectHora.value = hora;
        selectHora.disabled = false;
        selectHora.style.backgroundColor = '#ffffff';
    }

    if (idEmpleada) {
        const emp = (empleadasAgendaGlobal || []).find(e => String(e.Id_Empleada) === String(idEmpleada));
        if (selectEmpleada && emp) {
            const nombreProf = emp.Nombre_Ap || `${emp.Nombre || ''} ${emp.Apellido || ''}`.trim();
            selectEmpleada.innerHTML = `<option value="${emp.Id_Empleada}" selected>${nombreProf}</option>`;
            selectEmpleada.value = String(emp.Id_Empleada);
            selectEmpleada.disabled = false;
            selectEmpleada.style.backgroundColor = '#ffffff';
        }

        // Preseleccionar área si hay filtro activo en la agenda o si la profesional tiene una única área
        if (selectArea) {
            let nombreAreaSugerida = '';
            if (filtroAgendaActual && filtroAgendaActual !== 'Todo') {
                nombreAreaSugerida = filtroAgendaActual.trim().toLowerCase();
            } else if (emp && emp.Areas) {
                const listaAreasEmp = emp.Areas.split(',').map(a => a.trim()).filter(Boolean);
                if (listaAreasEmp.length === 1) {
                    nombreAreaSugerida = listaAreasEmp[0].toLowerCase();
                }
            }

            if (nombreAreaSugerida) {
                const opcionArea = Array.from(selectArea.options).find(
                    opt => opt.textContent.trim().toLowerCase() === nombreAreaSugerida
                );
                if (opcionArea) {
                    selectArea.value = opcionArea.value;
                    filtrarServiciosPorAreaEnModal(true);
                }
            }
        }

        await cargarHorariosDisponibles();
    }
}

function cerrarModalTurno() {
    if (modalTurno) modalTurno.classList.remove('active');
    const dropdown = document.getElementById('dropdownClientas');
    if (dropdown) dropdown.style.display = 'none';
}

async function abrirEdicionTurno() {
    const idTurno = document.getElementById('idTurnoCobroOculto').value;
    if (!idTurno) return;

    try {
        const respuesta = await fetch(`/api/turnos/${idTurno}`);
        if (!respuesta.ok) throw new Error("No se pudo traer el turno");
        const turno = await respuesta.json();

        cerrarModalDetalleTurno();
        
        document.getElementById('modalNuevoTurno').querySelector('h2').textContent = 'Editar Turno';
        const btnGuardarModal = document.querySelector('#modalNuevoTurno .modal-footer .btn-primary');
        if (btnGuardarModal) btnGuardarModal.textContent = 'Guardar cambios';
        document.getElementById('idTurnoAEditarOculto').value = turno.Id_Turno;

        if (grupoExpress && grupoSeleccion) {
            grupoExpress.style.display = 'none';
            grupoSeleccion.style.display = 'block';
            if (inputNombreExpress) inputNombreExpress.value = '';
            if (inputApellidoExpress) inputApellidoExpress.value = '';
        }

        document.getElementById('selectClientaTurno').value = turno.Id_Clienta;
        document.getElementById('inputBuscarClientaTurno').value = turno.NombreClienta;
        document.getElementById('inputBuscarClientaTurno').disabled = true;
        
        const btnLimpiar = document.getElementById('btnLimpiarClienta');
        if (btnLimpiar) btnLimpiar.style.display = 'none';
        const dropdown = document.getElementById('dropdownClientas');
        if (dropdown) dropdown.style.display = 'none';

        document.getElementById('btnNuevaClientaExpress').style.display = 'none';
        document.getElementById('senaTurnoInput').disabled = true;

        const fechaObj = new Date(turno.Fecha_Hora);
        const horaTurnoStr = `${String(fechaObj.getHours()).padStart(2, '0')}:${String(fechaObj.getMinutes()).padStart(2, '0')}`;
        horaPreseleccionadaGrilla = horaTurnoStr;
        empleadaPreseleccionadaGrilla = String(turno.Id_Empleada);

        const inputFechaEdicion = document.getElementById('fechaTurnoInput');
        if (inputFechaEdicion) {
            inputFechaEdicion.removeAttribute('min');
            inputFechaEdicion.value = formatoFechaSQL(fechaObj);
        }

        document.getElementById('areaTurno').value = turno.Id_Area;
        filtrarServiciosPorAreaEnModal(true); 
        
        document.getElementById('servicioTurno').value = turno.Id_Servicio;
        await filtrarProfesionalesPorServicio(); 
        
        document.getElementById('empleadaTurno').value = turno.Id_Empleada;
        await cargarHorariosDisponibles();

        const checkNotif = document.getElementById('checkNotificarProfesionalTurno');
        const textoCheckNotif = document.getElementById('textoCheckNotificarProfesional');
        if (checkNotif) checkNotif.checked = true;
        if (textoCheckNotif) textoCheckNotif.textContent = 'Avisar el cambio a la profesional por WhatsApp';

        const checkNotifClienta = document.getElementById('checkNotificarClientaTurno');
        const textoCheckNotifClienta = document.getElementById('textoCheckNotificarClienta');
        if (checkNotifClienta) checkNotifClienta.checked = true;
        if (textoCheckNotifClienta) textoCheckNotifClienta.textContent = 'Avisar a la clienta por WhatsApp (si cambia día/hora)';

        document.getElementById('modalNuevoTurno').classList.add('active');
    } catch (error) {
        console.error(error);
        mostrarNotificacion("Error al abrir la edición", "error");
    }
}

async function cargarServicios() {
    try {
        const respuesta = await fetch('/api/servicios');
        listaServiciosGlobal = await respuesta.json(); 
        await cargarAreasEnModalTurno();
    } catch (error) {
        console.error("Error conectando con la API de servicios:", error);
    }
}

async function cargarAreasEnModalTurno() {
    try {
        const respuesta = await fetch('/api/areas');
        const areas = await respuesta.json();
        
        const selectArea = document.getElementById('areaTurno');
        if (selectArea) {
            selectArea.innerHTML = '<option value="">Seleccione un área...</option>';
            areas.forEach(area => {
                const opcion = document.createElement('option');
                opcion.value = area.Id_Area;
                opcion.textContent = area.Nombre || area.Nombre_Area || area.Area || area.Descripcion || "Área sin nombre"; 
                selectArea.appendChild(opcion);
            });
        }
    } catch (error) {
        console.error("Error cargando áreas:", error);
    }
}

function filtrarServiciosPorAreaEnModal(preservarEmpleada = false) {
    const selectAreaEl = document.getElementById('areaTurno');
    const idAreaSeleccionada = selectAreaEl.value;
    const textoAreaSeleccionada = selectAreaEl.selectedIndex >= 0
        ? selectAreaEl.options[selectAreaEl.selectedIndex].textContent.trim().toLowerCase()
        : '';
    const selectServicio = document.getElementById('servicioTurno');
    const selectEmpleada = document.getElementById('empleadaTurno');
    
    selectServicio.innerHTML = '<option value="">Seleccione un servicio...</option>';

    const empPreseleccionada = empleadaPreseleccionadaGrilla
        ? (empleadasAgendaGlobal || []).find(e => String(e.Id_Empleada) === String(empleadaPreseleccionadaGrilla))
        : null;

    let empCompatibleConArea = Boolean(empPreseleccionada);
    if (empPreseleccionada && idAreaSeleccionada && textoAreaSeleccionada && !preservarEmpleada) {
        const areasEmp = (empPreseleccionada.Areas || '').split(',').map(a => a.trim().toLowerCase()).filter(Boolean);
        empCompatibleConArea = areasEmp.includes(textoAreaSeleccionada);
        if (!empCompatibleConArea) {
            empleadaPreseleccionadaGrilla = '';
        }
    }

    if ((preservarEmpleada || empleadaPreseleccionadaGrilla) && empPreseleccionada && empCompatibleConArea) {
        const nombreProf = empPreseleccionada.Nombre_Ap || `${empPreseleccionada.Nombre || ''} ${empPreseleccionada.Apellido || ''}`.trim();
        selectEmpleada.innerHTML = `<option value="${empPreseleccionada.Id_Empleada}" selected>${nombreProf}</option>`;
        selectEmpleada.value = String(empPreseleccionada.Id_Empleada);
        selectEmpleada.disabled = false;
        selectEmpleada.style.backgroundColor = '#ffffff';
    } else {
        selectEmpleada.innerHTML = '<option value="">Primero elija un servicio...</option>';
        selectEmpleada.value = '';
        selectEmpleada.disabled = true;
        selectEmpleada.style.backgroundColor = '#f8f9fa';
        cargarHorariosDisponibles();
    }

    if (!idAreaSeleccionada) {
        selectServicio.disabled = true;
        selectServicio.style.backgroundColor = '#f8f9fa';
        return;
    }

    const serviciosFiltrados = listaServiciosGlobal.filter(s => s.Id_Area == idAreaSeleccionada);

    serviciosFiltrados.forEach(servicio => {
        const opcion = document.createElement('option');
        opcion.value = servicio.Id_Servicio;
        opcion.textContent = servicio.Nombre;
        selectServicio.appendChild(opcion);
    });

    selectServicio.disabled = false;
    selectServicio.style.backgroundColor = 'white';
}

async function filtrarProfesionalesPorServicio() {
    const idServicio = document.getElementById('servicioTurno').value;
    const selectEmpleada = document.getElementById('empleadaTurno');
    const empleadaActual = selectEmpleada.value || empleadaPreseleccionadaGrilla;
    
    if (!idServicio) {
        selectEmpleada.innerHTML = '<option value="">Elegí el servicio primero...</option>';
        selectEmpleada.value = '';
        selectEmpleada.disabled = true;
        selectEmpleada.style.backgroundColor = "#f8f9fa";
        await cargarHorariosDisponibles();
        return;
    }

    try {
        const respuesta = await fetch(`/api/empleadas/servicio/${idServicio}`);
        const empleadasHabilitadas = await respuesta.json();
        
        selectEmpleada.innerHTML = '<option value="">Seleccioná a la profesional...</option>';
        
        if (empleadasHabilitadas.length === 0) {
            selectEmpleada.innerHTML = '<option value="">Ninguna profesional habilitada</option>';
            selectEmpleada.value = '';
            selectEmpleada.disabled = true;
            selectEmpleada.style.backgroundColor = "#f8f9fa";
            empleadaPreseleccionadaGrilla = '';
            await cargarHorariosDisponibles();
            return;
        }

        empleadasHabilitadas.forEach(emp => {
            const opcion = document.createElement('option');
            opcion.value = emp.Id_Empleada;
            opcion.textContent = `${emp.Nombre || ''} ${emp.Apellido || ''}`.trim();
            selectEmpleada.appendChild(opcion);
        });
        
        selectEmpleada.disabled = false;
        selectEmpleada.style.backgroundColor = "#ffffff";

        if (empleadaActual && empleadasHabilitadas.some(e => String(e.Id_Empleada) === String(empleadaActual))) {
            selectEmpleada.value = String(empleadaActual);
            await cargarHorariosDisponibles();
        } else if (empleadasHabilitadas.length === 1) {
            selectEmpleada.value = String(empleadasHabilitadas[0].Id_Empleada);
            empleadaPreseleccionadaGrilla = String(empleadasHabilitadas[0].Id_Empleada);
            await cargarHorariosDisponibles();
        } else {
            selectEmpleada.value = '';
            empleadaPreseleccionadaGrilla = '';
            await cargarHorariosDisponibles();
        }
        
    } catch (error) {
        console.error("Error al buscar profesionales:", error);
    }
}

let guardandoTurnoEnCurso = false;

async function guardarTurno() {
    if (guardandoTurnoEnCurso) return;

    const idAEditar = document.getElementById('idTurnoAEditarOculto').value;
    let idClientaFinal;
    const grupoExpress = document.getElementById('grupoClientaExpress');

    const idServicio = document.getElementById('servicioTurno').value;
    const idEmpleada = document.getElementById('empleadaTurno').value;
    const fecha = document.getElementById('fechaTurnoInput').value;
    const hora = document.getElementById('horaTurnoInput').value;

    const usaExpress = !idAEditar && grupoExpress && grupoExpress.style.display === 'block';
    if (usaExpress) {
        const inputNombreExpress = document.getElementById('nombreExpress');
        const inputApellidoExpress = document.getElementById('apellidoExpress');
        
        const nombreExp = inputNombreExpress ? formatearNombrePropio(inputNombreExpress.value) : '';
        const apellidoExp = inputApellidoExpress ? formatearNombrePropio(inputApellidoExpress.value) : '';
        if (inputNombreExpress) inputNombreExpress.value = nombreExp;
        if (inputApellidoExpress) inputApellidoExpress.value = apellidoExp;
        
        if (!nombreExp || !apellidoExp) {
            mostrarNotificacion("Por favor, completá nombre y apellido de la nueva clienta.", "warning");
            return; 
        }
    } else {
        const selectClienta = document.getElementById('selectClientaTurno');
        idClientaFinal = selectClienta ? selectClienta.value : null;
        if (!idClientaFinal) {
            mostrarNotificacion("Por favor, seleccioná una clienta de la lista.", "warning");
            return;
        }
    }

    if (!idEmpleada || !idServicio || !fecha || !hora) {
        mostrarNotificacion("¡Por favor completá todos los campos para agendar el turno!", "warning");
        return;
    }

    const inputSenaTurno = document.getElementById('senaTurnoInput');
    const montoSena = inputSenaTurno && inputSenaTurno.value ? parseFloat(inputSenaTurno.value) : 0;
    if (!idAEditar && (isNaN(montoSena) || montoSena < 0)) {
        mostrarNotificacion("El monto de la seña no puede ser negativo.", "warning");
        return;
    }

    guardandoTurnoEnCurso = true;
    const btnGuardarModal = document.querySelector('#modalNuevoTurno .modal-footer .btn-primary');
    if (btnGuardarModal) btnGuardarModal.disabled = true;

    try {
        try {
            const resHorarios = await fetch('/api/horarios');
            const horariosVal = await resHorarios.json();
            
            const idDia = obtenerIdDiaSemana(fecha);
            const horarioDiaElegido = horariosVal.find(h => h.Id_Horario === idDia);

            if (!horarioDiaElegido || !horarioDiaElegido.Laborable) {
                mostrarNotificacion("El local se encuentra cerrado el día seleccionado.", "warning");
                return; 
            }

            const ap1 = limpiarHoraSQL(horarioDiaElegido.Hora_Apertura_1);
            const ci1 = limpiarHoraSQL(horarioDiaElegido.Hora_Cierre_1);
            const ap2 = limpiarHoraSQL(horarioDiaElegido.Hora_Apertura_2);
            const ci2 = limpiarHoraSQL(horarioDiaElegido.Hora_Cierre_2);

            const [hTurno, mTurno] = hora.split(':').map(Number);
            const minTurno = hTurno * 60 + mTurno;

            let enTurno1 = false;
            let enTurno2 = false;

            if (ap1 && ci1) {
                const minAp1 = parseInt(ap1.split(':')[0]) * 60 + parseInt(ap1.split(':')[1]);
                const minCi1 = parseInt(ci1.split(':')[0]) * 60 + parseInt(ci1.split(':')[1]);
                if (minTurno >= minAp1 && minTurno < minCi1) enTurno1 = true;
            }

            if (ap2 && ci2) {
                const minAp2 = parseInt(ap2.split(':')[0]) * 60 + parseInt(ap2.split(':')[1]);
                const minCi2 = parseInt(ci2.split(':')[0]) * 60 + parseInt(ci2.split(':')[1]);
                if (minTurno >= minAp2 && minTurno < minCi2) enTurno2 = true;
            }

            if (!enTurno1 && !enTurno2) {
                mostrarNotificacion("El horario seleccionado está fuera de la franja de atención de este día.", "warning");
                return; 
            }
        } catch (err) {
            console.error("Error al validar horarios dinámicos:", err);
        }

        if (usaExpress) {
            const nombreExp = formatearNombrePropio(document.getElementById('nombreExpress')?.value || '');
            const apellidoExp = formatearNombrePropio(document.getElementById('apellidoExpress')?.value || '');
            try {
                const respuestaClienta = await fetch('/api/clientas', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ Nombre: nombreExp, Apellido: apellidoExp, Telefono: "", Email: "" })
                });

                if (respuestaClienta.ok) {
                    const dataClienta = await respuestaClienta.json();
                    idClientaFinal = dataClienta.id || dataClienta.Id_Clienta; 
                } else {
                    mostrarNotificacion("Hubo un error al registrar la clienta nueva.", "error");
                    return;
                }
            } catch (error) {
                console.error("Error creando clienta:", error);
                mostrarNotificacion("No se pudo conectar con el servidor.", "error");
                return;
            }
        }

        const fechaHoraCompleta = `${fecha}T${hora}:00`;
        const checkNotif = document.getElementById('checkNotificarProfesionalTurno');
        const notificarWhatsApp = checkNotif ? Boolean(checkNotif.checked) : true;
        const checkNotifClienta = document.getElementById('checkNotificarClientaTurno');
        const notificarClientaWhatsApp = checkNotifClienta ? Boolean(checkNotifClienta.checked) : true;
        
        const datosFinales = idAEditar ? {
            Id_Servicio: parseInt(idServicio),
            Id_Empleada: parseInt(idEmpleada),
            Fecha_Hora: fechaHoraCompleta,
            notificarWhatsApp,
            notificarClientaWhatsApp
        } : {
            Id_Clienta: parseInt(idClientaFinal), 
            Id_Empleada: parseInt(idEmpleada),
            Id_Servicio: parseInt(idServicio),
            Fecha_Hora: fechaHoraCompleta,
            Sena_Monto: montoSena,
            notificarWhatsApp,
            notificarClientaWhatsApp
        };

        const url = idAEditar ? `/api/turnos/${idAEditar}` : '/api/turnos';
        const metodo = idAEditar ? 'PUT' : 'POST';

        try {
            const respuesta = await fetch(url, {
                method: metodo,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(datosFinales)
            });

            if (respuesta.ok) {
                mostrarNotificacion(idAEditar ? "Turno modificado con éxito." : "Turno agendado con éxito.", "success");
                cerrarModalTurno();
                const inputFechaAgenda = document.getElementById('fechaAgendaInput');
                if (inputFechaAgenda && fecha) {
                    inputFechaAgenda.value = fecha;
                }
                await cargarClientas();
                await actualizarAgendaActiva();
                if (!idAEditar && montoSena > 0) {
                    cargarDatosDashboard();
                }
            } else {
                const mensajeError = await respuesta.text();
                mostrarNotificacion(`Error: ${mensajeError}`, "error");
            }
        } catch (error) {
            console.error("Error enviando el turno:", error);
            mostrarNotificacion("No se pudo conectar con el servidor.", "error");
        }
    } finally {
        guardandoTurnoEnCurso = false;
        if (btnGuardarModal) btnGuardarModal.disabled = false;
    }
}

function agendarTurnoRapido(idClienta, nombre, apellido) {
    abrirModalTurno();

    const grupoSeleccion = document.getElementById('grupoSeleccionClienta');
    const grupoExpress = document.getElementById('grupoClientaExpress');
    
    if (grupoSeleccion && grupoExpress) {
        grupoExpress.style.display = 'none';
        grupoSeleccion.style.display = 'block';
    }

    const inputOculto = document.getElementById('selectClientaTurno');
    const inputBuscar = document.getElementById('inputBuscarClientaTurno');
    const btnLimpiar = document.getElementById('btnLimpiarClienta');
    if (inputOculto && inputBuscar) {
        inputOculto.value = idClienta;
        inputBuscar.value = (nombre + (apellido ? ' ' + apellido : '')).trim();
        if (btnLimpiar) btnLimpiar.style.display = 'flex';
        if (typeof cargarAlertasClientaEnNuevoTurno === 'function') {
            cargarAlertasClientaEnNuevoTurno(idClienta);
        }
    }
}

async function cargarBotonesAreasAgenda() {
    try {
        const respuesta = await fetch('/api/areas');
        const areas = await respuesta.json();
        const selectFiltro = document.getElementById('selectFiltroArea');
        
        if (!selectFiltro) return;

        const valorActual = selectFiltro.value || 'Todo';
        selectFiltro.innerHTML = '<option value="Todo">Todo</option>';

        areas.forEach(area => {
            const nombreArea = area.Nombre || area.Nombre_Area || area.Area || "Área sin nombre";
            const opcion = document.createElement('option');
            opcion.value = nombreArea;
            opcion.textContent = nombreArea;
            selectFiltro.appendChild(opcion);
        });

        if (areas.some(a => (a.Nombre || a.Nombre_Area || a.Area) === valorActual) || valorActual === 'Todo') {
            selectFiltro.value = valorActual;
        } else {
            selectFiltro.value = 'Todo';
        }
    } catch (error) {
        console.error("Error cargando el desplegable de áreas:", error);
    }
}

function obtenerIdDiaSemana(fechaStr) {
    const [y, m, d] = fechaStr.split('-');
    const fecha = new Date(y, m - 1, d);
    let diaJS = fecha.getDay(); 
    return diaJS === 0 ? 7 : diaJS; 
}

function generarBloques(apertura, cierre) {
    if (!apertura || !cierre) return [];
    let bloques = [];
    let [hAp, mAp] = apertura.split(':').map(Number);
    let [hCi, mCi] = cierre.split(':').map(Number);
    
    let minActual = hAp * 60 + mAp;
    let minCierre = hCi * 60 + mCi;

    while (minActual < minCierre) {
        let h = Math.floor(minActual / 60).toString().padStart(2, '0');
        let m = (minActual % 60).toString().padStart(2, '0');
        bloques.push(`${h}:${m}`);
        minActual += 30; 
    }
    return bloques;
}

async function inicializarAgendaDiaria() {
    try {
        await cargarBotonesAreasAgenda();
        const resEmp = await fetch('/api/empleadas');
        empleadasAgendaGlobal = await resEmp.json();

        const resHor = await fetch('/api/horarios');
        horariosAgendaGlobal = await resHor.json();

        const agendaHeader = document.getElementById('agendaHeader');
        if (agendaHeader) {
            agendaHeader.innerHTML = '<div class="hora-col">Hora</div>';
            empleadasAgendaGlobal.forEach(emp => {
                agendaHeader.innerHTML += `<div class="col-emp-${emp.Id_Empleada}" data-areas="${emp.Areas || ''}" style="font-weight: 600; color: #333;">${emp.Nombre_Ap}</div>`;
            });
        }

        await actualizarGrillaDiaria();
    } catch (error) {
        console.error("Error al cargar la agenda diaria:", error);
    }
}

function enfocarHoraActual() {
    const ahora = new Date();
    let hora = ahora.getHours();
    let minutos = ahora.getMinutes();

    const minStr = minutos < 30 ? '00' : '30';
    const horaStr = `${String(hora).padStart(2, '0')}:${minStr}`;

    const vistaDiaria = document.getElementById('vistaDiaria');
    if (vistaDiaria && vistaDiaria.style.display !== 'none') {
        const contenedorDiario = document.querySelector('#vistaDiaria .agenda-container');
        if (contenedorDiario) contenedorDiario.scrollLeft = 0;
        const filasDiarias = document.querySelectorAll('#agendaBody .agenda-row');
        filasDiarias.forEach(f => f.classList.remove('fila-hora-actual'));
        
        for (let fila of filasDiarias) {
            const colHora = fila.querySelector('.hora-col');
            if (colHora && colHora.textContent.trim() === horaStr) {
                fila.classList.add('fila-hora-actual');
                if (contenedorDiario) {
                    contenedorDiario.scrollTo({ top: Math.max(0, fila.offsetTop - 50), left: 0, behavior: 'smooth' });
                }
                break;
            }
        }
    }

    const vistaSemanal = document.getElementById('vistaSemanal');
    if (vistaSemanal && vistaSemanal.style.display !== 'none') {
        const contenedorSemanal = document.querySelector('#vistaSemanal .agenda-container');
        if (contenedorSemanal && window.innerWidth > 768) contenedorSemanal.scrollLeft = 0;
        const filasSemanales = document.querySelectorAll('#agendaSemanalBody > div');
        filasSemanales.forEach(f => f.classList.remove('fila-hora-actual'));
        
        for (let fila of filasSemanales) {
            const colHora = fila.querySelector('.hora-col');
            if (colHora && colHora.textContent.trim() === horaStr) {
                fila.classList.add('fila-hora-actual');
                if (contenedorSemanal) {
                    contenedorSemanal.scrollTo({ top: Math.max(0, fila.offsetTop - 50), left: 0, behavior: 'smooth' });
                }
                break;
            }
        }
    }
}

const ALTO_BLOQUE_AGENDA_PX = 42;
let turnosActivosDiaActual = [];

function actualizarDesglosePendientesYCobrados(listaTurnos = []) {
    const pendientesEl = document.getElementById('totalTurnosPendientesAgenda');
    const cobradosEl = document.getElementById('totalTurnosCobradosAgenda');
    const arr = Array.isArray(listaTurnos) ? listaTurnos : [];
    const cobrados = arr.filter(t => t.Estado === 'Pagado').length;
    const pendientes = arr.length - cobrados;

    if (pendientesEl) pendientesEl.textContent = pendientes.toLocaleString('es-AR');
    if (cobradosEl) cobradosEl.textContent = cobrados.toLocaleString('es-AR');
}

function actualizarContadorAgendaDiaria() {
    const labelPrincipal = document.getElementById('labelPrincipalTurnosAgenda');
    const totalEl = document.getElementById('totalTurnosDiaAgenda');
    const secContenedor = document.getElementById('contadorTurnosSecundarioAgenda');
    const secLabel = document.getElementById('labelTurnosSecundarioAgenda');
    const secNumero = document.getElementById('numeroTurnosSecundarioAgenda');

    if (labelPrincipal) labelPrincipal.textContent = 'Turnos del día:';

    const lista = Array.isArray(turnosActivosDiaActual) ? turnosActivosDiaActual : [];
    if (totalEl) {
        totalEl.textContent = lista.length.toLocaleString('es-AR');
    }
    actualizarDesglosePendientesYCobrados(lista);

    if (!secContenedor) return;

    if (filtroAgendaActual && filtroAgendaActual !== 'Todo') {
        const areaBuscada = filtroAgendaActual.toLowerCase();
        const idsVisibles = new Set(
            (empleadasAgendaGlobal || [])
                .filter(emp => ((emp.Areas || '').toLowerCase()).includes(areaBuscada))
                .map(emp => String(emp.Id_Empleada))
        );
        const visibles = lista.filter(t => idsVisibles.has(String(t.Id_Empleada))).length;
        if (secLabel) secLabel.textContent = 'En pantalla:';
        if (secNumero) secNumero.textContent = visibles.toLocaleString('es-AR');
        secContenedor.style.display = 'inline-flex';
    } else {
        secContenedor.style.display = 'none';
    }
}

function actualizarContadorAgendaSemanal(turnosSemana = []) {
    const labelPrincipal = document.getElementById('labelPrincipalTurnosAgenda');
    const totalEl = document.getElementById('totalTurnosDiaAgenda');
    const secContenedor = document.getElementById('contadorTurnosSecundarioAgenda');

    if (labelPrincipal) labelPrincipal.textContent = 'En la semana:';

    const listaSemana = Array.isArray(turnosSemana) ? turnosSemana : [];
    if (totalEl) {
        totalEl.textContent = listaSemana.length.toLocaleString('es-AR');
    }
    actualizarDesglosePendientesYCobrados(listaSemana);

    if (secContenedor) {
        secContenedor.style.display = 'none';
    }
}

function escaparTextoTarjetaTurno(texto) {
    return String(texto || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function dividirTextoEnDosFilas(texto) {
    const limpio = String(texto || '').trim();
    if (!limpio) return '';
    const palabras = limpio.split(/\s+/).filter(Boolean);
    if (palabras.length <= 1) {
        return escaparTextoTarjetaTurno(limpio);
    }

    let mejorCorte = 1;
    let menorDiferencia = Infinity;
    for (let i = 1; i < palabras.length; i++) {
        const izq = palabras.slice(0, i).join(' ');
        const der = palabras.slice(i).join(' ');
        const diff = Math.abs(izq.length - der.length);
        if (diff < menorDiferencia) {
            menorDiferencia = diff;
            mejorCorte = i;
        }
    }

    const fila1 = escaparTextoTarjetaTurno(palabras.slice(0, mejorCorte).join(' '));
    const fila2 = escaparTextoTarjetaTurno(palabras.slice(mejorCorte).join(' '));
    return `${fila1}<br>${fila2}`;
}

function construirContenidoTarjetaTurno(turno, esCorto = false) {
    let badgeColorBg = '#ffeeba';
    let badgeColorText = '#856404';
    let textoEstado = turno.Estado || 'Pendiente';

    if (textoEstado === 'Pagado') {
        badgeColorBg = '#d4edda';
        badgeColorText = '#155724';
    } else if (textoEstado === 'En progreso') {
        badgeColorBg = '#cce5ff';
        badgeColorText = '#004085';
    } else if (textoEstado === 'Cancelado') {
        badgeColorBg = '#f8d7da';
        badgeColorText = '#721c24';
    }

    const nombreClienta = turno.Nombre_Clienta || 'Clienta';
    const nombreServicio = turno.Nombre_Servicio || 'Servicio';
    const estadoSeguro = escaparTextoTarjetaTurno(textoEstado);

    if (esCorto) {
        return `
            <div style="display: flex; align-items: center; justify-content: center; gap: 4px; width: 100%; overflow: hidden;">
                <span class="turno-titulo" style="font-size: 11px; flex: 0 1 auto;">${escaparTextoTarjetaTurno(nombreClienta)}</span>
                <span style="flex-shrink: 0; font-size: 8.5px; font-weight: 700; background: ${badgeColorBg}; color: ${badgeColorText}; padding: 1px 5px; border-radius: 8px; border: 1px solid ${badgeColorText}40; line-height: 1.2;">${estadoSeguro}</span>
            </div>
            <div class="turno-detalle" style="font-size: 10px; margin-top: 0;">${escaparTextoTarjetaTurno(nombreServicio)}</div>
        `;
    }

    return `
        <div class="turno-titulo">${dividirTextoEnDosFilas(nombreClienta)}</div>
        <div class="turno-detalle">${dividirTextoEnDosFilas(nombreServicio)}</div>
        <div style="margin-top: 3px;">
            <span style="display: inline-block; font-size: 9px; font-weight: 700; background: ${badgeColorBg}; color: ${badgeColorText}; padding: 1.5px 7px; border-radius: 10px; border: 1px solid ${badgeColorText}40; letter-spacing: 0.2px; line-height: 1.15;">
                ${estadoSeguro}
            </span>
        </div>
    `;
}

async function actualizarGrillaDiaria() {
    const inputFecha = document.getElementById('fechaAgendaInput');
    if (!inputFecha || !inputFecha.value) return;

    const idDia = obtenerIdDiaSemana(inputFecha.value);
    const horarioHoy = horariosAgendaGlobal.find(h => h.Id_Horario === idDia);

    const agendaBody = document.getElementById('agendaBody');
    if (!agendaBody) return;
    agendaBody.innerHTML = ''; 

    if (!horarioHoy || !horarioHoy.Laborable) {
        turnosActivosDiaActual = [];
        actualizarContadorAgendaDiaria();
        agendaBody.innerHTML = `
            <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 60px; color: #dc3545; background: #fff8f8; border-radius: 8px; width: 100%; border: 1px dashed #f5c6cb;">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom: 12px;"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                <span style="font-size: 16px; font-weight: 600; letter-spacing: 0.5px;">LOCAL CERRADO ESTE DÍA</span>
            </div>
        `;
        return;
    }

    let ap1 = limpiarHoraSQL(horarioHoy.Hora_Apertura_1);
    let ci1 = limpiarHoraSQL(horarioHoy.Hora_Cierre_1);
    let ap2 = limpiarHoraSQL(horarioHoy.Hora_Apertura_2);
    let ci2 = limpiarHoraSQL(horarioHoy.Hora_Cierre_2);

    let bloques = [
        ...generarBloques(ap1, ci1),
        ...generarBloques(ap2, ci2)
    ];

    let ultimoMinuto = -1;

    bloques.forEach(horaStr => {
        let [h, m] = horaStr.split(':').map(Number);
        let minActual = h * 60 + m;

        if (ultimoMinuto !== -1 && (minActual - ultimoMinuto) > 30) {
            let divSiesta = document.createElement('div');
            divSiesta.style.padding = '8px 12px';
            divSiesta.style.backgroundColor = '#fcfcfc';
            divSiesta.style.textAlign = 'center';
            divSiesta.style.color = '#aaa';
            divSiesta.style.fontSize = '11.5px';
            divSiesta.style.fontStyle = 'italic';
            divSiesta.style.borderBottom = '1px solid #eee';
            divSiesta.style.width = '100%';
            divSiesta.style.display = 'block'; 
            divSiesta.innerHTML = `
                <div style="display: flex; align-items: center; justify-content: center; gap: 6px;">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                    <span>Horario de corte / Descanso</span>
                </div>
            `;
            agendaBody.appendChild(divSiesta);
        }
        ultimoMinuto = minActual;

        let fila = document.createElement('div');
        fila.className = m === 0 ? 'agenda-row hora-en-punto' : 'agenda-row';
        
        let htmlFila = `<div class="hora-col">${horaStr}</div>`;
        
        empleadasAgendaGlobal.forEach(emp => {
            htmlFila += `<div class="agenda-celda col-emp-${emp.Id_Empleada}" data-hora="${horaStr}" data-id-empleada="${emp.Id_Empleada}" title="Click para agendar turno a las ${horaStr} hs"></div>`;
        });
        
        fila.innerHTML = htmlFila;

        fila.querySelectorAll('.agenda-celda').forEach(celda => {
            celda.addEventListener('click', (e) => {
                if (obtenerRolSesion() === 'Empleada') return;
                if (e.target.closest('.turno-card') || celda.dataset.ocupado === 'true') return;
                abrirModalTurnoDesdeGrilla({
                    fecha: inputFecha.value,
                    hora: celda.dataset.hora,
                    idEmpleada: celda.dataset.idEmpleada
                });
            });
        });

        agendaBody.appendChild(fila);
    });

    await cargarTurnosAgenda();
    filtrarAgendaPorArea(filtroAgendaActual);

    const contenedorDiario = document.querySelector('#vistaDiaria .agenda-container');
    if (contenedorDiario) contenedorDiario.scrollLeft = 0;

    const hoyObj = new Date();
    const fechaHoy = `${hoyObj.getFullYear()}-${String(hoyObj.getMonth() + 1).padStart(2, '0')}-${String(hoyObj.getDate()).padStart(2, '0')}`;
    if (inputFecha.value === fechaHoy) {
        setTimeout(enfocarHoraActual, 100); 
    }
}

function filtrarAgendaPorArea(areaSeleccionada) {
    filtroAgendaActual = areaSeleccionada || 'Todo';

    const selectFiltro = document.getElementById('selectFiltroArea');
    if (selectFiltro && selectFiltro.value !== filtroAgendaActual) {
        selectFiltro.value = filtroAgendaActual;
    }

    if (typeof empleadasAgendaGlobal !== 'undefined') {
        empleadasAgendaGlobal.forEach(emp => {
            const areasDeLaEmpleada = (emp.Areas || '').toLowerCase();
            const areaBuscada = filtroAgendaActual.toLowerCase();
            
            const debeMostrar = (filtroAgendaActual === 'Todo' || areasDeLaEmpleada.includes(areaBuscada));

            const celdas = document.querySelectorAll(`.col-emp-${emp.Id_Empleada}`);
            
            celdas.forEach(celda => {
                celda.style.display = debeMostrar ? '' : 'none';
            });
        });
    }

    const vistaDiaria = document.getElementById('vistaDiaria');
    if (!vistaDiaria || vistaDiaria.style.display !== 'none') {
        actualizarContadorAgendaDiaria();
    }
}

function inicializarFechaAgenda() {
    const inputFecha = document.getElementById('fechaAgendaInput');
    if (inputFecha && !inputFecha.value) {
        const hoy = new Date();
        const yyyy = hoy.getFullYear();
        const mm = String(hoy.getMonth() + 1).padStart(2, '0');
        const dd = String(hoy.getDate()).padStart(2, '0');
        
        inputFecha.value = `${yyyy}-${mm}-${dd}`;
    }
}

async function actualizarAgendaActiva() {
    const vistaSemanal = document.getElementById('vistaSemanal');
    const esSemanal = vistaSemanal && vistaSemanal.style.display !== 'none';
    if (esSemanal) {
        await inicializarAgendaSemanal();
        await cargarTurnosSemana();
        setTimeout(enfocarHoraActual, 100);
    } else {
        await actualizarGrillaDiaria();
        setTimeout(enfocarHoraActual, 100);
    }
}

let controlesAgendaRegistrados = false;
function inicializarControlesAgenda() {
    if (controlesAgendaRegistrados) return;
    const inputFecha = document.getElementById('fechaAgendaInput');
    const btnAnterior = document.getElementById('btnDiaAnterior');
    const btnSiguiente = document.getElementById('btnDiaSiguiente');

    if (inputFecha) {
        inputFecha.addEventListener('change', () => {
            actualizarAgendaActiva();
        });
    }

    if (btnAnterior) {
        btnAnterior.addEventListener('click', () => {
            if (!inputFecha || !inputFecha.value) return;
            const vistaSemanal = document.getElementById('vistaSemanal');
            const esSemanal = vistaSemanal && vistaSemanal.style.display !== 'none';
            const saltoDias = esSemanal ? 7 : 1;

            const [y, m, d] = inputFecha.value.split('-').map(Number);
            const fechaActual = new Date(y, m - 1, d);
            fechaActual.setDate(fechaActual.getDate() - saltoDias);
            const yyyy = fechaActual.getFullYear();
            const mm = String(fechaActual.getMonth() + 1).padStart(2, '0');
            const dd = String(fechaActual.getDate()).padStart(2, '0');
            inputFecha.value = `${yyyy}-${mm}-${dd}`;
            actualizarAgendaActiva();
        });
    }

    if (btnSiguiente) {
        btnSiguiente.addEventListener('click', () => {
            if (!inputFecha || !inputFecha.value) return;
            const vistaSemanal = document.getElementById('vistaSemanal');
            const esSemanal = vistaSemanal && vistaSemanal.style.display !== 'none';
            const saltoDias = esSemanal ? 7 : 1;

            const [y, m, d] = inputFecha.value.split('-').map(Number);
            const fechaActual = new Date(y, m - 1, d);
            fechaActual.setDate(fechaActual.getDate() + saltoDias);
            const yyyy = fechaActual.getFullYear();
            const mm = String(fechaActual.getMonth() + 1).padStart(2, '0');
            const dd = String(fechaActual.getDate()).padStart(2, '0');
            inputFecha.value = `${yyyy}-${mm}-${dd}`;
            actualizarAgendaActiva();
        });
    }

    controlesAgendaRegistrados = true;
}

async function cambiarVistaAgenda(vista) {
    const vistaDiaria = document.getElementById('vistaDiaria');
    const vistaSemanal = document.getElementById('vistaSemanal');
    const btnDiaria = document.getElementById('btnVistaDiaria');
    const btnSemanal = document.getElementById('btnVistaSemanal');
    const filtros = document.getElementById('filtrosEspecialidad'); 

    if (vista === 'diaria') {
        if (vistaDiaria) vistaDiaria.style.display = 'block';
        if (vistaSemanal) vistaSemanal.style.display = 'none';
        if (btnDiaria) btnDiaria.classList.add('active');
        if (btnSemanal) btnSemanal.classList.remove('active');
        
        if (filtros) filtros.style.display = 'flex'; 
        if (horariosAgendaGlobal.length === 0) {
            await inicializarAgendaDiaria();
        } else {
            await actualizarGrillaDiaria();
        }
        setTimeout(enfocarHoraActual, 100);
    } else if (vista === 'semanal') {
        if (vistaDiaria) vistaDiaria.style.display = 'none';
        if (vistaSemanal) vistaSemanal.style.display = 'block';
        if (btnSemanal) btnSemanal.classList.add('active');
        if (btnDiaria) btnDiaria.classList.remove('active');
        
        if (filtros) filtros.style.display = 'none'; 
        
        await inicializarAgendaSemanal();
        await cargarTurnosSemana();
        setTimeout(enfocarHoraActual, 100);
    }
}

async function cargarTurnosSemana() {
    const inputFecha = document.getElementById('fechaAgendaInput');
    if (!inputFecha || !inputFecha.value) return;

    const rolUsuario = obtenerRolSesion();
    const token = obtenerTokenSesion();
    let idEmpleadaLogueada = null;
    
    if (token) {
        try {
            const payload = JSON.parse(atob(token.split('.')[1]));
            idEmpleadaLogueada = payload.idEmpleada;
        } catch (e) {
            console.error("Error leyendo token:", e);
        }
    }

    try {
        const [año, mes, dia] = inputFecha.value.split('-');
        const fechaElegida = new Date(año, mes - 1, dia);
        
        const diaSemanaActual = fechaElegida.getDay() || 7; 
        const fechaLunes = new Date(fechaElegida);
        fechaLunes.setDate(fechaElegida.getDate() - diaSemanaActual + 1);

        document.querySelectorAll('.celda-semanal').forEach(celda => {
            celda.innerHTML = '';
            celda.turnosAgrupados = []; 
        });

        let todosLosTurnos = [];
        for (let i = 0; i < 6; i++) { 
            const fechaDia = new Date(fechaLunes);
            fechaDia.setDate(fechaLunes.getDate() + i);
            
            const fAño = fechaDia.getFullYear();
            const fMes = String(fechaDia.getMonth() + 1).padStart(2, '0');
            const fDia = String(fechaDia.getDate()).padStart(2, '0');
            const fechaStr = `${fAño}-${fMes}-${fDia}`;

            const respuesta = await fetch(`/api/turnos/fecha/${fechaStr}`);
            if (respuesta.ok) {
                const turnosDia = await respuesta.json();
                let activosDia = turnosDia.filter(t => t.Estado !== 'Cancelado');
                if (rolUsuario === 'Empleada' && idEmpleadaLogueada) {
                    activosDia = activosDia.filter(t => t.Id_Empleada === idEmpleadaLogueada);
                }
                todosLosTurnos.push(...activosDia); 
            }
        }

        actualizarContadorAgendaSemanal(todosLosTurnos);

        todosLosTurnos.forEach(turno => {
            const fechaObj = new Date(turno.Fecha_Hora);
            const diaSemana = fechaObj.getDay(); 
            
            const horas = fechaObj.getHours().toString().padStart(2, '0');
            const minutos = fechaObj.getMinutes() < 30 ? '00' : '30';
            const horaFormateada = `${horas}:${minutos}`;

            const celda = document.getElementById(`celda-sem-${diaSemana}-${horaFormateada}`);
            
            if (celda) {
                if (!celda.turnosAgrupados) celda.turnosAgrupados = [];
                celda.turnosAgrupados.push(turno);
            }
        });

        document.querySelectorAll('.celda-semanal').forEach(celda => {
            const turnos = celda.turnosAgrupados || [];
            const cantidad = turnos.length;
            
            if (cantidad > 0) {
                if (rolUsuario === 'Empleada') {
                    turnos.forEach(turno => {
                        const duracionMin = Number(turno.Duracion_Minutos || 30);
                        const alturaPixeles = Math.round((duracionMin / 30) * ALTO_BLOQUE_AGENDA_PX);
                        const esCorto = duracionMin <= 30;
                        const tarjeta = document.createElement('div');
                        tarjeta.className = esCorto ? 'turno-card turno-corto' : 'turno-card';
                        tarjeta.style.height = `${alturaPixeles}px`;
                        tarjeta.style.textAlign = 'center';

                        const esRolEmpleada = (rolUsuario === 'Empleada');
                        tarjeta.innerHTML = construirContenidoTarjetaTurno(turno, esCorto);
                        
                        tarjeta.style.cursor = esRolEmpleada ? 'default' : 'pointer';

                        tarjeta.onclick = () => {
                            if (obtenerRolSesion() === 'Empleada') return;
                            const precioServicio = turno.Precio_Base || 0; 
                            const senaPagada = turno.Sena_Monto || 0;
                            abrirModalDetalleTurno(
                                turno.Id_Turno, 
                                turno.Nombre_Clienta, 
                                turno.Nombre_Servicio, 
                                precioServicio, 
                                turno.Estado, 
                                turno.Color, 
                                senaPagada, 
                                turno.Comentario_Admin,
                                turno.Nombre_Area || '',
                                turno.Nombre_Ap || '',
                                turno.Id_Clienta || null
                            );
                        };
                        celda.appendChild(tarjeta);
                    });
                } else {
                    const boton = document.createElement('button');
                    boton.style.width = '92%';
                    boton.style.padding = '3px 6px';
                    boton.style.backgroundColor = '#fdf3e1';
                    boton.style.border = '1px solid #f6c23e';
                    boton.style.borderRadius = '6px';
                    boton.style.cursor = 'pointer';
                    boton.style.fontWeight = 'bold';
                    boton.style.color = '#d69e2e';
                    boton.style.fontSize = '11.5px';
                    boton.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)';
                    
                    boton.innerHTML = `
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" style="vertical-align: middle; margin-right: 3px; margin-bottom: 2px;">
                            <path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10z"/>
                        </svg>
                        ${cantidad} Turno${cantidad > 1 ? 's' : ''}
                    `;
                    
                    boton.onclick = (e) => {
                        e.stopPropagation();
                        abrirModalTurnosAgrupados(celda.turnosAgrupados, celda.dataset.fecha, celda.dataset.hora);
                    };
                    celda.appendChild(boton);
                }
            }
        });

    } catch (error) {
        console.error("Error inyectando turnos semanales:", error);
    }
}

function abrirModalTurnosAgrupados(turnos, fechaSlot = '', horaSlot = '') {
    const modal = document.getElementById('modalTurnos');
    const contenido = document.getElementById('contenidoModalTurnos');
    const titulo = document.getElementById('tituloModalTurnos');
    
    contenido.innerHTML = ''; 
    
    const fechaObj = new Date(turnos[0].Fecha_Hora);
    const horas = fechaObj.getHours().toString().padStart(2, '0');
    const minutos = fechaObj.getMinutes() < 30 ? '00' : '30';
    const horaTexto = horaSlot || `${horas}:${minutos}`;
    const fechaTexto = fechaSlot || formatoFechaSQL(fechaObj);
    titulo.textContent = `Turnos de las ${horaTexto} hs`;

    const esRolEmpleada = (obtenerRolSesion() === 'Empleada');

    turnos.forEach(turno => {
        const tarjeta = document.createElement('div');
        tarjeta.style.padding = '15px';
        tarjeta.style.border = '1px solid #eee';
        tarjeta.style.borderRadius = '8px';
        tarjeta.style.borderLeft = '4px solid #f6c23e';
        tarjeta.style.backgroundColor = '#fafafa';
        tarjeta.style.cursor = esRolEmpleada ? 'default' : 'pointer'; 

        tarjeta.onclick = () => {
            if (obtenerRolSesion() === 'Empleada') return;
            modal.style.display = 'none'; 
            
            const precioServicio = turno.Precio_Base || 0; 
            const senaPagada = turno.Sena_Monto || 0;
            
            abrirModalDetalleTurno(
                turno.Id_Turno, 
                turno.Nombre_Clienta, 
                turno.Nombre_Servicio, 
                precioServicio,
                turno.Estado, 
                turno.Color,
                senaPagada,
                turno.Comentario_Admin,
                turno.Nombre_Area || '',
                turno.Nombre_Ap || '',
                turno.Id_Clienta || null
            );
        };
        
        tarjeta.innerHTML = `
            <div style="font-weight: bold; color: #333; margin-bottom: 8px; display: flex; justify-content: space-between;">
                <span>${turno.Nombre_Clienta || 'Clienta'}</span>
                <span style="font-size: 12px; font-weight: normal; background: #eee; padding: 2px 8px; border-radius: 10px;">${turno.Estado || 'Agendado'}</span>
            </div>
            
            <div style="font-size: 13px; color: #666; margin-bottom: 6px; display: flex; align-items: center;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="#d69e2e" style="margin-right: 6px;">
                    <path d="M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.41l9 9c.36.36.86.58 1.41.58s1.05-.22 1.41-.59l7-7c.36-.36.59-.86.59-1.41s-.23-1.06-.59-1.41zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z"/>
                </svg>
                ${turno.Nombre_Servicio || 'Servicio'}
            </div>
            
            <div style="font-size: 13px; color: #999; display: flex; align-items: center;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="#999" style="margin-right: 6px;">
                    <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
                </svg>
                ${turno.Nombre_Ap || 'Profesional no asignada'} 
            </div>
        `;
        
        contenido.appendChild(tarjeta);
    });

    if (obtenerRolSesion() !== 'Empleada') {
        const btnAgendarEnSlot = document.createElement('button');
        btnAgendarEnSlot.className = 'btn-primary';
        btnAgendarEnSlot.style.width = '100%';
        btnAgendarEnSlot.style.marginTop = '6px';
        btnAgendarEnSlot.style.padding = '10px 14px';
        btnAgendarEnSlot.style.fontSize = '13px';
        btnAgendarEnSlot.textContent = `+ Agendar nuevo turno a las ${horaTexto} hs`;
        btnAgendarEnSlot.onclick = () => {
            modal.style.display = 'none';
            abrirModalTurnoDesdeGrilla({ fecha: fechaTexto, hora: horaTexto });
        };
        contenido.appendChild(btnAgendarEnSlot);
    }
    
    modal.style.display = 'flex';
}

const modalTurnosAgrupados = document.getElementById('modalTurnos');
if (modalTurnosAgrupados) {
    modalTurnosAgrupados.addEventListener('click', function(e) {
        if (e.target === this) {
            this.style.display = 'none';
        }
    });
}

async function inicializarAgendaSemanal() {
    const agendaBody = document.getElementById('agendaSemanalBody');
    const headerSemanal = document.getElementById('agendaSemanalHeader');
    const fechaCalendario = document.getElementById('fechaAgendaInput').value; 

    if (!agendaBody || !headerSemanal || !fechaCalendario) return;
    
    agendaBody.innerHTML = ''; 

    let fechaBase = new Date(fechaCalendario + 'T00:00:00'); 
    let diaDeLaSemana = fechaBase.getDay();
    let diferenciaAlLunes = diaDeLaSemana === 0 ? -6 : 1 - diaDeLaSemana;
    let lunesDeEstaSemana = new Date(fechaBase);
    lunesDeEstaSemana.setDate(fechaBase.getDate() + diferenciaAlLunes);

    const hoyObj = new Date();
    const fechaHoy = `${hoyObj.getFullYear()}-${String(hoyObj.getMonth() + 1).padStart(2, '0')}-${String(hoyObj.getDate()).padStart(2, '0')}`;

    let htmlHeader = `<div class="hora-col" style="padding: 8px 4px; border-right: 1px solid #eee;">Hora</div>`;
    const nombresDias = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
    const fechasDiasSemana = {};
    
    for (let i = 0; i < 6; i++) {
        let diaIterado = new Date(lunesDeEstaSemana);
        diaIterado.setDate(lunesDeEstaSemana.getDate() + i);
        
        let diaNum = diaIterado.getDate().toString().padStart(2, '0');
        let mesNum = (diaIterado.getMonth() + 1).toString().padStart(2, '0');
        const fechaDiaStr = `${diaIterado.getFullYear()}-${mesNum}-${diaNum}`;
        fechasDiasSemana[i + 1] = fechaDiaStr;
        const claseHeaderHoy = fechaDiaStr === fechaHoy ? 'dia-actual-header' : '';
        
        htmlHeader += `
            <div class="${claseHeaderHoy}" style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 8px 6px; border-right: 1px solid #eee; font-size: 13px;">
                <span>${nombresDias[i]}</span>
                <span class="fecha-sub-header" style="font-size: 11.5px; font-weight: normal; color: #666; margin-top: 2px;">${diaNum}/${mesNum}</span>
            </div>
        `;
    }
    headerSemanal.innerHTML = htmlHeader;

    try {
        const resHor = await fetch('/api/horarios');
        const horarios = await resHor.json();
        const horarioRef = horarios.find(h => h.Laborable === true) || horarios[0];

        const extraerHoraMin = (valorTime) => {
            if (!valorTime) return null;
            if (valorTime.includes('T')) {
                const fecha = new Date(valorTime);
                return { h: fecha.getHours(), m: fecha.getMinutes() };
            } else {
                const [h, m] = valorTime.split(':').map(Number);
                return { h, m };
            }
        };

        const generarFilasRango = (apertura, cierre) => {
            const inicio = extraerHoraMin(apertura);
            const fin = extraerHoraMin(cierre);
            if (!inicio || !fin) return;
            
            let minInicio = inicio.h * 60 + inicio.m;
            let minFin = fin.h * 60 + fin.m;

            for (let min = minInicio; min < minFin; min += 30) {
                let hora = Math.floor(min / 60);
                let minutos = min % 60;
                let stringHora = `${hora.toString().padStart(2, '0')}:${minutos === 0 ? '00' : '30'}`;
                agendaBody.appendChild(crearFilaSemanal(stringHora, fechasDiasSemana, fechaHoy));
            }
        };

        generarFilasRango(horarioRef.Hora_Apertura_1, horarioRef.Hora_Cierre_1);

        if (horarioRef.Hora_Apertura_2) {
            let divSiesta = document.createElement('div');
            divSiesta.style.padding = '8px 12px';
            divSiesta.style.backgroundColor = '#fcfcfc';
            divSiesta.style.textAlign = 'center';
            divSiesta.style.color = '#aaa';
            divSiesta.style.fontSize = '11.5px';
            divSiesta.style.fontStyle = 'italic';
            divSiesta.style.borderBottom = '1px solid #eee';
            divSiesta.style.width = '100%';
            divSiesta.style.display = 'block'; 
            divSiesta.innerHTML = `
                <div style="display: flex; align-items: center; justify-content: center; gap: 6px;">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                    <span>Horario de corte / Descanso</span>
                </div>
            `;
            agendaBody.appendChild(divSiesta);
        }

        generarFilasRango(horarioRef.Hora_Apertura_2, horarioRef.Hora_Cierre_2);

    } catch (err) {
        console.error("Error al inicializar la grilla semanal:", err);
    }
}

function crearFilaSemanal(hora, fechasDiasSemana = {}, fechaHoy = '') {
    let fila = document.createElement('div');
    const esHoraEnPunto = hora.endsWith(':00');
    fila.className = esHoraEnPunto ? 'hora-en-punto' : '';
    fila.style.display = 'grid';
    fila.style.gridTemplateColumns = '58px repeat(6, 1fr)'; 
    fila.style.borderBottom = '1px solid #eee';
    if (esHoraEnPunto) {
        fila.style.borderTop = '1px solid #ddd';
    }
    fila.style.minHeight = `${ALTO_BLOQUE_AGENDA_PX}px`;

    let htmlFila = `<div class="hora-col" style="padding: 4px; border-right: 1px solid #eee;">${hora}</div>`;

    for (let dia = 1; dia <= 6; dia++) {
        const fechaDia = fechasDiasSemana[dia] || '';
        const claseDiaActual = (fechaHoy && fechaDia === fechaHoy) ? ' dia-actual' : '';
        htmlFila += `<div id="celda-sem-${dia}-${hora}" class="celda-semanal agenda-celda${claseDiaActual}" data-dia="${dia}" data-fecha="${fechaDia}" data-hora="${hora}" title="Click para agendar turno (${hora} hs)" style="padding: 3px 4px; border-right: 1px solid #eee; min-height: ${ALTO_BLOQUE_AGENDA_PX}px; display: flex; justify-content: center; align-items: center; position: relative;"></div>`;
    }
    
    fila.innerHTML = htmlFila;

    fila.querySelectorAll('.celda-semanal').forEach(celda => {
        celda.addEventListener('click', (e) => {
            if (obtenerRolSesion() === 'Empleada') return;
            if (e.target.closest('.turno-card') || e.target.closest('button')) return;
            abrirModalTurnoDesdeGrilla({
                fecha: celda.dataset.fecha,
                hora: celda.dataset.hora
            });
        });
    });

    return fila;
}

async function cargarTurnosAgenda() {
    const inputFecha = document.getElementById('fechaAgendaInput');
    if (!inputFecha || !inputFecha.value) return;

    const rolUsuario = obtenerRolSesion();

    try {
        const respuesta = await fetch(`/api/turnos/fecha/${inputFecha.value}`);
        const turnos = await respuesta.json();

        document.querySelectorAll('#agendaBody .turno-card').forEach(card => card.remove());
        document.querySelectorAll('#agendaBody .agenda-celda').forEach(celda => {
            delete celda.dataset.ocupado;
        });

        // Solo dibujamos los turnos activos en la grilla (los cancelados dejan el hueco libre)
        const turnosActivos = turnos.filter(t => t.Estado !== 'Cancelado');
        turnosActivosDiaActual = turnosActivos;
        actualizarContadorAgendaDiaria();

        turnosActivos.forEach(turno => {
            const fechaObj = new Date(turno.Fecha_Hora);
            const horas = fechaObj.getHours().toString().padStart(2, '0');
            const minutosReales = fechaObj.getMinutes();
            const minutosCelda = minutosReales < 30 ? '00' : '30';
            const horaFormateada = `${horas}:${minutosCelda}`;
            
            const celdaDestino = document.querySelector(`#agendaBody .agenda-celda[data-hora="${horaFormateada}"][data-id-empleada="${turno.Id_Empleada}"]`);

            // Marcar todos los bloques de 30 min que cubre el turno como ocupados
            const duracionMin = Number(turno.Duracion_Minutos || 30);
            const inicioMin = fechaObj.getHours() * 60 + (minutosReales < 30 ? 0 : 30);
            for (let m = inicioMin; m < inicioMin + duracionMin; m += 30) {
                const hBloque = Math.floor(m / 60).toString().padStart(2, '0');
                const mBloque = (m % 60).toString().padStart(2, '0');
                const celdaCubierta = document.querySelector(`#agendaBody .agenda-celda[data-hora="${hBloque}:${mBloque}"][data-id-empleada="${turno.Id_Empleada}"]`);
                if (celdaCubierta) celdaCubierta.dataset.ocupado = 'true';
            }

            if (celdaDestino) {
                celdaDestino.style.position = 'relative'; 
                const alturaPixeles = Math.round((duracionMin / 30) * ALTO_BLOQUE_AGENDA_PX);
                const esCorto = duracionMin <= 30;

                const esRolEmpleada = (rolUsuario === 'Empleada');
                const tarjeta = document.createElement('div');
                tarjeta.className = esCorto ? 'turno-card turno-corto' : 'turno-card';
                tarjeta.style.height = `${alturaPixeles}px`;
                tarjeta.style.cursor = esRolEmpleada ? 'default' : 'pointer';

                tarjeta.onclick = (e) => {
                    e.stopPropagation();
                    if (obtenerRolSesion() === 'Empleada') return;
                    const precioServicio = turno.Precio_Base || 0; 
                    const senaPagada = turno.Sena_Monto || 0; 
                    abrirModalDetalleTurno(
                        turno.Id_Turno, 
                        turno.Nombre_Clienta, 
                        turno.Nombre_Servicio, 
                        precioServicio,
                        turno.Estado, 
                        turno.Color || '',
                        senaPagada,
                        turno.Comentario_Admin || '',
                        turno.Nombre_Area || '',
                        turno.Nombre_Ap || '',
                        turno.Id_Clienta || null
                    );
                };

                tarjeta.innerHTML = construirContenidoTarjetaTurno(turno, esCorto);

                celdaDestino.appendChild(tarjeta);
            }
        });
    } catch (error) {
        console.error("Error inyectando turnos en la agenda:", error);
    }
}

async function cargarHorariosDisponibles() {
    const selectHora = document.getElementById('horaTurnoInput');
    const fechaInput = document.getElementById('fechaTurnoInput').value; 
    const idEmpleada = document.getElementById('empleadaTurno').value;
    const horaObjetivo = horaPreseleccionadaGrilla || selectHora.value;

    if (!fechaInput || !idEmpleada) {
        if (horaObjetivo) {
            selectHora.innerHTML = `<option value="${horaObjetivo}" selected>${horaObjetivo}</option>`;
            selectHora.value = horaObjetivo;
            selectHora.disabled = false;
            selectHora.style.backgroundColor = 'white';
        } else {
            selectHora.innerHTML = '<option value="">Elija fecha y profesional...</option>';
            selectHora.disabled = true;
            selectHora.style.backgroundColor = '#f8f9fa';
        }
        return;
    }

    selectHora.innerHTML = '<option value="">Calculando...</option>';
    selectHora.disabled = true;

    try {
        const respHorarios = await fetch('/api/horarios');
        const horariosSemana = await respHorarios.json();

        const fechaObj = new Date(fechaInput + 'T00:00:00'); 
        let diaSemanaJS = fechaObj.getDay(); 
        let idDiaBD = diaSemanaJS === 0 ? 7 : diaSemanaJS; 
        
        const configDia = horariosSemana.find(h => h.Id_Horario === idDiaBD);

        if (!configDia || !configDia.Laborable) {
            selectHora.innerHTML = '<option value="">Local cerrado este día</option>';
            return;
        }

        const extraerMinutos = (fechaSql) => {
            if (!fechaSql) return null;
            if (typeof fechaSql === 'string' && !fechaSql.includes('T') && fechaSql.includes(':')) {
                const [h, m] = fechaSql.split(':').map(Number);
                if (!isNaN(h) && !isNaN(m)) return h * 60 + m;
            }
            const fecha = new Date(fechaSql);
            if (isNaN(fecha.getTime())) return null;
            return fecha.getHours() * 60 + fecha.getMinutes();
        };

        const apertura1 = extraerMinutos(configDia.Hora_Apertura_1);
        const cierre1 = extraerMinutos(configDia.Hora_Cierre_1);
        const apertura2 = extraerMinutos(configDia.Hora_Apertura_2);
        const cierre2 = extraerMinutos(configDia.Hora_Cierre_2);

        const respTurnos = await fetch(`/api/empleadas/${idEmpleada}/agenda/${fechaInput}`);
        const turnosOcupados = await respTurnos.json();

        let horariosPosibles = [];
        
        if (apertura1 !== null && cierre1 !== null) {
            for (let m = apertura1; m < cierre1; m += 30) horariosPosibles.push(m);
        }
        if (apertura2 !== null && cierre2 !== null) {
            for (let m = apertura2; m < cierre2; m += 30) horariosPosibles.push(m);
        }

        const idAEditar = document.getElementById('idTurnoAEditarOculto')?.value;
        const idServicioSel = document.getElementById('servicioTurno')?.value;
        const servicioSel = (listaServiciosGlobal || []).find(s => String(s.Id_Servicio) === String(idServicioSel));
        const duracionNuevoTurno = Number(servicioSel?.Duracion_Minutos) || 30;

        const horariosFiltrados = horariosPosibles.filter(minutoEvaluado => {
            const finNuevoTurno = minutoEvaluado + duracionNuevoTurno;
            const estaOcupado = turnosOcupados.some(turno => {
                if (idAEditar && turno.Id_Turno == idAEditar) return false;
                const inicioOcupado = extraerMinutos(turno.Fecha_Hora);
                if (inicioOcupado === null) return false;
                const finOcupado = inicioOcupado + (Number(turno.Duracion_Minutos) || 30);
                
                return minutoEvaluado < finOcupado && finNuevoTurno > inicioOcupado;
            });
            return !estaOcupado;
        });

        selectHora.innerHTML = '<option value="">Seleccione un horario...</option>';
        if (horariosFiltrados.length === 0) {
            selectHora.innerHTML = '<option value="">Sin horarios disponibles</option>';
        } else {
            horariosFiltrados.forEach(minutos => {
                const horasFormat = Math.floor(minutos / 60).toString().padStart(2, '0');
                const minFormat = (minutos % 60).toString().padStart(2, '0');
                const textoHora = `${horasFormat}:${minFormat}`;
                selectHora.innerHTML += `<option value="${textoHora}">${textoHora}</option>`;
            });

            if (horaObjetivo) {
                const existeHora = Array.from(selectHora.options).some(opt => opt.value === horaObjetivo);
                if (existeHora) {
                    selectHora.value = horaObjetivo;
                } else if (horaPreseleccionadaGrilla) {
                    mostrarNotificacion(`El horario de las ${horaPreseleccionadaGrilla} hs no está disponible o se superpone con otro turno de esta profesional. Elegí otro horario.`, "warning");
                    horaPreseleccionadaGrilla = '';
                }
            }
        }
        
        selectHora.disabled = false;
        selectHora.style.backgroundColor = 'white';

    } catch (error) {
        console.error("Error al calcular horarios:", error);
        selectHora.innerHTML = '<option value="">Error al cargar</option>';
    }
}


// ==========================================================================
// 5. MÓDULO DE COBROS Y CHECK-OUT (Señas, Extras, Descuentos)
// ==========================================================================

let precioBaseActual = 0;
let clientaActualCobro = '';
let servicioActualCobro = '';
let empleadaActualCobro = '';
let estadoFidelidadCobroActual = null;
let tipoDescuentoCobroActual = 'Ninguno';

function resetearSelectorTipoDescuento() {
    tipoDescuentoCobroActual = 'Ninguno';
    const contenedor = document.getElementById('contenedorTipoDescuento');
    if (contenedor) contenedor.style.display = 'none';

    const radioFidelidad = document.getElementById('radioDescFidelidad');
    const radioPromo = document.getElementById('radioDescPromocion');
    if (radioFidelidad) radioFidelidad.checked = false;
    if (radioPromo) radioPromo.checked = false;

    const lblFidelidad = document.getElementById('lblTipoDescuentoFidelidad');
    const lblPromo = document.getElementById('lblTipoDescuentoPromocion');
    if (lblFidelidad) {
        lblFidelidad.style.borderColor = '#dcdcdc';
        lblFidelidad.style.background = '#ffffff';
    }
    if (lblPromo) {
        lblPromo.style.borderColor = '#dcdcdc';
        lblPromo.style.background = '#ffffff';
    }

    const textoExp = document.getElementById('textoExplicativoComision');
    if (textoExp) {
        textoExp.style.display = 'none';
        textoExp.innerHTML = '';
    }
}

function seleccionarTipoDescuentoManual(tipo) {
    tipoDescuentoCobroActual = tipo;
    let sumaExtras = 0;
    document.querySelectorAll('.check-extra:checked').forEach(chk => {
        sumaExtras += parseFloat(chk.value) || 0;
    });
    const descVal = parseFloat(document.getElementById('descuentoCobroInput')?.value) || 0;
    actualizarEstilosYExplicacionDescuento(sumaExtras, descVal);
}

function actualizarEstilosYExplicacionDescuento(sumaExtras, descuento) {
    const contenedor = document.getElementById('contenedorTipoDescuento');
    if (!contenedor) return;

    if (descuento <= 0) {
        contenedor.style.display = 'none';
        return;
    }
    contenedor.style.display = 'block';

    if (tipoDescuentoCobroActual === 'Ninguno') {
        tipoDescuentoCobroActual = 'Promocion';
    }

    const radioFidelidad = document.getElementById('radioDescFidelidad');
    const radioPromo = document.getElementById('radioDescPromocion');
    if (radioFidelidad) radioFidelidad.checked = (tipoDescuentoCobroActual === 'Fidelidad');
    if (radioPromo) radioPromo.checked = (tipoDescuentoCobroActual === 'Promocion');

    const lblFidelidad = document.getElementById('lblTipoDescuentoFidelidad');
    const lblPromo = document.getElementById('lblTipoDescuentoPromocion');
    if (lblFidelidad) {
        lblFidelidad.style.borderColor = (tipoDescuentoCobroActual === 'Fidelidad') ? 'var(--mostaza)' : '#dcdcdc';
        lblFidelidad.style.background = (tipoDescuentoCobroActual === 'Fidelidad') ? '#fdfaf2' : '#ffffff';
    }
    if (lblPromo) {
        lblPromo.style.borderColor = (tipoDescuentoCobroActual === 'Promocion') ? '#2e7d32' : '#dcdcdc';
        lblPromo.style.background = (tipoDescuentoCobroActual === 'Promocion') ? '#f2f8f3' : '#ffffff';
    }

    const textoExp = document.getElementById('textoExplicativoComision');
    if (textoExp) {
        const totalServicio = (precioBaseActual || 0) + (sumaExtras || 0);
        if (tipoDescuentoCobroActual === 'Fidelidad') {
            textoExp.style.display = 'block';
            textoExp.style.borderLeftColor = 'var(--mostaza)';
            textoExp.innerHTML = `
                <div style="font-weight: 600; color: #6b521e;">Descuento a cargo del salón</div>
                <div style="color: #555; margin-top: 2px;">La comisión para la empleada se calculará sobre el <strong>precio original ($${totalServicio.toLocaleString('es-AR')})</strong>.</div>
            `;
        } else {
            const baseConDesc = Math.max(0, totalServicio - descuento);
            textoExp.style.display = 'block';
            textoExp.style.borderLeftColor = '#2e7d32';
            textoExp.innerHTML = `
                <div style="font-weight: 600; color: #2e7d32;">Promoción especial</div>
                <div style="color: #555; margin-top: 2px;">La comisión para la empleada se calculará sobre el <strong>monto con descuento ($${baseConDesc.toLocaleString('es-AR')})</strong>.</div>
            `;
        }
    }
}

const modalDetalleTurno = document.getElementById('modalDetalleTurno');

if (modalDetalleTurno) {
    modalDetalleTurno.addEventListener('click', function(e) {
        if(e.target === modalDetalleTurno) cerrarModalDetalleTurno();
    });
}

function abrirModalDetalleTurno(idTurno, nombreClienta, nombreServicio, precioBase, estado, color, sena = 0, comentarioAdmin = '', nombreArea = '', nombreEmpleada = '', idClienta = null) {
    if (obtenerRolSesion() === 'Empleada') {
        return;
    }
    precioBaseActual = parseFloat(precioBase) || 0;
    clientaActualCobro = nombreClienta || 'No especificada';
    servicioActualCobro = nombreServicio || 'No especificado';
    empleadaActualCobro = nombreEmpleada || 'No especificada';
    const senaActual = parseFloat(sena) || 0;
    
    document.getElementById('idTurnoCobroOculto').value = idTurno;
    const inputIdClientaCobro = document.getElementById('idClientaCobroOculto');
    if (inputIdClientaCobro) inputIdClientaCobro.value = idClienta || '';
    document.getElementById('nombreClientaCobro').textContent = `Clienta: ${nombreClienta}`;
    
    document.getElementById('servicioBaseCobro').textContent = `Servicio Base: ${nombreServicio}`;
    document.getElementById('precioBaseCobro').textContent = `Precio Base: $${precioBaseActual.toLocaleString('es-AR')}`;
    
    const inputSena = document.getElementById('senaDetalleInput');
    if (inputSena) inputSena.value = senaActual;
    
    const textoDetalleSena = document.getElementById('textoDetalleSena');
    if (textoDetalleSena) {
        textoDetalleSena.textContent = `Seña abonada: -$${senaActual.toLocaleString('es-AR')}`;
    }

    let areaDefinitiva = nombreArea;
    
    if (!areaDefinitiva || areaDefinitiva === 'null' || areaDefinitiva === 'undefined') {
        if (typeof listaServiciosGlobal !== 'undefined') {
            const srv = listaServiciosGlobal.find(s => s.Nombre === nombreServicio);
            if (srv) {
                areaDefinitiva = srv.Area || srv.area || srv.Nombre_Area || '';
            }
        }
    }
    
    const nombreSrvLow = (nombreServicio || '').toLowerCase();
    const areaLow = (areaDefinitiva || '').trim().toLowerCase();
    const esUñas = areaLow
        ? (areaLow === 'manicura' || areaLow === 'pedicura')
        : (nombreSrvLow.includes('kapping') || nombreSrvLow.includes('esmaltado') || nombreSrvLow.includes('soft') || nombreSrvLow.includes('esculpidas') || nombreSrvLow.includes('manos') || nombreSrvLow.includes('pies') || nombreSrvLow.includes('podo'));

    const divExtras = document.getElementById('seccionExtras');
    if (divExtras) {
        divExtras.style.display = esUñas ? 'flex' : 'none';
    }

    const divColores = document.getElementById('seccionColores');
    if (divColores) {
        divColores.style.display = esUñas ? 'block' : 'none';
    }

    document.getElementById('inputNuevoColor').value = '';
    const contenedorColores = document.getElementById('contenedorChipsColores');
    const inputOcultoColores = document.getElementById('coloresGuardados');
    
    contenedorColores.innerHTML = ''; 
    inputOcultoColores.value = '';

    if (color && color !== 'null') {
        const arrayColores = color.split('|');
        arrayColores.forEach(c => {
            if(c.trim()) agregarChipColor(c.trim());
        });
    }

    const inputComentario = document.getElementById('comentarioAdminInput');
    if (inputComentario) {
        inputComentario.value = (comentarioAdmin && comentarioAdmin !== 'null') ? comentarioAdmin : '';
    }
    
    const badgeEstado = document.getElementById('estadoTurnoBadge');
    badgeEstado.textContent = estado || 'Pendiente';
    
    const btnCobrar = document.getElementById('btnConfirmarCobro'); 
    const btnGuardar = document.getElementById('btnGuardarDetalles');
    const inputColor = document.getElementById('inputNuevoColor'); 
    const inputDescuento = document.getElementById('descuentoCobroInput');
    const inputRecargo = document.getElementById('recargoCobroInput'); 
    const selectMedio = document.getElementById('selectMedioPago');
    const btnDividirPago = document.getElementById('btnDividirPagoCobro');
    const checkboxes = document.querySelectorAll('.check-extra');
    
    const btnActualizarSena = document.querySelector('button[onclick="guardarSenaIndependiente()"]');
    const btnEditar = document.getElementById('btnEditarDatosTurno');
    const btnCancelarT = document.getElementById('btnCancelarTurno');
    const rolUsuario = obtenerRolSesion();

    estadoTurnoModalCobroActual = estado || 'Pendiente';
    resetearPagosCobroModoSimple();
    
    if (estado === 'Pagado') {
        badgeEstado.style.background = '#d4edda';
        badgeEstado.style.color = '#155724';
        
        btnCobrar.disabled = true;
        btnCobrar.style.background = '#ccc';
        btnCobrar.textContent = 'Turno ya cobrado';
        btnCobrar.style.cursor = 'not-allowed';
        
        btnGuardar.style.display = 'none';
        inputColor.disabled = true;
        inputDescuento.disabled = true;
        if (inputRecargo) inputRecargo.disabled = true;
        if (selectMedio) selectMedio.disabled = true;
        if (btnDividirPago) btnDividirPago.style.display = 'none';
        if (inputComentario) inputComentario.disabled = true; 
        if (inputSena) inputSena.disabled = true;
        if (btnActualizarSena) btnActualizarSena.disabled = true;
        checkboxes.forEach(chk => chk.disabled = true);
        
        if (btnEditar) btnEditar.style.display = 'none'; 
        if (btnCancelarT) btnCancelarT.style.display = 'none';
    } else if (estado === 'Cancelado') {
        badgeEstado.style.background = '#f8d7da';
        badgeEstado.style.color = '#721c24';
        
        btnCobrar.disabled = true;
        btnCobrar.style.background = '#ccc';
        btnCobrar.textContent = 'Turno cancelado';
        btnCobrar.style.cursor = 'not-allowed';
        
        btnGuardar.style.display = 'none';
        inputColor.disabled = true;
        inputDescuento.disabled = true;
        if (inputRecargo) inputRecargo.disabled = true;
        if (selectMedio) selectMedio.disabled = true;
        if (btnDividirPago) btnDividirPago.style.display = 'none';
        if (inputComentario) inputComentario.disabled = true; 
        if (inputSena) inputSena.disabled = true;
        if (btnActualizarSena) btnActualizarSena.disabled = true;
        checkboxes.forEach(chk => chk.disabled = true);
        
        if (btnEditar) btnEditar.style.display = 'none'; 
        if (btnCancelarT) btnCancelarT.style.display = 'none';
    } else {
        badgeEstado.style.background = estado === 'En progreso' ? '#cce5ff' : '#ffeeba';
        badgeEstado.style.color = estado === 'En progreso' ? '#004085' : '#856404';
        
        btnCobrar.disabled = false;
        btnCobrar.style.background = '#28a745'; 
        btnCobrar.textContent = 'Confirmar y Cobrar';
        btnCobrar.style.cursor = 'pointer';
        
        btnGuardar.style.display = 'inline-block';
        inputColor.disabled = false;
        inputDescuento.disabled = false;
        if (inputRecargo) inputRecargo.disabled = false;
        if (selectMedio) selectMedio.disabled = false;
        if (btnDividirPago) btnDividirPago.style.display = 'inline-flex';
        if (inputComentario) inputComentario.disabled = false; 
        if (inputSena) inputSena.disabled = false;
        if (btnActualizarSena) btnActualizarSena.disabled = false;
        checkboxes.forEach(chk => chk.disabled = false);
        
        if (btnEditar) btnEditar.style.display = (rolUsuario !== 'Empleada') ? 'inline-flex' : 'none'; 
        if (btnCancelarT) btnCancelarT.style.display = (rolUsuario !== 'Empleada') ? 'inline-flex' : 'none';
    }

    document.getElementById('descuentoCobroInput').value = 0;
    if(inputRecargo) inputRecargo.value = 0;
    checkboxes.forEach(chk => chk.checked = false);
    resetearSelectorTipoDescuento();
    
    if (typeof recalcularTotalCobro === 'function') {
        recalcularTotalCobro();
    }

    cargarFidelidadEnCobro(idTurno, idClienta, estado);
    if (typeof cargarAlertasClientaEnDetalleTurno === 'function') {
        cargarAlertasClientaEnDetalleTurno(idTurno, idClienta);
    }
    
    if (modalDetalleTurno) modalDetalleTurno.classList.add('active');
}

async function cargarFidelidadEnCobro(idTurno, idClienta, estadoTurno) {
    const seccionFidelidad = document.getElementById('seccionFidelidadCobro');
    const badgeResumen = document.getElementById('badgeFidelidadResumenCobro');
    const contenedor = document.getElementById('contenidoFidelidadCobro');
    const alertaPremio = document.getElementById('alertaPremioFidelidadCobro');

    if (!seccionFidelidad || !contenedor) return;

    estadoFidelidadCobroActual = null;
    if (alertaPremio) {
        alertaPremio.style.display = 'none';
        alertaPremio.innerHTML = '';
    }
    if (badgeResumen) badgeResumen.textContent = 'Cargando...';
    contenedor.innerHTML = '<span style="color: #888; font-size: 12.5px;">Consultando tarjeta de fidelidad...</span>';

    try {
        let idClientaFinal = idClienta;
        if (!idClientaFinal && idTurno) {
            const resTurno = await fetch(`/api/turnos/${idTurno}`);
            if (resTurno.ok) {
                const datosTurno = await resTurno.json();
                idClientaFinal = datosTurno.Id_Clienta;
                const inputIdClienta = document.getElementById('idClientaCobroOculto');
                if (inputIdClienta && idClientaFinal) inputIdClienta.value = idClientaFinal;
            }
        }

        if (!idClientaFinal) {
            if (badgeResumen) badgeResumen.textContent = 'Sin datos';
            contenedor.innerHTML = '<span style="color: #888; font-size: 12.5px;">No se pudo identificar a la clienta para consultar fidelidad.</span>';
            return;
        }

        const resFid = await fetch(`/api/clientas/${idClientaFinal}/fidelidad`);
        if (!resFid.ok) throw new Error('Error consultando fidelidad');
        const data = await resFid.json();
        estadoFidelidadCobroActual = data;

        const cantActual = Number(data.cantidadSellos || 0);
        const proximoSlot = Number(data.proximoSlot || 1);

        if (badgeResumen) {
            badgeResumen.textContent = `${cantActual}/10 sellos`;
        }

        // Si el turno ya está Pagado o Cancelado, mostramos vista informativa de solo lectura
        if (estadoTurno === 'Pagado' || estadoTurno === 'Cancelado') {
            contenedor.innerHTML = `
                <div style="font-size: 12.5px; color: #555; background: #fff; padding: 8px 10px; border-radius: 6px; border: 1px solid #eee;">
                     Sellos activos actuales en su tarjeta: <strong>${cantActual}/10</strong>
                </div>
            `;
            return;
        }

        // Caso A: Ya sumó sello este mes
        if (data.yaTieneSelloEsteMes) {
            contenedor.innerHTML = `
                <div style="background: #e8f5e9; color: #2e7d32; border: 1px solid #c8e6c9; padding: 9px 12px; border-radius: 6px; font-weight: 600; font-size: 12.5px; display: flex; align-items: center; gap: 6px;">
                    <span>✓ Ya sumó su sello de este mes (${cantActual}/10)</span>
                </div>
                <input type="checkbox" id="checkSumarSelloCobro" disabled style="display: none;">
            `;
        }
        // Caso C: Salteó el mes pasado (Racha interrumpida)
        else if (data.mesPasadoSinSello) {
            contenedor.innerHTML = `
                <div style="background: #fff8e1; border: 1px solid #ffe082; border-radius: 6px; padding: 10px 12px;">
                    <div style="font-weight: 700; color: #856404; font-size: 12.5px; margin-bottom: 8px;">
                        ⚠️ No registra sello el mes pasado (tenía ${cantActual}/10). ¿Qué deseas hacer?
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 6px; font-size: 12.5px; color: #333;">
                        <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; margin: 0;">
                            <input type="radio" name="opcionRachaFidelidad" value="continuar" checked onchange="actualizarEstadoPremioCobro()" style="accent-color: var(--mostaza); cursor: pointer;">
                            <span>Perdonar mes y continuar racha (suma el sello ${proximoSlot})</span>
                        </label>
                        <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; margin: 0;">
                            <input type="radio" name="opcionRachaFidelidad" value="reiniciar" onchange="actualizarEstadoPremioCobro()" style="accent-color: var(--mostaza); cursor: pointer;">
                            <span>Reiniciar tarjeta y empezar de 1/10</span>
                        </label>
                        <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; margin: 0;">
                            <input type="radio" name="opcionRachaFidelidad" value="no_sumar" onchange="actualizarEstadoPremioCobro()" style="accent-color: var(--mostaza); cursor: pointer;">
                            <span>No sumar sello hoy</span>
                        </label>
                    </div>
                </div>
            `;
        }
        // Caso B: Puede sumar y viene al día
        else {
            const notaNuevaTarjeta = data.tarjetaCompleta
                ? `<div style="font-size: 11.5px; color: #856404; margin-top: 4px;">Completó 10/10 en su tarjeta anterior: al sumar hoy inicia una tarjeta nueva (1/10).</div>`
                : '';
            contenedor.innerHTML = `
                <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-weight: 600; color: #2C2C2C; background: #ffffff; padding: 9px 12px; border-radius: 6px; border: 1px solid #e6c883; margin: 0;">
                    <input type="checkbox" id="checkSumarSelloCobro" checked onchange="actualizarEstadoPremioCobro()" style="width: 16px; height: 16px; accent-color: var(--mostaza); cursor: pointer;">
                    <span>Sumar sello del mes (pasa al ${proximoSlot}/10)</span>
                </label>
                ${notaNuevaTarjeta}
            `;
        }

        actualizarEstadoPremioCobro();
    } catch (err) {
        console.error("Error cargando fidelidad en modal de cobro:", err);
        if (badgeResumen) badgeResumen.textContent = 'Error';
        contenedor.innerHTML = '<span style="color: #dc3545; font-size: 12.5px;">No se pudo consultar el estado de fidelidad.</span>';
    }
}

function obtenerDecisionFidelidadCobro() {
    if (!estadoFidelidadCobroActual) {
        return { sumarSello: false, reiniciarRachaPrevia: false, slotObjetivo: 0 };
    }

    const cantActual = Number(estadoFidelidadCobroActual.cantidadSellos || 0);
    const proximoSlot = Number(estadoFidelidadCobroActual.proximoSlot || 1);

    if (estadoFidelidadCobroActual.yaTieneSelloEsteMes) {
        return {
            sumarSello: false,
            reiniciarRachaPrevia: false,
            slotObjetivo: cantActual
        };
    }

    if (estadoFidelidadCobroActual.mesPasadoSinSello) {
        const seleccionado = document.querySelector('input[name="opcionRachaFidelidad"]:checked')?.value || 'continuar';
        if (seleccionado === 'continuar') {
            return {
                sumarSello: true,
                reiniciarRachaPrevia: false,
                slotObjetivo: proximoSlot
            };
        } else if (seleccionado === 'reiniciar') {
            return {
                sumarSello: true,
                reiniciarRachaPrevia: true,
                slotObjetivo: 1
            };
        } else {
            return {
                sumarSello: false,
                reiniciarRachaPrevia: false,
                slotObjetivo: cantActual
            };
        }
    }

    const check = document.getElementById('checkSumarSelloCobro');
    const quiereSumar = Boolean(check && !check.disabled && check.checked);
    return {
        sumarSello: quiereSumar,
        reiniciarRachaPrevia: false,
        slotObjetivo: quiereSumar ? proximoSlot : cantActual
    };
}

function actualizarEstadoPremioCobro() {
    const alertaPremio = document.getElementById('alertaPremioFidelidadCobro');
    if (!alertaPremio || !estadoFidelidadCobroActual) return;

    const cantActual = Number(estadoFidelidadCobroActual.cantidadSellos || 0);
    const decision = obtenerDecisionFidelidadCobro();
    const slotQueAlcanza = decision.slotObjetivo;

    // Verificamos si el sello actual o el que está por sumar es el 5 (50% OFF) o el 10 (100% OFF en servicio de manos)
    let porcentajePremio = 0;
    let textoMotivo = '';

    if ((decision.sumarSello && slotQueAlcanza === 10) || (!decision.sumarSello && cantActual === 10)) {
        porcentajePremio = 100;
        textoMotivo = decision.sumarSello
            ? '¡Con este turno alcanza el Sello #10! Beneficio de 100% OFF en servicio de manos.'
            : '¡La clienta tiene el Sello #10 activo! Beneficio de 100% OFF en servicio de manos.';
    } else if ((decision.sumarSello && slotQueAlcanza === 5) || (!decision.sumarSello && cantActual === 5)) {
        porcentajePremio = 50;
        textoMotivo = decision.sumarSello
            ? '¡Con este turno alcanza el Sello #5! Beneficio de 50% OFF sobre el servicio base.'
            : '¡La clienta tiene el Sello #5 activo! Beneficio de 50% OFF sobre el servicio base.';
    }

    if (porcentajePremio > 0) {
        const montoSugerido = Math.round((precioBaseActual || 0) * (porcentajePremio / 100));
        alertaPremio.style.display = 'block';
        alertaPremio.innerHTML = `
            <div style="background: linear-gradient(135deg, #fffdf6 0%, #fef5d8 100%); border: 1.5px solid var(--mostaza); border-radius: 8px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px;">
                <div style="font-size: 12.5px; color: #6b521e; font-weight: 600; line-height: 1.35; display: flex; align-items: center; gap: 6px;">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12V8H6a2 2 0 0 1-2-2c0-1.1.9-2 2-2h12v4"></path><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"></path><circle cx="18" cy="12" r="2"></circle></svg>
                    <span>${textoMotivo}</span>
                </div>
                <button type="button" onclick="aplicarDescuentoFidelidad(${porcentajePremio})" style="background: var(--mostaza); color: white; border: none; padding: 7px 12px; border-radius: 6px; font-size: 12.5px; font-weight: 700; cursor: pointer; align-self: flex-start; box-shadow: 0 2px 5px rgba(212,163,71,0.25);">
                    Aplicar ${porcentajePremio}% en Descuento (-$${montoSugerido.toLocaleString('es-AR')})
                </button>
            </div>
        `;
    } else {
        alertaPremio.style.display = 'none';
        alertaPremio.innerHTML = '';
    }
}

function aplicarDescuentoFidelidad(porcentaje) {
    const montoDescuento = Math.round((precioBaseActual || 0) * (porcentaje / 100));
    const inputDescuento = document.getElementById('descuentoCobroInput');
    if (inputDescuento) {
        inputDescuento.value = montoDescuento;
    }
    seleccionarTipoDescuentoManual('Fidelidad');
    if (typeof recalcularTotalCobro === 'function') {
        recalcularTotalCobro();
    }
    mostrarNotificacion(`Descuento de fidelidad (${porcentaje}% OFF: -$${montoDescuento.toLocaleString('es-AR')}) aplicado.`, "success");
}

async function cancelarTurnoDesdeModal() {
    const idTurno = document.getElementById('idTurnoCobroOculto')?.value;
    if (!idTurno) return;

    const mensajeHtml = `
        <div>¿Estás segura de que deseás cancelar este turno?</div>
        <label style="display: inline-flex; align-items: center; gap: 8px; margin-top: 14px; padding: 8px 12px; background: #f8faf8; border: 1px solid #d4edda; border-radius: 8px; cursor: pointer; font-size: 13px; color: #2c3e50;">
            <input type="checkbox" id="checkNotificarCancelacionTurno" checked style="width: 16px; height: 16px; accent-color: #25D366; cursor: pointer;">
            <span>Avisar cancelación a la profesional por WhatsApp</span>
        </label>
    `;

    const confirma = await pedirConfirmacion(mensajeHtml, { esHtml: true, textoBoton: 'Sí, cancelar turno' });
    if (!confirma) return;

    const checkNotifCancel = document.getElementById('checkNotificarCancelacionTurno');
    const notificarWhatsApp = checkNotifCancel ? Boolean(checkNotifCancel.checked) : true;

    try {
        const respuesta = await fetch(`/api/turnos/${idTurno}/cancelar`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ notificarWhatsApp })
        });

        if (respuesta.ok) {
            mostrarNotificacion("Turno cancelado exitosamente", "success");
            cerrarModalDetalleTurno();
            await actualizarAgendaActiva();
            if (typeof cargarAlertasActivas === 'function') cargarAlertasActivas();
        } else {
            let mensajeError = "Error al cancelar el turno";
            try {
                const errText = await respuesta.text();
                const matchPre = errText.match(/<pre>(.*?)<\/pre>/i);
                if (matchPre) {
                    mensajeError = matchPre[1];
                } else if (errText && !errText.includes('<html')) {
                    try {
                        const parsed = JSON.parse(errText);
                        mensajeError = parsed.message || parsed.error || errText;
                    } catch {
                        mensajeError = errText;
                    }
                }
            } catch (e) {}
            mostrarNotificacion(`Error: ${mensajeError}`, "error");
        }
    } catch (error) {
        console.error("Error al cancelar turno:", error);
        mostrarNotificacion("Error de conexión al cancelar el turno", "error");
    }
}

async function guardarDetallesTurno() {
    if (obtenerRolSesion() === 'Empleada') {
        mostrarNotificacion("No tienes permisos para guardar notas ni detalles.", "error");
        return;
    }
    const idTurno = document.getElementById('idTurnoCobroOculto').value;

    // Si el usuario escribió un color en el input y no presionó Enter, agregarlo como chip
    const inputColor = document.getElementById('inputNuevoColor');
    if (inputColor && inputColor.value.trim()) {
        agregarChipColor(inputColor.value.trim());
        inputColor.value = '';
    }

    const coloresFinales = document.getElementById('coloresGuardados').value; 
    const comentario = document.getElementById('comentarioAdminInput').value;
    
    if (!coloresFinales.trim() && !comentario.trim()) {
        mostrarNotificacion("Escribí un color o comentario para guardar", "warning");
        return;
    }
    
    try {
        const token = obtenerTokenSesion();
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const respuesta = await fetch(`/api/turnos/${idTurno}/detalles`, {
            method: 'PUT',
            headers: headers,
            body: JSON.stringify({ 
                Color: coloresFinales,
                Comentario_Admin: comentario 
            })
        });
        
        if (respuesta.ok) {
            mostrarNotificacion("¡Detalles guardados!", "success");
            cerrarModalDetalleTurno();
            await actualizarAgendaActiva();
        } else {
            mostrarNotificacion("Hubo un error al guardar.", "error");
        }
    } catch (error) {
        console.error(error);
        mostrarNotificacion("Error de conexión.", "error");
    }
}

function cerrarModalDetalleTurno() {
    if (modalDetalleTurno) modalDetalleTurno.classList.remove('active');
}

function manejarEnterColor(e) {
    if (e.key === 'Enter') {
        e.preventDefault(); 
        const input = document.getElementById('inputNuevoColor');
        const color = input.value.trim();
        
        if (color) {
            agregarChipColor(color);
            input.value = ''; 
        }
    }
}

function agregarChipColor(color) {
    const contenedor = document.getElementById('contenedorChipsColores');
    const chip = document.createElement('div');
    chip.className = 'chip-color';
    chip.style.cssText = 'background: #e9ecef; color: #333; padding: 5px 12px; border-radius: 16px; font-size: 13px; display: flex; align-items: center; gap: 8px; box-shadow: 0 1px 2px rgba(0,0,0,0.05);';
    
    chip.innerHTML = `
        ${color}
        <span style="cursor: pointer; font-weight: bold; color: #999; font-size: 16px; line-height: 1;" onclick="eliminarChipColor(this)">×</span>
    `;
    
    contenedor.appendChild(chip);
    actualizarInputOcultoColores();
}

function eliminarChipColor(cruzElement) {
    cruzElement.parentElement.remove(); 
    actualizarInputOcultoColores(); 
}

function actualizarInputOcultoColores() {
    const chips = document.querySelectorAll('#contenedorChipsColores .chip-color');
    const colores = Array.from(chips).map(chip => chip.innerText.replace('×', '').trim());
    document.getElementById('coloresGuardados').value = colores.join(' | ');
}

async function cargarExtrasDisponibles() {
    try {
        const respuesta = await fetch('/api/extras');
        const extras = await respuesta.json();

        const contenedor = document.getElementById('contenedorExtras');
        if (!contenedor) return;

        contenedor.innerHTML = ''; 

        extras.forEach(extra => {
            const div = document.createElement('div');
            div.style.display = 'flex';
            div.style.justifyContent = 'space-between';
            div.style.alignItems = 'center';
            div.style.padding = '8px 0';
            div.style.borderBottom = '1px solid #f9f9f9';

            div.innerHTML = `
                <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-size: 14px;">
                    <input type="checkbox" class="check-extra" value="${extra.Precio}" data-id="${extra.Id_Extra}" onchange="recalcularTotalCobro()" style="cursor: pointer;">
                    ${extra.Nombre}
                </label>
                <span style="color: #888; font-size: 13px;">+$${extra.Precio.toLocaleString('es-AR')}</span>
            `;
            contenedor.appendChild(div);
        });
    } catch (error) {
        console.error("Error cargando extras:", error);
    }
}

let listaMediosPagoGlobal = [];
let filasPagosCobro = [];
let estadoTurnoModalCobroActual = 'Pendiente';

function obtenerMediosPagoActivosUI() {
    if (Array.isArray(listaMediosPagoGlobal) && listaMediosPagoGlobal.length > 0) {
        return listaMediosPagoGlobal;
    }
    const sel = document.getElementById('selectMedioPago');
    if (!sel) return [];
    return Array.from(sel.options)
        .filter(opt => opt.value !== '')
        .map(opt => ({ Id_Medio_Pago: parseInt(opt.value, 10), Nombre: opt.textContent.trim() }));
}

function obtenerNombreMedioPagoPorId(idMedioPago, listaExtra = []) {
    const idNum = parseInt(idMedioPago, 10);
    const todos = [...obtenerMediosPagoActivosUI(), ...listaExtra];
    const encontrado = todos.find(m => parseInt(m.Id_Medio_Pago, 10) === idNum);
    return encontrado ? encontrado.Nombre : 'Medio de pago';
}

function calcularTotalFinalCobroActual() {
    let sumaExtras = 0;
    const checkboxes = document.querySelectorAll('.check-extra:checked');
    checkboxes.forEach(chk => {
        sumaExtras += parseFloat(chk.value) || 0;
    });

    const descuentoInput = document.getElementById('descuentoCobroInput')?.value;
    const descuento = descuentoInput ? parseFloat(descuentoInput) : 0;

    const recargoInput = document.getElementById('recargoCobroInput')?.value;
    const recargo = recargoInput ? parseFloat(recargoInput) : 0;

    const senaInput = document.getElementById('senaDetalleInput')?.value;
    const senaAbonada = senaInput ? parseFloat(senaInput) : 0;

    let totalFinal = precioBaseActual + sumaExtras + recargo - descuento - senaAbonada;
    if (totalFinal < 0) totalFinal = 0;
    return Math.round(totalFinal * 100) / 100;
}

function resetearPagosCobroModoSimple() {
    filasPagosCobro = [];
    const selectMedio = document.getElementById('selectMedioPago');
    const contenedorDividido = document.getElementById('contenedorPagosDivididosCobro');
    const resumenBalance = document.getElementById('resumenBalancePagosCobro');
    const textoBtn = document.getElementById('textoBtnDividirPagoCobro');

    if (selectMedio) selectMedio.style.display = 'block';
    if (contenedorDividido) {
        contenedorDividido.style.display = 'none';
        contenedorDividido.innerHTML = '';
    }
    if (resumenBalance) {
        resumenBalance.style.display = 'none';
        resumenBalance.innerHTML = '';
    }
    if (textoBtn) textoBtn.textContent = 'Dividir pago';

    actualizarEstadoBotonDividirCobro();
}

function actualizarEstadoBotonDividirCobro() {
    const btnDividir = document.getElementById('btnDividirPagoCobro');
    const textoBtn = document.getElementById('textoBtnDividirPagoCobro');
    const btnCobrar = document.getElementById('btnConfirmarCobro');
    if (!btnDividir) return;

    if (estadoTurnoModalCobroActual === 'Pagado' || estadoTurnoModalCobroActual === 'Cancelado') {
        btnDividir.style.display = 'none';
        return;
    }

    btnDividir.style.display = 'inline-flex';
    const medios = obtenerMediosPagoActivosUI();
    const totalFinal = calcularTotalFinalCobroActual();
    const enModoDividido = filasPagosCobro.length >= 2;

    if (textoBtn) {
        textoBtn.textContent = enModoDividido ? 'Agregar medio' : 'Dividir pago';
    }

    const sinMasMedios = enModoDividido ? (filasPagosCobro.length >= medios.length) : (medios.length < 2);
    const deshabilitar = totalFinal <= 0 || sinMasMedios;

    btnDividir.disabled = deshabilitar;
    btnDividir.style.opacity = deshabilitar ? '0.5' : '1';
    btnDividir.style.cursor = deshabilitar ? 'not-allowed' : 'pointer';
    if (totalFinal <= 0) {
        btnDividir.title = 'El monto a cobrar es $0 (no requiere dividir el pago)';
    } else if (sinMasMedios) {
        btnDividir.title = 'Ya estás utilizando todos los medios de pago activos configurados';
    } else {
        btnDividir.title = enModoDividido ? 'Sumar otro medio de pago a este cobro' : 'Dividir el monto en 2 o más medios de pago';
    }

    if (!enModoDividido && btnCobrar && estadoTurnoModalCobroActual !== 'Pagado' && estadoTurnoModalCobroActual !== 'Cancelado') {
        btnCobrar.disabled = false;
        btnCobrar.style.background = '#28a745';
        btnCobrar.style.cursor = 'pointer';
    }
}

function agregarFilaPagoCobro() {
    if (estadoTurnoModalCobroActual === 'Pagado' || estadoTurnoModalCobroActual === 'Cancelado') return;

    const medios = obtenerMediosPagoActivosUI();
    const totalFinal = calcularTotalFinalCobroActual();

    if (totalFinal <= 0) {
        mostrarNotificacion("El monto a cobrar debe ser mayor a $0 para dividir el pago.", "warning");
        return;
    }

    if (medios.length < 2) {
        mostrarNotificacion("Necesitás tener al menos 2 medios de pago activos en Configuración para dividir un cobro.", "warning");
        return;
    }

    if (filasPagosCobro.length < 2) {
        const selectSimple = document.getElementById('selectMedioPago');
        const idPrimero = parseInt(selectSimple?.value, 10) || medios[0].Id_Medio_Pago;
        const segundoMedio = medios.find(m => parseInt(m.Id_Medio_Pago, 10) !== idPrimero) || medios[0];

        filasPagosCobro = [
            { idMedioPago: idPrimero, monto: '' },
            { idMedioPago: segundoMedio.Id_Medio_Pago, monto: totalFinal }
        ];
        renderizarFilasPagosCobro();
        const primerInput = document.getElementById('inputMontoPagoCobro_0');
        if (primerInput) primerInput.focus();
        return;
    }

    if (filasPagosCobro.length >= medios.length) {
        mostrarNotificacion("Ya agregaste todos los medios de pago activos disponibles.", "warning");
        return;
    }

    const usados = new Set(filasPagosCobro.map(f => parseInt(f.idMedioPago, 10)));
    const medioLibre = medios.find(m => !usados.has(parseInt(m.Id_Medio_Pago, 10)));
    if (!medioLibre) {
        mostrarNotificacion("No quedan otros medios de pago disponibles sin repetir.", "warning");
        return;
    }

    const sumaAsignada = filasPagosCobro.reduce((acc, f) => acc + (parseFloat(f.monto) || 0), 0);
    const restante = Math.max(0, Math.round((totalFinal - sumaAsignada) * 100) / 100);

    filasPagosCobro.push({
        idMedioPago: medioLibre.Id_Medio_Pago,
        monto: restante > 0 ? restante : ''
    });

    renderizarFilasPagosCobro();
    const nuevoIdx = filasPagosCobro.length - 1;
    const nuevoInput = document.getElementById(`inputMontoPagoCobro_${nuevoIdx}`);
    if (nuevoInput) nuevoInput.focus();
}

function renderizarFilasPagosCobro() {
    const selectSimple = document.getElementById('selectMedioPago');
    const contenedor = document.getElementById('contenedorPagosDivididosCobro');
    if (!contenedor) return;

    if (filasPagosCobro.length < 2) {
        resetearPagosCobroModoSimple();
        return;
    }

    if (selectSimple) selectSimple.style.display = 'none';
    contenedor.style.display = 'flex';
    contenedor.innerHTML = '';

    const medios = obtenerMediosPagoActivosUI();

    filasPagosCobro.forEach((fila, idx) => {
        const usadosEnOtras = new Set(
            filasPagosCobro
                .filter((_, i) => i !== idx)
                .map(f => parseInt(f.idMedioPago, 10))
        );

        let opcionesHtml = '';
        medios.forEach(m => {
            const idM = parseInt(m.Id_Medio_Pago, 10);
            const seleccionado = idM === parseInt(fila.idMedioPago, 10) ? 'selected' : '';
            const deshabilitado = usadosEnOtras.has(idM) ? 'disabled' : '';
            opcionesHtml += `<option value="${idM}" ${seleccionado} ${deshabilitado}>${m.Nombre}</option>`;
        });

        const valorInput = (fila.monto === '' || fila.monto === null || fila.monto === undefined || isNaN(fila.monto))
            ? ''
            : fila.monto;

        const rowDiv = document.createElement('div');
        rowDiv.style.cssText = 'display: grid; grid-template-columns: 1.15fr 1fr auto; gap: 8px; align-items: center;';
        rowDiv.innerHTML = `
            <select onchange="cambiarMedioFilaPagoCobro(${idx}, this.value)" style="width: 100%; padding: 8px 10px; border: 1px solid #d4a347; border-radius: 6px; font-size: 13.5px; font-weight: 600; color: #2C2C2C; background: #fff; cursor: pointer; outline: none;">
                ${opcionesHtml}
            </select>
            <div style="position: relative; display: flex; align-items: center;">
                <span style="position: absolute; left: 10px; color: #777; font-weight: 600; font-size: 13px; pointer-events: none;">$</span>
                <input type="number" id="inputMontoPagoCobro_${idx}" min="0" step="100" placeholder="0" value="${valorInput}" oninput="actualizarMontoFilaPagoCobro(${idx}, this.value)" style="width: 100%; padding: 8px 10px 8px 24px; text-align: right; border: 1px solid #d4a347; border-radius: 6px; font-size: 13.5px; font-weight: 600; color: #2C2C2C; background: #fff; outline: none;">
            </div>
            <button type="button" class="btn-icon" onclick="quitarFilaPagoCobro(${idx})" title="Quitar este medio de pago" style="padding: 7px 9px; color: #dc3545; border-color: #f5c6cb; background: #fff;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
        `;
        contenedor.appendChild(rowDiv);
    });

    actualizarEstadoBotonDividirCobro();
    actualizarResumenBalancePagosCobro();
}

function cambiarMedioFilaPagoCobro(idx, nuevoIdStr) {
    const nuevoId = parseInt(nuevoIdStr, 10);
    if (!filasPagosCobro[idx] || isNaN(nuevoId)) return;

    const duplicado = filasPagosCobro.some((f, i) => i !== idx && parseInt(f.idMedioPago, 10) === nuevoId);
    if (duplicado) {
        mostrarNotificacion("Ese medio de pago ya está seleccionado en otra fila.", "warning");
        renderizarFilasPagosCobro();
        return;
    }

    filasPagosCobro[idx].idMedioPago = nuevoId;
    renderizarFilasPagosCobro();
}

function actualizarMontoFilaPagoCobro(idx, valorStr) {
    if (!filasPagosCobro[idx]) return;
    filasPagosCobro[idx].monto = valorStr === '' ? '' : (parseFloat(valorStr) || 0);

    const totalFinal = calcularTotalFinalCobroActual();
    const ultimoIdx = filasPagosCobro.length - 1;

    if (idx < ultimoIdx) {
        const sumaPrevias = filasPagosCobro
            .slice(0, ultimoIdx)
            .reduce((acc, f) => acc + (parseFloat(f.monto) || 0), 0);
        const resto = Math.round((totalFinal - sumaPrevias) * 100) / 100;
        const nuevoUltimoMonto = resto >= 0 ? resto : 0;
        filasPagosCobro[ultimoIdx].monto = nuevoUltimoMonto;
        const inputUltimo = document.getElementById(`inputMontoPagoCobro_${ultimoIdx}`);
        if (inputUltimo) {
            inputUltimo.value = nuevoUltimoMonto;
        }
    }

    actualizarResumenBalancePagosCobro();
}

function quitarFilaPagoCobro(idx) {
    if (idx < 0 || idx >= filasPagosCobro.length) return;
    filasPagosCobro.splice(idx, 1);

    if (filasPagosCobro.length <= 1) {
        const selectSimple = document.getElementById('selectMedioPago');
        if (selectSimple && filasPagosCobro[0]?.idMedioPago) {
            selectSimple.value = String(filasPagosCobro[0].idMedioPago);
        }
        resetearPagosCobroModoSimple();
        return;
    }

    renderizarFilasPagosCobro();
}

function completarRestoUltimoPagoCobro() {
    if (filasPagosCobro.length < 2) return;
    const totalFinal = calcularTotalFinalCobroActual();
    const ultimoIdx = filasPagosCobro.length - 1;
    const sumaPrevias = filasPagosCobro
        .slice(0, ultimoIdx)
        .reduce((acc, f) => acc + (parseFloat(f.monto) || 0), 0);
    const resto = Math.round((totalFinal - sumaPrevias) * 100) / 100;
    if (resto <= 0) {
        mostrarNotificacion("Las filas anteriores ya cubren o superan el total a cobrar.", "warning");
        return;
    }
    filasPagosCobro[ultimoIdx].monto = resto;
    renderizarFilasPagosCobro();
}

function validarEstadoPagosDivididos(filas, totalEsperado) {
    const ids = new Set();
    let tieneMontoInvalido = false;
    let tieneDuplicado = false;
    let suma = 0;

    for (const f of filas) {
        const idMP = parseInt(f.idMedioPago, 10);
        const m = Math.round((parseFloat(f.monto) || 0) * 100) / 100;
        if (!idMP || isNaN(idMP) || ids.has(idMP)) {
            tieneDuplicado = true;
        }
        ids.add(idMP);
        if (totalEsperado > 0 && m <= 0) {
            tieneMontoInvalido = true;
        }
        suma += m;
    }

    suma = Math.round(suma * 100) / 100;
    const diferencia = Math.round((totalEsperado - suma) * 100) / 100;
    const cuadraSuma = Math.abs(diferencia) <= 0.01;
    const esValido = cuadraSuma && !tieneMontoInvalido && !tieneDuplicado;

    return { esValido, suma, diferencia, cuadraSuma, tieneMontoInvalido, tieneDuplicado };
}

function generarHtmlEstadoBalancePagos(estadoVal, totalEsperado, fnCompletarRestoNombre) {
    if (estadoVal.tieneDuplicado) {
        return `
            <div style="display: flex; align-items: center; gap: 7px; padding: 8px 10px; border-radius: 6px; background: #fff5f5; border: 1px solid #f5c6cb; color: #c62828; font-size: 12.5px; font-weight: 600;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
                <span>No se puede repetir el mismo medio de pago.</span>
            </div>
        `;
    }

    if (estadoVal.cuadraSuma && !estadoVal.tieneMontoInvalido) {
        return `
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 7px; padding: 8px 10px; border-radius: 6px; background: #e8f5e9; border: 1px solid #c8e6c9; color: #2e7d32; font-size: 12.5px; font-weight: 600;">
                <span style="display: inline-flex; align-items: center; gap: 6px;">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
                    Total cubierto correctamente ($${totalEsperado.toLocaleString('es-AR')})
                </span>
            </div>
        `;
    }

    if (estadoVal.diferencia > 0.01) {
        const btnAccion = fnCompletarRestoNombre
            ? `<button type="button" onclick="${fnCompletarRestoNombre}()" style="background: #fff; border: 1px solid #d4a347; color: #6b521e; padding: 3px 8px; border-radius: 4px; font-size: 11.5px; font-weight: 700; cursor: pointer; white-space: nowrap;">Completar resto</button>`
            : '';
        return `
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 10px; border-radius: 6px; background: #fff8e1; border: 1px solid #ffe082; color: #856404; font-size: 12.5px; font-weight: 600;">
                <span style="display: inline-flex; align-items: center; gap: 6px;">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
                    Faltan asignar $${estadoVal.diferencia.toLocaleString('es-AR')}
                </span>
                ${btnAccion}
            </div>
        `;
    }

    if (estadoVal.diferencia < -0.01) {
        const exceso = Math.abs(estadoVal.diferencia);
        const btnAccion = fnCompletarRestoNombre
            ? `<button type="button" onclick="${fnCompletarRestoNombre}()" style="background: #fff; border: 1px solid #f5c6cb; color: #c62828; padding: 3px 8px; border-radius: 4px; font-size: 11.5px; font-weight: 700; cursor: pointer; white-space: nowrap;">Ajustar último</button>`
            : '';
        return `
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 10px; border-radius: 6px; background: #fff5f5; border: 1px solid #f5c6cb; color: #c62828; font-size: 12.5px; font-weight: 600;">
                <span style="display: inline-flex; align-items: center; gap: 6px;">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
                    Supera el total por $${exceso.toLocaleString('es-AR')}
                </span>
                ${btnAccion}
            </div>
        `;
    }

    return `
        <div style="display: flex; align-items: center; gap: 7px; padding: 8px 10px; border-radius: 6px; background: #fff8e1; border: 1px solid #ffe082; color: #856404; font-size: 12.5px; font-weight: 600;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
            <span>Cada medio de pago seleccionado debe tener un monto mayor a $0.</span>
        </div>
    `;
}

function actualizarResumenBalancePagosCobro() {
    const resumenDiv = document.getElementById('resumenBalancePagosCobro');
    const btnCobrar = document.getElementById('btnConfirmarCobro');
    if (!resumenDiv) return;

    if (filasPagosCobro.length < 2) {
        resumenDiv.style.display = 'none';
        resumenDiv.innerHTML = '';
        return;
    }

    const totalFinal = calcularTotalFinalCobroActual();
    const estadoVal = validarEstadoPagosDivididos(filasPagosCobro, totalFinal);

    resumenDiv.style.display = 'block';
    resumenDiv.innerHTML = generarHtmlEstadoBalancePagos(estadoVal, totalFinal, 'completarRestoUltimoPagoCobro');

    if (btnCobrar && estadoTurnoModalCobroActual !== 'Pagado' && estadoTurnoModalCobroActual !== 'Cancelado') {
        btnCobrar.disabled = !estadoVal.esValido;
        btnCobrar.style.background = estadoVal.esValido ? '#28a745' : '#95c9a3';
        btnCobrar.style.cursor = estadoVal.esValido ? 'pointer' : 'not-allowed';
    }
}

function recalcularTotalCobro() {
    let sumaExtras = 0;
    
    const checkboxes = document.querySelectorAll('.check-extra:checked');
    checkboxes.forEach(chk => {
        sumaExtras += parseFloat(chk.value) || 0;
    });

    const descuentoInput = document.getElementById('descuentoCobroInput').value;
    const descuento = descuentoInput ? parseFloat(descuentoInput) : 0;

    const recargoInput = document.getElementById('recargoCobroInput').value; 
    const recargo = recargoInput ? parseFloat(recargoInput) : 0; 

    const senaInput = document.getElementById('senaDetalleInput').value;
    const senaAbonada = senaInput ? parseFloat(senaInput) : 0;

    let totalFinal = precioBaseActual + sumaExtras + recargo - descuento - senaAbonada;
    
    if (totalFinal < 0) totalFinal = 0;
    totalFinal = Math.round(totalFinal * 100) / 100;

    document.getElementById('totalFinalCobro').textContent = `$${totalFinal.toLocaleString('es-AR')}`;

    actualizarEstilosYExplicacionDescuento(sumaExtras, descuento);

    if (filasPagosCobro.length >= 2) {
        if (totalFinal <= 0) {
            resetearPagosCobroModoSimple();
        } else {
            const ultimoIdx = filasPagosCobro.length - 1;
            const sumaPrevias = filasPagosCobro
                .slice(0, ultimoIdx)
                .reduce((acc, f) => acc + (parseFloat(f.monto) || 0), 0);
            const resto = Math.round((totalFinal - sumaPrevias) * 100) / 100;
            if (resto >= 0) {
                filasPagosCobro[ultimoIdx].monto = resto;
            }
            renderizarFilasPagosCobro();
        }
    } else {
        actualizarEstadoBotonDividirCobro();
    }
}

const inputDescuento = document.getElementById('descuentoCobroInput');
if (inputDescuento) {
    inputDescuento.addEventListener('input', recalcularTotalCobro);
}

const inputSenaDetalle = document.getElementById('senaDetalleInput');
if (inputSenaDetalle) {
    inputSenaDetalle.addEventListener('input', recalcularTotalCobro);
}

async function confirmarCobroTurno() {
    if (obtenerRolSesion() === 'Empleada') {
        mostrarNotificacion("No tienes permisos para cobrar turnos.", "error");
        return;
    }
    const idTurno = document.getElementById('idTurnoCobroOculto').value;
    const medioPago = document.getElementById('selectMedioPago').value;
    
    // Si el usuario escribió un color en el input y no presionó Enter, agregarlo como chip
    const inputColor = document.getElementById('inputNuevoColor');
    if (inputColor && inputColor.value.trim()) {
        agregarChipColor(inputColor.value.trim());
        inputColor.value = '';
    }

    const coloresFinales = document.getElementById('coloresGuardados')?.value || '';
    const comentario = document.getElementById('comentarioAdminInput')?.value || '';

    const descuentoInput = document.getElementById('descuentoCobroInput').value;
    const descuento = descuentoInput ? parseFloat(descuentoInput) : 0;

    const recargoInput = document.getElementById('recargoCobroInput').value; 
    const recargo = recargoInput ? parseFloat(recargoInput) : 0; 
    
    const senaInput = document.getElementById('senaDetalleInput').value;
    const senaAbonada = senaInput ? parseFloat(senaInput) : 0;
    
    const extrasSeleccionados = [];
    let sumaExtras = 0;
    
    const checkboxes = document.querySelectorAll('.check-extra:checked');
    checkboxes.forEach(chk => {
        extrasSeleccionados.push(parseInt(chk.getAttribute('data-id')));
        sumaExtras += parseFloat(chk.value);
    });

    let totalFinal = precioBaseActual + sumaExtras + recargo - descuento - senaAbonada;
    if (totalFinal < 0) totalFinal = 0;
    totalFinal = Math.round(totalFinal * 100) / 100;

    let pagosParaEnviar = [];
    if (filasPagosCobro.length >= 2) {
        const val = validarEstadoPagosDivididos(filasPagosCobro, totalFinal);
        if (val.tieneDuplicado) {
            mostrarNotificacion("No se puede seleccionar dos veces el mismo medio de pago.", "error");
            return;
        }
        if (val.tieneMontoInvalido) {
            mostrarNotificacion("Cada medio de pago utilizado debe tener un monto mayor a $0.", "error");
            return;
        }
        if (!val.cuadraSuma) {
            mostrarNotificacion("La suma de los medios de pago debe coincidir exactamente con el total a cobrar.", "error");
            return;
        }
        pagosParaEnviar = filasPagosCobro.map(f => ({
            idMedioPago: parseInt(f.idMedioPago, 10),
            monto: Math.round((parseFloat(f.monto) || 0) * 100) / 100
        }));
    } else {
        const idUnico = parseInt(medioPago, 10);
        if (!idUnico || isNaN(idUnico)) {
            mostrarNotificacion("Seleccioná un medio de pago válido.", "error");
            return;
        }
        pagosParaEnviar = [{ idMedioPago: idUnico, monto: totalFinal }];
    }

    const resumenPagosTexto = pagosParaEnviar.length === 1
        ? obtenerNombreMedioPagoPorId(pagosParaEnviar[0].idMedioPago)
        : pagosParaEnviar
            .map(p => `${obtenerNombreMedioPagoPorId(p.idMedioPago)} ($${p.monto.toLocaleString('es-AR')})`)
            .join(' + ');

    const decisionFidelidad = obtenerDecisionFidelidadCobro();
    let resumenFidelidadTexto = 'No suma sello en este cobro';
    if (decisionFidelidad.sumarSello && decisionFidelidad.reiniciarRachaPrevia) {
        resumenFidelidadTexto = 'Reinicia tarjeta y suma sello (1/10)';
    } else if (decisionFidelidad.sumarSello) {
        resumenFidelidadTexto = `Suma sello del mes (pasa a ${decisionFidelidad.slotObjetivo}/10)`;
    } else if (estadoFidelidadCobroActual && estadoFidelidadCobroActual.yaTieneSelloEsteMes) {
        resumenFidelidadTexto = `Ya tenía su sello del mes (${estadoFidelidadCobroActual.cantidadSellos}/10)`;
    }

    let detalleDescuentoHtml = '';
    if (descuento > 0) {
        const esFidelidad = (tipoDescuentoCobroActual === 'Fidelidad');
        const descTexto = esFidelidad ? 'Fidelidad / Salón (no afecta comisión)' : 'Promoción especial (afecta comisión)';
        const baseComisionable = esFidelidad 
            ? (precioBaseActual + sumaExtras) 
            : Math.max(0, precioBaseActual + sumaExtras - descuento);
        detalleDescuentoHtml = `
            <div><strong>Descuento:</strong> -$${descuento.toLocaleString('es-AR')} <span style="font-size: 12px; color: #666;">(${descTexto})</span></div>
            <div><strong>Base comisionable:</strong> <span style="color: #2e7d32; font-weight: 600;">$${baseComisionable.toLocaleString('es-AR')}</span></div>
        `;
    }

    const resumenHtml = `
        ¿Estás segura de que deseás confirmar y cobrar este turno?
        <div style="margin-top: 14px; padding: 12px 16px; background: #f8f9fa; border: 1px solid #e9ecef; border-radius: 8px; text-align: left; font-size: 14px; line-height: 1.7; color: #333;">
            <div><strong>Clienta:</strong> ${clientaActualCobro}</div>
            <div><strong>Servicio:</strong> ${servicioActualCobro}</div>
            <div><strong>Empleada:</strong> ${empleadaActualCobro}</div>
            <div><strong>Fidelidad:</strong> <span style="color: #856404; font-weight: 600;">${resumenFidelidadTexto}</span></div>
            <div><strong>Medio de pago:</strong> ${resumenPagosTexto}</div>
            ${detalleDescuentoHtml}
            <div style="margin-top: 6px; padding-top: 6px; border-top: 1px dashed #dcdcdc; font-size: 15px;">
                <strong>Monto a cobrar:</strong> <span style="color: #28a745; font-weight: 700;">$${totalFinal.toLocaleString('es-AR')}</span>
            </div>
        </div>
    `;

    const confirma = await pedirConfirmacion(resumenHtml, {
        esHtml: true,
        colorBoton: '#28a745',
        textoBoton: 'Sí, cobrar turno'
    });
    if (!confirma) return;

    const datosCobro = {
        idTurno: parseInt(idTurno),
        montoTotal: totalFinal,
        idMedioPago: pagosParaEnviar[0].idMedioPago,
        pagos: pagosParaEnviar,
        descuento: descuento,
        tipoDescuento: (descuento > 0) ? tipoDescuentoCobroActual : 'Ninguno',
        descuentoAfectaComision: (descuento > 0 && tipoDescuentoCobroActual === 'Promocion'),
        recargo: recargo, 
        extras: extrasSeleccionados,
        color: coloresFinales,
        comentarioAdmin: comentario,
        sumarSello: decisionFidelidad.sumarSello,
        reiniciarRachaPrevia: decisionFidelidad.reiniciarRachaPrevia
    };

    try {
        const token = obtenerTokenSesion();
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const respuesta = await fetch('/api/cobrar-turno', {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(datosCobro)
        });

        if (respuesta.ok) {
            mostrarNotificacion("¡Cobro registrado con éxito!", "success"); 
            cerrarModalDetalleTurno();

            setTimeout(() => {
                window.location.reload();
            }, 1500);
        } else {
            let errorMsg = "Hubo un error al intentar cobrar.";
            try {
                const resErr = await respuesta.json();
                if (resErr && resErr.error) errorMsg = resErr.error;
            } catch (e) {}
            mostrarNotificacion(errorMsg, "error");
        }
    } catch (error) {
        console.error("Error conectando con el servidor:", error);
        mostrarNotificacion("Error de conexión con el servidor.", "error");
    }
}

async function guardarSenaIndependiente() {
    if (obtenerRolSesion() === 'Empleada') {
        mostrarNotificacion("No tienes permisos para modificar señas.", "error");
        return;
    }
    const idTurno = document.getElementById('idTurnoCobroOculto').value;
    const inputSena = document.getElementById('senaDetalleInput');
    const nuevaSena = parseFloat(inputSena.value) || 0;
    
    let nombreClienta = document.getElementById('nombreClientaCobro').textContent;
    nombreClienta = nombreClienta.replace('Clienta: ', '').trim();

    if (!idTurno) return;

    try {
        const token = obtenerTokenSesion();
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const respuesta = await fetch(`/api/turnos/${idTurno}/sena`, {
            method: 'PUT',
            headers: headers,
            body: JSON.stringify({ 
                Sena_Monto: nuevaSena, 
                Nombre_Clienta: nombreClienta 
            })
        });

        if (respuesta.ok) {
            mostrarNotificacion("¡Seña actualizada y registrada en Ingresos!", "success");
            
            const textoSena = document.getElementById('textoDetalleSena');
            if(textoSena) textoSena.textContent = `Seña abonada: -$${nuevaSena.toLocaleString('es-AR')}`;
            
        } else {
            let errorMsg = "Error al guardar la seña.";
            try {
                const resErr = await respuesta.json();
                if (resErr && resErr.error) errorMsg = resErr.error;
            } catch (e) {}
            mostrarNotificacion(errorMsg, "error");
        }
    } catch (error) {
        console.error("Error guardando la seña:", error);
        mostrarNotificacion("Error de conexión.", "error");
    }
}

// ==========================================================================
// 6. MÓDULO DE CLIENTAS (CRM, Retención e Historial Estético)
// ==========================================================================

let listaGlobalClientas = []; 
const modal = document.getElementById('modalNuevaClienta');
const inputBuscador = document.getElementById('buscadorClientas');

if (modal) {
    modal.addEventListener('click', function(e) {
        if(e.target === modal) cerrarModal();
    });
}

function abrirModal() {
    if (modal) modal.classList.add('active');
}

function cerrarModal() {
    if (modal) modal.classList.remove('active');
}

function prepararNuevaClienta() {
    document.getElementById('idClientaOculto').value = ''; 
    document.getElementById('nombreInput').value = '';
    document.getElementById('apellidoInput').value = '';
    document.getElementById('cumpleInput').value = '';
    document.getElementById('telefonoInput').value = '';
    document.getElementById('obsInput').value = '';    
    document.getElementById('tituloModalClienta').textContent = 'Registre un nuevo Cliente';
    document.getElementById('btnGuardarClienta').textContent = 'Registrar';
    const btnEliminar = document.getElementById('btnEliminarClientaModal');
    if (btnEliminar) btnEliminar.style.display = 'none';
    limpiarAvisoDuplicadosClienta();
    
    abrirModal();
}

function abrirModalEditarClienta(id, nombre, apellido, fechaNac, telefono, observacion) {
    document.getElementById('idClientaOculto').value = id; 
    document.getElementById('nombreInput').value = nombre;
    document.getElementById('apellidoInput').value = apellido;
    
    if (fechaNac && fechaNac !== 'null' && fechaNac !== 'undefined') {
        document.getElementById('cumpleInput').value = fechaNac.split('T')[0];
    } else {
        document.getElementById('cumpleInput').value = '';
    }

    document.getElementById('telefonoInput').value = (telefono === 'null' || !telefono || telefono === 'undefined') ? '' : telefono;
    document.getElementById('obsInput').value = (observacion === 'null' || !observacion || observacion === 'undefined') ? '' : observacion;    
    document.getElementById('tituloModalClienta').textContent = 'Editar Clienta';
    document.getElementById('btnGuardarClienta').textContent = 'Actualizar';
    const btnEliminar = document.getElementById('btnEliminarClientaModal');
    if (btnEliminar) {
        btnEliminar.style.display = (obtenerRolSesion() !== 'Empleada') ? 'inline-flex' : 'none';
    }
    actualizarAvisoDuplicadosClienta();
    
    abrirModal();
}

function cerrarModalPerfil() {
    const modalPerfil = document.getElementById('modalPerfilClienta');
    if (modalPerfil) {
        modalPerfil.classList.remove('active');
    }
}

window.addEventListener('click', function(e) {
    const modalPerfil = document.getElementById('modalPerfilClienta');
    if (e.target === modalPerfil) {
        cerrarModalPerfil();
    }
});

let sellosPerfilClientaActual = [];

async function verPerfilClienta(idClienta, nombre, apellido) {
    document.getElementById('nombrePerfilClienta').textContent = `Perfil de ${nombre} ${apellido}`;
    const inputIdPerfil = document.getElementById('idClientaPerfilOculto');
    if (inputIdPerfil) inputIdPerfil.value = idClienta;

    cerrarEditorSelloPerfil();
    cargarFidelidadPerfilClienta(idClienta);
    if (typeof cargarAlertasEnPerfilClienta === 'function') {
        cargarAlertasEnPerfilClienta(idClienta);
    }
    
    const listaHistorial = document.getElementById('listaHistorialClienta');
    listaHistorial.innerHTML = '<p style="text-align:center; color:#888;">Cargando historial...</p>';
    
    const modalPerfil = document.getElementById('modalPerfilClienta');
    if (modalPerfil) {
        modalPerfil.classList.add('active');
    }

    try {
        const respuesta = await fetch(`/api/clientas/${idClienta}/historial`);
        const historial = await respuesta.json();

        listaHistorial.innerHTML = ''; 

        if (historial.length === 0) {
            listaHistorial.innerHTML = '<p style="text-align:center; color:#888; margin-top:20px;">Esta clienta aún no tiene turnos registrados.</p>';
            return;
        }

        historial.forEach(turno => {
            const fechaObj = new Date(turno.Fecha_Hora);
            const fechaLimpia = fechaObj.toLocaleDateString('es-AR');
            const horaLimpia = fechaObj.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });

            let tagsHTML = '';
            if (turno.Color) {
                const detalles = turno.Color.split(' | ');
                detalles.forEach(detalle => {
                    if(detalle.trim() !== '') {
                        tagsHTML += `<span style="background: #f0e6d2; color: #8b6d3b; padding: 4px 8px; border-radius: 12px; font-size: 11px; font-weight: 500; margin-right: 5px; display: inline-block; margin-top: 8px;">${detalle.trim()}</span>`;
                    }
                });
            }

            let notaHTML = '';
            if (turno.Comentario_Admin) {
                notaHTML = `
                    <div style="background: #fff8e1; border-left: 3px solid #ffeeba; padding: 8px 12px; margin-top: 10px; border-radius: 4px; font-size: 12px; color: #856404;">
                        <span style="font-weight: 700; display: block; margin-bottom: 3px;">Nota Interna (Admin):</span>
                        ${turno.Comentario_Admin}
                    </div>
                `;
            }

            const esCancelado = turno.Estado === 'Cancelado';
            const badgeCancelado = esCancelado 
                ? `<span style="background: #f8d7da; color: #721c24; padding: 2px 8px; border-radius: 10px; font-size: 11px; font-weight: 700; border: 1px solid #f5c6cb; margin-left: 8px;">Cancelado</span>` 
                : '';
            const colorBorde = esCancelado ? '#dc3545' : 'var(--mostaza)';
            const fondoTarjeta = esCancelado ? '#fff5f5' : '#f9f9f9';

            const itemHTML = `
                <div style="background-color: ${fondoTarjeta}; border-left: 4px solid ${colorBorde}; padding: 10px 15px; margin-bottom: 10px; border-radius: 4px;">
                    <div style="font-weight: bold; color: #333; margin-bottom: 5px; display: flex; align-items: center;">
                        <span>${turno.Nombre_Servicio}</span>
                        ${badgeCancelado}
                    </div>
                    <div style="font-size: 13px; color: #666; display: flex; justify-content: space-between;">
                        <span>Fecha: ${fechaLimpia} a las ${horaLimpia} hs</span>
                        <span>Profesional: ${turno.Nombre_Ap}</span>
                    </div>
                    <div>
                        ${tagsHTML}
                    </div>
                    ${notaHTML}
                </div>
            `;
            listaHistorial.innerHTML += itemHTML;
        });

    } catch (error) {
        console.error("Error cargando historial:", error);
        listaHistorial.innerHTML = '<p style="text-align:center; color:#d9534f;">Hubo un error al cargar los datos.</p>';
    }
}

async function cargarFidelidadPerfilClienta(idClienta) {
    const grilla = document.getElementById('grillaFidelidadPerfil');
    const contador = document.getElementById('contadorSellosPerfil');
    const linkPublico = document.getElementById('linkTarjetaPublicaPerfil');
    if (!grilla) return;

    grilla.innerHTML = '<div style="text-align: center; color: white; font-size: 13px; padding: 12px;">Cargando sellos...</div>';

    try {
        const res = await fetch(`/api/clientas/${idClienta}/fidelidad`);
        if (!res.ok) throw new Error('Error al obtener fidelidad');
        const data = await res.json();

        sellosPerfilClientaActual = data.sellos || [];
        const cant = Number(data.cantidadSellos || 0);

        if (contador) {
            contador.textContent = `${cant}/10 visitas`;
        }

        if (linkPublico) {
            const telLimpio = data.telefonoClienta ? String(data.telefonoClienta).replace(/\D/g, '') : '';
            linkPublico.href = telLimpio ? `tarjeta.html?tel=${encodeURIComponent(telLimpio)}` : 'tarjeta.html';
            linkPublico.style.display = 'inline-flex';
        }

        renderizarGrillaFidelidadPerfil(sellosPerfilClientaActual);
    } catch (err) {
        console.error("Error cargando tarjeta de fidelidad en perfil:", err);
        grilla.innerHTML = '<div style="text-align: center; color: #fff; font-size: 12.5px; padding: 10px;">No se pudo cargar la tarjeta de fidelidad.</div>';
    }
}

function renderizarGrillaFidelidadPerfil(sellos = []) {
    const grilla = document.getElementById('grillaFidelidadPerfil');
    if (!grilla) return;

    const mapaSellos = {};
    sellos.forEach(s => {
        mapaSellos[Number(s.Numero_Slot)] = s;
    });

    const construirFila = (inicioSlot, finSlot, textoPremio) => {
        let circulosHTML = '';
        for (let slot = inicioSlot; slot <= finSlot; slot++) {
            const sello = mapaSellos[slot];
            if (sello) {
                const fechaTexto = sello.Fecha_Formateada || (sello.Fecha_Sello ? `${sello.Fecha_Sello.slice(8, 10)}/${sello.Fecha_Sello.slice(5, 7)}` : '✓');
                circulosHTML += `
                    <button type="button" onclick="abrirEditorSelloPerfil(${slot})" title="Sello #${slot} (${sello.Fecha_Sello}) - Click para editar o quitar"
                        style="width: 50px; height: 50px; border-radius: 50%; background: #ffffff; border: 2px solid #6b521e; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; box-shadow: 0 3px 6px rgba(0,0,0,0.16); transition: transform 0.15s ease; padding: 0; position: relative;">
                        <span style="font-size: 9px; font-weight: 700; color: #999; line-height: 1; margin-bottom: 2px;">#${slot}</span>
                        <span style="font-size: 12px; font-weight: 800; color: #2C2C2C; font-style: italic; letter-spacing: -0.3px; transform: rotate(-6deg);">${fechaTexto}</span>
                    </button>
                `;
            } else {
                circulosHTML += `
                    <button type="button" onclick="abrirEditorSelloPerfil(${slot})" title="Casillero #${slot} vacío - Click para cargar fecha manual"
                        style="width: 50px; height: 50px; border-radius: 50%; background: rgba(255,255,255,0.88); border: 2px dashed rgba(107,82,30,0.35); display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; transition: all 0.15s ease; padding: 0;">
                        <span style="font-size: 10px; font-weight: 700; color: #8b6d3b;">${slot}</span>
                        <span style="font-size: 12px; color: #b59449; line-height: 1;">+</span>
                    </button>
                `;
            }
        }

        return `
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                <div style="display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; justify-content: space-between; flex: 1;">
                    ${circulosHTML}
                </div>
                <div style="min-width: 52px; text-align: center; background: rgba(255,255,255,0.22); border: 1.5px solid rgba(255,255,255,0.85); color: #ffffff; font-weight: 800; font-size: 12.5px; padding: 6px 6px; border-radius: 8px; letter-spacing: 0.3px; text-shadow: 0 1px 2px rgba(0,0,0,0.2);">
                    ${textoPremio}
                </div>
            </div>
        `;
    };

    grilla.innerHTML = `
        <div style="display: flex; flex-direction: column; gap: 12px;">
            ${construirFila(1, 5, '50%')}
            ${construirFila(6, 10, '100%')}
        </div>
    `;
}

function abrirEditorSelloPerfil(numeroSlot) {
    const panel = document.getElementById('panelEdicionSelloPerfil');
    const titulo = document.getElementById('tituloSlotSeleccionadoPerfil');
    const inputSlot = document.getElementById('slotSeleccionadoPerfilInput');
    const inputFecha = document.getElementById('fechaSelloManualInput');
    const btnQuitar = document.getElementById('btnQuitarSelloPerfil');

    if (!panel || !inputSlot || !inputFecha) return;

    inputSlot.value = numeroSlot;
    const selloExistente = (sellosPerfilClientaActual || []).find(s => Number(s.Numero_Slot) === Number(numeroSlot));

    const hoy = new Date();
    const hoyISO = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;

    if (selloExistente) {
        if (titulo) titulo.textContent = `Editar o quitar Sello #${numeroSlot}`;
        inputFecha.value = (selloExistente.Fecha_Sello || '').split('T')[0] || hoyISO;
        if (btnQuitar) btnQuitar.style.display = 'inline-block';
    } else {
        if (titulo) titulo.textContent = `Cargar Sello Manual en Casillero #${numeroSlot}`;
        inputFecha.value = hoyISO;
        if (btnQuitar) btnQuitar.style.display = 'none';
    }

    panel.style.display = 'block';
    inputFecha.focus();
}

function cerrarEditorSelloPerfil() {
    const panel = document.getElementById('panelEdicionSelloPerfil');
    if (panel) panel.style.display = 'none';
}

async function guardarSelloManualPerfil() {
    const idClienta = document.getElementById('idClientaPerfilOculto')?.value;
    const numeroSlot = document.getElementById('slotSeleccionadoPerfilInput')?.value;
    const fechaSello = document.getElementById('fechaSelloManualInput')?.value;

    if (!idClienta || !numeroSlot || !fechaSello) {
        mostrarNotificacion("Seleccioná una fecha válida para guardar el sello.", "warning");
        return;
    }

    try {
        const res = await fetch(`/api/clientas/${idClienta}/fidelidad/sello`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                numeroSlot: parseInt(numeroSlot, 10),
                fechaSello
            })
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok) {
            mostrarNotificacion(data.message || `Sello #${numeroSlot} guardado.`, "success");
            cerrarEditorSelloPerfil();
            await cargarFidelidadPerfilClienta(idClienta);
        } else {
            mostrarNotificacion(data.error || "No se pudo guardar el sello.", "error");
        }
    } catch (err) {
        console.error("Error guardando sello manual:", err);
        mostrarNotificacion("Error de conexión con el servidor.", "error");
    }
}

async function quitarSelloManualPerfil() {
    const idClienta = document.getElementById('idClientaPerfilOculto')?.value;
    const numeroSlot = document.getElementById('slotSeleccionadoPerfilInput')?.value;
    if (!idClienta || !numeroSlot) return;

    try {
        const res = await fetch(`/api/clientas/${idClienta}/fidelidad/sello`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                numeroSlot: parseInt(numeroSlot, 10),
                accion: 'eliminar'
            })
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok) {
            mostrarNotificacion(data.message || `Sello #${numeroSlot} quitado.`, "success");
            cerrarEditorSelloPerfil();
            await cargarFidelidadPerfilClienta(idClienta);
        } else {
            mostrarNotificacion(data.error || "No se pudo quitar el sello.", "error");
        }
    } catch (err) {
        console.error("Error quitando sello manual:", err);
        mostrarNotificacion("Error de conexión con el servidor.", "error");
    }
}

async function reiniciarTarjetaDesdePerfil() {
    const idClienta = document.getElementById('idClientaPerfilOculto')?.value;
    if (!idClienta) return;

    const confirmar = await pedirConfirmacion(
        "¿Estás segura de que deseás reiniciar la Tarjeta de Fidelidad de esta clienta? Todos los sellos actuales pasarán al historial y la tarjeta volverá a 0/10.",
        {
            colorBoton: '#dc3545',
            textoBoton: 'Sí, reiniciar tarjeta'
        }
    );
    if (!confirmar) return;

    try {
        const res = await fetch(`/api/clientas/${idClienta}/fidelidad/reiniciar`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok) {
            mostrarNotificacion(data.message || "Tarjeta reiniciada con éxito.", "success");
            cerrarEditorSelloPerfil();
            await cargarFidelidadPerfilClienta(idClienta);
        } else {
            mostrarNotificacion(data.error || "No se pudo reiniciar la tarjeta.", "error");
        }
    } catch (err) {
        console.error("Error reiniciando tarjeta:", err);
        mostrarNotificacion("Error de conexión con el servidor.", "error");
    }
}

async function cargarClientas() {
    try {
        const respuesta = await fetch('/api/clientas');
        listaGlobalClientas = await respuesta.json();
        aplicarFiltroClientas();
    } catch (error) {
        console.error("Error conectando con la API de clientas:", error);
    }
}

function actualizarContadorYBusquedaClientas() {
    const totalEl = document.getElementById('totalClientasRegistradas');
    const filtradasEl = document.getElementById('contadorClientasFiltradas');
    const numeroPantallaEl = document.getElementById('numeroClientasEnPantalla');
    const selectRetencion = document.getElementById('filtroRetencionClientas');
    const buscadorEl = document.getElementById('buscadorClientas');
    const tbodyLista = document.getElementById('tablaClientasBody');

    const totalRegistradas = Array.isArray(listaGlobalClientas) ? listaGlobalClientas.length : 0;
    if (totalEl) {
        totalEl.textContent = totalRegistradas.toLocaleString('es-AR');
    }

    const textoBuscado = normalizarTextoBusqueda(buscadorEl ? buscadorEl.value : '');
    const tokens = textoBuscado ? textoBuscado.split(' ').filter(Boolean) : [];
    const filasClienta = document.querySelectorAll('#tablaClientasBody .item-clienta-busqueda');

    let visibles = 0;
    filasClienta.forEach(fila => {
        const celdaNombre = fila.querySelector('.nombre-para-buscar');
        const nombreNorm = normalizarTextoBusqueda(celdaNombre ? celdaNombre.textContent : '');
        const coincide = tokens.length === 0 || tokens.every(t => nombreNorm.includes(t));
        fila.style.display = coincide ? '' : 'none';
        if (coincide) visibles++;
    });

    const filaVaciaBusqueda = document.getElementById('filaSinResultadosBusquedaClientas');
    if (filasClienta.length > 0 && visibles === 0) {
        if (!filaVaciaBusqueda && tbodyLista) {
            const tr = document.createElement('tr');
            tr.id = 'filaSinResultadosBusquedaClientas';
            tr.innerHTML = `<td colspan="5" style="text-align:center; padding:30px; color:#888;">No hay clientas que coincidan con la búsqueda.</td>`;
            tbodyLista.appendChild(tr);
        }
    } else if (filaVaciaBusqueda) {
        filaVaciaBusqueda.remove();
    }

    if (filtradasEl) {
        const filtroRetencion = selectRetencion ? selectRetencion.value : 'todas';
        const hayFiltroActivo = (filtroRetencion && filtroRetencion !== 'todas') || tokens.length > 0;

        if (hayFiltroActivo) {
            if (numeroPantallaEl) {
                numeroPantallaEl.textContent = visibles.toLocaleString('es-AR');
            }
            filtradasEl.style.display = 'flex';
        } else {
            filtradasEl.style.display = 'none';
        }
    }
}

function agendarTurnoDesdeClientaId(idClienta) {
    const clienta = (listaGlobalClientas || []).find(c => String(c.Id_Clienta) === String(idClienta));
    if (!clienta) return;
    agendarTurnoRapido(clienta.Id_Clienta, clienta.Nombre || '', clienta.Apellido || '');
}

function verPerfilDesdeClientaId(idClienta) {
    const clienta = (listaGlobalClientas || []).find(c => String(c.Id_Clienta) === String(idClienta));
    if (!clienta) return;
    verPerfilClienta(clienta.Id_Clienta, clienta.Nombre || '', clienta.Apellido || '');
}

function editarClientaDesdeId(idClienta) {
    const clienta = (listaGlobalClientas || []).find(c => String(c.Id_Clienta) === String(idClienta));
    if (!clienta) return;
    abrirModalEditarClienta(
        clienta.Id_Clienta,
        clienta.Nombre || '',
        clienta.Apellido || '',
        clienta.Fecha_Nac || '',
        clienta.Telefono || '',
        clienta.Observacion || ''
    );
}

function renderizarClientas(clientasParaMostrar) {
    const tbodyLista = document.getElementById('tablaClientasBody');
    if (!tbodyLista) return;

    if (clientasParaMostrar.length === 0) {
        tbodyLista.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:30px; color:#888;">No hay clientas que coincidan con este filtro.</td></tr>`;
        actualizarContadorYBusquedaClientas();
        return;
    }

    const filasHTML = clientasParaMostrar.map(clienta => {
        let fechaNac = '-';
        if (clienta.Fecha_Nac) {
            const fechaLimpia = String(clienta.Fecha_Nac).split('T')[0];
            const partes = fechaLimpia.split('-');
            if (partes.length === 3) {
                const fechaLocal = new Date(Number(partes[0]), Number(partes[1]) - 1, Number(partes[2]), 12, 0, 0);
                fechaNac = fechaLocal.toLocaleDateString('es-AR', { day: '2-digit', month: 'long' });
            }
        }

        return `
            <tr class="item-clienta-busqueda" style="border-bottom: 1px solid #eee;">
                <td style="padding: 11px 14px; font-weight: bold; color: #333;" class="nombre-para-buscar">${clienta.Nombre || ''} ${clienta.Apellido || ''}</td>
                <td style="padding: 11px 14px;">${clienta.Telefono || '-'}</td>
                <td style="padding: 11px 14px;">${clienta.Observacion || '-'}</td>
                <td style="padding: 11px 14px;">${fechaNac}</td>
                <td style="padding: 11px 14px; text-align: center;">
                    <button class="btn-icon" style="color: var(--mostaza); font-weight: bold;" onclick="agendarTurnoDesdeClientaId(${Number(clienta.Id_Clienta)})">+ Turno</button>
                    <button class="btn-icon" title="Ver Historial" onclick="verPerfilDesdeClientaId(${Number(clienta.Id_Clienta)})">Ver</button>
                    <button class="btn-icon" title="Editar" onclick="editarClientaDesdeId(${Number(clienta.Id_Clienta)})">Editar</button>
                </td>
            </tr>
        `;
    }).join('');

    tbodyLista.innerHTML = filasHTML;
    actualizarContadorYBusquedaClientas();
}

function aplicarFiltroClientas() {
    const filtroElegido = document.getElementById('filtroRetencionClientas').value;
    const hoy = new Date();
    
    if (filtroElegido === 'todas') {
        renderizarClientas(listaGlobalClientas);
        return;
    }

    const clientasFiltradas = listaGlobalClientas.filter(clienta => {
        const fechaUltimoVisita = clienta.Fecha_Ultimo_Turno;
        if (!fechaUltimoVisita) return false;

        const fechaObj = new Date(fechaUltimoVisita);
        const milisegundos = hoy.getTime() - fechaObj.getTime();
        const diasPasados = Math.floor(milisegundos / (1000 * 60 * 60 * 24));

        if (filtroElegido === 'este_mes') {
            return fechaObj.getMonth() === hoy.getMonth() && fechaObj.getFullYear() === hoy.getFullYear();
        } 
        else if (filtroElegido === '15_dias') {
            return diasPasados >= 15 && diasPasados < 30;
        } 
        else if (filtroElegido === '30_dias') {
            return diasPasados >= 30 && diasPasados < 60;
        } 
        else if (filtroElegido === '60_dias') {
            return diasPasados >= 60;
        }
        
        return true;
    });

    renderizarClientas(clientasFiltradas);
}

async function guardarClienta() {
    const idOculto = document.getElementById('idClientaOculto').value;
    const inputNombre = document.getElementById('nombreInput');
    const inputApellido = document.getElementById('apellidoInput');
    const nombre = formatearNombrePropio(inputNombre.value);
    const apellido = formatearNombrePropio(inputApellido.value);
    inputNombre.value = nombre;
    inputApellido.value = apellido;
    const fechaNac = document.getElementById('cumpleInput').value;
    const telefono = document.getElementById('telefonoInput').value.trim();
    const observacion = document.getElementById('obsInput').value.trim();

    if (!nombre || !apellido) {
        mostrarNotificacion("¡Por favor completá el Nombre y el Apellido!", "warning");
        return; 
    }

    const clientaData = {
        Nombre: nombre,
        Apellido: apellido,
        Fecha_Nac: fechaNac ? fechaNac : null,
        Telefono: telefono ? telefono : null,
        Observacion: observacion ? observacion : null
    };

    const url = idOculto 
        ? `/api/clientas/${idOculto}` 
        : '/api/clientas';
        
    const metodoElegido = idOculto ? 'PUT' : 'POST';

    try {
        const respuesta = await fetch(url, {
            method: metodoElegido,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(clientaData)
        });

        if (respuesta.ok) {
            const mensajeExito = idOculto ? "¡Datos actualizados con éxito!" : "Clienta registrada con éxito.";
            mostrarNotificacion(mensajeExito, "success");
            cerrarModal(); 
            cargarClientas(); 
        } else {
            mostrarNotificacion("Hubo un error al guardar en la base de datos.", "error");
        }
    } catch (error) {
        console.error("Error en el envío:", error);
        mostrarNotificacion("No se pudo conectar con el servidor.", "error");
    }
}

// --- Detección de posibles clientas duplicadas en tiempo real (no bloqueante) ---
let panelDuplicadosClientaAbierto = false;
let panelDuplicadosExpressAbierto = false;

function formatearFechaCortaUltimoTurno(fechaRaw) {
    if (!fechaRaw) return '';
    const d = new Date(fechaRaw);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function coincideTokenEnCampo(textoCampo, token) {
    if (!textoCampo || !token) return false;
    const palabras = textoCampo.split(' ').filter(Boolean);
    if (token.length <= 3) {
        return palabras.some(p => p.startsWith(token));
    }
    return palabras.some(p => p.startsWith(token)) || textoCampo.includes(token);
}

function buscarPosiblesClientasDuplicadas(nombreTexto, apellidoTexto, idExcluir = null) {
    if (!Array.isArray(listaGlobalClientas) || listaGlobalClientas.length === 0) return [];

    const nomNorm = normalizarTextoBusqueda(nombreTexto);
    const apeNorm = normalizarTextoBusqueda(apellidoTexto);
    const nomValido = nomNorm.length >= 2;
    const apeValido = apeNorm.length >= 2;
    if (!nomValido && !apeValido) return [];

    const tokensNom = nomValido ? nomNorm.split(' ').filter(Boolean) : [];
    const tokensApe = apeValido ? apeNorm.split(' ').filter(Boolean) : [];
    const todosTokens = [...tokensNom, ...tokensApe];

    const coincidencias = [];

    listaGlobalClientas.forEach(c => {
        if (idExcluir && String(c.Id_Clienta) === String(idExcluir)) return;

        const cNom = normalizarTextoBusqueda(c.Nombre);
        const cApe = normalizarTextoBusqueda(c.Apellido);
        const cCompleto = `${cNom} ${cApe}`.trim();
        if (!cCompleto) return;

        let puntaje = 0;
        let motivo = '';

        const coincNomEnNom = nomValido && tokensNom.every(t => coincideTokenEnCampo(cNom, t));
        const coincApeEnApe = apeValido && tokensApe.every(t => coincideTokenEnCampo(cApe, t));
        const coincCruzada = nomValido && apeValido &&
            tokensNom.every(t => coincideTokenEnCampo(cApe, t)) &&
            tokensApe.every(t => coincideTokenEnCampo(cNom, t));
        const coincTodosEnCompleto = todosTokens.length > 0 && todosTokens.every(t => coincideTokenEnCampo(cCompleto, t));

        if (nomValido && apeValido) {
            if (cNom === nomNorm && cApe === apeNorm) {
                puntaje = 100;
                motivo = 'Coincidencia exacta';
            } else if (coincNomEnNom && coincApeEnApe) {
                puntaje = 85;
                motivo = 'Nombre y apellido';
            } else if (coincCruzada) {
                puntaje = 75;
                motivo = 'Nombre y apellido';
            } else if (coincTodosEnCompleto) {
                puntaje = 65;
                motivo = 'Nombre y apellido';
            } else if (coincApeEnApe || tokensApe.every(t => coincideTokenEnCampo(cCompleto, t))) {
                // Coincidencia independiente por apellido (ej: "Luchi Navarro" -> "Luciana Navarro")
                puntaje = (cApe === apeNorm) ? 60 : 50;
                motivo = 'Mismo apellido';
            } else if (coincNomEnNom && nomNorm.length >= 3) {
                // Coincidencia independiente por nombre
                puntaje = (cNom === nomNorm) ? 40 : 30;
                motivo = 'Mismo nombre';
            }
        } else if (apeValido) {
            if (cApe === apeNorm) {
                puntaje = 65;
                motivo = 'Mismo apellido';
            } else if (coincApeEnApe || tokensApe.every(t => coincideTokenEnCampo(cCompleto, t))) {
                puntaje = 45;
                motivo = 'Mismo apellido';
            }
        } else if (nomValido) {
            if (cNom === nomNorm) {
                puntaje = 60;
                motivo = 'Mismo nombre';
            } else if (coincNomEnNom || tokensNom.every(t => coincideTokenEnCampo(cCompleto, t))) {
                puntaje = 40;
                motivo = 'Mismo nombre';
            }
        }

        if (puntaje > 0) {
            coincidencias.push({ clienta: c, puntaje, motivo });
        }
    });

    coincidencias.sort((a, b) => b.puntaje - a.puntaje);
    return coincidencias.slice(0, 8);
}

function togglePanelDuplicados(tipo, ev) {
    if (ev && typeof ev.stopPropagation === 'function') {
        ev.stopPropagation();
    }
    if (tipo === 'clienta') {
        panelDuplicadosClientaAbierto = !panelDuplicadosClientaAbierto;
        actualizarAvisoDuplicadosClienta();
    } else if (tipo === 'express') {
        panelDuplicadosExpressAbierto = !panelDuplicadosExpressAbierto;
        actualizarAvisoDuplicadosExpress();
    }
}

function renderizarWidgetDuplicados(box, resultados, tipo) {
    if (!box) return;
    if (!resultados || resultados.length === 0) {
        if (tipo === 'clienta') panelDuplicadosClientaAbierto = false;
        if (tipo === 'express') panelDuplicadosExpressAbierto = false;
        box.style.display = 'none';
        box.innerHTML = '';
        return;
    }

    box.style.display = 'block';

    const abierto = (tipo === 'clienta') ? panelDuplicadosClientaAbierto : panelDuplicadosExpressAbierto;
    const total = resultados.length;
    const textoResumen = total === 1
        ? 'Hay 1 posible coincidencia'
        : `Hay ${total} posibles coincidencias`;

    const itemsHTML = resultados.map(({ clienta: c, motivo }) => {
        const nombreCompleto = escaparHtmlTexto(`${c.Nombre || ''} ${c.Apellido || ''}`.trim());
        const tel = c.Telefono ? `Tel: ${escaparHtmlTexto(c.Telefono)}` : 'Sin teléfono';
        const ultTurno = formatearFechaCortaUltimoTurno(c.Fecha_Ultimo_Turno);
        const meta = ultTurno ? `${tel} · Últ. turno: ${ultTurno}` : tel;
        const badgeMotivo = motivo
            ? `<span style="font-size: 10.5px; color: #7a5813; background: #fdf3d7; border: 1px solid #ecd38c; padding: 1px 6px; border-radius: 10px; margin-left: 6px; font-weight: 600;">${escaparHtmlTexto(motivo)}</span>`
            : '';
        const btnUsar = tipo === 'express'
            ? `<button type="button" onclick="seleccionarClientaExistenteDesdeExpress(${Number(c.Id_Clienta)})" style="flex-shrink: 0; background: #fff; border: 1px solid #d4a336; color: #7a5813; font-weight: 600; font-size: 11.5px; padding: 4px 8px; border-radius: 5px; cursor: pointer;">Usar esta</button>`
            : '';

        return `
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 7px 10px; border-bottom: 1px solid #f3e6c2;">
                <div style="min-width: 0;">
                    <div style="display: flex; align-items: center; flex-wrap: wrap; gap: 2px;">
                        <strong style="color: #3d2d0f; font-size: 12.5px;">${nombreCompleto}</strong>
                        ${badgeMotivo}
                    </div>
                    <div style="font-size: 11px; color: #7a6230; margin-top: 1px;">${meta}</div>
                </div>
                ${btnUsar}
            </div>
        `;
    }).join('');

    const notaPie = tipo === 'express'
        ? 'Tocá "Usar esta" para evitar duplicar, o seguí si es otra persona.'
        : 'Si es otra persona, podés continuar y guardarla igual.';

    const panelFlotanteHTML = abierto ? `
        <div style="position: absolute; left: 0; right: 0; top: calc(100% + 4px); z-index: 80; background: #fffdf6; border: 1px solid #e6c883; border-radius: 8px; box-shadow: 0 10px 24px rgba(0,0,0,0.14); overflow: hidden;">
            <div style="max-height: 175px; overflow-y: auto;">
                ${itemsHTML}
            </div>
            <div style="padding: 6px 10px; font-size: 11px; color: #8a6d3b; background: #fdf8e7; border-top: 1px solid #f0dfad;">
                ${notaPie}
            </div>
        </div>
    ` : '';

    box.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; background: #fff8e1; border: 1px solid #f0d58c; border-left: 3px solid #d4a336; border-radius: 6px; padding: 4px 10px; font-size: 12px; color: #6b521e;">
            <span style="font-weight: 600;">${textoResumen}</span>
            <button type="button" onclick="togglePanelDuplicados('${tipo}', event)" style="background: none; border: none; color: #7a5813; font-weight: 700; font-size: 12px; cursor: pointer; text-decoration: underline; padding: 2px 4px;">
                ${abierto ? 'Ocultar' : 'Ver coincidencias'}
            </button>
        </div>
        ${panelFlotanteHTML}
    `;
}

function limpiarAvisoDuplicadosClienta() {
    panelDuplicadosClientaAbierto = false;
    const box = document.getElementById('alertaDuplicadosClienta');
    if (box) {
        box.style.display = 'none';
        box.innerHTML = '';
    }
}

function actualizarAvisoDuplicadosClienta() {
    const box = document.getElementById('alertaDuplicadosClienta');
    const inputNom = document.getElementById('nombreInput');
    const inputApe = document.getElementById('apellidoInput');
    const idActual = document.getElementById('idClientaOculto')?.value || null;
    if (!box || !inputNom || !inputApe) return;

    const coincidencias = buscarPosiblesClientasDuplicadas(inputNom.value, inputApe.value, idActual);
    renderizarWidgetDuplicados(box, coincidencias, 'clienta');
}

function limpiarAvisoDuplicadosExpress() {
    panelDuplicadosExpressAbierto = false;
    const box = document.getElementById('alertaDuplicadosExpress');
    if (box) {
        box.style.display = 'none';
        box.innerHTML = '';
    }
}

function actualizarAvisoDuplicadosExpress() {
    const box = document.getElementById('alertaDuplicadosExpress');
    const inputNom = document.getElementById('nombreExpress');
    const inputApe = document.getElementById('apellidoExpress');
    if (!box || !inputNom || !inputApe) return;

    const coincidencias = buscarPosiblesClientasDuplicadas(inputNom.value, inputApe.value, null);
    renderizarWidgetDuplicados(box, coincidencias, 'express');
}

function seleccionarClientaExistenteDesdeExpress(idClienta) {
    const clienta = (listaGlobalClientas || []).find(c => String(c.Id_Clienta) === String(idClienta));
    if (!clienta) return;

    const grupoSel = document.getElementById('grupoSeleccionClienta');
    const grupoExp = document.getElementById('grupoClientaExpress');
    const inputNomExp = document.getElementById('nombreExpress');
    const inputApeExp = document.getElementById('apellidoExpress');
    const inputBuscar = document.getElementById('inputBuscarClientaTurno');
    const inputOculto = document.getElementById('selectClientaTurno');
    const btnLimpiar = document.getElementById('btnLimpiarClienta');
    const dropdown = document.getElementById('dropdownClientas');

    if (grupoExp) grupoExp.style.display = 'none';
    if (grupoSel) grupoSel.style.display = 'block';
    if (inputNomExp) inputNomExp.value = '';
    if (inputApeExp) inputApeExp.value = '';
    limpiarAvisoDuplicadosExpress();

    const nombreCompleto = `${clienta.Nombre || ''} ${clienta.Apellido || ''}`.trim();
    if (inputOculto) inputOculto.value = clienta.Id_Clienta;
    if (inputBuscar) inputBuscar.value = nombreCompleto;
    if (btnLimpiar) btnLimpiar.style.display = 'flex';
    if (dropdown) dropdown.style.display = 'none';

    if (typeof cargarAlertasClientaEnNuevoTurno === 'function') {
        cargarAlertasClientaEnNuevoTurno(clienta.Id_Clienta);
    }

    const selectArea = document.getElementById('areaTurno');
    if (selectArea && !selectArea.disabled) {
        selectArea.focus();
    }
}

// --- Eliminación y Unificación de Clientas Duplicadas ---
let datosClientaAEliminarActual = null;

async function iniciarEliminacionClientaDesdeModal() {
    const idClienta = document.getElementById('idClientaOculto')?.value;
    if (!idClienta) return;

    const btnEliminar = document.getElementById('btnEliminarClientaModal');
    const textoOriginal = btnEliminar ? btnEliminar.textContent : 'Eliminar';
    if (btnEliminar) {
        btnEliminar.disabled = true;
        btnEliminar.textContent = 'Verificando...';
    }

    try {
        const resDep = await fetch(`/api/clientas/${idClienta}/dependencias`);
        const dep = await resDep.json().catch(() => ({}));

        if (!resDep.ok) {
            mostrarNotificacion(dep.error || "No se pudo verificar el historial de la clienta.", "error");
            return;
        }

        const nombreCompleto = `${dep.clienta?.Nombre || ''} ${dep.clienta?.Apellido || ''}`.trim() || 'esta clienta';
        const cantTurnos = Number(dep.cantidadTurnos || 0);
        const cantSellos = Number(dep.cantidadSellosActivos || 0);
        const cantAlertas = Number(dep.cantidadAlertas || 0);

        // Si NO tiene turnos, pedimos confirmación directa y eliminamos
        if (cantTurnos === 0) {
            const extras = [];
            if (cantSellos > 0) extras.push(`${cantSellos} sello(s) de fidelidad`);
            if (cantAlertas > 0) extras.push(`${cantAlertas} alerta(s)`);
            const detalleExtras = extras.length > 0 ? ` También se eliminarán ${extras.join(' y ')}.` : '';

            const confirmar = await pedirConfirmacion(
                `¿Estás segura de eliminar a "${nombreCompleto}"?${detalleExtras} Esta acción no se puede deshacer.`,
                { colorBoton: '#dc3545', textoBoton: 'Sí, eliminar' }
            );
            if (!confirmar) return;

            const resDel = await fetch(`/api/clientas/${idClienta}`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' }
            });
            const dataDel = await resDel.json().catch(() => ({}));

            if (resDel.ok) {
                mostrarNotificacion(dataDel.mensaje || "Clienta eliminada con éxito.", "success");
                cerrarModal();
                await cargarClientas();
            } else {
                mostrarNotificacion(dataDel.error || "No se pudo eliminar la clienta.", "error");
            }
            return;
        }

        // Si TIENE turnos, abrimos el modal de Unificar y Eliminar
        abrirModalUnificarClienta(dep);
    } catch (error) {
        console.error("Error iniciando eliminación de clienta:", error);
        mostrarNotificacion("Error de conexión con el servidor.", "error");
    } finally {
        if (btnEliminar) {
            btnEliminar.disabled = false;
            btnEliminar.textContent = textoOriginal;
        }
    }
}

function abrirModalUnificarClienta(dep) {
    datosClientaAEliminarActual = dep;
    const modalUnificar = document.getElementById('modalUnificarClienta');
    if (!modalUnificar) return;

    const idOrigen = dep.clienta?.Id_Clienta;
    const nombreOrigen = `${dep.clienta?.Nombre || ''} ${dep.clienta?.Apellido || ''}`.trim();
    const cantTurnos = Number(dep.cantidadTurnos || 0);
    const cantSellos = Number(dep.cantidadSellosActivos || 0);
    const cantAlertas = Number(dep.cantidadAlertas || 0);

    document.getElementById('idClientaOrigenUnificar').value = idOrigen || '';
    document.getElementById('idClientaDestinoUnificar').value = '';

    const extras = [];
    if (cantSellos > 0) extras.push(`<strong>${cantSellos}</strong> sello(s)`);
    if (cantAlertas > 0) extras.push(`<strong>${cantAlertas}</strong> alerta(s)`);
    const textoExtras = extras.length > 0 ? ` y ${extras.join(' y ')}` : '';

    const resumen = document.getElementById('resumenUnificarClienta');
    if (resumen) {
        resumen.innerHTML = `
            <strong>${escaparHtmlTexto(nombreOrigen)}</strong> tiene <strong>${cantTurnos} turno(s)</strong> registrado(s)${textoExtras}.<br>
            Para no perder historial ni afectar la caja, elegí la clienta original que recibirá todo antes de eliminar esta ficha duplicada.
        `;
    }

    const boxSel = document.getElementById('clientaDestinoSeleccionadaBox');
    if (boxSel) {
        boxSel.style.display = 'none';
        boxSel.innerHTML = '';
    }

    const btnConfirmar = document.getElementById('btnConfirmarUnificarClienta');
    if (btnConfirmar) {
        btnConfirmar.disabled = true;
        btnConfirmar.style.opacity = '0.55';
        btnConfirmar.textContent = 'Unificar y Eliminar';
    }

    const inputBuscadorDest = document.getElementById('buscadorClientaDestinoUnificar');
    if (inputBuscadorDest) {
        inputBuscadorDest.value = '';
    }

    renderizarListaDestinoUnificar('');
    modalUnificar.classList.add('active');
    if (inputBuscadorDest) setTimeout(() => inputBuscadorDest.focus(), 60);
}

function cerrarModalUnificarClienta() {
    const modalUnificar = document.getElementById('modalUnificarClienta');
    if (modalUnificar) modalUnificar.classList.remove('active');
    datosClientaAEliminarActual = null;
}

function renderizarListaDestinoUnificar(filtro = '') {
    const contenedor = document.getElementById('listaClientasDestinoUnificar');
    if (!contenedor) return;

    const idOrigen = document.getElementById('idClientaOrigenUnificar')?.value;
    const idDestinoSel = document.getElementById('idClientaDestinoUnificar')?.value;
    const queryNorm = normalizarTextoBusqueda(filtro);
    const tokens = queryNorm ? queryNorm.split(' ').filter(Boolean) : [];

    // Candidatas excluyendo la clienta que vamos a eliminar
    let candidatas = (listaGlobalClientas || []).filter(c => String(c.Id_Clienta) !== String(idOrigen));

    if (tokens.length > 0) {
        candidatas = candidatas.filter(c => {
            const texto = normalizarTextoBusqueda(`${c.Nombre || ''} ${c.Apellido || ''} ${c.Telefono || ''}`);
            return tokens.every(t => texto.includes(t));
        });
    } else if (datosClientaAEliminarActual?.clienta) {
        // Sin filtro escrito, priorizamos arriba a las clientas con nombre/apellido parecido
        const parecidas = buscarPosiblesClientasDuplicadas(
            datosClientaAEliminarActual.clienta.Nombre || '',
            datosClientaAEliminarActual.clienta.Apellido || '',
            idOrigen
        ).map(item => item.clienta);
        const idsParecidas = new Set(parecidas.map(p => String(p.Id_Clienta)));
        const resto = candidatas.filter(c => !idsParecidas.has(String(c.Id_Clienta)));
        candidatas = [...parecidas, ...resto];
    }

    if (candidatas.length === 0) {
        contenedor.innerHTML = `<div style="padding: 16px; text-align: center; color: #888; font-size: 13px;">No se encontraron otras clientas con ese criterio.</div>`;
        return;
    }

    const mostrar = candidatas.slice(0, 40);
    contenedor.innerHTML = mostrar.map(c => {
        const esSel = idDestinoSel && String(c.Id_Clienta) === String(idDestinoSel);
        const nombreCompleto = escaparHtmlTexto(`${c.Nombre || ''} ${c.Apellido || ''}`.trim());
        const tel = c.Telefono ? `Tel: ${escaparHtmlTexto(c.Telefono)}` : 'Sin teléfono';
        const ult = formatearFechaCortaUltimoTurno(c.Fecha_Ultimo_Turno);
        const meta = ult ? `${tel} · Últ. turno: ${ult}` : tel;

        return `
            <div onclick="seleccionarDestinoUnificar(${Number(c.Id_Clienta)})" style="padding: 10px 12px; border-bottom: 1px solid #f1f5f9; cursor: pointer; display: flex; justify-content: space-between; align-items: center; gap: 10px; background: ${esSel ? '#eef7ee' : '#fff'};">
                <div>
                    <div style="font-weight: 600; color: #222; font-size: 13.5px;">${nombreCompleto}</div>
                    <div style="font-size: 11.5px; color: #666;">${meta}</div>
                </div>
                <span style="font-size: 12px; font-weight: 700; color: ${esSel ? '#245c2a' : 'var(--mostaza)'};">${esSel ? '✓ Seleccionada' : 'Elegir'}</span>
            </div>
        `;
    }).join('');
}

function seleccionarDestinoUnificar(idDestino) {
    const clienta = (listaGlobalClientas || []).find(c => String(c.Id_Clienta) === String(idDestino));
    if (!clienta) return;

    document.getElementById('idClientaDestinoUnificar').value = clienta.Id_Clienta;

    const nombreCompleto = escaparHtmlTexto(`${clienta.Nombre || ''} ${clienta.Apellido || ''}`.trim());
    const boxSel = document.getElementById('clientaDestinoSeleccionadaBox');
    if (boxSel) {
        boxSel.innerHTML = `
            <span>Historial se traspasará a: <strong>${nombreCompleto}</strong></span>
            <button type="button" onclick="limpiarDestinoUnificar()" style="background: none; border: none; color: #245c2a; cursor: pointer; font-weight: 700; font-size: 12px; text-decoration: underline;">Cambiar</button>
        `;
        boxSel.style.display = 'flex';
    }

    const btnConfirmar = document.getElementById('btnConfirmarUnificarClienta');
    if (btnConfirmar) {
        btnConfirmar.disabled = false;
        btnConfirmar.style.opacity = '1';
    }

    const filtroActual = document.getElementById('buscadorClientaDestinoUnificar')?.value || '';
    renderizarListaDestinoUnificar(filtroActual);
}

function limpiarDestinoUnificar() {
    document.getElementById('idClientaDestinoUnificar').value = '';
    const boxSel = document.getElementById('clientaDestinoSeleccionadaBox');
    if (boxSel) {
        boxSel.style.display = 'none';
        boxSel.innerHTML = '';
    }
    const btnConfirmar = document.getElementById('btnConfirmarUnificarClienta');
    if (btnConfirmar) {
        btnConfirmar.disabled = true;
        btnConfirmar.style.opacity = '0.55';
    }
    const filtroActual = document.getElementById('buscadorClientaDestinoUnificar')?.value || '';
    renderizarListaDestinoUnificar(filtroActual);
}

async function confirmarUnificarYEliminarClienta() {
    const idOrigen = document.getElementById('idClientaOrigenUnificar')?.value;
    const idDestino = document.getElementById('idClientaDestinoUnificar')?.value;
    if (!idOrigen || !idDestino) {
        mostrarNotificacion("Elegí la clienta destino para continuar.", "warning");
        return;
    }

    const btnConfirmar = document.getElementById('btnConfirmarUnificarClienta');
    if (btnConfirmar) {
        btnConfirmar.disabled = true;
        btnConfirmar.textContent = 'Unificando...';
    }

    try {
        const res = await fetch(`/api/clientas/${idOrigen}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idDestino: parseInt(idDestino, 10) })
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok) {
            mostrarNotificacion(data.mensaje || "Clientas unificadas y duplicado eliminado.", "success");
            cerrarModalUnificarClienta();
            cerrarModal();
            await cargarClientas();
            if (obtenerRolSesion() !== 'Empleada' && typeof inicializarAgendaDiaria === 'function') {
                await inicializarAgendaDiaria();
            }
        } else {
            mostrarNotificacion(data.error || "No se pudo unificar la clienta.", "error");
            if (btnConfirmar) {
                btnConfirmar.disabled = false;
                btnConfirmar.textContent = 'Unificar y Eliminar';
            }
        }
    } catch (error) {
        console.error("Error unificando clienta:", error);
        mostrarNotificacion("Error de conexión con el servidor.", "error");
        if (btnConfirmar) {
            btnConfirmar.disabled = false;
            btnConfirmar.textContent = 'Unificar y Eliminar';
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const nomInput = document.getElementById('nombreInput');
    const apeInput = document.getElementById('apellidoInput');
    if (nomInput) nomInput.addEventListener('input', actualizarAvisoDuplicadosClienta);
    if (apeInput) apeInput.addEventListener('input', actualizarAvisoDuplicadosClienta);

    const nomExpInput = document.getElementById('nombreExpress');
    const apeExpInput = document.getElementById('apellidoExpress');
    if (nomExpInput) nomExpInput.addEventListener('input', actualizarAvisoDuplicadosExpress);
    if (apeExpInput) apeExpInput.addEventListener('input', actualizarAvisoDuplicadosExpress);

    const buscadorUnif = document.getElementById('buscadorClientaDestinoUnificar');
    if (buscadorUnif) {
        buscadorUnif.addEventListener('input', (e) => renderizarListaDestinoUnificar(e.target.value));
    }

    const modalUnif = document.getElementById('modalUnificarClienta');
    if (modalUnif) {
        modalUnif.addEventListener('click', (e) => {
            if (e.target === modalUnif) cerrarModalUnificarClienta();
        });
    }

    // Cerrar panel flotante de coincidencias al hacer clic fuera de él
    document.addEventListener('click', (e) => {
        if (!e.target || !e.target.isConnected) return;
        if (panelDuplicadosClientaAbierto) {
            const boxClienta = document.getElementById('alertaDuplicadosClienta');
            if (boxClienta && !boxClienta.contains(e.target)) {
                panelDuplicadosClientaAbierto = false;
                actualizarAvisoDuplicadosClienta();
            }
        }
        if (panelDuplicadosExpressAbierto) {
            const boxExpress = document.getElementById('alertaDuplicadosExpress');
            if (boxExpress && !boxExpress.contains(e.target)) {
                panelDuplicadosExpressAbierto = false;
                actualizarAvisoDuplicadosExpress();
            }
        }
    });
});

if (inputBuscador) {
    inputBuscador.addEventListener('input', function() {
        actualizarContadorYBusquedaClientas();
    });
}

document.addEventListener('DOMContentLoaded', () => {
    const inputBuscarClienta = document.getElementById('inputBuscarClientaTurno');
    const dropdownClientas = document.getElementById('dropdownClientas');
    const inputClientaOculto = document.getElementById('selectClientaTurno');
    const btnLimpiar = document.getElementById('btnLimpiarClienta');

    if (!inputBuscarClienta || !dropdownClientas || !inputClientaOculto) return;

    let itemsFiltrados = [];
    let indiceResaltado = -1;

    function obtenerIniciales(nombre, apellido) {
        const n = (nombre || '').trim().charAt(0).toUpperCase();
        const a = (apellido || '').trim().charAt(0).toUpperCase();
        return (n + a) || 'C';
    }

    function resaltarTexto(textoOriginal, consulta) {
        if (!consulta) return textoOriginal;
        const regex = new RegExp(`(${consulta.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
        return textoOriginal.replace(regex, '<mark style="background: #fef08a; color: inherit; padding: 0 1px; border-radius: 2px;">$1</mark>');
    }

    function seleccionarClienta(c) {
        const nombreCompleto = `${c.Nombre || ''} ${c.Apellido || ''}`.trim();
        inputBuscarClienta.value = nombreCompleto;
        inputClientaOculto.value = c.Id_Clienta;
        dropdownClientas.style.display = 'none';
        indiceResaltado = -1;
        if (btnLimpiar) btnLimpiar.style.display = 'flex';
        if (typeof cargarAlertasClientaEnNuevoTurno === 'function') {
            cargarAlertasClientaEnNuevoTurno(c.Id_Clienta);
        }

        // Pasamos el foco al siguiente campo (Área) si está disponible
        const selectArea = document.getElementById('areaTurno');
        if (selectArea && !selectArea.disabled) {
            selectArea.focus();
        }
    }

    function actualizarResaltado() {
        const itemsDOM = dropdownClientas.querySelectorAll('.item-dropdown-clienta');
        itemsDOM.forEach((el, idx) => {
            if (idx === indiceResaltado) {
                el.classList.add('highlighted');
                el.scrollIntoView({ block: 'nearest' });
            } else {
                el.classList.remove('highlighted');
            }
        });
    }

    window.abrirExpressDesdeBuscador = function(nombreSugerido) {
        const partes = (nombreSugerido || '').trim().split(' ');
        const nombre = partes[0] || '';
        const apellido = partes.slice(1).join(' ') || '';
        
        dropdownClientas.style.display = 'none';
        
        const btnExpress = document.getElementById('btnNuevaClientaExpress');
        if (btnExpress) btnExpress.click();
        
        const inputNom = document.getElementById('nombreExpress');
        const inputApe = document.getElementById('apellidoExpress');
        if (inputNom) inputNom.value = nombre;
        if (inputApe) inputApe.value = apellido;
        if (typeof actualizarAvisoDuplicadosExpress === 'function') {
            actualizarAvisoDuplicadosExpress();
        }
        if (inputNom) inputNom.focus();
    };

    function renderizarLista(filtro = '') {
        const query = (filtro || '').trim().toLowerCase();
        const queryNorm = normalizarTextoBusqueda(filtro);
        const tokensQuery = queryNorm ? queryNorm.split(' ').filter(Boolean) : [];
        dropdownClientas.innerHTML = '';
        indiceResaltado = -1;

        if (!Array.isArray(listaGlobalClientas) || listaGlobalClientas.length === 0) {
            dropdownClientas.innerHTML = `
                <div style="padding: 16px; text-align: center; color: #888; font-size: 13px;">
                    No hay clientas cargadas aún.
                </div>`;
            dropdownClientas.style.display = 'block';
            return;
        }

        if (tokensQuery.length > 0) {
            itemsFiltrados = listaGlobalClientas.filter(c => {
                const nombreCompletoNorm = normalizarTextoBusqueda(`${c.Nombre || ''} ${c.Apellido || ''}`);
                const telNorm = normalizarTextoBusqueda(c.Telefono || '');
                const coincideNombre = tokensQuery.every(t => nombreCompletoNorm.includes(t));
                const coincideTel = telNorm.includes(queryNorm);
                return coincideNombre || coincideTel;
            });
        } else {
            itemsFiltrados = [...listaGlobalClientas];
        }

        if (itemsFiltrados.length === 0) {
            dropdownClientas.innerHTML = `
                <div style="padding: 16px; text-align: center; color: #64748b; font-size: 13px;">
                    <div style="margin-bottom: 8px;">No encontramos clientas con "<strong>${filtro}</strong>"</div>
                    <button type="button" onclick="abrirExpressDesdeBuscador('${filtro.replace(/'/g, "\\'")}')" style="background: #fdf3e1; border: 1px solid var(--mostaza, #cfa15f); color: #856404; font-weight: 600; font-size: 12.5px; cursor: pointer; padding: 6px 12px; border-radius: 6px; transition: all 0.2s;">
                        + Registrar a "${filtro}" como nueva
                    </button>
                </div>
            `;
            dropdownClientas.style.display = 'block';
            return;
        }

        const idSeleccionado = inputClientaOculto.value;
        const itemsAMostrar = itemsFiltrados.slice(0, 50);

        itemsAMostrar.forEach((c, idx) => {
            const item = document.createElement('div');
            item.className = 'item-dropdown-clienta';
            item.dataset.index = idx;

            const esSeleccionado = idSeleccionado && String(c.Id_Clienta) === String(idSeleccionado);
            const nombreCompleto = `${c.Nombre || ''} ${c.Apellido || ''}`.trim();
            const iniciales = obtenerIniciales(c.Nombre, c.Apellido);
            const nombreHTML = query ? resaltarTexto(nombreCompleto, query) : nombreCompleto;
            const telHTML = c.Telefono ? (query ? resaltarTexto(c.Telefono, query) : c.Telefono) : '';

            item.innerHTML = `
                <div class="avatar-clienta">${iniciales}</div>
                <div class="info-clienta">
                    <div class="nombre-clienta">${nombreHTML}</div>
                    ${c.Telefono ? `<div class="meta-clienta"><span>📞</span><span>${telHTML}</span></div>` : ''}
                </div>
                ${esSeleccionado ? `<span class="check-seleccionado">✓</span>` : ''}
            `;

            item.addEventListener('mouseenter', () => {
                indiceResaltado = idx;
                actualizarResaltado();
            });

            item.addEventListener('click', (ev) => {
                ev.stopPropagation();
                seleccionarClienta(c);
            });

            dropdownClientas.appendChild(item);
        });

        if (itemsFiltrados.length > 50) {
            const aviso = document.createElement('div');
            aviso.style.cssText = 'padding: 8px 12px; text-align: center; color: #94a3b8; font-size: 11.5px; background: #f8fafc; border-top: 1px solid #f1f5f9;';
            aviso.textContent = `Mostrando 50 de ${itemsFiltrados.length} clientas. Escribí para acotar la lista.`;
            dropdownClientas.appendChild(aviso);
        }

        dropdownClientas.style.display = 'block';

        if (query && itemsAMostrar.length > 0) {
            indiceResaltado = 0;
            actualizarResaltado();
        }
    }

    inputBuscarClienta.addEventListener('input', (e) => {
        const val = e.target.value;
        if (btnLimpiar) btnLimpiar.style.display = val ? 'flex' : 'none';
        inputClientaOculto.value = '';
        renderizarLista(val);
    });

    inputBuscarClienta.addEventListener('focus', () => {
        if (!inputBuscarClienta.disabled) {
            renderizarLista(inputBuscarClienta.value);
        }
    });

    inputBuscarClienta.addEventListener('click', () => {
        if (!inputBuscarClienta.disabled && dropdownClientas.style.display === 'none') {
            renderizarLista(inputBuscarClienta.value);
        }
    });

    inputBuscarClienta.addEventListener('keydown', (e) => {
        const estaAbierto = dropdownClientas.style.display !== 'none';

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!estaAbierto) {
                renderizarLista(inputBuscarClienta.value);
                return;
            }
            if (itemsFiltrados.length > 0) {
                const limite = Math.min(itemsFiltrados.length, 50);
                indiceResaltado = (indiceResaltado + 1) % limite;
                actualizarResaltado();
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (!estaAbierto) {
                renderizarLista(inputBuscarClienta.value);
                return;
            }
            if (itemsFiltrados.length > 0) {
                const limite = Math.min(itemsFiltrados.length, 50);
                indiceResaltado = (indiceResaltado - 1 + limite) % limite;
                actualizarResaltado();
            }
        } else if (e.key === 'Enter') {
            if (estaAbierto) {
                e.preventDefault();
                if (indiceResaltado >= 0 && indiceResaltado < itemsFiltrados.length) {
                    seleccionarClienta(itemsFiltrados[indiceResaltado]);
                } else if (itemsFiltrados.length === 1) {
                    seleccionarClienta(itemsFiltrados[0]);
                }
            }
        } else if (e.key === 'Escape') {
            if (estaAbierto) {
                e.preventDefault();
                dropdownClientas.style.display = 'none';
                indiceResaltado = -1;
            }
        }
    });

    if (btnLimpiar) {
        btnLimpiar.addEventListener('click', (e) => {
            e.stopPropagation();
            inputBuscarClienta.value = '';
            inputClientaOculto.value = '';
            btnLimpiar.style.display = 'none';
            inputBuscarClienta.focus();
            renderizarLista('');
        });
    }

    document.addEventListener('click', (e) => {
        if (!inputBuscarClienta.contains(e.target) && !dropdownClientas.contains(e.target) && (!btnLimpiar || !btnLimpiar.contains(e.target))) {
            dropdownClientas.style.display = 'none';
            indiceResaltado = -1;
        }
    });
});


// ==========================================================================
// 7. MÓDULO DE EMPLEADAS (Liquidaciones, Saldos y Mis Pagos)
// ==========================================================================

let memoriaLiquidaciones = [];
const modalEmpleada = document.getElementById('modalNuevaEmpleada');

if (modalEmpleada) {
    modalEmpleada.addEventListener('click', function(e) {
        if(e.target === modalEmpleada) cerrarModalEmpleada();
    });
}

function abrirModalEmpleada() {
    if (modalEmpleada) modalEmpleada.classList.add('active');
}

function cerrarModalEmpleada() {
    if (modalEmpleada) modalEmpleada.classList.remove('active');
}

function prepararNuevaEmpleada() {
    document.getElementById('idEmpleadaOculto').value = ''; 
    document.getElementById('nombreEmpleadaInput').value = '';
    document.getElementById('dniEmpleadaInput').value = '';
    document.getElementById('telefonoEmpleadaInput').value = ''; // <-- Limpiamos el teléfono
    
    document.getElementById('tituloModalEmpleada').textContent = 'Registrar Nueva Profesional';
    document.getElementById('btnGuardarEmpleada').textContent = 'Registrar';
    
    abrirModalEmpleada();
}

function abrirModalEditarEmpleada(id, nombre, dni, telefono) {
    document.getElementById('idEmpleadaOculto').value = id; 
    document.getElementById('nombreEmpleadaInput').value = nombre;
    document.getElementById('dniEmpleadaInput').value = (dni === '-' || !dni) ? '' : dni;
    document.getElementById('telefonoEmpleadaInput').value = telefono && telefono !== '-' ? telefono : '';
    
    document.getElementById('tituloModalEmpleada').textContent = 'Editar Profesional';
    document.getElementById('btnGuardarEmpleada').textContent = 'Actualizar';
    
    abrirModalEmpleada();
}

async function guardarEmpleada() {
    const idOculto = document.getElementById('idEmpleadaOculto').value;
    const inputNombreEmpleada = document.getElementById('nombreEmpleadaInput');
    const nombre = formatearNombrePropio(inputNombreEmpleada.value);
    inputNombreEmpleada.value = nombre;
    const dni = document.getElementById('dniEmpleadaInput').value.trim();
    const telefono = document.getElementById('telefonoEmpleadaInput').value.trim(); // <-- Leemos el valor ingresado

    if (!nombre) {
        mostrarNotificacion("¡Por favor ingresá el nombre de la profesional!", "warning");
        return;
    }

    if (dni){
        const dniRegex = /^\d{7,8}$/; 
        if (!dniRegex.test(dni)) {
            mostrarNotificacion("Por favor, ingresá un DNI válido (7 u 8 números).", "warning");
            return; 
        }
    }

    const url = idOculto 
        ? `/api/empleadas/${idOculto}` 
        : '/api/empleadas';
        
    const metodoElegido = idOculto ? 'PUT' : 'POST';

    try {
        const response = await fetch(url, {
            method: metodoElegido,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                Nombre_Ap: nombre, 
                Dni: dni || null,
                Telefono: telefono || null
            })
        });

        if (response.ok) {
            const mensajeExito = idOculto ? "¡Datos actualizados con éxito!" : "Profesional registrada con éxito.";
            mostrarNotificacion(mensajeExito, "success");
            
            cerrarModalEmpleada();
            await cargarEmpleadas();
            if (obtenerRolSesion() !== 'Empleada') {
                await inicializarAgendaDiaria();
            }
        } else {
            mostrarNotificacion("Hubo un error al guardar en el servidor.", "error");
        }
    } catch (error) {
        console.error("Error guardando empleada:", error);
        mostrarNotificacion("No se pudo conectar con el servidor.", "error");
    }
}

async function cargarEmpleadas() {
    try {
        const respuesta = await fetch('/api/empleadas');
        const empleadas = await respuesta.json();

        const selectEmpleada = document.getElementById('selectEmpleadaTurno');
        if (selectEmpleada) {
            selectEmpleada.innerHTML = '<option value="">Seleccione...</option>';
            empleadas.forEach(empleada => {
                const opcion = document.createElement('option');
                opcion.value = empleada.Id_Empleada; 
                opcion.textContent = empleada.Nombre_Ap; 
                selectEmpleada.appendChild(opcion);
            });
        }
        
        const contenedor = document.getElementById('contenedorEmpleadas');
        if (!contenedor) return; 
        
        contenedor.innerHTML = '';
        
        empleadas.forEach(empleada => {
            const inicial = empleada.Nombre_Ap[0].toUpperCase();
            const dniText = empleada.DNI || empleada.dni || '-';
            const telefonoText = empleada.Telefono || '-'; // <-- NUEVA VARIABLE
            
            let infoUltimaLiq = '<span style="font-size: 12px; color: #aaa; font-style: italic;">Sin pagos previos registrados</span>';
            
            if (empleada.Ultima_Fecha_Liq) {
                const fechaObj = new Date(empleada.Ultima_Fecha_Liq);
                const fechaLimpia = fechaObj.toLocaleDateString('es-AR');
                const montoLimpio = empleada.Ultimo_Monto_Liq.toLocaleString('es-AR');
                const tagParcialUlt = empleada.Ultima_Es_Parcial
                    ? ' <span style="display:inline-block; font-size:10px; background:#fff3cd; color:#856404; padding:1px 5px; border-radius:4px; font-weight:700; border:1px solid #ffeeba; vertical-align:middle;">Parcial</span>'
                    : '';
                
                infoUltimaLiq = `<span style="font-size: 12px; color: #666; font-weight: 500;">Última liq: <strong>$${montoLimpio}</strong>${tagParcialUlt} el ${fechaLimpia}</span>`;
            }

            const parcialesPend = parseFloat(empleada.Pagos_Parciales_Pendientes) || 0;
            const infoParcialesHtml = parcialesPend > 0
                ? `<span style="display: block; font-size: 11.5px; color: #856404; margin-bottom: 6px;">(Ya entregados $${Math.round(parcialesPend).toLocaleString('es-AR')} en pago parcial)</span>`
                : '';

            const tarjetaHTML = `
                <div class="card">
                    <div class="card-header">
                        <div class="avatar" style="background-color: var(--mostaza); color: white;">${inicial}</div>
                        <div class="client-info">
                            <h3>${empleada.Nombre_Ap}</h3>
                            <span>DNI: ${dniText}</span>
                            <span style="display: block; font-size: 12px; color: #888; margin-top: 2px;">Tel: ${telefonoText}</span> <!-- Lo agregamos a la vista -->
                        </div>
                    </div>
                    
                    <div style="background-color: #f8f9fa; border: 1px solid #eee; border-radius: 8px; padding: 15px; margin-top: 15px; text-align: center;">
                        <span style="font-size: 13px; color: #666; display: block; margin-bottom: 5px;">Saldo Acumulado</span>
                        
                        <strong style="font-size: 26px; color: #28a745; display: block; margin-bottom: 5px;">
                            $${Math.round(empleada.Saldo_Acumulado || 0).toLocaleString('es-AR')}
                        </strong>
                        ${infoParcialesHtml}
                        
                        <div style="margin-bottom: 15px; border-top: 1px dashed #ddd; padding-top: 8px;">
                            ${infoUltimaLiq}
                        </div>
                        
                        <div style="display: flex; gap: 10px; justify-content: center;">
                            <button class="btn-icon" style="background-color: #28a745; color: white; border: none; font-weight: bold; padding: 6px 12px;" onclick="liquidarSueldo(${empleada.Id_Empleada}, '${empleada.Nombre_Ap}')">Liquidar</button>
                            <button class="btn-icon" onclick="verDetalleSueldo(${empleada.Id_Empleada}, '${empleada.Nombre_Ap}')">Detalle</button>
                        </div>
                    </div>

                    <div class="card-actions" style="margin-top: 15px; border-top: 1px solid #eee; padding-top: 15px; justify-content: center;">
                        <!-- Le pasamos la cuarta variable a la función -->
                        <button class="btn-icon" onclick="abrirModalEditarEmpleada('${empleada.Id_Empleada}', '${empleada.Nombre_Ap}', '${dniText}', '${telefonoText}')"> Editar</button>
                        <button class="btn-icon" style="color: #d9534f;" onclick="eliminarEmpleada(${empleada.Id_Empleada})">Dar de baja</button>
                        <button class="btn-icon" onclick="abrirModalEspecialidades(${empleada.Id_Empleada}, '${empleada.Nombre_Ap}')">Configurar Áreas</button>
                    </div>
                </div>
            `;
            contenedor.innerHTML += tarjetaHTML;
        });

        actualizarContadorYBusquedaEmpleadas();
    } catch (error) {
        console.error("Error conectando con la API de empleadas:", error);
    }
}

function actualizarContadorYBusquedaEmpleadas() {
    const totalEl = document.getElementById('totalEmpleadasRegistradas');
    const filtradasEl = document.getElementById('contadorEmpleadasFiltradas');
    const numeroPantallaEl = document.getElementById('numeroEmpleadasEnPantalla');
    const buscadorEl = document.getElementById('buscadorEmpleadas');
    const tarjetas = document.querySelectorAll('#contenedorEmpleadas .card');

    const totalRegistradas = tarjetas.length;
    if (totalEl) {
        totalEl.textContent = totalRegistradas.toLocaleString('es-AR');
    }

    const textoBuscado = normalizarTextoBusqueda(buscadorEl ? buscadorEl.value : '');
    const tokens = textoBuscado ? textoBuscado.split(' ').filter(Boolean) : [];

    let visibles = 0;
    tarjetas.forEach(tarjeta => {
        const nombreEl = tarjeta.querySelector('h3');
        const nombreNorm = normalizarTextoBusqueda(nombreEl ? nombreEl.textContent : '');
        const coincide = tokens.length === 0 || tokens.every(t => nombreNorm.includes(t));
        tarjeta.style.display = coincide ? '' : 'none';
        if (coincide) visibles++;
    });

    if (filtradasEl) {
        if (tokens.length > 0) {
            if (numeroPantallaEl) {
                numeroPantallaEl.textContent = visibles.toLocaleString('es-AR');
            }
            filtradasEl.style.display = 'flex';
        } else {
            filtradasEl.style.display = 'none';
        }
    }
}

async function eliminarEmpleada(id) {
    const confirmacion = await pedirConfirmacion("¿Estás segura de que querés dar de baja a esta profesional? Esta acción no se puede deshacer.");
    
    if (!confirmacion) return; 

    try {
        const respuesta = await fetch(`/api/empleadas/${id}`, {
            method: 'DELETE'
        });

        if (respuesta.ok) {
            mostrarNotificacion("Profesional dada de baja con éxito.", "success");
            await cargarEmpleadas();
            if (obtenerRolSesion() !== 'Empleada') {
                await inicializarAgendaDiaria();
            }
        } else {
            mostrarNotificacion("Hubo un error al intentar eliminar en la base de datos.", "error");
        }
    } catch (error) {
        console.error("Error eliminando empleada:", error);
        mostrarNotificacion("No se pudo conectar con el servidor.", "error");
    }
}

const modalDetalleSueldo = document.getElementById('modalDetalleSueldo');
if (modalDetalleSueldo) {
    modalDetalleSueldo.addEventListener('click', function(e) {
        if (e.target === modalDetalleSueldo) cerrarModalDetalleSueldo();
    });
}

let empleadaActualIdDetalle = null;
let empleadaActualNombreDetalle = '';

function cerrarModalDetalleSueldo() {
    const modal = document.getElementById('modalDetalleSueldo');
    if (modal) modal.classList.remove('active');
}

function cerrarModalAjustarComision() {
    const modal = document.getElementById('modalAjustarComision');
    if (modal) modal.classList.remove('active');
}

const modalAjustarComisionEl = document.getElementById('modalAjustarComision');
if (modalAjustarComisionEl) {
    modalAjustarComisionEl.addEventListener('click', function(e) {
        if (e.target === modalAjustarComisionEl) cerrarModalAjustarComision();
    });
}

function abrirModalAjustarComision(idTurno, servicio, clienta, comisionOriginal, comisionAjustada, motivo) {
    document.getElementById('ajusteComisionIdTurno').value = idTurno;
    document.getElementById('ajusteComisionIdEmpleada').value = empleadaActualIdDetalle || '';
    document.getElementById('ajusteComisionServicio').textContent = servicio;
    document.getElementById('ajusteComisionClienta').textContent = clienta;
    document.getElementById('ajusteComisionOriginal').textContent = `$${comisionOriginal.toLocaleString('es-AR')}`;
    
    const inputNueva = document.getElementById('inputNuevaComision');
    const inputMotivo = document.getElementById('inputMotivoAjusteComision');
    const contenedorRestablecer = document.getElementById('btnRestablecerCalculoContenedor');

    if (comisionAjustada !== null && comisionAjustada !== undefined && comisionAjustada !== 'null') {
        inputNueva.value = comisionAjustada;
        inputMotivo.value = motivo || '';
        if (contenedorRestablecer) contenedorRestablecer.style.display = 'block';
    } else {
        inputNueva.value = comisionOriginal;
        inputMotivo.value = '';
        if (contenedorRestablecer) contenedorRestablecer.style.display = 'none';
    }

    const modal = document.getElementById('modalAjustarComision');
    if (modal) modal.classList.add('active');
}

async function guardarAjusteComision() {
    const idTurno = document.getElementById('ajusteComisionIdTurno').value;
    const inputNueva = document.getElementById('inputNuevaComision');
    const inputMotivo = document.getElementById('inputMotivoAjusteComision');

    const nuevaComision = parseFloat(inputNueva.value);
    const motivo = (inputMotivo.value || '').trim();

    if (isNaN(nuevaComision) || nuevaComision < 0) {
        mostrarNotificacion("Por favor ingresá un monto válido para la comisión.", "warning");
        return;
    }

    if (!motivo) {
        mostrarNotificacion("Por favor ingresá el motivo del ajuste (es obligatorio para auditoría).", "warning");
        inputMotivo.focus();
        return;
    }

    try {
        const respuesta = await fetch(`/api/turnos/${idTurno}/ajustar-comision`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nuevaComision, motivo })
        });

        const resultado = await respuesta.json();
        if (respuesta.ok) {
            mostrarNotificacion("Comisión ajustada con éxito.", "success");
            cerrarModalAjustarComision();
            if (empleadaActualIdDetalle) {
                await verDetalleSueldo(empleadaActualIdDetalle, empleadaActualNombreDetalle);
                cargarEmpleadas();
            }
        } else {
            mostrarNotificacion(resultado.error || "No se pudo ajustar la comisión.", "error");
        }
    } catch (err) {
        console.error("Error al guardar ajuste de comisión:", err);
        mostrarNotificacion("Error de conexión al ajustar la comisión.", "error");
    }
}

async function restablecerComisionOriginal() {
    const idTurno = document.getElementById('ajusteComisionIdTurno').value;
    const confirma = await pedirConfirmacion("¿Deseás anular el ajuste manual y volver al cálculo automático de este turno?");
    if (!confirma) return;

    try {
        const respuesta = await fetch(`/api/turnos/${idTurno}/ajustar-comision`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ restablecer: true })
        });

        const resultado = await respuesta.json();
        if (respuesta.ok) {
            mostrarNotificacion("Cálculo original restablecido.", "success");
            cerrarModalAjustarComision();
            if (empleadaActualIdDetalle) {
                await verDetalleSueldo(empleadaActualIdDetalle, empleadaActualNombreDetalle);
                cargarEmpleadas();
            }
        } else {
            mostrarNotificacion(resultado.error || "No se pudo restablecer la comisión.", "error");
        }
    } catch (err) {
        console.error("Error al restablecer comisión:", err);
        mostrarNotificacion("Error de conexión con el servidor.", "error");
    }
}

async function verDetalleSueldo(idEmpleada, nombre) {
    empleadaActualIdDetalle = idEmpleada;
    empleadaActualNombreDetalle = nombre;
    document.getElementById('tituloModalDetalleSueldo').textContent = `Detalle de ${nombre}`;
    const tbody = document.getElementById('tablaDetalleSueldoBody');
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding: 20px; color: #888;">Cargando historial...</td></tr>';
    
    const modal = document.getElementById('modalDetalleSueldo');
    if (modal) modal.classList.add('active');

    const rolUsuario = obtenerRolSesion();
    const esAdmin = (rolUsuario !== 'Empleada');

    try {
        const respuesta = await fetch(`/api/empleadas/${idEmpleada}/sueldo-detalle`);
        const detalles = await respuesta.json();
        
        tbody.innerHTML = '';
        
        if (detalles.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding: 20px; color: #888;">No hay comisiones pendientes de cobro.</td></tr>';
            return;
        }
        
        detalles.forEach(d => {
            const fechaObj = new Date(d.Fecha_Hora);
            const fechaLimpia = fechaObj.toLocaleDateString('es-AR') + ' ' + fechaObj.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
            
            let desgloseMontoHtml = `$${(d.Total_Servicio || d.Total_Abonado || 0).toLocaleString('es-AR')}`;
            if (d.Descuento > 0 && d.Descuento_Afecta_Comision) {
                desgloseMontoHtml = `
                    <div style="font-weight: 600;">$${(d.Base_Comisionable || 0).toLocaleString('es-AR')}</div>
                    <div style="font-size: 11px; color: #2e7d32;">(Servicio $${(d.Total_Servicio || 0).toLocaleString('es-AR')} - Promo $${d.Descuento.toLocaleString('es-AR')})</div>
                `;
            } else if (d.Descuento > 0 && !d.Descuento_Afecta_Comision) {
                desgloseMontoHtml = `
                    <div style="font-weight: 600;">$${(d.Total_Servicio || d.Total_Abonado || 0).toLocaleString('es-AR')}</div>
                    <div style="font-size: 11px; color: #856404;">(Desc. $${d.Descuento.toLocaleString('es-AR')} absorbido por salón)</div>
                `;
            }

            const estaAjustada = (d.Comision_Ajustada !== null && d.Comision_Ajustada !== undefined);
            let columnaComisionHtml = '';
            if (estaAjustada) {
                columnaComisionHtml = `
                    <div style="font-weight: 700; color: #28a745;">$${Math.round(d.A_Cobrar).toLocaleString('es-AR')}</div>
                    <div style="margin-top: 2px;">
                        <span style="display: inline-block; font-size: 10px; background: #fff3cd; color: #856404; padding: 1px 6px; border-radius: 4px; font-weight: 700; border: 1px solid #ffeeba;">Ajustado</span>
                    </div>
                    <div style="font-size: 11px; color: #777; font-style: italic; margin-top: 2px;" title="${(d.Motivo_Ajuste_Comision || '').replace(/"/g, '&quot;')}">
                        ${d.Motivo_Ajuste_Comision ? (d.Motivo_Ajuste_Comision.length > 28 ? d.Motivo_Ajuste_Comision.substring(0, 26) + '...' : d.Motivo_Ajuste_Comision) : ''}
                    </div>
                `;
            } else {
                columnaComisionHtml = `<div style="font-weight: bold; color: #28a745;">$${Math.round(d.A_Cobrar).toLocaleString('es-AR')}</div>`;
            }

            let botonAccionHtml = '-';
            if (esAdmin) {
                const srvEscapado = (d.Nombre_Servicio || '').replace(/'/g, "\\'");
                const clientaEscapada = (d.Nombre_Clienta || '').replace(/'/g, "\\'");
                const motivoEscapado = (d.Motivo_Ajuste_Comision || '').replace(/'/g, "\\'").replace(/"/g, '&quot;');
                const comOriginal = Math.round(d.Comision_Calculada || d.A_Cobrar);
                const comAjustadaVal = estaAjustada ? d.Comision_Ajustada : 'null';

                botonAccionHtml = `
                    <button type="button" class="btn-icon" style="padding: 5px 8px; border: 1px solid #dcdcdc; border-radius: 4px; background: #fff; cursor: pointer; color: #555; display: inline-flex; align-items: center; justify-content: center;" onclick="abrirModalAjustarComision(${d.Id_Turno}, '${srvEscapado}', '${clientaEscapada}', ${comOriginal}, ${comAjustadaVal}, '${motivoEscapado}')" title="Ajustar comisión por excepción">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                    </button>
                `;
            }

            tbody.innerHTML += `
                <tr style="border-bottom: 1px solid #eee;">
                    <td style="padding: 11px 14px;">${fechaLimpia}</td>
                    <td style="padding: 11px 14px; font-weight: 500;">${d.Nombre_Clienta}</td>
                    <td style="padding: 11px 14px; color: #555;">${d.Nombre_Servicio}</td>
                    <td style="padding: 11px 14px; text-align: right;">${desgloseMontoHtml}</td>
                    <td style="padding: 11px 14px; text-align: center; color: var(--mostaza); font-weight: bold;">${Math.round(d.Porcentaje_Comision * 100)}%</td>
                    <td style="padding: 11px 14px; text-align: right;">${columnaComisionHtml}</td>
                    <td style="padding: 11px 8px; text-align: center;">${botonAccionHtml}</td>
                </tr>
            `;
        });
    } catch (error) {
        console.error(error);
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color: #d9534f; padding: 20px;">Error al cargar los datos.</td></tr>';
    }
}

let estadoModalLiquidar = {
    idEmpleada: null,
    nombre: '',
    modo: 'turnos',
    turnos: [],
    totalTurnos: 0,
    pagosParcialesPendientes: 0,
    saldoDisponible: 0
};

const modalLiquidarSueldoEl = document.getElementById('modalLiquidarSueldo');
if (modalLiquidarSueldoEl) {
    modalLiquidarSueldoEl.addEventListener('click', function(e) {
        if (e.target === modalLiquidarSueldoEl) cerrarModalLiquidarSueldo();
    });
}

function cerrarModalLiquidarSueldo() {
    const modal = document.getElementById('modalLiquidarSueldo');
    if (modal) modal.classList.remove('active');
}

function cambiarModoLiquidacion(modo) {
    estadoModalLiquidar.modo = modo;
    const tabTurnos = document.getElementById('tabLiqTurnos');
    const tabParcial = document.getElementById('tabLiqParcial');
    const panelTurnos = document.getElementById('panelLiqTurnos');
    const panelParcial = document.getElementById('panelLiqParcial');

    if (modo === 'turnos') {
        if (panelTurnos) panelTurnos.style.display = 'block';
        if (panelParcial) panelParcial.style.display = 'none';
        if (tabTurnos) {
            tabTurnos.style.background = '#ffffff';
            tabTurnos.style.color = '#2c2c2c';
            tabTurnos.style.boxShadow = '0 1px 3px rgba(0,0,0,0.08)';
        }
        if (tabParcial) {
            tabParcial.style.background = 'transparent';
            tabParcial.style.color = '#666';
            tabParcial.style.boxShadow = 'none';
        }
        recalcularSumadorTurnosLiq();
    } else {
        if (panelTurnos) panelTurnos.style.display = 'none';
        if (panelParcial) panelParcial.style.display = 'block';
        if (tabParcial) {
            tabParcial.style.background = '#ffffff';
            tabParcial.style.color = '#2c2c2c';
            tabParcial.style.boxShadow = '0 1px 3px rgba(0,0,0,0.08)';
        }
        if (tabTurnos) {
            tabTurnos.style.background = 'transparent';
            tabTurnos.style.color = '#666';
            tabTurnos.style.boxShadow = 'none';
        }
        recalcularResumenLiqParcial();
    }
}

function seleccionarTodosTurnosLiq(marcar) {
    const checks = document.querySelectorAll('.chk-turno-liq');
    checks.forEach(chk => { chk.checked = Boolean(marcar); });
    const chkMaster = document.getElementById('chkTodosTurnosLiq');
    if (chkMaster) chkMaster.checked = Boolean(marcar);
    if (marcar) {
        const inputFecha = document.getElementById('inputFechaCorteLiq');
        if (inputFecha) inputFecha.value = '';
    }
    recalcularSumadorTurnosLiq();
}

function aplicarFiltroFechaCorteLiq() {
    const fechaCorte = document.getElementById('inputFechaCorteLiq')?.value;
    if (!fechaCorte) return;

    const checks = document.querySelectorAll('.chk-turno-liq');
    checks.forEach(chk => {
        const fechaTurno = chk.getAttribute('data-fecha') || '';
        chk.checked = (fechaTurno !== '' && fechaTurno <= fechaCorte);
    });
    recalcularSumadorTurnosLiq();
}

function recalcularSumadorTurnosLiq() {
    const checks = document.querySelectorAll('.chk-turno-liq');
    const totalCantidad = checks.length;
    let cantidadSel = 0;
    let subtotalSel = 0;

    checks.forEach(chk => {
        if (chk.checked) {
            cantidadSel++;
            subtotalSel += parseFloat(chk.getAttribute('data-comision')) || 0;
        }
    });

    const chkMaster = document.getElementById('chkTodosTurnosLiq');
    if (chkMaster) {
        chkMaster.checked = (totalCantidad > 0 && cantidadSel === totalCantidad);
        chkMaster.indeterminate = (cantidadSel > 0 && cantidadSel < totalCantidad);
    }

    const parciales = estadoModalLiquidar.pagosParcialesPendientes || 0;
    const totalTurnosTodos = estadoModalLiquidar.totalTurnos || 0;
    const errorDiv = document.getElementById('errorTurnosInsuficientesLiq');
    const btnConfirmar = document.getElementById('btnConfirmarLiquidacion');

    const contadorEl = document.getElementById('liqContadorTurnos');
    const subtotalEl = document.getElementById('liqSubtotalTurnos');
    const filaParciales = document.getElementById('filaParcialesDescontarLiq');
    const montoParcialesEl = document.getElementById('liqMontoParcialesDescontar');
    const totalPagarEl = document.getElementById('liqTotalPagarAhora');
    const restanteEl = document.getElementById('liqSaldoRestanteTurnos');

    if (contadorEl) contadorEl.textContent = `${cantidadSel} de ${totalCantidad} turnos seleccionados`;
    if (subtotalEl) subtotalEl.textContent = `$${Math.round(subtotalSel).toLocaleString('es-AR')}`;

    if (filaParciales && montoParcialesEl) {
        if (parciales > 0) {
            filaParciales.style.display = 'flex';
            montoParcialesEl.textContent = `-$${Math.round(parciales).toLocaleString('es-AR')}`;
        } else {
            filaParciales.style.display = 'none';
        }
    }

    const cubreParciales = (subtotalSel + 0.01 >= parciales);
    const netoAPagar = Math.max(0, subtotalSel - parciales);
    const quedaraAcumulado = Math.max(0, totalTurnosTodos - subtotalSel);

    if (totalPagarEl) totalPagarEl.textContent = `$${Math.round(netoAPagar).toLocaleString('es-AR')}`;
    if (restanteEl) restanteEl.textContent = `$${Math.round(quedaraAcumulado).toLocaleString('es-AR')}`;

    if (estadoModalLiquidar.modo === 'turnos') {
        if (cantidadSel === 0) {
            if (errorDiv) {
                errorDiv.style.display = 'block';
                errorDiv.textContent = 'Seleccioná al menos un turno para liquidar.';
            }
            if (btnConfirmar) btnConfirmar.disabled = true;
        } else if (!cubreParciales) {
            if (errorDiv) {
                errorDiv.style.display = 'block';
                errorDiv.textContent = `Los turnos seleccionados deben sumar al menos $${Math.round(parciales).toLocaleString('es-AR')} para cubrir los pagos parciales previos.`;
            }
            if (btnConfirmar) btnConfirmar.disabled = true;
        } else {
            if (errorDiv) errorDiv.style.display = 'none';
            if (btnConfirmar) btnConfirmar.disabled = false;
        }
    }
}

function recalcularResumenLiqParcial() {
    const disponible = estadoModalLiquidar.saldoDisponible || 0;
    const inputMonto = document.getElementById('inputMontoLiqParcial');
    const monto = parseFloat(inputMonto?.value) || 0;
    const errorEl = document.getElementById('errorMontoParcialLiq');
    const restanteEl = document.getElementById('liqParcialSaldoRestante');
    const labelRestanteEl = document.getElementById('liqParcialLabelRestante');
    const btnConfirmar = document.getElementById('btnConfirmarLiquidacion');

    const restante = Math.max(0, disponible - monto);
    if (restanteEl) restanteEl.textContent = `$${Math.round(restante).toLocaleString('es-AR')}`;

    if (labelRestanteEl) {
        if (monto > 0 && Math.abs(monto - disponible) < 0.01) {
            labelRestanteEl.textContent = 'Cubre el 100% del saldo (cerrará todos los turnos pendientes):';
        } else {
            labelRestanteEl.textContent = 'Saldo que quedará acumulado:';
        }
    }

    if (estadoModalLiquidar.modo === 'parcial') {
        if (disponible <= 0) {
            if (errorEl) {
                errorEl.style.display = 'block';
                errorEl.textContent = 'No hay saldo acumulado disponible para liquidar.';
            }
            if (btnConfirmar) btnConfirmar.disabled = true;
        } else if (monto <= 0) {
            if (errorEl) errorEl.style.display = 'none';
            if (btnConfirmar) btnConfirmar.disabled = true;
        } else if (monto > disponible + 0.01) {
            if (errorEl) {
                errorEl.style.display = 'block';
                errorEl.textContent = `El monto no puede superar el saldo acumulado ($${Math.round(disponible).toLocaleString('es-AR')}).`;
            }
            if (btnConfirmar) btnConfirmar.disabled = true;
        } else {
            if (errorEl) errorEl.style.display = 'none';
            if (btnConfirmar) btnConfirmar.disabled = false;
        }
    }
}

async function liquidarSueldo(idEmpleada, nombre) {
    estadoModalLiquidar = {
        idEmpleada,
        nombre,
        modo: 'turnos',
        turnos: [],
        totalTurnos: 0,
        pagosParcialesPendientes: 0,
        saldoDisponible: 0
    };

    const tituloSpan = document.querySelector('#tituloModalLiquidar span');
    if (tituloSpan) tituloSpan.textContent = `Liquidar a ${nombre}`;

    const tbody = document.getElementById('tablaTurnosLiquidarBody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px; color: #888;">Cargando turnos pendientes...</td></tr>';

    const inputFecha = document.getElementById('inputFechaCorteLiq');
    if (inputFecha) inputFecha.value = '';
    const inputMontoParcial = document.getElementById('inputMontoLiqParcial');
    if (inputMontoParcial) inputMontoParcial.value = '';
    const inputObsParcial = document.getElementById('inputObsLiqParcial');
    if (inputObsParcial) inputObsParcial.value = '';

    const alertaParciales = document.getElementById('alertaParcialesPreviosLiq');
    if (alertaParciales) alertaParciales.style.display = 'none';

    const modal = document.getElementById('modalLiquidarSueldo');
    if (modal) modal.classList.add('active');

    cambiarModoLiquidacion('turnos');

    try {
        const resp = await fetch(`/api/empleadas/${idEmpleada}/liquidacion-preview`);
        if (!resp.ok) throw new Error('Error consultando turnos pendientes');
        const data = await resp.json();

        estadoModalLiquidar.turnos = data.turnos || [];
        estadoModalLiquidar.totalTurnos = parseFloat(data.totalTurnos) || 0;
        estadoModalLiquidar.pagosParcialesPendientes = parseFloat(data.pagosParcialesPendientes) || 0;
        estadoModalLiquidar.saldoDisponible = parseFloat(data.saldoDisponible) || 0;

        if (alertaParciales && estadoModalLiquidar.pagosParcialesPendientes > 0) {
            alertaParciales.style.display = 'block';
            alertaParciales.innerHTML = `
                <strong>Pagos parciales previos:</strong> Esta profesional ya recibió <strong>$${Math.round(estadoModalLiquidar.pagosParcialesPendientes).toLocaleString('es-AR')}</strong> en pagos parciales que se descontarán automáticamente al cerrar turnos.
            `;
        }

        const saldoDispEl = document.getElementById('liqParcialSaldoDisponible');
        if (saldoDispEl) saldoDispEl.textContent = `$${Math.round(estadoModalLiquidar.saldoDisponible).toLocaleString('es-AR')}`;
        if (inputMontoParcial) inputMontoParcial.max = Math.round(estadoModalLiquidar.saldoDisponible);

        if (tbody) {
            tbody.innerHTML = '';
            if (estadoModalLiquidar.turnos.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 24px; color: #888;">No hay turnos pendientes para liquidar.</td></tr>';
            } else {
                estadoModalLiquidar.turnos.forEach(t => {
                    const fechaIso = extraerFechaLocalISO(t.Fecha_Hora, t.Fecha_ISO);
                    const fechaObj = new Date(t.Fecha_Hora);
                    const fechaLimpia = fechaObj.toLocaleDateString('es-AR') + ' ' + fechaObj.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
                    const comisionNum = parseFloat(t.A_Cobrar) || 0;
                    const badgeAjustado = (t.Comision_Ajustada !== null && t.Comision_Ajustada !== undefined)
                        ? '<span style="display: inline-block; margin-left: 5px; font-size: 10px; background: #fff3cd; color: #856404; padding: 1px 5px; border-radius: 4px; font-weight: 700;">Ajustado</span>'
                        : '';

                    tbody.innerHTML += `
                        <tr style="border-bottom: 1px solid #eee;">
                            <td style="padding: 9px 12px; text-align: center;">
                                <input type="checkbox" class="chk-turno-liq" data-id="${t.Id_Turno}" data-comision="${comisionNum}" data-fecha="${fechaIso}" onchange="recalcularSumadorTurnosLiq()" checked style="cursor: pointer; width: 15px; height: 15px;">
                            </td>
                            <td style="padding: 9px 10px; color: #555; white-space: nowrap;">${fechaLimpia}</td>
                            <td style="padding: 9px 10px; font-weight: 500;">${t.Nombre_Clienta}</td>
                            <td style="padding: 9px 10px; color: #555;">${t.Nombre_Servicio}</td>
                            <td style="padding: 9px 12px; text-align: right; font-weight: 600; color: #28a745; white-space: nowrap;">
                                $${Math.round(comisionNum).toLocaleString('es-AR')}${badgeAjustado}
                            </td>
                        </tr>
                    `;
                });
            }
        }

        recalcularSumadorTurnosLiq();
    } catch (err) {
        console.error('Error cargando modal de liquidación:', err);
        if (tbody) tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px; color: #d9534f;">Error al cargar los turnos pendientes.</td></tr>';
        const btnConfirmar = document.getElementById('btnConfirmarLiquidacion');
        if (btnConfirmar) btnConfirmar.disabled = true;
    }
}

async function confirmarLiquidacionSueldo() {
    const { idEmpleada, nombre, modo, pagosParcialesPendientes, totalTurnos, saldoDisponible } = estadoModalLiquidar;
    if (!idEmpleada) return;

    let payload = {};
    let resumenHtml = '';

    if (modo === 'turnos') {
        const checks = document.querySelectorAll('.chk-turno-liq:checked');
        const idsTurnos = [];
        let subtotal = 0;
        checks.forEach(chk => {
            idsTurnos.push(parseInt(chk.getAttribute('data-id'), 10));
            subtotal += parseFloat(chk.getAttribute('data-comision')) || 0;
        });

        if (idsTurnos.length === 0) {
            mostrarNotificacion('Seleccioná al menos un turno para liquidar.', 'warning');
            return;
        }

        if (subtotal + 0.01 < pagosParcialesPendientes) {
            mostrarNotificacion('Los turnos seleccionados no cubren los pagos parciales previos.', 'warning');
            return;
        }

        const neto = Math.max(0, subtotal - pagosParcialesPendientes);
        const restante = Math.max(0, totalTurnos - subtotal);
        payload = { modo: 'turnos', idsTurnos };

        const lineaParciales = pagosParcialesPendientes > 0
            ? `<div><strong>Pagos parciales previos:</strong> <span style="color: #856404;">-$${Math.round(pagosParcialesPendientes).toLocaleString('es-AR')}</span></div>`
            : '';

        resumenHtml = `
            ¿Confirmás la liquidación para <strong>${nombre}</strong>?
            <div style="margin-top: 12px; padding: 12px 14px; background: #f8f9fa; border: 1px solid #e9ecef; border-radius: 8px; text-align: left; font-size: 13.5px; line-height: 1.7;">
                <div><strong>Turnos a liquidar:</strong> ${idsTurnos.length} de ${estadoModalLiquidar.turnos.length}</div>
                <div><strong>Subtotal turnos:</strong> $${Math.round(subtotal).toLocaleString('es-AR')}</div>
                ${lineaParciales}
                <div><strong>Quedará acumulado:</strong> $${Math.round(restante).toLocaleString('es-AR')}</div>
                <div style="margin-top: 6px; padding-top: 6px; border-top: 1px dashed #dcdcdc; font-size: 15px;">
                    <strong>Total a entregar ahora:</strong> <span style="color: #28a745; font-weight: 700;">$${Math.round(neto).toLocaleString('es-AR')}</span>
                </div>
            </div>
        `;
    } else {
        const montoParcial = parseFloat(document.getElementById('inputMontoLiqParcial')?.value) || 0;
        const observacion = (document.getElementById('inputObsLiqParcial')?.value || '').trim();

        if (montoParcial <= 0) {
            mostrarNotificacion('Ingresá un monto válido mayor a $0.', 'warning');
            return;
        }
        if (montoParcial > saldoDisponible + 0.01) {
            mostrarNotificacion('El monto no puede superar el saldo acumulado.', 'warning');
            return;
        }

        const restante = Math.max(0, saldoDisponible - montoParcial);
        const cierraTodo = Math.abs(montoParcial - saldoDisponible) < 0.01;
        payload = { modo: 'parcial', montoParcial, observacion };

        resumenHtml = `
            ¿Confirmás el ${cierraTodo ? 'pago total' : 'pago parcial'} para <strong>${nombre}</strong>?
            <div style="margin-top: 12px; padding: 12px 14px; background: #f8f9fa; border: 1px solid #e9ecef; border-radius: 8px; text-align: left; font-size: 13.5px; line-height: 1.7;">
                <div><strong>Modalidad:</strong> ${cierraTodo ? 'Liquidación completa (cierra turnos pendientes)' : 'Pago parcial sobre saldo acumulado'}</div>
                ${observacion ? `<div><strong>Observación:</strong> ${observacion}</div>` : ''}
                <div><strong>Quedará acumulado:</strong> $${Math.round(restante).toLocaleString('es-AR')}</div>
                <div style="margin-top: 6px; padding-top: 6px; border-top: 1px dashed #dcdcdc; font-size: 15px;">
                    <strong>Monto a entregar ahora:</strong> <span style="color: #28a745; font-weight: 700;">$${Math.round(montoParcial).toLocaleString('es-AR')}</span>
                </div>
            </div>
        `;
    }

    const confirmacion = await pedirConfirmacion(resumenHtml, {
        esHtml: true,
        colorBoton: '#28a745',
        textoBoton: 'Sí, confirmar pago'
    });
    if (!confirmacion) return;

    try {
        const respuesta = await fetch(`/api/empleadas/${idEmpleada}/liquidar`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const resData = await respuesta.json().catch(() => ({}));
        if (respuesta.ok) {
            mostrarNotificacion(resData.message || 'Liquidación registrada con éxito.', 'success');
            cerrarModalLiquidarSueldo();
            cargarEmpleadas();
        } else {
            mostrarNotificacion(resData.error || 'No se pudo completar la liquidación.', 'error');
        }
    } catch (error) {
        console.error(error);
        mostrarNotificacion('Error de conexión con el servidor.', 'error');
    }
}

function cerrarModalEspecialidades() {
    const modal = document.getElementById('modalEspecialidades');
    if (modal) modal.classList.remove('active');
}

async function abrirModalEspecialidades(idEmpleada, nombre) {
    document.getElementById('idEspecialidadOculto').value = idEmpleada;
    document.getElementById('tituloModalEspecialidades').textContent = `Áreas de ${nombre}`;
    
    const contenedor = document.getElementById('contenedorListaAreas');
    contenedor.innerHTML = '<p style="text-align:center; color:#888;">Cargando áreas...</p>';
    
    const modal = document.getElementById('modalEspecialidades');
    if (modal) modal.classList.add('active');

    try {
        const resAreas = await fetch('/api/areas');
        const areasDisponibles = await resAreas.json();
        
        const resAsignadas = await fetch(`/api/empleadas/${idEmpleada}/areas`);
        const areasAsignadas = await resAsignadas.json();
        
        contenedor.innerHTML = '';
        
        if(areasDisponibles.length === 0) {
            contenedor.innerHTML = '<p style="text-align:center; color:#888;">No hay áreas registradas en los servicios.</p>';
            return;
        }

        areasDisponibles.forEach(areaObj => {
            const nombreArea = areaObj.Area;
            const asignada = areasAsignadas.find(a => a.Area === nombreArea);
            
            const estaChequeado = asignada ? 'checked' : '';
            const comisionValor = asignada ? asignada.Porcentaje_Comision : '0.50'; 

            const div = document.createElement('div');
            div.style.display = 'flex';
            div.style.alignItems = 'center';
            div.style.justifyContent = 'space-between';
            div.style.padding = '10px';
            div.style.borderBottom = '1px solid #f9f9f9';

            div.innerHTML = `
                <label style="display:flex; align-items:center; gap:8px; font-size:14px; cursor:pointer;">
                    <input type="checkbox" class="check-area" value="${nombreArea}" ${estaChequeado}>
                    ${nombreArea}
                </label>
                <div style="display:flex; align-items:center; gap:5px;">
                    <span style="font-size:12px; color:#666;">Comisión:</span>
                    <input type="number" step="0.05" min="0" max="1" class="input-comision" data-area="${nombreArea}" value="${comisionValor}" style="width: 70px; padding: 4px; border: 1px solid #ccc; border-radius: 4px; font-size: 13px;" ${estaChequeado ? '' : 'disabled'}>
                </div>
            `;
            contenedor.appendChild(div);
        });

        const checkboxes = contenedor.querySelectorAll('.check-area');
        checkboxes.forEach(chk => {
            chk.addEventListener('change', function() {
                const inputRelacionado = contenedor.querySelector(`.input-comision[data-area="${this.value}"]`);
                if (inputRelacionado) {
                    inputRelacionado.disabled = !this.checked;
                }
            });
        });

    } catch (error) {
        console.error(error);
        contenedor.innerHTML = '<p style="text-align:center; color:#d9534f;">Error al cargar la información.</p>';
    }
}

async function guardarEspecialidades() {
    const idEmpleada = document.getElementById('idEspecialidadOculto').value;
    const contenedor = document.getElementById('contenedorListaAreas');
    
    const checkboxes = contenedor.querySelectorAll('.check-area:checked');
    const areasParaGuardar = [];

    checkboxes.forEach(chk => {
        const nombreArea = chk.value;
        const inputComision = contenedor.querySelector(`.input-comision[data-area="${nombreArea}"]`);
        const valorComision = inputComision ? parseFloat(inputComision.value) : 0.50;
        
        areasParaGuardar.push({
            area: nombreArea,
            comision: valorComision
        });
    });

    try {
        const respuesta = await fetch(`/api/empleadas/${idEmpleada}/areas`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ areas: areasParaGuardar })
        });

        if (respuesta.ok) {
            mostrarNotificacion("Áreas actualizadas correctamente.", "success");
            cerrarModalEspecialidades();
            await cargarEmpleadas();
            if (obtenerRolSesion() !== 'Empleada') {
                await inicializarAgendaDiaria();
            }
        } else {
            mostrarNotificacion("Error al guardar la configuración.", "error");
        }
    } catch (error) {
        console.error(error);
        mostrarNotificacion("Error de conexión.", "error");
    }
}

function cambiarVistaEmpleadas(vista) {
    const vistaSaldos = document.getElementById('vistaSaldosEmpleadas');
    const vistaCobros = document.getElementById('vistaCobrosEmpleadas');
    const btnSaldos = document.getElementById('btnVistaSaldos');
    const btnCobros = document.getElementById('btnVistaCobros');
    
    const buscadorPrincipal = document.getElementById('buscadorEmpleadas'); 
    const btnNueva = document.getElementById('btnNuevaEmpleada');

    if (vista === 'saldos') {
        vistaSaldos.style.display = 'block';
        vistaCobros.style.display = 'none';
        btnSaldos.classList.add('active');
        btnCobros.classList.remove('active');
        
        if (buscadorPrincipal) buscadorPrincipal.style.display = 'inline-block';
        if (btnNueva) btnNueva.style.display = 'inline-block';
        
    } else if (vista === 'cobros') {
        vistaSaldos.style.display = 'none';
        vistaCobros.style.display = 'block';
        btnCobros.classList.add('active');
        btnSaldos.classList.remove('active');
        
        if (buscadorPrincipal) buscadorPrincipal.style.display = 'none';
        if (btnNueva) btnNueva.style.display = 'none';
        
        cargarHistorialCobros(); 
    }
}

async function cargarHistorialCobros() {
    try {
        const respuesta = await fetch('/api/liquidaciones');
        memoriaLiquidaciones = await respuesta.json();
        aplicarFiltrosCobros(); 
    } catch (error) {
        console.error("Error al cargar historial:", error);
        document.getElementById('tablaHistorialCobrosBody').innerHTML = '<tr><td colspan="3" style="text-align:center; color:#d9534f; padding: 20px;">Error de conexión con el servidor.</td></tr>';
    }
}

function aplicarFiltrosCobros() {
    const textoBuscado = document.getElementById('buscadorHistorialCobros').value.toLowerCase();
    const rangoValor = document.getElementById('rangoFechaCobros').value;
    let fechaDesde = null, fechaHasta = null;

    if (rangoValor) {
        if (rangoValor.includes(' a ')) {
            [fechaDesde, fechaHasta] = rangoValor.split(' a ');
        } else if (rangoValor.includes(' to ')) {
            [fechaDesde, fechaHasta] = rangoValor.split(' to ');
        } else if (rangoValor.length === 10) {
            fechaDesde = rangoValor;
            fechaHasta = rangoValor;
        }
    }

    const filtradas = memoriaLiquidaciones.filter(liq => {
        const cumpleTexto = liq.Nombre_Ap.toLowerCase().includes(textoBuscado);
        let cumpleFecha = true;

        if (fechaDesde && fechaHasta) {
            const fechaLiq = extraerFechaLocalISO(liq.Fecha, liq.Fecha_ISO);
            cumpleFecha = (fechaLiq >= fechaDesde) && (fechaLiq <= fechaHasta);
        }

        return cumpleTexto && cumpleFecha;
    });

    dibujarTablaCobros(filtradas);
}

function dibujarTablaCobros(lista) {
    const tbody = document.getElementById('tablaHistorialCobrosBody');
    const contadorEl = document.getElementById('contadorLiquidacionesSuperiores');
    const totalEl = document.getElementById('totalLiquidacionesSuperiores');

    const cantidad = Array.isArray(lista) ? lista.length : 0;
    const totalLiquidado = Array.isArray(lista)
        ? lista.reduce((acc, liq) => acc + (parseFloat(liq.Monto_Total) || 0), 0)
        : 0;

    if (contadorEl) {
        contadorEl.textContent = cantidad === 1
            ? '1 liquidación en pantalla'
            : `${cantidad.toLocaleString('es-AR')} liquidaciones en pantalla`;
    }
    if (totalEl) {
        totalEl.textContent = `$${Math.round(totalLiquidado).toLocaleString('es-AR')}`;
    }

    if (!tbody) return;
    
    tbody.innerHTML = '';

    if (cantidad === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:30px; color:#888;">No se encontraron registros de cobro con esos filtros.</td></tr>';
        return;
    }

    lista.forEach(liq => {
        const fechaLimpia = formatearFechaLocalAR(liq.Fecha, liq.Fecha_ISO);
        const badgeParcial = liq.Es_Parcial
            ? ' <span style="display:inline-block; margin-left:6px; font-size:10.5px; background:#fff3cd; color:#856404; padding:2px 6px; border-radius:4px; font-weight:700; border:1px solid #ffeeba;">Parcial</span>'
            : '';
        
        tbody.innerHTML += `
            <tr style="border-bottom: 1px solid #eee; transition: background-color 0.2s;">
                <td style="padding: 11px 14px; color: #555;">${fechaLimpia}</td>
                <td style="padding: 11px 14px; font-weight: 500; color: #333;">${liq.Nombre_Ap}</td>
                <td style="padding: 11px 14px; font-weight: 600; color: #28a745;">$${Math.round(liq.Monto_Total || 0).toLocaleString('es-AR')}${badgeParcial}</td>
                <td style="padding: 11px 14px; text-align: center;">
                    <button class="btn-icon" onclick="abrirDetalleCobro(${liq.Id_Liquidacion})" title="Ver detalle del pago" style="color: #d4a347; border: none; background: transparent; cursor: pointer; padding: 4px;">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="transition: transform 0.2s;" onmouseover="this.style.transform='scale(1.1)'" onmouseout="this.style.transform='scale(1)'">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                            <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                    </button>
                </td>
            </tr>
        `;
    });
}

async function abrirDetalleCobro(idLiquidacion) {
    const modal = document.getElementById('modalDetalleHistorial');
    const tbody = document.getElementById('tablaDetalleHistorialBody');
    const resumenDiv = document.getElementById('resumenDetalleHistorial');
    const tablaCont = document.getElementById('contenedorTablaDetalleHistorial');
    
    if (resumenDiv) {
        resumenDiv.style.display = 'none';
        resumenDiv.innerHTML = '';
    }
    if (tablaCont) tablaCont.style.display = 'block';
    tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 20px; color: #888;">Cargando detalles de los turnos...</td></tr>';
    modal.classList.add('active'); 

    try {
        const respuesta = await fetch(`/api/liquidaciones/${idLiquidacion}/detalles`);
        
        if (!respuesta.ok) {
            throw new Error("Error en la respuesta del servidor");
        }
        
        const data = await respuesta.json();
        const liquidacion = Array.isArray(data) ? null : data.liquidacion;
        const detalles = Array.isArray(data) ? data : (data.turnos || []);
        
        tbody.innerHTML = '';

        if (liquidacion && liquidacion.Es_Parcial) {
            const fechaLimpia = formatearFechaLocalAR(liquidacion.Fecha, liquidacion.Fecha_ISO);
            if (tablaCont) tablaCont.style.display = 'none';
            if (resumenDiv) {
                resumenDiv.style.display = 'block';
                resumenDiv.innerHTML = `
                    <div style="background: #fdfaf2; border: 1px solid #e6c883; border-left: 4px solid var(--mostaza); border-radius: 8px; padding: 16px 18px; line-height: 1.7; font-size: 14px; color: #333;">
                        <div style="display: flex; align-items: center; gap: 8px; font-weight: 700; color: #6b521e; margin-bottom: 6px;">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
                            Pago parcial sobre saldo acumulado
                        </div>
                        <div><strong>Fecha:</strong> ${fechaLimpia}</div>
                        <div><strong>Monto entregado:</strong> <span style="color: #28a745; font-weight: 700;">$${Math.round(liquidacion.Monto_Total || 0).toLocaleString('es-AR')}</span></div>
                        ${liquidacion.Observacion ? `<div><strong>Observación:</strong> ${liquidacion.Observacion}</div>` : ''}
                        <div style="font-size: 12.5px; color: #666; margin-top: 8px;">Este pago se descontó del saldo acumulado y no cierra turnos individuales hasta la liquidación definitiva.</div>
                    </div>
                `;
            }
            return;
        }

        if (liquidacion && parseFloat(liquidacion.Monto_Parciales_Descontados) > 0 && resumenDiv) {
            const descParcial = Math.round(parseFloat(liquidacion.Monto_Parciales_Descontados));
            const netoEntregado = Math.round(parseFloat(liquidacion.Monto_Total) || 0);
            resumenDiv.style.display = 'block';
            resumenDiv.innerHTML = `
                <div style="background: #fdfaf2; border: 1px solid #e6c883; border-left: 4px solid var(--mostaza); border-radius: 6px; padding: 10px 14px; font-size: 13px; color: #6b521e;">
                    En esta liquidación se descontaron <strong>-$${descParcial.toLocaleString('es-AR')}</strong> entregados previamente en pagos parciales. <strong>Neto entregado en este pago: $${netoEntregado.toLocaleString('es-AR')}</strong>.
                </div>
            `;
        }
        
        if (detalles.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 30px; color: #888; font-style: italic;">No se encontraron detalles para este cobro (posiblemente sea un registro antiguo).</td></tr>';
            return;
        }
        
        detalles.forEach(item => {
            const fechaLimpia = formatearFechaLocalAR(item.Fecha_Hora, item.Fecha_ISO);
            
            let desgloseHistorialHtml = `$${(item.Total_Servicio || item.Monto_Abonado || 0).toLocaleString('es-AR')}`;
            if (item.Descuento > 0 && item.Descuento_Afecta_Comision) {
                desgloseHistorialHtml = `
                    <div style="font-weight: 600;">$${(item.Base_Comisionable || 0).toLocaleString('es-AR')}</div>
                    <div style="font-size: 11px; color: #2e7d32;">(Servicio $${(item.Total_Servicio || item.Monto_Abonado || 0).toLocaleString('es-AR')} - Promo $${item.Descuento.toLocaleString('es-AR')})</div>
                `;
            } else if (item.Descuento > 0 && !item.Descuento_Afecta_Comision) {
                desgloseHistorialHtml = `
                    <div style="font-weight: 600;">$${(item.Total_Servicio || item.Monto_Abonado || 0).toLocaleString('es-AR')}</div>
                    <div style="font-size: 11px; color: #856404;">(Desc. $${item.Descuento.toLocaleString('es-AR')} absorbido por salón)</div>
                `;
            }

            const estaAjustada = (item.Comision_Ajustada !== null && item.Comision_Ajustada !== undefined);
            let columnaComisionHistorialHtml = '';
            if (estaAjustada) {
                columnaComisionHistorialHtml = `
                    <div style="font-weight: 600; color: #28a745;">$${Math.round(item.Comision).toLocaleString('es-AR')}</div>
                    <div style="margin-top: 2px;">
                        <span style="display: inline-block; font-size: 10px; background: #fff3cd; color: #856404; padding: 1px 6px; border-radius: 4px; font-weight: 700; border: 1px solid #ffeeba;">Ajustado</span>
                    </div>
                    <div style="font-size: 11px; color: #777; font-style: italic; margin-top: 2px;" title="${(item.Motivo_Ajuste_Comision || '').replace(/"/g, '&quot;')}">
                        ${item.Motivo_Ajuste_Comision ? (item.Motivo_Ajuste_Comision.length > 28 ? item.Motivo_Ajuste_Comision.substring(0, 26) + '...' : item.Motivo_Ajuste_Comision) : ''}
                    </div>
                `;
            } else {
                columnaComisionHistorialHtml = `<div style="font-weight: 600; color: #28a745;">$${Math.round(item.Comision).toLocaleString('es-AR')}</div>`;
            }

            tbody.innerHTML += `
                <tr style="border-bottom: 1px solid #eee;">
                    <td style="padding: 11px 14px; color: #555;">${fechaLimpia}</td>
                    <td style="padding: 11px 14px;">${item.Nombre_Clienta}</td>
                    <td style="padding: 11px 14px; color: #666;">${item.Nombre_Servicio}</td>
                    <td style="padding: 11px 14px; text-align: right;">${desgloseHistorialHtml}</td>
                    <td style="padding: 11px 14px; text-align: center; color: #888;">${Math.round(item.Porcentaje)}%</td>
                    <td style="padding: 11px 14px; text-align: right;">${columnaComisionHistorialHtml}</td>
                </tr>
            `;
        });
        
    } catch (error) {
        console.error("Error al buscar el desglose:", error);
        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 20px; color: #d9534f;">Hubo un error al cargar la información.</td></tr>';
    }
}

const modalDetalleHistorial = document.getElementById('modalDetalleHistorial');
if (modalDetalleHistorial) {
    modalDetalleHistorial.addEventListener('click', function(e) {
        if (e.target === modalDetalleHistorial) cerrarModalHistorial();
    });
}

function cerrarModalHistorial() {
    const modal = document.getElementById('modalDetalleHistorial');
    if (modal) modal.classList.remove('active');
}

async function cargarMisPagos() {
    const tbody = document.getElementById('tablaMisPagosBody');
    if (!tbody) return;

    const token = obtenerTokenSesion();
    if (!token) return;

    try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        const idEmpleada = payload.idEmpleada || payload.Id_Empleada || payload.id; 

        const respuesta = await fetch(`/api/empleadas/${idEmpleada}/liquidaciones`);
        
        if (!respuesta.ok) throw new Error("Error al traer los pagos");
        
        const pagos = await respuesta.json();
        
        tbody.innerHTML = '';
        
        if (pagos.length === 0) {
            tbody.innerHTML = '<tr><td colspan="3" style="text-align: center; padding: 30px; color: #888; font-style: italic;">Todavía no tenés pagos registrados.</td></tr>';
            return;
        }
        
        pagos.forEach(pago => {
            const fechaLimpia = formatearFechaLocalAR(pago.Fecha, pago.Fecha_ISO);
            const badgeParcial = pago.Es_Parcial
                ? ' <span style="display:inline-block; margin-left:6px; font-size:10.5px; background:#fff3cd; color:#856404; padding:2px 6px; border-radius:4px; font-weight:700; border:1px solid #ffeeba;">Parcial</span>'
                : '';
            
            tbody.innerHTML += `
                <tr style="border-bottom: 1px solid #eee; transition: background-color 0.2s;">
                    <td style="padding: 11px 14px; color: #555;">${fechaLimpia}</td>
                    <td style="padding: 11px 14px; font-weight: 600; color: #28a745;">$${Math.round(pago.Monto_Total || 0).toLocaleString('es-AR')}${badgeParcial}</td>
                    <td style="padding: 11px 14px; text-align: center;">
                        <button class="btn-icon" onclick="abrirDetalleCobro(${pago.Id_Liquidacion})" title="Ver detalle del pago" style="color: #d4a347; border: none; background: transparent; cursor: pointer; padding: 4px;">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="transition: transform 0.2s;" onmouseover="this.style.transform='scale(1.1)'" onmouseout="this.style.transform='scale(1)'">
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                <circle cx="12" cy="12" r="3"></circle>
                            </svg>
                        </button>
                    </td>
                </tr>
            `;
        });

    } catch (error) {
        console.error("Error al cargar Mis Pagos:", error);
        tbody.innerHTML = '<tr><td colspan="3" style="text-align: center; padding: 30px; color: #d9534f;">Hubo un problema de conexión. Intentá nuevamente.</td></tr>';
    }
}

if (buscadorEmpleadas) {
    buscadorEmpleadas.addEventListener('input', function() {
        actualizarContadorYBusquedaEmpleadas();
    });
}


// ==========================================================================
// 8. MÓDULO DE FINANZAS (Registro de Gastos e Ingresos manuales)
// ==========================================================================

let memoriaGastos = [];
const modalGasto = document.getElementById('modalNuevoGasto');
const modalNuevoIngreso = document.getElementById('modalNuevoIngreso');

if (modalGasto) {
    modalGasto.addEventListener('click', function(e) {
        if(e.target === modalGasto) cerrarModalGasto();
    });
}

function abrirModalGasto() {
    if (modalGasto) modalGasto.classList.add('active');
}

function cerrarModalGasto() {
    if (modalGasto) modalGasto.classList.remove('active');
}

function prepararNuevoGasto() {
    document.getElementById('idGastoOculto').value = '';
    document.getElementById('descGastoInput').value = '';
    document.getElementById('montoGastoInput').value = '';
    document.getElementById('selectCategoriaGasto').value = '';
    document.getElementById('selectMedioPagoGasto').value = '';
    
    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, '0');
    const dd = String(hoy.getDate()).padStart(2, '0');
    document.getElementById('fechaGastoInput').value = `${yyyy}-${mm}-${dd}`;
    
    document.getElementById('tituloModalGasto').textContent = 'Registrar Nuevo Gasto';
    abrirModalGasto();
}

async function cargarCategoriasGasto() {
    try {
        const respuesta = await fetch('/api/categorias-gastos');
        const categorias = await respuesta.json();
        
        const selectModal = document.getElementById('selectCategoriaGasto');
        const selectFiltro = document.getElementById('filtroCategoriaGasto');
        
        if (selectModal) {
            selectModal.innerHTML = '<option value="">Seleccione...</option>';
            categorias.forEach(cat => selectModal.innerHTML += `<option value="${cat.Id_Categoria}">${cat.Nombre}</option>`);
        }
        if (selectFiltro) {
            selectFiltro.innerHTML = '<option value="todas">Todas las categorías</option>';
            categorias.forEach(cat => selectFiltro.innerHTML += `<option value="${cat.Nombre}">${cat.Nombre}</option>`);
        }
    } catch (error) {
        console.error("Error conectando con la API de categorías:", error);
    }
}

const aniosRegistradosPorSelect = {};

function extraerFechaLocalISO(valor, fechaIsoDirecta = null) {
    if (fechaIsoDirecta && /^\d{4}-\d{2}-\d{2}$/.test(String(fechaIsoDirecta).trim())) {
        return String(fechaIsoDirecta).trim();
    }
    if (!valor) return '';
    const str = String(valor).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
    const d = new Date(str);
    if (isNaN(d.getTime())) return str.split('T')[0];
    const anio = d.getFullYear();
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    const dia = String(d.getDate()).padStart(2, '0');
    return `${anio}-${mes}-${dia}`;
}

function formatearFechaLocalAR(valor, fechaIsoDirecta = null) {
    const iso = extraerFechaLocalISO(valor, fechaIsoDirecta);
    const partes = iso.split('-');
    return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : iso;
}

function sincronizarSelectoresPeriodo(idSelectAnio, idSelectMes, fechasExtra = []) {
    const selectAnio = document.getElementById(idSelectAnio);
    const selectMes = document.getElementById(idSelectMes);
    if (!selectAnio) return;

    const ahora = new Date();
    const anioActual = ahora.getFullYear();
    const mesActual = String(ahora.getMonth());
    const yaInicializado = selectAnio.dataset.inicializado === '1';
    const valorAnioPrevio = selectAnio.value;

    if (!aniosRegistradosPorSelect[idSelectAnio]) {
        aniosRegistradosPorSelect[idSelectAnio] = new Set();
    }
    const setAnios = aniosRegistradosPorSelect[idSelectAnio];

    for (let a = 2025; a <= anioActual; a++) {
        setAnios.add(a);
    }

    if (Array.isArray(fechasExtra)) {
        fechasExtra.forEach(f => {
            if (!f) return;
            const anioExtra = parseInt(String(f).substring(0, 4), 10);
            if (!isNaN(anioExtra) && anioExtra >= 2020 && anioExtra <= 2100) {
                setAnios.add(anioExtra);
            }
        });
    }

    const aniosOrdenados = Array.from(setAnios).sort((a, b) => b - a);
    let htmlOpciones = '<option value="todos">Todos los años</option>';
    aniosOrdenados.forEach(a => {
        htmlOpciones += `<option value="${a}">${a}</option>`;
    });
    selectAnio.innerHTML = htmlOpciones;

    if (!yaInicializado) {
        selectAnio.value = String(anioActual);
        if (selectMes) selectMes.value = mesActual;
        selectAnio.dataset.inicializado = '1';
    } else {
        const existePrevio = valorAnioPrevio === 'todos' || setAnios.has(parseInt(valorAnioPrevio, 10));
        selectAnio.value = existePrevio ? valorAnioPrevio : String(anioActual);
    }
}

sincronizarSelectoresPeriodo('filtroAnioGasto', 'filtroMesGasto');
sincronizarSelectoresPeriodo('filtroAnioIngreso', 'filtroMesIngreso');

async function cargarGastos() {
    try {
        const respuesta = await fetch('/api/gastos');
        memoriaGastos = await respuesta.json(); 
        sincronizarSelectoresPeriodo('filtroAnioGasto', 'filtroMesGasto', memoriaGastos.map(g => g.Fecha));
        aplicarFiltrosGastos(); 
    } catch (error) {
        console.error("Error conectando con la API de gastos:", error);
    }
}

// Filtros estandarizados de la UI
const modoGastos = document.getElementById('modoFechaGastos');
if (modoGastos) {
    modoGastos.addEventListener('change', (e) => {
        const inputRangoGastos = document.getElementById('rangoFechaGastos');
        if (e.target.value === 'rango') {
            document.getElementById('contenedorMesGastos').style.display = 'none';
            inputRangoGastos.style.display = 'block';
        } else {
            document.getElementById('contenedorMesGastos').style.display = 'flex';
            inputRangoGastos.style.display = 'none';
            aplicarFiltrosGastos(); 
        }
    });
}

function aplicarFiltrosGastos() {
    const catSeleccionada = document.getElementById('filtroCategoriaGasto').value;
    const modoFecha = document.getElementById('modoFechaGastos').value;

    const mesSeleccionado = document.getElementById('filtroMesGasto').value;
    const anioSeleccionado = document.getElementById('filtroAnioGasto').value;

    const rangoValor = document.getElementById('rangoFechaGastos').value;
    let fechaDesde = null, fechaHasta = null;

    if (modoFecha === 'rango' && rangoValor) {
        if (rangoValor.includes(' a ')) {
            [fechaDesde, fechaHasta] = rangoValor.split(' a ');
        } else if (rangoValor.includes(' to ')) {
            [fechaDesde, fechaHasta] = rangoValor.split(' to ');
        } else if (rangoValor.length === 10) {
            fechaDesde = rangoValor;
            fechaHasta = rangoValor;
        }
    }

    const gastosFiltrados = memoriaGastos.filter(gasto => {
        const categoriaGasto = gasto.Nombre_Categoria || 'Sin tipo';
        const pasaFiltroCat = (catSeleccionada === 'todas') || (categoriaGasto === catSeleccionada);

        let pasaFiltroFecha = true;
        
        const fechaObj = new Date(gasto.Fecha);
        const anioGasto = fechaObj.getUTCFullYear().toString();
        const mesGasto = fechaObj.getUTCMonth().toString();
        const diaStr = String(fechaObj.getUTCDate()).padStart(2, '0');
        const mesStr = String(fechaObj.getUTCMonth() + 1).padStart(2, '0');
        const fechaGastoFormateada = `${anioGasto}-${mesStr}-${diaStr}`;

        if (modoFecha === 'mes') {
            const pasaMes = (mesSeleccionado === 'todos') || (mesGasto === mesSeleccionado);
            const pasaAnio = (anioSeleccionado === 'todos') || (anioGasto === anioSeleccionado);
            pasaFiltroFecha = pasaMes && pasaAnio;
        } else if (modoFecha === 'rango' && fechaDesde && fechaHasta) {
            pasaFiltroFecha = (fechaGastoFormateada >= fechaDesde) && (fechaGastoFormateada <= fechaHasta);
        }

        return pasaFiltroCat && pasaFiltroFecha;
    });
    
    dibujarTablaGastos(gastosFiltrados);
}

function dibujarTablaGastos(listaGastos) {
    const tbody = document.getElementById('tablaGastosBody');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    if (listaGastos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 30px; color: #888;">No se encontraron gastos para estos filtros.</td></tr>';
        return;
    }

    listaGastos.forEach(gasto => {
        const fechaObj = new Date(gasto.Fecha);
        const fechaLimpia = new Date(fechaObj.getTime() + fechaObj.getTimezoneOffset() * 60000).toLocaleDateString('es-AR');
        
        const tr = document.createElement('tr');
        tr.style.borderBottom = "1px solid #eee";
        
        tr.innerHTML = `
            <td style="padding: 11px 14px;">${fechaLimpia}</td>
            <td style="padding: 11px 14px;"><span style="background: #f0f0f0; padding: 4px 8px; border-radius: 4px; font-size: 12px; color: #555;">${gasto.Nombre_Categoria || 'Sin tipo'}</span></td>
            <td style="padding: 11px 14px;">${gasto.Descripcion}</td>
            <td style="padding: 11px 14px; font-weight: bold; color: #d9534f;">$${gasto.Monto.toLocaleString('es-AR')}</td>
            <td style="padding: 11px 14px;"><span style="background: #eef2f5; padding: 4px 8px; border-radius: 4px; font-size: 12px;">${gasto.Medio_Pago || 'No especificado'}</span></td>
            <td style="padding: 11px 14px; text-align: center;">
                <button class="btn-icon" style="color: #dc3545; border-color: #f5c6cb;" onclick="eliminarGasto(${gasto.Id_Gasto})" title="Eliminar">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

async function guardarGasto() {
    const desc = document.getElementById('descGastoInput').value.trim();
    const fecha = document.getElementById('fechaGastoInput').value;
    const monto = document.getElementById('montoGastoInput').value;
    const idCategoria = document.getElementById('selectCategoriaGasto').value;
    const idMedioPago = document.getElementById('selectMedioPagoGasto').value; // Nuevo valor

    if (!desc || !fecha || !monto || !idMedioPago) { // Validación actualizada
        mostrarNotificacion("Por favor completá los campos obligatorios (*).", "warning");
        return;
    }

    const nuevoGasto = {
        Fecha: fecha,
        Descripcion: desc,
        Monto: parseFloat(monto),
        Id_Categoria: idCategoria ? parseInt(idCategoria) : null,
        Id_Medio_Pago: parseInt(idMedioPago) // Lo mandamos al backend
    };

    try {
        const respuesta = await fetch('/api/gastos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(nuevoGasto)
        });

        if (respuesta.ok) {
            mostrarNotificacion("¡Gasto registrado con éxito!", "success");
            cerrarModalGasto();
            cargarGastos(); 
        } else {
            mostrarNotificacion("Hubo un error al guardar el gasto.", "error");
        }
    } catch (error) {
        console.error("Error en el envío:", error);
        mostrarNotificacion("No se pudo conectar con el servidor.", "error");
    }
}

async function eliminarGasto(id) {
    const confirmacion = await pedirConfirmacion("¿Estás segura de que querés borrar este registro de gasto?");
    if (!confirmacion) return;

    try {
        const respuesta = await fetch(`/api/gastos/${id}`, { method: 'DELETE' });
        if (respuesta.ok) {
            mostrarNotificacion("Gasto eliminado con éxito.", "success");
            cargarGastos();
        } else {
            mostrarNotificacion("No se pudo eliminar el gasto.", "error");
        }
    } catch (error) {
        mostrarNotificacion("Error de conexión.", "error");
    }
}

let vistaIngresosActual = 'caja';

function formatearMonedaConSigno(valor) {
    const num = Math.round((parseFloat(valor) || 0) * 100) / 100;
    if (num < 0) {
        return `-$${Math.abs(num).toLocaleString('es-AR')}`;
    }
    return `$${num.toLocaleString('es-AR')}`;
}

function cambiarVistaIngresos(vista) {
    vistaIngresosActual = vista === 'turnos' ? 'turnos' : 'caja';
    const vistaCaja = document.getElementById('vistaIngresosCaja');
    const vistaTurnos = document.getElementById('vistaIngresosTurnos');
    const btnCaja = document.getElementById('btnVistaIngresosCaja');
    const btnTurnos = document.getElementById('btnVistaIngresosTurnos');
    const subtitulo = document.getElementById('subtituloIngresosVista');
    const btnNuevo = document.getElementById('btnNuevoIngreso');

    if (vistaIngresosActual === 'caja') {
        if (vistaCaja) vistaCaja.style.display = 'block';
        if (vistaTurnos) vistaTurnos.style.display = 'none';
        if (btnCaja) btnCaja.classList.add('active');
        if (btnTurnos) btnTurnos.classList.remove('active');
        if (subtitulo) subtitulo.textContent = 'Registro de todos los ingresos realizados.';
        if (btnNuevo) btnNuevo.style.display = 'inline-block';
        filtrarIngresos();
    } else {
        if (vistaCaja) vistaCaja.style.display = 'none';
        if (vistaTurnos) vistaTurnos.style.display = 'block';
        if (btnTurnos) btnTurnos.classList.add('active');
        if (btnCaja) btnCaja.classList.remove('active');
        if (subtitulo) subtitulo.textContent = 'Desglose de turnos cobrados, comisiones de profesionales y neto para el local.';
        if (btnNuevo) btnNuevo.style.display = 'none';
        cargarIngresosTurnos();
    }
}

async function cargarIngresosTurnos() {
    const tbody = document.getElementById('tablaIngresosTurnosBody');
    if (!tbody) return;

    try {
        const respuesta = await fetch('/api/ingresos/turnos');
        if (!respuesta.ok) throw new Error('Error al obtener turnos cobrados');
        const turnos = await respuesta.json();
        sincronizarSelectoresPeriodo(
            'filtroAnioIngreso',
            'filtroMesIngreso',
            Array.isArray(turnos) ? turnos.map(t => extraerFechaLocalISO(t.Fecha_Hora, t.Fecha_ISO)) : []
        );

        tbody.innerHTML = '';

        if (!Array.isArray(turnos) || turnos.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 25px; color: #888;">Aún no hay turnos cobrados registrados.</td></tr>`;
            filtrarIngresos();
            return;
        }

        turnos.forEach(t => {
            const fechaCorta = extraerFechaLocalISO(t.Fecha_Hora, t.Fecha_ISO);
            const fechaFormateada = formatearFechaLocalAR(t.Fecha_Hora, t.Fecha_ISO);

            const clientaNombre = t.Nombre_Clienta || 'Mostrador';
            const servicioNombre = t.Nombre_Servicio || '-';
            const empleadaNombre = t.Nombre_Empleada || '-';

            const estaLiquidado = Boolean(t.Liquidado);
            const badgeEstadoHtml = estaLiquidado
                ? `<span style="display: inline-block; padding: 3px 9px; border-radius: 12px; font-size: 11.5px; font-weight: 600; background: #e8f5e9; color: #2e7d32; border: 1px solid #c8e6c9; white-space: nowrap;">Liquidado</span>`
                : `<span style="display: inline-block; padding: 3px 9px; border-radius: 12px; font-size: 11.5px; font-weight: 600; background: #fff8e1; color: #856404; border: 1px solid #ffeeba; white-space: nowrap;">Sin liquidar</span>`;

            const cobradoNum = Math.round((parseFloat(t.Total_Cobrado) || 0) * 100) / 100;
            const comisionNum = Math.round((parseFloat(t.Comision_Empleada) || 0) * 100) / 100;
            const localNum = Math.round((parseFloat(t.Monto_Local) || 0) * 100) / 100;
            const descuentoNum = Math.round((parseFloat(t.Descuento) || 0) * 100) / 100;

            let subCobradoHtml = '';
            if (descuentoNum > 0) {
                const esPromo = Boolean(t.Descuento_Afecta_Comision);
                const colorDesc = esPromo ? '#2e7d32' : '#856404';
                const prefijoDesc = esPromo ? 'Promo' : 'Desc.';
                subCobradoHtml = `<div style="font-size: 11px; color: ${colorDesc}; margin-top: 2px;">${prefijoDesc} -$${descuentoNum.toLocaleString('es-AR')}</div>`;
            }

            const tieneAjuste = (t.Comision_Ajustada !== null && t.Comision_Ajustada !== undefined);
            let subComisionHtml = '';
            if (tieneAjuste) {
                const motivoTitle = (t.Motivo_Ajuste_Comision || 'Comisión ajustada manualmente').replace(/"/g, '&quot;');
                subComisionHtml = `<div style="font-size: 11px; color: #856404; font-weight: 600; margin-top: 2px;" title="${motivoTitle}">Ajustada</div>`;
            } else {
                const pct = Math.round((parseFloat(t.Porcentaje_Comision) || 0.50) * 100);
                subComisionHtml = `<div style="font-size: 11px; color: #888; margin-top: 2px;">${pct}%</div>`;
            }

            const colorLocal = localNum < 0 ? '#dc3545' : (localNum > 0 ? '#28a745' : '#666');

            tbody.innerHTML += `
                <tr style="border-bottom: 1px solid #eee;" data-fecha="${fechaCorta}" data-cobrado="${cobradoNum}" data-comision="${comisionNum}" data-local="${localNum}">
                    <td style="padding: 11px 14px; color: #555; white-space: nowrap;">${fechaFormateada}</td>
                    <td style="padding: 11px 14px;">
                        <div style="font-weight: 600; color: #2c2c2c;">${clientaNombre}</div>
                        <div style="font-size: 12px; color: #777; margin-top: 2px;">${servicioNombre} · <span style="font-style: italic; color: #555;">${empleadaNombre}</span></div>
                    </td>
                    <td style="padding: 11px 14px; text-align: center;">${badgeEstadoHtml}</td>
                    <td style="padding: 11px 14px; text-align: right;">
                        <div style="font-weight: 600; color: #333;">${formatearMonedaConSigno(cobradoNum)}</div>
                        ${subCobradoHtml}
                    </td>
                    <td style="padding: 11px 14px; text-align: right;">
                        <div style="font-weight: 600; color: #555;">${formatearMonedaConSigno(comisionNum)}</div>
                        ${subComisionHtml}
                    </td>
                    <td style="padding: 11px 14px; text-align: right; font-weight: 700; color: ${colorLocal}; white-space: nowrap;">
                        ${formatearMonedaConSigno(localNum)}
                    </td>
                </tr>
            `;
        });

        filtrarIngresos();
    } catch (error) {
        console.error("Error al cargar reparto por turnos:", error);
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 20px; color: #dc3545;">Error al cargar los turnos.</td></tr>`;
    }
}

async function cargarIngresos() {
    try {
        cargarIngresosTurnos();
        const respuesta = await fetch('/api/ingresos');
        const ingresos = await respuesta.json();
        sincronizarSelectoresPeriodo(
            'filtroAnioIngreso',
            'filtroMesIngreso',
            Array.isArray(ingresos) ? ingresos.map(i => extraerFechaLocalISO(i.Fecha, i.Fecha_ISO)) : []
        );
        
        const tbody = document.getElementById('tablaIngresosBody');
        if (!tbody) return;

        tbody.innerHTML = ''; 

        if (ingresos.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 20px;">Aún no hay cobros registrados.</td></tr>`;
            filtrarIngresos();
            return;
        }

        ingresos.forEach(ingreso => {
            const fechaCorta = extraerFechaLocalISO(ingreso.Fecha, ingreso.Fecha_ISO);
            const fechaFormateada = formatearFechaLocalAR(ingreso.Fecha, ingreso.Fecha_ISO);

            const clientaMostrar = ingreso.Nombre_Clienta ? ingreso.Nombre_Clienta : '<span style="color:#aaa;">- Mostrador -</span>';
            const servicioMostrar = ingreso.Concepto ? ingreso.Concepto : (ingreso.Nombre_Servicio || '-');
            const medioMostrar = ingreso.Medio_Pago || 'Sin especificar';

            const filaHTML = `
                <tr style="border-bottom: 1px solid #eee;" data-fecha="${fechaCorta}" data-monto="${ingreso.Monto_Total}">
                    <td style="padding: 11px 14px;">${fechaFormateada}</td>
                    <td style="padding: 11px 14px; font-weight: 500;">${clientaMostrar}</td>
                    <td style="padding: 11px 14px; color: #555;">${servicioMostrar}</td>
                    <td style="padding: 11px 14px;">
                        <span style="background: #eef2f5; padding: 4px 8px; border-radius: 4px; font-size: 12px;">${medioMostrar}</span>
                    </td>
                    <td style="padding: 11px 14px; text-align: right; font-weight: bold; color: #28a745;">
                        $${ingreso.Monto_Total.toLocaleString('es-AR')}
                    </td>
                    <td style="padding: 11px 14px; text-align: center;">
                        <button class="btn-icon" style="color: #17a2b8; border-color: #b8daff;" onclick="abrirModalEditarPagoIngreso(${ingreso.Id_Ingreso})" title="Editar medio de pago">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                        </button>
                    </td>
                </tr>
            `;
            tbody.innerHTML += filaHTML;
        }); 
        
        filtrarIngresos();

    } catch (error) {
        console.error("Error al cargar los ingresos:", error);
        document.getElementById('tablaIngresosBody').innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 20px; color: red;">Error al cargar los datos.</td></tr>`;
    }
}

const modoIngresos = document.getElementById('modoFechaIngresos');
if (modoIngresos) {
    modoIngresos.addEventListener('change', (e) => {
        const inputRangoIngresos = document.getElementById('rangoFechaIngresos');
        if (e.target.value === 'rango') {
            document.getElementById('contenedorMesIngresos').style.display = 'none';
            inputRangoIngresos.style.display = 'block';
        } else {
            document.getElementById('contenedorMesIngresos').style.display = 'flex';
            inputRangoIngresos.style.display = 'none';
            filtrarIngresos(); 
        }
    });
}

function filtrarIngresos() {
    const inputBuscador = document.getElementById('buscadorIngresosTexto');
    const textoBuscado = inputBuscador ? inputBuscador.value.toLowerCase() : '';
    
    const modoFecha = document.getElementById('modoFechaIngresos').value;
    const mesSeleccionado = document.getElementById('filtroMesIngreso').value;
    const anioSeleccionado = document.getElementById('filtroAnioIngreso').value;
    
    const rangoValor = document.getElementById('rangoFechaIngresos').value;
    let fechaDesde = null, fechaHasta = null;

    if (modoFecha === 'rango' && rangoValor) {
        if (rangoValor.includes(' a ')) {
            [fechaDesde, fechaHasta] = rangoValor.split(' a ');
        } else if (rangoValor.includes(' to ')) {
            [fechaDesde, fechaHasta] = rangoValor.split(' to ');
        } else if (rangoValor.length === 10) {
            fechaDesde = rangoValor;
            fechaHasta = rangoValor;
        }
    }

    const filas = document.querySelectorAll('#tablaIngresosBody tr');
    let sumaTotal = 0; 
    let cantMovimientosVisibles = 0;

    filas.forEach(fila => {
        if (fila.cells.length === 1) return;

        const contenidoFila = fila.textContent.toLowerCase();
        const fechaFila = fila.getAttribute('data-fecha'); 

        const cumpleTexto = contenidoFila.includes(textoBuscado);

        let cumpleFecha = true;
        if (fechaFila) {
            if (modoFecha === 'mes') {
                const anioFila = fechaFila.substring(0, 4);
                const mesFila = (parseInt(fechaFila.substring(5, 7)) - 1).toString(); 
                
                const pasaMes = (mesSeleccionado === 'todos') || (mesFila === mesSeleccionado);
                const pasaAnio = (anioSeleccionado === 'todos') || (anioFila === anioSeleccionado);
                cumpleFecha = pasaMes && pasaAnio;
            } else if (modoFecha === 'rango' && fechaDesde && fechaHasta) {
                cumpleFecha = (fechaFila >= fechaDesde) && (fechaFila <= fechaHasta);
            }
        }

        if (cumpleTexto && cumpleFecha) {
            fila.style.display = '';
            cantMovimientosVisibles++;
            
            const montoAttr = parseFloat(fila.getAttribute('data-monto'));
            if (!isNaN(montoAttr)) {
                sumaTotal += montoAttr;
            } else {
                const textoMonto = fila.cells[4].textContent;
                const numeroLimpio = parseFloat(textoMonto.replace('$', '').replace(/\./g, '').replace(',', '.'));
                if (!isNaN(numeroLimpio)) {
                    sumaTotal += numeroLimpio;
                }
            }
        } else {
            fila.style.display = 'none';
        }
    });

    sumaTotal = Math.round(sumaTotal * 100) / 100;
    const textoTotalCaja = '$' + sumaTotal.toLocaleString('es-AR');
    const celdaTotal = document.getElementById('totalIngresosFiltrados');
    if (celdaTotal) {
        celdaTotal.textContent = textoTotalCaja;
    }
    const celdaTotalSup = document.getElementById('totalIngresosSuperiores');
    if (celdaTotalSup) {
        celdaTotalSup.textContent = textoTotalCaja;
    }
    const contadorMovSup = document.getElementById('contadorIngresosSuperiores');
    if (contadorMovSup) {
        contadorMovSup.textContent = `${cantMovimientosVisibles} ${cantMovimientosVisibles === 1 ? 'movimiento' : 'movimientos'} en pantalla`;
    }

    // Filtrar también la tabla de Reparto por Turnos y recalcular sus 3 sumatorias
    const filasTurnos = document.querySelectorAll('#tablaIngresosTurnosBody tr');
    let sumaCobradoTurnos = 0;
    let sumaComisionTurnos = 0;
    let sumaLocalTurnos = 0;
    let cantTurnosVisibles = 0;

    filasTurnos.forEach(fila => {
        if (fila.cells.length === 1) return;

        const contenidoFila = fila.textContent.toLowerCase();
        const fechaFila = fila.getAttribute('data-fecha');
        const cumpleTexto = contenidoFila.includes(textoBuscado);

        let cumpleFecha = true;
        if (fechaFila) {
            if (modoFecha === 'mes') {
                const anioFila = fechaFila.substring(0, 4);
                const mesFila = (parseInt(fechaFila.substring(5, 7), 10) - 1).toString();
                const pasaMes = (mesSeleccionado === 'todos') || (mesFila === mesSeleccionado);
                const pasaAnio = (anioSeleccionado === 'todos') || (anioFila === anioSeleccionado);
                cumpleFecha = pasaMes && pasaAnio;
            } else if (modoFecha === 'rango' && fechaDesde && fechaHasta) {
                cumpleFecha = (fechaFila >= fechaDesde) && (fechaFila <= fechaHasta);
            }
        }

        if (cumpleTexto && cumpleFecha) {
            fila.style.display = '';
            cantTurnosVisibles++;
            sumaCobradoTurnos += parseFloat(fila.getAttribute('data-cobrado')) || 0;
            sumaComisionTurnos += parseFloat(fila.getAttribute('data-comision')) || 0;
            sumaLocalTurnos += parseFloat(fila.getAttribute('data-local')) || 0;
        } else {
            fila.style.display = 'none';
        }
    });

    const textoCobradoTurnos = formatearMonedaConSigno(sumaCobradoTurnos);
    const textoComisionTurnos = formatearMonedaConSigno(sumaComisionTurnos);
    const textoLocalTurnos = formatearMonedaConSigno(sumaLocalTurnos);
    const colorLocalTotal = sumaLocalTurnos < 0 ? '#dc3545' : '#28a745';

    const celdaTotalCobrado = document.getElementById('totalTurnosCobradoFiltrados');
    const celdaTotalComision = document.getElementById('totalTurnosComisionFiltrados');
    const celdaTotalLocal = document.getElementById('totalTurnosLocalFiltrados');

    if (celdaTotalCobrado) celdaTotalCobrado.textContent = textoCobradoTurnos;
    if (celdaTotalComision) celdaTotalComision.textContent = textoComisionTurnos;
    if (celdaTotalLocal) {
        celdaTotalLocal.textContent = textoLocalTurnos;
        celdaTotalLocal.style.color = colorLocalTotal;
    }

    const supCobrado = document.getElementById('totalTurnosCobradoSuperior');
    const supComision = document.getElementById('totalTurnosComisionSuperior');
    const supLocal = document.getElementById('totalTurnosLocalSuperior');
    const contadorTurnosSup = document.getElementById('contadorTurnosSuperiores');

    if (supCobrado) supCobrado.textContent = textoCobradoTurnos;
    if (supComision) supComision.textContent = textoComisionTurnos;
    if (supLocal) {
        supLocal.textContent = textoLocalTurnos;
        supLocal.style.color = colorLocalTotal;
    }
    if (contadorTurnosSup) {
        contadorTurnosSup.textContent = `${cantTurnosVisibles} ${cantTurnosVisibles === 1 ? 'turno' : 'turnos'} en pantalla`;
    }
}

async function cargarMediosDePago() {
    try {
        const respuesta = await fetch('/api/medios-pago');
        const medios = await respuesta.json();
        listaMediosPagoGlobal = Array.isArray(medios) ? medios : [];
        
        const selectCobroTurno = document.getElementById('selectMedioPago');
        const selectNuevoIngreso = document.getElementById('pagoIngresoManual');
        const selectGasto = document.getElementById('selectMedioPagoGasto');
        
        let opcionesHTML = '';
        if (medios.length === 0) {
            opcionesHTML = '<option value="">No hay medios cargados</option>';
        } else {
            medios.forEach(medio => {
                opcionesHTML += `<option value="${medio.Id_Medio_Pago}">${medio.Nombre}</option>`;
            });
        }
        
        if (selectCobroTurno) selectCobroTurno.innerHTML = opcionesHTML;
        if (selectNuevoIngreso) selectNuevoIngreso.innerHTML = opcionesHTML;
        if (selectGasto) selectGasto.innerHTML = opcionesHTML;

        if (typeof actualizarEstadoBotonDividirCobro === 'function') {
            actualizarEstadoBotonDividirCobro();
        }
        
    } catch (error) {
        console.error("Error al cargar los medios de pago:", error);
    }
}

// --- EDICIÓN DE MEDIO(S) DE PAGO DESDE GESTIÓN DE INGRESOS ---
let estadoEdicionPagoIngreso = {
    idIngreso: null,
    tipo: 'individual',
    permiteDividir: false,
    montoTotalFijo: 0,
    filas: [],
    mediosDisponibles: []
};

const modalEditarPagoIngreso = document.getElementById('modalEditarPagoIngreso');
if (modalEditarPagoIngreso) {
    modalEditarPagoIngreso.addEventListener('click', (e) => {
        if (e.target === modalEditarPagoIngreso) {
            cerrarModalEditarPagoIngreso();
        }
    });
}

function cerrarModalEditarPagoIngreso() {
    if (modalEditarPagoIngreso) {
        modalEditarPagoIngreso.classList.remove('active');
    }
}

async function abrirModalEditarPagoIngreso(idIngreso) {
    if (obtenerRolSesion() === 'Empleada') {
        mostrarNotificacion("No tienes permisos para editar medios de pago.", "error");
        return;
    }

    if (!Array.isArray(listaMediosPagoGlobal) || listaMediosPagoGlobal.length === 0) {
        await cargarMediosDePago();
    }

    try {
        const token = obtenerTokenSesion();
        const headers = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`/api/ingresos/${idIngreso}/detalle-edicion`, { headers });
        if (!res.ok) {
            let msg = "No se pudo consultar el detalle del ingreso.";
            try {
                const errData = await res.json();
                if (errData?.error) msg = errData.error;
            } catch (e) {}
            mostrarNotificacion(msg, "error");
            return;
        }

        const data = await res.json();
        const mediosBase = obtenerMediosPagoActivosUI().map(m => ({
            Id_Medio_Pago: parseInt(m.Id_Medio_Pago, 10),
            Nombre: m.Nombre
        }));

        // Si el ingreso histórico tenía un medio hoy desactivado, lo incluimos para no perder la referencia actual
        (data.pagos || []).forEach(p => {
            const idMP = parseInt(p.idMedioPago, 10);
            if (idMP && !mediosBase.some(m => m.Id_Medio_Pago === idMP)) {
                mediosBase.push({
                    Id_Medio_Pago: idMP,
                    Nombre: p.medioPago ? `${p.medioPago} (Inactivo)` : `Medio #${idMP}`
                });
            }
        });

        const fechaStr = extraerFechaLocalISO(data.fechaOriginal, data.fechaOriginalISO);
        let fechaFormateada = '-';
        if (fechaStr && fechaStr.includes('-')) {
            const [yyyy, mm, dd] = fechaStr.split('-');
            fechaFormateada = `${dd}/${mm}/${yyyy}`;
        }

        const montoFijo = Math.round((parseFloat(data.montoTotalFijo) || 0) * 100) / 100;
        const pagosIniciales = (Array.isArray(data.pagos) && data.pagos.length > 0)
            ? data.pagos.map(p => ({
                idMedioPago: parseInt(p.idMedioPago, 10) || (mediosBase[0]?.Id_Medio_Pago || 0),
                monto: Math.round((parseFloat(p.monto) || 0) * 100) / 100
            }))
            : [{ idMedioPago: mediosBase[0]?.Id_Medio_Pago || 0, monto: montoFijo }];

        estadoEdicionPagoIngreso = {
            idIngreso: data.idIngreso,
            tipo: data.tipo || 'individual',
            permiteDividir: Boolean(data.permiteDividir) && montoFijo > 0,
            montoTotalFijo: montoFijo,
            filas: pagosIniciales,
            mediosDisponibles: mediosBase
        };

        document.getElementById('idIngresoEditarPagoOculto').value = data.idIngreso;
        document.getElementById('editPagoClientaTexto').textContent = data.clienta || 'Mostrador';
        document.getElementById('editPagoConceptoTexto').textContent = data.conceptoBase || '-';
        document.getElementById('editPagoFechaTexto').textContent = fechaFormateada;
        document.getElementById('editPagoMontoFijoTexto').textContent = `$${montoFijo.toLocaleString('es-AR')}`;

        const avisoTurno = document.getElementById('avisoEdicionCobroTurno');
        if (avisoTurno) {
            avisoTurno.style.display = (data.tipo === 'turno') ? 'flex' : 'none';
        }

        renderizarFilasEditarPagoIngreso();

        if (modalEditarPagoIngreso) {
            modalEditarPagoIngreso.classList.add('active');
        }
    } catch (error) {
        console.error("Error abriendo edición de pago:", error);
        mostrarNotificacion("Error de conexión al cargar el ingreso.", "error");
    }
}

function renderizarFilasEditarPagoIngreso() {
    const contenedor = document.getElementById('contenedorFilasEditarPagoIngreso');
    const btnAgregar = document.getElementById('btnAgregarMedioEditarIngreso');
    if (!contenedor) return;

    const { filas, mediosDisponibles, permiteDividir, montoTotalFijo } = estadoEdicionPagoIngreso;
    contenedor.innerHTML = '';

    if (btnAgregar) {
        if (!permiteDividir || mediosDisponibles.length < 2) {
            btnAgregar.style.display = 'none';
        } else {
            btnAgregar.style.display = 'inline-flex';
            const spanTexto = btnAgregar.querySelector('span');
            if (spanTexto) {
                spanTexto.textContent = filas.length >= 2 ? 'Agregar medio' : 'Dividir pago';
            }
            const sinMas = filas.length >= mediosDisponibles.length;
            btnAgregar.disabled = sinMas;
            btnAgregar.style.opacity = sinMas ? '0.5' : '1';
            btnAgregar.style.cursor = sinMas ? 'not-allowed' : 'pointer';
            btnAgregar.title = sinMas
                ? 'Ya agregaste todos los medios de pago disponibles'
                : 'Agregar otro medio de pago para repartir el total';
        }
    }

    if (filas.length === 1) {
        filas[0].monto = montoTotalFijo;
        let opcionesHtml = '';
        mediosDisponibles.forEach(m => {
            const sel = m.Id_Medio_Pago === parseInt(filas[0].idMedioPago, 10) ? 'selected' : '';
            opcionesHtml += `<option value="${m.Id_Medio_Pago}" ${sel}>${m.Nombre}</option>`;
        });

        const rowDiv = document.createElement('div');
        rowDiv.style.cssText = 'display: grid; grid-template-columns: 1fr auto; gap: 10px; align-items: center;';
        rowDiv.innerHTML = `
            <select onchange="cambiarMedioFilaEditarPagoIngreso(0, this.value)" style="width: 100%; padding: 9px 12px; border: 1px solid #d4a347; border-radius: 6px; font-size: 14px; font-weight: 600; color: #2C2C2C; background: #fff; cursor: pointer; outline: none;">
                ${opcionesHtml}
            </select>
            <div style="padding: 9px 14px; background: #f8f9fa; border: 1px solid #e9ecef; border-radius: 6px; font-size: 14px; font-weight: 700; color: #28a745; white-space: nowrap;">
                $${montoTotalFijo.toLocaleString('es-AR')}
            </div>
        `;
        contenedor.appendChild(rowDiv);
    } else {
        filas.forEach((fila, idx) => {
            const usadosEnOtras = new Set(
                filas
                    .filter((_, i) => i !== idx)
                    .map(f => parseInt(f.idMedioPago, 10))
            );

            let opcionesHtml = '';
            mediosDisponibles.forEach(m => {
                const seleccionado = m.Id_Medio_Pago === parseInt(fila.idMedioPago, 10) ? 'selected' : '';
                const deshabilitado = usadosEnOtras.has(m.Id_Medio_Pago) ? 'disabled' : '';
                opcionesHtml += `<option value="${m.Id_Medio_Pago}" ${seleccionado} ${deshabilitado}>${m.Nombre}</option>`;
            });

            const valorInput = (fila.monto === '' || fila.monto === null || fila.monto === undefined || isNaN(fila.monto))
                ? ''
                : fila.monto;

            const rowDiv = document.createElement('div');
            rowDiv.style.cssText = 'display: grid; grid-template-columns: 1.15fr 1fr auto; gap: 8px; align-items: center;';
            rowDiv.innerHTML = `
                <select onchange="cambiarMedioFilaEditarPagoIngreso(${idx}, this.value)" style="width: 100%; padding: 8px 10px; border: 1px solid #d4a347; border-radius: 6px; font-size: 13.5px; font-weight: 600; color: #2C2C2C; background: #fff; cursor: pointer; outline: none;">
                    ${opcionesHtml}
                </select>
                <div style="position: relative; display: flex; align-items: center;">
                    <span style="position: absolute; left: 10px; color: #777; font-weight: 600; font-size: 13px; pointer-events: none;">$</span>
                    <input type="number" id="inputMontoEditarIngreso_${idx}" min="0" step="100" placeholder="0" value="${valorInput}" oninput="actualizarMontoFilaEditarPagoIngreso(${idx}, this.value)" style="width: 100%; padding: 8px 10px 8px 24px; text-align: right; border: 1px solid #d4a347; border-radius: 6px; font-size: 13.5px; font-weight: 600; color: #2C2C2C; background: #fff; outline: none;">
                </div>
                <button type="button" class="btn-icon" onclick="quitarFilaEditarPagoIngreso(${idx})" title="Quitar este medio de pago" style="padding: 7px 9px; color: #dc3545; border-color: #f5c6cb; background: #fff;">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
            `;
            contenedor.appendChild(rowDiv);
        });
    }

    actualizarResumenBalanceEditarPagoIngreso();
}

function agregarFilaEditarPagoIngreso() {
    const { permiteDividir, mediosDisponibles, filas, montoTotalFijo } = estadoEdicionPagoIngreso;
    if (!permiteDividir) return;

    if (filas.length >= mediosDisponibles.length) {
        mostrarNotificacion("Ya agregaste todos los medios de pago disponibles.", "warning");
        return;
    }

    const usados = new Set(filas.map(f => parseInt(f.idMedioPago, 10)));
    const medioLibre = mediosDisponibles.find(m => !usados.has(m.Id_Medio_Pago));
    if (!medioLibre) {
        mostrarNotificacion("No quedan otros medios de pago disponibles sin repetir.", "warning");
        return;
    }

    if (filas.length === 1) {
        estadoEdicionPagoIngreso.filas = [
            { idMedioPago: filas[0].idMedioPago, monto: '' },
            { idMedioPago: medioLibre.Id_Medio_Pago, monto: montoTotalFijo }
        ];
        renderizarFilasEditarPagoIngreso();
        const primerInput = document.getElementById('inputMontoEditarIngreso_0');
        if (primerInput) primerInput.focus();
        return;
    }

    const sumaActual = filas.reduce((acc, f) => acc + (parseFloat(f.monto) || 0), 0);
    const restante = Math.max(0, Math.round((montoTotalFijo - sumaActual) * 100) / 100);

    filas.push({
        idMedioPago: medioLibre.Id_Medio_Pago,
        monto: restante > 0 ? restante : ''
    });

    renderizarFilasEditarPagoIngreso();
    const nuevoInput = document.getElementById(`inputMontoEditarIngreso_${filas.length - 1}`);
    if (nuevoInput) nuevoInput.focus();
}

function cambiarMedioFilaEditarPagoIngreso(idx, nuevoIdStr) {
    const nuevoId = parseInt(nuevoIdStr, 10);
    const { filas } = estadoEdicionPagoIngreso;
    if (!filas[idx] || isNaN(nuevoId)) return;

    const duplicado = filas.some((f, i) => i !== idx && parseInt(f.idMedioPago, 10) === nuevoId);
    if (duplicado) {
        mostrarNotificacion("Ese medio de pago ya está seleccionado en otra fila.", "warning");
        renderizarFilasEditarPagoIngreso();
        return;
    }

    filas[idx].idMedioPago = nuevoId;
    renderizarFilasEditarPagoIngreso();
}

function actualizarMontoFilaEditarPagoIngreso(idx, valorStr) {
    const { filas, montoTotalFijo } = estadoEdicionPagoIngreso;
    if (!filas[idx]) return;

    filas[idx].monto = valorStr === '' ? '' : (parseFloat(valorStr) || 0);
    const ultimoIdx = filas.length - 1;

    if (idx < ultimoIdx) {
        const sumaPrevias = filas
            .slice(0, ultimoIdx)
            .reduce((acc, f) => acc + (parseFloat(f.monto) || 0), 0);
        const resto = Math.round((montoTotalFijo - sumaPrevias) * 100) / 100;
        const nuevoUltimoMonto = resto >= 0 ? resto : 0;
        filas[ultimoIdx].monto = nuevoUltimoMonto;
        const inputUltimo = document.getElementById(`inputMontoEditarIngreso_${ultimoIdx}`);
        if (inputUltimo) {
            inputUltimo.value = nuevoUltimoMonto;
        }
    }

    actualizarResumenBalanceEditarPagoIngreso();
}

function quitarFilaEditarPagoIngreso(idx) {
    const { filas, montoTotalFijo } = estadoEdicionPagoIngreso;
    if (filas.length <= 1 || idx < 0 || idx >= filas.length) return;

    filas.splice(idx, 1);
    if (filas.length === 1) {
        filas[0].monto = montoTotalFijo;
    }
    renderizarFilasEditarPagoIngreso();
}

function completarRestoUltimoPagoEditarIngreso() {
    const { filas, montoTotalFijo } = estadoEdicionPagoIngreso;
    if (filas.length < 2) return;

    const ultimoIdx = filas.length - 1;
    const sumaPrevias = filas
        .slice(0, ultimoIdx)
        .reduce((acc, f) => acc + (parseFloat(f.monto) || 0), 0);
    const resto = Math.round((montoTotalFijo - sumaPrevias) * 100) / 100;

    if (resto <= 0) {
        mostrarNotificacion("Las filas anteriores ya cubren o superan el monto fijo.", "warning");
        return;
    }
    filas[ultimoIdx].monto = resto;
    renderizarFilasEditarPagoIngreso();
}

function actualizarResumenBalanceEditarPagoIngreso() {
    const resumenDiv = document.getElementById('resumenBalanceEditarPagoIngreso');
    const btnGuardar = document.getElementById('btnGuardarEditarPagoIngreso');
    if (!resumenDiv) return;

    const { filas, montoTotalFijo } = estadoEdicionPagoIngreso;

    if (filas.length <= 1) {
        resumenDiv.style.display = 'none';
        resumenDiv.innerHTML = '';
        if (btnGuardar) {
            const idValido = parseInt(filas[0]?.idMedioPago, 10) > 0;
            btnGuardar.disabled = !idValido;
            btnGuardar.style.opacity = idValido ? '1' : '0.6';
            btnGuardar.style.cursor = idValido ? 'pointer' : 'not-allowed';
        }
        return;
    }

    const estadoVal = validarEstadoPagosDivididos(filas, montoTotalFijo);
    resumenDiv.style.display = 'block';
    resumenDiv.innerHTML = generarHtmlEstadoBalancePagos(estadoVal, montoTotalFijo, 'completarRestoUltimoPagoEditarIngreso');

    if (btnGuardar) {
        btnGuardar.disabled = !estadoVal.esValido;
        btnGuardar.style.opacity = estadoVal.esValido ? '1' : '0.6';
        btnGuardar.style.cursor = estadoVal.esValido ? 'pointer' : 'not-allowed';
    }
}

async function guardarEdicionPagoIngreso() {
    if (obtenerRolSesion() === 'Empleada') {
        mostrarNotificacion("No tienes permisos para editar medios de pago.", "error");
        return;
    }

    const { idIngreso, filas, montoTotalFijo } = estadoEdicionPagoIngreso;
    if (!idIngreso) return;

    let pagosEnviar = [];
    if (filas.length === 1) {
        const idMP = parseInt(filas[0].idMedioPago, 10);
        if (!idMP || isNaN(idMP)) {
            mostrarNotificacion("Seleccioná un medio de pago válido.", "error");
            return;
        }
        pagosEnviar = [{ idMedioPago: idMP, monto: montoTotalFijo }];
    } else {
        const val = validarEstadoPagosDivididos(filas, montoTotalFijo);
        if (val.tieneDuplicado) {
            mostrarNotificacion("No se puede seleccionar dos veces el mismo medio de pago.", "error");
            return;
        }
        if (val.tieneMontoInvalido) {
            mostrarNotificacion("Cada medio de pago seleccionado debe tener un monto mayor a $0.", "error");
            return;
        }
        if (!val.cuadraSuma) {
            mostrarNotificacion("La suma de los pagos debe coincidir exactamente con el monto total fijo.", "error");
            return;
        }
        pagosEnviar = filas.map(f => ({
            idMedioPago: parseInt(f.idMedioPago, 10),
            monto: Math.round((parseFloat(f.monto) || 0) * 100) / 100
        }));
    }

    const btnGuardar = document.getElementById('btnGuardarEditarPagoIngreso');
    const textoOriginal = btnGuardar ? btnGuardar.textContent : 'Guardar Cambios';
    if (btnGuardar) {
        btnGuardar.disabled = true;
        btnGuardar.textContent = 'Guardando...';
    }

    try {
        const token = obtenerTokenSesion();
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`/api/ingresos/${idIngreso}/medios-pago`, {
            method: 'PUT',
            headers,
            body: JSON.stringify({ pagos: pagosEnviar })
        });

        if (res.ok) {
            mostrarNotificacion("Medio de pago actualizado correctamente.", "success");
            cerrarModalEditarPagoIngreso();
            await cargarIngresos();
        } else {
            let msg = "No se pudo actualizar el medio de pago.";
            try {
                const errData = await res.json();
                if (errData?.error) msg = errData.error;
            } catch (e) {}
            mostrarNotificacion(msg, "error");
        }
    } catch (error) {
        console.error("Error guardando edición de pago:", error);
        mostrarNotificacion("Error de conexión con el servidor.", "error");
    } finally {
        if (btnGuardar) {
            btnGuardar.textContent = textoOriginal;
            actualizarResumenBalanceEditarPagoIngreso();
        }
    }
}

async function cargarTablaMediosPago() {
    const tbody = document.getElementById('tablaConfigPagosBody');
    if (!tbody) return;
    
    try {
        const respuesta = await fetch('/api/medios-pago');
        const medios = await respuesta.json();
        
        tbody.innerHTML = '';
        
        if (medios.length === 0) {
            tbody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding:20px; color:var(--texto-claro);">No hay medios de pago registrados.</td></tr>';
            return;
        }
        
        medios.forEach(medio => {
            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid var(--borde)';
            
            const nombreMedio = String(medio.Nombre ?? '').replace(/'/g, "\\'");
            
            tr.innerHTML = `
                <td style="padding: 11px 14px; color: var(--texto-claro); font-weight: 500;">${medio.Id_Medio_Pago}</td>
                <td style="padding: 11px 14px; font-weight: 500; color: var(--texto-oscuro);">${medio.Nombre}</td>
                <td style="padding: 11px 14px; text-align: center;">
                    <button class="btn-icon" style="color: #17a2b8; border-color: #b8daff; margin-right: 8px;" onclick="abrirModalMedioPago(${medio.Id_Medio_Pago}, '${nombreMedio}')" title="Editar">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                    </button>
                    <button class="btn-icon" style="color: #dc3545; border-color: #f5c6cb;" onclick="eliminarMedioPago(${medio.Id_Medio_Pago})" title="Eliminar">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error("Error cargando tabla de medios:", error);
        tbody.innerHTML = '<tr><td colspan="3" style="text-align:center; color:#d9534f;">Error al cargar la tabla.</td></tr>';
    }
}

function abrirModalNuevoIngreso() {
    document.getElementById('conceptoIngresoManual').value = '';
    document.getElementById('montoIngresoManual').value = '';
    
    if (modalNuevoIngreso) {
        modalNuevoIngreso.classList.add('active');
    }
}

function cerrarModalNuevoIngreso() {
    if (modalNuevoIngreso) {
        modalNuevoIngreso.classList.remove('active');
    }
}

async function guardarIngresoManual() {
    const concepto = document.getElementById('conceptoIngresoManual').value;
    const monto = document.getElementById('montoIngresoManual').value;
    const medioPago = document.getElementById('pagoIngresoManual').value;

    if (!concepto || !monto) {
        mostrarNotificacion("Por favor completá el concepto y el monto.", "error");
        return;
    }

    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, '0');
    const dd = String(hoy.getDate()).padStart(2, '0');
    const fechaActual = `${yyyy}-${mm}-${dd}`;

    try {
        const token = obtenerTokenSesion();
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const respuesta = await fetch('/api/ingresos/manual', {
            method: 'POST',
            headers: headers,
            body: JSON.stringify({
                Concepto: concepto,
                Monto_Total: parseFloat(monto),
                Id_Medio_Pago: parseInt(medioPago, 10),
                Medio_Pago: medioPago,
                Fecha: fechaActual
            })
        });

        if (respuesta.ok) {
            mostrarNotificacion("¡Ingreso extra registrado!", "success");
            cerrarModalNuevoIngreso();
            cargarIngresos(); 
        } else {
            mostrarNotificacion("Error al guardar el ingreso.", "error");
        }
    } catch (error) {
        console.error("Error:", error);
        mostrarNotificacion("Error de conexión.", "error");
    }
}


// ==========================================================================
// 9. MÓDULO DE DASHBOARD Y MÉTRICAS (Gráficos)
// ==========================================================================

let graficoIngresosInstancia = null;
let graficoTurnosInstancia = null;
let graficoServiciosInstancia = null;
let graficoEmpleadasInstancia = null;
let graficoMisServiciosInstancia = null;
let graficoMisHorariosInstancia = null;
let graficoMediosPagoInstancia = null;

const formatoFechaSQL = (fecha) => {
    const yyyy = fecha.getFullYear();
    const mm = String(fecha.getMonth() + 1).padStart(2, '0');
    const dd = String(fecha.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
};

function obtenerFechasFiltroRapido(tipoFiltro) {
    const hoy = new Date();
    let desde = new Date();
    let hasta = new Date();

    if (tipoFiltro === 'hoy') {
    } else if (tipoFiltro === 'ultimos_7_dias') {
        desde.setDate(hoy.getDate() - 7);
    } else if (tipoFiltro === 'este_mes') {
        desde = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    } else if (tipoFiltro === 'ultimo_mes') {
        desde = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
        hasta = new Date(hoy.getFullYear(), hoy.getMonth(), 0); 
    }
    
    return { desde: formatoFechaSQL(desde), hasta: formatoFechaSQL(hasta) };
}

async function cargarDatosDashboard(desdeCustom = null, hastaCustom = null) {
    let desde, hasta;

    if (desdeCustom && hastaCustom) {
        desde = desdeCustom;
        hasta = hastaCustom;
    } else {
        const selectFiltro = document.getElementById('filtroRapidoDash');
        if (selectFiltro && selectFiltro.value !== 'personalizado') {
            const fechas = obtenerFechasFiltroRapido(selectFiltro.value);
            desde = fechas.desde;
            hasta = fechas.hasta;
        } else {
            return; 
        }
    }

    // Leemos el token para saber quién inició sesión
    const rol = obtenerRolSesion();
    if (rol !== 'Empleada' && typeof cargarAlertasActivas === 'function') {
        cargarAlertasActivas();
    }
    const token = obtenerTokenSesion();
    let idEmpleada = '';
    
    if (token) {
        try {
            // Desencriptamos el token para sacar el Id de la Empleada
            const payload = JSON.parse(atob(token.split('.')[1]));
            idEmpleada = payload.idEmpleada || '';
        } catch(e) {}
    }

    try {
        const urlParams = new URLSearchParams({ desde, hasta });
        if (rol === 'Empleada' && idEmpleada) {
            urlParams.append('idEmpleada', idEmpleada);
        }

        const respuesta = await fetch(`/api/dashboard/kpis?${urlParams.toString()}`);
        const kpis = await respuesta.json();

        // Rellenamos las tarjetas correctas según el rol
        if (rol === 'Empleada') {
            document.getElementById('dashMisGanancias').textContent = `$${(kpis.MisGanancias || 0).toLocaleString('es-AR')}`;
            document.getElementById('dashMisTurnos').textContent = kpis.MisTurnos || 0;
            document.getElementById('dashMiPromedio').textContent = kpis.MiPromedio || 0;
        } else {
            document.getElementById('dashIngresos').textContent = formatearMonedaConSigno(kpis.Ingresos || 0);
            document.getElementById('dashGastos').textContent = formatearMonedaConSigno(kpis.Gastos || 0);
            document.getElementById('dashSueldos').textContent = formatearMonedaConSigno(kpis.Sueldos || 0);
            document.getElementById('dashGanancia').textContent = formatearMonedaConSigno(kpis.GananciaNeta || 0);

            const elPendientes = document.getElementById('dashSueldosPendientes');
            if (elPendientes) {
                const montoPend = Math.round((parseFloat(kpis.SueldosPendientes) || 0) * 100) / 100;
                elPendientes.textContent = `Pendiente de liquidación: ${formatearMonedaConSigno(montoPend)}`;
                if (montoPend > 0) {
                    elPendientes.style.color = '#856404';
                    elPendientes.style.fontWeight = '600';
                } else {
                    elPendientes.style.color = '#888';
                    elPendientes.style.fontWeight = '400';
                }
            }
        }

        // Pasamos los datos extra a los gráficos
        cargarGraficoDashboard(desde, hasta, rol, idEmpleada);

    } catch (error) {
        console.error("Error cargando métricas del dashboard:", error);
    }
}

async function cargarGraficoDashboard(desde, hasta, rol, idEmpleada) {
    try {
        if (rol === 'Empleada') {
            // ==========================================
            // GRÁFICOS EXCLUSIVOS PROFESIONAL
            // ==========================================

            // 1. Gráfico Mis Servicios Más Pedidos
            const respServ = await fetch(`/api/dashboard/servicios-estrella?desde=${desde}&hasta=${hasta}&idEmpleada=${idEmpleada}`);
            if (respServ.ok) {
                const datosServ = await respServ.json();
                const ctxMisServ = document.getElementById('graficoMisServicios').getContext('2d');
                if (graficoMisServiciosInstancia) graficoMisServiciosInstancia.destroy();
                
                graficoMisServiciosInstancia = new Chart(ctxMisServ, {
                    type: 'bar',
                    data: {
                        labels: datosServ.map(d => d.Nombre),
                        datasets: [{
                            label: 'Veces realizado',
                            data: datosServ.map(d => d.Cantidad),
                            backgroundColor: 'rgba(40, 167, 69, 0.7)',
                            borderRadius: 4
                        }]
                    },
                    options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { stepSize: 1 } }, y: { grid: { display: false } } } }
                });
            }

            // 2. Gráfico Mis Horarios Frecuentes
            const respHorarios = await fetch(`/api/dashboard/horarios-frecuentes?desde=${desde}&hasta=${hasta}&idEmpleada=${idEmpleada}`);
            if (respHorarios.ok) {
                const datosHorarios = await respHorarios.json();
                const ctxHorarios = document.getElementById('graficoMisHorarios').getContext('2d');
                if (graficoMisHorariosInstancia) graficoMisHorariosInstancia.destroy();

                graficoMisHorariosInstancia = new Chart(ctxHorarios, {
                    type: 'doughnut',
                    data: {
                        labels: datosHorarios.map(d => d.Horario + ' hs'),
                        datasets: [{
                            data: datosHorarios.map(d => d.Cantidad),
                            backgroundColor: ['#17a2b8', '#28a745', '#d4af37', '#e6c875', '#6c757d'],
                            borderWidth: 2, borderColor: '#ffffff'
                        }]
                    },
                    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right' } }, cutout: '65%' }
                });
            }

        } else {
            // ==========================================
            // GRÁFICOS ADMINISTRADORA (Originales)
            // ==========================================
            
            const respuesta = await fetch(`/api/dashboard/grafico-ingresos?desde=${desde}&hasta=${hasta}`);
            if (!respuesta.ok) return;
            const datos = await respuesta.json();

            const etiquetasIngresos = datos.map(d => d.Dia);
            const valoresIngresos = datos.map(d => d.Total);
            const diasSemana = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
            const valoresTurnos = [0, 0, 0, 0, 0, 0, 0]; 

            datos.forEach(d => {
                if (d.Turnos > 0) {
                    const fechaObj = new Date(d.FechaCompleta + 'T00:00:00');
                    let diaIdx = fechaObj.getDay(); 
                    diaIdx = diaIdx === 0 ? 6 : diaIdx - 1;
                    valoresTurnos[diaIdx] += d.Turnos;
                }
            });

            // Gráfico Ingresos
            const ctxIngresos = document.getElementById('graficoIngresos').getContext('2d');
            if (graficoIngresosInstancia) graficoIngresosInstancia.destroy();
            graficoIngresosInstancia = new Chart(ctxIngresos, {
                type: 'line', 
                data: { labels: etiquetasIngresos, datasets: [{ label: 'Ingresos ($)', data: valoresIngresos, borderColor: '#D4A347', backgroundColor: 'rgba(212, 163, 71, 0.2)', borderWidth: 3, tension: 0.4, fill: true, pointBackgroundColor: '#fff', pointBorderColor: '#D4A347', pointBorderWidth: 2, pointRadius: 4, pointHoverRadius: 6 }] },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, grid: { color: '#f0f0f0' }, ticks: { callback: function(value) { return '$' + value.toLocaleString('es-AR'); } } }, x: { grid: { display: false } } } }
            });

            // Gráfico Turnos
            const ctxTurnos = document.getElementById('graficoTurnos').getContext('2d');
            if (graficoTurnosInstancia) graficoTurnosInstancia.destroy();
            graficoTurnosInstancia = new Chart(ctxTurnos, {
                type: 'bar', 
                data: { labels: diasSemana, datasets: [{ label: 'Cantidad de Turnos', data: valoresTurnos, backgroundColor: '#daab53', borderRadius: 6 }] },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, grid: { color: '#f0f0f0' }, ticks: { stepSize: 1 } }, x: { grid: { display: false } } } }
            });

            // Gráfico Servicios Estrella (Admin)
            const respServicios = await fetch(`/api/dashboard/servicios-estrella?desde=${desde}&hasta=${hasta}`);
            if (respServicios.ok) {
                const datosServicios = await respServicios.json();
                const ctxServicios = document.getElementById('graficoServicios').getContext('2d');
                if (graficoServiciosInstancia) graficoServiciosInstancia.destroy();
                graficoServiciosInstancia = new Chart(ctxServicios, {
                    type: 'bar', 
                    data: { labels: datosServicios.map(d => d.Nombre), datasets: [{ label: 'Veces realizado', data: datosServicios.map(d => d.Cantidad), backgroundColor: 'rgba(40, 167, 69, 0.7)', borderRadius: 4 }] },
                    options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, grid: { color: '#f0f0f0' }, ticks: { stepSize: 1 } }, y: { grid: { display: false } } } }
                });
            }

            // Gráfico Top Empleadas
            const respEmp = await fetch(`/api/dashboard/top-empleadas?desde=${desde}&hasta=${hasta}`);
            if (respEmp.ok) {
                const datosEmp = await respEmp.json();
                const ctxEmpleadas = document.getElementById('graficoEmpleadas').getContext('2d');
                if (graficoEmpleadasInstancia) graficoEmpleadasInstancia.destroy();
                graficoEmpleadasInstancia = new Chart(ctxEmpleadas, {
                    type: 'doughnut', 
                    data: { labels: datosEmp.map(d => d.Nombre), datasets: [{ data: datosEmp.map(d => d.Cantidad), backgroundColor: ['#d4af37', '#17a2b8', '#28a745', '#e6c875', '#6c757d'], borderWidth: 2, borderColor: '#ffffff' }] }, 
                    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { boxWidth: 12, font: { size: 11 } } } }, cutout: '65%' }
                });
            }

            // Gráfico Ingresos por Medio de Pago (Admin)
            const respMediosPago = await fetch(`/api/dashboard/medios-pago-usados?desde=${desde}&hasta=${hasta}`);
            if (respMediosPago.ok) {
                const datosMedios = await respMediosPago.json();
                const ctxMedios = document.getElementById('graficoMediosPago').getContext('2d');
                
                if (graficoMediosPagoInstancia) graficoMediosPagoInstancia.destroy();
                
                graficoMediosPagoInstancia = new Chart(ctxMedios, {
                    type: 'pie', 
                    data: { 
                        labels: datosMedios.map(d => d.Nombre), 
                        datasets: [{ 
                            data: datosMedios.map(d => d.Total), // Ahora mapeamos el Total de plata
                            backgroundColor: ['#28a745', '#17a2b8', '#d4af37', '#e6c875', '#6c757d', '#dc3545'], 
                            borderWidth: 2, 
                            borderColor: '#ffffff' 
                        }] 
                    }, 
                    options: { 
                        responsive: true, 
                        maintainAspectRatio: false, 
                        plugins: { 
                            legend: { position: 'right', labels: { boxWidth: 12, font: { size: 11 } } },
                            // Esto le da formato de plata al cartelito que aparece al pasar el mouse
                            tooltip: {
                                callbacks: {
                                    label: function(context) {
                                        let value = context.raw || 0;
                                        return ' $' + value.toLocaleString('es-AR');
                                    }
                                }
                            }
                        }
                    }
                });
            }
        }

    } catch (error) {
        console.error("Error cargando los gráficos:", error);
    }
}


// ==========================================================================
// 10. MÓDULO DE CONFIGURACIÓN (Servicios, Áreas, Horarios, Pagos)
// ==========================================================================

function cambiarVistaConfig(vista) {
    // Si el rol es Empleada, únicamente puede acceder a Mi Perfil
    if (obtenerRolSesion() === 'Empleada') {
        vista = 'perfil';
    }

    // 1. Agregamos las variables para la sección del bot y de Mi Perfil
    const vistaGastos = document.getElementById('vistaConfigGastos');
    const vistaServicios = document.getElementById('vistaConfigServicios');
    const vistaHorarios = document.getElementById('vistaConfigHorarios');
    const vistaPagos = document.getElementById('vistaConfigPagos'); 
    const vistaBot = document.getElementById('seccion-bot');
    const vistaAlertas = document.getElementById('vistaConfigAlertas');
    const vistaPerfil = document.getElementById('vistaConfigPerfil');
    
    const btnGastos = document.getElementById('btnVistaConfigGastos');
    const btnServicios = document.getElementById('btnVistaConfigServicios');
    const btnHorarios = document.getElementById('btnVistaConfigHorarios');
    const btnPagos = document.getElementById('btnVistaConfigPagos'); 
    const btnBot = document.getElementById('btnVistaConfigBot');
    const btnAlertas = document.getElementById('btnVistaConfigAlertas');
    const btnPerfil = document.getElementById('btnVistaConfigPerfil');

    if (vistaGastos) vistaGastos.style.display = 'none';
    if (vistaServicios) vistaServicios.style.display = 'none';
    if (vistaHorarios) vistaHorarios.style.display = 'none';
    if (vistaPagos) vistaPagos.style.display = 'none';
    if (vistaBot) vistaBot.style.display = 'none';
    if (vistaAlertas) vistaAlertas.style.display = 'none';
    if (vistaPerfil) vistaPerfil.style.display = 'none';
    
    if (btnGastos) btnGastos.classList.remove('active');
    if (btnServicios) btnServicios.classList.remove('active');
    if (btnHorarios) btnHorarios.classList.remove('active');
    if (btnPagos) btnPagos.classList.remove('active');
    if (btnBot) btnBot.classList.remove('active');
    if (btnAlertas) btnAlertas.classList.remove('active');
    if (btnPerfil) btnPerfil.classList.remove('active');

    // 3. Mostramos solo la vista que el usuario seleccionó
    if (vista === 'gastos') {
        if (vistaGastos) vistaGastos.style.display = 'block';
        if (btnGastos) btnGastos.classList.add('active');
    
    } else if (vista === 'servicios') {
        if (vistaServicios) vistaServicios.style.display = 'block';
        if (btnServicios) btnServicios.classList.add('active');
        cargarTablaConfigServicios();
        cargarTablaConfigExtras();
        cargarTablaConfigAreas();
    
    } else if (vista === 'horarios') {
        if (vistaHorarios) vistaHorarios.style.display = 'block';
        if (btnHorarios) btnHorarios.classList.add('active');
        cargarTablaConfigHorarios();
        
    } else if (vista === 'pagos') {
        if (vistaPagos) vistaPagos.style.display = 'block';
        if (btnPagos) btnPagos.classList.add('active');
        cargarTablaMediosPago(); 
        
    } else if (vista === 'bot') {
        if (vistaBot) vistaBot.style.display = 'block';
        if (btnBot) btnBot.classList.add('active');
        
        if (typeof chequearEstadoBot === 'function') chequearEstadoBot();
        if (typeof cargarTablaPlantillasBot === 'function') cargarTablaPlantillasBot();

    } else if (vista === 'alertas') {
        if (vistaAlertas) vistaAlertas.style.display = 'block';
        if (btnAlertas) btnAlertas.classList.add('active');
        if (typeof cargarTablaConfigAlertas === 'function') cargarTablaConfigAlertas();

    } else if (vista === 'perfil') {
        if (vistaPerfil) vistaPerfil.style.display = 'block';
        if (btnPerfil) btnPerfil.classList.add('active');
        cargarDatosPerfil();
    }
}

// --- CONFIG: MI PERFIL (Nombre visible y Contraseña) ---
async function cargarDatosPerfil() {
    const token = obtenerTokenSesion();
    if (!token) return;

    const inputUsername = document.getElementById('perfilUsernameInput');
    const inputNombre = document.getElementById('perfilNombreInput');
    const tituloNombre = document.getElementById('perfilTituloNombre');
    const avatarInicial = document.getElementById('perfilAvatarInicial');
    const badgeRol = document.getElementById('perfilBadgeRol');

    const inputPassActual = document.getElementById('perfilPassActualInput');
    const inputPassNueva = document.getElementById('perfilPassNuevaInput');
    const inputPassConfirmar = document.getElementById('perfilPassConfirmarInput');

    if (inputPassActual) inputPassActual.value = '';
    if (inputPassNueva) inputPassNueva.value = '';
    if (inputPassConfirmar) inputPassConfirmar.value = '';

    try {
        const respuesta = await fetch('/api/auth/perfil', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!respuesta.ok) {
            throw new Error('No se pudo obtener la información del perfil');
        }

        const datos = await respuesta.json();
        const nombreMostrar = datos.nombre || datos.username || 'Usuario';

        if (inputUsername) inputUsername.value = datos.username || '';
        if (inputNombre) inputNombre.value = datos.nombre || '';
        if (tituloNombre) tituloNombre.textContent = nombreMostrar;
        if (avatarInicial) avatarInicial.textContent = nombreMostrar.trim().charAt(0).toUpperCase() || 'U';
        if (badgeRol) {
            badgeRol.textContent = datos.rol === 'Admin' ? 'Administradora' : 'Profesional';
        }
    } catch (error) {
        console.error('Error cargando perfil:', error);
        try {
            const payload = JSON.parse(atob(token.split('.')[1]));
            const nombreToken = payload.nombre || payload.username || 'Mi Perfil';
            if (inputUsername) inputUsername.value = payload.username || '';
            if (inputNombre) inputNombre.value = payload.nombre || '';
            if (tituloNombre) tituloNombre.textContent = nombreToken;
            if (avatarInicial) avatarInicial.textContent = nombreToken.trim().charAt(0).toUpperCase() || 'U';
        } catch (e) {}
    }
}

async function guardarCambiosPerfil() {
    const token = obtenerTokenSesion();
    if (!token) {
        mostrarNotificacion("Tu sesión expiró. Volvé a iniciar sesión.", "error");
        return;
    }

    const inputNombre = document.getElementById('perfilNombreInput');
    const inputPassActual = document.getElementById('perfilPassActualInput');
    const inputPassNueva = document.getElementById('perfilPassNuevaInput');
    const inputPassConfirmar = document.getElementById('perfilPassConfirmarInput');
    const btnGuardar = document.getElementById('btnGuardarPerfil');

    const nombre = formatearNombrePropio(inputNombre?.value || '');
    if (inputNombre) inputNombre.value = nombre;
    const passwordActual = inputPassActual?.value || '';
    const passwordNueva = inputPassNueva?.value || '';
    const passwordConfirmar = inputPassConfirmar?.value || '';

    if (!nombre) {
        mostrarNotificacion("El nombre visible no puede quedar vacío.", "warning");
        return;
    }

    const intentaCambiarPass = Boolean(passwordActual || passwordNueva || passwordConfirmar);
    if (intentaCambiarPass) {
        if (!passwordActual) {
            mostrarNotificacion("Ingresá tu contraseña actual para poder cambiarla.", "warning");
            return;
        }
        if (!passwordNueva || passwordNueva.trim().length < 4) {
            mostrarNotificacion("La nueva contraseña debe tener al menos 4 caracteres.", "warning");
            return;
        }
        if (passwordNueva !== passwordConfirmar) {
            mostrarNotificacion("La nueva contraseña y su confirmación no coinciden.", "warning");
            return;
        }
    }

    const textoOriginal = btnGuardar ? btnGuardar.textContent : 'Guardar Cambios';
    if (btnGuardar) {
        btnGuardar.disabled = true;
        btnGuardar.textContent = 'Guardando...';
    }

    try {
        const respuesta = await fetch('/api/auth/perfil', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                nombre,
                passwordActual: intentaCambiarPass ? passwordActual : '',
                passwordNueva: intentaCambiarPass ? passwordNueva : ''
            })
        });

        const resultado = await respuesta.json();

        if (respuesta.ok) {
            if (resultado.token) {
                guardarSesionActiva({
                    token: resultado.token,
                    rol: obtenerRolSesion(),
                    recordarme: typeof resultado.recordarme === 'boolean' ? resultado.recordarme : esSesionRecordada(),
                    username: resultado.username
                });
            }
            mostrarNotificacion(
                intentaCambiarPass
                    ? "¡Nombre y contraseña actualizados con éxito!"
                    : "¡Nombre actualizado con éxito!",
                "success"
            );
            await cargarDatosPerfil();
            if (typeof cargarEmpleadas === 'function') {
                cargarEmpleadas();
            }
        } else {
            mostrarNotificacion(resultado.error || "No se pudieron guardar los cambios.", "error");
        }
    } catch (error) {
        console.error("Error guardando perfil:", error);
        mostrarNotificacion("Error de conexión con el servidor.", "error");
    } finally {
        if (btnGuardar) {
            btnGuardar.disabled = false;
            btnGuardar.textContent = textoOriginal;
        }
    }
}

// --- CONFIG: CATEGORÍAS GASTOS ---
const modalCategoria = document.getElementById('modalNuevaCategoria');

async function cargarTablaConfigCategorias() {
    const tbody = document.getElementById('tablaConfigCategoriasBody');
    if (!tbody) return;
    
    try {
        const respuesta = await fetch('/api/categorias-gastos');
        const categorias = await respuesta.json();
        
        tbody.innerHTML = '';
        
        if (categorias.length === 0) {
            tbody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding:20px; color:var(--texto-claro);">No hay categorías registradas.</td></tr>';
            return;
        }
        
        categorias.forEach(cat => {
            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid var(--borde)';
            const nombreCategoria = String(cat.Nombre ?? '').replace(/'/g, "\\'");
            tr.innerHTML = `
                <td style="padding: 11px 14px; color: var(--texto-claro); font-weight: 500;">${cat.Id_Categoria}</td>
                <td style="padding: 11px 14px; font-weight: 500; color: var(--texto-oscuro);">${cat.Nombre}</td>
                <td style="padding: 11px 14px; text-align: center;">
                    <button class="btn-icon" style="color: #17a2b8; border-color: #b8daff; margin-right: 8px;" onclick="editarCategoriaGasto(${cat.Id_Categoria}, '${nombreCategoria}')" title="Editar">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                    </button>
                    <button class="btn-icon" style="color: #dc3545; border-color: #f5c6cb;" onclick="eliminarCategoriaGasto(${cat.Id_Categoria})" title="Eliminar">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error(error);
        tbody.innerHTML = '<tr><td colspan="3" style="text-align:center; color:#d9534f;">Error al cargar la tabla.</td></tr>';
    }
}

function abrirModalNuevaCategoria() { 
    document.querySelector('#modalNuevaCategoria h2').textContent = 'Nueva Categoría';
    document.getElementById('idCategoriaOculto').value = ''; 
    document.getElementById('nombreNuevaCategoriaInput').value = ''; 
    document.getElementById('modalNuevaCategoria').classList.add('active'); 
}

function editarCategoriaGasto(id, nombre) {
    document.querySelector('#modalNuevaCategoria h2').textContent = 'Editar Categoría';
    document.getElementById('idCategoriaOculto').value = id;
    document.getElementById('nombreNuevaCategoriaInput').value = nombre;
    if (modalCategoria) modalCategoria.classList.add('active');
}

function cerrarModalNuevaCategoria() {
    if (modalCategoria) modalCategoria.classList.remove('active');
}

async function guardarNuevaCategoria() {
    const idOculto = document.getElementById('idCategoriaOculto').value;
    const nombre = document.getElementById('nombreNuevaCategoriaInput').value.trim();
    
    if (!nombre) {
        mostrarNotificacion("Por favor, escribí un nombre para la categoría.", "warning");
        return;
    }

    const url = idOculto 
        ? `/api/categorias-gastos/${idOculto}` 
        : '/api/categorias-gastos';
    const metodoElegido = idOculto ? 'PUT' : 'POST';

    try {
        const respuesta = await fetch(url, {
            method: metodoElegido,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ Nombre: nombre })
        });

        if (respuesta.ok) {
            mostrarNotificacion(idOculto ? "Categoría actualizada." : "¡Categoría creada!", "success");
            cerrarModalNuevaCategoria();
            cargarTablaConfigCategorias(); 
            cargarCategoriasGasto();       
        } else {
            mostrarNotificacion("Hubo un error al guardar la categoría.", "error");
        }
    } catch (error) {
        console.error(error);
        mostrarNotificacion("Error de conexión.", "error");
    }
}

async function eliminarCategoriaGasto(id) {
    const confirmacion = await pedirConfirmacion("¿Estás segura de que querés borrar esta categoría? Si hay gastos registrados con ella, podrían quedar sin tipo.");
    if (!confirmacion) return;

    try {
        const respuesta = await fetch(`/api/categorias-gastos/${id}`, { method: 'DELETE' });
        if (respuesta.ok) {
            mostrarNotificacion("Categoría eliminada con éxito.", "success");
            cargarTablaConfigCategorias();
            cargarCategoriasGasto();
        } else {
            mostrarNotificacion("No se pudo eliminar la categoría.", "error");
        }
    } catch (error) {
        mostrarNotificacion("Error de conexión.", "error");
    }
}

// --- CONFIG: SERVICIOS ---
const modalServicio = document.getElementById('modalNuevoServicio');

async function cargarTablaConfigServicios() {
    const tbody = document.getElementById('tablaConfigServiciosBody');
    if (!tbody) return;
    
    try {
        const respuesta = await fetch('/api/servicios');
        const servicios = await respuesta.json();
        
        tbody.innerHTML = '';
        
        if (servicios.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:20px; color:var(--texto-claro);">No hay servicios registrados.</td></tr>';
            return;
        }
        
        servicios.forEach(srv => {
            const precioSeguro = Number(srv.Precio_Base || srv.precio_base || srv.precioBase || srv.Precio || srv.precio || 0);
            const duracionSegura = Number(srv.Duracion_Minutos || srv.duracion_minutos || srv.duracionMinutos || 30);
            const areaSegura = srv.Area || srv.area || srv.Id_Area || srv.id_area || 'Sin área';
            const nombreServicio = String(srv.Nombre || srv.nombre || '').replace(/'/g, "\\'");

            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid var(--borde)';
            tr.innerHTML = `
                <td style="padding: 11px 14px; color: var(--texto-claro); font-weight: 500;">${srv.Id_Servicio || srv.id_servicio}</td>
                <td style="padding: 11px 14px; font-weight: 500; color: var(--texto-oscuro);">${srv.Nombre || srv.nombre}</td>
                <td style="padding: 11px 14px; color: var(--texto-claro);"><span style="background: #eef2f5; padding: 4px 8px; border-radius: 4px; font-size: 12px; color: #555;">${areaSegura}</span></td>
                <td style="padding: 11px 14px; color: var(--texto-oscuro); font-weight: 500;"><span style="background: #fdf6f0; border: 1px solid #f0dfd1; padding: 3px 8px; border-radius: 6px; font-size: 12px; color: #7a5c43;">${duracionSegura} min</span></td>
                <td style="padding: 11px 14px; font-weight: 600; color: #333;">$${precioSeguro.toLocaleString('es-AR')}</td>
                <td style="padding: 11px 14px; text-align: center;">
                    <button class="btn-icon" style="color: #17a2b8; border-color: #b8daff; margin-right: 8px;" onclick="editarServicio(${srv.Id_Servicio || srv.id_servicio}, '${nombreServicio}', '${srv.Id_Area || srv.id_area || ''}', ${precioSeguro}, ${duracionSegura})" title="Editar">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                    </button>
                    <button class="btn-icon" style="color: #dc3545; border-color: #f5c6cb;" onclick="eliminarServicio(${srv.Id_Servicio || srv.id_servicio})" title="Eliminar">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error(error);
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#d9534f;">Error al cargar la tabla.</td></tr>';
    }
}

async function cargarAreasEnModal() {
    try {
        const res = await fetch('/api/areas'); 
        const areas = await res.json();
        const select = document.getElementById('areaNuevoServicioInput');
        select.innerHTML = '<option value="">Seleccionar área...</option>';
        areas.forEach(a => {
            select.innerHTML += `<option value="${a.Id_Area || a.id_area}">${a.Area || a.area}</option>`; 
        });
    } catch(error) {
        console.error("Error al cargar las áreas:", error);
    }
}

async function abrirModalNuevoServicio() {
    document.getElementById('tituloModalServicio').textContent = 'Nuevo Servicio';
    document.getElementById('idServicioOculto').value = '';
    document.getElementById('nombreNuevoServicioInput').value = '';
    document.getElementById('precioNuevoServicioInput').value = '';
    const duracionInput = document.getElementById('duracionNuevoServicioInput');
    if (duracionInput) duracionInput.value = '30';
    await cargarAreasEnModal();
    if (modalServicio) modalServicio.classList.add('active');
}

async function editarServicio(id, nombre, area, precio, duracion = 30) {
    document.getElementById('tituloModalServicio').textContent = 'Editar Servicio';
    document.getElementById('idServicioOculto').value = id;
    document.getElementById('nombreNuevoServicioInput').value = nombre;
    document.getElementById('precioNuevoServicioInput').value = precio;
    const duracionInput = document.getElementById('duracionNuevoServicioInput');
    if (duracionInput) duracionInput.value = duracion;
    await cargarAreasEnModal();
    document.getElementById('areaNuevoServicioInput').value = area;
    if (modalServicio) modalServicio.classList.add('active');
}

function cerrarModalNuevoServicio() {
    if (modalServicio) modalServicio.classList.remove('active');
}

async function guardarNuevoServicio() {
    const idOculto = document.getElementById('idServicioOculto').value;
    const nombre = document.getElementById('nombreNuevoServicioInput').value.trim();
    const area = document.getElementById('areaNuevoServicioInput').value;
    const precio = document.getElementById('precioNuevoServicioInput').value;
    const duracionInput = document.getElementById('duracionNuevoServicioInput');
    const duracion = duracionInput ? parseInt(duracionInput.value, 10) : 30;
    
    if (!nombre || !area || !precio || !duracion || duracion <= 0) {
        mostrarNotificacion("Por favor completá todos los campos (incluyendo una duración válida).", "warning");
        return;
    }

    const url = idOculto 
        ? `/api/servicios/${idOculto}` 
        : '/api/servicios';
    const metodoElegido = idOculto ? 'PUT' : 'POST';

    try {
        const respuesta = await fetch(url, {
            method: metodoElegido,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                Nombre: nombre,
                Id_Area: area,
                Precio_Base: parseFloat(precio),
                Duracion_Minutos: duracion
            })
        });

        if (respuesta.ok) {
            mostrarNotificacion(idOculto ? "Servicio actualizado con éxito." : "¡Servicio creado!", "success");
            cerrarModalNuevoServicio();
            cargarTablaConfigServicios();
            if (typeof cargarServicios === 'function') cargarServicios();
        } else {
            mostrarNotificacion("Hubo un error al guardar.", "error");
        }
    } catch (error) {
        console.error(error);
        mostrarNotificacion("Error de conexión.", "error");
    }
}

async function eliminarServicio(id) {
    const confirmacion = await pedirConfirmacion("¿Atención: estás segura de que querés borrar este servicio? Esto podría afectar turnos e ingresos pasados vinculados.");
    if (!confirmacion) return;

    try {
        const respuesta = await fetch(`/api/servicios/${id}`, { method: 'DELETE' });
        if (respuesta.ok) {
            mostrarNotificacion("Servicio eliminado con éxito.", "success");
            cargarTablaConfigServicios();
            if (typeof cargarServicios === 'function') cargarServicios();
        } else {
            mostrarNotificacion("No se pudo eliminar el servicio.", "error");
        }
    } catch (error) {
        mostrarNotificacion("Error de conexión.", "error");
    }
}

// --- CONFIG: EXTRAS ---
const modalExtra = document.getElementById('modalNuevoExtra');

async function cargarTablaConfigExtras() {
    const tbody = document.getElementById('tablaConfigExtrasBody');
    if (!tbody) return;

    try {
        const respuesta = await fetch('/api/extras');
        const extras = await respuesta.json();

        tbody.innerHTML = '';

        if (!extras || extras.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px; color:var(--texto-claro);">No hay extras registrados.</td></tr>';
            return;
        }

        extras.forEach(extra => {
            const idExtra = extra.Id_Extra || extra.id_extra;
            const precioSeguro = Number(extra.Precio || extra.precio || 0);
            const nombreExtra = String(extra.Nombre || extra.nombre || '').replace(/'/g, "\\'");

            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid var(--borde)';
            tr.innerHTML = `
                <td style="padding: 11px 14px; color: var(--texto-claro); font-weight: 500;">${idExtra}</td>
                <td style="padding: 11px 14px; font-weight: 500; color: var(--texto-oscuro);">${extra.Nombre || extra.nombre}</td>
                <td style="padding: 11px 14px; font-weight: 600; color: #333;">$${precioSeguro.toLocaleString('es-AR')}</td>
                <td style="padding: 11px 14px; text-align: center;">
                    <button class="btn-icon" style="color: #17a2b8; border-color: #b8daff; margin-right: 8px;" onclick="editarExtra(${idExtra}, '${nombreExtra}', ${precioSeguro})" title="Editar">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                    </button>
                    <button class="btn-icon" style="color: #dc3545; border-color: #f5c6cb;" onclick="eliminarExtra(${idExtra})" title="Eliminar">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error("Error al cargar extras:", error);
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:#d9534f;">Error al cargar la tabla de extras.</td></tr>';
    }
}

function abrirModalNuevoExtra() {
    document.getElementById('tituloModalExtra').textContent = 'Nuevo Extra';
    document.getElementById('idExtraOculto').value = '';
    document.getElementById('nombreNuevoExtraInput').value = '';
    document.getElementById('precioNuevoExtraInput').value = '';
    if (modalExtra) modalExtra.classList.add('active');
}

function editarExtra(id, nombre, precio) {
    document.getElementById('tituloModalExtra').textContent = 'Editar Extra';
    document.getElementById('idExtraOculto').value = id;
    document.getElementById('nombreNuevoExtraInput').value = nombre;
    document.getElementById('precioNuevoExtraInput').value = precio;
    if (modalExtra) modalExtra.classList.add('active');
}

function cerrarModalExtra() {
    if (modalExtra) modalExtra.classList.remove('active');
}

async function guardarExtra() {
    const idOculto = document.getElementById('idExtraOculto').value;
    const nombre = document.getElementById('nombreNuevoExtraInput').value.trim();
    const precio = document.getElementById('precioNuevoExtraInput').value;

    if (!nombre || precio === '' || isNaN(precio) || parseFloat(precio) < 0) {
        mostrarNotificacion("Por favor ingresá un nombre y un precio válido.", "warning");
        return;
    }

    const url = idOculto ? `/api/extras/${idOculto}` : '/api/extras';
    const metodoElegido = idOculto ? 'PUT' : 'POST';

    try {
        const respuesta = await fetch(url, {
            method: metodoElegido,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                Nombre: nombre,
                Precio: parseFloat(precio)
            })
        });

        if (respuesta.ok) {
            mostrarNotificacion(idOculto ? "Extra actualizado con éxito." : "¡Extra creado!", "success");
            cerrarModalExtra();
            cargarTablaConfigExtras();
            if (typeof cargarExtrasDisponibles === 'function') cargarExtrasDisponibles();
        } else {
            const errorMsg = await respuesta.text();
            mostrarNotificacion(errorMsg || "Hubo un error al guardar el extra.", "error");
        }
    } catch (error) {
        console.error(error);
        mostrarNotificacion("Error de conexión.", "error");
    }
}

async function eliminarExtra(id) {
    const confirmacion = await pedirConfirmacion("¿Atención: estás segura de que querés borrar este adicional / extra?");
    if (!confirmacion) return;

    try {
        const respuesta = await fetch(`/api/extras/${id}`, { method: 'DELETE' });
        if (respuesta.ok) {
            mostrarNotificacion("Extra eliminado con éxito.", "success");
            cargarTablaConfigExtras();
            if (typeof cargarExtrasDisponibles === 'function') cargarExtrasDisponibles();
        } else {
            const errorMsg = await respuesta.text();
            mostrarNotificacion(errorMsg || "No se pudo eliminar el extra.", "error");
        }
    } catch (error) {
        console.error(error);
        mostrarNotificacion("Error de conexión.", "error");
    }
}

// --- CONFIG: ÁREAS ---
const modalArea = document.getElementById('modalNuevaArea');

async function cargarTablaConfigAreas() {
    const tbody = document.getElementById('tablaConfigAreasBody');
    if (!tbody) return;
    
    try {
        const respuesta = await fetch('/api/areas');
        const areas = await respuesta.json();
        
        tbody.innerHTML = '';
        
        if (areas.length === 0) {
            tbody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding:20px; color:var(--texto-claro);">No hay áreas registradas.</td></tr>';
            return;
        }
        
        areas.forEach(a => {
            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid var(--borde)';
            const nombreArea = String(a.Area || a.area || '').replace(/'/g, "\\'");
            tr.innerHTML = `
                <td style="padding: 11px 14px; color: var(--texto-claro); font-weight: 500;">${a.Id_Area || a.id_area}</td>
                <td style="padding: 11px 14px; font-weight: 500; color: var(--texto-oscuro);">${a.Area || a.area}</td>
                <td style="padding: 11px 14px; text-align: center;">
                    <button class="btn-icon" style="color: #17a2b8; border-color: #b8daff; margin-right: 8px;" onclick="editarArea(${a.Id_Area || a.id_area}, '${nombreArea}')" title="Editar">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                    </button>
                    <button class="btn-icon" style="color: #dc3545; border-color: #f5c6cb;" onclick="eliminarArea(${a.Id_Area || a.id_area})" title="Eliminar">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error(error);
        tbody.innerHTML = '<tr><td colspan="3" style="text-align:center; color:#d9534f;">Error al cargar la tabla de áreas.</td></tr>';
    }
}

function abrirModalNuevaArea() {
    document.getElementById('tituloModalArea').textContent = 'Nueva Área';
    document.getElementById('idAreaOculto').value = '';
    document.getElementById('nombreNuevaAreaInput').value = '';
    if (modalArea) modalArea.classList.add('active');
}

function editarArea(id, nombre) {
    document.getElementById('tituloModalArea').textContent = 'Editar Área';
    document.getElementById('idAreaOculto').value = id;
    document.getElementById('nombreNuevaAreaInput').value = nombre;
    if (modalArea) modalArea.classList.add('active');
}

function cerrarModalArea() {
    if (modalArea) modalArea.classList.remove('active');
}

async function guardarArea() {
    const idOculto = document.getElementById('idAreaOculto').value;
    const nombre = document.getElementById('nombreNuevaAreaInput').value.trim();
    
    if (!nombre) {
        mostrarNotificacion("Por favor ingresá un nombre para el área.", "warning");
        return;
    }

    const url = idOculto 
        ? `/api/areas/${idOculto}`
        : '/api/areas';
    const metodoElegido = idOculto ? 'PUT' : 'POST';

    try {
        const respuesta = await fetch(url, {
            method: metodoElegido,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ Area: nombre })
        });

        if (respuesta.ok) {
            mostrarNotificacion(idOculto ? "Área actualizada." : "Área creada.", "success");
            cerrarModalArea();
            cargarTablaConfigAreas(); 
            if (typeof cargarAreasEnModal === 'function') cargarAreasEnModal();
        } else {
            mostrarNotificacion("Hubo un error al guardar el área.", "error");
        }
    } catch (error) {
        console.error(error);
        mostrarNotificacion("Error de conexión.", "error");
    }
}

async function eliminarArea(id) {
    const confirmacion = await pedirConfirmacion("¿Atención: borrar esta área podría dejar a los servicios asociados sin categoría. ¿Confirmás?");
    if (!confirmacion) return;

    try {
        const respuesta = await fetch(`/api/areas/${id}`, { method: 'DELETE' });
        if (respuesta.ok) {
            mostrarNotificacion("Área eliminada.", "success");
            cargarTablaConfigAreas();
            if (typeof cargarAreasEnModal === 'function') cargarAreasEnModal();
        } else {
            mostrarNotificacion("No se pudo eliminar el área.", "error");
        }
    } catch (error) {
        mostrarNotificacion("Error de conexión.", "error");
    }
}

// --- CONFIG: HORARIOS DE ATENCIÓN ---
function limpiarHoraSQL(valor) {
    if (!valor) return '';
    if (typeof valor === 'string' && !valor.includes('T') && valor.includes(':')) {
        const partes = valor.split(':');
        return `${String(partes[0]).padStart(2, '0')}:${String(partes[1]).padStart(2, '0')}`;
    }
    const fecha = new Date(valor);
    if (!isNaN(fecha.getTime())) {
        const horas = String(fecha.getHours()).padStart(2, '0');
        const minutos = String(fecha.getMinutes()).padStart(2, '0');
        return `${horas}:${minutos}`;
    }
    return '';
}

function cargarEventosBotonesDias() {
    document.querySelectorAll('.btn-dia-horario').forEach(btn => {
        btn.onclick = function() {
            this.classList.toggle('active');
        };
    });
}

function toggleCerrado() {
    const isCerrado = document.getElementById('checkCerrado').checked;
    ['horarioAp1', 'horarioCi1', 'horarioAp2', 'horarioCi2'].forEach(id => {
        document.getElementById(id).disabled = isCerrado;
    });
}

async function cargarTablaConfigHorarios() {
    const visor = document.getElementById('visorHorariosActuales');
    if (!visor) return;

    try {
        const respuesta = await fetch('/api/horarios');
        const horarios = await respuesta.json();

        visor.innerHTML = '';
        horarios.forEach(dia => {
            const esLaborable = dia.Laborable;
            
            let textoHorario = esLaborable 
                ? `<span style="color:#28a745; font-weight:500;">${limpiarHoraSQL(dia.Hora_Apertura_1)} a ${limpiarHoraSQL(dia.Hora_Cierre_1)}</span>` 
                : '<span style="color:#dc3545; font-weight:500;">Cerrado</span>';
            
            if (esLaborable && dia.Hora_Apertura_2 && dia.Hora_Cierre_2) {
                textoHorario += `<br><span style="color:#17a2b8; font-weight:500;">${limpiarHoraSQL(dia.Hora_Apertura_2)} a ${limpiarHoraSQL(dia.Hora_Cierre_2)}</span>`;
            }

            visor.innerHTML += `
                <div style="font-size: 13px; line-height: 1.5; padding: 10px; background: #fff; border: 1px solid #f0f0f0; border-radius: 6px;">
                    <strong style="display:block; color:#333; margin-bottom: 4px;">${dia.Dia_Semana}</strong>
                    ${textoHorario}
                </div>
            `;
        });
        
        cargarEventosBotonesDias();

    } catch (error) {
        console.error("Error cargando horarios", error);
    }
}

// En app.js, asegúrate de recibir el parámetro "event"
async function guardarHorarioEnLote(event) {
    const botonesActivos = document.querySelectorAll('.btn-dia-horario.active');
    const diasIds = Array.from(botonesActivos).map(b => parseInt(b.getAttribute('data-id')));

    if (diasIds.length === 0) {
        mostrarNotificacion("Seleccioná al menos un día para actualizar.", "warning");
        return;
    }

    const esCerrado = document.getElementById('checkCerrado').checked;
    const ap1 = document.getElementById('horarioAp1').value;
    const ci1 = document.getElementById('horarioCi1').value;
    const ap2 = document.getElementById('horarioAp2').value;
    const ci2 = document.getElementById('horarioCi2').value;

    if (!esCerrado && (!ap1 || !ci1)) {
        mostrarNotificacion("Para días laborables, el Turno 1 (Mañana) es obligatorio.", "warning");
        return;
    }

    const payload = {
        diasIds: diasIds,
        Laborable: !esCerrado,
        Hora_Apertura_1: esCerrado ? null : (ap1 || null),
        Hora_Cierre_1: esCerrado ? null : (ci1 || null),
        Hora_Apertura_2: esCerrado ? null : (ap2 || null),
        Hora_Cierre_2: esCerrado ? null : (ci2 || null)
    };

    try {
        let btnGuardar = null;
        let textoOriginal = "Guardar cambios";
        
        // Validación de seguridad por si el evento falla
        if (event && event.currentTarget) {
            btnGuardar = event.currentTarget;
            textoOriginal = btnGuardar.textContent;
            btnGuardar.textContent = 'Guardando...';
            btnGuardar.style.opacity = '0.7';
        }

        const respuesta = await fetch('/api/horarios/bulk', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (respuesta.ok) {
            mostrarNotificacion("Horarios actualizados con éxito.", "success");
            cargarTablaConfigHorarios();
            if (obtenerRolSesion() !== 'Empleada') {
                await inicializarAgendaDiaria();
            } else {
                await actualizarAgendaActiva();
            }
        } else {
            mostrarNotificacion("Error al actualizar la base de datos.", "error");
        }

        if (btnGuardar) {
            btnGuardar.textContent = textoOriginal;
            btnGuardar.style.opacity = '1';
        }

    } catch (error) {
        console.error(error);
        mostrarNotificacion("Error de conexión.", "error");
    }
}

// --- CONFIG: MEDIOS DE PAGO ---
function abrirModalMedioPago(id = '', nombre = '') {
    document.getElementById('idMedioPagoOculto').value = id;
    document.getElementById('nombreMedioPagoInput').value = nombre;

    const titulo = document.getElementById('tituloModalMedioPago');
    if (titulo) {
        titulo.textContent = id ? 'Editar Medio de Pago' : 'Nuevo Medio de Pago';
    }

    const modal = document.getElementById('modalMedioPago');
    if (modal) modal.classList.add('active');
}

function cerrarModalMedioPago() {
    const modal = document.getElementById('modalMedioPago');
    if (modal) modal.classList.remove('active');
}

async function guardarMedioPago() {
    const id = document.getElementById('idMedioPagoOculto').value;
    const nombre = document.getElementById('nombreMedioPagoInput').value.trim();

    if (!nombre) {
        mostrarNotificacion('Por favor, ingresá un nombre.', 'warning');
        return;
    }

    const url = id ? `/api/medios-pago/${id}` : '/api/medios-pago';
    const metodo = id ? 'PUT' : 'POST';

    try {
        const respuesta = await fetch(url, {
            method: metodo,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ Nombre: nombre })
        });

        if (respuesta.ok) {
            mostrarNotificacion(id ? 'Método actualizado con éxito' : 'Nuevo método guardado', 'success');
            cerrarModalMedioPago(); 
            cargarTablaMediosPago(); 
            cargarMediosDePago(); 
        } else {
            mostrarNotificacion('Error al guardar en el servidor', 'error');
        }
    } catch (error) {
        console.error(error);
        mostrarNotificacion('No se pudo conectar con el servidor', 'error');
    }
}

async function eliminarMedioPago(id) {
    const confirmacion = await pedirConfirmacion('¿Estás segura de que querés borrar este método de pago?');
    if (!confirmacion) return;

    try {
        const respuesta = await fetch(`/api/medios-pago/${id}`, {
            method: 'DELETE'
        });

        if (respuesta.ok) {
            mostrarNotificacion('Método de pago eliminado', 'success');
            cargarTablaMediosPago();
            cargarMediosDePago();
        } else {
            mostrarNotificacion('Error al intentar eliminar', 'error');
        }
    } catch (error) {
        console.error(error);
        mostrarNotificacion('No se pudo conectar con el servidor', 'error');
    }
}

// ==========================================================================
// 11. MÓDULO DE WHATSAPP BOT (Estado, QR, Acciones Manuales y Plantillas)
// ==========================================================================

const ETIQUETAS_FUNCIONES_BOT = {
    'Recordatorio_24hs': {
        titulo: 'Recordatorio 24 hs antes',
        horario: 'Automático todos los días a las 10:00 hs',
        variables: ['{Nombre_Clienta}', '{Nombre_Servicio}', '{Hora}', '{Nombre_Empleada}']
    },
    'Retorno_15_Dias': {
        titulo: 'Fidelización a los 15 días',
        horario: 'Automático todos los días a las 11:00 hs',
        variables: ['{Nombre_Clienta}', '{Nombre_Servicio}']
    },
    'Aviso_Empleadas': {
        titulo: 'Agenda diaria a Profesionales',
        horario: 'Automático todos los días a las 22:00 hs',
        variables: ['{Nombre_Empleada}', '{Lista_Turnos}']
    },
    'Nuevo_Turno_Empleada': {
        titulo: 'Nuevo turno agendado (Profesional)',
        horario: 'Automático al agendar un turno',
        variables: ['{Nombre_Empleada}', '{Nombre_Clienta}', '{Nombre_Servicio}', '{Fecha}', '{Hora}']
    },
    'Cambio_Turno_Empleada': {
        titulo: 'Turno modificado / reprogramado (Profesional)',
        horario: 'Automático al editar un turno',
        variables: ['{Nombre_Empleada}', '{Nombre_Clienta}', '{Nombre_Servicio}', '{Fecha}', '{Hora}', '{Fecha_Anterior}', '{Hora_Anterior}']
    },
    'Cancelacion_Turno_Empleada': {
        titulo: 'Turno cancelado (Profesional)',
        horario: 'Automático al cancelar un turno',
        variables: ['{Nombre_Empleada}', '{Nombre_Clienta}', '{Nombre_Servicio}', '{Fecha}', '{Hora}']
    },
    'Confirmacion_Turno_Clienta': {
        titulo: 'Confirmación al agendar (Clienta)',
        horario: 'Automático al agendar un turno',
        variables: ['{Nombre_Clienta}', '{Nombre_Servicio}', '{Fecha}', '{Hora}']
    },
    'Reprogramacion_Turno_Clienta': {
        titulo: 'Aviso de reprogramación (Clienta)',
        horario: 'Automático al cambiar día/hora del turno',
        variables: ['{Nombre_Clienta}', '{Nombre_Servicio}', '{Fecha}', '{Hora}']
    }
};

// CONTROLADOR DEL PANEL DEL BOT DE WHATSAPP (FRONTEND)
const chequearEstadoBot = async () => {
    const spanEstado = document.getElementById('bot-estado-texto');
    const contenedorQr = document.getElementById('bot-qr-container');
    const imgQr = document.getElementById('bot-qr-img');

    if (!spanEstado || !contenedorQr || !imgQr) return;

    try {
        const respuesta = await fetch('/api/bot/status');
        const data = await respuesta.json();

        spanEstado.innerText = data.estado || 'Desconocido';

        if (data.estado === 'Esperando QR' && data.qr) {
            imgQr.src = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(data.qr)}`;
            contenedorQr.style.display = 'block';
            spanEstado.style.color = '#e67e22';
        } else if (data.estado === 'Conectado') {
            contenedorQr.style.display = 'none';
            spanEstado.style.color = '#27ae60';
        } else {
            contenedorQr.style.display = 'none';
            spanEstado.style.color = '#e74c3c';
        }
    } catch (error) {
        if (spanEstado) {
            spanEstado.innerText = 'Backend apagado';
            spanEstado.style.color = '#e74c3c';
        }
    }
};

// Chequeo periódico del estado cada 3 segundos
setInterval(chequearEstadoBot, 3000);
chequearEstadoBot();

// Reiniciar conexión o cerrar sesión actual para escanear nuevo QR
async function reiniciarConexionBot(cerrarSesion = false) {
    if (cerrarSesion) {
        const confirmar = await pedirConfirmacion(
            '¿Querés desvincular el WhatsApp actual y generar un nuevo código QR para conectar otro dispositivo?',
            { textoConfirmar: 'Sí, desvincular', colorBoton: '#dc3545' }
        );
        if (!confirmar) return;
    }

    let notifCarga = null;
    try {
        notifCarga = mostrarNotificacion(cerrarSesion ? 'Cerrando sesión de WhatsApp...' : 'Reconectando motor de WhatsApp...', 'info');
        const respuesta = await fetch('/api/bot/reiniciar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ cerrarSesion })
        });
        const data = await respuesta.json();

        if (notifCarga && notifCarga.cerrar) {
            notifCarga.cerrar();
        }

        if (respuesta.ok) {
            mostrarNotificacion(data.message || 'Proceso iniciado correctamente.', 'success');
            setTimeout(chequearEstadoBot, 1000);
        } else {
            mostrarNotificacion(data.error || 'No se pudo reiniciar el bot.', 'error');
        }
    } catch (error) {
        if (notifCarga && notifCarga.cerrar) {
            notifCarga.cerrar();
        }
        console.error('Error al reiniciar bot:', error);
        mostrarNotificacion('Error de conexión con el servidor.', 'error');
    }
}

// Enviar un mensaje de prueba a un número específico
async function enviarMensajePruebaBot() {
    const inputTel = document.getElementById('botTelefonoPrueba');
    const btn = document.getElementById('btnProbarBot');
    const telefono = inputTel ? inputTel.value.trim() : '';

    if (!telefono) {
        mostrarNotificacion('Ingresá un número de teléfono (ej. 3874123456) para enviar la prueba.', 'warning');
        return;
    }

    const textoOriginal = btn ? btn.textContent : 'Enviar Prueba';
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Enviando...';
    }

    try {
        const respuesta = await fetch('/api/bot/probar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ telefono })
        });
        const data = await respuesta.json();

        if (respuesta.ok) {
            mostrarNotificacion(data.message || '¡Mensaje de prueba enviado!', 'success');
        } else {
            mostrarNotificacion(data.error || 'No se pudo enviar el mensaje de prueba.', 'error');
        }
    } catch (error) {
        console.error('Error enviando prueba:', error);
        mostrarNotificacion('Error de conexión con el servidor.', 'error');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = textoOriginal;
        }
    }
}

// Disparar manualmente cualquiera de las 3 rutinas programadas
async function ejecutarRutinaManualBot(rutina) {
    const descripciones = {
        recordatorios: 'Se enviarán ahora los recordatorios de WhatsApp a todas las clientas con turno pendiente para mañana.',
        retorno: 'Se enviarán ahora los mensajes de fidelización a las clientas que se atendieron hace 15 días y aún no agendaron un nuevo turno.',
        empleadas: 'Se enviará ahora por WhatsApp la hoja de ruta con los turnos de mañana a cada profesional.'
    };

    const confirmar = await pedirConfirmacion(
        descripciones[rutina] || '¿Deseás ejecutar esta rutina ahora?',
        { textoConfirmar: 'Sí, enviar ahora', colorBoton: '#28a745' }
    );
    if (!confirmar) return;

    let notifCarga = null;
    try {
        notifCarga = mostrarNotificacion('Procesando envíos por WhatsApp...', 'info');
        const respuesta = await fetch('/api/bot/ejecutar-rutina', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rutina })
        });
        const data = await respuesta.json();

        if (notifCarga && notifCarga.cerrar) {
            notifCarga.cerrar();
        }

        if (respuesta.ok) {
            mostrarNotificacion(data.message || 'Rutina ejecutada con éxito.', 'success');
        } else {
            mostrarNotificacion(data.error || 'No se pudo completar la rutina.', 'error');
        }
    } catch (error) {
        if (notifCarga && notifCarga.cerrar) {
            notifCarga.cerrar();
        }
        console.error('Error ejecutando rutina manual:', error);
        mostrarNotificacion('Error de conexión con el servidor.', 'error');
    }
}

// CONTROLADORES DEL MODAL DE PLANTILLAS DEL BOT
let plantillasEnMemoria = [];

const cargarTablaPlantillasBot = async () => {
    const tbody = document.getElementById('tablaPlantillasBotBody');
    if (!tbody) return;

    try {
        const respuesta = await fetch('/api/bot/plantillas');
        const plantillas = await respuesta.json();
        
        plantillasEnMemoria = plantillas;
        tbody.innerHTML = ''; 

        if (plantillas.length === 0) {
            tbody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding:20px; color:var(--texto-claro);">No hay plantillas configuradas.</td></tr>';
            return;
        }

        plantillas.forEach(plan => {
            const meta = ETIQUETAS_FUNCIONES_BOT[plan.Nombre_Funcion] || {
                titulo: plan.Nombre_Funcion,
                horario: 'Envío automático',
                variables: []
            };

            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid var(--borde)';
            
            tr.innerHTML = `
                <td style="padding: 12px 14px; color: var(--texto-oscuro);">
                    <div style="font-weight: 600; color: #2c3e50;">${meta.titulo}</div>
                    <div style="font-size: 11.5px; color: #888; margin-top: 2px;">${meta.horario}</div>
                    <span style="display: inline-block; margin-top: 5px; font-size: 11px; background: #f1f3f5; color: #555; padding: 2px 7px; border-radius: 4px; font-family: monospace;">${plan.Nombre_Funcion}</span>
                </td>
                <td style="padding: 12px 14px; color: var(--texto-claro); max-width: 480px; white-space: pre-wrap; line-height: 1.45;">${plan.Texto_Mensaje}</td>
                <td style="padding: 12px 14px; text-align: center;">
                    <button class="btn-icon" onclick="abrirModalEditarPlantilla(${plan.Id_Plantilla})" style="color: #17a2b8; border-color: #b8daff;" title="Editar mensaje">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error('Error al cargar plantillas:', error);
        tbody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding:20px; color:#d9534f;">Error al cargar las plantillas del bot.</td></tr>';
    }
};

const abrirModalEditarPlantilla = (id) => {
    const plantilla = plantillasEnMemoria.find(p => p.Id_Plantilla === id);
    if (!plantilla) return;
    
    const meta = ETIQUETAS_FUNCIONES_BOT[plantilla.Nombre_Funcion];
    const tituloEl = document.getElementById('tituloModalPlantillaBot');
    if (tituloEl) {
        tituloEl.textContent = meta ? `Editar: ${meta.titulo}` : `Editar Plantilla (${plantilla.Nombre_Funcion})`;
    }

    // Mostrar las variables recomendadas para esta plantilla específica
    const contenedorVars = document.getElementById('variablesPlantillaContainer');
    if (contenedorVars) {
        const listaVars = (meta && meta.variables && meta.variables.length > 0)
            ? meta.variables
            : ['{Nombre_Clienta}', '{Nombre_Servicio}', '{Hora}', '{Nombre_Empleada}', '{Lista_Turnos}'];

        contenedorVars.innerHTML = listaVars.map(v => `
            <button type="button" onclick="insertarVariablePlantilla('${v}')" style="background: #fff; border: 1px solid #d4a347; color: #6b521e; border-radius: 6px; padding: 4px 8px; font-size: 12px; font-weight: 600; cursor: pointer;">
                ${v}
            </button>
        `).join('');
    }

    document.getElementById('idPlantillaEdit').value = plantilla.Id_Plantilla;
    document.getElementById('textoPlantillaEdit').value = plantilla.Texto_Mensaje;
    
    const modal = document.getElementById('modalEditarPlantillaBot');
    if (modal) modal.classList.add('active');
};

const insertarVariablePlantilla = (variable) => {
    const textarea = document.getElementById('textoPlantillaEdit');
    if (!textarea) return;

    const inicio = textarea.selectionStart || 0;
    const fin = textarea.selectionEnd || 0;
    const textoActual = textarea.value;

    textarea.value = textoActual.substring(0, inicio) + variable + textoActual.substring(fin);
    textarea.focus();
    const nuevaPos = inicio + variable.length;
    textarea.setSelectionRange(nuevaPos, nuevaPos);
};

const cerrarModalPlantillaBot = () => {
    const modal = document.getElementById('modalEditarPlantillaBot');
    if (modal) modal.classList.remove('active');
};

document.addEventListener('click', (event) => {
    const modal = document.getElementById('modalEditarPlantillaBot');
    if (modal && event.target === modal) {
        cerrarModalPlantillaBot();
    }
});

const guardarPlantillaBot = async () => {
    const id = document.getElementById('idPlantillaEdit').value;
    const nuevoTexto = document.getElementById('textoPlantillaEdit').value.trim();

    if (!nuevoTexto) {
        mostrarNotificacion('El mensaje de la plantilla no puede quedar vacío.', 'warning');
        return;
    }
    
    try {
        const response = await fetch(`/api/bot/plantillas/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ texto: nuevoTexto })
        });
        
        if (response.ok) {
            mostrarNotificacion('¡Plantilla de WhatsApp actualizada con éxito!', 'success');
            cerrarModalPlantillaBot();
            cargarTablaPlantillasBot();
        } else {
            const err = await response.json().catch(() => ({}));
            mostrarNotificacion(err.error || 'Error al guardar la plantilla en el servidor.', 'error');
        }
    } catch (error) {
        console.error('Error de conexión:', error);
        mostrarNotificacion('Error de conexión con el servidor.', 'error');
    }
};


// ==========================================================================
// 12. MÓDULO DE ALERTAS Y RECORDATORIOS (Solo Administradoras)
// ==========================================================================
let estadoAlertasActivas = { total: 0, altas: 0, medias: 0, bajas: 0, alertas: [] };
let listaTodasAlertasCache = [];
let intervaloRefrescoAlertas = null;

function obtenerHeadersAlertas(conJson = false) {
    const headers = {};
    const token = obtenerTokenSesion();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (conJson) headers['Content-Type'] = 'application/json';
    return headers;
}

function escaparHtmlAlerta(texto) {
    return String(texto || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatearFechaCortaAlerta(fechaValor) {
    if (!fechaValor) return '';
    const d = new Date(fechaValor);
    if (isNaN(d.getTime())) return '';
    const hoy = new Date();
    const esHoy = d.getFullYear() === hoy.getFullYear() &&
        d.getMonth() === hoy.getMonth() &&
        d.getDate() === hoy.getDate();
    const horaStr = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
    if (esHoy) return `Hoy ${horaStr} hs`;
    const diaStr = d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' });
    return `${diaStr} ${horaStr} hs`;
}

function formatearFechaInputLocal(fechaValor) {
    const d = fechaValor ? new Date(fechaValor) : new Date();
    if (isNaN(d.getTime())) return '';
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

function inicializarSistemaAlertas() {
    if (obtenerRolSesion() === 'Empleada') return;
    cargarAlertasActivas();
    if (intervaloRefrescoAlertas) clearInterval(intervaloRefrescoAlertas);
    intervaloRefrescoAlertas = setInterval(() => {
        if (obtenerTokenSesion() && obtenerRolSesion() !== 'Empleada') {
            cargarAlertasActivas();
        }
    }, 120000); // cada 2 minutos
}

async function cargarAlertasActivas() {
    if (obtenerRolSesion() === 'Empleada') return;
    try {
        const res = await fetch('/api/alertas', { headers: obtenerHeadersAlertas() });
        if (!res.ok) return;
        const data = await res.json();
        estadoAlertasActivas = {
            total: Number(data.total || 0),
            altas: Number(data.altas || 0),
            medias: Number(data.medias || 0),
            bajas: Number(data.bajas || 0),
            alertas: Array.isArray(data.alertas) ? data.alertas : []
        };
        renderizarCampanaAlertas();
        renderizarAlertasEnResumenes();
    } catch (error) {
        console.error('Error cargando alertas activas:', error);
    }
}

function formatearEtiquetaRepeticion(repeticion, diasSemana, fechaValor) {
    if (!repeticion || repeticion === 'Ninguna') return '';
    if (repeticion === 'Diaria') return 'Todos los días';

    const nombresCortos = { 0: 'Dom', 1: 'Lun', 2: 'Mar', 3: 'Mié', 4: 'Jue', 5: 'Vie', 6: 'Sáb' };
    const nombresPl = { 0: 'domingos', 1: 'lunes', 2: 'martes', 3: 'miércoles', 4: 'jueves', 5: 'viernes', 6: 'sábados' };

    if (repeticion === 'Semanal') {
        const ordenVisual = [1, 2, 3, 4, 5, 6, 0];
        let dias = [];
        if (diasSemana) {
            dias = String(diasSemana).split(',').map(x => parseInt(x.trim(), 10)).filter(n => !isNaN(n) && n >= 0 && n <= 6);
        } else if (fechaValor) {
            const d = new Date(fechaValor);
            if (!isNaN(d.getTime())) dias = [d.getDay()];
        }
        dias = ordenVisual.filter(d => dias.includes(d));
        if (dias.length === 7) return 'Todos los días';
        if (dias.length === 1) return `Todos los ${nombresPl[dias[0]]}`;
        if (dias.length > 1) return `Cada ${dias.map(d => nombresCortos[d]).join(', ')}`;
        return 'Semanal';
    }

    if (repeticion === 'Mensual') {
        if (fechaValor) {
            const d = new Date(fechaValor);
            if (!isNaN(d.getTime())) return `Día ${d.getDate()} de cada mes`;
        }
        return 'Todos los meses';
    }

    return '';
}

function construirTarjetaAlertaHTML(alerta, contexto = 'dropdown') {
    const prioridad = alerta.prioridad || 'Media';
    const fechaTxt = formatearFechaCortaAlerta(alerta.fechaReferencia);
    let etiquetaOrigen = 'Recordatorio';
    if (alerta.subtipo === 'turno_impago') etiquetaOrigen = 'Sin cobrar';
    else if (alerta.subtipo === 'clienta') etiquetaOrigen = `Clienta: ${alerta.nombreClienta || ''}`;

    const etiquetaRep = alerta.subtipo === 'fecha'
        ? formatearEtiquetaRepeticion(alerta.repeticion, alerta.diasSemana, alerta.fechaReferencia)
        : '';

    const botonesHTML = [];
    if (alerta.subtipo === 'turno_impago' && alerta.turno) {
        botonesHTML.push(`
            <button type="button" class="alerta-btn-accion cobrar" onclick="abrirTurnoDesdeAlerta('${escaparHtmlAlerta(alerta.id)}')">
                Ver / Cobrar
            </button>
        `);
    } else if (alerta.idAlerta) {
        if (alerta.turno) {
            botonesHTML.push(`
                <button type="button" class="alerta-btn-accion cobrar" style="background: #17a2b8;" onclick="abrirTurnoDesdeAlerta('${escaparHtmlAlerta(alerta.id)}')">
                    Ver turno
                </button>
            `);
        }
        botonesHTML.push(`
            <button type="button" class="alerta-btn-accion resolver" onclick="resolverAlertaManual(${alerta.idAlerta})">
                Resolver
            </button>
        `);
    }

    return `
        <div class="alerta-card-item prioridad-${escaparHtmlAlerta(prioridad)}">
            <div style="min-width: 0; flex: 1;">
                <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 4px;">
                    <span class="alerta-badge-prioridad ${escaparHtmlAlerta(prioridad)}">${escaparHtmlAlerta(prioridad)}</span>
                    <span class="alerta-badge-origen">${escaparHtmlAlerta(etiquetaOrigen)}</span>
                    ${etiquetaRep ? `<span class="alerta-badge-repeticion">${escaparHtmlAlerta(etiquetaRep)}</span>` : ''}
                    ${fechaTxt ? `<span style="font-size: 11px; color: #888;">${escaparHtmlAlerta(fechaTxt)}</span>` : ''}
                </div>
                <div style="font-size: ${contexto === 'resumenes' ? '14px' : '13px'}; font-weight: 600; color: #2c2c2c; line-height: 1.35;">
                    ${escaparHtmlAlerta(alerta.titulo)}
                </div>
                ${alerta.descripcion ? `<div style="font-size: 12px; color: #666; margin-top: 3px; line-height: 1.35;">${escaparHtmlAlerta(alerta.descripcion)}</div>` : ''}
            </div>
            <div style="display: flex; flex-direction: column; gap: 5px; align-items: flex-end; flex-shrink: 0;">
                ${botonesHTML.join('')}
            </div>
        </div>
    `;
}

function renderizarCampanaAlertas() {
    const btnCampana = document.getElementById('btnCampanaAlertas');
    const badge = document.getElementById('badgeCampanaAlertas');
    const resumenHeader = document.getElementById('resumenContadoresDropdown');
    const listaDropdown = document.getElementById('listaDropdownAlertas');

    const { total, altas, medias, bajas, alertas } = estadoAlertasActivas;

    if (badge) {
        badge.textContent = total > 99 ? '99+' : String(total);
        badge.classList.toggle('visible', total > 0);
        badge.classList.toggle('alta', altas > 0);
    }

    if (btnCampana) {
        btnCampana.classList.toggle('tiene-altas', altas > 0);
    }

    if (resumenHeader) {
        if (total === 0) {
            resumenHeader.textContent = 'Todo al día, sin pendientes';
        } else {
            const partes = [];
            if (altas > 0) partes.push(`${altas} alta${altas > 1 ? 's' : ''}`);
            if (medias > 0) partes.push(`${medias} media${medias > 1 ? 's' : ''}`);
            if (bajas > 0) partes.push(`${bajas} baja${bajas > 1 ? 's' : ''}`);
            resumenHeader.textContent = partes.join(' · ');
        }
    }

    if (listaDropdown) {
        if (alertas.length === 0) {
            listaDropdown.innerHTML = `
                <div style="text-align: center; padding: 24px 12px; color: #888; font-size: 13px;">
                    No hay alertas pendientes en este momento.
                </div>
            `;
        } else {
            listaDropdown.innerHTML = alertas.map(a => construirTarjetaAlertaHTML(a, 'dropdown')).join('');
        }
    }
}

function renderizarAlertasEnResumenes() {
    const contenedor = document.getElementById('listaAlertasResumenes');
    const subtitulo = document.getElementById('subtituloAlertasResumenes');
    if (!contenedor) return;

    const { total, altas, medias, bajas, alertas } = estadoAlertasActivas;

    if (subtitulo) {
        if (total === 0) {
            subtitulo.textContent = 'Todo al día: sin turnos impagos ni recordatorios pendientes';
        } else {
            const partes = [];
            if (altas > 0) partes.push(`${altas} alta${altas > 1 ? 's' : ''}`);
            if (medias > 0) partes.push(`${medias} media${medias > 1 ? 's' : ''}`);
            if (bajas > 0) partes.push(`${bajas} baja${bajas > 1 ? 's' : ''}`);
            subtitulo.textContent = `${total} pendiente${total > 1 ? 's' : ''} (${partes.join(' · ')})`;
        }
    }

    if (alertas.length === 0) {
        contenedor.innerHTML = `
            <div style="text-align: center; padding: 22px 12px; color: #777; font-size: 13.5px; background: #fafafa; border-radius: 8px; border: 1px dashed #e2e2e2;">
                No hay alertas activas ni turnos sin cobrar en los últimos 7 días.
            </div>
        `;
        return;
    }

    contenedor.innerHTML = alertas.map(a => construirTarjetaAlertaHTML(a, 'resumenes')).join('');
}

function toggleDropdownAlertas(event) {
    if (event) event.stopPropagation();
    const dropdown = document.getElementById('dropdownAlertas');
    if (!dropdown) return;
    const abrir = !dropdown.classList.contains('abierto');
    dropdown.classList.toggle('abierto', abrir);
    if (abrir) {
        cargarAlertasActivas();
    }
}

function cerrarDropdownAlertas() {
    const dropdown = document.getElementById('dropdownAlertas');
    if (dropdown) dropdown.classList.remove('abierto');
}

document.addEventListener('click', (event) => {
    const wrapper = document.getElementById('contenedorCampanaAlertas');
    if (wrapper && !wrapper.contains(event.target)) {
        cerrarDropdownAlertas();
    }
    const modalAlerta = document.getElementById('modalNuevaAlerta');
    if (modalAlerta && event.target === modalAlerta) {
        cerrarModalNuevaAlerta();
    }
});

function abrirTurnoDesdeAlerta(idCompuesto) {
    cerrarDropdownAlertas();
    const alerta = (estadoAlertasActivas.alertas || []).find(a => a.id === idCompuesto);
    if (!alerta || !alerta.turno) return;
    const t = alerta.turno;
    abrirModalDetalleTurno(
        t.Id_Turno,
        t.Nombre_Clienta,
        t.Nombre_Servicio,
        t.Precio_Base,
        t.Estado,
        t.Color,
        t.Sena_Monto,
        t.Comentario_Admin,
        t.Nombre_Area,
        t.Nombre_Empleada,
        t.Id_Clienta
    );
}

function irAAlertasEnResumenes() {
    cerrarDropdownAlertas();
    const menuResumenes = document.querySelector('.menu-item[data-link="/resumenes"]');
    if (menuResumenes) menuResumenes.click();
    setTimeout(() => {
        const panel = document.getElementById('panelAlertasResumenes');
        if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 180);
}

function irAConfigAlertas() {
    cerrarDropdownAlertas();
    const menuConfig = document.querySelector('.menu-item[data-link="/configuracion"]');
    if (menuConfig) menuConfig.click();
    setTimeout(() => {
        if (typeof cambiarVistaConfig === 'function') cambiarVistaConfig('alertas');
    }, 100);
}

// --- Modal: Crear / Editar Alerta + Combobox Clienta + Repetición ---
let diasSemanaAlertaSeleccionados = [];
let comboboxClientaAlertaInicializado = false;

function inicializarComboboxClientaAlerta() {
    if (comboboxClientaAlertaInicializado) return;
    const inputBuscar = document.getElementById('inputBuscarClientaAlerta');
    const inputOculto = document.getElementById('selectClientaAlerta');
    const dropdown = document.getElementById('dropdownClientasAlerta');
    const btnLimpiar = document.getElementById('btnLimpiarClientaAlerta');
    if (!inputBuscar || !inputOculto || !dropdown) return;

    comboboxClientaAlertaInicializado = true;
    let indiceResaltado = -1;
    let itemsFiltrados = [];

    function obtenerIniciales(nombre, apellido) {
        const n = (nombre || '').trim().charAt(0).toUpperCase();
        const a = (apellido || '').trim().charAt(0).toUpperCase();
        return (n + a) || 'C';
    }

    function resaltar(texto, q) {
        if (!q) return escaparHtmlAlerta(texto);
        const seguro = escaparHtmlAlerta(texto);
        const regex = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
        return seguro.replace(regex, '<mark style="background: #fef08a; color: inherit; padding: 0 1px; border-radius: 2px;">$1</mark>');
    }

    function seleccionar(c) {
        const nombreCompleto = `${c.Nombre || ''} ${c.Apellido || ''}`.trim();
        inputBuscar.value = nombreCompleto;
        inputOculto.value = c.Id_Clienta;
        dropdown.style.display = 'none';
        indiceResaltado = -1;
        if (btnLimpiar) btnLimpiar.style.display = 'flex';
    }

    function actualizarResaltado() {
        const itemsDOM = dropdown.querySelectorAll('.item-dropdown-clienta');
        itemsDOM.forEach((el, idx) => {
            if (idx === indiceResaltado) {
                el.classList.add('highlighted');
                el.scrollIntoView({ block: 'nearest' });
            } else {
                el.classList.remove('highlighted');
            }
        });
    }

    function renderizar(filtro = '') {
        const query = (filtro || '').trim().toLowerCase();
        dropdown.innerHTML = '';
        indiceResaltado = -1;

        if (!Array.isArray(listaGlobalClientas) || listaGlobalClientas.length === 0) {
            dropdown.innerHTML = `<div style="padding: 16px; text-align: center; color: #888; font-size: 13px;">No hay clientas cargadas aún.</div>`;
            dropdown.style.display = 'block';
            return;
        }

        itemsFiltrados = query
            ? listaGlobalClientas.filter(c => {
                const nom = `${c.Nombre || ''} ${c.Apellido || ''}`.toLowerCase();
                const tel = (c.Telefono || '').toLowerCase();
                return nom.includes(query) || tel.includes(query);
            })
            : [...listaGlobalClientas];

        if (itemsFiltrados.length === 0) {
            dropdown.innerHTML = `<div style="padding: 16px; text-align: center; color: #64748b; font-size: 13px;">No encontramos clientas con "<strong>${escaparHtmlAlerta(filtro)}</strong>"</div>`;
            dropdown.style.display = 'block';
            return;
        }

        const idSel = inputOculto.value;
        itemsFiltrados.slice(0, 50).forEach((c, idx) => {
            const item = document.createElement('div');
            item.className = 'item-dropdown-clienta';
            item.dataset.index = idx;

            const esSel = idSel && String(c.Id_Clienta) === String(idSel);
            const nombreCompleto = `${c.Nombre || ''} ${c.Apellido || ''}`.trim();
            const iniciales = obtenerIniciales(c.Nombre, c.Apellido);
            const nombreHTML = resaltar(nombreCompleto, query);
            const telHTML = c.Telefono ? resaltar(c.Telefono, query) : '';

            item.innerHTML = `
                <div class="avatar-mini-clienta">${escaparHtmlAlerta(iniciales)}</div>
                <div class="info-dropdown-clienta">
                    <div class="nombre-dropdown-clienta">${nombreHTML}</div>
                    ${telHTML ? `<div class="tel-dropdown-clienta">${telHTML}</div>` : ''}
                </div>
                ${esSel ? '<span style="color: var(--mostaza); font-weight: bold; font-size: 14px;">✓</span>' : ''}
            `;

            item.addEventListener('mousedown', (e) => {
                e.preventDefault();
                seleccionar(c);
            });
            item.addEventListener('mouseenter', () => {
                indiceResaltado = idx;
                actualizarResaltado();
            });
            dropdown.appendChild(item);
        });

        dropdown.style.display = 'block';
    }

    inputBuscar.addEventListener('focus', () => renderizar(inputBuscar.value));
    inputBuscar.addEventListener('input', () => {
        inputOculto.value = '';
        if (btnLimpiar) btnLimpiar.style.display = inputBuscar.value ? 'flex' : 'none';
        renderizar(inputBuscar.value);
    });

    inputBuscar.addEventListener('keydown', (e) => {
        if (dropdown.style.display !== 'block') return;
        const maxIdx = Math.min(itemsFiltrados.length, 50) - 1;
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            indiceResaltado = indiceResaltado < maxIdx ? indiceResaltado + 1 : 0;
            actualizarResaltado();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            indiceResaltado = indiceResaltado > 0 ? indiceResaltado - 1 : maxIdx;
            actualizarResaltado();
        } else if (e.key === 'Enter') {
            if (indiceResaltado >= 0 && itemsFiltrados[indiceResaltado]) {
                e.preventDefault();
                seleccionar(itemsFiltrados[indiceResaltado]);
            }
        } else if (e.key === 'Escape') {
            dropdown.style.display = 'none';
        }
    });

    if (btnLimpiar) {
        btnLimpiar.addEventListener('click', () => {
            limpiarClientaAlerta();
            inputBuscar.focus();
            renderizar('');
        });
    }

    document.addEventListener('click', (e) => {
        const contenedor = inputBuscar.closest('.combobox-clienta-container');
        if (contenedor && !contenedor.contains(e.target)) {
            dropdown.style.display = 'none';
        }
    });
}

function limpiarClientaAlerta() {
    const inputBuscar = document.getElementById('inputBuscarClientaAlerta');
    const inputOculto = document.getElementById('selectClientaAlerta');
    const btnLimpiar = document.getElementById('btnLimpiarClientaAlerta');
    const dropdown = document.getElementById('dropdownClientasAlerta');
    if (inputBuscar) inputBuscar.value = '';
    if (inputOculto) inputOculto.value = '';
    if (btnLimpiar) btnLimpiar.style.display = 'none';
    if (dropdown) dropdown.style.display = 'none';
}

function establecerClientaEnModalAlerta(idClienta) {
    limpiarClientaAlerta();
    if (!idClienta) return;
    const clienta = (listaGlobalClientas || []).find(c => String(c.Id_Clienta) === String(idClienta));
    const inputBuscar = document.getElementById('inputBuscarClientaAlerta');
    const inputOculto = document.getElementById('selectClientaAlerta');
    const btnLimpiar = document.getElementById('btnLimpiarClientaAlerta');
    if (inputOculto) inputOculto.value = idClienta;
    if (inputBuscar && clienta) {
        inputBuscar.value = `${clienta.Nombre || ''} ${clienta.Apellido || ''}`.trim();
    }
    if (btnLimpiar && clienta) btnLimpiar.style.display = 'flex';
}

function seleccionarTipoAlerta(tipo) {
    const tipoFinal = tipo === 'Fecha' ? 'Fecha' : 'Clienta';
    const inputTipo = document.getElementById('tipoAlertaSeleccionado');
    if (inputTipo) inputTipo.value = tipoFinal;

    const pillClienta = document.getElementById('pillAlertaClienta');
    const pillFecha = document.getElementById('pillAlertaFecha');
    const grupoClienta = document.getElementById('grupoAlertaClienta');
    const grupoFecha = document.getElementById('grupoAlertaFecha');
    const formCampos = document.getElementById('formCamposAlerta');
    const inputTitulo = document.getElementById('tituloAlertaInput');

    if (pillClienta) pillClienta.classList.toggle('activo', tipoFinal === 'Clienta');
    if (pillFecha) pillFecha.classList.toggle('activo', tipoFinal === 'Fecha');
    if (grupoClienta) grupoClienta.style.display = tipoFinal === 'Clienta' ? 'block' : 'none';
    if (grupoFecha) grupoFecha.style.display = tipoFinal === 'Fecha' ? 'block' : 'none';
    if (formCampos) {
        formCampos.classList.toggle('modo-clienta', tipoFinal === 'Clienta');
        formCampos.classList.toggle('modo-fecha', tipoFinal === 'Fecha');
    }
    if (inputTitulo) {
        inputTitulo.placeholder = tipoFinal === 'Clienta'
            ? 'Ej. Le quedan $3.000 a favor'
            : 'Ej. Pagar alquiler del local';
    }
    if (tipoFinal === 'Fecha') {
        actualizarResumenRepeticionAlerta();
    }
}

function renderizarBotonesDiasSemanaAlerta() {
    document.querySelectorAll('#contenedorDiasSemanaAlerta .btn-dia-semana').forEach(btn => {
        const dia = parseInt(btn.dataset.dia, 10);
        btn.classList.toggle('activo', diasSemanaAlertaSeleccionados.includes(dia));
    });
}

function toggleDiaSemanaAlerta(dia) {
    const idx = diasSemanaAlertaSeleccionados.indexOf(dia);
    if (idx >= 0) {
        // Evitar dejar 0 días seleccionados
        if (diasSemanaAlertaSeleccionados.length === 1) return;
        diasSemanaAlertaSeleccionados.splice(idx, 1);
    } else {
        diasSemanaAlertaSeleccionados.push(dia);
    }
    renderizarBotonesDiasSemanaAlerta();
    actualizarResumenRepeticionAlerta();
}

function alCambiarFechaAlerta() {
    const rep = document.getElementById('repeticionAlertaSelect')?.value || 'Ninguna';
    if (rep === 'Semanal' && diasSemanaAlertaSeleccionados.length <= 1) {
        const fechaVal = document.getElementById('fechaDisparoAlertaInput')?.value;
        if (fechaVal) {
            const d = new Date(fechaVal);
            if (!isNaN(d.getTime())) {
                diasSemanaAlertaSeleccionados = [d.getDay()];
                renderizarBotonesDiasSemanaAlerta();
            }
        }
    }
    actualizarResumenRepeticionAlerta();
}

function cambiarRepeticionAlerta() {
    const rep = document.getElementById('repeticionAlertaSelect')?.value || 'Ninguna';
    const contenedorDias = document.getElementById('contenedorDiasSemanaAlerta');
    if (contenedorDias) {
        contenedorDias.style.display = rep === 'Semanal' ? 'block' : 'none';
    }
    if (rep === 'Semanal' && diasSemanaAlertaSeleccionados.length === 0) {
        const fechaVal = document.getElementById('fechaDisparoAlertaInput')?.value;
        const d = fechaVal ? new Date(fechaVal) : new Date();
        diasSemanaAlertaSeleccionados = [!isNaN(d.getTime()) ? d.getDay() : new Date().getDay()];
    }
    renderizarBotonesDiasSemanaAlerta();
    actualizarResumenRepeticionAlerta();
}

function actualizarResumenRepeticionAlerta() {
    const resumenEl = document.getElementById('resumenRepeticionAlerta');
    if (!resumenEl) return;

    const rep = document.getElementById('repeticionAlertaSelect')?.value || 'Ninguna';
    if (rep === 'Ninguna') {
        resumenEl.style.display = 'none';
        resumenEl.textContent = '';
        return;
    }

    const fechaVal = document.getElementById('fechaDisparoAlertaInput')?.value;
    const d = fechaVal ? new Date(fechaVal) : new Date();
    const horaTxt = !isNaN(d.getTime())
        ? d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })
        : '09:00';

    const diasStr = rep === 'Semanal' ? diasSemanaAlertaSeleccionados.join(',') : null;
    const etiqueta = formatearEtiquetaRepeticion(rep, diasStr, fechaVal);
    resumenEl.textContent = `Se repetirá: ${etiqueta.toLowerCase()} a las ${horaTxt} hs (al resolverla se programa la siguiente).`;
    resumenEl.style.display = 'block';
}

function abrirModalNuevaAlerta(opciones = {}) {
    cerrarDropdownAlertas();
    inicializarComboboxClientaAlerta();

    const modal = document.getElementById('modalNuevaAlerta');
    if (!modal) return;

    const esEdicion = Boolean(opciones.idAlerta);
    document.getElementById('tituloModalAlerta').textContent = esEdicion ? 'Editar Alerta' : 'Nueva Alerta';
    document.getElementById('btnGuardarAlerta').textContent = esEdicion ? 'Guardar Cambios' : 'Guardar Alerta';
    document.getElementById('idAlertaEditOculto').value = opciones.idAlerta || '';

    establecerClientaEnModalAlerta(opciones.idClienta || '');

    const fechaInicial = formatearFechaInputLocal(opciones.fechaDisparo || new Date());
    document.getElementById('fechaDisparoAlertaInput').value = fechaInicial;

    const repInicial = opciones.repeticion || 'Ninguna';
    document.getElementById('repeticionAlertaSelect').value = repInicial;

    if (opciones.diasSemana) {
        diasSemanaAlertaSeleccionados = String(opciones.diasSemana)
            .split(',')
            .map(x => parseInt(x.trim(), 10))
            .filter(n => !isNaN(n) && n >= 0 && n <= 6);
    } else {
        const dInit = new Date(fechaInicial);
        diasSemanaAlertaSeleccionados = [!isNaN(dInit.getTime()) ? dInit.getDay() : new Date().getDay()];
    }

    document.getElementById('prioridadAlertaSelect').value = opciones.prioridad || 'Media';
    document.getElementById('tituloAlertaInput').value = opciones.titulo || '';
    document.getElementById('descripcionAlertaInput').value = opciones.descripcion || '';

    const tipoInicial = opciones.tipo || 'Clienta';
    seleccionarTipoAlerta(tipoInicial);
    cambiarRepeticionAlerta();

    modal.classList.add('active');
}

function cerrarModalNuevaAlerta() {
    const modal = document.getElementById('modalNuevaAlerta');
    if (modal) modal.classList.remove('active');
    const dropdown = document.getElementById('dropdownClientasAlerta');
    if (dropdown) dropdown.style.display = 'none';
}

function abrirModalAlertaDesdePerfil() {
    const idClienta = document.getElementById('idClientaPerfilOculto')?.value;
    abrirModalNuevaAlerta({ tipo: 'Clienta', idClienta: idClienta || '' });
}

function abrirModalAlertaDesdeTurno() {
    const idClienta = document.getElementById('idClientaCobroOculto')?.value;
    abrirModalNuevaAlerta({ tipo: 'Clienta', idClienta: idClienta || '' });
}

async function guardarAlertaManual() {
    const idEdit = document.getElementById('idAlertaEditOculto')?.value;
    const tipo = document.getElementById('tipoAlertaSeleccionado')?.value || 'Clienta';
    const idClienta = document.getElementById('selectClientaAlerta')?.value || '';
    const fechaDisparo = document.getElementById('fechaDisparoAlertaInput')?.value || '';
    const repeticion = tipo === 'Fecha'
        ? (document.getElementById('repeticionAlertaSelect')?.value || 'Ninguna')
        : 'Ninguna';
    const diasSemana = (tipo === 'Fecha' && repeticion === 'Semanal')
        ? diasSemanaAlertaSeleccionados.join(',')
        : null;
    const prioridad = document.getElementById('prioridadAlertaSelect')?.value || 'Media';
    const titulo = document.getElementById('tituloAlertaInput')?.value.trim() || '';
    const descripcion = document.getElementById('descripcionAlertaInput')?.value.trim() || '';

    if (!titulo) {
        mostrarNotificacion('Escribí un título o mensaje para la alerta.', 'warning');
        return;
    }
    if (tipo === 'Clienta' && !idClienta) {
        mostrarNotificacion('Seleccioná una clienta de la lista para asociar esta alerta.', 'warning');
        return;
    }

    const btn = document.getElementById('btnGuardarAlerta');
    if (btn) btn.disabled = true;

    try {
        const url = idEdit ? `/api/alertas/${idEdit}` : '/api/alertas';
        const method = idEdit ? 'PUT' : 'POST';

        const res = await fetch(url, {
            method,
            headers: obtenerHeadersAlertas(true),
            body: JSON.stringify({
                Tipo: tipo,
                Id_Clienta: tipo === 'Clienta' ? parseInt(idClienta, 10) : null,
                Titulo: titulo,
                Descripcion: descripcion,
                Prioridad: prioridad,
                Fecha_Disparo: tipo === 'Fecha' ? fechaDisparo : null,
                Repeticion: repeticion,
                Dias_Semana: diasSemana
            })
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            mostrarNotificacion(data.error || 'No se pudo guardar la alerta.', 'error');
            return;
        }

        mostrarNotificacion(idEdit ? 'Alerta actualizada.' : 'Alerta creada con éxito.', 'success');
        cerrarModalNuevaAlerta();
        await refrescarTodasLasVistasAlertas(tipo === 'Clienta' ? idClienta : null);
    } catch (error) {
        console.error('Error guardando alerta:', error);
        mostrarNotificacion('Error de conexión al guardar la alerta.', 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

async function resolverAlertaManual(idAlerta) {
    try {
        const res = await fetch(`/api/alertas/${idAlerta}/resolver`, {
            method: 'PUT',
            headers: obtenerHeadersAlertas(true),
            body: JSON.stringify({})
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            mostrarNotificacion(data.error || 'No se pudo resolver la alerta.', 'error');
            return;
        }
        mostrarNotificacion(data.message || 'Alerta marcada como resuelta.', 'success');
        await refrescarTodasLasVistasAlertas();
    } catch (error) {
        console.error('Error resolviendo alerta:', error);
        mostrarNotificacion('Error de conexión al resolver la alerta.', 'error');
    }
}

async function reactivarAlertaManual(idAlerta) {
    try {
        const res = await fetch(`/api/alertas/${idAlerta}/reactivar`, {
            method: 'PUT',
            headers: obtenerHeadersAlertas()
        });
        if (!res.ok) {
            mostrarNotificacion('No se pudo reactivar la alerta.', 'error');
            return;
        }
        mostrarNotificacion('Alerta reactivada.', 'success');
        await refrescarTodasLasVistasAlertas();
    } catch (error) {
        console.error('Error reactivando alerta:', error);
    }
}

async function eliminarAlertaManual(idAlerta) {
    const confirma = await pedirConfirmacion('¿Deseás eliminar esta alerta definitivamente?');
    if (!confirma) return;

    try {
        const res = await fetch(`/api/alertas/${idAlerta}`, {
            method: 'DELETE',
            headers: obtenerHeadersAlertas()
        });
        if (!res.ok) {
            mostrarNotificacion('No se pudo eliminar la alerta.', 'error');
            return;
        }
        mostrarNotificacion('Alerta eliminada.', 'success');
        await refrescarTodasLasVistasAlertas();
    } catch (error) {
        console.error('Error eliminando alerta:', error);
    }
}

async function refrescarTodasLasVistasAlertas(idClientaModificada = null) {
    await cargarAlertasActivas();

    const vistaConfig = document.getElementById('vistaConfigAlertas');
    if (vistaConfig && vistaConfig.style.display !== 'none') {
        await cargarTablaConfigAlertas();
    }

    const modalPerfil = document.getElementById('modalPerfilClienta');
    const idPerfil = document.getElementById('idClientaPerfilOculto')?.value;
    if (modalPerfil && modalPerfil.classList.contains('active') && idPerfil) {
        await cargarAlertasEnPerfilClienta(idPerfil);
    }

    const modalDetalle = document.getElementById('modalDetalleTurno');
    const idTurnoDetalle = document.getElementById('idTurnoCobroOculto')?.value;
    const idClientaDetalle = document.getElementById('idClientaCobroOculto')?.value;
    if (modalDetalle && modalDetalle.classList.contains('active') && (idClientaDetalle || idTurnoDetalle)) {
        await cargarAlertasClientaEnDetalleTurno(idTurnoDetalle, idClientaDetalle);
    }

    const idClientaNuevoTurno = document.getElementById('selectClientaTurno')?.value;
    if (idClientaNuevoTurno && (!idClientaModificada || String(idClientaModificada) === String(idClientaNuevoTurno))) {
        await cargarAlertasClientaEnNuevoTurno(idClientaNuevoTurno);
    }
}

// --- Configuración -> Pestaña Alertas ---
async function cargarTablaConfigAlertas() {
    const tbody = document.getElementById('tablaConfigAlertasBody');
    if (!tbody) return;

    const estado = document.getElementById('filtroEstadoConfigAlertas')?.value || 'activas';
    const tipo = document.getElementById('filtroTipoConfigAlertas')?.value || 'todos';

    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:20px; color:var(--texto-claro);">Cargando alertas...</td></tr>';

    try {
        const params = new URLSearchParams({ estado, tipo });
        const res = await fetch(`/api/alertas/todas?${params.toString()}`, {
            headers: obtenerHeadersAlertas()
        });
        if (!res.ok) throw new Error('Error al cargar alertas');
        const lista = await res.json();
        listaTodasAlertasCache = Array.isArray(lista) ? lista : [];

        if (listaTodasAlertasCache.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:24px; color:#888;">No hay alertas registradas para este filtro.</td></tr>';
            return;
        }

        tbody.innerHTML = listaTodasAlertasCache.map(a => {
            const etiquetaRep = a.Tipo === 'Fecha'
                ? formatearEtiquetaRepeticion(a.Repeticion, a.Dias_Semana, a.Fecha_Disparo)
                : '';

            const destinoHTML = a.Tipo === 'Clienta'
                ? `<div style="font-weight: 600; color: #333;">${escaparHtmlAlerta(a.Nombre_Clienta || 'Clienta')}</div><div style="font-size: 11.5px; color: #777;">Próximo turno</div>`
                : `<div style="font-weight: 600; color: #333;">Por Fecha</div>
                   <div style="font-size: 11.5px; color: #777;">${escaparHtmlAlerta(formatearFechaCortaAlerta(a.Fecha_Disparo || a.Fecha_Creacion))}</div>
                   ${etiquetaRep ? `<div style="margin-top: 3px;"><span class="alerta-badge-repeticion">${escaparHtmlAlerta(etiquetaRep)}</span></div>` : ''}`;

            const colorEstado = a.Estado === 'Resuelta'
                ? 'background: #e9ecef; color: #555;'
                : (a.Situacion === 'Programada' ? 'background: #e0f2fe; color: #075985;' : 'background: #fef3c7; color: #92400e;');

            return `
                <tr style="border-bottom: 1px solid #f0f0f0;">
                    <td style="padding: 12px 14px;">
                        <span class="alerta-badge-prioridad ${escaparHtmlAlerta(a.Prioridad)}">${escaparHtmlAlerta(a.Prioridad)}</span>
                    </td>
                    <td style="padding: 12px 14px;">${destinoHTML}</td>
                    <td style="padding: 12px 14px;">
                        <div style="font-weight: 600; color: #2c2c2c;">${escaparHtmlAlerta(a.Titulo)}</div>
                        ${a.Descripcion ? `<div style="font-size: 12px; color: #666; margin-top: 2px;">${escaparHtmlAlerta(a.Descripcion)}</div>` : ''}
                    </td>
                    <td style="padding: 12px 14px;">
                        <span style="display: inline-block; padding: 3px 9px; border-radius: 999px; font-size: 11.5px; font-weight: 600; ${colorEstado}">
                            ${escaparHtmlAlerta(a.Situacion || a.Estado)}
                        </span>
                    </td>
                    <td style="padding: 12px 14px; text-align: center; white-space: nowrap;">
                        ${a.Estado === 'Activa'
                            ? `<button type="button" onclick="resolverAlertaManual(${a.Id_Alerta})" style="background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0; padding: 5px 9px; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer; margin-right: 4px;">Resolver</button>`
                            : `<button type="button" onclick="reactivarAlertaManual(${a.Id_Alerta})" style="background: #f8f9fa; color: #444; border: 1px solid #ccc; padding: 5px 9px; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer; margin-right: 4px;">Reactivar</button>`
                        }
                        <button type="button" onclick="editarAlertaDesdeTabla(${a.Id_Alerta})" style="background: #f0f8ff; color: #17a2b8; border: 1px solid #b8daff; padding: 5px 9px; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer; margin-right: 4px;">Editar</button>
                        <button type="button" onclick="eliminarAlertaManual(${a.Id_Alerta})" style="background: #fff5f5; color: #dc3545; border: 1px solid #f5c6cb; padding: 5px 9px; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer;">Eliminar</button>
                    </td>
                </tr>
            `;
        }).join('');
    } catch (error) {
        console.error('Error cargando tabla de alertas:', error);
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:20px; color:#dc3545;">Error al cargar alertas.</td></tr>';
    }
}

function editarAlertaDesdeTabla(idAlerta) {
    const a = listaTodasAlertasCache.find(x => Number(x.Id_Alerta) === Number(idAlerta));
    if (!a) return;
    abrirModalNuevaAlerta({
        idAlerta: a.Id_Alerta,
        tipo: a.Tipo,
        idClienta: a.Id_Clienta,
        titulo: a.Titulo,
        descripcion: a.Descripcion || '',
        prioridad: a.Prioridad || 'Media',
        fechaDisparo: a.Fecha_Disparo,
        repeticion: a.Repeticion || 'Ninguna',
        diasSemana: a.Dias_Semana || ''
    });
}

// --- Alertas contextuales de Clienta (Nuevo Turno, Detalle/Cobro, Perfil) ---
function limpiarBannerAlertasNuevoTurno() {
    const banner = document.getElementById('bannerAlertasNuevoTurno');
    if (banner) {
        banner.style.display = 'none';
        banner.innerHTML = '';
    }
}

async function cargarAlertasClientaEnNuevoTurno(idClienta) {
    if (obtenerRolSesion() === 'Empleada' || !idClienta) {
        limpiarBannerAlertasNuevoTurno();
        return;
    }
    const banner = document.getElementById('bannerAlertasNuevoTurno');
    if (!banner) return;

    try {
        const res = await fetch(`/api/clientas/${idClienta}/alertas`, { headers: obtenerHeadersAlertas() });
        if (!res.ok) return;
        const alertas = await res.json();
        if (!Array.isArray(alertas) || alertas.length === 0) {
            limpiarBannerAlertasNuevoTurno();
            return;
        }
        const tieneAlta = alertas.some(a => a.Prioridad === 'Alta');
        banner.className = `banner-alertas-clienta${tieneAlta ? ' tiene-alta' : ''}`;
        banner.innerHTML = `
            <div style="font-size: 12px; font-weight: 700; color: ${tieneAlta ? '#b91c1c' : '#856404'}; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.3px;">
                Avisos activos para esta clienta (${alertas.length})
            </div>
            ${alertas.map(a => `
                <div style="font-size: 13px; color: #2c2c2c; margin-bottom: 4px; display: flex; align-items: baseline; gap: 6px;">
                    <span class="alerta-badge-prioridad ${escaparHtmlAlerta(a.Prioridad)}">${escaparHtmlAlerta(a.Prioridad)}</span>
                    <span><strong>${escaparHtmlAlerta(a.Titulo)}</strong>${a.Descripcion ? ` — ${escaparHtmlAlerta(a.Descripcion)}` : ''}</span>
                </div>
            `).join('')}
        `;
        banner.style.display = 'block';
    } catch (error) {
        console.error('Error cargando alertas de clienta en nuevo turno:', error);
    }
}

async function cargarAlertasClientaEnDetalleTurno(idTurno, idClienta) {
    const banner = document.getElementById('bannerAlertasDetalleTurno');
    if (!banner) return;
    banner.style.display = 'none';
    banner.innerHTML = '';

    if (obtenerRolSesion() === 'Empleada') return;

    try {
        let idFinal = idClienta;
        if (!idFinal && idTurno) {
            const resTurno = await fetch(`/api/turnos/${idTurno}`);
            if (resTurno.ok) {
                const datosTurno = await resTurno.json();
                idFinal = datosTurno.Id_Clienta;
                const inputId = document.getElementById('idClientaCobroOculto');
                if (inputId && idFinal) inputId.value = idFinal;
            }
        }
        if (!idFinal) return;

        const res = await fetch(`/api/clientas/${idFinal}/alertas`, { headers: obtenerHeadersAlertas() });
        if (!res.ok) return;
        const alertas = await res.json();
        if (!Array.isArray(alertas) || alertas.length === 0) return;

        const tieneAlta = alertas.some(a => a.Prioridad === 'Alta');
        banner.className = `banner-alertas-clienta${tieneAlta ? ' tiene-alta' : ''}`;
        banner.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; gap: 8px; flex-wrap: wrap;">
                <span style="font-size: 12.5px; font-weight: 700; color: ${tieneAlta ? '#b91c1c' : '#856404'}; text-transform: uppercase; letter-spacing: 0.3px;">
                    Alertas activas de esta clienta (${alertas.length})
                </span>
            </div>
            <div style="display: flex; flex-direction: column; gap: 7px;">
                ${alertas.map(a => `
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; background: rgba(255,255,255,0.8); padding: 8px 10px; border-radius: 7px; border: 1px solid rgba(0,0,0,0.06);">
                        <div style="font-size: 13px; color: #2c2c2c;">
                            <span class="alerta-badge-prioridad ${escaparHtmlAlerta(a.Prioridad)}" style="margin-right: 5px;">${escaparHtmlAlerta(a.Prioridad)}</span>
                            <strong>${escaparHtmlAlerta(a.Titulo)}</strong>
                            ${a.Descripcion ? `<div style="font-size: 12px; color: #555; margin-top: 2px;">${escaparHtmlAlerta(a.Descripcion)}</div>` : ''}
                        </div>
                        <button type="button" class="alerta-btn-accion resolver" onclick="resolverAlertaManual(${a.Id_Alerta})">
                            Marcar resuelta
                        </button>
                    </div>
                `).join('')}
            </div>
        `;
        banner.style.display = 'block';
    } catch (error) {
        console.error('Error cargando alertas de clienta en detalle del turno:', error);
    }
}

async function cargarAlertasEnPerfilClienta(idClienta) {
    const seccion = document.getElementById('seccionAlertasPerfilClienta');
    const lista = document.getElementById('listaAlertasPerfilClienta');
    if (!seccion || !lista) return;

    if (obtenerRolSesion() === 'Empleada') {
        seccion.style.display = 'none';
        return;
    }
    seccion.style.display = 'block';
    lista.innerHTML = '<span style="font-size: 12.5px; color: #888;">Consultando alertas...</span>';

    try {
        const res = await fetch(`/api/clientas/${idClienta}/alertas`, { headers: obtenerHeadersAlertas() });
        if (!res.ok) throw new Error('Error consultando alertas');
        const alertas = await res.json();

        if (!Array.isArray(alertas) || alertas.length === 0) {
            lista.innerHTML = '<span style="font-size: 12.5px; color: #888;">Sin alertas pendientes para el próximo turno de esta clienta.</span>';
            return;
        }

        lista.innerHTML = alertas.map(a => `
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; background: #fff; padding: 8px 10px; border-radius: 8px; border: 1px solid #ececec;">
                <div style="font-size: 13px; color: #2c2c2c;">
                    <span class="alerta-badge-prioridad ${escaparHtmlAlerta(a.Prioridad)}" style="margin-right: 5px;">${escaparHtmlAlerta(a.Prioridad)}</span>
                    <strong>${escaparHtmlAlerta(a.Titulo)}</strong>
                    ${a.Descripcion ? `<div style="font-size: 12px; color: #666; margin-top: 2px;">${escaparHtmlAlerta(a.Descripcion)}</div>` : ''}
                </div>
                <button type="button" class="alerta-btn-accion resolver" onclick="resolverAlertaManual(${a.Id_Alerta})">Resolver</button>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error cargando alertas en perfil de clienta:', error);
        lista.innerHTML = '<span style="font-size: 12.5px; color: #dc3545;">No se pudieron cargar las alertas.</span>';
    }
}

// Limpiar banner si se presiona el botón de limpiar clienta en Nuevo Turno
document.addEventListener('DOMContentLoaded', () => {
    const btnLimpiar = document.getElementById('btnLimpiarClienta');
    if (btnLimpiar) {
        btnLimpiar.addEventListener('click', () => limpiarBannerAlertasNuevoTurno());
    }
});
