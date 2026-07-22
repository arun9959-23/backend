import { Router } from 'express';
import {
  getChallans,
  getChallanById,
  createChallan,
  updateChallanStatus,
  downloadChallanPdf,
} from '../controllers/challan.controller';
import { authenticateToken, requireRole } from '../middleware/auth';

const router = Router();

router.use(authenticateToken);

router.get('/', getChallans);
router.get('/:id', getChallanById);
router.get('/:id/pdf', downloadChallanPdf);
router.post('/', requireRole(['ADMIN', 'SALES']), createChallan);
router.patch('/:id/status', requireRole(['ADMIN', 'SALES', 'WAREHOUSE']), updateChallanStatus);

export default router;
