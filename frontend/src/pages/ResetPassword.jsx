import { useContext, useState } from "react";
import http from "../api/http";
import { toast } from "react-hot-toast";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ShopContext } from "../context/ShopContext";
import AuthShell from "../components/AuthShell";
import AuthField from "../components/AuthField";
import { Lock } from "lucide-react";

const ResetPassword = () => {
  const { backendUrl } = useContext(ShopContext);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event) => {
    event.preventDefault();
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    if (password !== confirm) {
      toast.error("Passwords do not match");
      return;
    }
    try {
      setLoading(true);
      const response = await http.post("/api/user/reset-password", {
        token,
        password,
      });
      if (response.data.success) {
        toast.success(response.data.message);
        navigate("/login");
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
      title="New password"
      subtitle="Choose a password with at least 8 characters."
    >
      {!token ? (
        <div className="rounded-2xl border border-[#E6DFD6] bg-white px-5 py-6 text-center">
          <p className="text-sm text-[#8A8178]">This reset link is missing or invalid.</p>
          <Link
            to="/forgot-password"
            className="mt-5 inline-block text-sm font-semibold text-[#1C1917] underline-offset-4 transition hover:text-[#7A3030] hover:underline"
          >
            Request a new link
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <AuthField
            id="new-password"
            label="New password"
            icon={Lock}
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            required
          />
          <AuthField
            id="confirm-password"
            label="Confirm password"
            icon={Lock}
            type="password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            autoComplete="new-password"
            required
          />
          <button
            type="submit"
            disabled={loading}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1C1917] px-8 py-4 text-xs font-semibold uppercase tracking-[0.16em] text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-black hover:shadow-lg active:translate-y-0 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {loading ? "Please wait..." : "Update password"}
          </button>
        </form>
      )}
    </AuthShell>
  );
};

export default ResetPassword;
