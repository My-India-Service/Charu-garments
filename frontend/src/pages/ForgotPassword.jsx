import { useContext, useState } from "react";
import http from "../api/http";
import { toast } from "react-hot-toast";
import { Link } from "react-router-dom";
import { ShopContext } from "../context/ShopContext";
import AuthShell from "../components/AuthShell";
import AuthField from "../components/AuthField";
import { Mail } from "lucide-react";

const ForgotPassword = () => {
  const { backendUrl } = useContext(ShopContext);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const onSubmit = async (event) => {
    event.preventDefault();
    try {
      setLoading(true);
      const response = await http.post("/api/user/forgot-password", {
        email,
      });
      if (response.data.success) {
        setSent(true);
        toast.success(response.data.message);
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Account recovery"
      title="Forgot password"
      subtitle={
        sent
          ? "Check your inbox for a reset link. It expires in 30 minutes."
          : "Enter the email on your account and we will send a reset link."
      }
      footer={
        !sent ? (
          <p className="text-center text-sm text-[#8A8178]">
            Remembered it?{" "}
            <Link
              to="/login"
              className="font-semibold text-[#1C1917] underline-offset-4 transition hover:text-[#7A3030] hover:underline"
            >
              Sign in
            </Link>
          </p>
        ) : null
      }
    >
      {sent ? (
        <Link
          to="/login"
          className="flex w-full items-center justify-center rounded-2xl bg-[#1C1917] px-8 py-4 text-xs font-semibold uppercase tracking-[0.16em] text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-black hover:shadow-lg"
        >
          Back to login
        </Link>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5">
          <AuthField
            id="reset-email"
            label="Email"
            icon={Mail}
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
          />
          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1C1917] px-8 py-4 text-xs font-semibold uppercase tracking-[0.16em] text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-black hover:shadow-lg active:translate-y-0 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {loading && (
              <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
            )}
            {loading ? "Please wait..." : "Send reset link"}
          </button>
        </form>
      )}
    </AuthShell>
  );
};

export default ForgotPassword;
