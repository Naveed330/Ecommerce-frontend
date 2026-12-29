// const mongoose = require('mongoose');

// async function connectDatabase() {
//   const mongoUri = String(process.env.MONGO_URI || '').trim();
//   if (!mongoUri) throw new Error('Set MONGO_URI before starting the server');
//   const normalizedMongoUri = mongoUri.includes('?')
//     ? `${mongoUri}&retryWrites=false`
//     : `${mongoUri}?retryWrites=false`;

//   await mongoose.connect(normalizedMongoUri);
//   console.log('MongoDB connected');
// }

// module.exports = connectDatabase;

const mongoose = require('mongoose');

// ==========================================
// MONGOOSE GLOBAL CONFIGURATION
// ==========================================

mongoose.set('bufferCommands', true);
mongoose.set('bufferTimeoutMS', 60000);

// Prevent duplicate database connections
let connectionPromise = null;

// ==========================================
// DATABASE CONNECTION
// ==========================================

async function connectDatabase() {
  // Already connected
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  // Connection already in progress
  if (connectionPromise) {
    return connectionPromise;
  }

  const mongoUri = String(
    process.env.MONGO_URI || ''
  ).trim();

  if (!mongoUri) {
    throw new Error(
      'MONGO_URI is missing in environment variables'
    );
  }

  console.log('====================================');
  console.log('Connecting to MongoDB...');
  console.log('====================================');

  connectionPromise = (async () => {
    try {
      await mongoose.connect(mongoUri, {
        // Connection timeouts
        serverSelectionTimeoutMS: 60000,
        connectTimeoutMS: 60000,
        socketTimeoutMS: 120000,

        // Mongoose buffering
        bufferCommands: true,
        bufferTimeoutMS: 60000,

        // Connection pool configuration
        maxPoolSize: 20,
        minPoolSize: 0,
        maxIdleTimeMS: 60000,
        waitQueueTimeoutMS: 30000,

        // Connection monitoring
        heartbeatFrequencyMS: 10000,

        // Retry configuration
        retryWrites: false,
        retryReads: true,
      });

      console.log('====================================');
      console.log('MongoDB connected successfully');
      console.log(`Database: ${mongoose.connection.name}`);
      console.log(`Host: ${mongoose.connection.host}`);
      console.log(`Ready State: ${mongoose.connection.readyState}`);
      console.log('====================================');

      return mongoose.connection;

    } catch (error) {
      console.error('====================================');
      console.error('MongoDB connection failed');
      console.error(`Error Name: ${error.name}`);
      console.error(`Error Message: ${error.message}`);
      console.error('====================================');

      throw error;

    } finally {
      connectionPromise = null;
    }
  })();

  return connectionPromise;
}

// ==========================================
// DATABASE CONNECTION EVENTS
// ==========================================

mongoose.connection.on('connecting', () => {
  console.log('MongoDB is connecting...');
});

mongoose.connection.on('connected', () => {
  console.log('MongoDB connection established');
});

mongoose.connection.on('disconnected', () => {
  console.warn('MongoDB disconnected');
});

mongoose.connection.on('reconnected', () => {
  console.log('MongoDB reconnected successfully');
});

mongoose.connection.on('error', (error) => {
  console.error('MongoDB connection error:', error.message);
});

mongoose.connection.on('close', () => {
  console.warn('MongoDB connection closed');
});

// ==========================================
// EXPORT DATABASE CONNECTION
// ==========================================

module.exports = connectDatabase;
