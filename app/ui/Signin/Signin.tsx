"use client";

import * as React from "react";
import Alert from "@mui/material/Alert";
import Avatar from "@mui/material/Avatar";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Container from "@mui/material/Container";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import GitHubIcon from "@mui/icons-material/GitHub";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";
import { DEFAULT_RETURN_TO } from "../../lib/auth/return-to";
import {
  hasErrors,
  validateSignIn,
  validateSignUp,
  type FieldErrors,
  type SignInValues,
  type SignUpValues,
} from "./signinUtils";

export interface SigninProps {
  /** Page to go back to after authenticating; handlers receive it. */
  returnTo?: string;
  /** Where "Continue with GitHub" goes. The button is disabled without it. */
  githubHref?: string;
  /** Resolve with an error message to show, or undefined on success. */
  onSignIn?: (
    values: SignInValues,
    returnTo: string,
  ) => Promise<string | undefined>;
  onSignUp?: (
    values: SignUpValues,
    returnTo: string,
  ) => Promise<string | undefined>;
  initialError?: string;
}

const GENERIC_ERROR = "Something went wrong. Please try again.";

function PasswordField({
  id,
  label,
  value,
  onChange,
  error,
  autoComplete,
}: Readonly<{
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  autoComplete: string;
}>) {
  const [visible, setVisible] = React.useState(false);
  return (
    <TextField
      id={id}
      label={label}
      type={visible ? "text" : "password"}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      error={Boolean(error)}
      helperText={error}
      autoComplete={autoComplete}
      fullWidth
      slotProps={{
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <IconButton
                edge="end"
                aria-label={visible ? "Hide password" : "Show password"}
                onClick={() => setVisible((current) => !current)}
              >
                {visible ? <VisibilityOff /> : <Visibility />}
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  );
}

function GitHubButton({
  href,
  label,
}: Readonly<{ href?: string; label: string }>) {
  return (
    <Button
      variant="outlined"
      color="inherit"
      fullWidth
      size="large"
      startIcon={<GitHubIcon />}
      component="a"
      href={href}
      disabled={!href}
    >
      {label}
    </Button>
  );
}

export default function Signin({
  returnTo = DEFAULT_RETURN_TO,
  githubHref,
  onSignIn,
  onSignUp,
  initialError,
}: Readonly<SigninProps>) {
  const [signIn, setSignIn] = React.useState<SignInValues>({
    email: "",
    password: "",
  });
  const [signInErrors, setSignInErrors] = React.useState<
    FieldErrors<SignInValues>
  >({});
  const [signInError, setSignInError] = React.useState(initialError);

  const [signUpOpen, setSignUpOpen] = React.useState(false);
  const [signUp, setSignUp] = React.useState<SignUpValues>({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [signUpErrors, setSignUpErrors] = React.useState<
    FieldErrors<SignUpValues>
  >({});
  const [signUpError, setSignUpError] = React.useState<string>();

  const [submitting, setSubmitting] = React.useState<"signIn" | "signUp">();

  const submit = async (
    kind: "signIn" | "signUp",
    run: () => Promise<string | undefined> | undefined,
    showError: (message: string | undefined) => void,
  ) => {
    showError(undefined);
    setSubmitting(kind);
    try {
      showError(await run());
    } catch {
      showError(GENERIC_ERROR);
    } finally {
      setSubmitting(undefined);
    }
  };

  const handleSignIn = (event: React.FormEvent) => {
    event.preventDefault();
    const found = validateSignIn(signIn);
    setSignInErrors(found);
    if (hasErrors(found)) return;
    submit("signIn", () => onSignIn?.(signIn, returnTo), setSignInError);
  };

  const handleSignUp = (event: React.FormEvent) => {
    event.preventDefault();
    const found = validateSignUp(signUp);
    setSignUpErrors(found);
    if (hasErrors(found)) return;
    submit("signUp", () => onSignUp?.(signUp, returnTo), setSignUpError);
  };

  const closeSignUp = () => {
    setSignUpOpen(false);
    setSignUpErrors({});
    setSignUpError(undefined);
  };

  return (
    <Container maxWidth="xs" sx={{ py: { xs: 4, md: 10 } }}>
      <Card variant="outlined">
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Stack
            spacing={3}
            component="form"
            noValidate
            onSubmit={handleSignIn}
          >
            <Stack spacing={1} sx={{ alignItems: "center" }}>
              <Avatar sx={{ bgcolor: "primary.main" }}>
                <LockOutlinedIcon />
              </Avatar>
              <Typography variant="h5" component="h1" sx={{ fontWeight: 700 }}>
                Sign in
              </Typography>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                Welcome back. Sign in to pick up where you left off.
              </Typography>
            </Stack>

            {signInError && <Alert severity="error">{signInError}</Alert>}

            <TextField
              id="signin-email"
              label="Email"
              type="email"
              value={signIn.email}
              onChange={(event) =>
                setSignIn((current) => ({
                  ...current,
                  email: event.target.value,
                }))
              }
              error={Boolean(signInErrors.email)}
              helperText={signInErrors.email}
              autoComplete="username"
              autoFocus
              fullWidth
            />
            <PasswordField
              id="signin-password"
              label="Password"
              value={signIn.password}
              onChange={(password) =>
                setSignIn((current) => ({ ...current, password }))
              }
              error={signInErrors.password}
              autoComplete="current-password"
            />

            <Button
              type="submit"
              variant="contained"
              size="large"
              fullWidth
              disabled={submitting === "signIn"}
            >
              {submitting === "signIn" ? "Signing in…" : "Sign in"}
            </Button>

            <Divider>or</Divider>

            <GitHubButton href={githubHref} label="Continue with GitHub" />

            <Typography
              variant="body2"
              sx={{ textAlign: "center", color: "text.secondary" }}
            >
              New here?{" "}
              <Button size="small" onClick={() => setSignUpOpen(true)}>
                Create an account
              </Button>
            </Typography>
          </Stack>
        </CardContent>
      </Card>

      <Dialog
        open={signUpOpen}
        onClose={closeSignUp}
        fullWidth
        maxWidth="xs"
        aria-labelledby="signup-title"
      >
        <DialogTitle id="signup-title">Create your account</DialogTitle>
        <DialogContent>
          <Stack
            spacing={2.5}
            component="form"
            noValidate
            onSubmit={handleSignUp}
            sx={{ pt: 1 }}
          >
            {signUpError && <Alert severity="error">{signUpError}</Alert>}

            <TextField
              id="signup-name"
              label="Full name"
              value={signUp.name}
              onChange={(event) =>
                setSignUp((current) => ({
                  ...current,
                  name: event.target.value,
                }))
              }
              error={Boolean(signUpErrors.name)}
              helperText={signUpErrors.name}
              autoComplete="name"
              autoFocus
              fullWidth
            />
            <TextField
              id="signup-email"
              label="Email"
              type="email"
              value={signUp.email}
              onChange={(event) =>
                setSignUp((current) => ({
                  ...current,
                  email: event.target.value,
                }))
              }
              error={Boolean(signUpErrors.email)}
              helperText={signUpErrors.email}
              autoComplete="email"
              fullWidth
            />
            <PasswordField
              id="signup-password"
              label="Password"
              value={signUp.password}
              onChange={(password) =>
                setSignUp((current) => ({ ...current, password }))
              }
              error={signUpErrors.password}
              autoComplete="new-password"
            />
            <PasswordField
              id="signup-confirm-password"
              label="Confirm password"
              value={signUp.confirmPassword}
              onChange={(confirmPassword) =>
                setSignUp((current) => ({ ...current, confirmPassword }))
              }
              error={signUpErrors.confirmPassword}
              autoComplete="new-password"
            />

            <Button
              type="submit"
              variant="contained"
              size="large"
              fullWidth
              disabled={submitting === "signUp"}
            >
              {submitting === "signUp" ? "Creating account…" : "Create account"}
            </Button>

            <Divider>or</Divider>

            <GitHubButton href={githubHref} label="Sign up with GitHub" />

            <Typography
              variant="body2"
              sx={{ textAlign: "center", color: "text.secondary" }}
            >
              Already have an account?{" "}
              <Button size="small" onClick={closeSignUp}>
                Sign in
              </Button>
            </Typography>
          </Stack>
        </DialogContent>
      </Dialog>
    </Container>
  );
}
