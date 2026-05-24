const express = require('express');
const router = express.Router();
const { sql, poolPromise } = require('../config/db');
const { verificarToken } = require('../controllers/authMiddleware');

// GET — obtener carrito del usuario logueado
router.get('/carrito', verificarToken, async (req, res) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('idUsuario', sql.Int, req.user.idUsuario)
      .query(`
        SELECT c.idCarrito, c.cantidad, c.idLibro,
               l.titulo, l.autor, l.imagen, l.precio
        FROM CarritoItem c
        INNER JOIN Libro l ON c.idLibro = l.idLibro
        WHERE c.idUsuario = @idUsuario
      `);
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST — agregar libro al carrito (si ya existe, suma cantidad)
router.post('/carrito', verificarToken, async (req, res) => {
  const { idLibro } = req.body;
  try {
    const pool = await poolPromise;
    const existe = await pool.request()
      .input('idUsuario', sql.Int, req.user.idUsuario)
      .input('idLibro', sql.Int, idLibro)
      .query('SELECT idCarrito, cantidad FROM CarritoItem WHERE idUsuario = @idUsuario AND idLibro = @idLibro');

    if (existe.recordset.length > 0) {
      const { idCarrito, cantidad } = existe.recordset[0];
      await pool.request()
        .input('idCarrito', sql.Int, idCarrito)
        .input('cantidad', sql.Int, cantidad + 1)
        .query('UPDATE CarritoItem SET cantidad = @cantidad WHERE idCarrito = @idCarrito');
    } else {
      await pool.request()
        .input('idUsuario', sql.Int, req.user.idUsuario)
        .input('idLibro', sql.Int, idLibro)
        .query('INSERT INTO CarritoItem (idUsuario, idLibro, cantidad) VALUES (@idUsuario, @idLibro, 1)');
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT — actualizar cantidad
router.put('/carrito/:idLibro', verificarToken, async (req, res) => {
  const { idLibro } = req.params;
  const { cantidad } = req.body;
  try {
    const pool = await poolPromise;
    if (cantidad <= 0) {
      await pool.request()
        .input('idUsuario', sql.Int, req.user.idUsuario)
        .input('idLibro', sql.Int, idLibro)
        .query('DELETE FROM CarritoItem WHERE idUsuario = @idUsuario AND idLibro = @idLibro');
    } else {
      await pool.request()
        .input('idUsuario', sql.Int, req.user.idUsuario)
        .input('idLibro', sql.Int, idLibro)
        .input('cantidad', sql.Int, cantidad)
        .query('UPDATE CarritoItem SET cantidad = @cantidad WHERE idUsuario = @idUsuario AND idLibro = @idLibro');
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE — eliminar item del carrito
router.delete('/carrito/:idLibro', verificarToken, async (req, res) => {
  const { idLibro } = req.params;
  try {
    const pool = await poolPromise;
    await pool.request()
      .input('idUsuario', sql.Int, req.user.idUsuario)
      .input('idLibro', sql.Int, idLibro)
      .query('DELETE FROM CarritoItem WHERE idUsuario = @idUsuario AND idLibro = @idLibro');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE — vaciar carrito completo
router.delete('/carrito', verificarToken, async (req, res) => {
  try {
    const pool = await poolPromise;
    await pool.request()
      .input('idUsuario', sql.Int, req.user.idUsuario)
      .query('DELETE FROM CarritoItem WHERE idUsuario = @idUsuario');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;