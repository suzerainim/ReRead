export const NOWPAYMENTS_CONFIG = {
    API_KEY: process.env.NOWPAYMENTS_API_KEY || "",
    PUBLIC_ID: process.env.NOWPAYMENTS_PUBLIC_ID || "",
    BASE_URL: "https://api.nowpayments.io/v1",
    IPN_SECRET: process.env.NOWPAYMENTS_IPN_SECRET || "",
}
