# Sistema de Gestión y Ventas de Muebles

Plataforma web desarrollada bajo arquitectura Cliente/Servidor (MVC Desacoplado) para la digitalización de operaciones comerciales y operativas de un emprendimiento de armado de muebles. Proyecto estructurado para el módulo de Práctica Intermedia (CFT San Agustín).

## Características Principales

*   **Catálogo Dinámico:** Visualización y filtrado de muebles propios, externos y servicios de armado.
*   **Gestión de Inventario:** Sincronización automatizada mediante la carga de archivos Excel estandarizados.
*   **Herramienta de Despiece:** Módulo de cálculo matemático para la obtención de dimensiones de corte de material.
*   **Captación de Clientes:** Formulario de solicitud de servicio vinculado a identificadores de productos.
*   **Seguridad:** Panel administrativo con autenticación por sesión (cookie HttpOnly + CSRF), dos roles (`superadmin` y `editor`), reautenticación para acciones críticas, registro de auditoría y límites de intentos. Detalle en la sección «Puesta en marcha segura».

## Stack Tecnológico

*   **Frontend:** HTML5, CSS3, JavaScript (Vanilla, Fetch API).
*   **Backend:** Python (Flask).
*   **Base de Datos:** SQL Relacional.

## Puesta en marcha segura

1.  Crear la base de datos con `backend/BD_muebles.txt` (es idempotente; no borra datos). Solo en desarrollo, `backend/scripts/reiniciar_bd_desarrollo.sql` la reinicia.
2.  Crear un usuario de BD de mínimo privilegio con `backend/scripts/crear_usuario_app.sql` (la app no usa `root`).
3.  Copiar las variables a `backend/.env` (no se versiona): `APP_ENV`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET_KEY` (obligatoria en producción), `CORS_ORIGINS`, `JWT_COOKIE_SECURE=true` si se usa HTTPS. En `APP_ENV=production` la aplicación no arranca con `root` o sin contraseña.
4.  Instalar dependencias fijadas: `pip install -r backend/requirements.txt`.
5.  Crear el administrador inicial (no existe ninguna contraseña por defecto): `python backend/scripts/crear_admin.py` (mínimo 15 caracteres; `--rol editor` para un editor).

**Roles:** `superadmin` puede además vaciar el catálogo (pide su contraseña de nuevo) y borrar definitivamente; `editor` puede cargar y editar contenido. Las acciones sensibles quedan en la tabla `auditoria`.

## Arquitectura y Estructura

El sistema implementa una separación física de responsabilidades operando mediante peticiones de red:

*   `/frontend`: Contiene las vistas, interfaces de usuario y recursos estáticos.
*   `/backend`: Contiene los controladores, lógica de negocio, validación de datos y acceso al repositorio de base de datos.

## Autores

*   Luis Barros (@LShadowFx)
*   Vicente Gutiérrez (@vdgutib)
*   Diego Araya (@ZennonGihub)
