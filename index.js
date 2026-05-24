require('dotenv').config();
const express = require('express'); 
const cors = require('cors');        
const { sql, poolPromise } = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const { verificarToken, esAdmin } = require('./controllers/authMiddleware');
const carritoRoutes = require('./routes/carritoRoutes');
const favoritosRoutes = require('./routes/favoritosRoutes');
const app = express(); 
const pagoRoutes = require('./routes/pagoRoutes');


// --- 1. MIDDLEWARES 
app.use(cors()); 
app.use(express.json()); // Permite leer el cuerpo (body) de los JSON que envía React
app.use((req, res, next) => {
    console.log("--------------------------------------------------");
    console.log(` EVENTO: ${new Date().toLocaleTimeString()}`);
    console.log(` RUTA: ${req.method} ${req.url}`);
    console.log(` BODY:`, req.body); 
    console.log("--------------------------------------------------");
    next();
});
// --- 2. REGISTRO DE RUTAS ---
app.use('/api', pagoRoutes);
app.use('/api', carritoRoutes);
app.use('/api', favoritosRoutes);
app.use('/api', authRoutes); 
app.use('/api', adminRoutes);
// --- RUTA DE GÉNEROS  ---


app.get('/api/generos', async (req, res) => {
    try {
        const pool = await poolPromise;
        const result = await pool.request().query('SELECT * FROM Genero ORDER BY nombre ASC');
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- RUTA DE LIBROS (MODIFICADA CON JOIN) ---
app.get('/api/libros', async (req, res) => {
    try {
        const pool = await poolPromise;
        // Agregamos el JOIN para que el frontend reciba el nombre del género y no solo el ID
        const result = await pool.request().query(`
            SELECT L.*, G.nombre AS genero 
            FROM Libro L
            INNER JOIN Genero G ON L.idGenero = G.idGenero
        `);
        res.json(result.recordset); 
    } catch (err) {
        console.error("Error en query:", err);
        res.status(500).json({ error: err.message });
    }
});
app.get('/api/libros/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const pool = await poolPromise;
        const result = await pool.request()
            .input('id', sql.Int, id)
            .query(`
                SELECT L.*, G.nombre AS genero 
                FROM Libro L
                INNER JOIN Genero G ON L.idGenero = G.idGenero
                WHERE L.idLibro = @id
            `);
        
        if (result.recordset.length > 0) {
            res.json(result.recordset[0]); // Devolvemos solo el primer objeto
        } else {
            res.status(404).json({ message: "Libro no encontrado" });
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- INGRESAR LIBRO ---
app.post('/api/libros', async (req, res) => {
    // Ahora recibimos idGenero (INT) en lugar de genero (String)
    const { idProveedor, titulo, autor, descripcion, idGenero, stock, precio, imagen } = req.body;
    try {
        const pool = await poolPromise;
        await pool.request()
            .input('idProveedor', sql.Int, idProveedor)
            .input('titulo', sql.VarChar, titulo)
            .input('autor', sql.VarChar, autor)
            .input('descripcion', sql.Text, descripcion)
            .input('idGenero', sql.Int, idGenero) 
            .input('stock', sql.Int, stock)
            .input('precio', sql.Decimal(10, 2), precio)
            .input('imagen', sql.VarChar, imagen)
            .query(`INSERT INTO Libro (idProveedor, titulo, autor, descripcion, idGenero, stock, precio, imagen) 
                    VALUES (@idProveedor, @titulo, @autor, @descripcion, @idGenero, @stock, @precio, @imagen)`);
        res.json({ message: "Libro creado con éxito" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- EDITAR LIBRO ---
app.put('/api/libros/:id', async (req, res) => {
    const { id } = req.params;
    const { titulo, autor, idGenero, stock, precio, imagen } = req.body; 
    try {
        const pool = await poolPromise;
        await pool.request()
            .input('id', sql.Int, id)
            .input('titulo', sql.VarChar, titulo)
            .input('autor', sql.VarChar, autor)
            .input('idGenero', sql.Int, idGenero) 
            .input('stock', sql.Int, stock)
            .input('precio', sql.Decimal(10, 2), precio)
            .input('imagen', sql.VarChar, imagen)
            .query(`UPDATE Libro SET titulo=@titulo, autor=@autor, idGenero=@idGenero, 
                    stock=@stock, precio=@precio, imagen=@imagen WHERE idLibro=@id`);
        res.json({ message: "Libro actualizado con éxito" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- ELIMINAR LIBRO---
app.delete('/api/libros/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const pool = await poolPromise;
        await pool.request()
            .input('id', sql.Int, id)
            .query('DELETE FROM Libro WHERE idLibro = @id');
        res.json({ message: "Libro eliminado correctamente" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Iniciar el Servidor
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`📡 Servidor escuchando en http://localhost:${PORT}`);
});