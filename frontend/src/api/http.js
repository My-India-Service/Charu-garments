import axios from "axios";
import { API_BASE_URL } from "../config/api";
import { clearStoreAuth, isAuthFailureMessage } from "../utils/authToken";

/** Shared axios client — paths should start with `/api/...`. */
const http = axios.create({
  baseURL: API_BASE_URL,
});

http.interceptors.response.use(
  (response) => {
    const message = response?.data?.message;
    if (response?.data?.success === false && isAuthFailureMessage(message)) {
      clearStoreAuth();
    }
    return response;
  },
  (error) => {
    const status = error?.response?.status;
    const message = error?.response?.data?.message || error?.message;
    if (status === 401 || isAuthFailureMessage(message)) {
      clearStoreAuth();
    }
    return Promise.reject(error);
  },
);

export default http;
