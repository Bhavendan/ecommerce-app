/**
 * Validates customer cart quantity input on the frontend before calling the API.
 * Rejects empty values, decimals, non-positive values, and quantities above available stock.
 */
export function validatePositiveIntegerQuantity(rawValue, { maxStock } = {}) {
  const normalized = String(rawValue ?? '').trim();
  if (!normalized) {
    return {
      valid: false,
      value: null,
      error: 'Please enter a quantity.',
    };
  }

  if (!/^-?\d+$/.test(normalized)) {
    return {
      valid: false,
      value: null,
      error: 'Quantity must be a whole number.',
    };
  }

  const parsed = Number.parseInt(normalized, 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return {
      valid: false,
      value: null,
      error: 'Quantity must be at least 1.',
    };
  }

  if (typeof maxStock === 'number' && Number.isFinite(maxStock)) {
    if (maxStock <= 0) {
      return {
        valid: false,
        value: null,
        error: 'This product is currently out of stock.',
      };
    }
    if (parsed > maxStock) {
      return {
        valid: false,
        value: null,
        error: `Only ${maxStock} unit${maxStock === 1 ? '' : 's'} available in stock.`,
      };
    }
  }

  return {
    valid: true,
    value: parsed,
    error: '',
  };
}

/**
 * Validates exact non-negative whole-number quantities (0 removes the item).
 */
export function validateNonNegativeIntegerQuantity(rawValue) {
  const normalized = String(rawValue ?? '').trim();
  if (!normalized) {
    return {
      valid: false,
      value: null,
      error: 'Please enter a quantity.',
    };
  }

  if (!/^-?\d+$/.test(normalized)) {
    return {
      valid: false,
      value: null,
      error: 'Quantity must be a whole number.',
    };
  }

  const parsed = Number.parseInt(normalized, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    return {
      valid: false,
      value: null,
      error: 'Quantity cannot be negative.',
    };
  }

  return {
    valid: true,
    value: parsed,
    error: '',
  };
}
