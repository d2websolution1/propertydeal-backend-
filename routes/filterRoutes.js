// routes/filterRoutes.js
import express from 'express';
import { protect, adminOnly } from '../middleware/authMiddleware.js';
import { getFilterConfig, updateFilterConfig } from '../controllers/filterConfigController.js';

export const publicFilterRouter = express.Router();
publicFilterRouter.get('/', getFilterConfig);

export const adminFilterRouter = express.Router();
adminFilterRouter.use(protect, adminOnly);
adminFilterRouter.get('/', getFilterConfig);
adminFilterRouter.put('/', updateFilterConfig);
