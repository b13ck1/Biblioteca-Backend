const bcrypt = require('bcrypt');
const nodemailer = require('nodemailer');
const { sql, poolPromise } = require('../config/db'); 
const jwt = require('jsonwebtoken');

// Memoria temporal para validación de correos
let usuariosTemporales = {}; 

// Recibir datos y enviar código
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

        // Forzar IPv4 y usar el puerto 587 compatible con la nube
        let transporter = nodemailer.createTransport({
            host: 'smtp.gmail.com',
            port: 587,
            secure: false, // false para puerto 587 (TLS)
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            },
            //  IPv4 en Railway
            dnsLookup: (hostname, options, callback) => {
                require('dns').lookup(hostname, { family: 4 }, (err, address, family) => {
                    callback(err, address, family);
                });
            }
        });

        const mailOptions = {
            from: `"Biblioteca Central" <${process.env.EMAIL_USER}>`,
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

        //  Si el correo falla por red, no rompemos el registro del usuario
        try {
            await transporter.sendMail(mailOptions);
            console.log("✅ Código enviado exitosamente a:", correo);
        } catch (emailError) {
            console.error("⚠️ [ADVERTENCIA NODEMAILER]: Bloqueo de red en la nube. Código simulado:", codigo);
            console.error("Detalle del error de red omitido:", emailError.message);
        }

        
        res.status(200).json({ success: true, message: "Código procesado" });

    } catch (error) {
        console.error("❌ [ERROR CRÍTICO EN iniciarRegistro]:", error.message);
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
        const pool = await poolPromise; 
        const request = pool.request();

        request.input('nombre', sql.VarChar(50), datos.nombre);
        request.input('apellido', sql.VarChar(50), datos.apellido);
        request.input('correo', sql.VarChar(100), datos.correo);
        request.input('password_hash', sql.VarChar(255), datos.password_hash);
        request.input('telefono', sql.VarChar(20), datos.telefono);
        request.input('direccion', sql.VarChar(255), datos.direccion);

        const result = await request.execute('sp_RegistrarUsuario');
        delete usuariosTemporales[correo];

        res.status(201).json({
            success: true,
            message: "Usuario registrado con éxito",
            idUsuario: result.recordset[0]?.idUsuario || null
        });

    } catch (error) {
        console.error("ERROR CRÍTICO EN SQL SERVER:", error.message);
        res.status(500).json({ message: "Error al guardar en la base de datos" });
    }
};

// Iniciar sesión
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

        const token = jwt.sign(
            { idUsuario: usuario.idUsuario, idRol: usuario.idRol }, 
            process.env.JWT_SECRET, 
            { expiresIn: '24h' }
        );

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