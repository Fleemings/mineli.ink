import { Router } from 'express';
import authRoutes from "./auth.routes.js";
import bookingRoutes from './booking.routes.js';
import flashRoutes from './flash.routes.js';
import instagramGalleryRoutes from './instagram-gallery.routes.js';

export const router = Router();

router.use('/auth', authRoutes);
router.use('/booking', bookingRoutes);
router.use('/flashes', flashRoutes);
router.use('/instagram-gallery', instagramGalleryRoutes);

export default router;
