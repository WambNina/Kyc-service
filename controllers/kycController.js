const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');
const KYCModel = require('../models/kycModel');

class KYCController {
    // Create new KYC submission
    static async createSubmission(req, res) {
        try {
            const {
                full_name,
                date_of_birth,
                address,
                city,
                state,
                postal_code,
                country,
                id_type,
                id_number,
                id_issuing_country,
                is_us_person,
                email,
                phone
            } = req.body;

            // Validation
            if (!full_name || !date_of_birth || !address || !city || !postal_code || 
                !country || !id_type || !id_number) {
                return res.status(400).json({
                    success: false,
                    message: 'Missing required fields'
                });
            }

            // Validate ID type logic
            const usPerson = is_us_person === true || is_us_person === 'true';
            if (usPerson && id_type !== 'TIN') {
                return res.status(400).json({
                    success: false,
                    message: 'U.S. persons must provide a TIN (Taxpayer Identification Number)'
                });
            }

            if (!usPerson && id_type === 'TIN') {
                return res.status(400).json({
                    success: false,
                    message: 'Non-U.S. persons cannot use TIN. Use PASSPORT, ALIEN_ID, or GOVERNMENT_ID'
                });
            }

            // Check for duplicate ID number
            const exists = await KYCModel.checkIdNumberExists(id_number);
            if (exists) {
                return res.status(409).json({
                    success: false,
                    message: 'A customer with this ID number already exists'
                });
            }

            const customerId = uuidv4();

            await KYCModel.createCustomer({
                id: customerId,
                full_name,
                date_of_birth,
                address,
                city,
                state: state || null,
                postal_code,
                country,
                id_type,
                id_number,
                id_issuing_country: id_issuing_country || null,
                is_us_person: usPerson,
                email: email || null,
                phone: phone || null
            });

            const customer = await KYCModel.getCustomerById(customerId);

            res.status(201).json({
                success: true,
                message: 'KYC submission created successfully',
                data: customer
            });

        } catch (error) {
            console.error('Create submission error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: error.message
            });
        }
    }

    // Upload documents
    static async uploadDocuments(req, res) {
        try {
            const { customer_id } = req.params;
            
            if (!req.files || req.files.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'No files uploaded'
                });
            }

            // Validate customer exists
            const customer = await KYCModel.getCustomerById(customer_id);
            if (!customer) {
                // Clean up uploaded files if customer doesn't exist
                req.files.forEach(file => {
                    fs.unlinkSync(file.path);
                });
                return res.status(404).json({
                    success: false,
                    message: 'Customer not found'
                });
            }

            const uploadedDocs = [];
            const documentType = req.body.document_type || 'OTHER';

            for (const file of req.files) {
                const docId = uuidv4();
                
                await KYCModel.saveDocument({
                    id: docId,
                    customer_id,
                    document_type: documentType,
                    original_name: file.originalname,
                    file_name: file.filename,
                    file_path: file.path,
                    mime_type: file.mimetype,
                    file_size: file.size
                });

                uploadedDocs.push({
                    id: docId,
                    document_type: documentType,
                    file_name: file.filename,
                    original_name: file.originalname
                });
            }

            res.status(201).json({
                success: true,
                message: `${uploadedDocs.length} document(s) uploaded successfully`,
                data: uploadedDocs
            });

        } catch (error) {
            // Clean up files on error
            if (req.files) {
                req.files.forEach(file => {
                    if (fs.existsSync(file.path)) {
                        fs.unlinkSync(file.path);
                    }
                });
            }
            
            console.error('Upload documents error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: error.message
            });
        }
    }

    // Get customer by ID
    static async getCustomer(req, res) {
        try {
            const { id } = req.params;
            const customer = await KYCModel.getCustomerById(id);

            if (!customer) {
                return res.status(404).json({
                    success: false,
                    message: 'Customer not found'
                });
            }

            res.status(200).json({
                success: true,
                data: customer
            });

        } catch (error) {
            console.error('Get customer error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error'
            });
        }
    }

    // Get all customers
    static async getAllCustomers(req, res) {
        try {
            const limit = parseInt(req.query.limit) || 10;
            const offset = parseInt(req.query.offset) || 0;

            const customers = await KYCModel.getAllCustomers(limit, offset);

            res.status(200).json({
                success: true,
                count: customers.length,
                data: customers
            });

        } catch (error) {
            console.error('Get all customers error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error'
            });
        }
    }

    // Update customer status
    static async updateStatus(req, res) {
        try {
            const { id } = req.params;
            const { status } = req.body;

            if (!['PENDING', 'VERIFIED', 'REJECTED'].includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid status. Must be PENDING, VERIFIED, or REJECTED'
                });
            }

            const updated = await KYCModel.updateStatus(id, status);
            
            if (!updated) {
                return res.status(404).json({
                    success: false,
                    message: 'Customer not found'
                });
            }

            res.status(200).json({
                success: true,
                message: `Customer status updated to ${status}`
            });

        } catch (error) {
            console.error('Update status error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error'
            });
        }
    }

    // Download document
    static async downloadDocument(req, res) {
        try {
            const { customer_id, doc_id } = req.params;
            
            const documents = await KYCModel.getDocumentsByCustomerId(customer_id);
            const document = documents.find(doc => doc.id === doc_id);

            if (!document) {
                return res.status(404).json({
                    success: false,
                    message: 'Document not found'
                });
            }

            const filePath = path.resolve(document.file_path);
            
            if (!fs.existsSync(filePath)) {
                return res.status(404).json({
                    success: false,
                    message: 'File not found on server'
                });
            }

            res.setHeader('Content-Type', document.mime_type);
            res.setHeader('Content-Disposition', `attachment; filename="${document.original_name}"`);
            
            const fileStream = fs.createReadStream(filePath);
            fileStream.pipe(res);

        } catch (error) {
            console.error('Download document error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error'
            });
        }
    }

    // Delete customer
    static async deleteCustomer(req, res) {
        try {
            const { id } = req.params;
            
            // Get documents to delete files
            const documents = await KYCModel.getDocumentsByCustomerId(id);
            
            // Delete physical files
            documents.forEach(doc => {
                if (fs.existsSync(doc.file_path)) {
                    fs.unlinkSync(doc.file_path);
                }
            });

            // Customer deletion will cascade to documents in DB
            const { pool } = require('../config/database');
            const [result] = await pool.execute('DELETE FROM customers WHERE id = ?', [id]);

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Customer not found'
                });
            }

            res.status(200).json({
                success: true,
                message: 'Customer and associated documents deleted successfully'
            });

        } catch (error) {
            console.error('Delete customer error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error'
            });
        }
    }
}

module.exports = KYCController;