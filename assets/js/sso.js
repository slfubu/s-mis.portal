// Fixed approved destinations; the server still independently authorizes every request.
const SSO_DESTINATIONS = Object.freeze({
    'ubu-jobstudent': {menuCode: 'A1', origin: 'https://slfubu.github.io', path: '/jobstudent/'},
    'ubu-enotesync': {menuCode: 'A2', origin: 'https://slfubu.github.io', path: '/e-notesync/'},
    'ubu-studentjobs-admin': {menuCode: 'A5', origin: 'https://slfubu.github.io', path: '/ubu-studentjobs/dashboard.html'},
    'ubu-scholarship': {menuCode: 'C1', origin: 'https://slfubu.github.io', path: '/ubu-scholarship/'}
});
const EXTERNAL_HOSTS = Object.freeze({A3: 'slfubu.github.io', A4: 'slfubu.github.io',
    B1: 'admin.cyf.or.th', B2: 'southyiaoya.moe.go.th'});
let openingSystem = false;
function validatedDestination_(response, menuCode, audience) {
    if (!response || typeof response.url !== 'string' || /[\s\\\x00-\x1f\x7f]/.test(response.url)) return null;
    try {
        const url = new URL(response.url);
        if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
        if (audience) {
            const target = SSO_DESTINATIONS[audience];
            if (!target || response.audience !== audience || target.menuCode !== menuCode ||
                url.origin !== target.origin || url.pathname !== target.path || url.search ||
                typeof response.ticket !== 'string' || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(response.ticket) ||
                url.hash !== '#sso=' + encodeURIComponent(response.ticket)) return null;
        } else if (!Object.prototype.hasOwnProperty.call(EXTERNAL_HOSTS, menuCode) ||
            response.menuCode !== menuCode || url.hostname !== EXTERNAL_HOSTS[menuCode] ||
            (menuCode === 'A4' && (url.pathname !== '/ubu-studentjobs/index.html' || url.search || url.hash))) {
            return null;
        }
        return url.href;
    } catch (_) { return null; }
}
async function openAuthorizedSystem_(event, menuCode, audience) {
    if (event) event.preventDefault();
    if (openingSystem) return false;
    const session = getStoredSession();
    if (!session || isSessionExpired(session)) {
        if (session) autoLogoutDueToInactivity();
        else {
            resetPortalToLogin();
            Swal.fire({icon: 'warning', title: 'กรุณายืนยันตัวตนใหม่', text: 'กรุณาเข้าสู่ระบบอีกครั้ง'});
        }
        return false;
    }
    if (!hasMenuAccess(session, menuCode)) {
        Swal.fire({icon: 'warning', title: 'ไม่มีสิทธิ์เข้าใช้งาน', text: 'บัญชีนี้ไม่ได้รับสิทธิ์สำหรับเมนู ' + menuCode});
        return false;
    }
    openingSystem = true;
    let popup = null;
    try {
        // Synchronously open the tab from the user's click, then sever its opener.
        popup = window.open('about:blank', '_blank');
        if (popup) popup.opener = null;
        Swal.fire({title: 'กำลังเปิดระบบ', text: 'กำลังตรวจสอบสิทธิ์กับเซิร์ฟเวอร์',
            allowOutsideClick: false, allowEscapeKey: false, didOpen: () => Swal.showLoading()});
        const response = await apiRequest(audience ? 'createSsoTicket' : 'authorizeMenuOpen',
            audience ? {portalToken: session.portalToken, audience} : {portalToken: session.portalToken, menuCode});
        if (getStoredSession() !== session || isSessionExpired(session)) {
            if (popup && !popup.closed) popup.close();
            if (getStoredSession() === session) autoLogoutDueToInactivity();
            return false;
        }
        if (!response.success) {
            if (popup && !popup.closed) popup.close();
            if (isSessionRejected_(response)) endRejectedSession_(response, session);
            else {
                Swal.fire({icon: 'warning', title: 'ไม่สามารถเปิดระบบได้',
                    text: response.message || 'ไม่สามารถตรวจสอบสิทธิ์ได้'});
                if (['FORBIDDEN','PASSWORD_CHANGE_REQUIRED'].includes(response.code)) void touchPortalServerSessionIfNeeded(session, true);
            }
            return false;
        }
        const target = validatedDestination_(response, menuCode, audience);
        if (!target) throw new Error('ปลายทางไม่ตรงกับระบบที่กำหนด กรุณาติดต่อผู้ดูแลระบบ');
        Swal.close();
        if (popup && !popup.closed) popup.location.replace(target);
        else window.location.assign(target); // popup blocker fallback
    } catch (error) {
        if (popup && !popup.closed) popup.close();
        if (getStoredSession() === session) Swal.fire({icon: 'error', title: 'เชื่อมต่อระบบไม่สำเร็จ',
            text: error.message || 'กรุณาลองใหม่อีกครั้ง'});
    } finally { openingSystem = false; }
    return false;
}
function openInternalSystemSso(event, audience, menuCode) {
    if (!Object.prototype.hasOwnProperty.call(SSO_DESTINATIONS, audience) ||
        SSO_DESTINATIONS[audience].menuCode !== menuCode) return false;
    return openAuthorizedSystem_(event, menuCode, audience);
}
function openPermittedExternal(event, menuCode) {
    if (!Object.prototype.hasOwnProperty.call(EXTERNAL_HOSTS, menuCode)) return false;
    return openAuthorizedSystem_(event, menuCode, null);
}
function openJobStudentSso(event) { return openInternalSystemSso(event, 'ubu-jobstudent', 'A1'); }
function openENoteSyncSso(event) { return openInternalSystemSso(event, 'ubu-enotesync', 'A2'); }
function openStudentJobsAdminSso(event) { return openInternalSystemSso(event, 'ubu-studentjobs-admin', 'A5'); }
