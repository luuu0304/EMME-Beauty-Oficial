-- =======================================================================
-- MIGRACIÓN 08: SISTEMA DE ALERTAS Y RECORDATORIOS (ADMIN)
-- Permite registrar alertas personalizadas asociadas a una fecha/hora
-- (únicas o recurrentes) o vinculadas a una clienta específica (próximo turno).
-- =======================================================================

USE EmmE_Beauty_V2;
GO

IF OBJECT_ID('Alerta', 'U') IS NULL
BEGIN
    CREATE TABLE Alerta (
        Id_Alerta INT IDENTITY(1,1) PRIMARY KEY,
        Tipo VARCHAR(20) NOT NULL DEFAULT 'Fecha' CHECK (Tipo IN ('Fecha', 'Clienta')),
        Id_Clienta INT NULL FOREIGN KEY REFERENCES Clienta(Id_Clienta) ON DELETE CASCADE,
        Titulo VARCHAR(150) NOT NULL,
        Descripcion VARCHAR(500) NULL,
        Prioridad VARCHAR(10) NOT NULL DEFAULT 'Media' CHECK (Prioridad IN ('Alta', 'Media', 'Baja')),
        Fecha_Disparo DATETIME NULL,
        Repeticion VARCHAR(20) NOT NULL DEFAULT 'Ninguna' CHECK (Repeticion IN ('Ninguna', 'Diaria', 'Semanal', 'Mensual')),
        Dias_Semana VARCHAR(20) NULL,
        Estado VARCHAR(20) NOT NULL DEFAULT 'Activa' CHECK (Estado IN ('Activa', 'Resuelta')),
        Creada_Por VARCHAR(100) NULL,
        Fecha_Creacion DATETIME NOT NULL DEFAULT GETDATE(),
        Fecha_Resolucion DATETIME NULL
    );
END
GO

-- Migración incremental si la tabla Alerta ya fue creada previamente sin recurrencia
IF COL_LENGTH('Alerta', 'Repeticion') IS NULL
BEGIN
    ALTER TABLE Alerta
    ADD Repeticion VARCHAR(20) NOT NULL DEFAULT 'Ninguna'
        CHECK (Repeticion IN ('Ninguna', 'Diaria', 'Semanal', 'Mensual'));
END
GO

IF COL_LENGTH('Alerta', 'Dias_Semana') IS NULL
BEGIN
    ALTER TABLE Alerta ADD Dias_Semana VARCHAR(20) NULL;
END
GO
