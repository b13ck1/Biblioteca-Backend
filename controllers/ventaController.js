const { poolPromise, sql } = require('../config/db');

const registrarVenta = async (req, res) => {
    const { idUsuario, total, detalles } = req.body; // 'detalles' es un array de libros
    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);

    try {
        await transaction.begin();

        // 1. Insertar en la tabla Venta
        const ventaResult = await transaction.request()
            .input('idUsuario', sql.Int, idUsuario)
            .input('total', sql.Decimal(10, 2), total)
            .query('INSERT INTO Venta (idUsuario, fecha, total, estado) OUTPUT INSERTED.idVenta VALUES (@idUsuario, GETDATE(), @total,\'Completado\')');
        
        const idVenta = ventaResult.recordset[0].idVenta;

        // 2. Insertar cada producto en DetalleVenta
        for (let item of detalles) {
            await transaction.request()
                .input('idVenta', sql.Int, idVenta)
                .input('idLibro', sql.Int, item.idLibro)
                .input('cantidad', sql.Int, item.cantidad)
                .input('precioUnitario', sql.Decimal(10,2), item.precio)
                .input('importeTotal', sql.Decimal(10,2), item.cantidad * item.precio)
                .query(`INSERT INTO DetalleVenta (idVenta, idLibro, cantidad, precioUnitario, importeTotal) 
                        VALUES (@idVenta, @idLibro, @cantidad, @precioUnitario, @importeTotal)`);
        }

        await transaction.commit();
        res.json({ message: "Venta procesada correctamente", idVenta });
    } catch (err) {
        await transaction.rollback();
        res.status(500).json({ error: err.message });
    }
};

module.exports = { registrarVenta };