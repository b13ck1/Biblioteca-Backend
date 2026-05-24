const { poolPromise, sql } = require('../config/db');

const getLibros = async (req, res) => {
    try {
        const pool = await poolPromise;
        
        const result = await pool.request().query(`
  SELECT 
    L.idLibro, 
    L.titulo, 
    L.autor, 
    L.precio, 
    L.imagen, 
    L.stock,
    G.nombre AS genero 
  FROM Libros L
  INNER JOIN Generos G ON L.idGenero = G.idGenero
`);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

const createLibro = async (req, res) => {
    const { idProveedor, titulo, autor, descripcion, genero, stock, precio, imagen } = req.body;
    try {
        const pool = await poolPromise;
        await pool.request()
            .input('idProveedor', sql.Int, idProveedor)
            .input('titulo', sql.VarChar, titulo)
            .input('autor', sql.VarChar, autor)
            .input('precio', sql.Decimal(10, 2), precio)
            .input('stock', sql.Int, stock)
            .query(`INSERT INTO Libro (idProveedor, titulo, autor, descripcion, genero, stock, precio, imagen) 
                    VALUES (@idProveedor, @titulo, @autor, @descripcion, @genero, @stock, @precio, @imagen)`);
        res.json({ message: "Libro registrado con éxito" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

module.exports = { getLibros, createLibro };