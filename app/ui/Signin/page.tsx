import * as React from "react";
import { safeReturnTo } from "../../lib/auth/return-to";
import Signin from "./Signin";

// Runtime data (searchParams) has to be read behind a Suspense boundary.
async function SigninWithReturnTo({
  searchParams,
}: Readonly<Pick<PageProps<"/ui/Signin">, "searchParams">>) {
  const { returnTo } = await searchParams;
  return <Signin returnTo={safeReturnTo(returnTo)} />;
}

export default function SigninPage(props: PageProps<"/ui/Signin">) {
  return (
    <React.Suspense fallback={<Signin />}>
      <SigninWithReturnTo searchParams={props.searchParams} />
    </React.Suspense>
  );
}
