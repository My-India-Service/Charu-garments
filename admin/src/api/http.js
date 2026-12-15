import axios from "axios";
import { API_BASE_URL } from "../config/api";

/** Shared axios client — paths should start with `/api/...`. */
const http = axios.create({
  baseURL: API_BASE_URL,
});

export default http;
