document.addEventListener('DOMContentLoaded', async () => {
    // La sesión se valida en el servidor (cookie HttpOnly); no hay token en el navegador
    await api.requerirSesion();
    // La lógica de subida de archivos ahora se maneja en subidaArchivos.js
});

registrarAcciones({
    cerrarSesion: () => api.cerrarSesion('login.html'),
    volverInicio: () => api.cerrarSesion('home.html')
});
