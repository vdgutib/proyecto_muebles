const api = {

    // V-06: el JWT vive en una cookie HttpOnly (JavaScript no puede leerla ni robarla).
    // Para peticiones que modifican datos se envía el token CSRF (cookie legible) en una cabecera.
    leerCookie(nombre) {
        const par = document.cookie.split('; ').find(c => c.startsWith(nombre + '='));
        return par ? decodeURIComponent(par.slice(nombre.length + 1)) : null;
    },

    getAuthHeaders() {
        const csrf = this.leerCookie('csrf_access_token');
        return csrf ? { 'X-CSRF-TOKEN': csrf } : {};
    },

    async verificarSesion() {
        try {
            const response = await fetch(`${API_BASE_URL}/sesion`, { credentials: 'include' });
            if (!response.ok) return null;
            return await response.json();
        } catch (error) {
            return null;
        }
    },

    // Para las páginas de administración: si no hay sesión válida en el servidor, vuelve al login.
    async requerirSesion() {
        const sesion = await this.verificarSesion();
        if (!sesion || sesion.status !== 'success') {
            window.location.replace('login.html');
            return null;
        }
        return sesion;
    },

    async logout() {
        try {
            await fetch(`${API_BASE_URL}/logout`, {
                credentials: 'include',
                method: 'POST',
                credentials: 'include',
                headers: this.getAuthHeaders()
            });
        } catch (error) { /* sin conexión: igual se sale de la página */ }
    },

    async cerrarSesion(destino = 'login.html') {
        await this.logout();
        window.location.replace(destino);
    },

    async login(usuario, password) {
        try {
            const response = await fetch(`${API_BASE_URL}/login`, {
                credentials: 'include',
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ usuario, password })
            });
            const data = await response.json();
            if (!response.ok) {
                return { status: 'error', error: data.error, locked: response.status === 429 };
            }
            return data;
        } catch (error) {
            console.error('Error en el login:', error);
            return { status: 'error', error: error.message };
        }
    },

    async getMuebles() {
        try {
            const response = await fetch(`${API_BASE_URL}/muebles`, { credentials: 'include' });
            if (!response.ok) {
                let errorData = null;
                try {
                    errorData = await response.json();
                } catch (e) { }
                throw new Error((errorData && errorData.error) ? errorData.error : 'Ocurrió un error al cargar el catálogo');
            }
            return await response.json();
        } catch (error) {
            console.error('Error fetching muebles:', error);
            return { error: true, message: error.message };
        }
    },

    async uploadExcel(file) {
        const formData = new FormData();
        formData.append('archivo', file);
        try {
            const response = await fetch(`${API_BASE_URL}/subir-excel`, {
                credentials: 'include',
                method: 'POST',
                headers: this.getAuthHeaders(),
                body: formData
            });
            return await response.json();
        } catch (error) {
            console.error('Error uploading excel:', error);
            return { status: 'error', error: error.message };
        }
    },

    async subirImagenes(files, tipo = null) {
        const formData = new FormData();
        Array.from(files).forEach(file => formData.append('imagenes', file));
        if (tipo) {
            formData.append('tipo', tipo);
        }
        try {
            const response = await fetch(`${API_BASE_URL}/subir-imagenes`, {
                credentials: 'include',
                method: 'POST',
                headers: this.getAuthHeaders(),
                body: formData
            });
            return await response.json();
        } catch (error) {
            console.error('Error uploading images:', error);
            return { status: 'error', error: error.message };
        }
    },

    async calcularDespiece(data) {
        try {
            const response = await fetch(`${API_BASE_URL}/despiece`, {
                credentials: 'include',
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...this.getAuthHeaders()
                },
                body: JSON.stringify(data)
            });
            return await response.json();
        } catch (error) {
            console.error('Error calculando despiece:', error);
            return { status: 'error', error: error.message };
        }
    },

    async crearSolicitud(datos) {
        try {
            const response = await fetch(`${API_BASE_URL}/solicitudes`, {
                credentials: 'include',
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(datos)
            });
            return await response.json();
        } catch (error) {
            console.error('Error creando solicitud:', error);
            return { status: 'error', error: error.message };
        }
    },

    async limpiarBaseDatos(password) {
        try {
            const response = await fetch(`${API_BASE_URL}/muebles/limpiar`, {
                credentials: 'include',
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...this.getAuthHeaders() },
                body: JSON.stringify({ password })
            });
            return await response.json();
        } catch (error) {
            console.error('Error limpiando base de datos:', error);
            return { status: 'error', error: error.message };
        }
    },

    async getDestacados() {
        try {
            const response = await fetch(`${API_BASE_URL}/muebles/destacados`, { credentials: 'include' });
            if (!response.ok) {
                let errorData = null;
                try {
                    errorData = await response.json();
                } catch (e) { }
                throw new Error((errorData && errorData.error) ? errorData.error : 'Ocurrió un error al cargar los destacados');
            }
            return await response.json();
        } catch (error) {
            console.error('Error fetching destacados:', error);
            return { error: true, message: error.message };
        }
    },

    // ==========================
    // MUEBLES PROPIOS
    // ==========================
    async getCategoriasPropias() {
        try {
            const response = await fetch(`${API_BASE_URL}/categorias-propias`, { credentials: 'include' });
            if (!response.ok) throw new Error('Error al cargar categorías');
            return await response.json();
        } catch (error) {
            console.error(error);
            return { error: true, message: error.message };
        }
    },

    async createCategoriaPropia(nombre) {
        try {
            const response = await fetch(`${API_BASE_URL}/categorias-propias`, {
                credentials: 'include',
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...this.getAuthHeaders() },
                body: JSON.stringify({ nombre })
            });
            return await response.json();
        } catch (error) {
            return { status: 'error', error: error.message };
        }
    },

    async deleteCategoriaPropia(id) {
        try {
            const response = await fetch(`${API_BASE_URL}/categorias-propias/${id}`, {
                credentials: 'include',
                method: 'DELETE',
                headers: this.getAuthHeaders()
            });
            return await response.json();
        } catch (error) {
            return { status: 'error', error: error.message };
        }
    },

    async getMueblesPropios(activosSolo = true) {
        try {
            const query = activosSolo ? '' : '?activos=false';
            const response = await fetch(`${API_BASE_URL}/muebles-propios${query}`, {
                credentials: 'include',
                headers: this.getAuthHeaders()
            });
            if (!response.ok) throw new Error('Error al cargar muebles propios');
            return await response.json();
        } catch (error) {
            console.error(error);
            return { error: true, message: error.message };
        }
    },

    async createMueblePropio(data) {
        try {
            const response = await fetch(`${API_BASE_URL}/muebles-propios`, {
                credentials: 'include',
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...this.getAuthHeaders() },
                body: JSON.stringify(data)
            });
            return await response.json();
        } catch (error) {
            return { status: 'error', error: error.message };
        }
    },

    // Crea varios muebles de una categoria en una sola operacion (todos o ninguno)
    async createMueblesLote(data) {
        try {
            const response = await fetch(`${API_BASE_URL}/muebles-propios/lote`, {
                credentials: 'include',
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...this.getAuthHeaders() },
                body: JSON.stringify(data)
            });
            return await response.json();
        } catch (error) {
            return { status: 'error', error: error.message };
        }
    },

    async updateMueblePropio(id, data) {
        try {
            const response = await fetch(`${API_BASE_URL}/muebles-propios/${id}`, {
                credentials: 'include',
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', ...this.getAuthHeaders() },
                body: JSON.stringify(data)
            });
            return await response.json();
        } catch (error) {
            return { status: 'error', error: error.message };
        }
    },

    async deleteMueblePropio(id, fisico = false) {
        try {
            const response = await fetch(`${API_BASE_URL}/muebles-propios/${id}${fisico ? '?fisico=true' : ''}`, {
                credentials: 'include',
                method: 'DELETE',
                headers: this.getAuthHeaders()
            });
            return await response.json();
        } catch (error) {
            return { status: 'error', error: error.message };
        }
    }

};