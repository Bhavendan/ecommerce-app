export function parseApiError(error, fallbackMessage = 'Request failed. Please try again.') {
  if (!error) {
    return { message: fallbackMessage, fieldErrors: {}, status: null };
  }

  const status = error.response?.status ?? null;
  const data = error.response?.data;

  if (typeof data === 'string' && data.trim()) {
    return { message: data.trim(), fieldErrors: {}, status };
  }

  if (data && typeof data === 'object' && !Array.isArray(data)) {
    if (typeof data.message === 'string' && data.message.trim()) {
      return { message: data.message.trim(), fieldErrors: {}, status };
    }

    // Spring MethodArgumentNotValidException returns Map<String, String>
    const entries = Object.entries(data).filter(
      ([, value]) => typeof value === 'string' && value.trim()
    );
    if (entries.length > 0) {
      return {
        message: 'Please review the highlighted validation errors.',
        fieldErrors: Object.fromEntries(entries),
        status,
      };
    }
  }

  if (status === 401) {
    return { message: 'Authentication required. Please sign in again.', fieldErrors: {}, status };
  }
  if (status === 403) {
    return { message: 'You do not have permission to perform this action.', fieldErrors: {}, status };
  }
  if (!error.response) {
    return {
      message: 'Unable to reach the server. Verify the backend service is running.',
      fieldErrors: {},
      status: null,
    };
  }

  return { message: fallbackMessage, fieldErrors: {}, status };
}
