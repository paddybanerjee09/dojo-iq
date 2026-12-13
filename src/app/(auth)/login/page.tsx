import { AuthScreen } from "@/features/auth/auth-screen";

export const metadata = { title: "Log In | Dojo IQ" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  return <AuthScreen mode="login" callbackFailed={(await searchParams).error === "callback"} />;
}
