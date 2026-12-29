import React, { useState, useEffect } from 'react';
import { X, CreditCard, Smartphone, Banknote, Building2, CheckCircle2, Loader2, Copy, AlertCircle } from 'lucide-react';
import { fetchPaymentMethods, initiatePayment } from '../services/paymentService';

const PaymentModal = ({
  isOpen,
  onClose,
  purpose = 'booking_payment',
  serviceRequestId = null,
  planId = null,
  defaultAmount = 1000,
  title = 'Pay for Service',
  onSuccess,
}) => {
  const [methods, setMethods] = useState([]);
  const [selectedMethod, setSelectedMethod] = useState('easypaisa');
  const [amount, setAmount] = useState(defaultAmount);
  const [accountNumber, setAccountNumber] = useState('');
  const [transactionRef, setTransactionRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setAmount(defaultAmount);
    setError('');
    setTransactionRef('');
    if (purpose === 'worker_membership') {
      setSelectedMethod('easypaisa');
    }
  }, [defaultAmount, purpose, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    fetchPaymentMethods()
      .then((res) => {
        if (res?.methods) {
          const list =
            purpose === 'worker_membership'
              ? res.methods.filter((m) => m.id !== 'cod')
              : res.methods;
          setMethods(list);
        }
      })
      .catch(() => {});
  }, [isOpen, purpose]);

  if (!isOpen) return null;

  const activeMethodObj = methods.find((m) => m.id === selectedMethod);
  const isDigital = ['easypaisa', 'jazzcash', 'raast', 'bank_transfer'].includes(selectedMethod);

  const handleCopyAccount = (txt) => {
    navigator.clipboard?.writeText(txt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (isDigital && transactionRef.trim().length < 4) {
      setError('Baraye meharbani Easypaisa / JazzCash / Raast Transaction ID (TID) darj karein.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await initiatePayment({
        purpose,
        serviceRequestId,
        planId,
        amount: Number(amount),
        method: selectedMethod,
        accountNumber,
        transactionRef,
      });
      if (onSuccess) onSuccess(res);
      onClose();
    } catch (err) {
      setError(err.message || err.data?.message || 'Payment process karne mein masla aya.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4 animate-fadeIn">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">{title}</h3>
              <p className="text-[11px] text-slate-500">Easypaisa • JazzCash • Raast • Cash</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Amount */}
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-900">Payable Amount (PKR):</span>
            <span className="text-lg font-black text-emerald-800">Rs. {amount}</span>
          </div>

          {/* Method Selector */}
          <div className="grid grid-cols-2 gap-2">
            {(methods.length > 0
              ? methods
              : [
                  ...(purpose !== 'worker_membership' ? [{ id: 'cod', name: 'Cash (COD)' }] : []),
                  { id: 'easypaisa', name: 'Easypaisa' },
                  { id: 'jazzcash', name: 'JazzCash' },
                  { id: 'raast', name: 'Raast / IBAN' },
                ]
            ).map((m) => {
              const active = selectedMethod === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMethod(m.id)}
                  className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                    active
                      ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {m.id === 'cod' ? (
                    <Banknote className="w-4 h-4 flex-shrink-0" />
                  ) : m.id === 'raast' ? (
                    <Building2 className="w-4 h-4 flex-shrink-0" />
                  ) : (
                    <Smartphone className="w-4 h-4 flex-shrink-0" />
                  )}
                  <span className="truncate">{m.name}</span>
                </button>
              );
            })}
          </div>

          {/* Digital Wallet Instructions */}
          {isDigital && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 uppercase">
                    Send Rs. {amount} to {activeMethodObj?.name || selectedMethod}
                  </p>
                  <p className="font-extrabold text-slate-900 mt-0.5">
                    {activeMethodObj?.accountNumber || '0306-9122770'} (
                    {activeMethodObj?.accountTitle || 'Hunarmand Pakistan'})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyAccount(activeMethodObj?.accountNumber || '0306-9122770')
                  }
                  className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px] font-bold text-emerald-700 flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>{copied ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Aapka Mobile / Account Number (Optional)
                </label>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="03XX-XXXXXXX"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Transaction ID / Reference (TID) *
                </label>
                <input
                  type="text"
                  required
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  placeholder="e.g. TID-84920144"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-400 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Processing...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {selectedMethod === 'cod' ? 'Confirm Cash on Delivery' : 'Submit Payment Reference'}
                </span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default PaymentModal;
