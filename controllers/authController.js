const bcrypt = require('bcrypt');
const nodemailer = require('nodemailer');
const { sql, poolPromise } = require('../config/db'); 
const jwt = require('jsonwebtoken');
const SECRET_KEY = process.env.SECRET_KEY; 
const JWT_SECRET = process.env.JWT_SECRET_KEY; 

// Memoria temporal para validación de correos
let usuariosTemporales = {}; 

//Recibir datos y enviar código
const iniciarRegistro = async (req, res) => {
    const { nombre, apellido, correo, password, telefono, direccion } = req.body;
    console.log("==> Intento de registro para:", correo);

    try {
        const pool = await poolPromise;
        const codigo = Math.floor(100000 + Math.random() * 900000).toString();
        const salt = await bcrypt.genSalt(10);
        const password_hash = await bcrypt.hash(password, salt);
        const checkUser = await pool.request()
            .input('correo', sql.VarChar, correo)
            .query('SELECT 1 FROM Usuario WHERE correo = @correo');

        if (checkUser.recordset.length > 0) {
            return res.status(400).json({ 
                success: false, 
                message: "El correo electrónico ya está en uso." 
            });
        }


        usuariosTemporales[correo] = {
            nombre, apellido, correo, password_hash, telefono, direccion, codigo
        };

        let transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            }
        });

        const mailOptions = {
            from: '"Biblioteca Central" <joseaxel293@gmail.com>',
            to: correo,
            subject: "Código de Verificación - Registro",
            html: `
                <div style="font-family: sans-serif; border: 1px solid #e0e0e0; padding: 20px; border-radius: 10px;">
                    <h2 style="color: #4f46e5;">Verifica tu cuenta</h2>
                    <p>Hola <b>${nombre}</b>, utiliza el siguiente código para completar tu registro:</p>
                    <div style="background: #f3f4f6; padding: 15px; text-align: center; font-size: 24px; font-weight: bold; letter-spacing: 5px;">
                        ${codigo}
                    </div>
                </div>`
        };

        await transporter.sendMail(mailOptions);
        console.log("✅ Código enviado exitosamente a:", correo);

        res.status(200).json({ success: true, message: "Código enviado al correo" });

    } catch (error) {
        console.error("❌ [ERROR EN iniciarRegistro]:", error.message);
        res.status(500).json({ success: false, message: "Error al procesar el registro" });
    }
};

// Confirmar código y grabar en SQL Server
const confirmarYRegistrar = async (req, res) => {
    const { correo, codigoIngresado } = req.body;
    const datos = usuariosTemporales[correo];

    if (!datos || datos.codigo !== codigoIngresado) {
        return res.status(400).json({ message: "Código incorrecto o expirado" });
    }

    try {
        const pool = await poolPromise; // Usamos el pool configurado en db.js
        const request = pool.request();

        // Mapeo según  Stored Procedure y tabla Usuario
        request.input('nombre', sql.VarChar(50), datos.nombre);
        request.input('apellido', sql.VarChar(50), datos.apellido);
        request.input('correo', sql.VarChar(100), datos.correo);
        request.input('password_hash', sql.VarChar(255), datos.password_hash);
        request.input('telefono', sql.VarChar(20), datos.telefono);
        request.input('direccion', sql.VarChar(255), datos.direccion);

        const result = await request.execute('sp_RegistrarUsuario');
        delete usuariosTemporales[correo];

        res.status(201).json({
            message: "Usuario registrado con éxito",
            idUsuario: result.recordset[0].idUsuario
        });

    } catch (error) {
        console.error("ERROR CRÍTICO EN SQL SERVER:", error.message);
        res.status(500).json({ message: "Error al guardar en la base de datos" });
    }
};

// usar poolPromise y evitar error de 'port'
const loginUsuario = async (req, res) => {
    const { correo, password } = req.body;
    try {
        const pool = await poolPromise; 
        const result = await pool.request()
            .input('correo', sql.VarChar, correo)
            .query('SELECT * FROM Usuario WHERE correo = @correo');

        const usuario = result.recordset[0];

if (!usuario) return res.status(404).json({ success: false, message: "El usuario no existe" });

const validPassword = await bcrypt.compare(password, usuario.password_hash);
if (!validPassword) return res.status(401).json({ success: false, message: "Contraseña incorrecta" });

// --- GENERACIÓN DEL TOKEN
const token = jwt.sign(
    { idUsuario: usuario.idUsuario, idRol: usuario.idRol }, 
    process.env.JWT_SECRET, 
    { expiresIn: '24h' }
);
        // Enviamos el token al frontend junto con los datos del usuario
        res.json({
            success: true,
    token: token,
    user: {
        idUsuario: usuario.idUsuario,
        nombre: usuario.nombre,
        correo: usuario.correo,
        idRol: usuario.idRol,
        telefono: usuario.telefono,
        direccion: usuario.direccion
            },
            message: "¡Bienvenido de nuevo!"
        });

    } catch (error) {
        console.error("ERROR EN LOGIN:", error.message);
        res.status(500).json({ message: "Error en el servidor" });
    }
};

module.exports = { iniciarRegistro, confirmarYRegistrar, loginUsuario };