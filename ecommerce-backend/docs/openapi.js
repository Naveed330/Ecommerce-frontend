const openapiSpecification = {
  openapi: '3.0.3',
  info: {
    title: 'Ecommerce API',
    version: '1.0.0',
    description: 'Authentication, user management, warehouse operations, catalog management, and inventory tracking API.',
  },
  servers: [
    { url: 'https://kk1v9h5c-5000.inc1.devtunnels.ms', description: 'Local development' },
  ],
  tags: [
    { name: 'Health' },
    { name: 'Authentication' },
    { name: 'Customer Authentication' },
    { name: 'Customer Profile' },
    { name: 'Customer Addresses' },
    { name: 'Customer Cart' },
    { name: 'Customer Checkout' },
    { name: 'Customer Orders' },
    { name: 'Store Catalog' },
    { name: 'Product Collections' },
    { name: 'Store Reviews' },
    { name: 'Store Orders' },
    { name: 'Admin Store Orders' },
    { name: 'Users' },
    { name: 'Roles' },
    { name: 'Permissions' },
    { name: 'Warehouses' },
    { name: 'Brands' },
    { name: 'Categories' },
    { name: 'Product Attributes' },
    { name: 'Site Settings' },
    { name: 'Products' },
    { name: 'Inventory' },
    { name: 'Inventory Reservations' },
    { name: 'Inventory Transfers' },
    { name: 'Inventory Adjustments' },
    { name: 'Inventory Counts' },
    { name: 'Suppliers' },
    { name: 'Purchasing' },
    { name: 'Public Storefront' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
      customerBearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'JWT for storefront customers only (userType=CUSTOMER).',
      },
    },
    schemas: {
      Permission: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '65f1a2b3c4d5e6f789012345' },
          module: { type: 'string', example: 'app_management' },
          submodule: { type: 'string', nullable: true, example: 'users' },
          action: { type: 'string', example: 'create' },
          name: { type: 'string', example: 'app_management:users:create' },
          description: { type: 'string', example: 'Create users' },
        },
      },
      Role: {
        type: 'object',
        required: ['name', 'permissions'],
        properties: {
          _id: { type: 'string' },
          name: { type: 'string', example: 'manager' },
          permissions: {
            type: 'array',
            items: { oneOf: [{ type: 'string' }, { $ref: '#/components/schemas/Permission' }] },
          },
          status: { type: 'string', enum: ['ACTIVE', 'DELETED'], example: 'ACTIVE' },
          deletedAt: { type: 'string', format: 'date-time', nullable: true, example: '2026-09-17T10:00:00.000Z' },
        },
        example: {
          _id: '65f1a2b3c4d5e6f789012345',
          name: 'manager',
          permissions: ['65f1a2b3c4d5e6f789012346'],
          status: 'ACTIVE',
          deletedAt: null,
        },
      },
      User: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          id: { type: 'string' },
          firstName: { type: 'string', example: 'Jane' },
          lastName: { type: 'string', example: 'Doe' },
          email: { type: 'string', format: 'email', example: 'jane@example.com' },
          phone: { type: 'string', nullable: true, example: '+123456789' },
          avatarUrl: { type: 'string', format: 'uri', nullable: true },
          status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'BLOCKED', 'DELETED'], example: 'ACTIVE' },
          deletedAt: { type: 'string', format: 'date-time', nullable: true, example: '2026-09-17T10:00:00.000Z' },
          role: { oneOf: [{ type: 'string' }, { $ref: '#/components/schemas/Role' }] },
          lastLoginAt: { type: 'string', format: 'date-time', nullable: true },
        },
        example: {
          _id: '65f1a2b3c4d5e6f789012345',
          firstName: 'Jane',
          lastName: 'Doe',
          email: 'jane@example.com',
          phone: '+123456789',
          avatarUrl: 'https://minio.example.com/ecommerce/users/avatars/abc123.jpg',
          status: 'ACTIVE',
          deletedAt: null,
          role: '65f1a2b3c4d5e6f789012346',
          lastLoginAt: '2026-09-17T08:30:00.000Z',
        },
      },
      Warehouse: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '65f1a2b3c4d5e6f789012345' },
          name: { type: 'string', example: 'Main Warehouse' },
          code: { type: 'string', example: 'MAIN-WH' },
          address: { $ref: '#/components/schemas/Address' },
          phone: { type: 'string', nullable: true, example: '+971500000000' },
          imageUrl: { type: 'string', format: 'uri', nullable: true, example: 'https://minio.example.com/ecommerce/warehouses/images/uuid.jpg' },
          coverImageUrl: { type: 'string', format: 'uri', nullable: true, example: 'https://minio.example.com/ecommerce/warehouses/cover-images/uuid.jpg' },
          status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'], example: 'ACTIVE' },
        },
        example: {
          _id: '65f1a2b3c4d5e6f789012345',
          name: 'Habibi Warehouse',
          code: 'HABIBI-WH',
          address: {
            addressLine1: 'Al Qusais Street 12',
            addressLine2: 'Warehouse District',
            city: 'Dubai',
            state: 'Dubai',
            country: 'UAE',
            postalCode: '00000',
          },
          phone: '+971500000000',
          imageUrl: 'https://minio.example.com/ecommerce/warehouses/images/6bb7f2e5-8d3c-4d58-b0a0-8d69c04b09cb.jpg',
          coverImageUrl: 'https://minio.example.com/ecommerce/warehouses/cover-images/51aaee9d-311c-4d7d-b8a0-85d0f8a660d8.jpg',
          status: 'ACTIVE',
        },
      },
      Brand: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '65f1a2b3c4d5e6f789012360' },
          name: { type: 'string', example: 'Nike' },
          slug: { type: 'string', example: 'nike' },
          description: { type: 'string', example: 'Performance and lifestyle products' },
          logoUrl: { type: 'string', format: 'uri', nullable: true, example: 'https://minio.example.com/ecommerce/brands/logos/nike.png' },
          website: { type: 'string', nullable: true, example: 'https://nike.com' },
          status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'DELETED'], example: 'ACTIVE' },
          deletedAt: { type: 'string', format: 'date-time', nullable: true },
          sortOrder: { type: 'integer', example: 1 },
        },
      },
      Category: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '65f1a2b3c4d5e6f789012361' },
          name: { type: 'string', example: 'Men' },
          slug: { type: 'string', example: 'men' },
          description: { type: 'string', example: 'Men casual wear' },
          imageUrl: { type: 'string', format: 'uri', nullable: true, example: 'https://minio.example.com/ecommerce/categories/images/men.jpg' },
          parent: { type: 'string', nullable: true, example: '65f1a2b3c4d5e6f789012362' },
          status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'DELETED'], example: 'ACTIVE' },
          deletedAt: { type: 'string', format: 'date-time', nullable: true },
          sortOrder: { type: 'integer', example: 0 },
        },
      },
      ProductAttribute: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '65f1a2b3c4d5e6f789012345' },
          name: { type: 'string', example: 'Color' },
          slug: { type: 'string', example: 'color' },
          description: { type: 'string', example: 'Product color' },
          type: { type: 'string', enum: ['text', 'number', 'boolean', 'select', 'multiselect', 'color', 'date'], example: 'select' },
          unit: { type: 'string', nullable: true, example: 'kg' },
          options: {
            type: 'array',
            items: { type: 'string', example: '66f1a2b3c4d5e6f789012399' },
            example: ['66f1a2b3c4d5e6f789012399'],
          },
          isVariantAttribute: { type: 'boolean', example: true },
          isFilterable: { type: 'boolean', example: true },
          isRequired: { type: 'boolean', example: false },
          status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'DELETED'], example: 'ACTIVE' },
        },
      },
      ProductAttributeOption: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '66f1a2b3c4d5e6f789012399' },
          attribute: { type: 'string', example: '65f1a2b3c4d5e6f789012345' },
          label: { type: 'string', example: 'Red' },
          value: { type: 'string', example: 'red' },
          sortOrder: { type: 'integer', example: 1 },
          status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'DELETED'], example: 'ACTIVE' },
          metadata: { type: 'object', additionalProperties: true },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      ProductAttributeValue: {
        type: 'object',
        properties: {
          attribute: { type: 'string', example: '65f1a2b3c4d5e6f789012345' },
          value: { type: ['string', 'number', 'boolean', 'array', 'object'], example: 'Red' },
          displayValue: { type: 'string', example: 'Red' },
        },
      },
      WebsiteSettingsTheme: {
        type: 'object',
        properties: {
          mode: { type: 'string', enum: ['light', 'dark', 'auto'], example: 'light' },
          primaryColor: { type: 'string', example: '#1f2937' },
          secondaryColor: { type: 'string', example: '#f59e0b' },
          accentColor: { type: 'string', example: '#22c55e' },
          backgroundColor: { type: 'string', example: '#ffffff' },
          surfaceColor: { type: 'string', example: '#f8fafc' },
          textColor: { type: 'string', example: '#0f172a' },
          mutedTextColor: { type: 'string', example: '#475569' },
        },
      },
      WebsiteSettingsHeader: {
        type: 'object',
        properties: {
          enabled: { type: 'boolean', example: true },
          showSearch: { type: 'boolean', example: true },
          showCart: { type: 'boolean', example: true },
          announcementBar: { type: 'string', example: 'Free shipping on orders over $100' },
          menuItems: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: { type: 'string', example: 'Shop' },
                url: { type: 'string', example: '/shop' },
                openInNewTab: { type: 'boolean', example: false },
              },
            },
          },
        },
      },
      WebsiteSettingsFooter: {
        type: 'object',
        properties: {
          showNewsletter: { type: 'boolean', example: true },
          columns: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string', example: 'Company' },
                links: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      label: { type: 'string', example: 'About us' },
                      url: { type: 'string', example: '/about' },
                    },
                  },
                },
              },
            },
          },
        },
      },
      WebsiteSettingsContact: {
        type: 'object',
        properties: {
          email: { type: 'string', example: 'hello@company.com' },
          phone: { type: 'string', example: '+971500000000' },
          address: { type: 'string', example: 'Downtown Business Bay' },
          city: { type: 'string', example: 'Dubai' },
          country: { type: 'string', example: 'UAE' },
          timezone: { type: 'string', example: 'UTC' },
        },
      },
      WebsiteSettingsSocial: {
        type: 'object',
        properties: {
          facebook: { type: 'string', example: 'https://facebook.com/company' },
          instagram: { type: 'string', example: 'https://instagram.com/company' },
          x: { type: 'string', example: 'https://x.com/company' },
          linkedin: { type: 'string', example: 'https://linkedin.com/company' },
          youtube: { type: 'string', example: 'https://youtube.com/company' },
          tiktok: { type: 'string', example: 'https://tiktok.com/@company' },
        },
      },
      WebsiteSettingsSEO: {
        type: 'object',
        properties: {
          metaTitle: { type: 'string', example: 'Company Storefront' },
          metaDescription: { type: 'string', example: 'Premium essentials and lifestyle products' },
          keywords: { type: 'array', items: { type: 'string' }, example: ['store', 'fashion', 'culture'] },
        },
      },
      WebsiteSettingsHomepageTaglineItem: {
        type: 'object',
        required: ['_id', 'icon', 'text'],
        properties: {
          _id: { type: 'string', description: 'Stable MongoDB item ID. Use it in PATCH or DELETE URLs.' },
          icon: { type: 'string', format: 'uri', nullable: true, example: 'https://cdn.example.com/tagline-icons/truck.svg' },
          text: { type: 'string', example: 'Free shipping over $50' },
        },
      },
      WebsiteSettingsHomepageHeroSection: {
        type: 'object',
        required: ['_id', 'imageUrl', 'heading', 'subheading'],
        properties: {
          _id: { type: 'string', description: 'Stable MongoDB item ID. Use it in PATCH or DELETE URLs.' },
          imageUrl: { type: 'string', format: 'uri', nullable: true },
          heading: { type: 'string', example: 'New season arrivals' },
          subheading: { type: 'string', example: 'Curated styles crafted for comfort and confidence' },
        },
      },
      WebsiteSettingsHomepageTopBanner: {
        type: 'object',
        required: ['_id', 'imageUrl', 'alt'],
        properties: {
          _id: { type: 'string', description: 'Stable MongoDB item ID. Use it in PATCH or DELETE URLs.' },
          imageUrl: { type: 'string', format: 'uri', nullable: true },
          alt: { type: 'string', example: 'Summer sale banner' },
        },
      },
      WebsiteSettingsHomepageDiscountBanner: {
        type: 'object',
        properties: {
          imageUrl: { type: 'string', format: 'uri', nullable: true },
          heading: { type: 'string', example: 'Save up to 40%' },
          subheading: { type: 'string', example: 'Limited-time offers on selected categories' },
        },
      },
      WebsiteSettingsHomepage: {
        type: 'object',
        properties: {
          topNavBarText: { type: 'string', example: 'Free returns within 30 days' },
          heroSection: {
            type: 'array',
            items: { $ref: '#/components/schemas/WebsiteSettingsHomepageHeroSection' },
          },
          heroVideo: {
            allOf: [{ $ref: '#/components/schemas/WebsiteSettingsHomepageHeroVideo' }],
            nullable: true,
          },
          taglineItems: {
            type: 'array',
            items: { $ref: '#/components/schemas/WebsiteSettingsHomepageTaglineItem' },
          },
          topBanners: {
            type: 'array',
            items: { $ref: '#/components/schemas/WebsiteSettingsHomepageTopBanner' },
          },
          discountBanner: { $ref: '#/components/schemas/WebsiteSettingsHomepageDiscountBanner' },
        },
      },
      WebsiteSettingsHomepageHeroVideo: {
        type: 'object',
        required: ['videoUrl', 'contentType'],
        properties: {
          videoUrl: { type: 'string', format: 'uri', example: 'https://cdn.example.com/homepage/hero-video.mp4' },
          contentType: { type: 'string', example: 'video/mp4' },
        },
      },
      WebsiteSettings: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '65f1a2b3c4d5e6f789012364' },
          key: { type: 'string', example: 'default' },
          companyName: { type: 'string', example: 'Northwind Commerce' },
          tagline: { type: 'string', example: 'Curated essentials for modern life' },
          legalName: { type: 'string', example: 'Northwind Commerce FZ-LLC' },
          description: { type: 'string', example: 'Brand story and value proposition' },
          logoUrl: { type: 'string', format: 'uri', nullable: true },
          faviconUrl: { type: 'string', format: 'uri', nullable: true },
          theme: { $ref: '#/components/schemas/WebsiteSettingsTheme' },
          header: { $ref: '#/components/schemas/WebsiteSettingsHeader' },
          footer: { $ref: '#/components/schemas/WebsiteSettingsFooter' },
          contact: { $ref: '#/components/schemas/WebsiteSettingsContact' },
          socialLinks: { $ref: '#/components/schemas/WebsiteSettingsSocial' },
          seo: { $ref: '#/components/schemas/WebsiteSettingsSEO' },
          homepage: { $ref: '#/components/schemas/WebsiteSettingsHomepage' },
          status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'], example: 'ACTIVE' },
          updatedBy: { type: 'string', nullable: true, example: '65f1a2b3c4d5e6f789012353' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      Product: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '65f1a2b3c4d5e6f789012345' },
          name: { type: 'string', example: 'Classic T-Shirt' },
          slug: { type: 'string', example: 'classic-t-shirt' },
          description: { type: 'string', example: 'Premium cotton T-shirt' },
          shortDescription: { type: 'string', example: 'Everyday essentials' },
          brand: { type: 'string', nullable: true, example: '65f1a2b3c4d5e6f789012346' },
          categories: { type: 'array', items: { type: 'string' }, example: ['65f1a2b3c4d5e6f789012347'] },
          images: { type: 'array', items: { $ref: '#/components/schemas/ProductImage' } },
          attributes: { type: 'array', items: { $ref: '#/components/schemas/ProductAttributeValue' } },
          hasVariants: { type: 'boolean', example: true },
          deliveryType: { type: 'string', enum: ['NORMAL', 'EXPRESS'], example: 'NORMAL' },
          status: { type: 'string', enum: ['DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED', 'DELETED'], example: 'ACTIVE' },
          isFeatured: { type: 'boolean', example: false },
          seo: { $ref: '#/components/schemas/ProductSEO' },
          metadata: { type: 'object', additionalProperties: true, example: { source: 'admin' } },
        },
      },
      ProductImage: {
        type: 'object',
        properties: {
          url: { type: 'string', format: 'uri', example: 'https://minio.example.com/ecommerce/products/main.jpg' },
          alt: { type: 'string', example: 'Classic T-Shirt front view' },
          sortOrder: { type: 'integer', example: 0 },
        },
      },
      ProductSEO: {
        type: 'object',
        properties: {
          title: { type: 'string', example: 'Classic T-Shirt' },
          description: { type: 'string', example: 'Premium cotton T-shirt' },
          keywords: { type: 'array', items: { type: 'string' }, example: ['tshirt', 'cotton'] },
        },
      },
      ProductVariant: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '65f1a2b3c4d5e6f789012348' },
          product: { type: 'string', example: '65f1a2b3c4d5e6f789012345' },
          sku: { type: 'string', example: 'TSHIRT-RED-M' },
          barcode: { type: 'string', nullable: true, example: '1234567890123' },
          name: { type: 'string', example: 'Classic T-Shirt - Red - M' },
          attributes: { type: 'array', items: { $ref: '#/components/schemas/ProductAttributeValue' } },
          costPrice: { type: 'number', format: 'float', example: 18.5 },
          sellingPrice: { type: 'number', format: 'float', example: 29.99 },
          compareAtPrice: { type: 'number', nullable: true, format: 'float', example: 39.99 },
          weight: { type: 'number', example: 0.35 },
          weightUnit: { type: 'string', enum: ['g', 'kg', 'lb'], example: 'kg' },
          images: { type: 'array', items: { $ref: '#/components/schemas/ProductImage' } },
          status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'DELETED'], example: 'ACTIVE' },
          metadata: { type: 'object', additionalProperties: true, example: { vendor: 'abc' } },
        },
      },
      InventoryBalance: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '65f1a2b3c4d5e6f789012349' },
          product: { type: 'string', example: '65f1a2b3c4d5e6f789012345' },
          variant: { type: 'string', example: '65f1a2b3c4d5e6f789012348' },
          warehouse: { type: 'string', example: '65f1a2b3c4d5e6f789012350' },
          quantity: { type: 'number', example: 42 },
          reservedQuantity: { type: 'number', example: 8 },
          availableQuantity: { type: 'number', example: 34 },
          reorderLevel: { type: 'number', example: 10 },
          safetyStock: { type: 'number', example: 5 },
          lowStockThreshold: { type: 'number', example: 5 },
          status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'BLOCKED'], example: 'ACTIVE' },
          isBlocked: { type: 'boolean', example: false },
          lastTransactionAt: { type: 'string', format: 'date-time', nullable: true },
        },
      },
      InventoryTransaction: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '65f1a2b3c4d5e6f789012351' },
          variant: { type: 'string', example: '65f1a2b3c4d5e6f789012348' },
          warehouse: { type: 'string', example: '65f1a2b3c4d5e6f789012350' },
          type: { type: 'string', enum: ['OPENING_BALANCE', 'PURCHASE_RECEIPT', 'PURCHASE', 'SALE', 'SALES_RETURN', 'PURCHASE_RETURN', 'RETURN', 'RESERVATION', 'RELEASE_RESERVATION', 'ADJUSTMENT', 'TRANSFER_IN', 'TRANSFER_OUT', 'DAMAGE', 'LOSS', 'FOUND', 'COUNT_ADJUSTMENT'], example: 'PURCHASE_RECEIPT' },
          quantity: { type: 'number', example: 12 },
          unitCost: { type: 'number', example: 18.5 },
          totalCost: { type: 'number', example: 222 },
          balanceBefore: { type: 'number', example: 30 },
          balanceAfter: { type: 'number', example: 42 },
          referenceType: { type: 'string', nullable: true, enum: ['PRODUCT_SETUP', 'PURCHASE_ORDER', 'GOODS_RECEIPT', 'PURCHASE_RECEIPT', 'ORDER', 'SALES_ORDER', 'DELIVERY', 'RETURN', 'STOCK_TRANSFER', 'STOCK_ADJUSTMENT', 'CYCLE_COUNT'], example: 'PURCHASE_RECEIPT' },
          referenceId: { type: 'string', nullable: true, example: '65f1a2b3c4d5e6f789012352' },
          reason: { type: 'string', example: 'Initial stock receipt' },
          performedBy: { type: 'string', example: '65f1a2b3c4d5e6f789012353' },
          notes: { type: 'string', example: 'Approved by store manager' },
          metadata: { type: 'object', additionalProperties: true, example: { supplier: 'Alpha Suppliers' } },
        },
      },
      StockReservation: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '65f1a2b3c4d5e6f789012360' },
          product: { type: 'string', example: '65f1a2b3c4d5e6f789012345' },
          variant: { type: 'string', example: '65f1a2b3c4d5e6f789012348' },
          warehouse: { type: 'string', example: '65f1a2b3c4d5e6f789012350' },
          quantity: { type: 'number', example: 50 },
          reservedQuantity: { type: 'number', example: 12 },
          availableQuantity: { type: 'number', example: 38 },
          referenceType: { type: 'string', enum: ['SALES_ORDER', 'POS_ORDER', 'DELIVERY'], example: 'SALES_ORDER' },
          referenceId: { type: 'string', nullable: true, example: '65f1a2b3c4d5e6f789012356' },
          status: { type: 'string', enum: ['ACTIVE', 'RELEASED', 'FULFILLED', 'CANCELLED'], example: 'ACTIVE' },
          reservedBy: { type: 'string', nullable: true, example: '65f1a2b3c4d5e6f789012353' },
          reservedByCustomer: { type: 'string', nullable: true, example: '66f1a2b3c4d5e6f789012353' },
          expiresAt: { type: 'string', format: 'date-time', nullable: true },
          releasedAt: { type: 'string', format: 'date-time', nullable: true },
          fulfilledAt: { type: 'string', format: 'date-time', nullable: true },
          notes: { type: 'string', example: 'Order #1042' },
          metadata: { type: 'object', additionalProperties: true },
        },
      },
      CustomerAuthProvider: {
        type: 'object',
        properties: {
          provider: { type: 'string', enum: ['LOCAL', 'GOOGLE'], example: 'LOCAL' },
          email: { type: 'string', format: 'email', nullable: true, example: 'customer@example.com' },
          profileImage: { type: 'string', format: 'uri', nullable: true },
        },
      },
      Customer: {
        type: 'object',
        properties: {
          id: { type: 'string', example: '66f1a2b3c4d5e6f789012345' },
          firstName: { type: 'string', example: 'Aisha' },
          lastName: { type: 'string', example: 'Khan' },
          email: { type: 'string', format: 'email', example: 'aisha@example.com' },
          phone: { type: 'string', example: '+971500000001' },
          profileImage: { type: 'string', format: 'uri', nullable: true },
          status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'BLOCKED', 'SUSPENDED'], example: 'ACTIVE' },
          emailVerified: { type: 'boolean', example: true },
          authProviders: { type: 'array', items: { $ref: '#/components/schemas/CustomerAuthProvider' } },
          metadata: { type: 'object', additionalProperties: true },
          lastLoginAt: { type: 'string', format: 'date-time', nullable: true },
          createdAt: { type: 'string', format: 'date-time', nullable: true },
          updatedAt: { type: 'string', format: 'date-time', nullable: true },
        },
      },
      CustomerAddress: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '66f1a2b3c4d5e6f789012361' },
          customer: { type: 'string', example: '66f1a2b3c4d5e6f789012345' },
          firstName: { type: 'string', example: 'Aisha' },
          lastName: { type: 'string', example: 'Khan' },
          company: { type: 'string', example: 'Acme LLC' },
          addressLine1: { type: 'string', example: 'Business Bay, Tower A' },
          addressLine2: { type: 'string', example: 'Apartment 1204' },
          city: { type: 'string', example: 'Dubai' },
          state: { type: 'string', example: 'Dubai' },
          country: { type: 'string', example: 'UAE' },
          postalCode: { type: 'string', example: '00000' },
          phone: { type: 'string', example: '+971500000001' },
          type: { type: 'string', enum: ['SHIPPING', 'BILLING', 'BOTH'], example: 'BOTH' },
          isDefaultShipping: { type: 'boolean', example: true },
          isDefaultBilling: { type: 'boolean', example: false },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      CustomerCartItem: {
        type: 'object',
        properties: {
          product: { type: 'string', example: '65f1a2b3c4d5e6f789012345' },
          variant: { type: 'string', example: '65f1a2b3c4d5e6f789012348' },
          quantity: { type: 'integer', example: 2 },
          unitPrice: { type: 'number', example: 320 },
          subtotal: { type: 'number', example: 640 },
          productName: { type: 'string', example: 'Dior Sauvage' },
          variantName: { type: 'string', example: '50ml' },
          sku: { type: 'string', example: 'DIOR-SAUVAGE-50ML' },
          image: { type: 'string', nullable: true, example: 'https://cdn.example.com/dior.jpg' },
          stockSummary: {
            type: 'object',
            properties: {
              totalAvailable: { type: 'number', example: 48 },
              status: { type: 'string', enum: ['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'], example: 'IN_STOCK' },
            },
          },
        },
      },
      CustomerCart: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '66f1a2b3c4d5e6f789012377' },
          customer: { type: 'string', example: '66f1a2b3c4d5e6f789012345' },
          currency: { type: 'string', example: 'AED' },
          items: { type: 'array', items: { $ref: '#/components/schemas/CustomerCartItem' } },
          subtotal: { type: 'number', example: 640 },
          itemCount: { type: 'integer', example: 1 },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      SalesOrder: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '66f1a2b3c4d5e6f789012401' },
          customer: { type: 'string', example: '66f1a2b3c4d5e6f789012345' },
          orderNumber: { type: 'string', example: 'SO-1726730000000-12345' },
          shippingAddress: { type: 'string', example: '66f1a2b3c4d5e6f789012361' },
          billingAddress: { type: 'string', example: '66f1a2b3c4d5e6f789012361' },
          currency: { type: 'string', example: 'AED' },
          subtotal: { type: 'number', example: 640 },
          discount: { type: 'number', example: 0 },
          shipping: { type: 'number', example: 0 },
          tax: { type: 'number', example: 0 },
          grandTotal: { type: 'number', example: 640 },
          orderStatus: { type: 'string', enum: ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'CANCELLED'], example: 'PENDING' },
          paymentStatus: { type: 'string', enum: ['PENDING', 'PAID', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED'], example: 'PENDING' },
          fulfillmentStatus: { type: 'string', enum: ['UNFULFILLED', 'PARTIALLY_FULFILLED', 'FULFILLED', 'CANCELLED'], example: 'UNFULFILLED' },
          reservationId: { type: 'string', nullable: true },
          idempotencyKey: { type: 'string', nullable: true },
          metadata: { type: 'object', additionalProperties: true },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      SalesOrderItem: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '66f1a2b3c4d5e6f789012451' },
          customer: { type: 'string', example: '66f1a2b3c4d5e6f789012345' },
          order: { type: 'string', example: '66f1a2b3c4d5e6f789012401' },
          product: { type: 'string', example: '65f1a2b3c4d5e6f789012345' },
          variant: { type: 'string', example: '65f1a2b3c4d5e6f789012348' },
          productName: { type: 'string', example: 'Dior Sauvage' },
          variantName: { type: 'string', example: '50ml' },
          sku: { type: 'string', example: 'DIOR-SAUVAGE-50ML' },
          unitPrice: { type: 'number', example: 320 },
          quantity: { type: 'integer', example: 2 },
          subtotal: { type: 'number', example: 640 },
          attributes: { type: 'array', items: { type: 'object', additionalProperties: true } },
          image: { type: 'string', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      StockTransferItem: {
        type: 'object',
        properties: {
          variant: { type: 'string', example: '65f1a2b3c4d5e6f789012348' },
          quantity: { type: 'number', example: 5 },
          notes: { type: 'string', example: 'Replenishment' },
        },
      },
      StockTransfer: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '65f1a2b3c4d5e6f789012361' },
          transferNumber: { type: 'string', example: 'TR-1726730000000' },
          fromWarehouse: { type: 'string', example: '65f1a2b3c4d5e6f789012350' },
          toWarehouse: { type: 'string', example: '65f1a2b3c4d5e6f789012359' },
          items: { type: 'array', items: { $ref: '#/components/schemas/StockTransferItem' } },
          status: { type: 'string', enum: ['DRAFT', 'PENDING', 'IN_TRANSIT', 'COMPLETED', 'CANCELLED'], example: 'PENDING' },
          requestedBy: { type: 'string', example: '65f1a2b3c4d5e6f789012353' },
          approvedBy: { type: 'string', nullable: true, example: '65f1a2b3c4d5e6f789012354' },
          completedBy: { type: 'string', nullable: true, example: '65f1a2b3c4d5e6f789012355' },
          requestedAt: { type: 'string', format: 'date-time', nullable: true },
          completedAt: { type: 'string', format: 'date-time', nullable: true },
          notes: { type: 'string', example: 'Transfer to retail outlet' },
          metadata: { type: 'object', additionalProperties: true },
        },
      },
      StockAdjustmentItem: {
        type: 'object',
        properties: {
          variant: { type: 'string', example: '65f1a2b3c4d5e6f789012348' },
          systemQuantity: { type: 'number', example: 100 },
          adjustmentQuantity: { type: 'number', example: -3 },
          finalQuantity: { type: 'number', example: 97 },
          reason: { type: 'string', example: 'Losses during handling' },
          notes: { type: 'string', example: 'Damaged carton' },
        },
      },
      StockAdjustment: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '65f1a2b3c4d5e6f789012362' },
          adjustmentNumber: { type: 'string', example: 'ADJ-1001' },
          warehouse: { type: 'string', example: '65f1a2b3c4d5e6f789012350' },
          items: { type: 'array', items: { $ref: '#/components/schemas/StockAdjustmentItem' } },
          status: { type: 'string', enum: ['DRAFT', 'PENDING', 'APPROVED', 'POSTED', 'CANCELLED'], example: 'APPROVED' },
          reason: { type: 'string', example: 'Inventory correction' },
          createdBy: { type: 'string', example: '65f1a2b3c4d5e6f789012353' },
          approvedBy: { type: 'string', nullable: true, example: '65f1a2b3c4d5e6f789012354' },
          postedBy: { type: 'string', nullable: true, example: '65f1a2b3c4d5e6f789012355' },
          approvedAt: { type: 'string', format: 'date-time', nullable: true },
          postedAt: { type: 'string', format: 'date-time', nullable: true },
          notes: { type: 'string', example: 'Approved after physical count' },
        },
      },
      StockCountItem: {
        type: 'object',
        properties: {
          variant: { type: 'string', example: '65f1a2b3c4d5e6f789012348' },
          systemQuantity: { type: 'number', example: 100 },
          countedQuantity: { type: 'number', example: 97 },
          differenceQuantity: { type: 'number', example: -3 },
          countedAt: { type: 'string', format: 'date-time', nullable: true },
          countedBy: { type: 'string', nullable: true, example: '65f1a2b3c4d5e6f789012353' },
          notes: { type: 'string', example: 'Counted at end of day' },
        },
      },
      StockCount: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '65f1a2b3c4d5e6f789012363' },
          countNumber: { type: 'string', example: 'COUNT-2001' },
          warehouse: { type: 'string', example: '65f1a2b3c4d5e6f789012350' },
          items: { type: 'array', items: { $ref: '#/components/schemas/StockCountItem' } },
          type: { type: 'string', enum: ['FULL', 'PARTIAL', 'CYCLE'], example: 'CYCLE' },
          status: { type: 'string', enum: ['DRAFT', 'IN_PROGRESS', 'COMPLETED', 'APPROVED', 'POSTED', 'CANCELLED'], example: 'COMPLETED' },
          startedBy: { type: 'string', example: '65f1a2b3c4d5e6f789012353' },
          approvedBy: { type: 'string', nullable: true, example: '65f1a2b3c4d5e6f789012354' },
          postedBy: { type: 'string', nullable: true, example: '65f1a2b3c4d5e6f789012355' },
          startedAt: { type: 'string', format: 'date-time', nullable: true },
          completedAt: { type: 'string', format: 'date-time', nullable: true },
          approvedAt: { type: 'string', format: 'date-time', nullable: true },
          postedAt: { type: 'string', format: 'date-time', nullable: true },
          notes: { type: 'string', example: 'Cycle count for aisle B' },
        },
      },
      Address: {
        type: 'object',
        properties: {
          addressLine1: { type: 'string', example: 'Warehouse Street 12' },
          addressLine2: { type: 'string', example: 'Industrial Area 3' },
          city: { type: 'string', example: 'Dubai' },
          state: { type: 'string', example: 'Dubai' },
          country: { type: 'string', example: 'UAE', default: 'UAE' },
          postalCode: { type: 'string', example: '00000' },
        },
        example: {
          addressLine1: 'Warehouse Street 12',
          addressLine2: 'Industrial Area 3',
          city: 'Dubai',
          state: 'Dubai',
          country: 'UAE',
          postalCode: '00000',
        },
      },
      Error: {
        type: 'object',
        properties: { message: { type: 'string', example: 'Permission denied' } },
      },
    },
    responses: {
      Unauthorized: { description: 'Missing, invalid, or expired JWT.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
      Forbidden: { description: 'The authenticated user lacks the required permission.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
      BadRequest: { description: 'Invalid request data.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
      NotFound: { description: 'Resource not found.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Check API health',
        responses: { 200: { description: 'API is running', content: { 'application/json': { schema: { type: 'object', properties: { status: { type: 'string', example: 'API is running' } } } } } } },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Log in and receive a JWT with permissions',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string', format: 'email', example: 'admin@gmail.com' }, password: { type: 'string', format: 'password', example: 'ChangeMe123!' } } } } },
        },
        responses: {
          200: { description: 'Login successful', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, token: { type: 'string' }, user: { $ref: '#/components/schemas/User' }, permissions: { type: 'array', items: { $ref: '#/components/schemas/Permission' } } } } } } },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/customer/auth/register': {
      post: {
        tags: ['Customer Authentication'],
        summary: 'Register customer with email/password',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['firstName', 'lastName', 'email', 'password'],
                properties: {
                  firstName: { type: 'string', example: 'Aisha' },
                  lastName: { type: 'string', example: 'Khan' },
                  email: { type: 'string', format: 'email', example: 'aisha@example.com' },
                  phone: { type: 'string', example: '+971500000001' },
                  password: { type: 'string', format: 'password', example: 'StrongPass123!' },
                  profileImage: { type: 'string', format: 'binary', description: 'Optional profile image file upload' },
                },
              },
            },
            'application/json': {
              schema: {
                type: 'object',
                required: ['firstName', 'lastName', 'email', 'password'],
                properties: {
                  firstName: { type: 'string', example: 'Aisha' },
                  lastName: { type: 'string', example: 'Khan' },
                  email: { type: 'string', format: 'email', example: 'aisha@example.com' },
                  phone: { type: 'string', example: '+971500000001' },
                  password: { type: 'string', format: 'password', example: 'StrongPass123!' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Customer registered', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, token: { type: 'string' }, customer: { $ref: '#/components/schemas/Customer' } } } } } },
          400: { $ref: '#/components/responses/BadRequest' },
          409: { description: 'Customer email already exists' },
        },
      },
    },
    '/api/customer/auth/login': {
      post: {
        tags: ['Customer Authentication'],
        summary: 'Login customer with email/password',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'aisha@example.com' },
                  password: { type: 'string', format: 'password', example: 'StrongPass123!' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Customer logged in', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, token: { type: 'string' }, customer: { $ref: '#/components/schemas/Customer' } } } } } },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/customer/auth/resend-verification': {
      post: {
        tags: ['Customer Authentication'],
        summary: 'Resend customer email verification link (rate limited)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'aisha@example.com' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Verification email queued or already verified' },
          400: { $ref: '#/components/responses/BadRequest' },
          429: { description: 'Rate limited. Retry after cooldown seconds.' },
        },
      },
    },
    '/api/customer/auth/google': {
      get: {
        tags: ['Customer Authentication'],
        summary: 'Start Google OAuth for customer',
        responses: {
          302: { description: 'Redirect to Google OAuth consent screen' },
          500: { description: 'Google OAuth unavailable' },
        },
      },
    },
    '/api/customer/auth/google/callback': {
      get: {
        tags: ['Customer Authentication'],
        summary: 'Google OAuth callback for customer auth/login/linking',
        parameters: [
          { name: 'code', in: 'query', required: true, schema: { type: 'string' } },
          { name: 'state', in: 'query', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: { description: 'Google customer authentication successful', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, token: { type: 'string' }, customer: { $ref: '#/components/schemas/Customer' } } } } } },
          400: { $ref: '#/components/responses/BadRequest' },
          403: { $ref: '#/components/responses/Forbidden' },
          409: { description: 'Google account linking conflict' },
        },
      },
    },
    '/api/customer/auth/verify-email': {
      get: {
        tags: ['Customer Authentication'],
        summary: 'Verify customer email via signed token',
        description: 'Used by the email confirmation link sent after registration. If CUSTOMER_EMAIL_VERIFIED_REDIRECT_URL is configured, this endpoint redirects there; otherwise it returns JSON.',
        parameters: [
          { name: 'token', in: 'query', required: true, schema: { type: 'string' }, description: 'Signed customer verification token' },
        ],
        responses: {
          200: { description: 'Email verified successfully' },
          302: { description: 'Redirected to configured frontend success URL' },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/customer/auth/logout': {
      post: {
        tags: ['Customer Authentication'],
        summary: 'Logout customer',
        security: [{ customerBearerAuth: [] }],
        responses: {
          200: { description: 'Customer logout successful' },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/customer/auth/me': {
      get: {
        tags: ['Customer Authentication'],
        summary: 'Get authenticated customer',
        security: [{ customerBearerAuth: [] }],
        responses: {
          200: { description: 'Authenticated customer', content: { 'application/json': { schema: { type: 'object', properties: { customer: { $ref: '#/components/schemas/Customer' } } } } } },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/customer/profile': {
      get: {
        tags: ['Customer Profile'],
        summary: 'Get customer profile',
        security: [{ customerBearerAuth: [] }],
        responses: {
          200: { description: 'Customer profile', content: { 'application/json': { schema: { type: 'object', properties: { customer: { $ref: '#/components/schemas/Customer' } } } } } },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
      put: {
        tags: ['Customer Profile'],
        summary: 'Update customer profile',
        security: [{ customerBearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  firstName: { type: 'string' },
                  lastName: { type: 'string' },
                  phone: { type: 'string' },
                  profileImage: { type: 'string', format: 'binary', description: 'Optional replacement profile image file upload' },
                },
              },
            },
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  firstName: { type: 'string' },
                  lastName: { type: 'string' },
                  phone: { type: 'string' },
                  profileImage: { type: 'string', nullable: true },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Customer profile updated', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, customer: { $ref: '#/components/schemas/Customer' } } } } } },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/customer/addresses': {
      post: {
        tags: ['Customer Addresses'],
        summary: 'Create customer address',
        security: [{ customerBearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['addressLine1', 'city', 'country', 'postalCode'],
                properties: {
                  firstName: { type: 'string' },
                  lastName: { type: 'string' },
                  company: { type: 'string' },
                  addressLine1: { type: 'string' },
                  addressLine2: { type: 'string' },
                  city: { type: 'string' },
                  state: { type: 'string' },
                  country: { type: 'string' },
                  postalCode: { type: 'string' },
                  phone: { type: 'string' },
                  type: { type: 'string', enum: ['SHIPPING', 'BILLING', 'BOTH'] },
                  isDefaultShipping: { type: 'boolean' },
                  isDefaultBilling: { type: 'boolean' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Address created', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, address: { $ref: '#/components/schemas/CustomerAddress' } } } } } },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
      get: {
        tags: ['Customer Addresses'],
        summary: 'List customer addresses',
        security: [{ customerBearerAuth: [] }],
        responses: {
          200: { description: 'Customer addresses', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer' }, addresses: { type: 'array', items: { $ref: '#/components/schemas/CustomerAddress' } } } } } } },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/customer/addresses/{id}': {
      put: {
        tags: ['Customer Addresses'],
        summary: 'Update customer address',
        security: [{ customerBearerAuth: [] }],
        parameters: [{ $ref: '#/components/parameters/id' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  firstName: { type: 'string' },
                  lastName: { type: 'string' },
                  company: { type: 'string' },
                  addressLine1: { type: 'string' },
                  addressLine2: { type: 'string' },
                  city: { type: 'string' },
                  state: { type: 'string' },
                  country: { type: 'string' },
                  postalCode: { type: 'string' },
                  phone: { type: 'string' },
                  type: { type: 'string', enum: ['SHIPPING', 'BILLING', 'BOTH'] },
                  isDefaultShipping: { type: 'boolean' },
                  isDefaultBilling: { type: 'boolean' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Address updated', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, address: { $ref: '#/components/schemas/CustomerAddress' } } } } } },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Customer Addresses'],
        summary: 'Delete customer address',
        security: [{ customerBearerAuth: [] }],
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: {
          200: { description: 'Address deleted' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/store/products': {
      get: {
        tags: ['Store Catalog'],
        summary: 'List storefront products',
        parameters: [
          { name: 'category', in: 'query', required: false, description: 'Category id or slug', schema: { type: 'string' } },
          { name: 'collection', in: 'query', required: false, description: 'Collection key (e.g. new-arrival) or id', schema: { type: 'string' } },
          { name: 'brand', in: 'query', required: false, description: 'Brand ids or slugs, comma separated', schema: { type: 'string' } },
          { name: 'search', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'sort', in: 'query', required: false, schema: { type: 'string', enum: ['newest', 'featured', 'price_asc', 'price_desc', 'rating', 'popular', 'discount', 'name_asc', 'name_desc', 'collection'], default: 'newest' } },
          { name: 'page', in: 'query', required: false, schema: { type: 'integer', default: 1, minimum: 1 } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 20, minimum: 1, maximum: 100 } },
          { name: 'minPrice', in: 'query', required: false, schema: { type: 'number' } },
          { name: 'maxPrice', in: 'query', required: false, schema: { type: 'number' } },
          { name: 'minRating', in: 'query', required: false, schema: { type: 'number', minimum: 0, maximum: 5 } },
          { name: 'onSale', in: 'query', required: false, schema: { type: 'boolean' } },
          { name: 'inStock', in: 'query', required: false, schema: { type: 'boolean' } },
          { name: 'featured', in: 'query', required: false, schema: { type: 'boolean' } },
          { name: 'includeCategoryPreviews', in: 'query', required: false, description: 'Include up to four matching products per active category, independent of pagination', schema: { type: 'boolean' } },
          { name: 'ids', in: 'query', required: false, description: 'Comma-separated product ids (order preserved)', schema: { type: 'string' } },
          { name: 'exclude', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'stockStatus', in: 'query', required: false, schema: { type: 'string', enum: ['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'] } },
          { name: 'attribute', in: 'query', required: false, schema: { type: 'string' } },
        ],
        responses: {
          200: { description: 'Store products returned, with `facets.brands`, `facets.price`, and optional `categoryPreviews`' },
          500: { description: 'Internal server error' },
        },
      },
    },
    '/api/store/products/{slug}': {
      get: {
        tags: ['Store Catalog'],
        summary: 'Get storefront product by slug',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Store product returned' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/store/products/{productId}/variants': {
      get: {
        tags: ['Store Catalog'],
        summary: 'List storefront variants by product',
        parameters: [{ name: 'productId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Store variants returned' },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/store/collections': {
      get: { tags: ['Product Collections'], summary: 'Active collections (optionally home-page rows with their products)',
        parameters: [
          { name: 'home', in: 'query', required: false, schema: { type: 'boolean' } },
          { name: 'withProducts', in: 'query', required: false, schema: { type: 'boolean' } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', maximum: 50 } },
        ],
        responses: { 200: { description: 'Collections returned' } } },
    },
    '/api/store/collections/{key}': {
      get: { tags: ['Product Collections'], summary: 'Active collection by key or id',
        parameters: [{ name: 'key', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Collection returned' }, 404: { $ref: '#/components/responses/NotFound' } } },
    },
    '/api/product-collections': {
      get: { tags: ['Product Collections'], summary: 'List collections with product counts', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Collections returned' }, 401: { $ref: '#/components/responses/Unauthorized' } } },
      post: { tags: ['Product Collections'], summary: 'Create a collection (key generated from the name when omitted)', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ["name"], properties: { name: { type: 'string' }, nameAr: { type: 'string' }, key: { type: 'string', example: 'new-arrival' }, description: { type: 'string' }, descriptionAr: { type: 'string' }, isActive: { type: 'boolean' }, showOnHome: { type: 'boolean' }, homeLimit: { type: 'integer', minimum: 1, maximum: 50 }, layout: { type: 'string', enum: ['carousel', 'grid'] }, sort: { type: 'string', enum: ['manual', 'newest', 'price_asc', 'price_desc', 'rating'] } } } } } },
        responses: { 201: { description: 'Collection created' }, 400: { $ref: '#/components/responses/BadRequest' }, 409: { description: 'Key already used' } } },
    },
    '/api/product-collections/seed-defaults': {
      post: { tags: ['Product Collections'], summary: 'Create New Arrival, Recommended and Packages if missing', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Already present' }, 201: { description: 'Created' } } },
    },
    '/api/product-collections/reorder': {
      put: { tags: ['Product Collections'], summary: 'Reorder collections (home-page row order)', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ["ids"], properties: { ids: { type: 'array', items: { type: 'string' } } } } } } },
        responses: { 200: { description: 'Reordered' }, 400: { $ref: '#/components/responses/BadRequest' } } },
    },
    '/api/product-collections/{id}': {
      get: { tags: ['Product Collections'], summary: 'Collection with its products', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Collection returned' }, 404: { $ref: '#/components/responses/NotFound' } } },
      patch: { tags: ['Product Collections'], summary: 'Update a collection', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { name: { type: 'string' }, nameAr: { type: 'string' }, key: { type: 'string', example: 'new-arrival' }, description: { type: 'string' }, descriptionAr: { type: 'string' }, isActive: { type: 'boolean' }, showOnHome: { type: 'boolean' }, homeLimit: { type: 'integer', minimum: 1, maximum: 50 }, layout: { type: 'string', enum: ['carousel', 'grid'] }, sort: { type: 'string', enum: ['manual', 'newest', 'price_asc', 'price_desc', 'rating'] } } } } } },
        responses: { 200: { description: 'Collection updated' }, 400: { $ref: '#/components/responses/BadRequest' }, 409: { description: 'Key already used' } } },
      delete: { tags: ['Product Collections'], summary: 'Delete a collection (products are kept)', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Collection deleted' }, 404: { $ref: '#/components/responses/NotFound' } } },
    },
    '/api/product-collections/{id}/products': {
      put: { tags: ['Product Collections'], summary: 'Replace the collection products (array order = manual order)', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ["productIds"], properties: { productIds: { type: 'array', items: { type: 'string' } } } } } } },
        responses: { 200: { description: 'Products saved' }, 400: { $ref: '#/components/responses/BadRequest' }, 404: { $ref: '#/components/responses/NotFound' } } },
    },
    '/api/store/products/{slug}/related': {
      get: {
        tags: ['Store Catalog'],
        summary: 'Related products (same categories, then newest)',
        parameters: [
          { name: 'slug', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 10, maximum: 24 } },
        ],
        responses: { 200: { description: 'Related products returned' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/store/products/{slug}/reviews': {
      get: {
        tags: ['Store Reviews'],
        summary: 'List published reviews with rating summary',
        description: 'A customer token is optional; when present the response includes `myReview`.',
        parameters: [
          { name: 'slug', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'page', in: 'query', required: false, schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 10, maximum: 50 } },
          { name: 'sort', in: 'query', required: false, schema: { type: 'string', enum: ['newest', 'highest', 'lowest'] } },
          { name: 'rating', in: 'query', required: false, schema: { type: 'integer', minimum: 1, maximum: 5 } },
        ],
        responses: { 200: { description: 'Reviews returned' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
      post: {
        tags: ['Store Reviews'],
        summary: 'Create or update the signed-in customer\'s review',
        security: [{ customerBearerAuth: [] }],
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['rating', 'comment'],
                properties: {
                  rating: { type: 'integer', minimum: 1, maximum: 5 },
                  title: { type: 'string', maxLength: 120 },
                  comment: { type: 'string', minLength: 3, maxLength: 2000 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Review saved' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/store/products/{slug}/reviews/mine': {
      delete: {
        tags: ['Store Reviews'],
        summary: 'Delete the signed-in customer\'s review',
        security: [{ customerBearerAuth: [] }],
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Review removed' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/store/orders/track': {
      post: {
        tags: ['Store Orders'],
        summary: 'Track a guest order by order number and checkout email',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['orderNumber', 'email'],
                properties: { orderNumber: { type: 'string' }, email: { type: 'string', format: 'email' } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Order returned' },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/store/orders/mine': {
      get: {
        tags: ['Store Orders'],
        summary: 'List the signed-in customer\'s storefront orders',
        security: [{ customerBearerAuth: [] }],
        parameters: [
          { name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['open', 'delivered', 'cancelled'] } },
          { name: 'page', in: 'query', required: false, schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 10, maximum: 50 } },
        ],
        responses: { 200: { description: 'Orders returned' }, 401: { $ref: '#/components/responses/Unauthorized' } },
      },
    },
    '/api/store/orders/mine/{orderNumber}': {
      get: {
        tags: ['Store Orders'],
        summary: 'Get one of the signed-in customer\'s orders',
        security: [{ customerBearerAuth: [] }],
        parameters: [{ name: 'orderNumber', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Order returned' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/store/orders/mine/{orderNumber}/cancel': {
      post: {
        tags: ['Store Orders'],
        summary: 'Cancel an order that has not shipped (paid card orders are refunded)',
        security: [{ customerBearerAuth: [] }],
        parameters: [{ name: 'orderNumber', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: false,
          content: { 'application/json': { schema: { type: 'object', properties: { reason: { type: 'string' } } } } },
        },
        responses: {
          200: { description: 'Order cancelled' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { description: 'Order can no longer be cancelled' },
        },
      },
    },
    '/api/admin/store-orders': {
      get: {
        tags: ['Admin Store Orders'],
        summary: 'List storefront orders with dashboard stats',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['PENDING_PAYMENT', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'] } },
          { name: 'paymentStatus', in: 'query', required: false, schema: { type: 'string', enum: ['PENDING', 'PROCESSING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED'] } },
          { name: 'paymentMethod', in: 'query', required: false, schema: { type: 'string', enum: ['STRIPE', 'TABBY', 'TAMARA', 'PAYPAL', 'COD'] } },
          { name: 'search', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'from', in: 'query', required: false, schema: { type: 'string', format: 'date' } },
          { name: 'to', in: 'query', required: false, schema: { type: 'string', format: 'date' } },
          { name: 'view', in: 'query', required: false, description: '`all` includes abandoned card checkouts', schema: { type: 'string', enum: ['active', 'all'] } },
          { name: 'page', in: 'query', required: false, schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 20, maximum: 100 } },
        ],
        responses: {
          200: { description: 'Orders and stats returned' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { description: 'Permission denied' },
        },
      },
      '/api/admin/store-orders/dashboard/summary': {
        get: {
          tags: ['Admin Store Orders'],
          summary: 'Get ecommerce dashboard totals and recent storefront orders',
          description: 'Requires app_management:orders:read (or an accepted legacy site-settings permission).',
          security: [{ bearerAuth: [] }],
          responses: {
            200: { description: 'Store order, revenue, customer, product and fulfilment summary returned' },
            401: { $ref: '#/components/responses/Unauthorized' },
            403: { description: 'Permission denied' },
          },
        },
      },
    },
    '/api/admin/store-orders/{orderNumber}': {
      get: {
        tags: ['Admin Store Orders'],
        summary: 'Get a storefront order with customer, payment and stock allocation details',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'orderNumber', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Order returned' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/admin/store-orders/{orderNumber}/status': {
      patch: {
        tags: ['Admin Store Orders'],
        summary: 'Move an order to its next status (ships stock, refunds on cancel)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'orderNumber', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { type: 'string', enum: ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'] },
                  note: { type: 'string' },
                  carrier: { type: 'string' },
                  trackingNumber: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Order updated' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { description: 'Status transition not allowed' },
        },
      },
    },
    '/api/admin/store-orders/{orderNumber}/mark-paid': {
      post: {
        tags: ['Admin Store Orders'],
        summary: 'Record payment for a cash-on-delivery order',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'orderNumber', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Payment recorded' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { description: 'Card orders or cancelled orders cannot be marked as paid' },
        },
      },
    },
    '/api/customer/cart': {
      get: {
        tags: ['Customer Cart'],
        summary: 'Get customer cart',
        security: [{ customerBearerAuth: [] }],
        responses: {
          200: { description: 'Cart returned', content: { 'application/json': { schema: { type: 'object', properties: { cart: { $ref: '#/components/schemas/CustomerCart' } } } } } },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
      delete: {
        tags: ['Customer Cart'],
        summary: 'Clear customer cart',
        security: [{ customerBearerAuth: [] }],
        responses: {
          200: { description: 'Cart cleared', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, cart: { $ref: '#/components/schemas/CustomerCart' } } } } } },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/customer/cart/items': {
      post: {
        tags: ['Customer Cart'],
        summary: 'Add item to customer cart',
        security: [{ customerBearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['variantId', 'quantity'],
                properties: {
                  variantId: { type: 'string' },
                  quantity: { type: 'integer', minimum: 1 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Item added to cart', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, cart: { $ref: '#/components/schemas/CustomerCart' } } } } } },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/customer/cart/items/{variantId}': {
      put: {
        tags: ['Customer Cart'],
        summary: 'Update cart item quantity',
        security: [{ customerBearerAuth: [] }],
        parameters: [{ name: 'variantId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['quantity'],
                properties: { quantity: { type: 'integer', minimum: 0 } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Cart item updated', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, cart: { $ref: '#/components/schemas/CustomerCart' } } } } } },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Customer Cart'],
        summary: 'Remove item from cart',
        security: [{ customerBearerAuth: [] }],
        parameters: [{ name: 'variantId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Cart item removed', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, cart: { $ref: '#/components/schemas/CustomerCart' } } } } } },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/customer/checkout/preview': {
      post: {
        tags: ['Customer Checkout'],
        summary: 'Preview checkout totals and validations',
        security: [{ customerBearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['shippingAddressId', 'billingAddressId'],
                properties: {
                  shippingAddressId: { type: 'string' },
                  billingAddressId: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Checkout preview returned' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          409: { description: 'Stock conflict' },
        },
      },
    },
    '/api/customer/orders': {
      post: {
        tags: ['Customer Orders'],
        summary: 'Create customer order from cart',
        security: [{ customerBearerAuth: [] }],
        parameters: [
          { name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string' }, description: 'Required to prevent duplicate order creation on retries' },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['shippingAddressId', 'billingAddressId'],
                properties: {
                  shippingAddressId: { type: 'string' },
                  billingAddressId: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Order created', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, order: { $ref: '#/components/schemas/SalesOrder' }, items: { type: 'array', items: { $ref: '#/components/schemas/SalesOrderItem' } } } } } } },
          200: { description: 'Order already exists for idempotency key', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, order: { $ref: '#/components/schemas/SalesOrder' }, items: { type: 'array', items: { $ref: '#/components/schemas/SalesOrderItem' } } } } } } },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          409: { description: 'Stock or idempotency conflict' },
        },
      },
      get: {
        tags: ['Customer Orders'],
        summary: 'List customer orders',
        security: [{ customerBearerAuth: [] }],
        responses: {
          200: { description: 'Customer orders returned', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer' }, orders: { type: 'array', items: { $ref: '#/components/schemas/SalesOrder' } } } } } } },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/customer/orders/{id}': {
      get: {
        tags: ['Customer Orders'],
        summary: 'Get customer order details',
        security: [{ customerBearerAuth: [] }],
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: {
          200: { description: 'Customer order with items', content: { 'application/json': { schema: { type: 'object', properties: { order: { $ref: '#/components/schemas/SalesOrder' }, items: { type: 'array', items: { $ref: '#/components/schemas/SalesOrderItem' } } } } } } },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/customer/orders/{id}/cancel': {
      post: {
        tags: ['Customer Orders'],
        summary: 'Cancel eligible customer order and release reservations',
        security: [{ customerBearerAuth: [] }],
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: {
          200: { description: 'Order cancelled', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, order: { $ref: '#/components/schemas/SalesOrder' } } } } } },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/users': {
      get: {
        tags: ['Users'], summary: 'List users', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:users:read.',
        responses: {
          200: { description: 'Users returned', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer' }, users: { type: 'array', items: { $ref: '#/components/schemas/User' } } } } } } },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
      post: {
        tags: ['Users'], summary: 'Create a user', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:users:create.',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['firstName', 'lastName', 'email', 'password', 'role'],
                properties: {
                  firstName: { type: 'string' },
                  lastName: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  phone: { type: 'string' },
                  password: { type: 'string', format: 'password', minLength: 8 },
                  status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'BLOCKED', 'DELETED'], default: 'ACTIVE' },
                  role: { type: 'string', description: 'Role ObjectId' },
                  avatar: { type: 'string', format: 'binary', description: 'Optional image or other media file' },
                },
                example: {
                  firstName: 'Jane',
                  lastName: 'Doe',
                  email: 'jane@example.com',
                  phone: '+971500000000',
                  password: 'ChangeMe123!',
                  status: 'ACTIVE',
                  role: '65f1a2b3c4d5e6f789012346',
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'User created', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, user: { $ref: '#/components/schemas/User' } } } } } },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          409: { description: 'Email already exists' },
        },
      },
    },
    '/api/users/{id}': {
      put: {
        tags: ['Users'], summary: 'Update a user', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:users:update. Changing role emits permissions:updated to the user Socket.IO room.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  firstName: { type: 'string' },
                  lastName: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  phone: { type: 'string' },
                  password: { type: 'string', minLength: 8 },
                  status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'BLOCKED', 'DELETED'] },
                  role: { type: 'string' },
                  avatar: { type: 'string', format: 'binary', description: 'Optional replacement image or other media file' },
                },
                example: {
                  firstName: 'Jane',
                  lastName: 'Doe',
                  email: 'jane@example.com',
                  phone: '+971500000000',
                  status: 'BLOCKED',
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'User updated' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { description: 'Email already exists' },
        },
      },
      delete: {
        tags: ['Users'], summary: 'Soft delete a user', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:users:delete. The user is marked as DELETED and hidden from the regular list endpoint.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: {
          200: { description: 'User soft deleted' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/users/{id}/block': {
      patch: {
        tags: ['Users'], summary: 'Block a user', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:users:update. Sets the user status to BLOCKED.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: {
          200: { description: 'User blocked' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/roles': {
      get: {
        tags: ['Roles'], summary: 'List roles', security: [{ bearerAuth: [] }], description: 'Requires app_management:roles:read.',
        responses: { 200: { description: 'Roles returned', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Role' } } } } }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
      post: {
        tags: ['Roles'], summary: 'Create a role', security: [{ bearerAuth: [] }], description: 'Requires app_management:roles:create. Get permission IDs from GET /api/permissions.',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['name', 'permissions'], properties: { name: { type: 'string', example: 'manager' }, permissions: { type: 'array', items: { type: 'string' }, example: ['65f1a2b3c4d5e6f789012345'] } } } } } },
        responses: { 201: { description: 'Role created', content: { 'application/json': { schema: { $ref: '#/components/schemas/Role' } } } }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 409: { description: 'Role name already exists' } },
      },
    },
    '/api/roles/{id}': {
      put: {
        tags: ['Roles'], summary: 'Update a role and its permissions', security: [{ bearerAuth: [] }], description: 'Requires app_management:roles:update. A permissions:updated event is sent to all users assigned to this role.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { name: { type: 'string' }, permissions: { type: 'array', items: { type: 'string' } } } } } } },
        responses: { 200: { description: 'Role updated and affected users notified' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' }, 409: { description: 'Role name already exists' } },
      },
      delete: {
        tags: ['Roles'], summary: 'Soft delete a role', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:roles:delete. The role is marked as DELETED and hidden from the regular list endpoint.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Role soft deleted' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/permissions': {
      get: {
        tags: ['Permissions'], summary: 'List all permissions', security: [{ bearerAuth: [] }], description: 'Requires app_management:roles:read. Use the returned _id values when creating or updating roles.',
        responses: { 200: { description: 'Permissions returned', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer' }, permissions: { type: 'array', items: { $ref: '#/components/schemas/Permission' } } } } } } }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
    },
    '/api/warehouses': {
      get: {
        tags: ['Warehouses'], summary: 'List warehouses', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:warehouses:read.',
        responses: { 200: { description: 'Warehouses returned', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer' }, warehouses: { type: 'array', items: { $ref: '#/components/schemas/Warehouse' } } } } } } }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
      post: {
        tags: ['Warehouses'], summary: 'Create a warehouse', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:warehouses:create. Use multipart/form-data for image uploads.',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['name', 'code'],
                properties: {
                  name: { type: 'string', example: 'Main Warehouse' },
                  code: { type: 'string', example: 'MAIN-WH' },
                  address: { $ref: '#/components/schemas/Address' },
                  phone: { type: 'string', example: '+971500000000' },
                  status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' },
                  image: { type: 'string', format: 'binary', description: 'Optional warehouse image file' },
                  coverImage: { type: 'string', format: 'binary', description: 'Optional warehouse cover image file' },
                },
                example: {
                  name: 'Habibi Warehouse',
                  code: 'HABIBI-WH',
                  address: {
                    addressLine1: 'Al Qusais Street 12',
                    addressLine2: 'Warehouse District',
                    city: 'Dubai',
                    state: 'Dubai',
                    country: 'UAE',
                    postalCode: '00000',
                  },
                  phone: '+971500000000',
                  status: 'ACTIVE',
                  image: 'binary file',
                  coverImage: 'binary file',
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Warehouse created',
            content: {
              'application/json': {
                example: {
                  message: 'Warehouse created successfully',
                  warehouse: {
                    _id: '65f1a2b3c4d5e6f789012345',
                    name: 'Habibi Warehouse',
                    code: 'HABIBI-WH',
                    address: {
                      addressLine1: 'Al Qusais Street 12',
                      addressLine2: 'Warehouse District',
                      city: 'Dubai',
                      state: 'Dubai',
                      country: 'UAE',
                      postalCode: '00000',
                    },
                    phone: '+971500000000',
                    imageUrl: 'https://minio.example.com/ecommerce/warehouses/images/6bb7f2e5-8d3c-4d58-b0a0-8d69c04b09cb.jpg',
                    coverImageUrl: 'https://minio.example.com/ecommerce/warehouses/cover-images/51aaee9d-311c-4d7d-b8a0-85d0f8a660d8.jpg',
                    status: 'ACTIVE',
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 409: { description: 'Warehouse code already exists' },
        },
      },
    },
    '/api/warehouses/{id}': {
      get: {
        tags: ['Warehouses'], summary: 'Get a warehouse with assigned users', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:warehouses:read. Returns the warehouse details and all active users assigned to it.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: {
          200: {
            description: 'Warehouse details and assigned users returned',
            content: {
              'application/json': {
                example: {
                  warehouse: {
                    _id: '65f1a2b3c4d5e6f789012345',
                    name: 'Habibi Warehouse',
                    code: 'HABIBI-WH',
                    address: {
                      addressLine1: 'Al Qusais Street 12',
                      addressLine2: 'Warehouse District',
                      city: 'Dubai',
                      state: 'Dubai',
                      country: 'UAE',
                      postalCode: '00000',
                    },
                    phone: '+971500000000',
                    imageUrl: 'https://minio.example.com/ecommerce/warehouses/images/6bb7f2e5-8d3c-4d58-b0a0-8d69c04b09cb.jpg',
                    coverImageUrl: 'https://minio.example.com/ecommerce/warehouses/cover-images/51aaee9d-311c-4d7d-b8a0-85d0f8a660d8.jpg',
                    status: 'ACTIVE',
                  },
                  users: [
                    {
                      _id: '65f1a2b3c4d5e6f789012347',
                      firstName: 'Jane',
                      lastName: 'Doe',
                      email: 'jane@example.com',
                      phone: '+971500000001',
                      status: 'ACTIVE',
                      role: '65f1a2b3c4d5e6f789012346',
                    },
                  ],
                  count: 1,
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Warehouses'], summary: 'Update a warehouse', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:warehouses:update. Use multipart/form-data to replace image or coverImage.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string', example: 'Main Warehouse' },
                  code: { type: 'string', example: 'MAIN-WH' },
                  address: {
                    $ref: '#/components/schemas/Address',
                  },
                  phone: { type: 'string', example: '+971500000000' },
                  status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'], example: 'ACTIVE' },
                  image: { type: 'string', format: 'binary', description: 'Optional replacement warehouse image file' },
                  coverImage: { type: 'string', format: 'binary', description: 'Optional replacement warehouse cover image file' },
                },
                example: {
                  name: 'Habibi Warehouse',
                  code: 'HABIBI-WH',
                  address: {
                    addressLine1: 'Al Qusais Street 12',
                    addressLine2: 'Warehouse District',
                    city: 'Dubai',
                    state: 'Dubai',
                    country: 'UAE',
                    postalCode: '00000',
                  },
                  phone: '+971500000000',
                  status: 'ACTIVE',
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Warehouse updated',
            content: {
              'application/json': {
                example: {
                  message: 'Warehouse updated successfully',
                  warehouse: {
                    _id: '65f1a2b3c4d5e6f789012345',
                    name: 'Habibi Warehouse',
                    code: 'HABIBI-WH',
                    address: {
                      addressLine1: 'Al Qusais Street 12',
                      addressLine2: 'Warehouse District',
                      city: 'Dubai',
                      state: 'Dubai',
                      country: 'UAE',
                      postalCode: '00000',
                    },
                    phone: '+971500000000',
                    imageUrl: 'https://minio.example.com/ecommerce/warehouses/images/6bb7f2e5-8d3c-4d58-b0a0-8d69c04b09cb.jpg',
                    coverImageUrl: 'https://minio.example.com/ecommerce/warehouses/cover-images/51aaee9d-311c-4d7d-b8a0-85d0f8a660d8.jpg',
                    status: 'ACTIVE',
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' }, 409: { description: 'Warehouse code already exists' },
        },
      },
      delete: {
        tags: ['Warehouses'], summary: 'Soft delete a warehouse', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:warehouses:delete. Marks the warehouse as DELETED and hides it from the regular list endpoint.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Warehouse soft deleted' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/warehouses/{id}/users': {
      get: {
        tags: ['Warehouses'], summary: 'List users assigned to a warehouse', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:warehouses:read.', parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Assigned users returned' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
      post: {
        tags: ['Warehouses'], summary: 'Add multiple users to a warehouse', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:warehouses:update. Existing assignments remain active.', parameters: [{ $ref: '#/components/parameters/id' }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['userIds'], properties: { userIds: { type: 'array', minItems: 1, items: { type: 'string' }, example: ['65f1a2b3c4d5e6f789012345'] } } } } } },
        responses: { 200: { description: 'Users added' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
      delete: {
        tags: ['Warehouses'], summary: 'Remove multiple users from a warehouse', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:warehouses:update.', parameters: [{ $ref: '#/components/parameters/id' }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['userIds'], properties: { userIds: { type: 'array', minItems: 1, items: { type: 'string' } } } } } } },
        responses: { 200: { description: 'Users removed' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/brands/public': {
      get: {
        tags: ['Public Storefront'], summary: 'Get public brands for storefront',
        description: 'Public endpoint that returns active brands for catalogue and homepage use. Frontend developers can use this to render filters and brand blocks.',
        responses: { 200: { description: 'Public brands returned', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer' }, brands: { type: 'array', items: { $ref: '#/components/schemas/Brand' } } } } } } } },
      },
    },
    '/api/brands/public/{slug}': {
      get: {
        tags: ['Public Storefront'], summary: 'Get brand landing page products',
        description: 'Public brand landing page endpoint. Returns the brand and filtering/search-ready products for storefront browsing.',
        parameters: [
          { name: 'slug', in: 'path', required: true, schema: { type: 'string' }, description: 'Brand slug' },
          { name: 'search', in: 'query', required: false, schema: { type: 'string' }, description: 'Search term to match product name, short description, or description' },
          { name: 'stockStatus', in: 'query', required: false, schema: { type: 'string', enum: ['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'] }, description: 'Filter products by stock availability' },
          { name: 'sort', in: 'query', required: false, schema: { type: 'string', enum: ['newest', 'featured', 'price_asc', 'price_desc', 'name_asc', 'name_desc'], default: 'newest' }, description: 'Sort order' },
          { name: 'page', in: 'query', required: false, schema: { type: 'integer', default: 1, minimum: 1 }, description: 'Page index' },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 12, minimum: 1, maximum: 100 }, description: 'Products per page' },
        ],
        responses: { 200: { description: 'Brand landing page returned' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/brands': {
      get: {
        tags: ['Brands'], summary: 'List brands', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:brands:read.',
        responses: { 200: { description: 'Brands returned', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer' }, brands: { type: 'array', items: { $ref: '#/components/schemas/Brand' } } } } } } }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
      post: {
        tags: ['Brands'], summary: 'Create brand with logo upload', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:brands:create. Upload logo as multipart/form-data using the logo field.',
        requestBody: { required: true, content: { 'multipart/form-data': { schema: { type: 'object', required: ['name'], properties: { name: { type: 'string', example: 'Nike' }, description: { type: 'string', example: 'Performance and lifestyle products' }, website: { type: 'string', example: 'https://nike.com' }, status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'], example: 'ACTIVE' }, sortOrder: { type: 'integer', example: 1 }, logo: { type: 'string', format: 'binary' } } } } } },
        responses: { 201: { description: 'Brand created' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 409: { description: 'Brand already exists' } },
      },
    },
    '/api/brands/{id}': {
      get: {
        tags: ['Brands'], summary: 'Get brand', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:brands:read.', parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Brand returned', content: { 'application/json': { schema: { type: 'object', properties: { brand: { $ref: '#/components/schemas/Brand' } } } } } }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
      put: {
        tags: ['Brands'], summary: 'Update brand', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:brands:update. Use multipart/form-data if replacing the logo.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        requestBody: { required: true, content: { 'multipart/form-data': { schema: { type: 'object', properties: { name: { type: 'string' }, description: { type: 'string' }, website: { type: 'string' }, status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'] }, sortOrder: { type: 'integer' }, logo: { type: 'string', format: 'binary' } } } } } },
        responses: { 200: { description: 'Brand updated' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
      delete: {
        tags: ['Brands'], summary: 'Soft delete brand', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:brands:delete. Marks the brand as DELETED and hides it from default list requests.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Brand soft deleted' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/categories/public': {
      get: {
        tags: ['Public Storefront'], summary: 'Get public categories for storefront',
        description: 'Public endpoint that returns active categories for homepage and browsing pages. Frontend developers can use this for category menus and landing pages.',
        responses: { 200: { description: 'Public categories returned', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer' }, categories: { type: 'array', items: { $ref: '#/components/schemas/Category' } } } } } } } },
      },
    },
    '/api/categories/public/{slug}': {
      get: {
        tags: ['Public Storefront'], summary: 'Get category landing page products',
        description: 'Public category landing page endpoint. Returns the category and all matching storefront products with sorting, search, and stock filters.',
        parameters: [
          { name: 'slug', in: 'path', required: true, schema: { type: 'string' }, description: 'Category slug' },
          { name: 'search', in: 'query', required: false, schema: { type: 'string' }, description: 'Search term to match product name, short description, or description' },
          { name: 'stockStatus', in: 'query', required: false, schema: { type: 'string', enum: ['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'] }, description: 'Filter products by stock availability' },
          { name: 'sort', in: 'query', required: false, schema: { type: 'string', enum: ['newest', 'featured', 'price_asc', 'price_desc', 'name_asc', 'name_desc'], default: 'newest' }, description: 'Sort order' },
          { name: 'page', in: 'query', required: false, schema: { type: 'integer', default: 1, minimum: 1 }, description: 'Page index' },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 12, minimum: 1, maximum: 100 }, description: 'Products per page' },
        ],
        responses: { 200: { description: 'Category landing page returned' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/categories': {
      get: {
        tags: ['Categories'], summary: 'List categories', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:categories:read.',
        responses: { 200: { description: 'Categories returned', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer' }, categories: { type: 'array', items: { $ref: '#/components/schemas/Category' } } } } } } }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
      post: {
        tags: ['Categories'], summary: 'Create category with image upload', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:categories:create. Upload image as multipart/form-data using the image field.',
        requestBody: { required: true, content: { 'multipart/form-data': { schema: { type: 'object', required: ['name'], properties: { name: { type: 'string', example: 'Men' }, description: { type: 'string', example: 'Men casual wear' }, parent: { type: 'string', nullable: true, example: '65f1a2b3c4d5e6f789012362' }, status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'], example: 'ACTIVE' }, sortOrder: { type: 'integer', example: 0 }, image: { type: 'string', format: 'binary' } } } } } },
        responses: { 201: { description: 'Category created' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 409: { description: 'Category already exists' } },
      },
    },
    '/api/categories/{id}': {
      get: {
        tags: ['Categories'], summary: 'Get category', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:categories:read.', parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Category returned', content: { 'application/json': { schema: { type: 'object', properties: { category: { $ref: '#/components/schemas/Category' } } } } } }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
      put: {
        tags: ['Categories'], summary: 'Update category', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:categories:update. Use multipart/form-data if replacing the category image.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        requestBody: { required: true, content: { 'multipart/form-data': { schema: { type: 'object', properties: { name: { type: 'string' }, description: { type: 'string' }, parent: { type: 'string', nullable: true }, status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'] }, sortOrder: { type: 'integer' }, image: { type: 'string', format: 'binary' } } } } } },
        responses: { 200: { description: 'Category updated' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
      delete: {
        tags: ['Categories'], summary: 'Soft delete category', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:categories:delete. Marks the category as DELETED and hides it from default list requests.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Category soft deleted' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/product-attributes': {
      get: {
        tags: ['Product Attributes'], summary: 'List product attributes', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:attribute_manage.',
        responses: { 200: { description: 'Product attributes returned', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer' }, attributes: { type: 'array', items: { $ref: '#/components/schemas/ProductAttribute' } } } } } } }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
      post: {
        tags: ['Product Attributes'], summary: 'Create product attribute', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:attribute_manage.',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['name'], properties: { name: { type: 'string', example: 'Color' }, description: { type: 'string', example: 'Product color' }, type: { type: 'string', enum: ['text', 'number', 'boolean', 'select', 'multiselect', 'color', 'date'], example: 'select' }, unit: { type: 'string', example: 'kg' }, options: { type: 'array', description: 'Dynamic option labels. Backend creates ProductAttributeOption documents and stores their IDs in ProductAttribute.options.', items: { type: 'string' }, example: ['Red', 'Blue', 'Black'] }, isVariantAttribute: { type: 'boolean', example: true }, isFilterable: { type: 'boolean', example: true }, isRequired: { type: 'boolean', example: false }, status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'], example: 'ACTIVE' } } } } } },
        responses: { 201: { description: 'Product attribute created' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 409: { description: 'Attribute already exists' } },
      },
    },
    '/api/product-attributes/{id}': {
      get: {
        tags: ['Product Attributes'], summary: 'Get product attribute', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:attribute_manage.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Product attribute returned', content: { 'application/json': { schema: { type: 'object', properties: { attribute: { $ref: '#/components/schemas/ProductAttribute' } } } } } }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
      put: {
        tags: ['Product Attributes'], summary: 'Update product attribute', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:attribute_manage.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { name: { type: 'string' }, description: { type: 'string' }, type: { type: 'string' }, unit: { type: 'string' }, options: { type: 'array', description: 'Replaces current options using string labels. Backend creates/updates option documents and stores their IDs in ProductAttribute.options.', items: { type: 'string' }, example: ['Red', 'Green'] }, isVariantAttribute: { type: 'boolean' }, isFilterable: { type: 'boolean' }, isRequired: { type: 'boolean' }, status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'] } } } } } },
        responses: { 200: { description: 'Product attribute updated' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
      delete: {
        tags: ['Product Attributes'], summary: 'Soft delete product attribute', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:attribute_manage.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Product attribute soft deleted' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/product-attributes/{id}/options': {
      get: {
        tags: ['Product Attributes'], summary: 'List product attribute options', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:attribute_manage.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: {
          200: {
            description: 'Product attribute options returned',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    count: { type: 'integer' },
                    options: { type: 'array', items: { $ref: '#/components/schemas/ProductAttributeOption' } },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      post: {
        tags: ['Product Attributes'], summary: 'Create product attribute option', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:attribute_manage. Supported for select, multiselect, and color attribute types.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['label'],
                properties: {
                  label: { type: 'string', example: 'Red' },
                  value: { type: 'string', example: 'red' },
                  sortOrder: { type: 'integer', example: 1 },
                  status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'], example: 'ACTIVE' },
                  metadata: { type: 'object', additionalProperties: true },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Product attribute option created',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string' },
                    option: { $ref: '#/components/schemas/ProductAttributeOption' },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { description: 'Option already exists for this attribute' },
        },
      },
    },
    '/api/product-attributes/{id}/options/{optionId}': {
      get: {
        tags: ['Product Attributes'], summary: 'Get product attribute option', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:attribute_manage.',
        parameters: [
          { $ref: '#/components/parameters/id' },
          { name: 'optionId', in: 'path', required: true, schema: { type: 'string' }, description: 'Product attribute option ObjectId' },
        ],
        responses: {
          200: {
            description: 'Product attribute option returned',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    option: { $ref: '#/components/schemas/ProductAttributeOption' },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Product Attributes'], summary: 'Update product attribute option', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:attribute_manage.',
        parameters: [
          { $ref: '#/components/parameters/id' },
          { name: 'optionId', in: 'path', required: true, schema: { type: 'string' }, description: 'Product attribute option ObjectId' },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  value: { type: 'string' },
                  sortOrder: { type: 'integer' },
                  status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'] },
                  metadata: { type: 'object', additionalProperties: true },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Product attribute option updated',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string' },
                    option: { $ref: '#/components/schemas/ProductAttributeOption' },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { description: 'Option already exists for this attribute' },
        },
      },
      delete: {
        tags: ['Product Attributes'], summary: 'Soft delete product attribute option', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:attribute_manage.',
        parameters: [
          { $ref: '#/components/parameters/id' },
          { name: 'optionId', in: 'path', required: true, schema: { type: 'string' }, description: 'Product attribute option ObjectId' },
        ],
        responses: {
          200: { description: 'Product attribute option soft deleted' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/site-settings/public': {
      get: {
        tags: ['Site Settings'], summary: 'Get public storefront settings',
        description: 'Public endpoint for site branding, header, colors, logo, and SEO data used by the storefront shell.',
        responses: { 200: { description: 'Public settings returned', content: { 'application/json': { schema: { type: 'object', properties: { settings: { $ref: '#/components/schemas/WebsiteSettings' } } } } } } },
      },
    },
    '/api/site-settings': {
      get: {
        tags: ['Site Settings'], summary: 'Get admin website settings', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:site_settings:read. Homepage collection items include stable _id values; use these IDs with the item PATCH and DELETE endpoints.',
        responses: { 200: { description: 'Website settings returned', content: { 'application/json': { schema: { type: 'object', properties: { settings: { $ref: '#/components/schemas/WebsiteSettings' } } } } } }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
      put: {
        tags: ['Site Settings'], summary: 'Update website settings', security: [{ bearerAuth: [] }],
        description: [
          'Requires app_management:site_settings:update. Supports multipart/form-data uploads for logo, favicon, and homepage banners, and JSON strings for nested theme/header/footer/contact/social/seo/homepage objects.',
          'Recommended: use the item-level POST/PATCH/DELETE operations documented below to add, edit, reorder, or remove a single hero section, tagline item, or top banner. The full-settings PUT remains available; any homepage array supplied there replaces the entire corresponding list.',
          '',
          'Example multipart request (cURL):',
          'curl -X PUT "http://localhost:5000/api/site-settings" \\\\',
          '  -H "Authorization: Bearer <JWT_TOKEN>" \\\\',
          '  -F "companyName=Northwind Commerce" \\\\',
          '  -F "homepage={\"topNavBarText\":\"Free shipping over $50\",\"heroSection\":[{\"heading\":\"New Arrivals\",\"subheading\":\"Fresh picks this week\"},{\"heading\":\"Featured\",\"subheading\":\"More new arrivals\"}],\"taglineItems\":[{\"icon\":\"truck\",\"text\":\"Fast delivery\"},{\"icon\":\"shield\",\"text\":\"Secure checkout\"}],\"discountBanner\":{\"heading\":\"Up to 40% Off\",\"subheading\":\"Limited-time deals\"}}" \\\\',
          '  -F "topBannerAlts=[\"Summer banner\",\"Weekend sale\"]" \\\\',
          '  -F "heroImage=@/absolute/path/hero.jpg" \\\\',
          '  -F "heroImage=@/absolute/path/hero-2.jpg" \\\\',
          '  -F "discountBannerImage=@/absolute/path/discount.jpg" \\\\',
          '  -F "topBannerImages=@/absolute/path/top-banner-1.jpg" \\\\',
          '  -F "topBannerImages=@/absolute/path/top-banner-2.jpg"',
        ].join('\\n'),
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  companyName: { type: 'string' },
                  tagline: { type: 'string' },
                  legalName: { type: 'string' },
                  description: { type: 'string' },
                  status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'] },
                  logo: { type: 'string', format: 'binary' },
                  favicon: { type: 'string', format: 'binary' },
                  heroImage: { type: 'array', items: { type: 'string', format: 'binary' }, description: 'Hero images uploaded in order and paired with homepage.heroSection entries.' },
                  discountBannerImage: { type: 'string', format: 'binary' },
                  topBannerImages: { type: 'array', items: { type: 'string', format: 'binary' } },
                  topBannerAlts: { type: 'string', description: 'JSON string array for top banner alt text. Example: ["Banner one", "Banner two"]' },
                  taglineItemIcons: { type: 'array', items: { type: 'string', format: 'binary' }, description: 'Tagline icon files uploaded in order. Stored in S3 and saved to homepage.taglineItems[].icon.' },
                  taglineIconIndices: { type: 'string', description: 'Optional JSON string array of target indexes for taglineItemIcons. Example: [0,2]' },
                  theme: { type: 'string', description: 'JSON string containing theme configuration, for example {"mode":"dark","primaryColor":"#111827"}' },
                  header: { type: 'string', description: 'JSON string containing header configuration' },
                  footer: { type: 'string', description: 'JSON string containing footer configuration' },
                  contact: { type: 'string', description: 'JSON string containing contact details' },
                  socialLinks: { type: 'string', description: 'JSON string containing social URLs' },
                  seo: { type: 'string', description: 'JSON string containing SEO fields like metaTitle, metaDescription, and keywords' },
                  homepage: { type: 'string', description: 'JSON string containing homepage fields: topNavBarText, heroSection array (heading/subheading per image), taglineItems, topBanners, discountBanner heading/subheading' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Website settings updated' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
    },
    '/api/site-settings/homepage/hero-sections': {
      post: {
        tags: ['Site Settings'], summary: 'Add a homepage hero section', security: [{ bearerAuth: [] }],
        description: 'Use this endpoint to add hero image sections or create the single hero video. Upload one or more image files using image (or heroImage); each creates a section with the supplied heading/subheading. Alternatively upload one video using video (or heroVideo). Do not mix image and video files. Requires app_management:site_settings:update.',
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  heading: { type: 'string' },
                  subheading: { type: 'string' },
                  position: { type: 'integer', minimum: 0, description: 'Optional zero-based starting insertion position; defaults to appending.' },
                  image: { type: 'array', maxItems: 10, items: { type: 'string', format: 'binary' }, description: 'Repeat this field to create multiple hero sections. Use either image or heroImage, not both.' },
                  heroImage: { type: 'array', maxItems: 10, items: { type: 'string', format: 'binary' }, description: 'Alias for image; repeat this field to create multiple hero sections. Use either field name, not both.' },
                  video: { type: 'string', format: 'binary', description: 'Optional single MP4, WebM, Ogg, or QuickTime video. Use this instead of image fields; heroVideo is an alias.' },
                  heroVideo: { type: 'string', format: 'binary', description: 'Alias for video. Do not send both video and heroVideo.' },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Hero section created',
            content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, item: { $ref: '#/components/schemas/WebsiteSettingsHomepageHeroSection' }, items: { type: 'array', items: { $ref: '#/components/schemas/WebsiteSettingsHomepageHeroSection' }, description: 'Returned when multiple image files create multiple hero sections.' }, heroVideo: { $ref: '#/components/schemas/WebsiteSettingsHomepageHeroVideo' } } } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          409: { description: 'A homepage hero video already exists; replace it with PATCH /api/site-settings/homepage/hero-sections.' },
        },
      },
      patch: {
        tags: ['Site Settings'], summary: 'Replace the homepage hero video', security: [{ bearerAuth: [] }],
        description: 'Replaces the single homepage hero video. Upload exactly one MP4, WebM, Ogg, or QuickTime file using video (or heroVideo). Requires app_management:site_settings:update.',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['video'],
                properties: {
                  video: { type: 'string', format: 'binary', description: 'Replacement video; heroVideo is also accepted.' },
                  heroVideo: { type: 'string', format: 'binary', description: 'Alias for video. Upload only one file.' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Hero video replaced',
            content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, heroVideo: { $ref: '#/components/schemas/WebsiteSettingsHomepageHeroVideo' } } } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { description: 'No homepage hero video exists; create it with POST /api/site-settings/homepage/hero-sections.' },
        },
      },
      delete: {
        tags: ['Site Settings'], summary: 'Remove the homepage hero video', security: [{ bearerAuth: [] }],
        description: 'Removes the single homepage hero video without deleting hero image sections. Requires app_management:site_settings:update.',
        responses: {
          200: { description: 'Hero video removed' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { description: 'No homepage hero video exists.' },
        },
      },
    },
    '/api/site-settings/homepage/hero-sections/{itemId}': {
      patch: {
        tags: ['Site Settings'], summary: 'Edit a homepage hero section', security: [{ bearerAuth: [] }],
        description: 'Updates only the supplied fields. Omitted fields stay unchanged. Upload image (or heroImage) to replace the current image; set position to reorder. Requires app_management:site_settings:update.',
        parameters: [{ name: 'itemId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  heading: { type: 'string' },
                  subheading: { type: 'string' },
                  position: { type: 'integer', minimum: 0, description: 'Optional zero-based position.' },
                  image: { type: 'string', format: 'binary', description: 'Replacement hero image; heroImage is also accepted as an alias.' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Hero section updated',
            content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, item: { $ref: '#/components/schemas/WebsiteSettingsHomepageHeroSection' } } } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Site Settings'], summary: 'Remove a homepage hero section', security: [{ bearerAuth: [] }],
        parameters: [{ name: 'itemId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Hero section removed' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/site-settings/homepage/tagline-items': {
      post: {
        tags: ['Site Settings'], summary: 'Add a homepage tagline item', security: [{ bearerAuth: [] }],
        description: 'Creates and appends a tagline item. Text is required; an icon file and zero-based insertion position are optional. The upload field may be named icon (recommended) or image. Requires app_management:site_settings:update.',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['text'],
                properties: {
                  text: { type: 'string' },
                  position: { type: 'integer', minimum: 0, description: 'Optional zero-based insertion position; defaults to appending.' },
                  icon: { type: 'string', format: 'binary', description: 'Optional tagline icon file; image is also accepted as an alias.' },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Tagline item created',
            content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, item: { $ref: '#/components/schemas/WebsiteSettingsHomepageTaglineItem' } } } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/site-settings/homepage/tagline-items/{itemId}': {
      patch: {
        tags: ['Site Settings'], summary: 'Edit a homepage tagline item', security: [{ bearerAuth: [] }],
        description: 'Updates only the supplied text, icon, or position; omitted values remain unchanged. The upload field may be named icon (recommended) or image. Requires app_management:site_settings:update.',
        parameters: [{ name: 'itemId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  text: { type: 'string' },
                  position: { type: 'integer', minimum: 0, description: 'Optional zero-based position.' },
                  icon: { type: 'string', format: 'binary', description: 'Optional replacement icon file; image is also accepted as an alias.' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Tagline item updated',
            content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, item: { $ref: '#/components/schemas/WebsiteSettingsHomepageTaglineItem' } } } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Site Settings'], summary: 'Remove a homepage tagline item', security: [{ bearerAuth: [] }],
        parameters: [{ name: 'itemId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Tagline item removed' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/site-settings/homepage/top-banners': {
      post: {
        tags: ['Site Settings'], summary: 'Add a homepage top banner', security: [{ bearerAuth: [] }],
        description: 'Creates and appends a top banner. An image file (image or topBannerImages) and zero-based insertion position are optional. Requires app_management:site_settings:update.',
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  alt: { type: 'string' },
                  position: { type: 'integer', minimum: 0, description: 'Optional zero-based insertion position; defaults to appending.' },
                  image: { type: 'string', format: 'binary', description: 'Banner image upload; topBannerImages is also accepted as an alias.' },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Top banner created',
            content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, item: { $ref: '#/components/schemas/WebsiteSettingsHomepageTopBanner' } } } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/site-settings/homepage/top-banners/{itemId}': {
      patch: {
        tags: ['Site Settings'], summary: 'Edit a homepage top banner', security: [{ bearerAuth: [] }],
        description: 'Updates only the supplied alt text, image, or position; omitted values remain unchanged. Use image or topBannerImages for an image replacement. Requires app_management:site_settings:update.',
        parameters: [{ name: 'itemId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  alt: { type: 'string' },
                  position: { type: 'integer', minimum: 0, description: 'Optional zero-based position.' },
                  image: { type: 'string', format: 'binary', description: 'Replacement banner image; topBannerImages is also accepted as an alias.' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Top banner updated',
            content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, item: { $ref: '#/components/schemas/WebsiteSettingsHomepageTopBanner' } } } } },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Site Settings'], summary: 'Remove a homepage top banner', security: [{ bearerAuth: [] }],
        parameters: [{ name: 'itemId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Top banner removed' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/products': {
      get: {
        tags: ['Products'], summary: 'List products', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:read.',
        responses: { 200: { description: 'Products returned', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer' }, products: { type: 'array', items: { $ref: '#/components/schemas/Product' } } } } } } }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
      post: {
        tags: ['Products'], summary: 'Create product with optional image upload', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:create. Product attributes are stored as reusable references to ProductAttribute entries. Use multipart/form-data when uploading files from your computer, and send complex fields like categories, attributes, seo, and metadata as JSON strings.',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['name'],
                properties: {
                  name: { type: 'string', example: 'Classic T-Shirt' },
                  description: { type: 'string', example: 'Premium cotton T-shirt' },
                  shortDescription: { type: 'string', example: 'Everyday essentials' },
                  brand: { type: 'string', example: '65f1a2b3c4d5e6f789012346' },
                  categories: { type: 'string', example: '["65f1a2b3c4d5e6f789012347"]' },
                  attributes: { type: 'string', example: '[{"attribute":"65f1a2b3c4d5e6f789012345","value":"Red","displayValue":"Red"}]' },
                  hasVariants: { type: 'boolean', example: true },
                  deliveryType: { type: 'string', enum: ['NORMAL', 'EXPRESS'], example: 'NORMAL' },
                  status: { type: 'string', enum: ['DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED'], example: 'DRAFT' },
                  isFeatured: { type: 'boolean', example: false },
                  seo: { type: 'string', example: '{"title":"Classic T-Shirt","description":"Premium cotton T-shirt"}' },
                  metadata: { type: 'string', example: '{"collection":"summer"}' },
                  images: { type: 'array', items: { type: 'string', format: 'binary' } },
                },
              },
            },
            'application/json': {
              schema: {
                type: 'object',
                required: ['name'],
                properties: {
                  name: { type: 'string', example: 'Classic T-Shirt' },
                  description: { type: 'string', example: 'Premium cotton T-shirt' },
                  shortDescription: { type: 'string', example: 'Everyday essentials' },
                  brand: { type: 'string', example: '65f1a2b3c4d5e6f789012346' },
                  categories: { type: 'array', items: { type: 'string' }, example: ['65f1a2b3c4d5e6f789012347'] },
                  attributes: { type: 'array', items: { $ref: '#/components/schemas/ProductAttributeValue' }, example: [{ attribute: '65f1a2b3c4d5e6f789012345', value: 'Red', displayValue: 'Red' }] },
                  images: { type: 'array', items: { type: 'object', properties: { url: { type: 'string' }, alt: { type: 'string' }, sortOrder: { type: 'integer' } } }, example: [{ url: 'https://cdn.example.com/products/one.jpg', alt: 'Classic T-Shirt', sortOrder: 0 }] },
                  hasVariants: { type: 'boolean', example: true },
                  deliveryType: { type: 'string', enum: ['NORMAL', 'EXPRESS'], example: 'NORMAL' },
                  status: { type: 'string', enum: ['DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED'], example: 'DRAFT' },
                  isFeatured: { type: 'boolean', example: false },
                  seo: { $ref: '#/components/schemas/ProductSEO' },
                  metadata: { type: 'object', additionalProperties: true },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Product created' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 409: { description: 'Slug already exists' } },
      },
    },
    '/api/products/featured': {
      get: {
        tags: ['Public Storefront'], summary: 'Get homepage featured products',
        description: 'Public storefront endpoint. Returns a homepage-optimized payload with default variant pricing and warehouse stock summary.',
        parameters: [{ name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 8, minimum: 1, maximum: 20 } }],
        responses: {
          200: {
            description: 'Featured products returned',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    count: { type: 'integer' },
                    products: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          _id: { type: 'string' },
                          name: { type: 'string' },
                          slug: { type: 'string' },
                          shortDescription: { type: 'string' },
                          price: { type: 'number' },
                          compareAtPrice: { type: 'number', nullable: true },
                          defaultVariant: {
                            type: 'object',
                            nullable: true,
                            properties: {
                              _id: { type: 'string' },
                              sku: { type: 'string' },
                              name: { type: 'string' },
                              sellingPrice: { type: 'number' },
                              compareAtPrice: { type: 'number', nullable: true },
                            },
                          },
                          stockSummary: {
                            type: 'object',
                            properties: {
                              totalAvailable: { type: 'number' },
                              status: { type: 'string' },
                              warehousesCount: { type: 'integer' },
                            },
                          },
                          warehouseStock: {
                            type: 'array',
                            items: {
                              type: 'object',
                              properties: {
                                warehouseId: { type: 'string' },
                                warehouseName: { type: 'string' },
                                warehouseCode: { type: 'string' },
                                quantity: { type: 'number' },
                                availableQuantity: { type: 'number' },
                                reservedQuantity: { type: 'number' },
                                status: { type: 'string' },
                                inStock: { type: 'boolean' },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/products/storefront': {
      get: {
        tags: ['Public Storefront'], summary: 'Get storefront product listing',
        description: 'Public endpoint returning active, non-deleted products with active variants, price ranges, and aggregate stock. Supports filtering, sorting, search, and pagination. Search matches product name, short description, or description. LOW_STOCK means 1-10 available units; IN_STOCK means more than 0 units. Example: /api/products/storefront?category=...&brand=...&featured=true&stockStatus=IN_STOCK&sort=price_asc&page=1&limit=12',
        parameters: [
          { name: 'category', in: 'query', required: false, schema: { type: 'string' }, description: 'Category ObjectId to filter products' },
          { name: 'brand', in: 'query', required: false, schema: { type: 'string' }, description: 'Brand ObjectId to filter products' },
          { name: 'featured', in: 'query', required: false, schema: { type: 'boolean' }, description: 'Set to true to return only featured products' },
          { name: 'search', in: 'query', required: false, schema: { type: 'string' }, description: 'Search product name, short description, or description' },
          { name: 'stockStatus', in: 'query', required: false, schema: { type: 'string', enum: ['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'] }, description: 'Filter by aggregate available stock; LOW_STOCK is 1-10 units' },
          { name: 'sort', in: 'query', required: false, schema: { type: 'string', enum: ['newest', 'featured', 'price_asc', 'price_desc', 'name_asc', 'name_desc'], default: 'newest' }, description: 'Sort order for storefront results' },
          { name: 'page', in: 'query', required: false, schema: { type: 'integer', default: 1, minimum: 1 }, description: 'Page number for pagination' },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 20, minimum: 1, maximum: 100 }, description: 'Number of products to return per page' },
        ],
        responses: {
          200: {
            description: 'Storefront products returned',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    count: { type: 'integer' },
                    total: { type: 'integer', description: 'Total matching products before pagination' },
                    page: { type: 'integer' },
                    limit: { type: 'integer' },
                    totalPages: { type: 'integer' },
                    hasNextPage: { type: 'boolean' },
                    hasPrevPage: { type: 'boolean' },
                    products: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          _id: { type: 'string' },
                          name: { type: 'string' },
                          slug: { type: 'string' },
                          shortDescription: { type: 'string' },
                          brand: { $ref: '#/components/schemas/Brand' },
                          categories: { type: 'array', items: { $ref: '#/components/schemas/Category' } },
                          images: { type: 'array', items: { $ref: '#/components/schemas/ProductImage' } },
                          isFeatured: { type: 'boolean' },
                          hasVariants: { type: 'boolean' },
                          variantCount: { type: 'integer' },
                          price: {
                            type: 'object',
                            properties: {
                              min: { type: 'number' },
                              max: { type: 'number' },
                              isRange: { type: 'boolean' },
                            },
                          },
                          compareAtPrice: { type: 'number', nullable: true },
                          options: {
                            type: 'array',
                            items: {
                              type: 'object',
                              properties: {
                                attributeId: { type: 'string' },
                                name: { type: 'string' },
                                values: { type: 'array', items: { type: 'string' } },
                              },
                            },
                          },
                          stock: {
                            type: 'object',
                            properties: {
                              availableQuantity: { type: 'number' },
                              quantity: { type: 'number' },
                              reservedQuantity: { type: 'number' },
                              status: { type: 'string' },
                              inStock: { type: 'boolean' },
                            },
                          },
                          createdAt: { type: 'string', format: 'date-time' },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          500: { description: 'Internal server error' },
        },
      },
    },
    '/api/products/full-setup': {
      post: {
        tags: ['Products'], summary: 'Create product, variant and warehouse stock in one request', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:create. This endpoint creates the product, optionally creates variants, and creates opening stock entries plus inventory balance records for provided variant warehouses. Use multipart/form-data to upload images from your computer; send variants and complex fields as JSON strings.',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['name'],
                properties: {
                  name: { type: 'string', example: 'Amandus Sauvagge Eau de Toilette' },
                  description: { type: 'string', example: 'A fresh and powerful men\'s fragrance with citrus, aromatic and woody notes.' },
                  shortDescription: { type: 'string', example: 'Fresh and woody men\'s Eau de Toile' },
                  brand: { type: 'string', example: '6ab386e612c246daa38ce5b8' },
                  categories: { type: 'string', example: '["6ab386e612c246daa38ce5b9"]' },
                  deliveryType: { type: 'string', enum: ['NORMAL', 'EXPRESS'], example: 'NORMAL' },
                  // hasVariants: { type: 'boolean', example: true },
                  isFeatured: { type: 'boolean', example: true },
                  status: { type: 'string', enum: ['ACTIVE', 'DRAFT', 'INACTIVE'], example: 'ACTIVE' },
                  images: { type: 'array', items: { type: 'string', format: 'binary' }, example: [] },
                  variants: { type: 'string', example: '[{"sku":"","barcode":"","name":"Amandus Sauvagge - M - Black","attributes":[{"attribute":"6ab386e612c246daa38ce5ba","option":"6ab386e612c246daa38ce5bc"},{"attribute":"6ab386e612c246daa38ce5bb","option":"6ab386e612c246daa38ce5bf"}],"sellingPrice":50,"costPrice":20,"compareAtPrice":60,"weight":0.25,"weightUnit":"kg","status":"ACTIVE","warehouses":[{"warehouse":"6ab386e612c246daa38ce5c0","quantity":5,"unitCost":20,"reason":"Initial stock setup"}]},{"sku":"","barcode":"","name":"Amandus Sauvagge - XL - Black","attributes":[{"attribute":"6ab386e612c246daa38ce5ba","option":"6ab386e612c246daa38ce5bd"},{"attribute":"6ab386e612c246daa38ce5bb","option":"6ab386e612c246daa38ce5bf"}],"sellingPrice":50,"costPrice":20,"compareAtPrice":60,"weight":0.25,"weightUnit":"kg","status":"ACTIVE","warehouses":[{"warehouse":"6ab386e612c246daa38ce5c0","quantity":20,"unitCost":20,"reason":"Initial stock setup"}]},{"sku":"","barcode":"","name":"Amandus Sauvagge - XXL - Black","attributes":[{"attribute":"6ab386e612c246daa38ce5ba","option":"6ab386e612c246daa38ce5be"},{"attribute":"6ab386e612c246daa38ce5bb","option":"6ab386e612c246daa38ce5bf"}],"sellingPrice":50,"costPrice":20,"compareAtPrice":60,"weight":0.25,"weightUnit":"kg","status":"ACTIVE","warehouses":[{"warehouse":"6ab386e612c246daa38ce5c0","quantity":15,"unitCost":20,"reason":"Initial stock setup"}]}]' },
                  variantImages: { type: 'array', items: { type: 'string', format: 'binary' }, example: [] },
                },
              },
            },
            'application/json': {
              schema: {
                type: 'object',
                required: ['name'],
                properties: {
                  name: { type: 'string', example: 'Amandus Sauvagge Eau de Toilette' },
                  description: { type: 'string', example: 'A fresh and powerful men\'s fragrance with citrus, aromatic and woody notes.' },
                  shortDescription: { type: 'string', example: 'Fresh and woody men\'s Eau de Toile' },
                  brand: { type: 'string', example: '6ab386e612c246daa38ce5b8' },
                  categories: { type: 'array', items: { type: 'string' }, example: ['6ab386e612c246daa38ce5b9'] },
                  deliveryType: { type: 'string', enum: ['NORMAL', 'EXPRESS'], example: 'NORMAL' },
                  attributes: { type: 'array', items: { $ref: '#/components/schemas/ProductAttributeValue' }, example: [] },
                  images: { type: 'array', items: { type: 'object', properties: { url: { type: 'string' }, alt: { type: 'string' }, sortOrder: { type: 'integer' } } }, example: [{ url: 'https://cdn.example.com/products/one.jpg', alt: 'Classic T-Shirt', sortOrder: 0 }] },
                  status: { type: 'string', enum: ['DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED'], example: 'ACTIVE' },
                  hasVariants: { type: 'boolean', example: true },
                  isFeatured: { type: 'boolean', example: true },
                  variants: {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['sellingPrice'],
                      properties: {
                        sku: { type: 'string', example: '' },
                        barcode: { type: 'string', example: '' },
                        name: { type: 'string', example: 'Amandus Sauvagge - M - Black' },
                        attributes: { type: 'array', items: { type: 'object', properties: { attribute: { type: 'string' }, option: { type: 'string' } } }, example: [{ attribute: '6ab386e612c246daa38ce5ba', option: '6ab386e612c246daa38ce5bc' }, { attribute: '6ab386e612c246daa38ce5bb', option: '6ab386e612c246daa38ce5bf' }] },
                        images: { type: 'array', items: { type: 'object', properties: { url: { type: 'string' }, alt: { type: 'string' }, sortOrder: { type: 'integer' } } }, example: [{ url: 'https://cdn.example.com/variants/one.jpg', alt: 'Red M', sortOrder: 0 }] },
                        costPrice: { type: 'number', example: 20 },
                        sellingPrice: { type: 'number', example: 50 },
                        compareAtPrice: { type: 'number', example: 60 },
                        weight: { type: 'number', example: 0.25 },
                        weightUnit: { type: 'string', enum: ['g', 'kg', 'lb'], example: 'kg' },
                        status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'], example: 'ACTIVE' },
                        warehouses: {
                          type: 'array',
                          items: {
                            type: 'object',
                            required: ['warehouse', 'quantity'],
                            properties: {
                              warehouse: { type: 'string', example: '6ab386e612c246daa38ce5c0' },
                              quantity: { type: 'number', example: 5 },
                              unitCost: { type: 'number', example: 20 },
                              reservedQuantity: { type: 'number', example: 0 },
                              reorderLevel: { type: 'number', example: 10 },
                              safetyStock: { type: 'number', example: 5 },
                              lowStockThreshold: { type: 'number', example: 5 },
                              reason: { type: 'string', example: 'Initial stock setup' },
                              notes: { type: 'string', example: 'Initial stock setup' },
                              metadata: { type: 'object', additionalProperties: true },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Product and warehouse stock created successfully' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 409: { description: 'Product or stock already exists' } },
      },
    },
    '/api/products/{id}': {
      get: {
        tags: ['Products'], summary: 'Get product with variants (Admin)', security: [{ bearerAuth: [] }],
        description: 'Admin endpoint. Requires app_management:products:read and returns product details with variants and warehouse stock information.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Product retrieved successfully', content: { 'application/json': { schema: { type: 'object', properties: { product: { $ref: '#/components/schemas/Product' }, variants: { type: 'array', items: { $ref: '#/components/schemas/ProductVariant' } }, variantCount: { type: 'integer' } } } } } }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
      put: {
        tags: ['Products'], summary: 'Update product with variants and inventory', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:update. Supports full product updates, variant create/update/delete, and warehouse inventory synchronization in one request. Use multipart/form-data for product and variant image uploads. Important: send name, description, shortDescription, and isFeatured as separate top-level fields (not nested). New variants without _id/id/variantId are ignored by default unless allowNewVariants=true is provided.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  product: { type: 'string', description: 'Optional JSON string wrapper for all product fields.', example: '{"name":"Amandus Sauvagge Eau de Toilette","isFeatured":true}' },
                  productData: { type: 'string', description: 'Optional JSON string wrapper, same behavior as product.', example: '{"status":"ACTIVE"}' },
                  name: { type: 'string', example: 'Amandus Sauvagge Eau de Toilette' },
                  description: { type: 'string', example: 'Updated product description' },
                  shortDescription: { type: 'string', example: 'Updated short description' },
                  brand: { type: 'string', example: '6ab386e612c246daa38ce5b8' },
                  deliveryType: { type: 'string', enum: ['NORMAL', 'EXPRESS'], example: 'EXPRESS' },
                  // categories: { type: 'string', description: 'JSON array string or comma-separated IDs.', example: '["6ab386e612c246daa38ce5b9"]' },
                  attributes: { type: 'string', description: 'JSON array string.', example: '[{"attribute":"6ab386e612c246daa38ce5ba","value":"Fragrance","displayValue":"Fragrance"}]' },
                  images: { type: 'string', description: 'JSON array string for existing image URLs/objects. For file uploads, use productImages or images multipart files.', example: '[{"url":"https://cdn.example.com/products/one.jpg","alt":"Front","sortOrder":0}]' },
                  // hasVariants: { type: 'boolean', example: true },
                  status: { type: 'string', enum: ['DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED'], example: 'ACTIVE' },
                  isFeatured: { type: 'boolean', example: true },
                  seo: { type: 'string', description: 'JSON object string.', example: '{"title":"Amandus Sauvagge","description":"Updated SEO","keywords":["perfume","men"]}' },
                  metadata: { type: 'string', description: 'JSON object string.', example: '{"source":"admin-edit"}' },
                  removeMissingVariants: { type: 'boolean', description: 'If true, existing variants not included in variants payload are soft-deleted.', example: false },
                  allowNewVariants: { type: 'boolean', description: 'If true, variant entries without _id/id/variantId are treated as new variants and created. Default is false.', example: false },
                  variants: { type: 'string', description: 'JSON array string for variant upserts. Existing variants can be targeted using _id/id/variantId.', example: '[{"_id":"66f1a2b3c4d5e6f789012311","sku":"AMANDUS-BLK-M","sellingPrice":50,"warehouses":[{"warehouse":"6ab386e612c246daa38ce5c0","quantity":8,"reservedQuantity":1}]},{"name":"Amandus Sauvagge - XL - Black","attributes":[{"attribute":"6ab386e612c246daa38ce5ba","option":"6ab386e612c246daa38ce5bd"}],"sellingPrice":55,"warehouses":[{"warehouse":"6ab386e612c246daa38ce5c0","quantity":20}]}]' },
                  warehouses: { type: 'string', description: 'Optional fallback warehouse stock JSON array string used when a variant does not provide warehouses.', example: '[{"warehouse":"6ab386e612c246daa38ce5c0","quantity":5}]' },
                  productImages: { type: 'array', items: { type: 'string', format: 'binary' }, description: 'Product images upload field. images field is also supported for uploads.' },
                  variantImages: { type: 'array', items: { type: 'string', format: 'binary' }, description: 'Variant images. Indexed names like variantImages[0], variantImages[1] map to variants array order.' },
                },
              },
              examples: {
                topLevelFields: {
                  summary: 'Top-level separate fields with variants JSON',
                  value: {
                    name: 'Amandus Sauvagge Eau de Toilette',
                    description: 'Updated product description',
                    shortDescription: 'Updated short description',
                    isFeatured: true,
                    status: 'ACTIVE',
                    allowNewVariants: false,
                    variants: '[{"_id":"66f1a2b3c4d5e6f789012311","name":"Amandus - M - Black","sellingPrice":50}]',
                  },
                },
              },
            },
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string', example: 'Amandus Sauvagge Eau de Toilette' },
                  description: { type: 'string', example: 'Updated product description' },
                  shortDescription: { type: 'string', example: 'Updated short description' },
                  brand: { type: 'string', example: '6ab386e612c246daa38ce5b8' },
                  deliveryType: { type: 'string', enum: ['NORMAL', 'EXPRESS'], example: 'EXPRESS' },
                  categories: { type: 'array', items: { type: 'string' }, example: ['6ab386e612c246daa38ce5b9'] },
                  attributes: { type: 'array', items: { $ref: '#/components/schemas/ProductAttributeValue' }, example: [{ attribute: '6ab386e612c246daa38ce5ba', value: 'Fragrance', displayValue: 'Fragrance' }] },
                  images: { type: 'array', items: { $ref: '#/components/schemas/ProductImage' } },
                  hasVariants: { type: 'boolean', example: true },
                  status: { type: 'string', enum: ['DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED'], example: 'ACTIVE' },
                  isFeatured: { type: 'boolean', example: true },
                  seo: { $ref: '#/components/schemas/ProductSEO' },
                  metadata: { type: 'object', additionalProperties: true, example: { source: 'admin-edit' } },
                  removeMissingVariants: { type: 'boolean', example: false },
                  allowNewVariants: { type: 'boolean', example: false },
                  warehouses: {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['warehouse', 'quantity'],
                      properties: {
                        warehouse: { type: 'string', example: '6ab386e612c246daa38ce5c0' },
                        quantity: { type: 'number', example: 5 },
                        unitCost: { type: 'number', example: 20 },
                        reservedQuantity: { type: 'number', example: 0 },
                        reason: { type: 'string', example: 'Inventory update from product update API' },
                        notes: { type: 'string', example: 'Inventory synced from product update' },
                        metadata: { type: 'object', additionalProperties: true },
                      },
                    },
                  },
                  variants: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        _id: { type: 'string', example: '66f1a2b3c4d5e6f789012311' },
                        id: { type: 'string', example: '66f1a2b3c4d5e6f789012311' },
                        variantId: { type: 'string', example: '66f1a2b3c4d5e6f789012311' },
                        sku: { type: 'string', example: 'AMANDUS-BLK-M' },
                        barcode: { type: 'string', nullable: true, example: '6291234567890' },
                        name: { type: 'string', example: 'Amandus Sauvagge - M - Black' },
                        attributes: {
                          type: 'array',
                          items: {
                            type: 'object',
                            properties: {
                              attribute: { type: 'string', example: '6ab386e612c246daa38ce5ba' },
                              option: { type: 'string', example: '6ab386e612c246daa38ce5bc' },
                            },
                          },
                        },
                        images: { type: 'array', items: { $ref: '#/components/schemas/ProductImage' } },
                        costPrice: { type: 'number', example: 20 },
                        sellingPrice: { type: 'number', example: 50 },
                        compareAtPrice: { type: 'number', nullable: true, example: 60 },
                        weight: { type: 'number', example: 0.25 },
                        weightUnit: { type: 'string', enum: ['g', 'kg', 'lb'], example: 'kg' },
                        status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'DELETED'], example: 'ACTIVE' },
                        metadata: { type: 'object', additionalProperties: true },
                        warehouses: {
                          type: 'array',
                          items: {
                            type: 'object',
                            required: ['warehouse', 'quantity'],
                            properties: {
                              warehouse: { type: 'string', example: '6ab386e612c246daa38ce5c0' },
                              quantity: { type: 'number', example: 8 },
                              unitCost: { type: 'number', example: 20 },
                              reservedQuantity: { type: 'number', example: 1 },
                              reason: { type: 'string', example: 'Inventory sync' },
                              notes: { type: 'string', example: 'Adjusted during product update' },
                              metadata: { type: 'object', additionalProperties: true },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
              examples: {
                topLevelFields: {
                  summary: 'Top-level separate fields (JSON)',
                  value: {
                    name: 'Amandus Sauvagge Eau de Toilette',
                    description: 'Updated product description',
                    shortDescription: 'Updated short description',
                    isFeatured: true,
                    status: 'ACTIVE',
                    allowNewVariants: false,
                    variants: [
                      {
                        _id: '66f1a2b3c4d5e6f789012311',
                        name: 'Amandus - M - Black',
                        sellingPrice: 50,
                        attributes: [
                          {
                            attribute: '6ab386e612c246daa38ce5ba',
                            option: '6ab386e612c246daa38ce5bc',
                          },
                        ],
                      },
                    ],
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Product updated successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'Product updated successfully' },
                    product: { $ref: '#/components/schemas/Product' },
                    variants: { type: 'array', items: { $ref: '#/components/schemas/ProductVariant' } },
                    inventory: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          variantId: { type: 'string' },
                          warehouseId: { type: 'string' },
                          balance: { $ref: '#/components/schemas/InventoryBalance' },
                          transaction: { $ref: '#/components/schemas/InventoryTransaction' },
                        },
                      },
                    },
                    updatedVariantsCount: { type: 'integer', example: 2 },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { description: 'Duplicate slug, SKU, barcode, or variant combination conflict' },
        },
      },
      delete: {
        tags: ['Products'], summary: 'Soft delete product', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:delete. This also marks related variants as DELETED.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Product soft deleted' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/products/storefront/{id}': {
      get: {
        tags: ['Public Storefront'], summary: 'Get storefront product by ID',
        description: 'Public storefront detail endpoint. Returns ACTIVE product details with ACTIVE variants and warehouse stock information.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Storefront product retrieved successfully', content: { 'application/json': { schema: { type: 'object', properties: { product: { $ref: '#/components/schemas/Product' }, variants: { type: 'array', items: { $ref: '#/components/schemas/ProductVariant' } }, variantCount: { type: 'integer' } } } } } }, 400: { $ref: '#/components/responses/BadRequest' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/products/{productId}/variants': {
      get: {
        tags: ['Products'], summary: 'List variants for a product', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:read.',
        parameters: [{ name: 'productId', in: 'path', required: true, description: 'Product ObjectId', schema: { type: 'string' } }],
        responses: { 200: { description: 'Variants returned', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer' }, variants: { type: 'array', items: { $ref: '#/components/schemas/ProductVariant' } } } } } } }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
      post: {
        tags: ['Products'], summary: 'Create product variant', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:create. Creates a product variant with automatic SKU/barcode generation if not provided. Upload variant image files using multipart/form-data. For complex fields, send JSON strings. Optionally initialize warehouse inventory by providing warehouses array.',
        parameters: [{ name: 'productId', in: 'path', required: true, description: 'Product ObjectId', schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['sellingPrice'],
                properties: {
                  sku: { type: 'string', description: 'Unique SKU. If not provided, auto-generated in format SKU-{timestamp}-{random}', example: 'TSHIRT-RED-M' },
                  barcode: { type: 'string', description: 'Barcode. If not provided, auto-generated in format {timestamp}{random}', example: '1234567890123' },
                  name: { type: 'string', example: 'Classic T-Shirt - Red - M' },
                  attributes: { type: 'string', example: '[{"attribute":"65f1a2b3c4d5e6f789012345","option":"65f1a2b3c4d5e6f789012350"},{"attribute":"65f1a2b3c4d5e6f789012354","option":"65f1a2b3c4d5e6f789012355"}]' },
                  costPrice: { type: 'number', example: 18.5 },
                  sellingPrice: { type: 'number', example: 29.99 },
                  compareAtPrice: { type: 'number', example: 39.99 },
                  weight: { type: 'number', example: 0.35 },
                  weightUnit: { type: 'string', enum: ['g', 'kg', 'lb'], example: 'kg' },
                  status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'], example: 'ACTIVE' },
                  metadata: { type: 'string', example: '{"color":"red"}' },
                  warehouses: { type: 'string', description: 'JSON array of warehouse stock allocations for this variant', example: '[{"warehouse":"6ab0f8022cc7387d9053d6ca","quantity":10,"unitCost":18.5,"reservedQuantity":2,"reason":"Initial stock"}]' },
                  images: { type: 'array', items: { type: 'string', format: 'binary' } },
                },
              },
            },
            'application/json': {
              schema: {
                type: 'object',
                required: ['sellingPrice'],
                properties: {
                  sku: { type: 'string', description: 'Unique SKU. If not provided, auto-generated in format SKU-{timestamp}-{random}', example: 'TSHIRT-RED-M' },
                  barcode: { type: 'string', description: 'Barcode. If not provided, auto-generated in format {timestamp}{random}', example: '1234567890123' },
                  name: { type: 'string', example: 'Classic T-Shirt - Red - M' },
                  attributes: { type: 'array', items: { type: 'object', properties: { attribute: { type: 'string', description: 'ProductAttribute ObjectId' }, option: { type: 'string', description: 'ProductAttributeOption ObjectId' } } }, example: [{ attribute: '6ab386e612c246daa38ce5ba', option: '6ab386e612c246daa38ce5bd' }] },
                  costPrice: { type: 'number', example: 18.5 },
                  sellingPrice: { type: 'number', example: 29.99 },
                  compareAtPrice: { type: 'number', example: 39.99 },
                  weight: { type: 'number', example: 0.35 },
                  weightUnit: { type: 'string', enum: ['g', 'kg', 'lb'], example: 'kg' },
                  status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'], example: 'ACTIVE' },
                  metadata: { type: 'object', additionalProperties: true },
                  warehouses: { type: 'array', description: 'Warehouse stock allocations. Each warehouse creates an inventory balance and transaction record.', items: { type: 'object', properties: { warehouse: { type: 'string', description: 'Warehouse ObjectId' }, quantity: { type: 'number', description: 'Initial quantity in stock' }, unitCost: { type: 'number', description: 'Cost per unit' }, reservedQuantity: { type: 'number', description: 'Reserved quantity (must be <= quantity)' }, reason: { type: 'string', description: 'Reason for stock initialization' }, notes: { type: 'string', description: 'Additional notes' }, metadata: { type: 'object', additionalProperties: true } } }, example: [{ warehouse: '6ab0f8022cc7387d9053d6ca', quantity: 10, unitCost: 18.5, reservedQuantity: 2, reason: 'Initial stock setup' }] },
                },
              },
            },
          },
        },
        responses: { 
          201: { 
            description: 'Product variant created with inventory', 
            content: { 
              'application/json': { 
                schema: { 
                  type: 'object', 
                  properties: { 
                    message: { type: 'string' }, 
                    variant: { $ref: '#/components/schemas/ProductVariant' }, 
                    inventory: { 
                      type: 'array', 
                      description: 'Created inventory records for each warehouse',
                      items: { 
                        type: 'object', 
                        properties: { 
                          variantId: { type: 'string' }, 
                          warehouseId: { type: 'string' }, 
                          balance: { type: 'object', description: 'InventoryBalance record' }, 
                          transaction: { type: 'object', description: 'InventoryTransaction record' } 
                        } 
                      } 
                    } 
                  } 
                } 
              } 
            } 
          }, 
          400: { $ref: '#/components/responses/BadRequest' }, 
          401: { $ref: '#/components/responses/Unauthorized' }, 
          403: { $ref: '#/components/responses/Forbidden' }, 
          404: { $ref: '#/components/responses/NotFound' }, 
          409: { description: 'SKU or barcode conflict' } 
        },
      },
    },
    '/api/products/{productId}/variants/{id}': {
      get: {
        tags: ['Products'], summary: 'Get product variant', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:read.',
        parameters: [{ name: 'productId', in: 'path', required: true, description: 'Product ObjectId', schema: { type: 'string' } }, { $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Product variant returned', content: { 'application/json': { schema: { type: 'object', properties: { variant: { $ref: '#/components/schemas/ProductVariant' } } } } } }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
      put: {
        tags: ['Products'], summary: 'Update product variant with optional inventory sync', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:update. Supports variant field updates, option-based attribute combinations, image uploads, and warehouse inventory synchronization.',
        parameters: [{ name: 'productId', in: 'path', required: true, description: 'Product ObjectId', schema: { type: 'string' } }, { $ref: '#/components/parameters/id' }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  variant: { type: 'string', description: 'Optional JSON string wrapper for all fields.' },
                  variantData: { type: 'string', description: 'Optional JSON string wrapper for all fields.' },
                  sku: { type: 'string', example: 'TSHIRT-RED-M' },
                  barcode: { type: 'string', nullable: true, example: '1234567890123' },
                  name: { type: 'string', example: 'Classic T-Shirt - Red - M' },
                  attributes: { type: 'string', description: 'JSON array string. Option-based format preferred.', example: '[{"attribute":"65f1a2b3c4d5e6f789012345","option":"66f1a2b3c4d5e6f789012399"}]' },
                  costPrice: { type: 'number', example: 18.5 },
                  sellingPrice: { type: 'number', example: 29.99 },
                  compareAtPrice: { type: 'number', nullable: true, example: 39.99 },
                  weight: { type: 'number', example: 0.35 },
                  weightUnit: { type: 'string', enum: ['g', 'kg', 'lb'], example: 'kg' },
                  status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'DELETED'], example: 'ACTIVE' },
                  metadata: { type: 'string', description: 'JSON object string.' },
                  images: { type: 'string', description: 'JSON array string for existing image objects.' },
                  variantImages: { type: 'array', items: { type: 'string', format: 'binary' }, description: 'Upload new images for this variant.' },
                  warehouses: { type: 'string', description: 'Optional JSON array string to sync warehouse stock balances.', example: '[{"warehouse":"65f1a2b3c4d5e6f789012350","quantity":20,"reservedQuantity":2}]' },
                },
              },
            },
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  sku: { type: 'string', example: 'TSHIRT-RED-M' },
                  barcode: { type: 'string', nullable: true, example: '1234567890123' },
                  name: { type: 'string', example: 'Classic T-Shirt - Red - M' },
                  attributes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        attribute: { type: 'string' },
                        option: { type: 'string' },
                        value: { type: ['string', 'number', 'boolean', 'array', 'object'] },
                        displayValue: { type: 'string' },
                      },
                    },
                  },
                  costPrice: { type: 'number', example: 18.5 },
                  sellingPrice: { type: 'number', example: 29.99 },
                  compareAtPrice: { type: 'number', nullable: true, example: 39.99 },
                  weight: { type: 'number', example: 0.35 },
                  weightUnit: { type: 'string', enum: ['g', 'kg', 'lb'], example: 'kg' },
                  status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'DELETED'], example: 'ACTIVE' },
                  metadata: { type: 'object', additionalProperties: true },
                  images: { type: 'array', items: { $ref: '#/components/schemas/ProductImage' } },
                  warehouses: {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['warehouse', 'quantity'],
                      properties: {
                        warehouse: { type: 'string', example: '65f1a2b3c4d5e6f789012350' },
                        quantity: { type: 'number', example: 20 },
                        unitCost: { type: 'number', example: 18.5 },
                        reservedQuantity: { type: 'number', example: 2 },
                        reason: { type: 'string', example: 'Inventory sync from variant update API' },
                        notes: { type: 'string', example: 'Updated via admin variant edit' },
                        metadata: { type: 'object', additionalProperties: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Product variant updated',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'Product variant updated successfully' },
                    variant: { $ref: '#/components/schemas/ProductVariant' },
                    inventory: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          variantId: { type: 'string' },
                          warehouseId: { type: 'string' },
                          balance: { $ref: '#/components/schemas/InventoryBalance' },
                          transaction: { $ref: '#/components/schemas/InventoryTransaction' },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { description: 'SKU, barcode, or combination conflict' },
        },
      },
      delete: {
        tags: ['Products'], summary: 'Soft delete product variant', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:products:delete.',
        parameters: [{ name: 'productId', in: 'path', required: true, description: 'Product ObjectId', schema: { type: 'string' } }, { $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Product variant soft deleted' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/suppliers': {
      get: {
        tags: ['Suppliers'], summary: 'List suppliers', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:suppliers:read.',
        parameters: [
          { name: 'page', in: 'query', required: false, schema: { type: 'integer', example: 1 } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', example: 20 } },
          { name: 'search', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['ACTIVE', 'INACTIVE'] } },
        ],
        responses: { 200: { description: 'Suppliers returned' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
      post: {
        tags: ['Suppliers'], summary: 'Create supplier', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:suppliers:create.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name'],
                properties: {
                  name: { type: 'string', example: 'ABC Trading' },
                  code: { type: 'string', example: 'ABC-TRADING' },
                  companyName: { type: 'string', example: 'ABC Trading LLC' },
                  email: { type: 'string', example: 'procurement@abc.ae' },
                  phone: { type: 'string', example: '+971500000001' },
                  taxNumber: { type: 'string', example: 'TRN-123456789' },
                  contactPerson: { type: 'object', properties: { name: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string' } } },
                  address: { type: 'object', properties: { street: { type: 'string' }, city: { type: 'string' }, state: { type: 'string' }, country: { type: 'string' }, postalCode: { type: 'string' } } },
                  paymentTerms: { type: 'string', example: 'NET 30' },
                  notes: { type: 'string' },
                  status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'], example: 'ACTIVE' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Supplier created' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 409: { description: 'Supplier code conflict' } },
      },
    },
    '/api/suppliers/{id}': {
      get: {
        tags: ['Suppliers'], summary: 'Get supplier', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:suppliers:read.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Supplier returned' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
      put: {
        tags: ['Suppliers'], summary: 'Update supplier', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:suppliers:update.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  code: { type: 'string' },
                  companyName: { type: 'string' },
                  email: { type: 'string' },
                  phone: { type: 'string' },
                  taxNumber: { type: 'string' },
                  contactPerson: { type: 'object', additionalProperties: true },
                  address: { type: 'object', additionalProperties: true },
                  paymentTerms: { type: 'string' },
                  notes: { type: 'string' },
                  status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'] },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Supplier updated' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' }, 409: { description: 'Supplier code conflict' } },
      },
      delete: {
        tags: ['Suppliers'], summary: 'Deactivate supplier', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:suppliers:delete.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Supplier deactivated' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/purchases/orders': {
      get: {
        tags: ['Purchasing'], summary: 'List purchase orders', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:purchases:read.',
        parameters: [
          { name: 'page', in: 'query', required: false, schema: { type: 'integer', example: 1 } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', example: 20 } },
          { name: 'search', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['DRAFT', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'] } },
          { name: 'supplier', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'warehouse', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'dateFrom', in: 'query', required: false, schema: { type: 'string', format: 'date-time' } },
          { name: 'dateTo', in: 'query', required: false, schema: { type: 'string', format: 'date-time' } },
        ],
        responses: { 200: { description: 'Purchase orders returned' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
      post: {
        tags: ['Purchasing'], summary: 'Create purchase order', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:purchases:create. Creating a purchase order does not increase inventory.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['supplier', 'warehouse', 'items'],
                properties: {
                  supplier: { type: 'string', example: '66f1a2b3c4d5e6f7890123aa' },
                  warehouse: { type: 'string', example: '66f1a2b3c4d5e6f789012350' },
                  expectedDeliveryDate: { type: 'string', format: 'date-time' },
                  items: {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['variant', 'quantity', 'unitCost'],
                      properties: {
                        variant: { type: 'string' },
                        quantity: { type: 'number', example: 100 },
                        unitCost: { type: 'number', example: 80 },
                        discountAmount: { type: 'number', example: 0 },
                        taxAmount: { type: 'number', example: 0 },
                        notes: { type: 'string' },
                      },
                    },
                  },
                  discountAmount: { type: 'number', example: 0 },
                  taxAmount: { type: 'number', example: 0 },
                  shippingAmount: { type: 'number', example: 0 },
                  notes: { type: 'string', example: 'October stock purchase' },
                  status: { type: 'string', enum: ['DRAFT', 'ORDERED'], example: 'ORDERED' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Purchase order created' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
    },
    '/api/purchases/orders/{id}': {
      get: {
        tags: ['Purchasing'], summary: 'Get purchase order', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:purchases:read.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Purchase order returned with items and receiving history' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
      put: {
        tags: ['Purchasing'], summary: 'Update purchase order', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:purchases:update. Only DRAFT/ORDERED purchase orders can be modified.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { supplier: { type: 'string' }, warehouse: { type: 'string' }, expectedDeliveryDate: { type: 'string', format: 'date-time' }, discountAmount: { type: 'number' }, taxAmount: { type: 'number' }, shippingAmount: { type: 'number' }, notes: { type: 'string' }, items: { type: 'array', items: { type: 'object', properties: { _id: { type: 'string' }, quantity: { type: 'number' }, unitCost: { type: 'number' }, discountAmount: { type: 'number' }, taxAmount: { type: 'number' }, notes: { type: 'string' } } } } } } } } },
        responses: { 200: { description: 'Purchase order updated' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/purchases/orders/{id}/order': {
      post: {
        tags: ['Purchasing'], summary: 'Place purchase order', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:purchases:approve. Moves PO to ORDERED.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Purchase order placed' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/purchases/orders/{id}/cancel': {
      post: {
        tags: ['Purchasing'], summary: 'Cancel purchase order', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:purchases:cancel. Fully received POs cannot be cancelled.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Purchase order cancelled' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/purchases/goods-receipts': {
      get: {
        tags: ['Purchasing'], summary: 'List goods receipts', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:purchases:read.',
        parameters: [
          { name: 'page', in: 'query', required: false, schema: { type: 'integer', example: 1 } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', example: 20 } },
          { name: 'purchaseOrder', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'supplier', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'warehouse', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['DRAFT', 'POSTED', 'CANCELLED'] } },
          { name: 'dateFrom', in: 'query', required: false, schema: { type: 'string', format: 'date-time' } },
          { name: 'dateTo', in: 'query', required: false, schema: { type: 'string', format: 'date-time' } },
        ],
        responses: { 200: { description: 'Goods receipts returned' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
      post: {
        tags: ['Purchasing'], summary: 'Create goods receipt draft', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:purchases:create. Creates draft receipt only; inventory changes happen on post.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['purchaseOrder', 'items'],
                properties: {
                  purchaseOrder: { type: 'string' },
                  receivedAt: { type: 'string', format: 'date-time' },
                  items: {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['purchaseOrderItem', 'receivedQuantity'],
                      properties: {
                        purchaseOrderItem: { type: 'string' },
                        receivedQuantity: { type: 'number', example: 70 },
                        unitCost: { type: 'number', example: 80 },
                        notes: { type: 'string' },
                      },
                    },
                  },
                  notes: { type: 'string', example: 'Supplier delivered 70 units' },
                  idempotencyKey: { type: 'string', example: 'po-10025-gr-1' },
                  metadata: { type: 'object', additionalProperties: true },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Goods receipt draft created' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 409: { description: 'Duplicate receipt/idempotency conflict' } },
      },
    },
    '/api/purchases/goods-receipts/{id}': {
      get: {
        tags: ['Purchasing'], summary: 'Get goods receipt', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:purchases:read.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Goods receipt returned with items' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/purchases/goods-receipts/{id}/post': {
      post: {
        tags: ['Purchasing'], summary: 'Post goods receipt', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:purchases:receive. Atomically updates PO received quantities, InventoryBalance, and InventoryTransaction (PURCHASE).',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Goods receipt posted and inventory updated' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/purchases/goods-receipts/{id}/cancel': {
      post: {
        tags: ['Purchasing'], summary: 'Cancel goods receipt', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:purchases:cancel. Posted receipts cannot be cancelled.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Goods receipt cancelled' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/dashboard': {
      get: {
        tags: ['Inventory'], summary: 'Get inventory dashboard', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:read. Returns aggregate stock metrics, the ten lowest stock records, and eight recent transactions.',
        responses: {
          200: {
            description: 'Inventory dashboard returned',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    metrics: { type: 'object', properties: { stockRecords: { type: 'integer' }, trackedVariants: { type: 'integer' }, warehouses: { type: 'integer' }, totalOnHand: { type: 'number' }, totalReserved: { type: 'number' }, totalAvailable: { type: 'number' }, lowStockCount: { type: 'integer' }, outOfStockCount: { type: 'integer' } } },
                    lowStockItems: { type: 'array', items: { $ref: '#/components/schemas/InventoryBalance' } },
                    recentTransactions: { type: 'array', items: { $ref: '#/components/schemas/InventoryTransaction' } },
                  },
                },
              },
            },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/inventory/balances': {
      get: {
        tags: ['Inventory'], summary: 'List inventory balances', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:read.',
        parameters: [{ name: 'variant', in: 'query', required: false, schema: { type: 'string' } }, { name: 'warehouse', in: 'query', required: false, schema: { type: 'string' } }],
        responses: { 200: { description: 'Inventory balances returned', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer' }, balances: { type: 'array', items: { $ref: '#/components/schemas/InventoryBalance' } } } } } } }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
    },
    '/api/inventory/balances/{id}': {
      get: {
        tags: ['Inventory'], summary: 'Get inventory balance', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:read.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Inventory balance returned', content: { 'application/json': { schema: { type: 'object', properties: { balance: { $ref: '#/components/schemas/InventoryBalance' } } } } } }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
      patch: {
        tags: ['Inventory'], summary: 'Update inventory thresholds', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:update. Updates only the stock-planning thresholds; physical quantity changes must use inventory transactions, adjustments, counts, or transfers.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', minProperties: 1, additionalProperties: false, properties: { reorderLevel: { type: 'number', minimum: 0 }, lowStockThreshold: { type: 'number', minimum: 0 }, safetyStock: { type: 'number', minimum: 0 } } } } } },
        responses: { 200: { description: 'Inventory thresholds updated' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },

    '/api/inventory/transactions': {
      get: {
        tags: ['Inventory'], summary: 'List inventory transactions', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:read.',
        parameters: [{ name: 'variant', in: 'query', required: false, schema: { type: 'string' } }, { name: 'warehouse', in: 'query', required: false, schema: { type: 'string' } }, { name: 'type', in: 'query', required: false, schema: { type: 'string', enum: ['OPENING_BALANCE', 'PURCHASE_RECEIPT', 'PURCHASE', 'SALE', 'SALES_RETURN', 'PURCHASE_RETURN', 'RETURN', 'ADJUSTMENT', 'TRANSFER_IN', 'TRANSFER_OUT', 'DAMAGE', 'LOSS', 'FOUND', 'RESERVATION', 'RELEASE_RESERVATION', 'COUNT_ADJUSTMENT'] } }],
        responses: { 200: { description: 'Inventory transactions returned', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer' }, transactions: { type: 'array', items: { $ref: '#/components/schemas/InventoryTransaction' } } } } } } }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
      post: {
        tags: ['Inventory'], summary: 'Record inventory transaction', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:adjust. Records an authorized stock movement and updates its balance.',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['variant', 'warehouse', 'type', 'quantity'], properties: { variant: { type: 'string' }, warehouse: { type: 'string' }, type: { type: 'string', enum: ['OPENING_BALANCE', 'PURCHASE_RECEIPT', 'PURCHASE', 'SALE', 'SALES_RETURN', 'PURCHASE_RETURN', 'RETURN', 'ADJUSTMENT', 'TRANSFER_IN', 'TRANSFER_OUT', 'DAMAGE', 'LOSS', 'FOUND', 'RESERVATION', 'RELEASE_RESERVATION', 'COUNT_ADJUSTMENT'] }, quantity: { type: 'number' }, unitCost: { type: 'number' }, reason: { type: 'string' }, referenceType: { type: 'string' }, referenceId: { type: 'string' }, notes: { type: 'string' }, metadata: { type: 'object', additionalProperties: true } } } } } },
        responses: { 201: { description: 'Inventory transaction created' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
    },
    '/api/inventory/transactions/{id}': {
      get: {
        tags: ['Inventory'], summary: 'Get inventory transaction', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:read.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Inventory transaction returned', content: { 'application/json': { schema: { type: 'object', properties: { transaction: { $ref: '#/components/schemas/InventoryTransaction' } } } } } }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/warehouses/{warehouseId}/summary': {
      get: {
        tags: ['Inventory'], summary: 'Get warehouse inventory summary', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:read.',
        parameters: [{ name: 'warehouseId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Warehouse inventory summary returned' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/reservations': {
      get: {
        tags: ['Inventory Reservations'], summary: 'List stock reservations', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:read.',
        parameters: [{ name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['ACTIVE', 'RELEASED', 'FULFILLED', 'CANCELLED'] } }, { name: 'warehouse', in: 'query', required: false, schema: { type: 'string' } }, { name: 'variant', in: 'query', required: false, schema: { type: 'string' } }, { name: 'referenceType', in: 'query', required: false, schema: { type: 'string', enum: ['SALES_ORDER', 'POS_ORDER', 'DELIVERY'] } }],
        responses: { 200: { description: 'Stock reservations returned', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer' }, reservations: { type: 'array', items: { $ref: '#/components/schemas/StockReservation' } } } } } } }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
      post: {
        tags: ['Inventory Reservations'], summary: 'Create stock reservation', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:reserve. Reserves stock without reducing physical inventory quantity.',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['variant', 'warehouse', 'quantity', 'referenceType'], properties: { variant: { type: 'string', example: '65f1a2b3c4d5e6f789012348' }, warehouse: { type: 'string', example: '65f1a2b3c4d5e6f789012350' }, quantity: { type: 'number', example: 12 }, referenceType: { type: 'string', enum: ['SALES_ORDER', 'POS_ORDER', 'DELIVERY'], example: 'SALES_ORDER' }, referenceId: { type: 'string', example: '65f1a2b3c4d5e6f789012356' }, notes: { type: 'string', example: 'Order #1042' }, metadata: { type: 'object', additionalProperties: true } } } } } },
        responses: { 201: { description: 'Stock reservation created', content: { 'application/json': { schema: { type: 'object', properties: { success: { type: 'boolean', example: true }, message: { type: 'string', example: 'Stock reserved successfully' }, data: { type: 'object', additionalProperties: true } } } } } }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
    },
    '/api/inventory/reservations/{id}': {
      get: {
        tags: ['Inventory Reservations'], summary: 'Get stock reservation', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:read.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Stock reservation returned', content: { 'application/json': { schema: { type: 'object', properties: { reservation: { $ref: '#/components/schemas/StockReservation' } } } } } }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/reservations/{id}/release': {
      post: {
        tags: ['Inventory Reservations'], summary: 'Release a reservation', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:update.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        requestBody: { required: false, content: { 'application/json': { schema: { type: 'object', properties: { quantity: { type: 'number', example: 6 }, notes: { type: 'string', example: 'Customer cancelled part of the order' } } } } } },
        responses: { 200: { description: 'Reservation released' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/reservations/{id}/fulfill': {
      post: {
        tags: ['Inventory Reservations'], summary: 'Fulfill reservation', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:update. This reduces physical stock when the reserved inventory is delivered or sold.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        requestBody: { required: false, content: { 'application/json': { schema: { type: 'object', properties: { quantity: { type: 'number', example: 8 }, notes: { type: 'string', example: 'Shipment dispatched' } } } } } },
        responses: { 200: { description: 'Reservation fulfilled' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/reservations/{id}/cancel': {
      post: {
        tags: ['Inventory Reservations'], summary: 'Cancel reservation', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:update.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Reservation cancelled' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/transfers': {
      get: {
        tags: ['Inventory Transfers'], summary: 'List stock transfers', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:read.',
        parameters: [{ name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['DRAFT', 'PENDING', 'IN_TRANSIT', 'COMPLETED', 'CANCELLED'] } }, { name: 'fromWarehouse', in: 'query', required: false, schema: { type: 'string' } }, { name: 'toWarehouse', in: 'query', required: false, schema: { type: 'string' } }],
        responses: { 200: { description: 'Stock transfers returned', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer' }, transfers: { type: 'array', items: { $ref: '#/components/schemas/StockTransfer' } } } } } } }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
      post: {
        tags: ['Inventory Transfers'], summary: 'Create stock transfer', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:transfer. Transfers stock atomically between warehouses and writes transfer-in and transfer-out ledger entries.',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['fromWarehouse', 'toWarehouse', 'items'], properties: { fromWarehouse: { type: 'string', example: '65f1a2b3c4d5e6f789012350' }, toWarehouse: { type: 'string', example: '65f1a2b3c4d5e6f789012359' }, items: { type: 'array', items: { $ref: '#/components/schemas/StockTransferItem' } }, notes: { type: 'string', example: 'Inter-warehouse replenishment' }, metadata: { type: 'object', additionalProperties: true } } } } } },
        responses: { 201: { description: 'Stock transfer created' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
    },
    '/api/inventory/transfers/{id}': {
      get: {
        tags: ['Inventory Transfers'], summary: 'Get stock transfer', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:read.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Stock transfer returned', content: { 'application/json': { schema: { type: 'object', properties: { transfer: { $ref: '#/components/schemas/StockTransfer' } } } } } }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
      put: {
        tags: ['Inventory Transfers'], summary: 'Update stock transfer', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:update.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { status: { type: 'string', enum: ['DRAFT', 'PENDING', 'IN_TRANSIT', 'COMPLETED', 'CANCELLED'] }, notes: { type: 'string' }, metadata: { type: 'object', additionalProperties: true } } } } } },
        responses: { 200: { description: 'Stock transfer updated' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/transfers/{id}/approve': {
      post: {
        tags: ['Inventory Transfers'], summary: 'Approve stock transfer', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:approve.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Transfer approved' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/transfers/{id}/complete': {
      post: {
        tags: ['Inventory Transfers'], summary: 'Complete stock transfer', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:update.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Transfer completed' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/transfers/{id}/cancel': {
      post: {
        tags: ['Inventory Transfers'], summary: 'Cancel stock transfer', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:update.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Transfer cancelled' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/adjustments': {
      get: {
        tags: ['Inventory Adjustments'], summary: 'List stock adjustments', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:read.',
        parameters: [{ name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['DRAFT', 'PENDING', 'APPROVED', 'POSTED', 'CANCELLED'] } }, { name: 'warehouse', in: 'query', required: false, schema: { type: 'string' } }],
        responses: { 200: { description: 'Stock adjustments returned', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer' }, adjustments: { type: 'array', items: { $ref: '#/components/schemas/StockAdjustment' } } } } } } }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
      post: {
        tags: ['Inventory Adjustments'], summary: 'Create stock adjustment', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:adjust. Creates a draft adjustment before posting to inventory.',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['adjustmentNumber', 'warehouse', 'items'], properties: { adjustmentNumber: { type: 'string', example: 'ADJ-1001' }, warehouse: { type: 'string', example: '65f1a2b3c4d5e6f789012350' }, items: { type: 'array', items: { $ref: '#/components/schemas/StockAdjustmentItem' } }, reason: { type: 'string', example: 'Inventory correction' }, notes: { type: 'string', example: 'Counts verified' } } } } } },
        responses: { 201: { description: 'Stock adjustment created' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
    },
    '/api/inventory/adjustments/{id}': {
      get: {
        tags: ['Inventory Adjustments'], summary: 'Get stock adjustment', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:read.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Stock adjustment returned', content: { 'application/json': { schema: { type: 'object', properties: { adjustment: { $ref: '#/components/schemas/StockAdjustment' } } } } } }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
      put: {
        tags: ['Inventory Adjustments'], summary: 'Update stock adjustment', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:update.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { warehouse: { type: 'string' }, reason: { type: 'string' }, notes: { type: 'string' }, items: { type: 'array', items: { $ref: '#/components/schemas/StockAdjustmentItem' } } } } } } },
        responses: { 200: { description: 'Stock adjustment updated' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/adjustments/{id}/approve': {
      post: {
        tags: ['Inventory Adjustments'], summary: 'Approve stock adjustment', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:approve.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Adjustment approved' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/adjustments/{id}/post': {
      post: {
        tags: ['Inventory Adjustments'], summary: 'Post stock adjustment', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:post. Posts the approval into the inventory ledger and updates balances.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Adjustment posted' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/adjustments/{id}/cancel': {
      post: {
        tags: ['Inventory Adjustments'], summary: 'Cancel stock adjustment', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:update.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Adjustment cancelled' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/counts': {
      get: {
        tags: ['Inventory Counts'], summary: 'List stock counts', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:read.',
        parameters: [{ name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['DRAFT', 'IN_PROGRESS', 'COMPLETED', 'APPROVED', 'POSTED', 'CANCELLED'] } }, { name: 'warehouse', in: 'query', required: false, schema: { type: 'string' } }, { name: 'type', in: 'query', required: false, schema: { type: 'string', enum: ['FULL', 'PARTIAL', 'CYCLE'] } }],
        responses: { 200: { description: 'Stock counts returned', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer' }, counts: { type: 'array', items: { $ref: '#/components/schemas/StockCount' } } } } } } }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
      post: {
        tags: ['Inventory Counts'], summary: 'Create stock count', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:count. Records a count draft before approval and posting.',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['countNumber', 'warehouse', 'items'], properties: { countNumber: { type: 'string', example: 'COUNT-2001' }, warehouse: { type: 'string', example: '65f1a2b3c4d5e6f789012350' }, items: { type: 'array', items: { $ref: '#/components/schemas/StockCountItem' } }, type: { type: 'string', enum: ['FULL', 'PARTIAL', 'CYCLE'], example: 'CYCLE' }, notes: { type: 'string', example: 'Aisle B check' } } } } } },
        responses: { 201: { description: 'Stock count created' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
    },
    '/api/inventory/counts/{id}': {
      get: {
        tags: ['Inventory Counts'], summary: 'Get stock count', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:read.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Stock count returned', content: { 'application/json': { schema: { type: 'object', properties: { count: { $ref: '#/components/schemas/StockCount' } } } } } }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/counts/{id}/start': {
      post: {
        tags: ['Inventory Counts'], summary: 'Start stock count', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:count.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Count started' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/counts/{id}/complete': {
      post: {
        tags: ['Inventory Counts'], summary: 'Complete stock count', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:count.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Count completed' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/counts/{id}/approve': {
      post: {
        tags: ['Inventory Counts'], summary: 'Approve stock count', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:approve.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Count approved' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/counts/{id}/post': {
      post: {
        tags: ['Inventory Counts'], summary: 'Post stock count', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:post. Posts the count adjustment to the balance and transaction ledger.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Count posted' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/inventory/counts/{id}/cancel': {
      post: {
        tags: ['Inventory Counts'], summary: 'Cancel stock count', security: [{ bearerAuth: [] }],
        description: 'Requires app_management:inventory:update.',
        parameters: [{ $ref: '#/components/parameters/id' }],
        responses: { 200: { description: 'Count cancelled' }, 400: { $ref: '#/components/responses/BadRequest' }, 401: { $ref: '#/components/responses/Unauthorized' }, 403: { $ref: '#/components/responses/Forbidden' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
  },
};

openapiSpecification.components.parameters = {
  id: { name: 'id', in: 'path', required: true, description: 'MongoDB ObjectId', schema: { type: 'string', example: '65f1a2b3c4d5e6f789012345' } },
};

module.exports = openapiSpecification;