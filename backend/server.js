
import express from "express";
import cors from "cors";
import fs from "fs";
import dotenv from "dotenv";
import paystackRoutes from "./routes/paystack.js";

dotenv.config();

const app = express();

app.use(express.json());
app.use(cors());

const PORT = process.env.PORT || 10000;

const walletsFile = "./wallets.json";
const withdrawalsFile = "./withdrawals.json";
const loansFile = "./loans.json";

/* PAYSTACK ROUTES */

app.use("/deposit", paystackRoutes);

/* FILE HELPER */

function readFile(file, fallback) {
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

/* WITHDRAW REQUEST */

app.post("/withdraw", (req, res) => {
  const { phone, amount } = req.body;

  if (!phone || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
    return res.status(400).json({
      success: false,
      message: "Valid phone and amount are required"
    });
  }

  const withdrawals = readFile(withdrawalsFile, []);

  withdrawals.push({
    phone,
    amount: Number(amount),
    status: "pending",
    createdAt: new Date().toISOString()
  });

  writeFile(withdrawalsFile, withdrawals);

  res.json({
    success: true,
    message: "Withdrawal request submitted"
  });
});

/* LOAN REQUEST */

app.post("/loan", (req, res) => {
  const { phone, amount } = req.body;

  if (!phone || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
    return res.status(400).json({
      success: false,
      message: "Valid phone and amount are required"
    });
  }

  const loans = readFile(loansFile, []);

  loans.push({
    phone,
    amount: Number(amount),
    status: "pending",
    createdAt: new Date().toISOString()
  });

  writeFile(loansFile, loans);

  res.json({
    success: true,
    message: "Loan request submitted"
  });
});

/* SERVER */

app.listen(PORT, () => {
  console.log("Server running on port " + PORT);
});
