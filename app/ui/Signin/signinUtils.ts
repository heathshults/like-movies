export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const NAME_MAX_LENGTH = 100;

export interface SignInValues {
  email: string;
  password: string;
}

export interface SignUpValues {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

// Deliberately loose: the server decides what is deliverable. This only catches typos.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmail(email: string): string | undefined {
  if (!email.trim()) return "Enter your email address.";
  return EMAIL_PATTERN.test(email.trim())
    ? undefined
    : "Enter a valid email address.";
}

export function validateSignIn(
  values: SignInValues,
): FieldErrors<SignInValues> {
  const errors: FieldErrors<SignInValues> = {};
  const email = validateEmail(values.email);
  if (email) errors.email = email;
  if (!values.password) errors.password = "Enter your password.";
  return errors;
}

export function validateSignUp(
  values: SignUpValues,
): FieldErrors<SignUpValues> {
  const errors: FieldErrors<SignUpValues> = {};
  const name = values.name.trim();
  if (!name) errors.name = "Enter your name.";
  else if (name.length > NAME_MAX_LENGTH) {
    errors.name = `Use ${NAME_MAX_LENGTH} characters or fewer.`;
  }

  const email = validateEmail(values.email);
  if (email) errors.email = email;

  if (values.password.length < PASSWORD_MIN_LENGTH) {
    errors.password = `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  } else if (values.password.length > PASSWORD_MAX_LENGTH) {
    errors.password = `Use ${PASSWORD_MAX_LENGTH} characters or fewer.`;
  }

  if (values.confirmPassword !== values.password) {
    errors.confirmPassword = "Passwords do not match.";
  }
  return errors;
}

export const hasErrors = (errors: object) => Object.keys(errors).length > 0;

const SIGNIN_ERRORS = {
  github_unavailable: "GitHub sign-in isn't set up yet.",
  github_denied: "GitHub sign-in was cancelled.",
  github_failed: "GitHub sign-in didn't work. Please try again.",
  github_email_in_use:
    "An account with your GitHub email already exists. Sign in with your password instead.",
} as const;

export type SigninErrorCode = keyof typeof SIGNIN_ERRORS;

/** Where the GitHub routes send someone whose sign-in didn't work. */
export const signinErrorUrl = (code: SigninErrorCode) =>
  `/signin?error=${code}`;

/** The message for an `?error=` code from the URL; unknown codes show nothing. */
export function signinErrorMessage(
  code: string | string[] | undefined,
): string | undefined {
  const value = Array.isArray(code) ? code[0] : code;
  return value && Object.hasOwn(SIGNIN_ERRORS, value)
    ? SIGNIN_ERRORS[value as SigninErrorCode]
    : undefined;
}
