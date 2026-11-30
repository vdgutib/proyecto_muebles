-- SOLO DESARROLLO. Borra TODAS las tablas y datos de tienda_muebles.
-- Nunca ejecutar en producción. Después ejecute BD_muebles.txt y scripts/crear_admin.py
USE tienda_muebles;
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS tokens_revocados;
DROP TABLE IF EXISTS auditoria;
DROP TABLE IF EXISTS muebles_propios_imagenes;
DROP TABLE IF EXISTS muebles_propios;
DROP TABLE IF EXISTS categorias_propias;
DROP TABLE IF EXISTS detalle_calculo;
DROP TABLE IF EXISTS calculos_medidas;
DROP TABLE IF EXISTS solicitudes;
DROP TABLE IF EXISTS muebles;
DROP TABLE IF EXISTS categorias;
DROP TABLE IF EXISTS inventario;
DROP TABLE IF EXISTS administrador;
SET FOREIGN_KEY_CHECKS = 1;
