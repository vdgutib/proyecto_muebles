-- Usuario de BD de mínimo privilegio para la aplicación (V-16).
-- Ejecutar como administrador de MySQL/MariaDB; cambie la contraseña por una larga y aleatoria.
CREATE USER IF NOT EXISTS 'muebles_app'@'localhost' IDENTIFIED BY 'CAMBIAR_POR_CONTRASENA_LARGA_Y_ALEATORIA';
GRANT SELECT, INSERT, UPDATE, DELETE ON tienda_muebles.* TO 'muebles_app'@'localhost';
FLUSH PRIVILEGES;
-- La app NO recibe DROP, ALTER, CREATE ni GRANT. Las migraciones usan
-- DB_MIGRATION_USER / DB_MIGRATION_PASSWORD (otro usuario, solo al desplegar).
