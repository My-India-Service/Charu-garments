import axios from "axios";
import { API_BASE_URL } from "../config/api";

/** Shared axios client — paths should start with `/api/...`. */
const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

http.interceptors.response.use((response) => {
  const message = String(response?.data?.message || "");
  const url = String(response?.config?.url || "");
  const isLogin = url.includes("/api/user/admin");

  if (
    !isLogin &&
    response?.data?.success === false &&
    /not authorized/i.test(message)
  ) {
    localStorage.removeItem("adminToken");
    window.location.reload();
  }

  return response;
});

export default http;
