import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { apiLimiter } from '../middleware/rateLimiter.js';
import { assistWithCloudAi, getAiStatus } from '../controllers/aiController.js';

const router = express.Router();

router.use(apiLimiter);
router.use(requireAuth);

router.get('/status', getAiStatus);
router.post('/assist', assistWithCloudAi);

export default router;
