import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { AppError } from '../utils/AppError';

export const validate = (schema: Joi.ObjectSchema) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const { error } = schema.validate(req.params, { abortEarly: true });
    if (error) {
      const messages = error.details.map(d => d.message).join(', ');
      next(new AppError(`Validation error: ${messages}`, 400, 'VALIDATION_ERROR'));
      return;
    }
    next();
  };
};

export const validateQuery = (schema: Joi.ObjectSchema) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const { error } = schema.validate(req.query, { abortEarly: true });
    if (error) {
      const messages = error.details.map(d => d.message).join(', ');
      next(new AppError(`Validation error: ${messages}`, 400, 'VALIDATION_ERROR'));
      return;
    }
    next();
  };
};

export const validateBody = (schema: Joi.ObjectSchema) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const { error } = schema.validate(req.body, { abortEarly: true });
    if (error) {
      const messages = error.details.map(d => d.message).join(', ');
      next(new AppError(`Validation error: ${messages}`, 400, 'VALIDATION_ERROR'));
      return;
    }
    next();
  };
};
