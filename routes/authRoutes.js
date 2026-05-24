const express = require('express');
const router = express.Router();
const sql = require('mssql');
const { poolPromise } = require('../config/db'); 
const { verificarToken } = require('../controllers/authMiddleware');
const bcrypt = require('bcrypt');
const authController = require('../controllers/authController');

router.post('/login', authController.loginUsuario);
router.post('/register/start', authController.iniciarRegistro);
router.post('/register/verify', authController.confirmarYRegistrar);

//  ruta de actualización
router.put('/usuarios/actualizar', verificarToken, async (req, res) => {
    console.log("🚀 Petición recibida en /usuarios/actualizar");
    const { nombre, correo, telefono, direccion, password } = req.body;
    const idUsuario = req.user.idUsuario;

    try {
        
        const pool = await poolPromise;
        
        let query = `UPDATE Usuario SET nombre = @nombre, correo = @correo, 
                     telefono = @telefono, direccion = @direccion`;
        
        const request = pool.request()
            .input('idUsuario', sql.Int, idUsuario)
            .input('nombre', sql.VarChar, nombre || null)
            .input('correo', sql.VarChar, correo || null)
            .input('telefono', sql.VarChar, telefono || null)
            .input('direccion', sql.VarChar, direccion || null);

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
      
        console.log("==========================================");
        console.log(" ERROR EN LA BASE DE DATOS:");
        console.error(error); // Este dirá si es un error de SQL, de Bcrypt o de Conexión
        console.log("==========================================");

        // Esto es lo que le llega al Frontend
        res.status(500).json({ 
            success: false, 
            message: "Error interno", 
            errorReal: error.message
        });
    }
});

module.exports = router;