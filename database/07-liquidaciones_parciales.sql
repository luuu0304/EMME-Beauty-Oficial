-- =======================================================================
-- MIGRACIÓN 07: LIQUIDACIONES PARCIALES Y SELECCIÓN DE TURNOS
-- Permite registrar pagos parciales sobre el saldo acumulado y liquidar
-- turnos específicos descontando automáticamente pagos parciales previos.
-- =======================================================================

USE EmmE_Beauty_V2;
GO

IF COL_LENGTH('Liquidacion_Sueldo', 'Es_Parcial') IS NULL
BEGIN
    ALTER TABLE Liquidacion_Sueldo ADD Es_Parcial BIT NOT NULL DEFAULT 0;
END
GO

IF COL_LENGTH('Liquidacion_Sueldo', 'Parcial_Cerrada') IS NULL
BEGIN
    ALTER TABLE Liquidacion_Sueldo ADD Parcial_Cerrada BIT NOT NULL DEFAULT 0;
END
GO

IF COL_LENGTH('Liquidacion_Sueldo', 'Observacion') IS NULL
BEGIN
    ALTER TABLE Liquidacion_Sueldo ADD Observacion VARCHAR(255) NULL;
END
GO

IF COL_LENGTH('Liquidacion_Sueldo', 'Id_Liquidacion_Cierre') IS NULL
BEGIN
    ALTER TABLE Liquidacion_Sueldo ADD Id_Liquidacion_Cierre INT NULL;
END
GO

IF COL_LENGTH('Liquidacion_Sueldo', 'Monto_Parciales_Descontados') IS NULL
BEGIN
    ALTER TABLE Liquidacion_Sueldo ADD Monto_Parciales_Descontados DECIMAL(12,2) NOT NULL DEFAULT 0;
END
GO
