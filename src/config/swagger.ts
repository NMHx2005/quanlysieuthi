import path from 'path';
import swaggerJSDoc from 'swagger-jsdoc';

const options: swaggerJSDoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Supermarket Management API',
      version: '1.0.0',
      description:
        'RESTful API for supermarket operations. See PROJECT_SPEC.md.',
    },
    servers: [{ url: '/api/v1', description: 'API v1' }],
    tags: [
      { name: 'System', description: 'Health and utilities' },
      { name: 'Auth', description: 'Registration, login, tokens' },
      { name: 'Users', description: 'Profiles and admin user management' },
      { name: 'Brands', description: 'Product brands' },
      { name: 'Categories', description: 'Category tree and CRUD' },
      { name: 'Suppliers', description: 'Suppliers / vendors' },
      { name: 'Products', description: 'Catalog products (list price)' },
      { name: 'Locations', description: 'Stores / warehouses' },
      { name: 'Inventory', description: 'Stock levels and movements' },
      { name: 'Customers', description: 'Customer profiles and loyalty link' },
      { name: 'Loyalty', description: 'Points balance, ledger, redeem' },
      { name: 'MembershipTiers', description: 'Membership tier rules' },
      { name: 'Promotions', description: 'Discount rules (product/category)' },
      { name: 'Orders', description: 'Sales orders and checkout' },
      { name: 'Payments', description: 'PayOS transactions and reconciliation' },
      { name: 'AI', description: 'Customer advisor (LLM + catalog context)' },
      { name: 'Webhooks', description: 'PayOS payment notifications (signature-verified)' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT access token from POST /auth/login or /auth/register',
        },
      },
    },
  },
  apis: [path.join(__dirname, '../routes/**/*.{ts,js}')],
};

export const swaggerSpec = swaggerJSDoc(options);
