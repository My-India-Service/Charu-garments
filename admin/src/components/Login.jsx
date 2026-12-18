import http from "../api/http";
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { assets } from "../assets/assets";
import { Spinner } from "./Loader";

const Login = ({ setToken }) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmitHandler = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await http.post(`/api/user/admin`, {
        email,
        password,
      });

      if (response.data.success) {
        setToken(response.data.token);
        navigate("/", { replace: true });
        toast.success("Admin logged in");
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      console.log(error);
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center w-full bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-100 bg-white px-8 py-7 shadow-lg transition duration-200 hover:-translate-y-0.5 hover:shadow-xl">
        <img
          src={assets.logo}
          alt="Charu Garments"
          className="w-24 h-24 object-contain mx-auto mb-3"
        />
        <h1 className="text-2xl font-bold mb-4 text-center">Charu Garments Admin</h1>

        <form onSubmit={onSubmitHandler}>
          <div className="mb-3 min-w-72">
            <p className="text-sm font-medium text-gray-700 mb-2">
              Email Address
            </p>

            <input
              type="email"
              placeholder="your@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-900/5"
              required
            />
          </div>

          <div className="mb-3 min-w-72">
            <p className="text-sm font-medium text-gray-700 mb-2">Password</p>

            <input
              type="password"
              placeholder="Enter Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-900/5"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary mt-2 w-full rounded-xl py-2.5"
          >
            {loading && <Spinner className="h-4 w-4 border-white/30 border-t-white" />}
            {loading ? "Signing in…" : "Login"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Login;
