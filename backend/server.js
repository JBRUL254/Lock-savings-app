
import express from "express";
import axios from "axios";
import cors from "cors";
import fs from "fs";
import dotenv from "dotenv";

dotenv.config();

const app = express();

app.use(express.json());
app.use(cors());

const PORT = process.env.PORT || 10000;
const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET;

if (!PAYSTACK_SECRET) {
  console.error("PAYSTACK_SECRET is missing");
}

const walletsFile = "./wallets.json";
const paymentsFile = "./payments.json";
const withdrawalsFile = "./withdrawals.json";
const loansFile = "./loans.json";

/* FILE HELPERS */

function readFile(file, fallback = {}) {
  if (!fs.existsSync(file)) {
    return fallback;
  }

  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeFile(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

/* WALLET BALANCE */

app.get("/wallet/:phone", (req, res) => {
  const phone = req.params.phone;

  const wallets = readFile(walletsFile, {});

  res.json({
    balance: wallets[phone] || 0
  });
});

/* INITIALIZE PAYSTACK DEPOSIT */

app.post("/deposit/initialize", async (req, res) => {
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

    const response = await axios.post(
      "https://api.paystack.co/transaction/initialize",
      {
        email,
        amount: Math.round(depositAmount * 100),
        currency: "KES",
        metadata: {
          phone: String(phone)
        }
      },
      {
        headers: {
          Authorization: `Bearer ${PAYSTACK_SECRET}`,
          "Content-Type": "application/json"
        }
      }
    );

    const transaction = response.data.data;

    let payments = readFile(paymentsFile, []);

    payments.push({
      phone: String(phone),
      amount: depositAmount,
      reference: transaction.reference,
      status: "pending"
    });

    writeFile(paymentsFile, payments);

    res.json({
      success: true,
      authorization_url: transaction.authorization_url,
      reference: transaction.reference
    });

  } catch (err) {
    console.error(
      "Paystack initialization error:",
      err.response?.data || err.message
    );

    res.status(500).json({
      success: false,
      message: "Could not initialize payment"
    });
  }
});

/* VERIFY PAYMENT */

app.get("/verify/:reference", async (req, res) => {
  const reference = req.params.reference;

  try {
    let payments = readFile(paymentsFile, []);

    const payment = payments.find(
      item => item.reference === reference
    );

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment reference not found"
      });
    }

    // Prevent duplicate wallet credits
    if (payment.status === "success") {
      return res.json({
        success: true,
        amount: payment.amount,
        message: "Payment already verified"
      });
    }

    const response = await axios.get(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: {
          Authorization: `Bearer ${PAYSTACK_SECRET}`
        }
      }
    );

    const data = response.data.data;

    if (data.status !== "success") {
      return res.json({
        success: false,
        message: "Payment not successful"
      });
    }

    const verifiedAmount = data.amount / 100;

    // Check amount against the original deposit
    if (verifiedAmount !== Number(payment.amount)) {
      return res.status(400).json({
        success: false,
        message: "Payment amount does not match"
      });
    }

    // Confirm the currency
    if (data.currency !== "KES") {
      return res.status(400).json({
        success: false,
        message: "Invalid payment currency"
      });
    }

    const phone = payment.phone;

    let wallets = readFile(walletsFile, {});

    if (!wallets[phone]) {
      wallets[phone] = 0;
    }

    wallets[phone] += verifiedAmount;

    writeFile(walletsFile, wallets);

    // Mark payment as credited
    payment.status = "success";
    payment.verifiedAt = new Date().toISOString();

    writeFile(paymentsFile, payments);

    res.json({
      success: true,
      amount: verifiedAmount
    });

  } catch (err) {
    console.error(
      "Paystack verification error:",
      err.response?.data || err.message
    );

    res.status(500).json({
      success: false,
      message: "Payment verification failed"
    });
  }
});

/* WITHDRAW REQUEST */

app.post("/withdraw", (req, res) => {
  const { phone, amount } = req.body;

  let withdrawals = readFile(withdrawalsFile, []);

  withdrawals.push({
    phone,
    amount,
    status: "pending"
  });

  writeFile(withdrawalsFile, withdrawals);

  res.json({
    success: true
  });
});

/* LOAN REQUEST */

app.post("/loan", (req, res) => {
  const { phone, amount } = req.body;

  let loans = readFile(loansFile, []);

  loans.push({
    phone,
    amount,
    status: "pending"
  });

  writeFile(loansFile, loans);

  res.json({
    success: true
  });
});

/* SERVER */

app.listen(PORT, () => {
  console.log("Server running on port " + PORT);
});
