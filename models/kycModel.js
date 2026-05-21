const { pool } = require('../config/database');

class KYCModel {
    // Create new customer
    static async createCustomer(customerData) {
        const {
            id, full_name, date_of_birth, address, city, state,
            postal_code, country, id_type, id_number,
            id_issuing_country, is_us_person, email, phone
        } = customerData;

        const query = `
            INSERT INTO customers 
            (id, full_name, date_of_birth, address, city, state, postal_code, 
             country, id_type, id_number, id_issuing_country, is_us_person, email, phone)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;

        const [result] = await pool.execute(query, [
            id, full_name, date_of_birth, address, city, state,
            postal_code, country, id_type, id_number,
            id_issuing_country, is_us_person, email, phone
        ]);

        return result;
    }

    // Get customer by ID
static async getCustomerById(id) {
        // Query 1: Get customer details
        const customerQuery = 'SELECT * FROM customers WHERE id = ?';
        const [customerRows] = await pool.execute(customerQuery, [id]);
        
        if (customerRows.length === 0) return null;
        
        const customer = customerRows[0];
        
        // Query 2: Get documents separately
        const docQuery = `
            SELECT id, document_type, file_name, mime_type, upload_date 
            FROM documents 
            WHERE customer_id = ? 
            ORDER BY upload_date DESC
        `;
        const [docRows] = await pool.execute(docQuery, [id]);
        
        customer.documents = docRows || [];
        
        return customer;
    }

    // Get all customers with pagination
    static async getAllCustomers(limit = 10, offset = 0) {
        const query = `
            SELECT id, full_name, date_of_birth, address, city, state, country,
                   id_type, id_number, status, created_at
            FROM customers
            ORDER BY created_at DESC
            LIMIT ? OFFSET ?
        `;
        
        const [rows] = await pool.execute(query, [limit, offset]);
        return rows;
    }

    // Update customer status
    static async updateStatus(id, status) {
        const query = 'UPDATE customers SET status = ? WHERE id = ?';
        const [result] = await pool.execute(query, [status, id]);
        return result.affectedRows > 0;
    }

    // Check if ID number already exists
    static async checkIdNumberExists(idNumber, excludeId = null) {
        let query = 'SELECT id FROM customers WHERE id_number = ?';
        const params = [idNumber];
        
        if (excludeId) {
            query += ' AND id != ?';
            params.push(excludeId);
        }
        
        const [rows] = await pool.execute(query, params);
        return rows.length > 0;
    }

    // Save document metadata
    static async saveDocument(docData) {
        const {
            id, customer_id, document_type, original_name,
            file_name, file_path, mime_type, file_size
        } = docData;

        const query = `
            INSERT INTO documents 
            (id, customer_id, document_type, original_name, file_name, file_path, mime_type, file_size)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `;

        const [result] = await pool.execute(query, [
            id, customer_id, document_type, original_name,
            file_name, file_path, mime_type, file_size
        ]);

        return result;
    }

    // Get documents by customer ID
    static async getDocumentsByCustomerId(customerId) {
        const query = 'SELECT * FROM documents WHERE customer_id = ? ORDER BY upload_date DESC';
        const [rows] = await pool.execute(query, [customerId]);
        return rows;
    }

    // Delete document
    static async deleteDocument(id) {
        const query = 'DELETE FROM documents WHERE id = ?';
        const [result] = await pool.execute(query, [id]);
        return result.affectedRows > 0;
    }
}

module.exports = KYCModel;