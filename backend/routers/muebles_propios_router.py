import logging
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, verify_jwt_in_request, get_jwt, get_jwt_identity
import re
import math
import mysql.connector
from repositories.muebles_propios_repository import MueblesPropiosRepository
from services.imagen_service import ImagenService
from services.validacion_muebles import (
    validar_nombre, validar_precio, normalizar_medidas, validar_descripcion
)
from services.seguridad import error_interno
from services.auditoria_service import registrar
from services.imagen_service import nombre_imagen_valido

logger = logging.getLogger(__name__)
muebles_propios_bp = Blueprint('muebles_propios_bp', __name__)

CAMPOS_CATEGORIA = ('nombre', 'orden', 'activa')


def _validar_nombre_categoria(valor):
    if not isinstance(valor, str):
        raise ValueError("El nombre debe ser texto")
    nombre = valor.strip()
    if not nombre or len(nombre) > 100:
        raise ValueError("El nombre debe tener entre 1 y 100 caracteres")
    if '<' in nombre or '>' in nombre:
        raise ValueError("El nombre no puede contener los caracteres < o >")
    return nombre


def _validar_orden(valor):
    if isinstance(valor, bool) or not isinstance(valor, int) or not 0 <= valor <= 9999:
        raise ValueError("El orden debe ser un entero entre 0 y 9999")
    return valor


def _normalizar_video(valor):
    """Devuelve el id de YouTube ('' si no hay) o lanza ValueError."""
    if valor is None:
        return ''
    if not isinstance(valor, str):
        raise ValueError("URL de video de YouTube inválida")
    vid = valor.strip()
    if not vid:
        return ''
    yt_id = extract_youtube_id(vid)
    if not yt_id:
        raise ValueError("URL de video de YouTube inválida")
    return yt_id


def _validar_imagenes(valor):
    if valor is None:
        return []
    if not isinstance(valor, list) or len(valor) > IMAGENES_MAX_TOTAL \
            or not all(isinstance(i, str) and nombre_imagen_valido(i) for i in valor):
        raise ValueError("Lista de imágenes inválida")
    return valor


IMAGENES_MAX_TOTAL = 20


def _validar_categoria_existente(valor):
    if isinstance(valor, bool) or not isinstance(valor, int):
        raise ValueError("Categoría inválida")
    if not any(c['id'] == valor for c in MueblesPropiosRepository.get_categorias(activas_solo=False)):
        raise ValueError("La categoría seleccionada no existe")
    return valor


# CATEGORIAS PROPIAS
@muebles_propios_bp.route('/api/categorias-propias', methods=['GET'])
def get_categorias():
    try:
        activas_solo = request.args.get('activas', 'true').lower() == 'true'
        categorias = MueblesPropiosRepository.get_categorias(activas_solo=activas_solo)
        return jsonify(categorias), 200
    except Exception:
        return error_interno("Error obteniendo categorias propias")

@muebles_propios_bp.route('/api/categorias-propias', methods=['POST'])
@jwt_required()
def create_categoria():
    try:
        data = request.get_json(silent=True)
        if not isinstance(data, dict) or 'nombre' not in data:
            return jsonify({"status": "error", "error": "Nombre es requerido"}), 400

        try:
            nombre = _validar_nombre_categoria(data['nombre'])
            orden = _validar_orden(data.get('orden', 0))
        except ValueError as e:
            return jsonify({"status": "error", "error": str(e)}), 400

        cat_id = MueblesPropiosRepository.create_categoria(nombre, orden)
        return jsonify({"status": "success", "id": cat_id, "mensaje": "Categoria creada"}), 201
    except mysql.connector.IntegrityError as e:
        if e.errno == 1062:  # entrada duplicada: el nombre de categoria es UNIQUE
            return jsonify({"status": "error", "error": "Ya existe una categoría con ese nombre"}), 409
        return error_interno("Error de integridad creando categoria")
    except Exception:
        return error_interno("Error creando categoria")

@muebles_propios_bp.route('/api/categorias-propias/<int:cat_id>', methods=['PUT'])
@jwt_required()
def update_categoria(cat_id):
    try:
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify({"status": "error", "error": "Cuerpo JSON inválido"}), 400
        # V-02: solo estos campos son modificables
        no_permitidos = [k for k in data if k not in CAMPOS_CATEGORIA]
        if no_permitidos:
            return jsonify({"status": "error", "error": "Campos no permitidos"}), 400
        try:
            if 'nombre' in data:
                data['nombre'] = _validar_nombre_categoria(data['nombre'])
            if 'orden' in data:
                data['orden'] = _validar_orden(data['orden'])
            if 'activa' in data and not isinstance(data['activa'], bool):
                raise ValueError("El campo activa debe ser verdadero o falso")
        except ValueError as e:
            return jsonify({"status": "error", "error": str(e)}), 400
        success = MueblesPropiosRepository.update_categoria(cat_id, data)
        if success:
            return jsonify({"status": "success", "mensaje": "Categoria actualizada"}), 200
        return jsonify({"status": "error", "error": "Categoria no encontrada"}), 404
    except Exception:
        return error_interno("Error actualizando categoria")

@muebles_propios_bp.route('/api/categorias-propias/<int:cat_id>', methods=['DELETE'])
@jwt_required()
def delete_categoria(cat_id):
    try:
        # Check if used
        muebles = MueblesPropiosRepository.get_all(activos_solo=False)
        en_uso = any(m.get('categoria_id') == cat_id for m in muebles)
        if en_uso:
            return jsonify({"status": "error", "error": "No se puede eliminar la categoría porque tiene muebles asociados (activos o inactivos)"}), 409
            
        success = MueblesPropiosRepository.delete_categoria(cat_id)
        if success:
            return jsonify({"status": "success", "mensaje": "Categoria eliminada"}), 200
        return jsonify({"status": "error", "error": "Categoria no encontrada"}), 404
    except Exception:
        return error_interno("Error eliminando categoria")

def extract_youtube_id(url):
    if not url: return ''
    url = url.strip()
    if re.match(r'^[a-zA-Z0-9_-]{11}$', url):
        return url
    pattern = r'(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:[^\/\n\s]+\/\S+\/|(?:v|e(?:mbed)?)\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})'
    match = re.search(pattern, url)
    return match.group(1) if match else None

# MUEBLES PROPIOS
@muebles_propios_bp.route('/api/muebles-propios', methods=['GET'])
def get_muebles_propios():
    try:
        activos_solo = request.args.get('activos', 'true').lower() == 'true'
        if not activos_solo:
            verify_jwt_in_request()
            
        muebles = MueblesPropiosRepository.get_all(activos_solo=activos_solo)
        return jsonify(muebles), 200
    except Exception:
        return error_interno("Error obteniendo muebles propios")

@muebles_propios_bp.route('/api/muebles-propios/<int:mueble_id>', methods=['GET'])
def get_mueble_propio(mueble_id):
    try:
        mueble = MueblesPropiosRepository.get_by_id(mueble_id)
        if mueble:
            return jsonify(mueble), 200
        return jsonify({"status": "error", "error": "Mueble no encontrado"}), 404
    except Exception:
        return error_interno("Error obteniendo mueble propio")

@muebles_propios_bp.route('/api/muebles-propios', methods=['POST'])
@jwt_required()
def create_mueble_propio():
    try:
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify({"status": "error", "error": "Cuerpo JSON inválido"}), 400
        required = ['nombre', 'precio', 'categoria_id']
        for req in required:
            if req not in data:
                return jsonify({"status": "error", "error": f"Campo {req} es requerido"}), 400

        # Validar y normalizar (mismas reglas que en la carga por lote)
        try:
            data['nombre'] = validar_nombre(data['nombre'])
            data['precio'] = validar_precio(data['precio'])
            data['medidas'] = normalizar_medidas(data.get('medidas'))
            data['descripcion'] = validar_descripcion(data.get('descripcion'))
            data['categoria_id'] = _validar_categoria_existente(data['categoria_id'])
            data['video_url'] = _normalizar_video(data.get('video_url'))
            imagenes = _validar_imagenes(data.get('imagenes'))
            if 'activo' in data and not isinstance(data['activo'], bool):
                raise ValueError("El campo activo debe ser verdadero o falso")
        except ValueError as e:
            return jsonify({"status": "error", "error": str(e)}), 400

        mueble_id = MueblesPropiosRepository.create(data, imagenes)
        registrar("CREAR_MUEBLE_PROPIO", "muebles_propios", f"id={mueble_id}",
                  int(get_jwt_identity()), get_jwt().get('usuario'))
        return jsonify({"status": "success", "id": mueble_id, "mensaje": "Mueble creado correctamente"}), 201
    except Exception:
        return error_interno("Error creando mueble propio")

LOTE_MAX = 50           # muebles por carga multiple
IMAGENES_MAX = 10       # fotos por mueble

@muebles_propios_bp.route('/api/muebles-propios/lote', methods=['POST'])
@jwt_required()
def create_muebles_lote():
    """Crea varios muebles de una misma categoria. Valida todas las filas antes de guardar:
    si alguna tiene errores no se crea ninguna y se responde con el detalle por fila."""
    try:
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify({"status": "error", "error": "Cuerpo JSON inválido"}), 400

        try:
            categoria_id = int(data.get('categoria_id'))
        except (TypeError, ValueError):
            return jsonify({"status": "error", "error": "Selecciona una categoría"}), 400
        if not any(c['id'] == categoria_id for c in MueblesPropiosRepository.get_categorias(activas_solo=False)):
            return jsonify({"status": "error", "error": "La categoría seleccionada no existe"}), 400

        filas = data.get('muebles')
        if not isinstance(filas, list) or not filas:
            return jsonify({"status": "error", "error": "No hay muebles para crear"}), 400
        if len(filas) > LOTE_MAX:
            return jsonify({"status": "error", "error": f"Puedes crear hasta {LOTE_MAX} muebles por vez"}), 400

        errores = []
        validos = []
        vistos = {}   # nombre en minusculas -> numero de fila
        for pos, fila in enumerate(filas, start=1):
            # "fila" es el numero que ve el usuario en pantalla (puede saltarse filas vacias)
            n = fila.get('fila') if isinstance(fila, dict) and isinstance(fila.get('fila'), int) else pos
            try:
                if not isinstance(fila, dict):
                    raise ValueError("Datos de mueble inválidos")
                item = {
                    'nombre': validar_nombre(fila.get('nombre')),
                    'precio': validar_precio(fila.get('precio')),
                    'medidas': normalizar_medidas(fila.get('medidas')),
                    'descripcion': validar_descripcion(fila.get('descripcion')),
                }
                clave = item['nombre'].lower()
                if clave in vistos:
                    raise ValueError(f"El nombre «{item['nombre']}» está repetido (ya aparece en la fila {vistos[clave]})")
                vid = _normalizar_video(fila.get('video_url'))
                if vid:
                    item['video_url'] = vid
                imagenes = _validar_imagenes(fila.get('imagenes') or [])
                if len(imagenes) > IMAGENES_MAX:
                    raise ValueError(f"Máximo {IMAGENES_MAX} imágenes por mueble")
                item['imagenes'] = imagenes
                vistos[clave] = n
                validos.append(item)
            except ValueError as e:
                errores.append({"fila": n, "error": str(e)})

        if errores:
            resumen = errores[0]
            msg = f"Fila {resumen['fila']}: {resumen['error']}"
            if len(errores) > 1:
                msg += f" (y {len(errores) - 1} fila(s) más con errores)"
            return jsonify({"status": "error", "error": msg, "errores": errores}), 400

        ids = MueblesPropiosRepository.create_many(categoria_id, validos)
        return jsonify({"status": "success", "ids": ids, "creados": len(ids),
                        "mensaje": f"{len(ids)} mueble(s) creado(s) correctamente"}), 201
    except Exception:
        return error_interno("Error creando muebles propios en lote")

@muebles_propios_bp.route('/api/muebles-propios/<int:mueble_id>', methods=['PUT'])
@jwt_required()
def update_mueble_propio(mueble_id):
    try:
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify({"status": "error", "error": "Cuerpo JSON inválido"}), 400

        try:
            if 'nombre' in data:
                data['nombre'] = validar_nombre(data['nombre'])
            if 'precio' in data:
                data['precio'] = validar_precio(data['precio'])
            if 'medidas' in data:
                data['medidas'] = normalizar_medidas(data['medidas'])
            if 'descripcion' in data:
                data['descripcion'] = validar_descripcion(data['descripcion'])
            if 'categoria_id' in data:
                data['categoria_id'] = _validar_categoria_existente(data['categoria_id'])
            if 'video_url' in data:
                data['video_url'] = _normalizar_video(data['video_url'])
            if 'activo' in data and not isinstance(data['activo'], bool):
                raise ValueError("El campo activo debe ser verdadero o falso")
            if 'imagenes' in data:
                data['imagenes'] = _validar_imagenes(data['imagenes'])
        except ValueError as e:
            return jsonify({"status": "error", "error": str(e)}), 400

        imagenes = data.get('imagenes')
        # Limpiar imagenes de data para que no choque con el update del repositorio
        if 'imagenes' in data:
            del data['imagenes']
            
        success = MueblesPropiosRepository.update(mueble_id, data, imagenes)
        if success:
            return jsonify({"status": "success", "mensaje": "Mueble actualizado correctamente"}), 200
        return jsonify({"status": "error", "error": "Mueble no encontrado"}), 404
    except Exception:
        return error_interno("Error actualizando mueble propio")

@muebles_propios_bp.route('/api/muebles-propios/<int:mueble_id>', methods=['DELETE'])
@jwt_required()
def delete_mueble_propio(mueble_id):
    try:
        fisico = request.args.get('fisico', 'false').lower() == 'true'
        # V-10: el borrado físico es irreversible; solo superadmin
        if fisico and get_jwt().get('rol') != 'superadmin':
            return jsonify({"status": "error", "error": "No tienes permisos para esta acción"}), 403
        # Si es fisico, deberiamos borrar las imagenes del disco.
        if fisico:
            mueble = MueblesPropiosRepository.get_by_id(mueble_id)
            if mueble and mueble.get('imagenes'):
                for img in mueble['imagenes']:
                    try:
                        ImagenService.eliminar_imagen(img)
                    except Exception:
                        pass
        
        success = MueblesPropiosRepository.delete(mueble_id, fisico=fisico)
        if success:
            registrar("ELIMINAR_MUEBLE_PROPIO", "muebles_propios",
                      f"id={mueble_id} fisico={fisico}", int(get_jwt_identity()), get_jwt().get('usuario'))
            return jsonify({"status": "success", "mensaje": "Mueble eliminado"}), 200
        return jsonify({"status": "error", "error": "Mueble no encontrado"}), 404
    except Exception:
        return error_interno("Error eliminando mueble propio")
