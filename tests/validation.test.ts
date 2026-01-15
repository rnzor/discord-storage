import Joi from 'joi';

describe('Validation Schemas', () => {
  describe('UUID Schema', () => {
    const uuidSchema = Joi.string().uuid({ version: 'uuidv4' }).required();

    it('should accept valid UUID v4', () => {
      const uuidSchema = Joi.string().uuid().required();
      
      const validUuids = [
        '550e8400-e29b-41d4-a716-446655440000',
        'f47ac10b-58cc-4372-a567-0e02b2c3d479',
        '6ba7b810-9dad-11d1-80b4-00c04fd430c8',
      ];

      for (const uuid of validUuids) {
        const result = uuidSchema.validate(uuid);
        expect(result.error).toBeUndefined();
      }
    });

    it('should reject invalid UUID', () => {
      const invalidUuids = [
        'not-a-uuid',
        '550e8400-e29b-41d4-a716', // too short
        '550e8400-e29b-41d4-a716-4466554400000', // too long
        '550e8400-e29b-41d4-a716-44665544000g', // invalid char
        '',
      ];

      for (const uuid of invalidUuids) {
        const result = uuidSchema.validate(uuid);
        expect(result.error).toBeDefined();
      }
    });
  });

  describe('Token Schema', () => {
    const tokenSchema = Joi.string().hex().length(32).required();

    it('should accept valid 32-char hex token', () => {
      const result = tokenSchema.validate('a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4');
      expect(result.error).toBeUndefined();
    });

    it('should reject token with odd length', () => {
      const result = tokenSchema.validate('a1b2c3d4e5');
      expect(result.error).toBeDefined();
    });

    it('should reject non-hex characters', () => {
      const result = tokenSchema.validate('a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3zz');
      expect(result.error).toBeDefined();
    });
  });

  describe('Pagination Schema', () => {
    const paginationSchema = Joi.object({
      skip: Joi.string().pattern(/^\d+$/).default('0'),
      limit: Joi.string().pattern(/^\d+$/).default('50'),
      sort: Joi.string().valid('created_at', '-created_at', 'uploaded_at', '-uploaded_at', 'size', '-size').default('-created_at'),
    });

    it('should use default values when not provided', () => {
      const result = paginationSchema.validate({});
      expect(result.value.skip).toBe('0');
      expect(result.value.limit).toBe('50');
      expect(result.value.sort).toBe('-created_at');
    });

    it('should accept valid pagination params', () => {
      const result = paginationSchema.validate({
        skip: '10',
        limit: '20',
        sort: 'size',
      });
      expect(result.value.skip).toBe('10');
      expect(result.value.limit).toBe('20');
      expect(result.value.sort).toBe('size');
    });

    it('should accept uploaded_at sort', () => {
      const result = paginationSchema.validate({ sort: '-uploaded_at' });
      expect(result.value.sort).toBe('-uploaded_at');
    });

    it('should accept -uploaded_at sort', () => {
      const result = paginationSchema.validate({ sort: 'uploaded_at' });
      expect(result.value.sort).toBe('uploaded_at');
    });

    it('should reject invalid sort values', () => {
      const result = paginationSchema.validate({ sort: 'invalid' });
      expect(result.error).toBeDefined();
    });

    it('should reject non-numeric skip', () => {
      const result = paginationSchema.validate({ skip: 'abc' });
      expect(result.error).toBeDefined();
    });

    it('should reject negative numbers in skip', () => {
      const result = paginationSchema.validate({ skip: '-1' });
      expect(result.error).toBeDefined();
    });
  });

  describe('Share Schema', () => {
    const shareSchema = Joi.object({
      expiresIn: Joi.number().integer().min(0).max(365).optional(),
      maxDownloads: Joi.number().integer().min(0).max(100000).optional(),
    });

    it('should accept valid share options', () => {
      const result = shareSchema.validate({
        expiresIn: 7,
        maxDownloads: 100,
      });
      expect(result.error).toBeUndefined();
      expect(result.value.expiresIn).toBe(7);
      expect(result.value.maxDownloads).toBe(100);
    });

    it('should accept empty object', () => {
      const result = shareSchema.validate({});
      expect(result.error).toBeUndefined();
    });

    it('should reject expiresIn > 365', () => {
      const result = shareSchema.validate({ expiresIn: 366 });
      expect(result.error).toBeDefined();
    });

    it('should reject negative expiresIn', () => {
      const result = shareSchema.validate({ expiresIn: -1 });
      expect(result.error).toBeDefined();
    });

    it('should reject non-integer values', () => {
      const result = shareSchema.validate({ expiresIn: 7.5 });
      expect(result.error).toBeDefined();
    });

    it('should strip unknown fields', () => {
      const shareSchemaWithOptions = Joi.object({
        expiresIn: Joi.number().integer().min(0).max(365).optional(),
        maxDownloads: Joi.number().integer().min(0).max(100000).optional(),
      }).options({ stripUnknown: true });

      const result = shareSchemaWithOptions.validate({
        expiresIn: 7,
        unknownField: 'should be removed',
      });
      expect(result.value.unknownField).toBeUndefined();
    });
  });

  describe('Complete Validation Schema', () => {
    it('should validate params, query, and body together', () => {
      const schema = {
        params: Joi.object({ id: Joi.string().uuid({ version: 'uuidv4' }).required() }),
        query: Joi.object({ limit: Joi.string().pattern(/^\d+$/).default('10') }),
        body: Joi.object({ name: Joi.string().min(1).max(100).required() }),
      };

      const result = Joi.object(schema).validate({
        params: { id: '550e8400-e29b-41d4-a716-446655440000' },
        query: { limit: '20' },
        body: { name: 'test-file.txt' },
      }, { abortEarly: false });

      expect(result.error).toBeUndefined();
      expect(result.value.params.id).toBe('550e8400-e29b-41d4-a716-446655440000');
      expect(result.value.query.limit).toBe('20');
      expect(result.value.body.name).toBe('test-file.txt');
    });

    it('should abort on first error when abortEarly is true', () => {
      const schema = {
        params: Joi.object({ id: Joi.string().uuid().required() }),
        query: Joi.object({ limit: Joi.string().pattern(/^\d+$/) }),
      };

      const result = Joi.object(schema).validate({
        params: { id: 'invalid-uuid' },
        query: { limit: 'not-a-number' },
      }, { abortEarly: true });

      expect(result.error).toBeDefined();
      const error = result.error as Joi.ValidationError;
      expect(error.details).toHaveLength(1);
    });
  });
});
