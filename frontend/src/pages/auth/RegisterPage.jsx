import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, UserPlus } from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  PasswordInput,
} from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../hooks/useToast';
import { validateRegisterForm } from '../../utils/authValidation';
import { parseApiError } from '../../utils/errorUtils';

export function RegisterPage() {
  useDocumentTitle('Create Account');

  const navigate = useNavigate();
  const { register } = useAuth();
  const { notify } = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const clearFieldError = (field) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
    if (errorMessage) setErrorMessage('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    setFieldErrors({});

    const validationErrors = validateRegisterForm({
      name,
      email,
      password,
      confirmPassword,
    });
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      const trimmedEmail = email.trim();
      await register({
        name: name.trim(),
        email: trimmedEmail,
        password,
      });

      notify({
        variant: 'success',
        title: 'Account created',
        description: 'You can now sign in with your credentials.',
      });
      navigate('/login', {
        replace: true,
        state: { registeredEmail: trimmedEmail },
      });
    } catch (error) {
      const parsed = parseApiError(error, 'Registration failed. Please try again.');
      setErrorMessage(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="shadow-sm">
      <CardHeader className="space-y-1.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
            <UserPlus className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div>
            <CardTitle className="text-lg">Create an account</CardTitle>
            <CardDescription>
              Register to browse products, manage your cart, and track orders.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {errorMessage && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            label="Full name"
            type="text"
            name="name"
            autoComplete="name"
            placeholder="Alex Johnson"
            value={name}
            disabled={submitting}
            onChange={(e) => {
              setName(e.target.value);
              clearFieldError('name');
            }}
            error={fieldErrors.name}
            required
          />
          <Input
            label="Email address"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="alex@company.com"
            value={email}
            disabled={submitting}
            onChange={(e) => {
              setEmail(e.target.value);
              clearFieldError('email');
            }}
            error={fieldErrors.email}
            required
          />
          <PasswordInput
            label="Password"
            name="password"
            autoComplete="new-password"
            placeholder="Minimum 6 characters"
            hint="Use at least 6 characters for your account password."
            value={password}
            disabled={submitting}
            onChange={(e) => {
              setPassword(e.target.value);
              clearFieldError('password');
            }}
            error={fieldErrors.password}
            required
          />
          <PasswordInput
            label="Confirm password"
            name="confirmPassword"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            value={confirmPassword}
            disabled={submitting}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              clearFieldError('confirmPassword');
            }}
            error={fieldErrors.confirmPassword}
            required
          />
          <Button type="submit" className="w-full" loading={submitting}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Creating account...' : 'Create account'}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-500">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-blue-600 hover:text-blue-700">
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
