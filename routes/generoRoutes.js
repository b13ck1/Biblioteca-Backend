// routes/generos.routes.js
import { Router } from 'express';
import { getGeneros } from '../controllers/generoController.js';

const router = Router();

router.get('/api/generos', getGeneros);

export default router;