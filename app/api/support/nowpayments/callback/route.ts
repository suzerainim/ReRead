import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { NOWPAYMENTS_CONFIG } from "@/lib/nowpayments";

function sortObject(obj: any): any {
    return Object.keys(obj).sort().reduce(
        (result: any, key: string) => {
            result[key] = (obj[key] && typeof obj[key] === 'object') ? sortObject(obj[key]) : obj[key];
            return result;
        },
        {}
    );
}

export async function POST(req: NextRequest) {
    try {
        const payload = await req.json();
        const signature = req.headers.get("x-nowpayments-sig");

        if (!NOWPAYMENTS_CONFIG.IPN_SECRET) {
            console.warn("NOWPAYMENTS_IPN_SECRET is not set. Skipping signature verification (Not for production!)");
        } else if (signature) {
            const hmac = crypto.createHmac("sha512", NOWPAYMENTS_CONFIG.IPN_SECRET);
            // Важно: NOWPayments требует сортировку ключей перед проверкой
            const sortedPayload = sortObject(payload);
            hmac.update(JSON.stringify(sortedPayload));
            const expectedSignature = hmac.digest("hex");

            if (signature !== expectedSignature) {
                console.error("NOWPayments IPN signature mismatch!");
                return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
            }
        }

        console.log("NOWPayments IPN Received:", payload);

        // Здесь можно обновить статус в базе данных (Supabase)
        // Например, если payment_status === 'finished' или 'confirmed'

        return NextResponse.json({ ok: true });
    } catch (error) {
        console.error("Error handling NOWPayments IPN:", error);
        return NextResponse.json({ error: "Internal Error" }, { status: 500 });
    }
}
