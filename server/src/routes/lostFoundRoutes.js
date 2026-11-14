import express from 'express';
import {
  getLostFoundItems,
  getLostFoundItemById,
  createLostFoundItem,
  updateLostFoundItem,
  deleteLostFoundItem,
  getMatchesForItem,
  resolveMatch,
  getMyReports,
} from '../controllers/lostFoundController.js';
import { protect, optionalAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', optionalAuth, getLostFoundItems);
router.get('/my/reports', protect, getMyReports);
router.get('/:id', optionalAuth, getLostFoundItemById);
router.get('/:id/matches', optionalAuth, getMatchesForItem);
router.post('/', protect, createLostFoundItem);
router.put('/:id', protect, updateLostFoundItem);
router.delete('/:id', protect, deleteLostFoundItem);
router.put('/:id/resolve', protect, resolveMatch);

export default router;
