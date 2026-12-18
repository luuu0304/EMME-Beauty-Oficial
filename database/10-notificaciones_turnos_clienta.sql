-- =======================================================================
-- 10 - PLANTILLAS DE NOTIFICACIONES INMEDIATAS A CLIENTAS (WHATSAPP)
-- Inserta las plantillas para confirmar el turno al agendarlo y avisar
-- cuando se reprograma (solo si cambia fecha y/o hora).
-- =======================================================================

IF NOT EXISTS (SELECT 1 FROM Plantillas_Bot WHERE Nombre_Funcion = 'Confirmacion_Turno_Clienta')
BEGIN
    INSERT INTO Plantillas_Bot (Nombre_Funcion, Texto_Mensaje)
    VALUES (
        'Confirmacion_Turno_Clienta',
        N'¡Hola {Nombre_Clienta}! ✨ Tu turno para el día {Fecha} a las {Hora} hs para {Nombre_Servicio} ya se encuentra registrado en nuestro sistema.

¡Te esperamos! 💛 EMME Beauty'
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM Plantillas_Bot WHERE Nombre_Funcion = 'Reprogramacion_Turno_Clienta')
BEGIN
    INSERT INTO Plantillas_Bot (Nombre_Funcion, Texto_Mensaje)
    VALUES (
        'Reprogramacion_Turno_Clienta',
        N'¡Hola {Nombre_Clienta}! ✨ Tu turno para {Nombre_Servicio} fue reprogramado para el día {Fecha} a las {Hora} hs.

¡Te esperamos! 💛 EMME Beauty'
    );
END
GO
