require('dotenv').config({
  path: require('path').join(__dirname, '.env'),
  quiet: true,
});

const express = require('express');
const cors = require('cors');
const http = require('http');
const mongoose = require('mongoose');
const swaggerUi = require('swagger-ui-express');

const connectDatabase = require('./config/db');
const { initializeSocket } = require('./socket');
const openapiSpecification = require('./docs/openapi');

// ==========================================
// MONGOOSE CONFIGURATION
// ==========================================

mongoose.set('bufferCommands', true);
mongoose.set('bufferTimeoutMS', 60000);

// ==========================================
// ROUTES IMPORT
// ==========================================

const userRoutes = require('./routes/userRoutes');
const roleRoutes = require('./routes/roleRoutes');
const authRoutes = require('./routes/authRoutes');
const permissionRoutes = require('./routes/permissionRoutes');
const warehouseRoutes = require('./routes/warehouseRoutes');
const brandRoutes = require('./routes/brandRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const productAttributeRoutes = require('./routes/productAttributeRoutes');
const siteSettingsRoutes = require('./routes/siteSettingsRoutes');
const productRoutes = require('./routes/productRoutes');
const inventoryRoutes = require('./routes/inventoryRoutes');
const stockReservationRoutes = require('./routes/stockReservationRoutes');
const stockTransferRoutes = require('./routes/stockTransferRoutes');
const stockAdjustmentRoutes = require('./routes/stockAdjustmentRoutes');
const stockCountRoutes = require('./routes/stockCountRoutes');
const supplierRoutes = require('./routes/supplierRoutes');
const purchaseRoutes = require('./routes/purchaseRoutes');
const customerAuthRoutes = require('./routes/customerAuthRoutes');
const customerAdminRoutes = require('./routes/customerAdminRoutes');
const customerProfileRoutes = require('./routes/customerProfileRoutes');
const customerAddressRoutes = require('./routes/customerAddressRoutes');
const customerCartRoutes = require('./routes/customerCartRoutes');
const customerCheckoutRoutes = require('./routes/customerCheckoutRoutes');
const customerOrderRoutes = require('./routes/customerOrderRoutes');
const storeRoutes = require('./routes/storeRoutes');
const landingPageRoutes = require('./routes/landingPageRoutes');
const newsletterRoutes = require('./routes/newsletterRoutes');
const storeCheckoutRoutes = require('./routes/storeCheckoutRoutes');
const storeOrderAdminRoutes = require('./routes/storeOrderAdminRoutes');
const productCollectionRoutes = require('./routes/productCollectionRoutes');

const {
  handleStripeWebhook,
} = require('./controllers/storeCheckoutController');

// ==========================================
// APPLICATION CONFIGURATION
// ==========================================

const app = express();

const PORT = Number(process.env.PORT || 5000);

app.use(cors());

// ==========================================
// DATABASE HEALTH CHECK
// ==========================================

app.get('/health', async (_req, res) => {
  const states = {
    0: 'Disconnected',
    1: 'Connected',
    2: 'Connecting',
    3: 'Disconnecting',
  };

  let databaseHealthy = false;

  try {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.db.admin().ping();
      databaseHealthy = true;
    }
  } catch (error) {
    console.error('Database health check failed:', error.message);
  }

  return res.status(databaseHealthy ? 200 : 503).json({
    success: databaseHealthy,
    status: 'API is running',
    database: {
      status: states[mongoose.connection.readyState] || 'Unknown',
      connected: databaseHealthy,
      name: mongoose.connection.name || null,
      readyState: mongoose.connection.readyState,
    },
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// ==========================================
// DATABASE CONNECTION MIDDLEWARE
// ==========================================

app.use('/api', async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      console.log('Waiting for MongoDB connection...');

      await connectDatabase();
    }

    return next();

  } catch (error) {
    console.error('Database middleware error:', error.message);

    return res.status(503).json({
      success: false,
      message: 'Database temporarily unavailable. Please try again.',
    });
  }
});

// ==========================================
// STRIPE WEBHOOK
// Must be before express.json()
// ==========================================

app.post(
  '/api/payments/stripe/webhook',
  express.raw({ type: 'application/json' }),
  handleStripeWebhook
);

// ==========================================
// BODY PARSER
// ==========================================

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({
  extended: true,
  limit: '10mb',
}));

// ==========================================
// SWAGGER DOCUMENTATION
// ==========================================

app.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(openapiSpecification)
);

// ==========================================
// ROOT ROUTE
// ==========================================

app.get('/', (_req, res) => {
  return res.json({
    success: true,
    message: 'Ecommerce API is running successfully',
    documentation: '/api-docs',
    health: '/health',
  });
});

// ==========================================
// ADMIN AND MANAGEMENT ROUTES
// ==========================================

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/permissions', permissionRoutes);
app.use('/api/warehouses', warehouseRoutes);
app.use('/api/brands', brandRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/product-attributes', productAttributeRoutes);
app.use('/api/site-settings', siteSettingsRoutes);
app.use('/api/products', productRoutes);
app.use('/api/product-collections', productCollectionRoutes);

// ==========================================
// INVENTORY ROUTES
// ==========================================

app.use('/api/inventory/reservations', stockReservationRoutes);
app.use('/api/inventory/transfers', stockTransferRoutes);
app.use('/api/inventory/adjustments', stockAdjustmentRoutes);
app.use('/api/inventory/counts', stockCountRoutes);
app.use('/api/inventory', inventoryRoutes);

app.use('/api/suppliers', supplierRoutes);
app.use('/api/purchases', purchaseRoutes);

// ==========================================
// CUSTOMER ROUTES
// ==========================================

app.use('/api/customer/auth', customerAuthRoutes);
app.use('/api/admin/customers', customerAdminRoutes);
app.use('/api/customer/profile', customerProfileRoutes);
app.use('/api/customer/addresses', customerAddressRoutes);
app.use('/api/customer/cart', customerCartRoutes);
app.use('/api/customer/checkout', customerCheckoutRoutes);
app.use('/api/customer/orders', customerOrderRoutes);

// ==========================================
// STOREFRONT ROUTES
// ==========================================

app.use('/api/store/checkout', storeCheckoutRoutes);
app.use('/api/store', storeRoutes);
app.use('/api/admin/store-orders', storeOrderAdminRoutes);
app.use('/api/landing-page', landingPageRoutes);
app.use('/api/newsletter', newsletterRoutes);

// ==========================================
// 404 HANDLER
// ==========================================

app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// ==========================================
// GLOBAL ERROR HANDLER
// ==========================================

app.use((error, _req, res, next) => {
  console.error('Application error:', error);

  if (res.headersSent) {
    return next(error);
  }

  if (
    error.name === 'MongooseServerSelectionError' ||
    error.name === 'MongoServerSelectionError' ||
    error.name === 'MongoNetworkError' ||
    error.message?.includes('buffering timed out')
  ) {
    return res.status(503).json({
      success: false,
      message: 'Database connection temporarily unavailable',
    });
  }

  return res.status(error.status || 500).json({
    success: false,
    message: 'Internal server error',
    ...(process.env.NODE_ENV !== 'production' && {
      error: error.message,
    }),
  });
});

// ==========================================
// HTTP SERVER
// ==========================================

const httpServer = http.createServer(app);

async function startServer() {
  try {
    console.log('Starting application...');

    // Connect database before accepting requests
    await connectDatabase();

    // Initialize Socket.IO
    initializeSocket(httpServer);

    httpServer.listen(PORT, '0.0.0.0', () => {
      console.log('====================================');
      console.log('SERVER STARTED SUCCESSFULLY');
      console.log(`Port: ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV}`);
      console.log(`MongoDB: Connected`);
      console.log('====================================');
    });

  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

// ==========================================
// GRACEFUL SHUTDOWN
// ==========================================

async function shutdown(signal) {
  console.log(`${signal} received. Shutting down...`);

  const forceExit = setTimeout(() => {
    process.exit(1);
  }, 15000);

  forceExit.unref();

  httpServer.close(async () => {
    try {
      await mongoose.disconnect();
      console.log('MongoDB connection closed');
      clearTimeout(forceExit);
      process.exit(0);

    } catch (error) {
      console.error('Shutdown error:', error.message);
      process.exit(1);
    }
  });
}

// ==========================================
// APPLICATION STARTUP
// ==========================================

if (require.main === module) {
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  startServer();
}

module.exports = app;