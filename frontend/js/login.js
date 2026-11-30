document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    // Si llegamos al login con una sesión abierta, se cierra en el servidor (revoca el token)
    api.verificarSesion().then(sesion => { if (sesion && sesion.status === 'success') api.logout(); });

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const usuario = emailInput.value.trim();
        const password = passwordInput.value;   // L-06: la contraseña no se recorta

        if (!usuario || !password) {
            mostrarModalAdvertencia('Por favor ingrese usuario y contraseña');
            return;
        }

        const result = await api.login(usuario, password);
        const feedbackEl = document.getElementById('login-feedback');

        if (result.status === 'success') {
            // El token queda en una cookie HttpOnly; no se guarda nada en localStorage (V-06)
            window.location.href = 'panelAdmin.html';
        } else if (feedbackEl) {
            feedbackEl.style.display = 'block';
            const icono = document.createElement('i');
            if (result.locked) {
                feedbackEl.className = 'feedback-message locked';
                icono.className = 'bi bi-exclamation-triangle-fill';
            } else {
                feedbackEl.className = 'feedback-message';
                icono.className = 'bi bi-x-circle-fill';
            }
            feedbackEl.textContent = '';
            feedbackEl.append(icono, ' ', result.error || 'Usuario o contraseña incorrectos');
        } else {
            mostrarModalError(result.error || 'Error al iniciar sesión');
        }
    });

    const passIcon = document.querySelector('.pass-icon');
    if (passIcon) {
        passIcon.addEventListener('click', () => {
            if (passwordInput.type === 'password') {
                passwordInput.type = 'text';
                passIcon.classList.remove('bi-eye-fill');
                passIcon.classList.add('bi-eye-slash-fill');
            } else {
                passwordInput.type = 'password';
                passIcon.classList.remove('bi-eye-slash-fill');
                passIcon.classList.add('bi-eye-fill');
            }
        });
    }
});
