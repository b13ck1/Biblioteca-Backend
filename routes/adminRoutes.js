const express = require('express');
const router = express.Router();
const sql = require('mssql');
const { verificarToken, esAdmin } = require('../controllers/authMiddleware'); // Importamos los guardias


// Solo administradores con token válido pueden entrar
router.get('/admin/usuarios', verificarToken, esAdmin, async (req, res) => {
    try {
        const pool = await poolPromise;
        const result = await pool.request()
            .query('SELECT idUsuario, nombre, correo, idRol, telefono FROM Usuario'); // No traemos el password por seguridad

        res.json(result.recordset);
    } catch (error) {
        res.status(500).json({ message: "Error al obtener usuarios de la base de datos." });
    }
});

// Nota: Solo usamos 'verificarToken' porque cualquier usuario logueado 
// debería poder editar su propio perfil, no solo los admin.
router.put('/usuarios/actualizar', verificarToken, async (req, res) => {
    const { nombre, correo, telefono, direccion, password } = req.body;
    const idUsuario = req.user.idUsuario; // Obtenemos el ID desde el token decodificado

    try {
        const { poolPromise } = require('../config/db'); 
        const pool = await poolPromise;
        const bcrypt = require('bcrypt');

        let query = `UPDATE Usuario SET nombre = @nombre, correo = @correo, 
                     telefono = @telefono, direccion = @direccion`;
        
        const request = pool.request()
            .input('idUsuario', sql.Int, idUsuario)
            .input('nombre', sql.VarChar, nombre)
            .input('correo', sql.VarChar, correo)
            .input('telefono', sql.VarChar, telefono)
            .input('direccion', sql.VarChar, direccion);

        // Si el usuario envió una nueva contraseña, la encriptamos
        if (password && password.trim() !== "") {
            const salt = await bcrypt.genSalt(10);
            const passwordHash = await bcrypt.hash(password, salt);
            request.input('password_hash', sql.VarChar, passwordHash);
            query += `, password_hash = @password_hash`;
        }

        query += ` WHERE idUsuario = @idUsuario`;

        await request.query(query);

        res.json({ success: true, message: "Perfil actualizado correctamente" });

    } catch (error) {
        console.error("Error al actualizar:", error);
        res.status(500).json({ message: "Error interno al actualizar el perfil." });
    }
});

module.exports = router;