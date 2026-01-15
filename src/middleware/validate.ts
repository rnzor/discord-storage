import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { AppError } from '../utils/AppError';

export interface ValidationSchema {
  params?: Joi.ObjectSchema<any>;
  query?: Joi.ObjectSchema<any>;
  body?: Joi.ObjectSchema<any>;
}

export function validate(schema: ValidationSchema) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const reqAny = req as any;
    const requestId = reqAny.id || 'unknown';

    const errors: string[] = [];

    if (schema.params) {
      const { error } = schema.params.validate(req.params, {
        abortEarly: false,
        stripUnknown: true,
        convert: true,
      });
      if (error) {
        errors.push(...error.details.map(d => `params.${d.path.join('.')}: ${d.message}`));
      }
    }

    if (schema.query) {
      const { error } = schema.query.validate(req.query, {
        abortEarly: false,
        stripUnknown: true,
        convert: true,
      });
      if (error) {
        errors.push(...error.details.map(d => `query.${d.path.join('.')}: ${d.message}`));
      }
    }

    if (schema.body) {
      const { error } = schema.body.validate(req.body, {
        abortEarly: false,
        stripUnknown: true,
        convert: true,
      });
      if (error) {
        errors.push(...error.details.map(d => `body.${d.path.join('.')}: ${d.message}`));
      }
    }

    if (errors.length > 0) {
      console.warn(`[Validation:${requestId}] Failed: ${errors.join(', ')}`);
      next(new AppError(`Validation error: ${errors.join(', ')}`, 400, 'VALIDATION_ERROR'));
      return;
    }

    console.log(`[Validation:${requestId}] Passed`);
    next();
  };
}

// Common validation schemas
export const schemas = {
  // UUID parameter validation
  uuid: Joi.string().uuid({ version: 'uuidv4' }).required(),

  // Token parameter (16-128 hex chars)
  token: Joi.string().hex().length(32).required(),

  // Pagination query
  pagination: Joi.object({
    skip: Joi.string().pattern(/^\d+$/).default('0'),
    limit: Joi.string().pattern(/^\d+$/).default('50'),
    sort: Joi.string().valid('created_at', '-created_at', 'uploaded_at', '-uploaded_at', 'size', '-size').default('-created_at'),
  }),

  // Share body validation
  share: Joi.object({
    expiresIn: Joi.number().integer().min(0).max(365).optional(),
    maxDownloads: Joi.number().integer().min(0).max(100000).optional(),
  }),
};
