const express = require('express');
const router = express.Router();
const rateIncrementController = require('../controllers/rateIncrementController');
const authenticateToken = require('../middlewares/auth');

router.use(authenticateToken);

router.post('/apply', rateIncrementController.applyIncrement);
router.get('/style-report/:styleId', rateIncrementController.getStyleRateReport);
router.get('/', rateIncrementController.getBatches);
router.get('/:batchId', rateIncrementController.getBatchById);
router.post('/:batchId/revert', rateIncrementController.revertBatch);
router.post('/items/:itemId/revert', rateIncrementController.revertItem);

module.exports = router;
