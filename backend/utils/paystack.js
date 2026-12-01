
import axios from "axios";

export const paystack = axios.create({
  baseURL: "https://api.paystack.co",
  headers: {
    "Content-Type": "application/json"
  }
});

paystack.interceptors.request.use(config => {
  const secret = process.env.PAYSTACK_SECRET;

  if (!secret) {
    throw new Error("PAYSTACK_SECRET is not configured");
  }

  config.headers.Authorization = `Bearer ${secret}`;

  return config;
});
