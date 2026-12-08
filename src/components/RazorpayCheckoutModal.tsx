import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ShieldCheck, X, Smartphone, CreditCard, Building2, CheckCircle2 } from 'lucide-react';
import { OUTPACE_EASE } from './MotionPrimitives';
import { Order } from '../types/marketplace';
import {
  authorizeSandboxPayment,
  initRazorpayOrder,
  verifyAndActivateOrderPayment,
} from '../lib/marketplaceService';

interface RazorpayCheckoutModalProps {
  order: Order | null;
  onClose: () => void;
  onSuccess: () => void;
}

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
  }
}

export function RazorpayCheckoutModal({
  order,
  onClose,
  onSuccess,
}: RazorpayCheckoutModalProps) {
  const [initData, setInitData] = useState<{
    mode: 'live' | 'sandbox';
    keyId: string;
    razorpayOrderId: string;
    amountPaise: number;
    currency: string;
  } | null>(null);
  const [method, setMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [loadingInit, setLoadingInit] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!order) {
      setInitData(null);
      setError(null);
      setDone(false);
      return;
    }

    let cancelled = false;
    setLoadingInit(true);
    setError(null);

    initRazorpayOrder(order)
      .then((res) => {
        if (!cancelled) setInitData(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Checkout init failed.');
      })
      .finally(() => {
        if (!cancelled) setLoadingInit(false);
      });

    return () => {
      cancelled = true;
    };
  }, [order]);

  const handlePay = async () => {
    if (!order || !initData) return;
    setProcessing(true);
    setError(null);

    try {
      if (initData.mode === 'live') {
        await new Promise<void>((resolve, reject) => {
          const existing = document.getElementById('razorpay-sdk-script');
          if (existing && window.Razorpay) {
            resolve();
            return;
          }
          const script = document.createElement('script');
          script.id = 'razorpay-sdk-script';
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.onload = () => resolve();
          script.onerror = () => reject(new Error('Could not load Razorpay Checkout SDK.'));
          document.body.appendChild(script);
        });

        if (!window.Razorpay) throw new Error('Razorpay SDK unavailable.');

        const rzp = new window.Razorpay({
          key: initData.keyId,
          amount: initData.amountPaise,
          currency: initData.currency,
          name: 'GigCampus',
          description: order.title,
          order_id: initData.razorpayOrderId,
          handler: async (resp: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              await verifyAndActivateOrderPayment(order, resp);
              setDone(true);
              setTimeout(() => {
                onSuccess();
              }, 900);
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Server signature verification failed.');
              setProcessing(false);
            }
          },
          modal: {
            ondismiss: () => setProcessing(false),
          },
        });
        rzp.open();
        return;
      }

      // Sandbox server-signed Razorpay checkout flow
      const authPayload = await authorizeSandboxPayment(initData.razorpayOrderId, method);
      await verifyAndActivateOrderPayment(order, authPayload);
      setDone(true);
      setTimeout(() => {
        onSuccess();
      }, 900);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed.');
      setProcessing(false);
    }
  };

  return (
    <AnimatePresence>
      {order && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.28, ease: OUTPACE_EASE }}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full overflow-hidden shadow-lg"
          >
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-emerald-400 font-medium">
              Razorpay INR Checkout {initData?.mode === 'sandbox' ? '· Test Sandbox' : ''}
            </div>
            <div className="font-display text-base font-bold mt-0.5 truncate max-w-[290px]">
              {order.title}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-baseline justify-between border-b border-slate-200 pb-4">
            <div>
              <div className="text-xs text-slate-500">Order Total (Escrow Protected)</div>
              <div className="text-xs text-slate-500 mt-0.5">
                Seller: <span className="text-slate-900 font-medium">{order.sellerName}</span>
              </div>
            </div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              ₹{order.amountInr.toLocaleString('en-IN')}
            </div>
          </div>

          {done ? (
            <div className="py-6 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <div className="font-display font-bold text-slate-900">
                Payment Verified & Order Activated
              </div>
              <p className="text-xs text-slate-500">
                Server HMAC-SHA256 verification succeeded. Redirecting to your order workspace...
              </p>
            </div>
          ) : (
            <>
              {initData?.mode === 'sandbox' && (
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-slate-700">
                    Select Test Payment Method
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'upi' as const, label: 'UPI / QR', icon: Smartphone },
                      { id: 'card' as const, label: 'Card', icon: CreditCard },
                      { id: 'netbanking' as const, label: 'NetBanking', icon: Building2 },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setMethod(opt.id)}
                          className={`p-3 rounded-lg border text-center space-y-1 transition-colors cursor-pointer ${
                            method === opt.id
                              ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 hover:border-slate-300 text-slate-600'
                          }`}
                        >
                          <Icon className="w-4 h-4 mx-auto" />
                          <div className="text-xs font-semibold">{opt.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                  {error}
                </div>
              )}

              <div className="flex items-start gap-2.5 text-xs text-slate-500 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Payment signatures are verified server-side via HMAC-SHA256 before order escrow is
                  activated.
                </span>
              </div>

              <button
                type="button"
                disabled={loadingInit || processing || !initData}
                onClick={handlePay}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                {loadingInit
                  ? 'Initializing Order...'
                  : processing
                    ? 'Verifying Signature...'
                    : `Pay ₹${order.amountInr.toLocaleString('en-IN')} Securely`}
              </button>
            </>
          )}
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
