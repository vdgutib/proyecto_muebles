import os
import logging
from dotenv import load_dotenv

# Cargar variables desde el archivo .env
load_dotenv()

logger = logging.getLogger(__name__)


class Config:
    APP_ENV = os.getenv('APP_ENV', 'production').lower()  # 'development' solo en el equipo del desarrollador
    DB_HOST = os.getenv('DB_HOST', 'localhost')
    DB_USER = os.getenv('DB_USER', 'root')
    DB_PASSWORD = os.getenv('DB_PASSWORD', '')
    DB_NAME = os.getenv('DB_NAME', 'tienda_muebles')
    DB_PORT = int(os.getenv('DB_PORT', 3306))

    DB_CONFIG = {
        'host': DB_HOST,
        'port': DB_PORT,
        'user': DB_USER,
        'password': DB_PASSWORD,
        'database': DB_NAME
    }

    BATCH_CHUNK_SIZE = int(os.getenv('BATCH_CHUNK_SIZE', 500))

    JWT_SECRET_KEY = os.getenv('JWT_SECRET_KEY')
    if not JWT_SECRET_KEY:
        JWT_SECRET_KEY = os.urandom(32).hex()
        logger.warning(
            "JWT_SECRET_KEY no está definido en el .env. Se generó una clave "
            "temporal en memoria: TODOS los tokens emitidos se invalidarán "
            "al reiniciar el servidor. Define JWT_SECRET_KEY en tu .env "
            "antes de pasar a producción."
        )

    JWT_ACCESS_TOKEN_EXPIRES_MIN = int(os.getenv('JWT_ACCESS_TOKEN_EXPIRES_MIN', 30))
    # Cookie con Secure: activar (true) cuando el sitio se sirva por HTTPS
    JWT_COOKIE_SECURE = os.getenv('JWT_COOKIE_SECURE', 'false').lower() == 'true'

    # Origenes permitidos por CORS (lista separada por comas)
    CORS_ORIGINS = [o.strip() for o in os.getenv(
        'CORS_ORIGINS',
        'http://localhost,http://localhost:5500,http://127.0.0.1:5500,http://localhost:8080,http://127.0.0.1:8080'
    ).split(',') if o.strip()]

    MAX_CONTENT_LENGTH = int(os.getenv('MAX_CONTENT_LENGTH_MB', 25)) * 1024 * 1024
    BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    IMAGENES_DIR = os.path.join(BASE_DIR, 'backend', 'static', 'imagenes')
    EXTENSIONES_IMAGEN_PERMITIDAS = {'jpg', 'jpeg', 'png', 'webp'}

    # Usuario de BD distinto (con permisos DDL) solo para migraciones
    DB_MIGRATION_CONFIG = dict(
        DB_CONFIG,
        user=os.getenv('DB_MIGRATION_USER', DB_USER),
        password=os.getenv('DB_MIGRATION_PASSWORD', DB_PASSWORD),
    )

    @classmethod
    def validar_produccion(cls):
        """En produccion la app se niega a arrancar con una BD mal configurada (V-16)."""
        if cls.APP_ENV != 'production':
            return
        if cls.DB_USER.lower() == 'root' or not cls.DB_PASSWORD:
            raise RuntimeError(
                "Configuración insegura: en producción DB_USER no puede ser 'root' "
                "y DB_PASSWORD no puede estar vacío. Cree un usuario de mínimo privilegio "
                "(scripts/crear_usuario_app.sql)."
            )
        if not os.getenv('JWT_SECRET_KEY'):
            raise RuntimeError("En producción JWT_SECRET_KEY debe estar definido en el .env.")
