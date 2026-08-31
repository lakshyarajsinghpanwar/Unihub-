// Payment gateway abstraction.
//
// The fee lifecycle is modelled as a third-party payment provider: payments are
// initiated, then executed, and only a successful execution reconciles the fee
// account. This service encapsulates the provider interface so a real gateway
// (Razorpay / PayU / CCAvenue style) can be swapped in without touching the fee
// controller.
//
// This deployment runs in SANDBOX mode: it simulates the full lifecycle
// (initiate -> execute -> success/failure) and never talks to a live bank. A
// failed execution can be forced with `simulate: 'fail'` so the failure path is
// testable end-to-end.

const provider = process.env.PAYMENT_GATEWAY_PROVIDER || 'sandbox';

const nextReference = () =>
    `GW-${Date.now()}-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

const ONLINE_METHODS = ['UPI', 'Card', 'Net Banking'];

const gateway = {
    name: provider,
    sandbox: provider === 'sandbox',
    availableMethods: ONLINE_METHODS,
    isConfigured: () => provider !== 'sandbox',
    // Begin a payment. Returns a gateway reference id and pending state.
    // No money moves here — this is the "redirect to payment" stage.
    createTransaction: async ({ amount, paymentMode }) => {
        if (!amount || Number(amount) <= 0) {
            const err = new Error('Invalid payment amount');
            err.statusCode = 400;
            throw err;
        }
        if (!ONLINE_METHODS.includes(paymentMode)) {
            const err = new Error(`Unsupported payment method: ${paymentMode}`);
            err.statusCode = 400;
            throw err;
        }
        return {
            referenceId: nextReference(),
            amount: Number(amount),
            paymentMode,
            status: 'pending',
            provider
        };
    },
    // Execute (authorize) the initiated payment. Returns the outcome.
    // In sandbox mode this succeeds unless a failure is simulated.
    execute: async ({ referenceId, amount, paymentMode, simulate }) => {
        await delay(150);
        const fail = gateway.sandbox && (simulate === 'fail' || simulate === true);
        return {
            referenceId,
            amount: Number(amount),
            paymentMode,
            status: fail ? 'failed' : 'success',
            reason: fail ? 'Sandbox simulated payment failure' : null,
            provider
        };
    }
};

module.exports = { gateway };