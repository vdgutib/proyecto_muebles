import logging
import time
import unicodedata
from werkzeug.security import check_password_hash, generate_password_hash
from flask_jwt_extended import create_access_token

from repositories.admin_repository import AdminRepository

logger = logging.getLogger(__name__)

# --- Control de intentos (V-11). Memoria de UN proceso: en multi-instancia usar Redis/BD. ---
VENTANA_SEG = 15 * 60
MAX_FALLOS_USUARIO = 5
MAX_FALLOS_IP = 20
MAX_ENTRADAS = 10000

_fallos = {}      # (usuario_normalizado, ip) -> {"n", "inicio", "bloqueo_hasta", "nivel"}
_fallos_ip = {}   # ip -> [timestamps]

# Hash ficticio para igualar el tiempo de respuesta cuando el usuario no existe
_HASH_FICTICIO = generate_password_hash("contrasena-ficticia-no-valida", method="scrypt")

MENSAJE_GENERICO = "Usuario o contraseña incorrectos."
MENSAJE_BLOQUEO = "Demasiados intentos. Inténtalo de nuevo más tarde."


def normalizar_usuario(nombre):
    """strip + casefold + sin acentos, para que 'Admin' y ' admin ' compartan contador."""
    nombre = unicodedata.normalize('NFKD', str(nombre).strip().casefold())
    return ''.join(c for c in nombre if not unicodedata.combining(c))


def _para_log(texto):
    """L-01: evita inyección de líneas falsas en el log."""
    return str(texto).replace('\r', '\\r').replace('\n', '\\n')[:100]


def _purgar(ahora):
    for clave in [k for k, v in _fallos.items()
                  if ahora - v["inicio"] > VENTANA_SEG and v["bloqueo_hasta"] < ahora]:
        del _fallos[clave]
    for ip in list(_fallos_ip):
        _fallos_ip[ip] = [t for t in _fallos_ip[ip] if ahora - t <= VENTANA_SEG]
        if not _fallos_ip[ip]:
            del _fallos_ip[ip]
    if len(_fallos) > MAX_ENTRADAS:
        _fallos.clear()
    if len(_fallos_ip) > MAX_ENTRADAS:
        _fallos_ip.clear()


def _espera_restante(clave, ip, ahora):
    espera = 0
    reg = _fallos.get(clave)
    if reg and reg["bloqueo_hasta"] > ahora:
        espera = reg["bloqueo_hasta"] - ahora
    if len(_fallos_ip.get(ip, [])) >= MAX_FALLOS_IP:
        espera = max(espera, VENTANA_SEG - (ahora - min(_fallos_ip[ip])))
    return int(espera) + 1 if espera > 0 else 0


def _registrar_fallo(clave, ip, ahora):
    reg = _fallos.get(clave)
    if not reg or (ahora - reg["inicio"] > VENTANA_SEG and reg["bloqueo_hasta"] < ahora):
        reg = {"n": 0, "inicio": ahora, "bloqueo_hasta": 0, "nivel": reg["nivel"] if reg else 0}
        _fallos[clave] = reg
    reg["n"] += 1
    _fallos_ip.setdefault(ip, []).append(ahora)
    if reg["n"] >= MAX_FALLOS_USUARIO:
        # bloqueo progresivo: 1, 2, 4, 8 ... hasta 15 minutos
        minutos = min(2 ** reg["nivel"], 15)
        reg["bloqueo_hasta"] = ahora + minutos * 60
        reg["nivel"] += 1
        reg["n"] = 0
        reg["inicio"] = ahora
        logger.warning("Bloqueo temporal (%d min) para usuario='%s' ip=%s",
                       minutos, _para_log(clave[0]), ip)


class AuthService:
    @staticmethod
    def autenticar(nombre_usuario, password, ip="?"):
        if not isinstance(nombre_usuario, str) or not isinstance(password, str) \
                or not nombre_usuario.strip() or not password or len(nombre_usuario) > 100 \
                or len(password) > 256:
            return None

        ahora = time.time()
        _purgar(ahora)
        clave = (normalizar_usuario(nombre_usuario), ip)

        espera = _espera_restante(clave, ip, ahora)
        if espera:
            logger.warning("Intento durante bloqueo: usuario='%s' ip=%s", _para_log(nombre_usuario), ip)
            return {"success": False, "locked": True, "retry_after": espera, "error": MENSAJE_BLOQUEO}

        username = nombre_usuario.strip()
        admin = AdminRepository.get_by_username(username)

        if not admin:
            check_password_hash(_HASH_FICTICIO, password)  # mismo costo de CPU
            es_valido = False
        else:
            almacenada = admin['password'] or ''
            if not almacenada.startswith(('scrypt:', 'pbkdf2:')):
                # V-01: ya no se aceptan contraseñas en texto plano
                logger.error("El usuario '%s' no tiene una contraseña con hash válido; "
                             "ejecute scripts/crear_admin.py --actualizar", _para_log(username))
                check_password_hash(_HASH_FICTICIO, password)
                es_valido = False
            else:
                es_valido = check_password_hash(almacenada, password)

        if not es_valido:
            _registrar_fallo(clave, ip, ahora)
            logger.warning("Login fallido: usuario='%s' ip=%s", _para_log(nombre_usuario), ip)
            espera = _espera_restante(clave, ip, ahora)
            if espera:
                return {"success": False, "locked": True, "retry_after": espera, "error": MENSAJE_BLOQUEO}
            return {"success": False, "error": MENSAJE_GENERICO}

        _fallos.pop(clave, None)

        access_token = create_access_token(
            identity=str(admin['id_admin']),
            additional_claims={"usuario": admin['nombre_usuario'], "rol": admin.get('rol') or 'editor'}
        )
        return {"success": True, "access_token": access_token, "admin": admin}

    @staticmethod
    def verificar_password(id_admin, password):
        """Reautenticación para acciones críticas (V-10)."""
        from database import get_db_connection
        if not isinstance(password, str) or not password:
            return False
        conexion = get_db_connection()
        if not conexion:
            raise Exception("No se pudo conectar a la base de datos")
        cursor = None
        try:
            cursor = conexion.cursor()
            cursor.execute("SELECT password FROM administrador WHERE id_admin = %s", (id_admin,))
            fila = cursor.fetchone()
        finally:
            if cursor:
                cursor.close()
            conexion.close()
        if not fila or not (fila[0] or '').startswith(('scrypt:', 'pbkdf2:')):
            return False
        return check_password_hash(fila[0], password)
