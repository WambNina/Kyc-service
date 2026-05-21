const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('./swagger.json');
const { testConnection } = require('./config/database');
const kycRoutes = require('./routes/kycRoutes');
const multer = require('multer');

require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3005;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Swagger UI
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument, {
    explorer: true,
    customCss: '.swagger-ui .topbar { display: none }',
    customSiteTitle: "KYC Service API Documentation"
}));

// Static files for uploaded documents (protected in production)
app.use('/uploads', express.static('uploads'));

// API Routes
app.use('/api/v1', kycRoutes);

// Health check
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'UP',
        service: 'KYC Service',
        timestamp: new Date().toISOString()
    });
});

// Root redirect to API docs
app.get('/', (req, res) => {
    res.redirect('/api-docs');
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route not found'
    });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Global error:', err);
    
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                success: false,
                message: 'File too large. Maximum size is 5MB.'
            });
        }
    }
    
    res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: err.message
    });
});

// Start server
const startServer = async () => {
    await testConnection();
    
    app.listen(PORT, () => {
        console.log(`🚀 KYC Server running on port ${PORT}`);
        console.log(`📚 Swagger UI available at http://localhost:${PORT}/api-docs`);
        console.log(`🔧 Environment: ${process.env.NODE_ENV || 'development'}`);
    });
};

startServer();