const express = require('express');
const router = express.Router();
const salaryController = require('../controllers/salaryController');
const authenticateToken = require('../middlewares/auth');

router.use(authenticateToken);

router.post('/preview', salaryController.previewSalary);
router.post('/process', salaryController.processSalary);
router.get('/batches', salaryController.getBatches);
router.get('/batches/:id', salaryController.getBatchById);
router.get('/batches/:id/pdf', salaryController.generateBatchPdf);
router.get('/batches/:id/excel', salaryController.generateBatchExcel);
router.delete('/batches/:id', salaryController.deleteBatch);
router.put('/items/:itemId', salaryController.updateSalaryItem);
router.get('/summary-pdf', salaryController.generateSectionSummaryPdf);

module.exports = router;
