import express from 'express';
import {
  getMarketplaceItems,
  getMarketplaceItemById,
  createMarketplaceItem,
  updateMarketplaceItem,
  deleteMarketplaceItem,
  getMyMarketplaceItems,
} from '../controllers/marketplaceController.js';
import { protect, optionalAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', optionalAuth, getMarketplaceItems);
router.get('/my/listings', protect, getMyMarketplaceItems);
router.get('/:id', optionalAuth, getMarketplaceItemById);
router.post('/', protect, createMarketplaceItem);
router.put('/:id', protect, updateMarketplaceItem);
router.delete('/:id', protect, deleteMarketplaceItem);

export default router;
