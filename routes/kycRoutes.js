const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const KYCController = require('../controllers/kycController');

// Create KYC submission
router.post('/submissions', KYCController.createSubmission);

// Upload documents (supports multiple files)
router.post(
    '/submissions/:customer_id/documents',
    upload.array('documents', 5), // Max 5 files
    KYCController.uploadDocuments
);

// Get customer by ID
router.get('/submissions/:id', KYCController.getCustomer);

// Get all customers
router.get('/submissions', KYCController.getAllCustomers);

// Update customer status
router.patch('/submissions/:id/status', KYCController.updateStatus);

// Download specific document
router.get('/submissions/:customer_id/documents/:doc_id/download', KYCController.downloadDocument);

// Delete customer
router.delete('/submissions/:id', KYCController.deleteCustomer);

module.exports = router;