import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, LogIn, ShieldCheck } from 'lucide-react';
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
import { validateLoginForm } from '../../utils/authValidation';
import { parseApiError } from '../../utils/errorUtils';

export function LoginPage() {
  useDocumentTitle('Sign In');

  const navigate = useNavigate();
  const location = useLocation();
  const { login, sessionMessage, clearSessionMessage } = useAuth();
  const { notify } = useToast();

  const registeredEmail =
    typeof location.state?.registeredEmail === 'string'
      ? location.state.registeredEmail
      : '';

  const [email, setEmail] = useState(() => registeredEmail);
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const fromState = location.state?.from;
  const fromPath = fromState?.pathname || '';
  const fromTarget = fromState ? `${fromPath}${fromState.search || ''}` : '';

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    setFieldErrors({});
    clearSessionMessage();

    const validationErrors = validateLoginForm({ email, password });
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      const result = await login({ email: email.trim(), password });
      notify({
        variant: 'success',
        title: 'Signed in',
        description: `Authenticated as ${result.user.email}`,
      });

      if (result.roleVerified && result.role === 'ADMIN') {
        const target =
          fromPath && fromPath.startsWith('/admin')
            ? fromTarget
            : '/admin/dashboard';
        navigate(target, { replace: true });
      } else {
        const target =
          fromPath && !fromPath.startsWith('/admin')
            ? fromTarget
            : '/products';
        navigate(target, { replace: true });
      }
    } catch (error) {
      const parsed = parseApiError(error, 'Invalid email or password.');
      setErrorMessage(
        error?.response ? parsed.message : error?.message || parsed.message
      );
      if (parsed.fieldErrors && Object.keys(parsed.fieldErrors).length > 0) {
        setFieldErrors(parsed.fieldErrors);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activeAlert = errorMessage || sessionMessage;

  return (
    <Card className="shadow-sm">
      <CardHeader className="space-y-1.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
            <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div>
            <CardTitle className="text-lg">Sign in to your account</CardTitle>
            <CardDescription>
              Enter your email and password to access your storefront or workspace.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {registeredEmail && !activeAlert && (
          <div
            role="status"
            className="mb-4 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
              aria-hidden="true"
            />
            <span>
              Account created for <strong>{registeredEmail}</strong>. Sign in to
              continue.
            </span>
          </div>
        )}

        {activeAlert && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <span>{activeAlert}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            label="Email address"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="name@company.com"
            value={email}
            disabled={submitting}
            error={fieldErrors.email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) {
                setFieldErrors((prev) => ({ ...prev, email: '' }));
              }
              if (errorMessage) setErrorMessage('');
              if (sessionMessage) clearSessionMessage();
            }}
            required
          />
          <PasswordInput
            label="Password"
            name="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            disabled={submitting}
            error={fieldErrors.password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) {
                setFieldErrors((prev) => ({ ...prev, password: '' }));
              }
              if (errorMessage) setErrorMessage('');
              if (sessionMessage) clearSessionMessage();
            }}
            required
          />
          <Button type="submit" className="w-full" loading={submitting}>
            <LogIn className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-500">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-medium text-blue-600 hover:text-blue-700">
            Create an account
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
