require('dotenv').config();

const mongoose = require('mongoose');
const connectDatabase = require('../config/db');
const Permission = require('../models/Permission');

const APP_MANAGEMENT = 'app_management';

const permissions = [
  // =========================================================
  // APP MANAGEMENT
  // =========================================================

  // Users
  {
    module: APP_MANAGEMENT,
    submodule: 'users',
    action: 'create',
    name: 'app_management:users:create',
    description: 'Create users',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'users',
    action: 'read',
    name: 'app_management:users:read',
    description: 'View users',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'users',
    action: 'update',
    name: 'app_management:users:update',
    description: 'Update users',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'users',
    action: 'delete',
    name: 'app_management:users:delete',
    description: 'Delete users',
  },

  // Roles
  {
    module: APP_MANAGEMENT,
    submodule: 'roles',
    action: 'create',
    name: 'app_management:roles:create',
    description: 'Create roles',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'roles',
    action: 'read',
    name: 'app_management:roles:read',
    description: 'View roles',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'roles',
    action: 'update',
    name: 'app_management:roles:update',
    description: 'Update roles',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'roles',
    action: 'delete',
    name: 'app_management:roles:delete',
    description: 'Delete roles',
  },

  // Products
  {
    module: APP_MANAGEMENT,
    submodule: 'products',
    action: 'create',
    name: 'app_management:products:create',
    description: 'Create products',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'products',
    action: 'read',
    name: 'app_management:products:read',
    description: 'View products',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'products',
    action: 'update',
    name: 'app_management:products:update',
    description: 'Update products',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'products',
    action: 'delete',
    name: 'app_management:products:delete',
    description: 'Delete products',
  },

  // Product attributes
  {
    module: APP_MANAGEMENT,
    submodule: 'products',
    action: 'attribute_manage',
    name: 'app_management:products:attribute_manage',
    description: 'Manage product attributes',
  },

  // Inventory operations
  {
    module: APP_MANAGEMENT,
    submodule: 'inventory',
    action: 'read',
    name: 'app_management:inventory:read',
    description: 'View inventory and stock operations',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'inventory',
    action: 'create',
    name: 'app_management:inventory:create',
    description: 'Create inventory stock records',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'inventory',
    action: 'update',
    name: 'app_management:inventory:update',
    description: 'Update inventory records',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'inventory',
    action: 'adjust',
    name: 'app_management:inventory:adjust',
    description: 'Adjust stock levels',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'inventory',
    action: 'transfer',
    name: 'app_management:inventory:transfer',
    description: 'Transfer inventory between warehouses',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'inventory',
    action: 'count',
    name: 'app_management:inventory:count',
    description: 'Count inventory and post stock counts',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'inventory',
    action: 'reserve',
    name: 'app_management:inventory:reserve',
    description: 'Reserve inventory',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'inventory',
    action: 'approve',
    name: 'app_management:inventory:approve',
    description: 'Approve inventory adjustments, transfers, and counts',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'inventory',
    action: 'post',
    name: 'app_management:inventory:post',
    description: 'Post inventory adjustments and stock counts',
  },

  // Categories
  {
    module: APP_MANAGEMENT,
    submodule: 'categories',
    action: 'create',
    name: 'app_management:categories:create',
    description: 'Create categories',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'categories',
    action: 'read',
    name: 'app_management:categories:read',
    description: 'View categories',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'categories',
    action: 'update',
    name: 'app_management:categories:update',
    description: 'Update categories',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'categories',
    action: 'delete',
    name: 'app_management:categories:delete',
    description: 'Delete categories',
  },

  // Brands
  {
    module: APP_MANAGEMENT,
    submodule: 'brands',
    action: 'create',
    name: 'app_management:brands:create',
    description: 'Create brands',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'brands',
    action: 'read',
    name: 'app_management:brands:read',
    description: 'View brands',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'brands',
    action: 'update',
    name: 'app_management:brands:update',
    description: 'Update brands',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'brands',
    action: 'delete',
    name: 'app_management:brands:delete',
    description: 'Delete brands',
  },

  // Warehouses
  {
    module: APP_MANAGEMENT,
    submodule: 'warehouses',
    action: 'create',
    name: 'app_management:warehouses:create',
    description: 'Create warehouses',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'warehouses',
    action: 'read',
    name: 'app_management:warehouses:read',
    description: 'View warehouses',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'warehouses',
    action: 'update',
    name: 'app_management:warehouses:update',
    description: 'Update warehouses',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'warehouses',
    action: 'delete',
    name: 'app_management:warehouses:delete',
    description: 'Delete warehouses',
  },

  // Suppliers
  {
    module: APP_MANAGEMENT,
    submodule: 'suppliers',
    action: 'create',
    name: 'app_management:suppliers:create',
    description: 'Create suppliers',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'suppliers',
    action: 'read',
    name: 'app_management:suppliers:read',
    description: 'View suppliers',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'suppliers',
    action: 'update',
    name: 'app_management:suppliers:update',
    description: 'Update suppliers',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'suppliers',
    action: 'delete',
    name: 'app_management:suppliers:delete',
    description: 'Delete suppliers',
  },

  // Purchasing
  {
    module: APP_MANAGEMENT,
    submodule: 'purchases',
    action: 'create',
    name: 'app_management:purchases:create',
    description: 'Create purchase orders and goods receipts',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'purchases',
    action: 'read',
    name: 'app_management:purchases:read',
    description: 'View purchase orders and goods receipts',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'purchases',
    action: 'update',
    name: 'app_management:purchases:update',
    description: 'Update purchase orders',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'purchases',
    action: 'approve',
    name: 'app_management:purchases:approve',
    description: 'Place purchase orders',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'purchases',
    action: 'receive',
    name: 'app_management:purchases:receive',
    description: 'Post goods receipts and receive stock',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'purchases',
    action: 'cancel',
    name: 'app_management:purchases:cancel',
    description: 'Cancel purchase orders and goods receipts',
  },

  // Site settings
  {
    module: APP_MANAGEMENT,
    submodule: 'site_settings',
    action: 'read',
    name: 'app_management:site_settings:read',
    description: 'View website branding and storefront settings',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'site_settings',
    action: 'update',
    name: 'app_management:site_settings:update',
    description: 'Update website branding and storefront settings',
  },

  // Storefront orders
  {
    module: APP_MANAGEMENT,
    submodule: 'customers',
    action: 'read',
    name: 'app_management:customers:read',
    description: 'View storefront customers',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'orders',
    action: 'read',
    name: 'app_management:orders:read',
    description: 'View storefront orders',
  },
  {
    module: APP_MANAGEMENT,
    submodule: 'orders',
    action: 'update',
    name: 'app_management:orders:update',
    description: 'Update storefront order status, fulfilment and cancellations',
  },
];

async function seedPermissions() {
  const permissionDocuments = await Promise.all(
    permissions.map((permission) =>
      Permission.findOneAndUpdate(
        { name: permission.name },
        {
          $set: {
            module: permission.module,
            submodule: permission.submodule,
            action: permission.action,
            description: permission.description,
          },
        },
        {
          upsert: true,
          returnDocument: 'after',
          setDefaultsOnInsert: true,
        },
      ),
    ),
  );

  console.log(`Seeded ${permissionDocuments.length} permissions`);

  return permissionDocuments;
}

async function runPermissionSeed() {
  try {
    await connectDatabase();

    await seedPermissions();

    console.log('Permission seed completed successfully');
  } catch (error) {
    console.error('Permission seed failed:', error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  runPermissionSeed();
}

module.exports = {
  permissions,
  seedPermissions,
};
