const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates customer/admin login form fields prior to submitting to POST /api/public/login.
 */
export function validateLoginForm({ email, password }) {
  const errors = {};
  const trimmedEmail = String(email ?? '').trim();

  if (!trimmedEmail) {
    errors.email = 'Email address is required.';
  } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!password) {
    errors.password = 'Password is required.';
  }

  return errors;
}

/**
 * Validates registration form fields prior to submitting to POST /api/public/register.
 * Matches UserDto (@NotBlank name, @Email email) plus client-side password confirmation.
 */
export function validateRegisterForm({ name, email, password, confirmPassword }) {
  const errors = {};
  const trimmedName = String(name ?? '').trim();
  const trimmedEmail = String(email ?? '').trim();

  if (!trimmedName) {
    errors.name = 'Name required';
  }

  if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = 'Invalid email';
  }

  if (!password || password.length < 6) {
    errors.password = 'Password must be at least 6 characters';
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Please confirm your password';
  } else if (password !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match';
  }

  return errors;
}
