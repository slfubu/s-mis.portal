// A browser-stored token is only a credential for server validation, not proof of access.
let activeSession = null;
let pendingTouch = null;
let monitoringStarted = false;

function storageGet_(key) {
    try { return sessionStorage.getItem(key); } catch (_) { return null; }
}
function storageSet_(key, value) {
    try { sessionStorage.setItem(key, value); } catch (_) { /* memory-only session */ }
}
function storageRemove_(key) {
    try { sessionStorage.removeItem(key); } catch (_) {}
}
function validToken_(token) {
    return typeof token === 'string' && /^[A-Za-z0-9_-]{40,160}$/.test(token);
}
function getStoredSession() {
    return activeSession;
}
function readSessionCandidate_() {
    try {
        const value = JSON.parse(storageGet_(SESSION_KEY) || 'null');
        if (!value || !validToken_(value.portalToken) ||
            !Number.isFinite(value.lastActivity) || value.lastActivity > Date.now()) return null;
        return {portalToken: value.portalToken, lastActivity: value.lastActivity};
    } catch (_) { return null; }
}
function persistSession_() {
    if (!activeSession) return;
    // No client-controlled role or permissions are restored from storage.
    storageSet_(SESSION_KEY, JSON.stringify({
        portalToken: activeSession.portalToken, lastActivity: activeSession.lastActivity
    }));
}
function validIdentity_(response) {
    return response && response.success === true &&
        typeof response.username === 'string' && response.username.length > 0 &&
        typeof response.role === 'string' && response.role.length > 0 &&
        response.permissions && typeof response.permissions === 'object' &&
        !Array.isArray(response.permissions);
}
function assignIdentity_(session, response) {
    if (!validIdentity_(response)) throw new Error('Backend ยังไม่รองรับการตรวจสอบเซสชัน กรุณาอัปเดต Apps Script');
    session.name = String(response.name || '').trim();
    session.username = response.username;
    session.role = response.role.trim().toLowerCase();
    session.permissions = normalizeMenuPermissions(response.permissions);
    const p=response.passwordPolicy||{};
    session.passwordPolicy={ready:p.ready===true,restricted:p.restricted===true,mustChange:p.mustChange===true,individual:p.individual===true,campaignActive:p.campaignActive===true,deadlineAt:Number.isFinite(p.deadlineAt)?p.deadlineAt:null};
}
function saveLoginSession(response) {
    if (!validToken_(response.portalToken)) throw new Error('Backend ไม่ได้ส่งเซสชันที่ถูกต้อง');
    const now = Date.now();
    const session = {portalToken: response.portalToken, lastActivity: now};
    assignIdentity_(session, response);
    activeSession = session;
    lastActivityWrite = now;
    lastServerTouch = now;
    persistSession_();
}
function clearLoginSession() {
    activeSession = null;
    pendingTouch = null;
    storageRemove_(SESSION_KEY);
    storageRemove_(SESSION_PAGE_KEY);
    storageRemove_(SESSION_TITLE_KEY);
    lastActivityWrite = 0;
    lastServerTouch = 0;
}
function isSessionExpired(session) {
    return !session || !Number.isFinite(session.lastActivity) ||
        session.lastActivity > Date.now() ||
        Date.now() - session.lastActivity >= SESSION_TIMEOUT_MS;
}
function isSessionRejected_(response) {
    return response && (response.code === 'SESSION_EXPIRED' || response.code === 'ACCOUNT_DISABLED');
}
function endRejectedSession_(response, session) {
    if (activeSession !== session) return;
    clearLoginSession();
    resetPortalToLogin();
    Swal.fire({icon: 'warning', title: 'กรุณายืนยันตัวตนใหม่',
        text: response.message || 'เซสชันหมดอายุหรือบัญชีไม่สามารถใช้งานได้'});
}
async function touchPortalServerSessionIfNeeded(session, force = false) {
    if (!session || activeSession !== session || isSessionExpired(session)) return false;
    if (pendingTouch) return pendingTouch;
    if (!force && Date.now() - lastServerTouch < SERVER_SESSION_TOUCH_INTERVAL_MS) return true;
    const task = (async () => {
        try {
            const response = await apiRequest('touchPortalSession', {portalToken: session.portalToken});
            if (activeSession !== session) return false;
            if (isSessionRejected_(response)) {
                endRejectedSession_(response, session);
                return false;
            }
            if (!validIdentity_(response)) {
                // A temporary server error must not extend the verified session.
                return false;
            }
            if (isSessionExpired(session)) {
                autoLogoutDueToInactivity();
                return false;
            }
            assignIdentity_(session, response);
            lastServerTouch = Date.now();
            updateIdentityUI_(session);
            return true;
        } catch (_) {
            return false;
        }
    })();
    pendingTouch = task;
    try { return await task; } finally { if (pendingTouch === task) pendingTouch = null; }
}
function updateSessionActivity(force = false) {
    const session = getStoredSession();
    if (!session) return;
    if (isSessionExpired(session)) { autoLogoutDueToInactivity(); return; }
    const now = Date.now();
    // Track trusted activity immediately; throttle storage writes only.
    session.lastActivity = now;
    if (force || now - lastActivityWrite >= ACTIVITY_UPDATE_INTERVAL_MS) {
        persistSession_();
        lastActivityWrite = now;
        void touchPortalServerSessionIfNeeded(session);
    }
}
function updateIdentityUI_(session) {
    document.getElementById('displayUserName').textContent = session.name
        ? ' ออกจากระบบ (' + session.name + ')' : ' ออกจากระบบ';
    applyMenuPermissions(session);
    if(typeof updatePasswordState_==='function')updatePasswordState_(session);
}
function showPortalFromSession(session) {
    if (!session || session !== activeSession || isSessionExpired(session)) {
        clearLoginSession();
        resetPortalToLogin();
        return;
    }
    document.getElementById('login-section').style.display = 'none';
    document.getElementById('portal-section').style.display = 'flex';
    document.querySelectorAll('.page-section').forEach(el => el.classList.remove('active'));
    document.getElementById('page-home').classList.add('active');
    setPortalHeading_('Applications', 'fa-th-large');
    document.getElementById('btnBack').style.display = 'none';
    historyStack = ['page-home'];
    titleStack = ['Applications'];
    updateIdentityUI_(session);
}
function resetPortalToLogin() {
    if(typeof clearPasswordForms_==='function')clearPasswordForms_();
    document.getElementById('portal-section').style.display = 'none';
    // Let the existing responsive CSS select flex or block layout.
    document.getElementById('login-section').style.removeProperty('display');
    document.getElementById('password').value = '';
    document.getElementById('password').type = 'password';
    const toggle = document.getElementById('togglePassword');
    toggle.classList.remove('fa-eye-slash');
    toggle.classList.add('fa-eye');
    toggle.setAttribute('aria-pressed', 'false');
    historyStack = ['page-home'];
    titleStack = ['Applications'];
    document.querySelectorAll('.page-section').forEach(el => el.classList.remove('active'));
    document.getElementById('page-home').classList.add('active');
    setPortalHeading_('Applications', 'fa-th-large');
    document.getElementById('btnBack').style.display = 'none';
}
function autoLogoutDueToInactivity() {
    const session = getStoredSession();
    if (!session) return;
    clearLoginSession();
    resetPortalToLogin();
    void apiRequest('revokePortalSession', {portalToken: session.portalToken}).catch(() => {});
    Swal.fire({icon: 'info', title: 'สิ้นสุดระยะเวลาการใช้งานระบบ',
        text: 'ระบบออกจากระบบอัตโนมัติเนื่องจากไม่มีการใช้งานต่อเนื่องเป็นเวลา 15 นาที\nกรุณายืนยันตัวตนอีกครั้ง'});
}
function checkSessionTimeout() {
    const session = getStoredSession();
    if (session && isSessionExpired(session)) autoLogoutDueToInactivity();
}
function startSessionMonitoring() {
    if (monitoringStarted) return;
    monitoringStarted = true;
    sessionCheckTimer = setInterval(checkSessionTimeout, 15 * 1000);
    ['mousedown', 'keydown', 'scroll', 'touchstart', 'click'].forEach(eventName => {
        document.addEventListener(eventName, e => {
            if (e.isTrusted) updateSessionActivity();
        }, {passive: true});
    });
    document.addEventListener('visibilitychange', () => {
        checkSessionTimeout();
        if (document.visibilityState === 'hidden') persistSession_();
    });
    window.addEventListener('pagehide', persistSession_);
}
async function restoreSessionOnLoad() {
    const candidate = readSessionCandidate_();
    try {
        if (candidate && !isSessionExpired(candidate)) {
            const response = await apiRequest('touchPortalSession', {portalToken: candidate.portalToken});
            if (!validIdentity_(response)) {
                clearLoginSession();
                resetPortalToLogin();
                Swal.fire({icon: 'warning', title: 'กรุณายืนยันตัวตนใหม่',
                    text: response.message || 'ไม่สามารถตรวจสอบเซสชันเดิมได้ กรุณาเข้าสู่ระบบใหม่'});
                return;
            }
            if (isSessionExpired(candidate)) {
                clearLoginSession();
                resetPortalToLogin();
                return;
            }
            assignIdentity_(candidate, response);
            activeSession = candidate;
            lastActivityWrite = candidate.lastActivity;
            lastServerTouch = Date.now();
            persistSession_();
            showPortalFromSession(candidate);
        } else {
            clearLoginSession();
            resetPortalToLogin();
        }
    } catch (_) {
        clearLoginSession();
        resetPortalToLogin();
        Swal.fire({icon: 'error', title: 'ตรวจสอบเซสชันไม่สำเร็จ',
            text: 'ไม่สามารถเชื่อมต่อ Backend ได้ กรุณาลองเข้าสู่ระบบอีกครั้ง'});
    } finally {
        document.body.classList.remove('session-checking');
        startSessionMonitoring();
    }
}
