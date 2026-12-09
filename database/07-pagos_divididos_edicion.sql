-- =======================================================================
-- MIGRACIÓN 07: SOPORTE PARA PAGOS DIVIDIDOS Y EDICIÓN DE MEDIOS DE PAGO
-- Distingue ingresos correspondientes a señas previas respecto de los
-- pagos del check-out de un turno para proteger las señas al editar cobros.
-- =======================================================================

USE EmmE_Beauty_V2;
GO

IF COL_LENGTH('Ingreso', 'Es_Sena') IS NULL
BEGIN
    ALTER TABLE Ingreso ADD Es_Sena BIT NOT NULL DEFAULT 0;
END
GO

UPDATE Ingreso
SET Es_Sena = 1
WHERE Es_Sena = 0 AND Concepto LIKE 'Seña abonada%';
GO
