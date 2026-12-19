import React, { useContext, useEffect, useState } from "react";
import http from "../api/http";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { ShopContext } from "../context/ShopContext";
import { Spinner } from "../components/Loader";
import AuthShell from "../components/AuthShell";
import AuthField from "../components/AuthField";
import { ArrowRight, Gift, Lock, Mail, User } from "lucide-react";

const Login = () => {
  const { token, setToken, backendUrl } = useContext(ShopContext);
  const navigate = useNavigate();

  const [currentState, setCurrentState] = useState("Login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState(
    () => localStorage.getItem("referralCode") || "",
  );
  const [loading, setLoading] = useState(false);
  const [signupBonus, setSignupBonus] = useState({ referrer: 0, friend: 0 });

  const isLogin = currentState === "Login";

  const onSubmitHandler = async (event) => {
    event.preventDefault();
    try {
      setLoading(true);
      if (currentState === "Sign Up") {
        const response = await http.post("/api/user/register", {
          name,
          email,
          password,
          referralCode,
        });
        if (response.data.success) {
          localStorage.setItem("token", response.data.token);
          setToken(response.data.token);
          localStorage.removeItem("referralCode");
          const friendBonus = Number(response.data.signupBonus?.friend) || 0;
          toast.success(
            friendBonus > 0
              ? `Account created. ₹${friendBonus} added to your wallet`
              : "Account created successfully",
          );
          navigate("/");
        } else {
          toast.error(response.data.message);
        }
      } else {
        const response = await http.post("/api/user/login", {
          email,
          password,
        });
        if (response.data.success) {
          localStorage.setItem("token", response.data.token);
          setToken(response.data.token);
          toast.success("Login successful");
          navigate("/");
        } else {
          toast.error(response.data.message);
        }
      }
    } catch (error) {
      console.log(error);
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      navigate("/");
    }
  }, [token]);

  useEffect(() => {
    http
      .get("/api/referral/settings")
      .then((response) => {
        if (!response.data.success) return;
        setSignupBonus({
          referrer: Number(response.data.settings.signupReferrerAmount) || 0,
          friend: Number(response.data.settings.signupFriendAmount) || 0,
        });
      })
      .catch(() => {});
  }, [backendUrl]);

  return (
    <AuthShell
      eyebrow={isLogin ? "Welcome back" : "Join the store"}
      title={isLogin ? "Sign in" : "Create account"}
      subtitle={
        isLogin
          ? "Enter your details to continue shopping, track orders, and manage your profile."
          : "Create an account to save your details, follow orders, and collect wallet rewards."
      }
      footer={
        <p className="text-center text-sm text-[#8A8178]">
          {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
          <button
            type="button"
            onClick={() => setCurrentState(isLogin ? "Sign Up" : "Login")}
            className="font-semibold text-[#1C1917] underline-offset-4 transition hover:text-[#7A3030] hover:underline"
          >
            {isLogin ? "Create one" : "Sign in"}
          </button>
        </p>
      }
    >
      <div className="mb-6 grid grid-cols-2 rounded-2xl bg-[#EDE7DF] p-1">
        {["Login", "Sign Up"].map((state) => (
          <button
            key={state}
            type="button"
            onClick={() => setCurrentState(state)}
            className={`rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
              currentState === state
                ? "bg-white text-[#1C1917] shadow-sm"
                : "text-[#8A8178] hover:text-[#1C1917]"
            }`}
          >
            {state === "Login" ? "Sign in" : "Sign up"}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmitHandler} className="space-y-4">
        {!isLogin && (
          <AuthField
            id="name"
            label="Full name"
            icon={User}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            required
          />
        )}

        <AuthField
          id="email"
          label="Email"
          icon={Mail}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />

        <AuthField
          id="password"
          label="Password"
          icon={Lock}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={isLogin ? "current-password" : "new-password"}
          required
        />

        {!isLogin && (
          <>
            <AuthField
              id="referral"
              label="Referral code (optional)"
              icon={Gift}
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
              uppercase
            />
            {(signupBonus.friend > 0 || signupBonus.referrer > 0) && (
              <p className="rounded-2xl border border-[#E6DFD6] bg-white px-4 py-3 text-xs leading-relaxed text-[#8A8178]">
                You get ₹{signupBonus.friend} in your wallet. The person who invited you gets ₹
                {signupBonus.referrer}.
              </p>
            )}
          </>
        )}

        {isLogin && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => navigate("/forgot-password")}
              className="text-sm text-[#8A8178] transition hover:text-[#7A3030]"
            >
              Forgot password?
            </button>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="group mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1C1917] px-8 py-4 text-xs font-semibold uppercase tracking-[0.16em] text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-black hover:shadow-lg active:translate-y-0 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
        >
          {loading && <Spinner className="h-4 w-4 border-white/30 border-t-white" />}
          {loading ? "Please wait..." : isLogin ? "Sign in" : "Create account"}
          {!loading && (
            <ArrowRight
              size={16}
              strokeWidth={2}
              className="transition-transform duration-200 group-hover:translate-x-0.5"
            />
          )}
        </button>
      </form>
    </AuthShell>
  );
};

export default Login;
