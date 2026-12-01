
import express from "express";
import { paystack } from "../utils/paystack.js";
import fs from "fs";

const router = express.Router();

const walletsFile = "./wallets.json";
const paymentsFile = "./payments.json";

function readFile(file, fallback) {
  if (!fs.existsSync(file)) {
    return fallback;
  }

  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeFile(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

/* INITIALIZE PAYMENT */

router.post("/initialize", async (req, res) => {
  try {
    const { phone, email, amount } = req.body;

    const depositAmount = Number(amount);

    if (
      !phone ||
      !email ||
      !Number.isFinite(depositAmount) ||
      depositAmount <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid phone, email and amount are required"
      });
    }

    const paymentResponse = await paystack.post(
      "/transaction/initialize",
      {
        email,
        amount: Math.round(depositAmount * 100),
        currency: "KES",
        metadata: {
          phone: String(phone)
        }
      }
    );

    const transaction = paymentResponse.data.data;

    const payments = readFile(paymentsFile, []);

    payments.push({
      phone: String(phone),
      email,
      amount: depositAmount,
      reference: transaction.reference,
      status: "pending"
    });

    writeFile(paymentsFile, payments);

    return res.json({
      success: true,
      authorization_url: transaction.authorization_url,
      reference: transaction.reference
    });

  } catch (error) {
    console.error(
      "Paystack initialization error:",
      error.response?.data || error.message
    );

    return res.status(500).json({
      success: false,
      message: "Payment initialization failed"
    });
  }
});

/* VERIFY PAYMENT */

router.get("/verify/:reference", async (req, res) => {
  try {
    const reference = req.params.reference;

    const payments = readFile(paymentsFile, []);

    const payment = payments.find(
      item => item.reference === reference
    );

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment reference not found"
      });
    }

    if (payment.status === "success") {
      return res.json({
        success: true,
        amount: payment.amount,
        message: "Payment already credited"
      });
    }

    const verification = await paystack.get(
      `/transaction/verify/${encodeURIComponent(reference)}`
    );

    const transaction = verification.data.data;

    if (transaction.status !== "success") {
      return res.json({
        success: false,
        message: "Payment is not successful"
      });
    }

    const verifiedAmount = transaction.amount / 100;

    if (verifiedAmount !== Number(payment.amount)) {
      return res.status(400).json({
        success: false,
        message: "Payment amount mismatch"
      });
    }

    if (transaction.currency !== "KES") {
      return res.status(400).json({
        success: false,
        message: "Payment currency mismatch"
      });
    }

    const wallets = readFile(walletsFile, {});
    const phone = payment.phone;

    wallets[phone] = Number(wallets[phone] || 0) + verifiedAmount;

    writeFile(walletsFile, wallets);

    payment.status = "success";
    payment.verifiedAt = new Date().toISOString();

    writeFile(paymentsFile, payments);

    return res.json({
      success: true,
      amount: verifiedAmount
    });

  } catch (error) {
    console.error(
      "Paystack verification error:",
      error.response?.data || error.message
    );

    return res.status(500).json({
      success: false,
      message: "Payment verification failed"
    });
  }
});

export default router;
