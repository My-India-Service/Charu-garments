import React, { useState, useEffect, useContext } from "react";
import { ShopContext } from "../context/ShopContext";
import { useNavigate } from "react-router-dom";
import {
  User,
  Mail,
  Phone,
  MapPin,
  Lock,
  Eye,
  EyeOff,
  Check,
  LogOut,
  Package,
  ShieldCheck,
  ShoppingCart,
  Wallet,
} from "lucide-react";
import { toast } from "react-hot-toast";
import http from "../api/http";
import ReferralCard from "../components/ReferralCard";

const Field = ({
  label,
  icon: Icon,
  type = "text",
  value,
  onChange,
  placeholder,
  readOnly,
  hint,
}) => {
  const [show, setShow] = useState(false);
  const isPassword = type === "password";

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[10.5px] font-semibold tracking-[0.14em] uppercase text-[#8A8178]">
        {label}
      </label>
      <div className="group relative flex items-center">
        <Icon
          size={14}
          strokeWidth={1.75}
          className="absolute left-3.5 text-[#8A8178] pointer-events-none transition-colors duration-200 group-focus-within:text-[#1C1917]"
        />
        <input
          type={isPassword && show ? "text" : type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          readOnly={readOnly}
          className={`w-full pl-10 ${isPassword ? "pr-10" : "pr-4"} py-3 text-[13px] rounded-2xl border transition-all duration-200 outline-none font-normal
            ${
              readOnly
                ? "bg-[#F4F0EA] border-[#E6DFD6] text-[#8A8178] cursor-default select-none"
                : "bg-white border-[#E6DFD6] text-[#1C1917] hover:border-[#C9BFB3] focus:border-[#1C1917] focus:shadow-[0_0_0_4px_rgba(28,25,23,0.06)]"
            }`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute right-3 rounded-lg p-1 text-[#8A8178] transition-colors hover:bg-[#F4F0EA] hover:text-[#1C1917]"
          >
            {show ? (
              <EyeOff size={14} strokeWidth={1.75} />
            ) : (
              <Eye size={14} strokeWidth={1.75} />
            )}
          </button>
        )}
      </div>
      {hint && <p className="text-[11px] text-[#8A8178] pl-1">{hint}</p>}
    </div>
  );
};

const Profile = () => {
  const { token, setToken, setCartItems } = useContext(ShopContext);
  const navigate = useNavigate();

  const [accountEmail, setAccountEmail] = useState("");
  const [form, setForm] = useState({ name: "", phone: "", location: "" });
  const [passwords, setPasswords] = useState({
    current: "",
    next: "",
    confirm: "",
  });
  const [loading, setLoading] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }

    const fetchProfile = async () => {
      try {
        const res = await http.get(`/api/user/profile`, {
          headers: { token },
        });
        if (res.data.success) {
          const u = res.data.user;
          setAccountEmail(u.email);
          setForm({
            name: u.name || "",
            phone: u.phone || "",
            location: u.location || "",
          });
        } else {
          toast.error("Failed to load profile");
        }
      } catch {
        toast.error("Something went wrong");
      } finally {
        setFetching(false);
      }
    };

    fetchProfile();
  }, [token]);

  const setField = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));
  const setPass = (key) => (e) =>
    setPasswords((p) => ({ ...p, [key]: e.target.value }));

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      setSaveLoading(true);
      const res = await http.post(
        `/api/user/update-profile`,
        { name: form.name, phone: form.phone, location: form.location },
        { headers: { token } },
      );
      if (res.data.success) toast.success("Profile updated");
      else toast.error(res.data.message);
    } catch {
      toast.error("Something went wrong");
    } finally {
      setSaveLoading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!passwords.current || !passwords.next || !passwords.confirm) {
      toast.error("Please fill all password fields");
      return;
    }
    if (passwords.next.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    if (passwords.next !== passwords.confirm) {
      toast.error("Passwords don't match");
      return;
    }
    try {
      setLoading(true);
      const res = await http.post(
        `/api/user/change-password`,
        { currentPassword: passwords.current, newPassword: passwords.next },
        { headers: { token } },
      );
      if (res.data.success) {
        toast.success("Password changed");
        setPasswords({ current: "", next: "", confirm: "" });
      } else {
        toast.error(res.data.message);
      }
    } catch {
      toast.error("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    setToken("");
    setCartItems({});
    navigate("/login");
  };

  const initials = form.name
    ? form.name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "U";

  if (fetching) {
    return (
      <div className="pt-10 pb-16 flex items-center justify-center min-h-[300px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-6 h-6 border-2 border-[#E6DFD6] border-t-[#1C1917] rounded-full animate-spin" />
          <p className="text-[12px] text-[#8A8178] tracking-wide">
            Loading profile
          </p>
        </div>
      </div>
    );
  }

  const quickActions = [
    { label: "Orders", icon: Package, onClick: () => navigate("/orders") },
    { label: "Cart", icon: ShoppingCart, onClick: () => navigate("/cart") },
    { label: "Wallet", icon: Wallet, onClick: () => navigate("/wallet") },
  ];

  return (
    <div className="pt-8 pb-20">
      <div className="mx-auto flex max-w-5xl flex-col gap-6">
        <section className="relative overflow-hidden rounded-[28px] bg-[#1C1917] px-5 py-6 text-[#F4F0EA] shadow-[0_20px_50px_rgba(28,25,23,0.16)] sm:px-8 sm:py-8">
          <div className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-[#7A3030]/35 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-16 left-10 h-40 w-40 rounded-full bg-white/5 blur-2xl" />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-[72px] w-[72px] flex-shrink-0 items-center justify-center rounded-3xl bg-[#F4F0EA] text-[#1C1917] shadow-lg transition duration-200 hover:scale-105">
                <span className="text-lg font-semibold tracking-wider">{initials}</span>
              </div>
              <div className="min-w-0">
                <p className="text-[10.5px] tracking-[0.22em] uppercase text-[#C9BFB3] font-medium mb-1">
                  My account
                </p>
                <h1 className="prata-regular text-[1.7rem] leading-tight text-white truncate">
                  {form.name || "My Account"}
                </h1>
                <p className="mt-1 text-sm text-[#C9BFB3] truncate">{accountEmail}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {quickActions.map(({ label, icon: Icon, onClick }) => (
                <button
                  key={label}
                  onClick={onClick}
                  className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3.5 py-2 text-[12px] font-medium text-[#F4F0EA] transition-all duration-200 hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/10"
                >
                  <Icon size={13} strokeWidth={1.75} />
                  {label}
                </button>
              ))}
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 rounded-full border border-red-300/20 bg-red-500/10 px-3.5 py-2 text-[12px] font-medium text-red-200 transition-all duration-200 hover:-translate-y-0.5 hover:bg-red-500/20"
              >
                <LogOut size={13} strokeWidth={1.75} />
                Logout
              </button>
            </div>
          </div>
        </section>

        <ReferralCard />

        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-[28px] border border-[#E6DFD6] bg-[#FBF9F6] p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-7">
            <div className="mb-5 flex items-center gap-3">
              <span className="text-[10.5px] font-semibold tracking-[0.18em] uppercase text-[#8A8178]">
                Personal details
              </span>
              <div className="h-px flex-1 bg-[#E6DFD6]" />
            </div>
            <form onSubmit={handleSaveProfile} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field
                  label="Full Name"
                  icon={User}
                  value={form.name}
                  onChange={setField("name")}
                  placeholder="Your name"
                />
                <Field
                  label="Phone"
                  icon={Phone}
                  value={form.phone}
                  onChange={setField("phone")}
                  placeholder="+91 00000 00000"
                />
              </div>
              <Field
                label="Email"
                icon={Mail}
                value={accountEmail}
                readOnly
                hint="Registered email cannot be changed."
              />
              <Field
                label="Location"
                icon={MapPin}
                value={form.location}
                onChange={setField("location")}
                placeholder="City, State"
              />

              <div className="flex items-center justify-between pt-1">
                <button
                  type="submit"
                  disabled={saveLoading}
                  className={`flex items-center gap-2 text-[11.5px] tracking-[0.1em] font-semibold px-6 py-2.5 rounded-full uppercase transition-all duration-200
                    ${
                      saveLoading
                        ? "bg-[#EDE7DF] text-[#8A8178] cursor-not-allowed"
                        : "bg-[#1C1917] text-white hover:-translate-y-0.5 hover:bg-black hover:shadow-md active:translate-y-0 active:scale-[0.985]"
                    }`}
                >
                  <Check size={12} strokeWidth={2.5} />
                  {saveLoading ? "Saving…" : "Save Changes"}
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-[28px] border border-[#E6DFD6] bg-[#FBF9F6] p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-7">
            <div className="mb-5 flex items-center gap-3">
              <span className="text-[10.5px] font-semibold tracking-[0.18em] uppercase text-[#8A8178]">
                Security
              </span>
              <div className="h-px flex-1 bg-[#E6DFD6]" />
            </div>
            <form onSubmit={handleChangePassword} className="flex flex-col gap-4">
              <div className="flex items-start gap-3 rounded-2xl border border-[#E6DFD6] bg-white px-4 py-3">
                <ShieldCheck
                  size={14}
                  strokeWidth={1.75}
                  className="text-[#8A8178] mt-0.5 flex-shrink-0"
                />
                <p className="text-[12px] text-[#8A8178] leading-relaxed">
                  Choose a strong password with at least 8 characters. You'll be
                  asked to re-enter your current password to confirm.
                </p>
              </div>

              <Field
                label="Current Password"
                icon={Lock}
                type="password"
                value={passwords.current}
                onChange={setPass("current")}
                placeholder="••••••••"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field
                  label="New Password"
                  icon={Lock}
                  type="password"
                  value={passwords.next}
                  onChange={setPass("next")}
                  placeholder="••••••••"
                />
                <Field
                  label="Confirm Password"
                  icon={Lock}
                  type="password"
                  value={passwords.confirm}
                  onChange={setPass("confirm")}
                  placeholder="••••••••"
                />
              </div>

              {passwords.next.length > 0 && (
                <div className="flex items-center gap-2 pl-1">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className={`h-1 w-8 rounded-full transition-all duration-300 ${
                          passwords.next.length >= i * 3
                            ? passwords.next.length >= 12
                              ? "bg-emerald-400"
                              : passwords.next.length >= 8
                                ? "bg-amber-400"
                                : "bg-red-300"
                            : "bg-[#E6DFD6]"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] text-[#8A8178]">
                    {passwords.next.length < 8
                      ? "Too short"
                      : passwords.next.length < 12
                        ? "Fair"
                        : "Strong"}
                  </span>
                </div>
              )}

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={loading}
                  className={`flex items-center gap-2 text-[11.5px] tracking-[0.1em] font-semibold px-6 py-2.5 rounded-full uppercase transition-all duration-200
                    ${
                      loading
                        ? "bg-[#EDE7DF] text-[#8A8178] cursor-not-allowed"
                        : "bg-[#1C1917] text-white hover:-translate-y-0.5 hover:bg-black hover:shadow-md active:translate-y-0 active:scale-[0.985]"
                    }`}
                >
                  <Check size={12} strokeWidth={2.5} />
                  {loading ? "Updating…" : "Update Password"}
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
};

export default Profile;
