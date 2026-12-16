-- =======================================================================
-- 09 - PLANTILLAS DE NOTIFICACIONES INMEDIATAS A PROFESIONALES (WHATSAPP)
-- Inserta las plantillas para avisar en el momento cuando se agenda,
-- modifica/reprograma o cancela un turno.
-- =======================================================================

IF NOT EXISTS (SELECT 1 FROM Plantillas_Bot WHERE Nombre_Funcion = 'Nuevo_Turno_Empleada')
BEGIN
    INSERT INTO Plantillas_Bot (Nombre_Funcion, Texto_Mensaje)
    VALUES (
        'Nuevo_Turno_Empleada',
        N'¡Hola {Nombre_Empleada}! 💅✨ Te agendaron un nuevo turno:
📅 Día: {Fecha}
⏰ Hora: {Hora} hs
👤 Clienta: {Nombre_Clienta}
✨ Servicio: {Nombre_Servicio}'
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM Plantillas_Bot WHERE Nombre_Funcion = 'Cambio_Turno_Empleada')
BEGIN
    INSERT INTO Plantillas_Bot (Nombre_Funcion, Texto_Mensaje)
    VALUES (
        'Cambio_Turno_Empleada',
        N'¡Hola {Nombre_Empleada}! 🔄 Se modificó un turno de tu agenda:
👤 Clienta: {Nombre_Clienta}
✨ Servicio: {Nombre_Servicio}
📅 Nuevo día: {Fecha} a las {Hora} hs
(Antes: {Fecha_Anterior} a las {Hora_Anterior} hs)'
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM Plantillas_Bot WHERE Nombre_Funcion = 'Cancelacion_Turno_Empleada')
BEGIN
    INSERT INTO Plantillas_Bot (Nombre_Funcion, Texto_Mensaje)
    VALUES (
        'Cancelacion_Turno_Empleada',
        N'¡Hola {Nombre_Empleada}! ❌ Se canceló un turno de tu agenda:
📅 Día: {Fecha}
⏰ Hora: {Hora} hs
👤 Clienta: {Nombre_Clienta}
✨ Servicio: {Nombre_Servicio}'
    );
END
GO
