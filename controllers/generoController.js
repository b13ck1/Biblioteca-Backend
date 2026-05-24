// controllers/generos.controller.js
import { getConnection } from '../config/db'; 

export const getGeneros = async (req, res) => {
    try {
        const pool = await getConnection();
        const result = await pool.request().query('SELECT * FROM Generos ORDER BY nombre ASC');
        res.json(result.recordset);
    } catch (error) {
        res.status(500).send(error.message);
    }
};