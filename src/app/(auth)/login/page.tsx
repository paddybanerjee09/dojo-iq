import { AuthScreen } from "@/features/auth/auth-screen";

export const metadata = { title: "Log In | Dojo IQ" };

export default function LoginPage() {
  return <AuthScreen mode="login" />;
}
