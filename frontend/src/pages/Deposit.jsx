
import { useState } from "react";

export default function Deposit() {
  const [amount, setAmount] = useState("50");
  const [loading, setLoading] = useState(false);

  const pay = async () => {
    try {
      const depositAmount = Number(amount);

      if (!depositAmount || depositAmount <= 0) {
        alert("Enter a valid amount");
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
            phone: "YOUR_USER_PHONE",
            email: "YOUR_USER_EMAIL",
            amount: depositAmount
          })
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Payment initialization failed"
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
    <div>
      <h2>Deposit</h2>

      <input
        type="number"
        min="1"
        value={amount}
        onChange={e => setAmount(e.target.value)}
      />

      <button onClick={pay} disabled={loading}>
        {loading ? "Starting..." : "Deposit with Paystack"}
      </button>
    </div>
  );
}
