import { NOWPAYMENTS_CONFIG } from "@/lib/nowpayments";

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { amount, currency = "usd", orderId, orderDescription } = body;

        if (!amount) {
            return Response.json({ error: "Amount is required" }, { status: 400 });
        }

        const response = await fetch(`${NOWPAYMENTS_CONFIG.BASE_URL}/invoice`, {
            method: "POST",
            headers: {
                "x-api-key": NOWPAYMENTS_CONFIG.API_KEY,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                price_amount: amount,
                price_currency: currency,
                order_id: orderId || `DONATE-${Date.now()}`,
                order_description: orderDescription || "Support Active Reader",
                success_url: `${request.headers.get("origin")}/support/success`,
                cancel_url: `${request.headers.get("origin")}/support/cancel`,
            }),
        });

        const data = await response.json();

        if (!response.ok) {
            console.error("NOWPayments error:", data);
            return Response.json({ error: data.message || "Failed to create invoice" }, { status: response.status });
        }

        return Response.json(data);
    } catch (error) {
        console.error("Error creating NOWPayments invoice:", error);
        return Response.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
