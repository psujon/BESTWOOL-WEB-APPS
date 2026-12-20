const express = require('express');
const router = express.Router();
const approvalController = require('../controllers/approvalController');
const authenticateToken = require('../middlewares/auth');

router.use(authenticateToken);

// Request Endpoints
router.post('/order-increase', approvalController.createOrderIncreaseRequest);
router.post('/rewinding', approvalController.createRewindingRequest);

// Pending Listing Endpoints
router.get('/order-increase/pending', approvalController.getPendingOrderIncreases);
router.get('/rewinding/pending', approvalController.getPendingRewindings);
router.get('/production/pending', approvalController.getPendingProductions);

// Admin Action Endpoints
router.put('/order-increase/:id/approve', approvalController.approveOrderIncrease);
router.put('/order-increase/:id/reject', approvalController.rejectOrderIncrease);
router.put('/rewinding/:id/approve', approvalController.approveRewinding);
router.put('/rewinding/:id/reject', approvalController.rejectRewinding);
router.put('/production/bulk-approve', approvalController.bulkApproveProductions);
router.put('/production/bulk-reject', approvalController.bulkRejectProductions);
router.put('/production/:id/approve', approvalController.approveProduction);
router.put('/production/:id/reject', approvalController.rejectProduction);

module.exports = router;
