// Validates required complaint fields.
// Returns translation keys (instead of raw English strings) so error messages
// automatically switch between English and Telugu.

import { CATEGORIES } from '../data/categories.js';

export const MAX_DESCRIPTION_LENGTH = 1000;

const VALID_CATEGORY_IDS = new Set(CATEGORIES.map((item) => item.id));

export function validateComplaintForm(values = {}) {
  const errors = {};

  const location = String(values.location || '').trim();
  const category = String(values.category || '').trim();
  const description = String(values.description || '').trim();

  if (!location) {
    errors.location = 'locationRequired';
  } else if (location.length < 3) {
    errors.location = 'locationTooShort';
  }

  if (!category || !VALID_CATEGORY_IDS.has(category)) {
    errors.category = 'categoryRequired';
  }

  if (!description) {
    errors.description = 'descriptionRequired';
  } else if (description.length < 10) {
    errors.description = 'descriptionTooShort';
  } else if (description.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = 'descriptionTooLong';
  }

  return errors;
}

export function hasValidationErrors(errors) {
  return Object.values(errors).some(Boolean);
}
