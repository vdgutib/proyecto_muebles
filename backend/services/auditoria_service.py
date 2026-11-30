import logging
from flask import request
from database import get_db_connection

logger = logging.getLogger(__name__)


def _limpiar(valor, largo):
    if valor is None:
        return None
    return str(valor).replace('\r', ' ').replace('\n', ' ')[:largo]


def registrar(accion, recurso=None, detalle=None, id_admin=None, usuario=None):
    """Registra una acción sensible. Nunca debe romper el flujo principal."""
    conexion = None
    cursor = None
    try:
        ip = request.remote_addr if request else None
        conexion = get_db_connection()
        if not conexion:
            return
        cursor = conexion.cursor()
        cursor.execute(
            "INSERT INTO auditoria (id_admin, usuario, accion, recurso, detalle, ip) "
            "VALUES (%s, %s, %s, %s, %s, %s)",
            (id_admin, _limpiar(usuario, 100), _limpiar(accion, 60),
             _limpiar(recurso, 100), _limpiar(detalle, 500), ip)
        )
        conexion.commit()
    except Exception:
        logger.exception("No se pudo registrar la auditoría (%s)", accion)
    finally:
        if cursor:
            cursor.close()
        if conexion:
            conexion.close()
