const express = require('express');
const router = express.Router();
const libroCtrl = require('../controllers/libroController');
const ventaCtrl = require('../controllers/ventaController');

// Rutas de Libros
router.get('/libros', libroCtrl.getLibros);
router.post('/libros', libroCtrl.createLibro);

// Rutas de Ventas
router.post('/ventas', ventaCtrl.registrarVenta);

module.exports = router;