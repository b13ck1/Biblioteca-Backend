const express = require('express');
const router = express.Router();
const { sql, poolPromise } = require('../config/db');
const { verificarToken } = require('../controllers/authMiddleware');

// 1. GET — Obtener todos los libros favoritos del usuario logueado
router.get('/favoritos', verificarToken, async (req, res) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('idUsuario', sql.Int, req.user.idUsuario) // req.user viene de tu token jwt
      .query(`
        SELECT f.IdFavorito, f.IdLibro,
               l.titulo, l.autor, l.imagen, l.precio
        FROM Favoritos f
        INNER JOIN Libro l ON f.IdLibro = l.idLibro
        WHERE f.IdUsuario = @idUsuario
      `);
    
    res.json(result.recordset || []);
  } catch (err) {
    console.error("❌ Error en GET /favoritos:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// 2. POST — Toggle Favoritos (Permite agregar múltiples libros distintos, pero evita duplicar el mismo)
router.post('/favoritos/toggle', verificarToken, async (req, res) => {
  const { idLibro } = req.body; // Viene desde CardLibros.jsx
    console.log('idLibro recibido:', idLibro);
  try {
    const pool = await poolPromise;
    
    // Verificamos si ESTE usuario ya tiene ESTE libro específico en favoritos
    const existe = await pool.request()
      .input('idUsuario', sql.Int, req.user.idUsuario)
      .input('idLibro', sql.Int, idLibro)
      .query('SELECT IdFavorito FROM Favoritos WHERE IdUsuario = @idUsuario AND IdLibro = @idLibro');

    if (existe.recordset.length > 0) {
      // Si ya existe la combinación exacta, la quitamos (comportamiento del corazón)
      await pool.request()
        .input('idUsuario', sql.Int, req.user.idUsuario)
        .input('idLibro', sql.Int, idLibro)
        .query('DELETE FROM Favoritos WHERE IdUsuario = @idUsuario AND IdLibro = @idLibro');
        
      res.json({ success: true, action: 'removed' });
    } else {
      // Si el libro es diferente a los que ya tiene, se inserta como una nueva fila normal
      await pool.request()
        .input('idUsuario', sql.Int, req.user.idUsuario)
        .input('idLibro', sql.Int, idLibro)
        .query('INSERT INTO Favoritos (IdUsuario, IdLibro, fecha_agregado) VALUES (@idUsuario, @idLibro, GETDATE())');
        
      res.json({ success: true, action: 'added' });
    }
  } catch (err) {
    console.error("❌ Error en POST /favoritos/toggle:", err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;