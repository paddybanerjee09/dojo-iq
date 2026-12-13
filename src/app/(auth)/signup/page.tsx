import { AuthScreen } from "@/features/auth/auth-screen";

export const metadata = { title: "Create Account | Dojo IQ" };

export default function SignupPage() {
  return <AuthScreen mode="signup" />;
}
