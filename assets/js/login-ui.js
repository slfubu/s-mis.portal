         
        function togglePasswordVisibility() {
            const passwordEl = document.getElementById('password');
            const toggleIcon = document.getElementById('togglePassword');
            if (passwordEl.type === 'password') {
                passwordEl.type = 'text';
                toggleIcon.classList.replace('fa-eye', 'fa-eye-slash');
                toggleIcon.setAttribute('aria-pressed', 'true');
            } else {
                passwordEl.type = 'password';
                toggleIcon.classList.replace('fa-eye-slash', 'fa-eye');
                toggleIcon.setAttribute('aria-pressed', 'false');
            }
        }


         
        function switchAuthMethod(method) {
            const isPassword = method === 'password';
            document.getElementById('authPasswordPane').classList.toggle('active', isPassword);
            document.getElementById('authThaIDPane').classList.toggle('active', !isPassword);
            document.getElementById('authPasswordBtn').classList.toggle('active', isPassword);
            document.getElementById('authThaIDBtn').classList.toggle('active', !isPassword);
            document.getElementById('authPasswordBtn').setAttribute('aria-selected', isPassword ? 'true' : 'false');
            document.getElementById('authThaIDBtn').setAttribute('aria-selected', isPassword ? 'false' : 'true');
        }

        function showForgotPasswordInfo() {
            Swal.fire({
                icon: 'info',
                title: 'ลืมรหัสผ่าน',
                text: 'กรุณาติดต่อผู้ดูแลระบบ งานสวัสดิการนักศึกษา\nโทร. 045-353000 ต่อ 1210',
                confirmButtonText: 'ตกลง'
            });
        }

        function showLoginGuide() {
            Swal.fire({
                icon: 'info',
                title: 'คำแนะนำการเข้าสู่ระบบ',
                text: '1) เลือกวิธียืนยันตัวตน\n2) หากใช้รหัสผ่าน ให้กรอก Username และ Password\n3) หากเลือก ThaID ระบบจะแจ้งว่าส่วนนี้ยังไม่เปิดให้ใช้งาน',
                confirmButtonText: 'เข้าใจแล้ว'
            });
        }
         
        function handleThaIDLogin() {
            Swal.fire({
                icon: 'info',
                title: 'ระบบยังไม่เปิดให้ใช้งาน',
                text: 'ขออภัย ขณะนี้การยืนยันตัวตนผ่าน ThaID ยังไม่เปิดให้ใช้งานในส่วนนี้\nหากมีการเปิดใช้งานจะแจ้งให้ทราบอีกครั้ง',
                confirmButtonText: 'รับทราบ'
            });
        }

         
