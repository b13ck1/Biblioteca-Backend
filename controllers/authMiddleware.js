const jwt = require('jsonwebtoken');
const SECRET_KEY = process.env.JWT_SECRET;

const verificarToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ message: "No se proporcionó un token." });
    }

    
    jwt.verify(token, SECRET_KEY, (err, decoded) => {
        if (err) {
            console.error("Error en JWT Verify:", err.message); 
            return res.status(401).json({ message: "Token inválido o expirado." });
        }
        
        req.user = decoded; 
        next();
    });
};

const esAdmin = (req, res, next) => {
    // Agregamos una validación extra por si req.user no existe
    if (!req.user || req.user.idRol !== 1) {
        return res.status(403).json({ message: "Acceso denegado: Se requiere ser Administrador." });
    }
    next();
};

module.exports = { verificarToken, esAdmin };