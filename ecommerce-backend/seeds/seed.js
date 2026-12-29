require('dotenv').config();

const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const connectDatabase = require('../config/db');
const Role = require('../models/Role');
const User = require('../models/User');

const { seedPermissions } = require('./permissionSeed');
const { ensureDefaultCollections } = require('../services/productCollectionService');

async function seed() {
  await connectDatabase();

  // =========================================================
  // 1. SEED ALL PERMISSIONS
  // =========================================================

  const permissionDocuments = await seedPermissions();

  console.log(`Permissions ready: ${permissionDocuments.length}`);


  // =========================================================
  // 2. CREATE / UPDATE ADMIN ROLE
  // =========================================================

  const adminRole = await Role.findOneAndUpdate(
    {
      name: 'admin',
    },
    {
      $set: {
        name: 'admin',
        permissions: permissionDocuments.map(
          ({ _id }) => _id
        ),
      },
    },
    {
      upsert: true,
      returnDocument: 'after',
      setDefaultsOnInsert: true,
    }
  );

  console.log(`Admin role ready: ${adminRole._id}`);


  // =========================================================
  // 3. CREATE / UPDATE ADMIN USER
  // =========================================================

  const adminEmail = 'admin@gmail.com';

  const adminPassword =
    process.env.SEED_ADMIN_PASSWORD || '123';

  const password = await bcrypt.hash(adminPassword, 12);

  const adminUser = await User.findOneAndUpdate(
    {
      email: adminEmail,
    },
    {
      $set: {
        firstName: 'System',
        lastName: 'Admin',
        email: adminEmail,
        password,
        status: 'ACTIVE',

        // Single role
        role: adminRole._id,
      },
    },
    {
      upsert: true,
      returnDocument: 'after',
      setDefaultsOnInsert: true,
    }
  );

  console.log(`Admin user ready: ${adminUser.email}`);

  // =========================================================
  // 4. DEFAULT PRODUCT COLLECTIONS (new-arrival, recommended, packages)
  // =========================================================

  const createdCollections = await ensureDefaultCollections(adminUser._id);
  console.log(`Product collections created: ${createdCollections}`);


  // =========================================================
  // DONE
  // =========================================================

  console.log('\n======================================');
  console.log('Database seed completed successfully');
  console.log('======================================');
  console.log(`Permissions : ${permissionDocuments.length}`);
  console.log(`Role        : ${adminRole.name}`);
  console.log(`Admin       : ${adminUser.email}`);
  console.log('======================================\n');
}


if (require.main === module) {
  seed()
    .catch((error) => {
      console.error('Seed failed:', error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await mongoose.disconnect();
    });
}


module.exports = {
  seed,
};
