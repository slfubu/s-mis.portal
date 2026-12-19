let loginPending = false;
let logoutPending = false;
async function handleLogin() {
    if (loginPending || getStoredSession()) return;
    const username = document.getElementById('username').value.trim();
    const passwordEl = document.getElementById('password');
    const password = passwordEl.value;
    const loginBtn = document.getElementById('loginBtn');
    if (!username || !password.trim()) {
        Swal.fire({icon: 'warning', title: 'กรุณากรอกข้อมูลให้ครบถ้วน',
            text: 'กรุณาระบุรหัสผู้ใช้งานและรหัสผ่าน'});
        return;
    }
    loginPending = true;
    loginBtn.disabled = true;
    Swal.fire({title: 'กำลังตรวจสอบ', text: 'ระบบกำลังยืนยันบัญชีผู้ใช้งาน',
        allowOutsideClick: false, allowEscapeKey: false, didOpen: () => Swal.showLoading()});
    try {
        const response = await apiRequest('checkLogin', {username, password});
        if (response.success === true) {
            saveLoginSession(response);
            passwordEl.value = '';
            passwordEl.type = 'password';
            const toggle = document.getElementById('togglePassword');
            toggle.classList.remove('fa-eye-slash');
            toggle.classList.add('fa-eye');
            toggle.setAttribute('aria-pressed', 'false');
            await Swal.fire({icon: 'success', title: 'เข้าสู่ระบบสำเร็จ',
                text: 'ยินดีต้อนรับ ' + getStoredSession().name, timer: 900, showConfirmButton: false});
            showPortalFromSession(getStoredSession());
        } else {
            const wait = response.code === 'RATE_LIMITED' && Number.isFinite(response.retryAfterSeconds)
                ? ' (ประมาณ ' + Math.ceil(response.retryAfterSeconds / 60) + ' นาที)' : '';
            Swal.fire({icon: 'error', title: 'ไม่สามารถเข้าสู่ระบบได้',
                text: (response.message || 'ไม่สามารถยืนยันบัญชีผู้ใช้งานได้') + wait});
        }
    } catch (error) {
        Swal.fire({icon: 'error', title: 'เกิดข้อผิดพลาด',
            text: error.message || 'ไม่สามารถติดต่อฐานข้อมูลได้ กรุณาลองใหม่'});
    } finally {
        loginPending = false;
        loginBtn.disabled = false;
    }
}
async function handleLogout() {
    if (logoutPending) return;
    const session = getStoredSession();
    if (!session) return;
    logoutPending = true;
    try {
        const result = await Swal.fire({title: 'ยืนยันการออกจากระบบ', icon: 'warning',
            showCancelButton: true, confirmButtonText: 'ออกจากระบบ', cancelButtonText: 'ยกเลิก'});
        if (!result.isConfirmed || getStoredSession() !== session) return;
        // Sign out locally immediately; a delayed API response cannot restore the UI.
        clearLoginSession();
        resetPortalToLogin();
        try {
            const response = await apiRequest('revokePortalSession', {portalToken: session.portalToken});
            if (!response.success) throw new Error('Revoke rejected');
        } catch (_) {
            if (!getStoredSession() && !loginPending) {
                Swal.fire({icon: 'warning', title: 'ออกจากระบบบนอุปกรณ์นี้แล้ว',
                    text: 'ยังไม่สามารถยืนยันการยกเลิกเซสชันที่เซิร์ฟเวอร์ได้ เซสชันเดิมจะหมดอายุตามเวลาที่กำหนด'});
            }
        }
    } finally { logoutPending = false; }
}
