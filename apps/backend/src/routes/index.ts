import { Router } from 'express';
import authRoutes from "./auth.routes.js";
import bookingRoutes from './booking.routes.js';
import flashRoutes from './flash.routes.js';
import instagramGalleryRoutes from './instagram-gallery.routes.js';
import googlePlaceReviewsRoutes from './google-place-reviews.routes.js';
import mediaRoutes from './media.routes.js';
import ordersRoutes from './orders.routes.js';
import i18nAutomationRoutes from './i18n-automation.routes.js';
import adminBoardRoutes from './admin-board.routes.js';

export const router = Router();

router.use('/auth', authRoutes);
router.use('/booking', bookingRoutes);
router.use('/flashes', flashRoutes);
router.use('/instagram-gallery', instagramGalleryRoutes);
router.use('/google-place-reviews', googlePlaceReviewsRoutes);
router.use('/media', mediaRoutes);
router.use('/orders', ordersRoutes);
router.use('/automation/i18n', i18nAutomationRoutes);
router.use('/admin/board', adminBoardRoutes);

export default router;
