const STORAGE_KEYS = {
  OWNER: 'epc_carabobo_owner_v2',
  SESSION: 'epc_carabobo_creator_logged_in_v2',
  SESSION_ID: 'epc_carabobo_active_session_id_v2',
  DEVICE_ID: 'epc_carabobo_device_fingerprint_v2',
  REPORTS: 'epc_carabobo_reports_v2'
};

const DEFAULT_MASTER_KEY = 'EPC2026';

function formatDateDDMMYYYY(dateObj) {
  const dd = String(dateObj.getDate()).padStart(2, '0');
  const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
  const yyyy = dateObj.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function getCurrentWeekRangeLabel(refDate = new Date()) {
  const d = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  const dayOfWeek = d.getDay(); // 0 = Domingo, 1 = Lunes, ...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(d);
  monday.setDate(d.getDate() + diffToMonday);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return `${formatDateDDMMYYYY(monday)} AL ${formatDateDDMMYYYY(sunday)}`;
}

// ===================================================================
// CONTROL AUTOMÁTICO DE APERTURA Y CIERRE (EXCLUSIVO DEL FORMULARIO)
// Abre: Miércoles 11:59 p. m. (23:59) | Cierra: Domingo 11:59 p. m. (23:59)
// Prórroga especial activa: cierra el Lunes 30/11/2026 a las 11:59 p. m. (23:59)
// El panel de administrador (admin/index.html) permanece activo 24/7.
// ===================================================================
const FORM_OPEN_DAY = 3; // Miércoles (0=Dom, 1=Lun, 2=Mar, 3=Mié, 4=Jue, 5=Vie, 6=Sáb)
const FORM_CLOSE_DAY = 0; // Domingo
const SCHEDULE_CUTOFF_MINUTES = 23 * 60 + 59; // 23:59 = 1439 minutos

function getVenezuelaNow(refDate = new Date()) {
  try {
    const veStr = refDate.toLocaleString('en-US', { timeZone: 'America/Caracas' });
    const parsed = new Date(veStr);
    if (!isNaN(parsed.getTime())) return parsed;
  } catch (e) {}
  return refDate;
}

function isSpecialMondayExtensionActive(veNow) {
  // Prórroga puntual: Domingo 29/11/2026 y Lunes 30/11/2026 hasta las 23:58 (cierra a las 23:59)
  const y = veNow.getFullYear();
  const m = veNow.getMonth(); // 10 = Noviembre (0-indexed)
  const d = veNow.getDate();
  const mins = veNow.getHours() * 60 + veNow.getMinutes();

  if (y === 2026 && m === 10 && d === 29) {
    return true;
  }
  if (y === 2026 && m === 10 && d === 30) {
    return mins < SCHEDULE_CUTOFF_MINUTES;
  }
  return false;
}

function isFormOpenNow(refDate = new Date()) {
  const now = getVenezuelaNow(refDate);
  if (isSpecialMondayExtensionActive(now)) {
    return true;
  }

  const day = now.getDay();
  const mins = now.getHours() * 60 + now.getMinutes();

  if (day === FORM_OPEN_DAY) {
    return mins >= SCHEDULE_CUTOFF_MINUTES; // Miércoles desde las 23:59
  }
  if (day === 4 || day === 5 || day === 6) {
    return true; // Jueves, Viernes y Sábado abierto todo el día
  }
  if (day === FORM_CLOSE_DAY) {
    return mins < SCHEDULE_CUTOFF_MINUTES; // Domingo hasta las 23:58 (cierra a las 23:59)
  }
  return false; // Lunes y Martes cerrado
}

function applyFormScheduleState() {
  const formEl = document.getElementById('epc-report-form');
  const viewForm = document.getElementById('view-form');
  // Si no existe #epc-report-form (por ejemplo en admin/index.html), no aplica ningún bloqueo
  if (!formEl || !viewForm) return;

  const open = isFormOpenNow();
  const successBox = document.getElementById('submission-success-box');
  let closedBanner = document.getElementById('form-closed-schedule-banner');

  if (!open) {
    formEl.classList.add('hidden');
    if (successBox) successBox.classList.add('hidden');

    if (!closedBanner) {
      closedBanner = document.createElement('div');
      closedBanner.id = 'form-closed-schedule-banner';
      closedBanner.className = 'mt-6 bg-amber-50 border-2 border-amber-300 rounded-3xl p-6 sm:p-10 text-center space-y-4 fade-in';
      closedBanner.innerHTML = `
        <div class="w-14 h-14 rounded-2xl bg-amber-500 text-white mx-auto flex items-center justify-center shadow-md">
          <svg class="w-8 h-8" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h3 class="text-xl sm:text-2xl font-extrabold text-amber-950">Formulario de Carga Cerrado Temporalmente</h3>
        <p class="text-sm sm:text-base text-amber-900 max-w-xl mx-auto leading-relaxed">
          La recepción de reportes semanales se habilita automáticamente cada <strong>miércoles a las 11:59 p. m.</strong> y cierra los <strong>domingos a las 11:59 p. m.</strong> (hora de Venezuela).
        </p>
        <div class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-100 border border-amber-300 text-xs font-bold text-amber-900">
          <span>Apertura automática: Miércoles 11:59 p. m. • Cierre automático: Domingo 11:59 p. m.</span>
        </div>
      `;
      formEl.parentElement.appendChild(closedBanner);
    }
    closedBanner.classList.remove('hidden');
  } else {
    if (closedBanner) {
      closedBanner.classList.add('hidden');
    }
    if (!successBox || successBox.classList.contains('hidden')) {
      formEl.classList.remove('hidden');
    }
  }
}

function applyAutomaticWeekLabel() {
  const weekEl = document.getElementById('report-week');
  if (weekEl) {
    weekEl.value = getCurrentWeekRangeLabel();
  }
}


const FALLBACK_COMISIONES = [
  "ORGANIZACIÓN",
  "AGITACION,PROPAGANDA Y COMUNICACIÓN",
  "ASUNTOS INTERNACIONALES",
  "ASUNTOS PARLAMENTARIOS",
  "ECONOMIA PRODUCTIVA Y FINANZAS",
  "ESTRATEGIA Y CRECIMIENTO ELECTORAL",
  "FORMACION POLITICA INTEGRAL",
  "JUVENTUD",
  "MOVILIZACION DE CALLE",
  "MOV. SOCIALES, PODER POPULAR Y GPPSB",
  "SEGURIDAD Y DEFENSA",
  "JEFES DE UBCH",
  "CCBI",
  "CBBI"
];

function safeParseAsistencia(val) {
  if (typeof window.parseComisionAsistenciaNum === 'function') {
    return window.parseComisionAsistenciaNum(val);
  }
  if (val === 'X' || val === 'x') return 1;
  const n = parseInt(val, 10);
  return !isNaN(n) && n > 0 ? n : 0;
}

function safeCountAsistentes(comisiones) {
  if (typeof window.countComisionesAsistentes === 'function') {
    return window.countComisionesAsistentes(comisiones);
  }
  if (!Array.isArray(comisiones)) return 0;
  return comisiones.reduce((sum, c) => sum + safeParseAsistencia(c && c.asistio), 0);
}

function getSafeInitialComisiones() {
  if (typeof window.createInitialComisionesState === 'function') {
    const list = window.createInitialComisionesState();
    if (Array.isArray(list) && list.length > 0) return list;
  }
  const baseList = (typeof COMISIONES_OFICIALES !== 'undefined' && Array.isArray(COMISIONES_OFICIALES) && COMISIONES_OFICIALES.length > 0)
    ? COMISIONES_OFICIALES
    : FALLBACK_COMISIONES;
  return baseList.map(nombre => ({ nombre, asistio: 0, propuesta: '' }));
}

function getOrCreateLocalDeviceId() {
  try {
    let did = localStorage.getItem(STORAGE_KEYS.DEVICE_ID);
    if (!did) {
      did = 'DEV_' + Math.random().toString(36).slice(2, 10).toUpperCase() + '_' + Date.now().toString(36).toUpperCase();
      localStorage.setItem(STORAGE_KEYS.DEVICE_ID, did);
    }
    return did;
  } catch (e) {
    return 'DEV_TEMP_' + Math.random().toString(36).slice(2, 10).toUpperCase();
  }
}

function getDeviceLabel() {
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'Android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iPhone/iPad';
  if (/Windows/i.test(ua)) return 'Windows PC';
  if (/Mac/i.test(ua)) return 'Mac';
  return 'Navegador';
}

const CURRENT_DEVICE_ID = getOrCreateLocalDeviceId();
const CURRENT_DEVICE_LABEL = `${getDeviceLabel()} (${CURRENT_DEVICE_ID.slice(0, 12)})`;

// Estado en memoria sincronizado con localStorage y sesión única exclusiva por dispositivo
let creatorConfig = loadCreatorConfigFromStorage();
let localSessionId = loadLocalSessionId();
let isCreatorAuthenticated = evaluateExclusiveSession();
let allReports = loadReportsFromStorage();

// Estado de las 14 comisiones en el formulario
let comisionesState = getSafeInitialComisiones();

// Referencias opcionales de Firebase si existen en el entorno
let fbAuth = null;
let fbDb = null;
let fbAppId = 'epc-carabobo-semanal';

function generateSessionToken() {
  return 'sess_' + Date.now() + '_' + Math.random().toString(36).slice(2, 11);
}

function loadLocalSessionId() {
  try {
    return sessionStorage.getItem(STORAGE_KEYS.SESSION_ID) || localStorage.getItem(STORAGE_KEYS.SESSION_ID) || '';
  } catch (e) {
    return '';
  }
}

function persistLocalSessionId(sid) {
  localSessionId = sid || '';
  try {
    if (sid) {
      sessionStorage.setItem(STORAGE_KEYS.SESSION_ID, sid);
      localStorage.setItem(STORAGE_KEYS.SESSION_ID, sid);
    } else {
      sessionStorage.removeItem(STORAGE_KEYS.SESSION_ID);
      localStorage.removeItem(STORAGE_KEYS.SESSION_ID);
    }
  } catch (e) {
    console.warn('No se pudo persistir el ID de sesión:', e);
  }
}

function isCurrentDeviceAuthorized() {
  if (!creatorConfig || !creatorConfig.authorizedDeviceId) return true;
  return creatorConfig.authorizedDeviceId === CURRENT_DEVICE_ID;
}

function evaluateExclusiveSession() {
  try {
    if (!isCurrentDeviceAuthorized()) return false;
    const loggedFlag = localStorage.getItem(STORAGE_KEYS.SESSION) === 'true';
    const activeSid = (creatorConfig && creatorConfig.activeSessionId) || '';
    const currentSid = loadLocalSessionId();
    if (!loggedFlag || !activeSid || !currentSid) return false;
    return activeSid === currentSid;
  } catch (e) {
    return false;
  }
}

function loadCreatorConfigFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.OWNER);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function saveCreatorConfigToStorage(cfg) {
  creatorConfig = cfg ? { ...cfg } : null;
  try {
    if (creatorConfig) {
      localStorage.setItem(STORAGE_KEYS.OWNER, JSON.stringify(creatorConfig));
    } else {
      localStorage.removeItem(STORAGE_KEYS.OWNER);
    }
  } catch (e) {
    console.warn('No se pudo persistir configuración de creador en localStorage:', e);
  }
}

function activateExclusiveSession(cfg) {
  const newSessionId = generateSessionToken();
  const updatedCfg = {
    ...cfg,
    authorizedDeviceId: CURRENT_DEVICE_ID,
    authorizedDeviceLabel: CURRENT_DEVICE_LABEL,
    activeSessionId: newSessionId,
    sessionStartedAt: new Date().toISOString()
  };
  persistLocalSessionId(newSessionId);
  saveCreatorConfigToStorage(updatedCfg);
  try {
    localStorage.setItem(STORAGE_KEYS.SESSION, 'true');
  } catch (e) {
    console.warn('No se pudo marcar sesión activa:', e);
  }
  isCreatorAuthenticated = true;
  syncOwnerToFirebaseIfPossible(updatedCfg);
  refreshCreatorUI();
  return updatedCfg;
}

function revokeCreatorSession(clearOwnerSessionId = true) {
  isCreatorAuthenticated = false;
  persistLocalSessionId('');
  try {
    localStorage.removeItem(STORAGE_KEYS.SESSION);
  } catch (e) {
    console.warn('No se pudo limpiar bandera de sesión:', e);
  }
  if (clearOwnerSessionId && creatorConfig) {
    const clearedCfg = {
      ...creatorConfig,
      activeSessionId: '',
      sessionEndedAt: new Date().toISOString()
    };
    saveCreatorConfigToStorage(clearedCfg);
    syncOwnerToFirebaseIfPossible(clearedCfg);
  }
  refreshCreatorUI();
}

function loadReportsFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.REPORTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function saveReportsToStorage(list) {
  allReports = Array.isArray(list) ? list : [];
  try {
    localStorage.setItem(STORAGE_KEYS.REPORTS, JSON.stringify(allReports));
  } catch (e) {
    console.warn('No se pudieron guardar los reportes en localStorage:', e);
  }
}

window.showToast = function (message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  const styles = {
    success: 'bg-emerald-900 text-white border-emerald-700',
    error: 'bg-rose-900 text-white border-rose-700',
    warning: 'bg-amber-900 text-white border-amber-700',
    info: 'bg-slate-900 text-white border-slate-700'
  };
  toast.className = `pointer-events-auto px-4 py-3 rounded-2xl border shadow-xl text-sm font-medium flex items-center justify-between gap-3 fade-in ${styles[type] || styles.info}`;
  toast.innerHTML = `
    <span>${escapeHtml(message)}</span>
    <button type="button" class="text-white/75 hover:text-white font-bold text-xs" onclick="this.parentElement.remove()">✕</button>
  `;
  container.appendChild(toast);
  setTimeout(() => {
    if (toast.parentElement) toast.remove();
  }, 4200);
};

window.switchTab = function (tab) {
  const formView = document.getElementById('view-form');
  const adminView = document.getElementById('view-admin');
  const formBtn = document.getElementById('tab-form-btn');
  const adminBtn = document.getElementById('tab-admin-btn');

  if (tab === 'form') {
    if (formView) formView.classList.remove('hidden');
    if (adminView) adminView.classList.add('hidden');
    if (formBtn) formBtn.className = 'flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all bg-white text-slate-900 shadow-sm';
    if (adminBtn) adminBtn.className = 'flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all text-white/90 hover:text-white';
  } else {
    if (formView) formView.classList.add('hidden');
    if (adminView) adminView.classList.remove('hidden');
    if (adminBtn) adminBtn.className = 'flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all bg-white text-slate-900 shadow-sm';
    if (formBtn) formBtn.className = 'flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all text-white/90 hover:text-white';
    refreshCreatorUI();
  }
};

window.openCreatorAccess = function () {
  switchTab('admin');
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

function refreshCreatorUI() {
  const badge = document.getElementById('admin-badge-status');
  const headerBtnLabel = document.getElementById('header-creator-btn-label');
  const gateCard = document.getElementById('admin-gate-card');
  const dashboard = document.getElementById('admin-dashboard');
  const claimBlock = document.getElementById('gate-claim-block');
  const deviceLockBanner = document.getElementById('gate-device-lock-banner');
  const lockedDeviceLabel = document.getElementById('gate-locked-device-label');
  const gatePill = document.getElementById('gate-status-pill');
  const gateTitle = document.getElementById('gate-main-title');
  const gateSubtitle = document.getElementById('gate-main-subtitle');

  if (!gateCard && !dashboard) return;

  const hasOwner = Boolean(creatorConfig && (creatorConfig.email || creatorConfig.pin));
  const deviceAllowed = isCurrentDeviceAuthorized();
  isCreatorAuthenticated = hasOwner && deviceAllowed && evaluateExclusiveSession();

  if (!hasOwner) {
    if (claimBlock) claimBlock.classList.remove('hidden');
    if (deviceLockBanner) deviceLockBanner.classList.add('hidden');
    if (gatePill) {
      gatePill.textContent = 'Registro Único de Creador';
      gatePill.className = 'inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900';
    }
    if (gateTitle) gateTitle.textContent = 'Acceso Exclusivo del Creador Principal';
    if (gateSubtitle) gateSubtitle.innerHTML = 'Solo el creador del formulario puede registrar su correo y clave maestra para habilitar la descarga de Excel en este equipo.';
    if (badge) badge.textContent = 'Privado';
  } else if (!deviceAllowed) {
    if (claimBlock) claimBlock.classList.add('hidden');
    if (deviceLockBanner) deviceLockBanner.classList.remove('hidden');
    if (lockedDeviceLabel) lockedDeviceLabel.textContent = creatorConfig.authorizedDeviceLabel || 'Dispositivo Principal Registrado';
    if (gatePill) {
      gatePill.textContent = 'Acceso Denegado • Solo Creador';
      gatePill.className = 'inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-900';
    }
    if (gateTitle) gateTitle.textContent = 'Descarga de Excel Restringida al Creador';
    if (gateSubtitle) gateSubtitle.innerHTML = 'Este formulario pertenece a un único creador principal. Ninguna otra persona o dispositivo puede acceder a los registros ni descargar el Excel.';
    if (badge) badge.textContent = 'Bloqueado';
  } else {
    if (claimBlock) claimBlock.classList.add('hidden');
    if (deviceLockBanner) deviceLockBanner.classList.add('hidden');
    if (gatePill) {
      gatePill.textContent = 'Solo Creador Principal';
      gatePill.className = 'inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900';
    }
    if (gateTitle) gateTitle.textContent = 'Acceso del Creador Principal';
    if (gateSubtitle) gateSubtitle.innerHTML = 'Ingrese las credenciales privadas del creador principal para administrar y descargar el archivo Excel.';
    if (badge) badge.textContent = isCreatorAuthenticated ? 'Activo' : 'Privado';
  }

  if (isCreatorAuthenticated) {
    if (gateCard) gateCard.classList.add('hidden');
    if (dashboard) dashboard.classList.remove('hidden');
    if (headerBtnLabel) headerBtnLabel.textContent = 'Panel Creador (Activo)';
    const summaryEl = document.getElementById('active-creator-summary');
    if (summaryEl && creatorConfig) {
      summaryEl.textContent = `${creatorConfig.name || 'Creador Principal'} • ${creatorConfig.email} • ${creatorConfig.authorizedDeviceLabel || CURRENT_DEVICE_LABEL}`;
    }
    updateAdminStats();
    renderAdminTable();
  } else {
    if (gateCard) gateCard.classList.remove('hidden');
    if (dashboard) dashboard.classList.add('hidden');
    if (headerBtnLabel) headerBtnLabel.textContent = 'Acceso Creador';
  }
}

window.loginAsCreator = function (event) {
  if (event) event.preventDefault();

  if (creatorConfig && creatorConfig.authorizedDeviceId && !isCurrentDeviceAuthorized()) {
    showToast('Acceso denegado: solo el creador principal desde su dispositivo autorizado puede descargar el Excel.', 'error');
    return;
  }

  const emailInput = document.getElementById('login-creator-email').value.trim().toLowerCase();
  const pinInput = document.getElementById('login-creator-pin').value.trim();

  if (!emailInput || !emailInput.includes('@')) {
    showToast('Ingrese el correo electrónico del creador principal.', 'error');
    document.getElementById('login-creator-email').focus();
    return;
  }

  if (!pinInput) {
    showToast('Ingrese la clave secreta del creador principal.', 'error');
    document.getElementById('login-creator-pin').focus();
    return;
  }

  if (!creatorConfig || !creatorConfig.email) {
    if (pinInput !== DEFAULT_MASTER_KEY) {
      showToast('Acceso denegado: solo el creador del formulario con la Clave Maestra puede habilitar este panel.', 'error');
      return;
    }
    const newCfg = {
      name: 'Creador Principal EPC',
      email: emailInput,
      pin: pinInput,
      masterKey: DEFAULT_MASTER_KEY,
      updatedAt: new Date().toISOString()
    };
    activateExclusiveSession(newCfg);
    showToast(`¡Creador principal verificado! Solo ${emailInput} en este dispositivo podrá descargar el Excel.`, 'success');
    return;
  }

  const expectedPin = creatorConfig.pin || DEFAULT_MASTER_KEY;
  const expectedEmail = creatorConfig.email.trim().toLowerCase();

  if (emailInput !== expectedEmail) {
    showToast('Acceso denegado: este correo no corresponde al creador principal del formulario.', 'error');
    return;
  }

  if (pinInput !== expectedPin) {
    showToast('Clave incorrecta. Solo el creador principal tiene acceso.', 'error');
    return;
  }

  activateExclusiveSession({ ...creatorConfig, email: expectedEmail });
  showToast(`Bienvenido, Creador Principal (${expectedEmail}). Descarga de Excel habilitada.`, 'success');
};

window.signInWithGoogleCreator = async function () {
  if (creatorConfig && creatorConfig.authorizedDeviceId && !isCurrentDeviceAuthorized()) {
    showToast('Acceso denegado: solo el creador principal desde su dispositivo autorizado puede descargar el Excel.', 'error');
    return;
  }

  try {
    if (fbAuth) {
      const { GoogleAuthProvider, signInWithPopup, signOut } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js");
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const res = await signInWithPopup(fbAuth, provider);
      const googleEmail = (res.user && res.user.email ? res.user.email : '').trim().toLowerCase();
      const googleName = (res.user && res.user.displayName) || 'Creador Principal EPC';

      if (!googleEmail) {
        showToast('No se pudo obtener el correo de la cuenta de Google.', 'error');
        return;
      }

      if (!creatorConfig || !creatorConfig.email) {
        await signOut(fbAuth);
        showToast('Primero registre al creador principal usando la Clave Maestra.', 'warning');
        return;
      }

      const expectedEmail = creatorConfig.email.trim().toLowerCase();
      if (googleEmail === expectedEmail && isCurrentDeviceAuthorized()) {
        const updated = { ...creatorConfig, name: creatorConfig.name || googleName };
        activateExclusiveSession(updated);
        showToast(`Sesión exclusiva iniciada con Google (${googleEmail}).`, 'success');
        return;
      }

      await signOut(fbAuth);
      showToast(`Acceso denegado: ${googleEmail} o dispositivo no autorizado.`, 'error');
      return;
    }
  } catch (err) {
    console.warn('Google popup no disponible o cancelado:', err);
  }

  showToast('Use el formulario con el correo único registrado desde el dispositivo autorizado.', 'info');
};

window.logoutCreatorSession = function () {
  revokeCreatorSession(true);
  const pinEl = document.getElementById('login-creator-pin');
  if (pinEl) pinEl.value = '';
  showToast('Sesión de Creador Principal cerrada y acceso revocado de inmediato.', 'info');
};

window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEYS.OWNER || event.key === STORAGE_KEYS.SESSION) {
    creatorConfig = loadCreatorConfigFromStorage();
    const stillValid = evaluateExclusiveSession();
    if (isCreatorAuthenticated && !stillValid) {
      isCreatorAuthenticated = false;
      persistLocalSessionId('');
      refreshCreatorUI();
      showToast('Su sesión fue cerrada porque se inició sesión o se cambió de Creador Principal en otra ventana.', 'warning');
    } else {
      refreshCreatorUI();
    }
  } else if (event.key === STORAGE_KEYS.REPORTS) {
    allReports = loadReportsFromStorage();
    if (isCreatorAuthenticated) {
      updateAdminStats();
      renderAdminTable();
    }
  }
});

function formatCedulaInput(val) {
  if (!val) return '';
  let clean = val.toUpperCase().replace(/[^VE0-9]/g, '');
  let prefix = 'V';
  if (clean.startsWith('E')) {
    prefix = 'E';
    clean = clean.slice(1);
  } else if (clean.startsWith('V')) {
    prefix = 'V';
    clean = clean.slice(1);
  }
  const digits = clean.replace(/\D/g, '').slice(0, 9);
  if (!digits) return val.toUpperCase().startsWith('E') ? 'E-' : (val.toUpperCase().startsWith('V') ? 'V-' : '');
  return `${prefix}-${digits}`;
}

function isValidCedula(val) {
  return /^[VE]-\d{6,9}$/.test((val || '').trim().toUpperCase());
}

function validateCedulaField(showMsg) {
  const input = document.getElementById('reporter-cedula');
  const fb = document.getElementById('cedula-feedback');
  if (!input || !fb) return false;
  const val = input.value.trim();
  if (!val) {
    input.classList.remove('border-emerald-500', 'border-rose-500');
    fb.textContent = 'Formato: V-12345678 o E-12345678';
    fb.className = 'text-[11px] text-slate-500 mt-1';
    return false;
  }
  if (isValidCedula(val)) {
    input.classList.remove('border-rose-500');
    input.classList.add('border-emerald-500');
    fb.textContent = '✓ Cédula válida';
    fb.className = 'text-[11px] text-emerald-700 font-semibold mt-1';
    return true;
  } else {
    input.classList.remove('border-emerald-500');
    if (showMsg) input.classList.add('border-rose-500');
    fb.textContent = showMsg ? 'Ingrese entre 6 y 9 dígitos (ej. V-12345678)' : 'Formato: V-12345678 o E-12345678';
    fb.className = showMsg ? 'text-[11px] text-rose-600 font-semibold mt-1' : 'text-[11px] text-slate-500 mt-1';
    return false;
  }
}

function formatTelefonoInput(val) {
  const digits = (val || '').replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
}

function isValidTelefono(val) {
  return /^0\d{3}-\d{7}$/.test((val || '').trim());
}

function validateTelefonoField(showMsg) {
  const input = document.getElementById('reporter-telefono');
  const fb = document.getElementById('telefono-feedback');
  if (!input || !fb) return false;
  const val = input.value.trim();
  if (!val) {
    input.classList.remove('border-emerald-500', 'border-rose-500');
    fb.textContent = 'Ej. 0412-1234567, 0414, 0416, 0424, 0426';
    fb.className = 'text-[11px] text-slate-500 mt-1';
    return false;
  }
  if (isValidTelefono(val)) {
    input.classList.remove('border-rose-500');
    input.classList.add('border-emerald-500');
    fb.textContent = '✓ Teléfono válido';
    fb.className = 'text-[11px] text-emerald-700 font-semibold mt-1';
    return true;
  } else {
    input.classList.remove('border-emerald-500');
    if (showMsg) input.classList.add('border-rose-500');
    fb.textContent = showMsg ? 'Debe tener 11 dígitos (ej. 0412-1234567)' : 'Ej. 0412-1234567, 0414, 0416, 0424, 0426';
    fb.className = showMsg ? 'text-[11px] text-rose-600 font-semibold mt-1' : 'text-[11px] text-slate-500 mt-1';
    return false;
  }
}

function setTextIfExists(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function initFormUI() {
  const munSelect = document.getElementById('municipio-select');
  const adminFilterMun = document.getElementById('admin-filter-mun');

  if (typeof MUNICIPIOS_DATA !== 'undefined' && Array.isArray(MUNICIPIOS_DATA)) {
    MUNICIPIOS_DATA.forEach(m => {
      if (munSelect) {
        const opt = document.createElement('option');
        opt.value = m.mun;
        opt.textContent = `${m.mun}. ${m.nombre} (${m.circuitos.length} circuitos)`;
        munSelect.appendChild(opt);
      }

      if (adminFilterMun) {
        const adminOpt = document.createElement('option');
        adminOpt.value = m.nombre;
        adminOpt.textContent = `${m.mun}. ${m.nombre}`;
        adminFilterMun.appendChild(adminOpt);
      }
    });
  }

  if (munSelect) {
    munSelect.addEventListener('change', () => {
      populateCircuitosSelect();
      updateSelectedCircuitBanner();
      updateProgress();
    });
  }

  const circSearch = document.getElementById('circuito-search');
  if (circSearch) {
    circSearch.addEventListener('input', () => {
      populateCircuitosSelect();
      updateSelectedCircuitBanner();
      updateProgress();
    });
  }

  const circSelectEl = document.getElementById('circuito-select');
  if (circSelectEl) {
    circSelectEl.addEventListener('change', () => {
      updateSelectedCircuitBanner();
      updateProgress();
    });
  }

  document.addEventListener('click', (event) => {
    const btn = event.target.closest('.toggle-yn-btn');
    if (!btn) return;
    const field = btn.getAttribute('data-field');
    const value = btn.getAttribute('data-value');
    if (!field || !value) return;
    setYesNoValue(field, value);
    updateProgress();
  });

  ['reporter-name', 'report-week', 'field-participacion', 'field-actividades'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', updateProgress);
  });

  const cedulaInput = document.getElementById('reporter-cedula');
  if (cedulaInput) {
    cedulaInput.addEventListener('input', () => {
      cedulaInput.value = formatCedulaInput(cedulaInput.value);
      validateCedulaField(false);
      updateProgress();
    });
    cedulaInput.addEventListener('blur', () => validateCedulaField(true));
  }

  const telefonoInput = document.getElementById('reporter-telefono');
  if (telefonoInput) {
    telefonoInput.addEventListener('input', () => {
      telefonoInput.value = formatTelefonoInput(telefonoInput.value);
      validateTelefonoField(false);
      updateProgress();
    });
    telefonoInput.addEventListener('blur', () => validateTelefonoField(true));
  }

  comisionesState = getSafeInitialComisiones();
  if (document.getElementById('comisiones-list')) {
    renderComisionesRows();
  }
  applyAutomaticWeekLabel();
  if (document.getElementById('progress-text')) {
    updateProgress();
  }
}

window.selectYesNo = function (field, value) {
  setYesNoValue(field, value);
  updateProgress();
};

function setYesNoValue(field, value) {
  const hiddenInput = document.getElementById(`field-${field}`);
  if (hiddenInput) hiddenInput.value = value;
  document.querySelectorAll(`.toggle-yn-btn[data-field="${field}"]`).forEach(b => {
    const bVal = b.getAttribute('data-value');
    const dot = b.querySelector('.indicator-dot');
    b.classList.remove(
      'border-emerald-600', 'bg-emerald-50', 'text-emerald-900', 'ring-2', 'ring-emerald-300',
      'border-rose-600', 'bg-rose-50', 'text-rose-900', 'ring-2', 'ring-rose-300',
      'border-slate-200', 'text-slate-700'
    );
    if (dot) dot.classList.remove('bg-emerald-600', 'bg-rose-600', 'bg-slate-300');

    if (bVal === value) {
      if (value === 'Si') {
        b.classList.add('border-emerald-600', 'bg-emerald-50', 'text-emerald-900', 'ring-2', 'ring-emerald-300');
        if (dot) dot.classList.add('bg-emerald-600');
      } else {
        b.classList.add('border-rose-600', 'bg-rose-50', 'text-rose-900', 'ring-2', 'ring-rose-300');
        if (dot) dot.classList.add('bg-rose-600');
      }
    } else {
      b.classList.add('border-slate-200', 'text-slate-700');
      if (dot) dot.classList.add('bg-slate-300');
    }
  });
}

function populateCircuitosSelect() {
  const munEl = document.getElementById('municipio-select');
  const searchEl = document.getElementById('circuito-search');
  const circSelect = document.getElementById('circuito-select');
  if (!munEl || !circSelect) return;

  const munVal = parseInt(munEl.value, 10);
  const searchVal = (searchEl ? searchEl.value : '').trim().toLowerCase();

  circSelect.innerHTML = '';

  if (!munVal && !searchVal) {
    circSelect.disabled = true;
    circSelect.classList.add('bg-slate-100');
    circSelect.innerHTML = '<option value="">-- Primero seleccione un municipio --</option>';
    return;
  }

  circSelect.disabled = false;
  circSelect.classList.remove('bg-slate-100');

  let matches = [];
  if (munVal) {
    const munObj = MUNICIPIOS_DATA.find(m => m.mun === munVal);
    if (munObj) {
      matches = munObj.circuitos.map(c => ({ ...c, mun: munObj.mun, munNombre: munObj.nombre }));
    }
  } else {
    MUNICIPIOS_DATA.forEach(m => {
      m.circuitos.forEach(c => matches.push({ ...c, mun: m.mun, munNombre: m.nombre }));
    });
  }

  if (searchVal) {
    matches = matches.filter(c =>
      c.codigo.toLowerCase().includes(searchVal) ||
      c.nombre.toLowerCase().includes(searchVal)
    );
  }

  if (matches.length === 0) {
    circSelect.innerHTML = '<option value="">-- Sin coincidencias --</option>';
    return;
  }

  const ph = document.createElement('option');
  ph.value = '';
  ph.textContent = `-- Seleccione Circuito (${matches.length}) --`;
  circSelect.appendChild(ph);

  matches.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.codigo;
    opt.dataset.mun = c.mun;
    opt.dataset.munNombre = c.munNombre;
    opt.dataset.circuitoNombre = c.nombre;
    opt.textContent = munVal
      ? `${c.codigo} — ${c.nombre}`
      : `[${c.munNombre}] ${c.codigo} — ${c.nombre}`;
    circSelect.appendChild(opt);
  });

  if (matches.length === 1) {
    circSelect.value = matches[0].codigo;
  }
}

function updateSelectedCircuitBanner() {
  const circSelect = document.getElementById('circuito-select');
  const banner = document.getElementById('selected-circuit-banner');
  if (!circSelect || !banner) return;

  const selectedOpt = circSelect.options[circSelect.selectedIndex];

  if (!selectedOpt || !selectedOpt.value) {
    banner.classList.add('hidden');
    return;
  }

  const munSelect = document.getElementById('municipio-select');
  if (munSelect && !munSelect.value && selectedOpt.dataset.mun) {
    munSelect.value = selectedOpt.dataset.mun;
  }

  setTextIfExists('banner-code', selectedOpt.value);
  setTextIfExists('banner-mun', `${selectedOpt.dataset.mun}. ${selectedOpt.dataset.munNombre}`);
  setTextIfExists('banner-name', selectedOpt.dataset.circuitoNombre);
  banner.classList.remove('hidden');
}

window.renderComisionesRows = renderComisionesRows;
function renderComisionesRows() {
  const container = document.getElementById('comisiones-list');
  if (!container) return;

  if (!Array.isArray(comisionesState) || comisionesState.length === 0) {
    comisionesState = getSafeInitialComisiones();
  }

  container.innerHTML = '';

  comisionesState.forEach((item, idx) => {
    const numAsist = safeParseAsistencia(item.asistio);
    const hasAttendees = numAsist > 0;
    const row = document.createElement('div');
    row.className = `p-4 md:px-5 md:py-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-center transition ${hasAttendees ? 'bg-emerald-50/40' : 'bg-white hover:bg-slate-50/70'}`;

    row.innerHTML = `
      <div class="md:col-span-5 flex items-center gap-3">
        <span class="w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${hasAttendees ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}">
          ${idx + 1}
        </span>
        <span class="text-xs sm:text-sm font-bold text-slate-800 leading-snug">${escapeHtml(item.nombre)}</span>
      </div>

      <div class="md:col-span-2 flex items-center md:justify-center">
        <div class="relative w-full md:w-32">
          <input type="number"
            min="0"
            step="1"
            inputmode="numeric"
            value="${numAsist > 0 ? numAsist : ''}"
            oninput="updateComisionAsistencia(${idx}, this.value)"
            placeholder="0"
            aria-label="Cantidad de participantes que asistieron en ${escapeHtml(item.nombre)}"
            class="w-full px-3 py-2 pr-12 rounded-xl border-2 text-center font-bold text-sm transition focus:outline-none focus:ring-2 focus:ring-brand-500 ${
              hasAttendees
                ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                : 'border-slate-300 bg-white text-slate-900'
            }" />
          <span class="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold uppercase text-slate-400 pointer-events-none">
            pers.
          </span>
        </div>
      </div>

      <div class="md:col-span-5">
        <input type="text"
          value="${escapeHtml(item.propuesta)}"
          oninput="updateComisionPropuesta(${idx}, this.value)"
          placeholder="Escriba la propuesta de esta comisión..."
          class="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 transition" />
      </div>
    `;
    container.appendChild(row);
  });

  const totalAsist = safeCountAsistentes(comisionesState);
  const badge = document.getElementById('comisiones-count-badge');
  if (badge) {
    badge.textContent = `${totalAsist} ${totalAsist === 1 ? 'persona' : 'personas'}`;
  }
}

window.updateComisionAsistencia = function (idx, val) {
  const parsed = parseInt(val, 10);
  const cleanNum = !isNaN(parsed) && parsed > 0 ? parsed : 0;
  comisionesState[idx].asistio = cleanNum;

  const totalAsist = safeCountAsistentes(comisionesState);
  const badge = document.getElementById('comisiones-count-badge');
  if (badge) {
    badge.textContent = `${totalAsist} ${totalAsist === 1 ? 'persona' : 'personas'}`;
  }
  const list = document.getElementById('comisiones-list');
  if (list && list.children[idx]) {
    const row = list.children[idx];
    const numBadge = row.querySelector('span');
    const numInput = row.querySelector('input[type="number"]');
    if (cleanNum > 0) {
      row.classList.remove('bg-white', 'hover:bg-slate-50/70');
      row.classList.add('bg-emerald-50/40');
      if (numBadge) {
        numBadge.classList.remove('bg-slate-100', 'text-slate-600');
        numBadge.classList.add('bg-emerald-600', 'text-white');
      }
      if (numInput) {
        numInput.classList.remove('border-slate-300', 'bg-white', 'text-slate-900');
        numInput.classList.add('border-emerald-600', 'bg-emerald-50', 'text-emerald-900');
      }
    } else {
      row.classList.remove('bg-emerald-50/40');
      row.classList.add('bg-white', 'hover:bg-slate-50/70');
      if (numBadge) {
        numBadge.classList.remove('bg-emerald-600', 'text-white');
        numBadge.classList.add('bg-slate-100', 'text-slate-600');
      }
      if (numInput) {
        numInput.classList.remove('border-emerald-600', 'bg-emerald-50', 'text-emerald-900');
        numInput.classList.add('border-slate-300', 'bg-white', 'text-slate-900');
      }
    }
  }
};

window.updateComisionPropuesta = function (idx, val) {
  comisionesState[idx].propuesta = val;
};

window.clearAllComisiones = function () {
  comisionesState = getSafeInitialComisiones().map((c, idx) => ({
    ...c,
    propuesta: (comisionesState[idx] && comisionesState[idx].propuesta) || ''
  }));
  renderComisionesRows();
  showToast('Asistencia de las 14 comisiones puesta en 0.', 'info');
};

function updateProgress() {
  const progressText = document.getElementById('progress-text');
  const progressBar = document.getElementById('progress-bar');
  if (!progressText || !progressBar) return;

  const checks = [
    (document.getElementById('reporter-name')?.value || '').trim() !== '',
    isValidCedula((document.getElementById('reporter-cedula')?.value || '').trim()),
    isValidTelefono((document.getElementById('reporter-telefono')?.value || '').trim()),
    (document.getElementById('report-week')?.value || '').trim() !== '',
    (document.getElementById('circuito-select')?.value || '') !== '',
    (document.getElementById('field-realizoReunion')?.value || '') !== '',
    (document.getElementById('field-participacion')?.value || '') !== '',
    (document.getElementById('field-cargoEsequibo')?.value || '') !== '',
    (document.getElementById('field-actividades')?.value || '') !== '',
    (document.getElementById('field-asistioEnlace')?.value || '') !== ''
  ];
  const pct = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  progressText.textContent = `${pct}%`;
  progressBar.style.width = `${pct}%`;
}

window.resetForm = function () {
  const formEl = document.getElementById('epc-report-form');
  if (formEl) formEl.reset();
  applyAutomaticWeekLabel();

  ['reporter-cedula', 'reporter-telefono'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('border-emerald-500', 'border-rose-500');
  });

  const cedFb = document.getElementById('cedula-feedback');
  if (cedFb) {
    cedFb.textContent = 'Formato: V-12345678 o E-12345678';
    cedFb.className = 'text-[11px] text-slate-500 mt-1';
  }
  const telFb = document.getElementById('telefono-feedback');
  if (telFb) {
    telFb.textContent = 'Ej. 0412-1234567, 0414, 0416, 0424, 0426';
    telFb.className = 'text-[11px] text-slate-500 mt-1';
  }

  ['realizoReunion', 'cargoEsequibo', 'asistioEnlace'].forEach(f => {
    const hidden = document.getElementById(`field-${f}`);
    if (hidden) hidden.value = '';
    document.querySelectorAll(`.toggle-yn-btn[data-field="${f}"]`).forEach(b => {
      b.classList.remove('border-emerald-600', 'bg-emerald-50', 'text-emerald-900', 'border-rose-600', 'bg-rose-50', 'text-rose-900');
      b.classList.add('border-slate-200', 'text-slate-700');
      const dot = b.querySelector('.indicator-dot');
      if (dot) {
        dot.classList.remove('bg-emerald-600', 'bg-rose-600');
        dot.classList.add('bg-slate-300');
      }
    });
  });

  populateCircuitosSelect();
  updateSelectedCircuitBanner();
  comisionesState = getSafeInitialComisiones();
  renderComisionesRows();
  updateProgress();
};

window.prepareAnotherReport = function () {
  const successBox = document.getElementById('submission-success-box');
  if (successBox) successBox.classList.add('hidden');
  resetForm();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

let isSubmittingReport = false;
let lastSubmittedFingerprint = '';
let lastSubmittedAtMs = 0;

function buildReportSubmissionFingerprint(payload) {
  const comsKey = (payload.comisiones || [])
    .map(c => `${c.nombre}:${c.asistio}:${(c.propuesta || '').trim()}`)
    .join('|');
  return [
    payload.reportWeek || '',
    payload.codigo || '',
    (payload.reporterCedula || '').trim(),
    (payload.reporterName || '').trim().toLowerCase(),
    payload.realizoReunion || '',
    payload.participacion ?? 0,
    payload.cargoEsequibo || '',
    payload.cantidadActividades ?? 0,
    payload.asistioEnlace || '',
    comsKey
  ].join('||');
}

window.showDuplicateWarningModal = function (existingReport, currentWeek) {
  const modal = document.getElementById('duplicate-warning-modal');
  const textEl = document.getElementById('duplicate-warning-text');
  const detailsEl = document.getElementById('duplicate-warning-details');

  const circuitoInfo = existingReport
    ? `${existingReport.codigo || ''} (${existingReport.circuitoNombre || ''})`
    : 'este circuito';
  const reportanteInfo = existingReport && existingReport.reporterName
    ? existingReport.reporterName
    : 'su usuario';
  const loadedDay = existingReport ? getLoadedDayDetails(existingReport).fullLabel : '';

  if (textEl) {
    textEl.textContent = `Usted ya realizó una carga para la semana (${currentWeek}). Solo se permite una carga por semana.`;
  }
  if (detailsEl) {
    detailsEl.innerHTML = `
      <div><strong>Circuito registrado:</strong> ${escapeHtml(circuitoInfo)}</div>
      <div><strong>Reportante:</strong> ${escapeHtml(reportanteInfo)} (${escapeHtml(existingReport?.reporterCedula || '')})</div>
      ${loadedDay ? `<div><strong>Fecha de carga:</strong> ${escapeHtml(loadedDay)}</div>` : ''}
    `;
  }

  if (modal) {
    modal.classList.remove('hidden');
  }
  showToast(`Usted ya realizó una carga en esta semana (${currentWeek}).`, 'warning');
};

window.closeDuplicateWarningModal = function () {
  const modal = document.getElementById('duplicate-warning-modal');
  if (modal) modal.classList.add('hidden');
};

function findExistingWeeklySubmission(reportsList, reportWeek, codigo, reporterCedula) {
  const targetWeek = String(reportWeek || '').trim();
  const targetCode = String(codigo || '').trim().toUpperCase();
  const targetCedula = String(reporterCedula || '').trim().toUpperCase();

  return (reportsList || []).find(r => {
    if (!r) return false;
    const rWeek = getEffectiveReportWeek(r);
    if (rWeek !== targetWeek) return false;

    const rCode = String(r.codigo || '').trim().toUpperCase();
    const rCedula = String(r.reporterCedula || '').trim().toUpperCase();

    return (targetCode && rCode === targetCode) || (targetCedula && rCedula === targetCedula);
  }) || null;
}

const reportFormEl = document.getElementById('epc-report-form');
if (reportFormEl) {
  reportFormEl.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (isSubmittingReport) {
      return;
    }

    if (!isFormOpenNow()) {
      applyFormScheduleState();
      showToast('El formulario se encuentra cerrado. Abre el miércoles a las 11:59 p. m. y cierra el domingo a las 11:59 p. m.', 'warning');
      return;
    }

    const reporterName = document.getElementById('reporter-name').value.trim();
    const reporterCedula = formatCedulaInput(document.getElementById('reporter-cedula').value.trim());
    const reporterTelefono = formatTelefonoInput(document.getElementById('reporter-telefono').value.trim());
    applyAutomaticWeekLabel();
    const reportWeek = getCurrentWeekRangeLabel();
    const circSelect = document.getElementById('circuito-select');
    const selectedOpt = circSelect.options[circSelect.selectedIndex];

    const realizoReunion = document.getElementById('field-realizoReunion').value;
    const participacionRaw = document.getElementById('field-participacion').value;
    const cargoEsequibo = document.getElementById('field-cargoEsequibo').value;
    const actividadesRaw = document.getElementById('field-actividades').value;
    const asistioEnlace = document.getElementById('field-asistioEnlace').value;

    if (!reporterName) {
      showToast('Ingrese el nombre y apellido del reportante.', 'error');
      document.getElementById('reporter-name').focus();
      return;
    }
    if (!isValidCedula(reporterCedula)) {
      validateCedulaField(true);
      showToast('Ingrese una Cédula válida (ej. V-12345678).', 'error');
      document.getElementById('reporter-cedula').focus();
      return;
    }
    if (!isValidTelefono(reporterTelefono)) {
      validateTelefonoField(true);
      showToast('Ingrese un Teléfono válido de 11 dígitos (ej. 0412-1234567).', 'error');
      document.getElementById('reporter-telefono').focus();
      return;
    }
    if (!selectedOpt || !selectedOpt.value) {
      showToast('Seleccione el Municipio y el Circuito Comunal.', 'error');
      circSelect.focus();
      return;
    }
    if (!realizoReunion) {
      showToast('Indique Si o No se realizó la reunión del EPC.', 'error');
      return;
    }
    if (participacionRaw === '' || isNaN(parseInt(participacionRaw, 10)) || parseInt(participacionRaw, 10) < 0) {
      showToast('Ingrese la cantidad de personas que asistieron.', 'error');
      document.getElementById('field-participacion').focus();
      return;
    }
    if (!cargoEsequibo) {
      showToast('Indique Si o No la reunión fue cargada en el Sistema Esequibo.', 'error');
      return;
    }
    if (actividadesRaw === '' || isNaN(parseInt(actividadesRaw, 10)) || parseInt(actividadesRaw, 10) < 0) {
      showToast('Ingrese la cantidad de actividades realizadas en la semana.', 'error');
      document.getElementById('field-actividades').focus();
      return;
    }
    if (!asistioEnlace) {
      showToast('Indique Si o No asistió el enlace municipal a la reunión del EPC.', 'error');
      return;
    }

    const record = {
      id: 'rep_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      mun: parseInt(selectedOpt.dataset.mun, 10),
      municipio: selectedOpt.dataset.munNombre,
      codigo: selectedOpt.value,
      circuitoNombre: selectedOpt.dataset.circuitoNombre,
      reporterName,
      reporterCedula,
      reporterTelefono,
      reportWeek,
      realizoReunion,
      participacion: parseInt(participacionRaw, 10),
      cargoEsequibo,
      cantidadActividades: parseInt(actividadesRaw, 10),
      asistioEnlace,
      comisiones: comisionesState.map(c => ({
        nombre: c.nombre,
        asistio: safeParseAsistencia(c.asistio),
        propuesta: (c.propuesta || '').trim()
      })),
      createdAt: new Date().toISOString()
    };

    isSubmittingReport = true;
    const submitBtn = document.getElementById('submit-report-btn');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.classList.add('opacity-60', 'cursor-not-allowed');
    }

    try {
      // Verificar tanto en memoria local como en la nube antes de guardar
      let existingWeekly = findExistingWeeklySubmission(allReports, reportWeek, record.codigo, record.reporterCedula);
      if (!existingWeekly) {
        const latestCloud = await fetchReportsFromSupabase();
        if (Array.isArray(latestCloud)) {
          const mergedCheck = mergeReportsLists(latestCloud, allReports);
          saveReportsToStorage(mergedCheck);
          existingWeekly = findExistingWeeklySubmission(mergedCheck, reportWeek, record.codigo, record.reporterCedula);
        }
      }

      if (existingWeekly) {
        showDuplicateWarningModal(existingWeekly, reportWeek);
        return;
      }

      const fingerprint = buildReportSubmissionFingerprint(record);
      const nextList = [record, ...allReports];
      saveReportsToStorage(nextList);
      lastSubmittedFingerprint = fingerprint;
      lastSubmittedAtMs = Date.now();

      const [sentSb] = await Promise.all([
        pushReportToSupabase(record),
        syncReportToFirebaseIfPossible(record)
      ]);

      if (isCreatorAuthenticated) {
        updateAdminStats();
        renderAdminTable();
      }

      setTextIfExists(
        'submission-summary-text',
        `Circuito ${record.codigo} (${record.circuitoNombre}) • ${record.municipio} • Reportado por ${record.reporterName}.`
      );
      const successBox = document.getElementById('submission-success-box');
      if (successBox) successBox.classList.remove('hidden');

      showToast(
        sentSb || fbDb
          ? '¡Reporte semanal guardado y enviado a la nube del Administrador!'
          : '¡Reporte guardado en este dispositivo!',
        'success'
      );
    } finally {
      isSubmittingReport = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.classList.remove('opacity-60', 'cursor-not-allowed');
      }
    }
  });
}

function parseWeekStartTimestamp(weekStr) {
  if (!weekStr || typeof weekStr !== 'string') return 0;
  const match = weekStr.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (!match) return 0;
  const dd = parseInt(match[1], 10);
  const mm = parseInt(match[2], 10) - 1;
  const yyyy = parseInt(match[3], 10);
  const dt = new Date(yyyy, mm, dd);
  return isNaN(dt.getTime()) ? 0 : dt.getTime();
}

function getEffectiveReportWeek(r) {
  if (r && r.reportWeek && String(r.reportWeek).trim() !== '') {
    return String(r.reportWeek).trim();
  }
  if (r && r.createdAt) {
    const dt = new Date(r.createdAt);
    if (!isNaN(dt.getTime())) {
      return getCurrentWeekRangeLabel(dt);
    }
  }
  return 'Sin semana';
}

function parseISODateToDayStart(isoDateStr) {
  if (!isoDateStr || typeof isoDateStr !== 'string') return null;
  const parts = isoDateStr.split('-');
  if (parts.length !== 3) return null;
  const yyyy = parseInt(parts[0], 10);
  const mm = parseInt(parts[1], 10) - 1;
  const dd = parseInt(parts[2], 10);
  const dt = new Date(yyyy, mm, dd, 0, 0, 0, 0);
  return isNaN(dt.getTime()) ? null : dt;
}

function getLoadedDayDetails(r) {
  let dt = null;
  if (r && r.createdAt) {
    const parsed = new Date(r.createdAt);
    if (!isNaN(parsed.getTime())) {
      dt = parsed;
    }
  }
  if (!dt && r && r.reportWeek) {
    const match = String(r.reportWeek).match(/(\d{2})\/(\d{2})\/(\d{4})/);
    if (match) {
      dt = new Date(parseInt(match[3], 10), parseInt(match[2], 10) - 1, parseInt(match[1], 10), 12, 0, 0);
    }
  }
  if (!dt || isNaN(dt.getTime())) {
    return {
      dayName: '',
      dateStr: getEffectiveReportWeek(r),
      fullLabel: getEffectiveReportWeek(r),
      dayKey: ''
    };
  }

  const veDate = getVenezuelaNow(dt);
  const daysEs = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const dayName = daysEs[veDate.getDay()] || '';
  const dateStr = formatDateDDMMYYYY(veDate);
  const yyyy = veDate.getFullYear();
  const mm = String(veDate.getMonth() + 1).padStart(2, '0');
  const dd = String(veDate.getDate()).padStart(2, '0');
  const dayKey = `${yyyy}-${mm}-${dd}`;

  return {
    dayName,
    dateStr,
    fullLabel: dayName ? `${dayName} ${dateStr}` : dateStr,
    dayKey
  };
}

function getEffectiveReportDate(r) {
  if (r && r.createdAt) {
    const dt = new Date(r.createdAt);
    if (!isNaN(dt.getTime())) {
      return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 0, 0, 0, 0);
    }
  }
  const weekStr = (r && r.reportWeek) ? String(r.reportWeek).trim() : '';
  const match = weekStr.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (match) {
    const dd = parseInt(match[1], 10);
    const mm = parseInt(match[2], 10) - 1;
    const yyyy = parseInt(match[3], 10);
    const dt = new Date(yyyy, mm, dd, 0, 0, 0, 0);
    if (!isNaN(dt.getTime())) return dt;
  }
  return null;
}

function getSelectedCalendarDateBounds() {
  const fromEl = document.getElementById('admin-filter-date-from');
  const toEl = document.getElementById('admin-filter-date-to');
  const fromRaw = fromEl?.value || '';
  const toRaw = toEl?.value || '';

  const fromDate = parseISODateToDayStart(fromRaw);
  const toDate = parseISODateToDayStart(toRaw);

  let startMs = fromDate ? fromDate.getTime() : null;
  let endMs = toDate ? (toDate.getTime() + 86399999) : null;

  if (startMs !== null && endMs !== null && startMs > endMs) {
    const swappedStart = toDate.getTime();
    const swappedEnd = fromDate.getTime() + 86399999;
    startMs = swappedStart;
    endMs = swappedEnd;
  }

  return {
    fromRaw,
    toRaw,
    fromDate,
    toDate,
    startMs,
    endMs,
    hasAny: Boolean(fromRaw || toRaw)
  };
}

function formatCalendarRangeSummary() {
  const bounds = getSelectedCalendarDateBounds();
  if (!bounds.hasAny) return '';
  const fmtFrom = bounds.fromDate ? formatDateDDMMYYYY(bounds.fromDate) : 'Inicio';
  const fmtTo = bounds.toDate ? formatDateDDMMYYYY(bounds.toDate) : 'Hoy';
  if (bounds.fromRaw && bounds.toRaw && bounds.fromRaw === bounds.toRaw) {
    return `Día ${fmtFrom}`;
  }
  return `${fmtFrom} al ${fmtTo}`;
}

function syncAdminCalendarUI() {
  const clearBtn = document.getElementById('admin-clear-date-btn');
  const indicator = document.getElementById('admin-active-week-indicator');
  const bounds = getSelectedCalendarDateBounds();
  const rangeSummary = formatCalendarRangeSummary();

  if (clearBtn) {
    if (bounds.hasAny) {
      clearBtn.classList.remove('hidden');
    } else {
      clearBtn.classList.add('hidden');
    }
  }

  if (indicator) {
    if (rangeSummary) {
      indicator.textContent = `Filtrado por calendario: ${rangeSummary}`;
      indicator.classList.remove('hidden');
    } else {
      indicator.textContent = '';
      indicator.classList.add('hidden');
    }
  }
}

window.handleAdminDateRangeChange = function (changedSide) {
  const fromEl = document.getElementById('admin-filter-date-from');
  const toEl = document.getElementById('admin-filter-date-to');
  if (fromEl && toEl && fromEl.value && toEl.value && fromEl.value > toEl.value) {
    if (changedSide === 'from') {
      toEl.value = fromEl.value;
    } else if (changedSide === 'to') {
      fromEl.value = toEl.value;
    }
  }
  syncAdminCalendarUI();
  updateAdminStats();
  renderAdminTable();
};

window.clearAdminDateFilter = function () {
  const fromEl = document.getElementById('admin-filter-date-from');
  const toEl = document.getElementById('admin-filter-date-to');
  if (fromEl) fromEl.value = '';
  if (toEl) toEl.value = '';
  syncAdminCalendarUI();
  updateAdminStats();
  renderAdminTable();
};

// Fecha de corte para separar cargas nuevas (desde hoy 03/12/2026 en adelante) del archivo histórico
const ADMIN_CURRENT_CUTOFF_ISO = '2026-12-03';
let adminArchiveViewMode = 'current'; // 'current' | 'archive'

function isHistoricalReport(r) {
  const loadedInfo = getLoadedDayDetails(r);
  if (loadedInfo && loadedInfo.dayKey) {
    return loadedInfo.dayKey < ADMIN_CURRENT_CUTOFF_ISO;
  }
  const repDate = getEffectiveReportDate(r);
  if (repDate) {
    const yyyy = repDate.getFullYear();
    const mm = String(repDate.getMonth() + 1).padStart(2, '0');
    const dd = String(repDate.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}` < ADMIN_CURRENT_CUTOFF_ISO;
  }
  return true;
}

window.switchAdminArchiveView = function (mode) {
  if (mode === 'archive' || mode === 'all') {
    adminArchiveViewMode = mode;
  } else {
    adminArchiveViewMode = 'current';
  }
  updateAdminArchiveTabsUI();
  updateAdminStats();
  renderAdminTable();
};

function updateAdminArchiveTabsUI() {
  const currentCount = allReports.filter(r => !isHistoricalReport(r)).length;
  const archiveCount = allReports.filter(r => isHistoricalReport(r)).length;
  const totalCount = allReports.length;

  setTextIfExists('badge-count-current', currentCount);
  setTextIfExists('badge-count-archive', archiveCount);
  setTextIfExists('badge-count-all', totalCount);

  const btnCurrent = document.getElementById('tab-admin-current');
  const btnArchive = document.getElementById('tab-admin-archive');
  const btnAll = document.getElementById('tab-admin-all');
  const titleEl = document.getElementById('admin-table-section-title');
  const noteEl = document.getElementById('admin-cutoff-note');

  const activeCls = 'px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold bg-slate-900 text-white shadow-sm transition flex items-center gap-2';
  const activeArchiveCls = 'px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold bg-amber-600 text-white shadow-sm transition flex items-center gap-2';
  const inactiveCls = 'px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-slate-600 hover:text-slate-900 transition flex items-center gap-2';

  if (btnCurrent) btnCurrent.className = adminArchiveViewMode === 'current' ? activeCls : inactiveCls;
  if (btnArchive) btnArchive.className = adminArchiveViewMode === 'archive' ? activeArchiveCls : inactiveCls;
  if (btnAll) btnAll.className = adminArchiveViewMode === 'all' ? activeCls : inactiveCls;

  if (titleEl) {
    if (adminArchiveViewMode === 'current') {
      titleEl.textContent = 'Registros Actuales (Hoy en adelante)';
    } else if (adminArchiveViewMode === 'archive') {
      titleEl.textContent = 'Archivo Histórico (Cargas Anteriores al 03/12/2026)';
    } else {
      titleEl.textContent = 'Todos los Registros (Actuales + Histórico)';
    }
  }

  if (noteEl) {
    if (adminArchiveViewMode === 'current') {
      noteEl.innerHTML = 'Mostrando cargas registradas desde el <strong class="text-slate-800">03/12/2026</strong> en adelante.';
    } else if (adminArchiveViewMode === 'archive') {
      noteEl.innerHTML = 'Mostrando cargas históricas anteriores al <strong class="text-amber-800">03/12/2026</strong>.';
    } else {
      noteEl.innerHTML = 'Mostrando <strong class="text-slate-800">todas las cargas</strong> almacenadas en la base de datos.';
    }
  }
}

function getFilteredAdminReports() {
  const bounds = getSelectedCalendarDateBounds();
  const filterMun = document.getElementById('admin-filter-mun')?.value || '';
  const search = (document.getElementById('admin-search-input')?.value || '').trim().toLowerCase();

  let filtered = allReports;
  if (adminArchiveViewMode === 'archive') {
    filtered = allReports.filter(r => isHistoricalReport(r));
  } else if (adminArchiveViewMode === 'current') {
    filtered = allReports.filter(r => !isHistoricalReport(r));
  }
  if (bounds.hasAny) {
    filtered = filtered.filter(r => {
      const loadedInfo = getLoadedDayDetails(r);
      const loadedDayDate = parseISODateToDayStart(loadedInfo.dayKey);
      if (loadedDayDate) {
        const t = loadedDayDate.getTime();
        const inRange = (bounds.startMs === null || t >= bounds.startMs) && (bounds.endMs === null || t <= bounds.endMs);
        if (inRange) return true;
      }

      const weekStr = getEffectiveReportWeek(r);
      const datesMatch = weekStr.match(/(\d{2})\/(\d{2})\/(\d{4})\s+AL\s+(\d{2})\/(\d{2})\/(\d{4})/i);
      if (datesMatch && (bounds.fromDate || bounds.toDate)) {
        const wStart = new Date(parseInt(datesMatch[3], 10), parseInt(datesMatch[2], 10) - 1, parseInt(datesMatch[1], 10), 0, 0, 0, 0).getTime();
        const wEnd = new Date(parseInt(datesMatch[6], 10), parseInt(datesMatch[5], 10) - 1, parseInt(datesMatch[4], 10), 23, 59, 59, 999).getTime();
        const fStart = bounds.startMs !== null ? bounds.startMs : wStart;
        const fEnd = bounds.endMs !== null ? bounds.endMs : wEnd;
        if (wStart <= fEnd && wEnd >= fStart) {
          return true;
        }
      }
      return false;
    });
  }
  if (filterMun) {
    filtered = filtered.filter(r => r.municipio === filterMun);
  }
  if (search) {
    filtered = filtered.filter(r =>
      (r.codigo || '').toLowerCase().includes(search) ||
      (r.circuitoNombre || '').toLowerCase().includes(search) ||
      (r.reporterName || '').toLowerCase().includes(search) ||
      (r.reporterCedula || '').toLowerCase().includes(search) ||
      (r.reporterTelefono || '').toLowerCase().includes(search) ||
      getEffectiveReportWeek(r).toLowerCase().includes(search)
    );
  }
  return filtered;
}

window.handleAdminFilterChange = function () {
  updateAdminStats();
  renderAdminTable();
};

function updateAdminStats() {
  updateAdminArchiveTabsUI();
  syncAdminCalendarUI();
  const targetReports = getFilteredAdminReports();
  const totalReports = targetReports.length;
  const totalParticipants = targetReports.reduce((acc, r) => acc + (Number(r.participacion) || 0), 0);
  const reunionesSi = targetReports.filter(r => r.realizoReunion === 'Si').length;
  const totalActivities = targetReports.reduce((acc, r) => acc + (Number(r.cantidadActividades) || 0), 0);

  setTextIfExists('stat-total-reports', totalReports);
  setTextIfExists('stat-total-participants', totalParticipants.toLocaleString('es-VE'));
  setTextIfExists('stat-reuniones-si', reunionesSi);
  setTextIfExists('stat-total-activities', totalActivities.toLocaleString('es-VE'));
}

window.renderAdminTable = function () {
  if (!isCreatorAuthenticated) return;
  const tbody = document.getElementById('admin-table-body');
  if (!tbody) return;

  const filtered = getFilteredAdminReports();

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="11" class="py-10 text-center text-slate-500">
          No hay reportes registrados que coincidan con el filtro actual.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(r => {
    const comX = safeCountAsistentes(r.comisiones);
    const weekLabel = getEffectiveReportWeek(r);
    const loadedInfo = getLoadedDayDetails(r);
    return `
      <tr class="hover:bg-slate-50 transition">
        <td class="py-3.5 px-4 whitespace-nowrap">
          <div class="font-bold text-xs text-slate-900">${escapeHtml(loadedInfo.fullLabel || weekLabel)}</div>
          <div class="text-[10px] font-mono text-slate-500 mt-0.5">${escapeHtml(weekLabel)}</div>
        </td>
        <td class="py-3.5 px-4 font-semibold text-slate-800 whitespace-nowrap">${r.mun}. ${escapeHtml(r.municipio)}</td>
        <td class="py-3.5 px-4">
          <div class="font-mono text-xs font-bold text-brand-700">${escapeHtml(r.codigo)}</div>
          <div class="text-xs font-medium text-slate-700 line-clamp-1">${escapeHtml(r.circuitoNombre)}</div>
        </td>
        <td class="py-3.5 px-4">
          <div class="font-semibold text-slate-900 text-xs">${escapeHtml(r.reporterName)}</div>
          <div class="text-[11px] font-mono text-slate-600">${escapeHtml(r.reporterCedula || '')} • ${escapeHtml(r.reporterTelefono || '')}</div>
        </td>
        <td class="py-3.5 px-4 text-center">
          <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${r.realizoReunion === 'Si' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}">
            ${escapeHtml(r.realizoReunion)}
          </span>
        </td>
        <td class="py-3.5 px-4 text-center font-bold text-slate-900">${r.participacion ?? 0}</td>
        <td class="py-3.5 px-4 text-center">
          <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${r.cargoEsequibo === 'Si' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'}">
            ${escapeHtml(r.cargoEsequibo)}
          </span>
        </td>
        <td class="py-3.5 px-4 text-center font-bold text-slate-900">${r.cantidadActividades ?? 0}</td>
        <td class="py-3.5 px-4 text-center">
          <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${r.asistioEnlace === 'Si' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'}">
            ${escapeHtml(r.asistioEnlace)}
          </span>
        </td>
        <td class="py-3.5 px-4 text-center">
          <span class="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-bold text-xs">${comX} pers.</span>
        </td>
        <td class="py-3.5 px-4 text-right whitespace-nowrap">
          <button type="button" onclick="openDetailModal('${r.id}')"
            class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs transition">
            Detalle
          </button>
          <button type="button" onclick="deleteReportRecord('${r.id}')"
            class="ml-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-xs transition" title="Eliminar">
            ✕
          </button>
        </td>
      </tr>
    `;
  }).join('');
};

window.openDetailModal = function (reportId) {
  if (!isCreatorAuthenticated) return;
  const r = allReports.find(item => item.id === reportId);
  if (!r) return;

  setTextIfExists('modal-code', `${r.codigo} • ${r.municipio}`);
  setTextIfExists('modal-title', r.circuitoNombre);

  const comRows = (r.comisiones || []).map(c => {
    const cant = safeParseAsistencia(c.asistio);
    return `
      <tr class="${cant > 0 ? 'bg-emerald-50/50' : ''}">
        <td class="py-2 px-3 font-semibold text-slate-800 text-xs">${escapeHtml(c.nombre)}</td>
        <td class="py-2 px-3 text-center font-mono font-extrabold text-xs ${cant > 0 ? 'text-emerald-700' : 'text-slate-400'}">
          ${cant}
        </td>
        <td class="py-2 px-3 text-slate-700 text-xs">${escapeHtml(c.propuesta || 'Sin propuesta')}</td>
      </tr>
    `;
  }).join('');

  const modalBody = document.getElementById('modal-body');
  if (modalBody) {
    modalBody.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
        <div><span class="text-xs text-slate-500 block">Reportante</span><strong>${escapeHtml(r.reporterName)}</strong></div>
        <div><span class="text-xs text-slate-500 block">Cédula</span><strong class="font-mono">${escapeHtml(r.reporterCedula || '')}</strong></div>
        <div><span class="text-xs text-slate-500 block">Teléfono</span><strong class="font-mono">${escapeHtml(r.reporterTelefono || '')}</strong></div>
        <div><span class="text-xs text-slate-500 block">Reunión EPC</span><strong>${escapeHtml(r.realizoReunion)}</strong></div>
        <div><span class="text-xs text-slate-500 block">Participación</span><strong>${r.participacion} personas</strong></div>
        <div><span class="text-xs text-slate-500 block">Sistema Esequibo</span><strong>${escapeHtml(r.cargoEsequibo)}</strong></div>
        <div><span class="text-xs text-slate-500 block">Actividades Semana</span><strong>${r.cantidadActividades}</strong></div>
        <div><span class="text-xs text-slate-500 block">Enlace Municipal</span><strong>${escapeHtml(r.asistioEnlace)}</strong></div>
        <div><span class="text-xs text-slate-500 block">Semana</span><strong>${escapeHtml(r.reportWeek || '')}</strong></div>
      </div>
      <div class="overflow-hidden rounded-2xl border border-slate-200">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-900 text-white text-[11px] uppercase">
              <th class="py-2.5 px-3">Comisión</th>
              <th class="py-2.5 px-3 text-center">Participantes</th>
              <th class="py-2.5 px-3">Propuesta</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200">${comRows}</tbody>
        </table>
      </div>
    `;
  }
  document.getElementById('detail-modal')?.classList.remove('hidden');
};

window.closeDetailModal = function () {
  document.getElementById('detail-modal')?.classList.add('hidden');
};

window.deleteReportRecord = async function (reportId) {
  if (!isCreatorAuthenticated) return;
  const updated = allReports.filter(item => item.id !== reportId);
  saveReportsToStorage(updated);
  updateAdminStats();
  renderAdminTable();
  await deleteReportFromSupabase(reportId);
  if (fbDb) {
    try {
      const { doc, deleteDoc } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
      await deleteDoc(doc(fbDb, 'artifacts', fbAppId, 'public', 'data', 'reportes_semanales', reportId));
    } catch (e) {}
  }
  showToast('Registro eliminado.', 'info');
};

window.exportToExcel = function () {
  if (!isCreatorAuthenticated) {
    showToast('Acceso denegado: inicie sesión como Creador Principal para descargar el Excel.', 'error');
    openCreatorAccess();
    return;
  }

  if (typeof XLSX === 'undefined') {
    showToast('La librería SheetJS (XLSX) no se cargó. Verifique su conexión a internet.', 'error');
    return;
  }

  const reportsToExport = getFilteredAdminReports();
  if (reportsToExport.length === 0) {
    showToast('No hay registros en el filtro seleccionado para exportar.', 'warning');
    return;
  }

  try {
    const detailedRows = [];
    reportsToExport.forEach(r => {
      const baseComs = getSafeInitialComisiones();
      const coms = baseComs.map((baseItem, i) => {
        if (Array.isArray(r.comisiones)) {
          const matched = r.comisiones.find(rc => rc && rc.nombre === baseItem.nombre) || r.comisiones[i];
          if (matched) {
            return {
              nombre: baseItem.nombre,
              asistio: safeParseAsistencia(matched.asistio),
              propuesta: matched.propuesta || ''
            };
          }
        }
        return baseItem;
      });

      coms.forEach((c, idx) => {
        detailedRows.push({
          'MUN': idx === 0 ? r.mun : '',
          'MUNICIPIO': idx === 0 ? r.municipio : '',
          'CODIGO': idx === 0 ? r.codigo : '',
          'NOMBRE DE CIRCUITO COMUNAL': idx === 0 ? r.circuitoNombre : '',
          'REALIZO REUNION DEL EPC': idx === 0 ? r.realizoReunion : '',
          'PARTICIPACION': idx === 0 ? r.participacion : '',
          'CARGO EN EL SISTEMA ESEQUIBO': idx === 0 ? r.cargoEsequibo : '',
          'CANTIDAD DE ACTIVIDADES REALIZADAS EN LA SEMANA': idx === 0 ? r.cantidadActividades : '',
          'ASISTIO EL ENLACE MUNICIPAL': idx === 0 ? r.asistioEnlace : '',
          'COMISIONES ASISTENTES': c.nombre,
          'PARTICIPANTES QUE ASISTIERON': safeParseAsistencia(c.asistio),
          'PROPUESTAS POR COMISION': c.propuesta || '',
          'REPORTANTE': idx === 0 ? (r.reporterName || '') : '',
          'CEDULA': idx === 0 ? (r.reporterCedula || '') : '',
          'TELEFONO': idx === 0 ? (r.reporterTelefono || '') : '',
          'SEMANA': idx === 0 ? (r.reportWeek || '') : ''
        });
      });
    });

    const summaryRows = reportsToExport.map(r => ({
      'MUN': r.mun,
      'MUNICIPIO': r.municipio,
      'CODIGO': r.codigo,
      'NOMBRE DE CIRCUITO COMUNAL': r.circuitoNombre,
      'REPORTANTE': r.reporterName || '',
      'CEDULA': r.reporterCedula || '',
      'TELEFONO': r.reporterTelefono || '',
      'DIA CARGADO': getLoadedDayDetails(r).fullLabel || '',
      'SEMANA': getEffectiveReportWeek(r),
      'REALIZO REUNION DEL EPC': r.realizoReunion,
      'PARTICIPACION': r.participacion,
      'CARGO EN EL SISTEMA ESEQUIBO': r.cargoEsequibo,
      'CANTIDAD DE ACTIVIDADES REALIZADAS EN LA SEMANA': r.cantidadActividades,
      'ASISTIO EL ENLACE MUNICIPAL': r.asistioEnlace,
      'TOTAL ASISTENTES COMISIONES': safeCountAsistentes(r.comisiones),
      'COMISIONES ASISTENTES': typeof window.formatComisionesAsistentesText === 'function'
        ? window.formatComisionesAsistentesText(r.comisiones)
        : '',
      'PROPUESTAS POR COMISION': typeof window.formatPropuestasPorComisionText === 'function'
        ? window.formatPropuestasPorComisionText(r.comisiones)
        : '',
      'FECHA REGISTRO': r.createdAt || ''
    }));

    const wb = XLSX.utils.book_new();
    const wsDetailed = XLSX.utils.json_to_sheet(detailedRows);
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows);

    XLSX.utils.book_append_sheet(wb, wsDetailed, 'REPORTE_DETALLADO_SEMANAL');
    XLSX.utils.book_append_sheet(wb, wsSummary, 'RESUMEN_POR_REGISTRO');

    const selectedWeek = formatCalendarRangeSummary();
    const weekSuffix = selectedWeek
      ? '_' + selectedWeek.replace(/\//g, '-').replace(/\s+/g, '_')
      : '';
    const modeSuffix = adminArchiveViewMode === 'archive' ? '_HISTORICO' : '';
    const dateStr = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `REPORTE_SEMANAL_EPC_CARABOBO${modeSuffix}${weekSuffix}_${dateStr}.xlsx`);
    showToast('Archivo Excel (.xlsx) descargado correctamente.', 'success');
  } catch (err) {
    console.error('Error exportando Excel:', err);
    showToast('Error al generar el archivo Excel.', 'error');
  }
};

function getSupabaseConfig() {
  const cfg = window.EPC_CLOUD_CONFIG || {};
  const url = (cfg.supabaseUrl || '').trim().replace(/\/$/, '');
  const key = (cfg.supabaseAnonKey || '').trim();
  const table = (cfg.supabaseTable || 'reportes_semanales').trim();
  if (!url || !key) return null;
  return { url, key, table };
}

function mergeReportsLists(incomingList, currentList) {
  const mergedMap = new Map();

  // Conservar todos los registros históricos, los de hoy y los nuevos sin sobrescribir ni borrar cargas previas
  [...(currentList || []), ...(incomingList || [])].forEach(item => {
    if (!item || !item.id) return;
    if (!mergedMap.has(item.id)) {
      mergedMap.set(item.id, item);
    }
  });

  return Array.from(mergedMap.values()).sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  );
}

async function pushReportToSupabase(record) {
  const sb = getSupabaseConfig();
  if (!sb || !record) return false;
  try {
    const res = await fetch(`${sb.url}/rest/v1/${sb.table}`, {
      method: 'POST',
      headers: {
        'apikey': sb.key,
        'Authorization': `Bearer ${sb.key}`,
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({
        id: record.id,
        payload: record,
        creado_en: record.createdAt || new Date().toISOString()
      })
    });
    return res.ok;
  } catch (e) {
    console.warn('Error enviando reporte a Supabase:', e);
    return false;
  }
}

async function deleteReportFromSupabase(reportId) {
  const sb = getSupabaseConfig();
  if (!sb || !reportId) return;
  try {
    await fetch(`${sb.url}/rest/v1/${sb.table}?id=eq.${encodeURIComponent(reportId)}`, {
      method: 'DELETE',
      headers: {
        'apikey': sb.key,
        'Authorization': `Bearer ${sb.key}`
      }
    });
  } catch (e) {
    console.warn('Error eliminando reporte en Supabase:', e);
  }
}

let lastSupabaseSyncError = '';

async function fetchReportsFromSupabase() {
  const sb = getSupabaseConfig();
  if (!sb) {
    lastSupabaseSyncError = 'Sin configuración de Supabase';
    return null;
  }
  try {
    const allRows = [];
    const pageSize = 1000;
    let offset = 0;

    while (offset < 20000) {
      let res = await fetch(`${sb.url}/rest/v1/${sb.table}?select=*&order=creado_en.desc`, {
        method: 'GET',
        headers: {
          'apikey': sb.key,
          'Authorization': `Bearer ${sb.key}`,
          'Range-Unit': 'items',
          'Range': `${offset}-${offset + pageSize - 1}`
        }
      });
      if (!res.ok) {
        res = await fetch(`${sb.url}/rest/v1/${sb.table}?select=*&order=created_at.desc`, {
          method: 'GET',
          headers: {
            'apikey': sb.key,
            'Authorization': `Bearer ${sb.key}`,
            'Range-Unit': 'items',
            'Range': `${offset}-${offset + pageSize - 1}`
          }
        });
      }
      if (!res.ok) {
        lastSupabaseSyncError = `HTTP ${res.status}`;
        return null;
      }
      const rows = await res.json();
      if (!Array.isArray(rows) || rows.length === 0) break;

      rows.forEach(r => {
        if (!r) return;
        const rawPayload = (r.payload && typeof r.payload === 'object')
          ? r.payload
          : ((r['carga útil'] && typeof r['carga útil'] === 'object') ? r['carga útil'] : {});
        const tsCol = r.creado_en || r.created_at || '';
        allRows.push({
          ...rawPayload,
          id: r.id || rawPayload.id,
          createdAt: rawPayload.createdAt || tsCol || ''
        });
      });

      if (rows.length < pageSize) break;
      offset += pageSize;
    }

    lastSupabaseSyncError = '';
    return allRows;
  } catch (e) {
    lastSupabaseSyncError = e && e.message ? e.message : 'Error de red';
    console.warn('Error leyendo reportes de Supabase:', e);
    return null;
  }
}

window.syncCloudReportsNow = async function (notify = false) {
  let updated = false;
  const noteEl = document.getElementById('firebase-status-note');

  const sbData = await fetchReportsFromSupabase();
  if (Array.isArray(sbData)) {
    const merged = mergeReportsLists(sbData, allReports);
    saveReportsToStorage(merged);
    updated = true;
    if (noteEl) {
      noteEl.textContent = 'Sincronización en nube (Supabase) activa en todos los dispositivos.';
    }
  }

  if (fbDb) {
    try {
      const { collection, getDocs } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
      const repSnap = await getDocs(collection(fbDb, 'artifacts', fbAppId, 'public', 'data', 'reportes_semanales'));
      const cloudReports = repSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      const merged = mergeReportsLists(cloudReports, allReports);
      saveReportsToStorage(merged);
      updated = true;
    } catch (e) {
      console.warn('Error leyendo reportes de Firebase:', e);
    }
  }

  if (updated && isCreatorAuthenticated) {
    updateAdminStats();
    renderAdminTable();
  }

  if (notify) {
    if (updated) {
      const currentCnt = allReports.filter(r => !isHistoricalReport(r)).length;
      const archiveCnt = allReports.filter(r => isHistoricalReport(r)).length;
      showToast(`Sincronizado: ${allReports.length} reportes en total (${currentCnt} actuales, ${archiveCnt} históricos).`, 'success');
    } else {
      showToast(`No se pudo leer desde la nube (${lastSupabaseSyncError || 'verifique conexión o permisos RLS en Supabase'}).`, 'error');
    }
  }
};

async function initOptionalFirebase() {
  const noteEl = document.getElementById('firebase-status-note');
  try {
    if (typeof __firebase_config === 'undefined' || !__firebase_config) return;
    const cfg = JSON.parse(__firebase_config);
    if (!cfg || !cfg.apiKey) return;

    fbAppId = typeof __app_id !== 'undefined' ? __app_id : 'epc-carabobo-semanal';
    const { initializeApp } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js");
    const { getAuth, signInAnonymously, signInWithCustomToken } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js");
    const { getFirestore, doc, getDoc, onSnapshot, collection } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");

    const app = initializeApp(cfg);
    fbAuth = getAuth(app);
    fbDb = getFirestore(app);

    if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
      await signInWithCustomToken(fbAuth, __initial_auth_token);
    } else {
      await signInAnonymously(fbAuth);
    }

    const ownerRef = doc(fbDb, 'artifacts', fbAppId, 'public', 'data', 'config', 'owner');
    const ownerSnap = await getDoc(ownerRef);
    if (ownerSnap.exists()) {
      const cloudOwner = ownerSnap.data();
      if (!creatorConfig) {
        saveCreatorConfigToStorage(cloudOwner);
      } else {
        const lockedOwner = {
          ...cloudOwner,
          name: creatorConfig.name || cloudOwner.name,
          email: creatorConfig.email || cloudOwner.email,
          pin: creatorConfig.pin || cloudOwner.pin,
          masterKey: creatorConfig.masterKey || cloudOwner.masterKey,
          authorizedDeviceId: creatorConfig.authorizedDeviceId || cloudOwner.authorizedDeviceId,
          authorizedDeviceLabel: creatorConfig.authorizedDeviceLabel || cloudOwner.authorizedDeviceLabel
        };
        saveCreatorConfigToStorage(lockedOwner);
      }
    }

    onSnapshot(ownerRef, (snap) => {
      if (!snap.exists()) return;
      const liveOwner = snap.data();
      saveCreatorConfigToStorage(liveOwner);
      const valid = evaluateExclusiveSession();
      if (isCreatorAuthenticated && !valid) {
        isCreatorAuthenticated = false;
        persistLocalSessionId('');
        refreshCreatorUI();
        showToast('Sesión cerrada automáticamente porque se inició sesión o cambió el Creador Principal en otro dispositivo.', 'warning');
      } else {
        refreshCreatorUI();
      }
    });

    const reportsColRef = collection(fbDb, 'artifacts', fbAppId, 'public', 'data', 'reportes_semanales');
    onSnapshot(reportsColRef, (repSnap) => {
      const cloudReports = repSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      const mergedList = mergeReportsLists(cloudReports, allReports);
      saveReportsToStorage(mergedList);
      if (isCreatorAuthenticated) {
        updateAdminStats();
        renderAdminTable();
      }
    });

    if (noteEl) {
      noteEl.textContent = 'Respaldo local + sincronización en nube activa.';
    }
    refreshCreatorUI();
  } catch (err) {
    console.info('Ejecutando en modo autónomo local:', err);
  }
}

async function syncOwnerToFirebaseIfPossible(cfg) {
  if (!fbDb || !cfg) return;
  try {
    const { doc, setDoc } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
    await setDoc(doc(fbDb, 'artifacts', fbAppId, 'public', 'data', 'config', 'owner'), cfg);
  } catch (e) {}
}

async function syncReportToFirebaseIfPossible(record) {
  if (!fbDb || !record) return;
  try {
    const { doc, setDoc } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
    await setDoc(doc(fbDb, 'artifacts', fbAppId, 'public', 'data', 'reportes_semanales', record.id), record);
  } catch (e) {}
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

let __epcBooted = false;
function bootEpcApp() {
  if (__epcBooted) return;
  __epcBooted = true;
  initFormUI();
  applyFormScheduleState();
  refreshCreatorUI();
  initOptionalFirebase();
  syncCloudReportsNow(false);
  setInterval(() => {
    applyFormScheduleState();
    if (document.getElementById('admin-dashboard') && isCreatorAuthenticated) {
      syncCloudReportsNow(false);
    }
  }, 15000);
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootEpcApp);
} else {
  bootEpcApp();
}
