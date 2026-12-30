# Contexto y Reglas del Proyecto EMME-MVP

## Arquitectura y Producción
- **Dominio en producción**: https://emme-beauty.com.ar
- **Infraestructura**: VPS Ubuntu con Docker, Nginx (reverse proxy) y Cloudflare.
- **Contenedores principales**:
  - `servidor_sql`: Base de datos Azure SQL Edge (`EmmE_Beauty_V2`).
  - `emme_backend`: Backend en Node.js + Express + `whatsapp-web.js`.
- **Frontend**: HTML5, CSS3, Bootstrap 5, JavaScript/jQuery, DataTables y FullCalendar.

## Flujo de Trabajo Obligatorio (NO omitir)
- **Plan antes de editar**: Antes de modificar cualquier archivo de código, analizá la propuesta, presentá un plan de implementación breve (indicando qué archivos vas a tocar y qué cambia en cada uno) y **esperá mi aprobación explícita** (excepción: cambios en `_novedades/plantilla-novedad.html` para armar o actualizar la placa de novedades se pueden ejecutar directamente sin confirmación previa).
- **Cambios acotados**: No refactorices ni alteres código de otros módulos que no estén directamente relacionados con la tarea pedida.

## Reglas Obligatorias al Editar Código

1. **Rutas relativas en el Frontend**:
   - Nunca usar URLs absolutas con `localhost` en el frontend (`frontend/app.js`, `frontend/tarjeta.html`, etc.).
   - Usar siempre rutas relativas como `/api/...` (con la única excepción del fallback condicional ya configurado en `API_BASE` de `frontend/tarjeta.html` para Live Server local).

2. **Zona Horaria (`America/Argentina/Salta`)**:
   - El servidor corre con `TZ=America/Argentina/Salta` (UTC-3).
   - No agregar conversiones manuales de `-3` horas a fechas u horas.

3. **Base de Datos y Seguridad**:
   - Todas las consultas SQL en el backend deben usar parámetros preparados (evitar concatenación de strings).
   - Respetar los guardas de permisos existentes (ej. respuestas `403` para agendas de empleadas en solo lectura).

4. **Configuración de Docker Compose**:
   - No modificar `docker-compose.yml` pensando en producción.
   - En el VPS de producción se utiliza un archivo separado: `docker-compose.prod.yml`.
5. - **Comandos de Git (solo texto)**: Cuando te pida un comando o mensaje de commit, **NO ejecutes** `git add`, `git commit`, ni `git push` en la terminal. Respondé únicamente con el bloque de código listo para copiar y pegar (usando formato Conventional Commits: `feat:`, `fix:`, `style:`, `refactor:`, etc.).


## Avisos de Despliegue al Finalizar Cambios
Al final de cada cambio implementado, indicar explícitamente los pasos necesarios en el VPS:
- **Cambios solo en `frontend/`**: Indicar que solo requiere ejecutar `git pull` en el VPS (y hard reload en el navegador si hay caché de JS/CSS).
- **Cambios en `backend/`**: Indicar que requiere `git pull` y reconstruir el contenedor con `docker compose -f docker-compose.prod.yml up -d --build`.
- **Cambios en la base de datos**: Entregar siempre un script SQL numerado e idempotente (con `IF NOT EXISTS` o validaciones) listo para ejecutar en `EmmE_Beauty_V2` antes de reiniciar el backend.

## Placas de Novedades (`_novedades/`)
- `_novedades/` está en `.gitignore` (es de uso local y no se sube a producción).
- Cuando el usuario pida armar la placa de una actualización (ej. *"armame la placa de esta novedad"*):
  0. **Sin confirmación previa**: Editar directamente `_novedades/plantilla-novedad.html` sin esperar aprobación del plan (esta excepción aplica **solo** a `_novedades/plantilla-novedad.html`).
  1. Actualizar los valores por defecto (`value`, contenido de `<textarea>`, y el texto espejo en `outBadge`, `outTitle`, `outB1`–`outB3`, `outFooter`) en `_novedades/plantilla-novedad.html` con lenguaje claro y cercano para el equipo (sin tecnicismos).
  2. Mantener la paleta oficial mostaza (`#D4A347` / `#f9f4e8` / `#8f681f`).
  3. Devolver también un mensaje corto listo para copiar y pegar en WhatsApp acompañando la imagen.


