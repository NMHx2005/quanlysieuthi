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
