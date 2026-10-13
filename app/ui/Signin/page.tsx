import * as React from "react";
import { getGithubConfig, githubStartUrl } from "../../lib/auth/github";
import { safeReturnTo } from "../../lib/auth/return-to";
import SigninContainer from "./SigninContainer";
import { signinErrorMessage } from "./signinUtils";

// Runtime data (searchParams) has to be read behind a Suspense boundary.
async function SigninWithReturnTo({
  searchParams,
}: Readonly<Pick<PageProps<"/ui/Signin">, "searchParams">>) {
  const { returnTo, error } = await searchParams;
  const target = safeReturnTo(returnTo);
  return (
    <SigninContainer
      returnTo={target}
      githubHref={getGithubConfig() ? githubStartUrl(target) : undefined}
      initialError={signinErrorMessage(error)}
    />
  );
}

export default function SigninPage(props: PageProps<"/ui/Signin">) {
  return (
    <React.Suspense fallback={<SigninContainer />}>
      <SigninWithReturnTo searchParams={props.searchParams} />
    </React.Suspense>
  );
}
