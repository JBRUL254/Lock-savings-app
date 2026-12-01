
import { useState } from "react";

export default function Deposit() {
  const [amount, setAmount] = useState("50");
  const [loading, setLoading] = useState(false);

  // Replace these with the logged-in user's details
  const userPhone = "YOUR_USER_PHONE";
  const userEmail = "YOUR_USER_EMAIL";

  const pay = async () => {
    try {
      const depositAmount = Number(amount);

      if (!Number.isFinite(depositAmount) || depositAmount <= 0) {
        alert("Enter a valid deposit amount");
        return;
      }

      setLoading(true);

      const response = await fetch(
        `${import.meta.env.VITE_API}/deposit/initialize`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            phone: userPhone,
            email: userEmail,
            amount: depositAmount
          })
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Could not start payment"
        );
      }

      window.location.href = data.authorization_url;

    } catch (error) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4">
      <h2 className="text-xl font-bold mb-4">
        Deposit to Savings
      </h2>

      <label className="block mb-2">
        Amount (KES)
      </label>

      <input
        type="number"
        min="1"
        value={amount}
        onChange={e => setAmount(e.target.value)}
        className="border p-3 rounded w-full mb-4"
      />

      <button
        onClick={pay}
        disabled={loading}
        className="bg-green-600 text-white p-3 rounded w-full"
      >
        {loading ? "Starting payment..." : "Deposit with Paystack"}
      </button>
    </div>
  );
}
