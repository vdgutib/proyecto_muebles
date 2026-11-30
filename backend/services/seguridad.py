"""Utilidades de seguridad compartidas: roles, errores genéricos, tokens revocados."""
import logging
import uuid
from datetime import datetime, timezone
from functools import wraps

from flask import jsonify
from flask_jwt_extended import get_jwt, verify_jwt_in_request

from database import get_db_connection

logger = logging.getLogger(__name__)


def error_interno(contexto):
    """Registra la excepción con un id de incidente y devuelve un mensaje genérico (V-14)."""
    incidente = uuid.uuid4().hex[:8]
    logger.exception("[incidente %s] %s", incidente, contexto)
    return jsonify({
        "status": "error",
        "error": "Error interno del servidor",
        "incidente": incidente
    }), 500


def rol_requerido(*roles):
    """Exige JWT válido y que el rol del token esté entre los permitidos (V-10)."""
    def decorador(fn):
        @wraps(fn)
        def envoltura(*args, **kwargs):
            verify_jwt_in_request()
            if get_jwt().get('rol') not in roles:
                return jsonify({"status": "error", "error": "No tienes permisos para esta acción"}), 403
            return fn(*args, **kwargs)
        return envoltura
    return decorador


def token_revocado(jti):
    conexion = get_db_connection()
    if not conexion:
        return True  # fail-closed
    cursor = None
    try:
        cursor = conexion.cursor()
        cursor.execute("SELECT 1 FROM tokens_revocados WHERE jti = %s", (jti,))
        return cursor.fetchone() is not None
    finally:
        if cursor:
            cursor.close()
        conexion.close()


def revocar_token(jti, exp_timestamp):
    expira = datetime.fromtimestamp(exp_timestamp, tz=timezone.utc).replace(tzinfo=None)
    conexion = get_db_connection()
    if not conexion:
        raise Exception("No se pudo conectar a la base de datos")
    cursor = None
    try:
        cursor = conexion.cursor()
        cursor.execute("DELETE FROM tokens_revocados WHERE expira < UTC_TIMESTAMP()")
        cursor.execute("INSERT IGNORE INTO tokens_revocados (jti, expira) VALUES (%s, %s)", (jti, expira))
        conexion.commit()
    finally:
        if cursor:
            cursor.close()
        conexion.close()
