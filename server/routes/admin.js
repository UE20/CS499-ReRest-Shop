// Everything only an admin can do. All paths here start with /admin.

import express from 'express';
import { requireAdmin } from '../auth/index.js';
import { addProductRoutes } from './admin-products.js';
import { addPhotoRoutes } from './admin-photos.js';
import { addOrderRoutes } from './admin-orders.js';
import { addDiscountRoutes } from './admin-discounts.js';

const router = express.Router();

// This runs before every admin route, so a new route can never be left open by mistake.
router.use(requireAdmin);

addProductRoutes(router);
addPhotoRoutes(router);
addOrderRoutes(router);
addDiscountRoutes(router);

export default router;
