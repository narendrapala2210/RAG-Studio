import { describe, expect, it } from 'vitest';
import { AppError, ConflictError, NotFoundError, UnauthorizedError, ValidationError } from '../../src/core/errors';

describe('Unit: Core Application Errors', () => {
  it('should initialize AppError with correct status codes and operational flag', () => {
    const error = new AppError('Server error', 500);
    expect(error.message).toBe('Server error');
    expect(error.statusCode).toBe(500);
    expect(error.isOperational).toBe(true);
    expect(error).toBeInstanceOf(Error);
  });

  it('should create specialized HTTP errors with default codes', () => {
    const notFound = new NotFoundError('Item missing');
    expect(notFound.statusCode).toBe(404);

    const unauthorized = new UnauthorizedError();
    expect(unauthorized.statusCode).toBe(401);

    const conflict = new ConflictError('Duplicate key');
    expect(conflict.statusCode).toBe(409);

    const validation = new ValidationError('Bad input', { field: 'email' });
    expect(validation.statusCode).toBe(400);
    expect(validation.details).toEqual({ field: 'email' });
  });
});
