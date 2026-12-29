// Validates required complaint fields.
// Returns translation keys (instead of raw English strings) so error messages
// automatically switch between English and Telugu.

export const MAX_DESCRIPTION_LENGTH = 1000;

export function validateComplaintForm(values) {
  const errors = {};

  const location = values.location.trim();
  const category = values.category.trim();
  const description = values.description.trim();

  if (!location) {
    errors.location = 'locationRequired';
  } else if (location.length < 3) {
    errors.location = 'locationTooShort';
  }

  if (!category) {
    errors.category = 'categoryRequired';
  }

  if (!description) {
    errors.description = 'descriptionRequired';
  } else if (description.length < 10) {
    errors.description = 'descriptionTooShort';
  }

  return errors;
}

export function hasValidationErrors(errors) {
  return Object.keys(errors).length > 0;
}
