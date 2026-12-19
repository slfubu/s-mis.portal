// A6 — password changes and administrator campaigns, never persist password inputs.
let a6Busy=false;
function clearPasswordForms_(){
    ['a6Old','a6New','a6Confirm','a6AdminPassword'].forEach(id=>{const e=document.getElementById(id);if(e)e.value='';});
}
function passwordDeadlineLabel_(ms){
    return Number.isFinite(ms)?new Date(ms-1).toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Bangkok'}):'';
}
function updatePasswordState_(session){
    const p=session.passwordPolicy||{}, banner=document.getElementById('a6HomeNotice'),status=document.getElementById('a6Status'),
        admin=document.getElementById('a6AdminPanel'),form=document.getElementById('a6ChangeForm'),policyStatus=document.getElementById('a6PolicyStatus');
    const message=p.individual?'บัญชีของคุณต้องเปลี่ยนรหัสผ่านก่อนใช้งานระบบอื่น':
        p.mustChange&&p.deadlineAt?(p.restricted?'ครบกำหนดเปลี่ยนรหัสผ่านแล้ว ':'กรุณาเปลี่ยนรหัสผ่านภายใน ')+passwordDeadlineLabel_(p.deadlineAt):'';
    banner.hidden=!message;banner.textContent=message;
    status.textContent=!p.ready?'ยังไม่ได้ตั้งค่าเมนู A6 กรุณาติดต่อผู้ดูแลระบบ':message||'คุณสามารถเปลี่ยนรหัสผ่านบัญชีของตนเองได้';
    form.querySelectorAll('input,button').forEach(e=>e.disabled=!p.ready||a6Busy);
    admin.hidden=!(p.ready&&session.role==='admin'&&!p.restricted);
    if(admin.hidden)document.getElementById('a6AdminPassword').value='';
    policyStatus.textContent=p.campaignActive?'นโยบายส่วนกลางเปิดใช้งาน: กำหนดภายใน '+passwordDeadlineLabel_(p.deadlineAt):'ยังไม่มีนโยบายบังคับเปลี่ยนรหัสผ่านส่วนกลาง';
    document.getElementById('a6CancelPolicy').disabled=!p.campaignActive||a6Busy;
    if(p.restricted&&!document.getElementById('page-password').classList.contains('active'))openPasswordPage_();
    if(p.restricted)document.getElementById('btnBack').style.display='none';
}
function openPasswordPage_(){
    const session=getStoredSession();if(!session||!hasMenuAccess(session,'A6'))return;
    if(!document.getElementById('page-password').classList.contains('active')){
        clearPasswordForms_();goToPage('page-password','A6 เปลี่ยนรหัสผ่านด้วยตนเอง');
    }
    if(session.passwordPolicy?.restricted)document.getElementById('btnBack').style.display='none';
}
function a6Result_(message,icon='warning'){
    return Swal.fire({icon,title:icon==='success'?'ดำเนินการสำเร็จ':'ตรวจสอบข้อมูล',text:message});
}
function a6Begin_(){
    if(a6Busy)return false;
    a6Busy=true;
    ['a6SavePassword','a6StartPolicy','a6CancelPolicy'].forEach(id=>document.getElementById(id).disabled=true);
    return true;
}
function a6End_(){
    a6Busy=false;const s=getStoredSession();
    if(s){updatePasswordState_(s);document.getElementById('a6StartPolicy').disabled=!s.passwordPolicy?.ready||s.role!=='admin'||s.passwordPolicy?.restricted;}
}
async function submitPasswordChange_(event){
    event.preventDefault();
    const session=getStoredSession();if(!session||isSessionExpired(session)||a6Busy)return;
    const currentPassword=document.getElementById('a6Old').value,newPassword=document.getElementById('a6New').value,confirmPassword=document.getElementById('a6Confirm').value;
    if(newPassword!==confirmPassword){await a6Result_('รหัสผ่านใหม่และการยืนยันไม่ตรงกัน');return;}
    if(!a6Begin_())return;
    clearPasswordForms_();
    try{
        const r=await apiRequest('changePassword',{portalToken:session.portalToken,currentPassword,newPassword,confirmPassword});
        if(getStoredSession()!==session)return;
        if(isSessionRejected_(r)){endRejectedSession_(r,session);return;}
        if(!r.success){await a6Result_(r.message||'ไม่สามารถเปลี่ยนรหัสผ่านได้');return;}
        clearLoginSession();resetPortalToLogin();
        await a6Result_((r.message||'เปลี่ยนรหัสผ่านสำเร็จ กรุณาเข้าสู่ระบบใหม่')+(r.auditRecorded===false?' (ไม่สามารถบันทึกประวัติได้ กรุณาแจ้งผู้ดูแลระบบ)':''),r.metadataSaved===false?'warning':'success');
    }catch(_){if(getStoredSession()===session)await a6Result_('ไม่สามารถยืนยันผลการเปลี่ยนรหัสผ่านได้ หากดำเนินการไปแล้ว กรุณาลองเข้าสู่ระบบด้วยรหัสใหม่');}
    finally{a6End_();}
}
async function submitPasswordPolicy_(enabled,event){
    if(event)event.preventDefault();
    const session=getStoredSession();
    if(!session||session.role!=='admin'||session.passwordPolicy?.restricted||a6Busy)return;
    const deadline=document.getElementById('a6Deadline').value;
    const currentPassword=document.getElementById('a6AdminPassword').value;
    if(!currentPassword||(enabled&&!deadline)){await a6Result_('กรุณากรอกข้อมูลให้ครบถ้วน');return;}
    if(!a6Begin_())return;
    try{
        const confirm=await Swal.fire({icon:'warning',title:enabled?'เริ่มรอบบังคับเปลี่ยนรหัสผ่านใหม่?':'ยกเลิกนโยบายส่วนกลาง?',
            text:enabled?'ผู้ใช้งานที่ยังไม่ได้เปลี่ยนรหัสในรอบใหม่นี้จะถูกจำกัดให้เข้าได้เฉพาะ A6 เมื่อครบกำหนด รวมทั้งผู้ดูแลระบบ':'ผู้ที่มี forceChangePassword = TRUE ยังคงต้องเปลี่ยนรหัสผ่าน',
            showCancelButton:true,confirmButtonText:'ยืนยัน',cancelButtonText:'ยกเลิก'});
        if(!confirm.isConfirmed||getStoredSession()!==session)return;
        document.getElementById('a6AdminPassword').value='';
        const r=await apiRequest('setPasswordPolicy',{portalToken:session.portalToken,currentPassword,enabled,deadline});
        if(getStoredSession()!==session)return;
        if(isSessionRejected_(r)){endRejectedSession_(r,session);return;}
        if(!r.success){await a6Result_(r.message||'บันทึกนโยบายไม่สำเร็จ');return;}
        await touchPortalServerSessionIfNeeded(session,true);
        await a6Result_((r.message||'บันทึกนโยบายสำเร็จ')+(r.auditRecorded===false?' (บันทึกประวัติไม่สำเร็จ)':''),'success');
    }catch(_){if(getStoredSession()===session)await a6Result_('ไม่สามารถยืนยันผลการบันทึกนโยบายได้ กรุณาตรวจสอบสถานะอีกครั้ง');}
    finally{document.getElementById('a6AdminPassword').value='';a6End();}
}
document.addEventListener('DOMContentLoaded',()=>{
    document.getElementById('a6ChangeForm').addEventListener('submit',submitPasswordChange_);
    document.getElementById('a6PolicyForm').addEventListener('submit',e=>void submitPasswordPolicy_(true,e));
    document.getElementById('a6CancelPolicy').addEventListener('click',e=>void submitPasswordPolicy_(false,e));
});
