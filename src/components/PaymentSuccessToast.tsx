import React from 'react';
import { motion } from 'motion/react';
import { Crown, Sparkles, CheckCircle2, Heart, CreditCard, X, ArrowRight } from 'lucide-react';

interface PaymentSuccessToastProps {
  planTitle: string;
  price: string;
  billing: string;
  method: string;
  onClose: () => void;
}

export function PaymentSuccessToast({
  planTitle,
  price,
  billing,
  method,
  onClose
}: PaymentSuccessToastProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 50, scale: 0.9, rotate: -1 }}
      animate={{ 
        opacity: 1, 
        y: 0, 
        scale: 1, 
        rotate: 0,
        transition: { type: "spring", stiffness: 300, damping: 25 }
      }}
      exit={{ opacity: 0, scale: 0.85, y: -20, transition: { duration: 0.2 } }}
      className="pointer-events-auto w-full max-w-md bg-white dark:bg-[#0c0f1a] border border-emerald-500/30 dark:border-emerald-400/20 rounded-2xl p-5 shadow-[0_20px_50px_rgba(16,185,129,0.15)] dark:shadow-[0_20px_50px_rgba(16,185,129,0.08)] relative overflow-hidden"
      style={{ contentVisibility: 'auto' }}
    >
      {/* Decorative premium glow backgrounds */}
      <div className="absolute top-0 right-0 w-40 h-40 bg-emerald-500/10 dark:bg-emerald-400/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-32 h-32 bg-amber-500/10 dark:bg-amber-400/5 rounded-full blur-3xl pointer-events-none" />

      {/* Shimmer line top-accent */}
      <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-emerald-400 to-transparent animate-pulse" />

      <div className="relative z-10">
        {/* Header bar */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-500/15 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0 shadow-inner">
              <CheckCircle2 size={22} className="animate-bounce" />
            </div>
            <div>
              <span className="text-[10px] font-black tracking-widest text-emerald-600 dark:text-emerald-400 uppercase bg-emerald-500/10 dark:bg-emerald-500/20 px-2.5 py-0.5 rounded-full">
                Payment Received
              </span>
              <h4 className="text-base font-black text-gray-900 dark:text-white mt-1 flex items-center gap-1.5">
                TradeWhale VIP Activated <Crown size={16} className="text-amber-500 fill-amber-500 animate-pulse" />
              </h4>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Plan card summary */}
        <div className="mt-4 p-3.5 rounded-xl bg-gray-50 dark:bg-[#141829] border border-gray-100 dark:border-white/5 flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs text-gray-500 dark:text-gray-400 font-semibold">Active Subscription</p>
            <p className="text-sm font-black text-gray-900 dark:text-white flex items-center gap-1.5">
              {planTitle} <Sparkles size={13} className="text-blue-500" />
            </p>
            <p className="text-[10px] text-gray-400 dark:text-gray-500 font-medium font-mono">{billing}</p>
          </div>
          <div className="text-right">
            <span className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">
              {price}
            </span>
            <p className="text-[9px] text-gray-400 dark:text-gray-500 font-medium flex items-center gap-1 justify-end mt-0.5">
              <CreditCard size={9} /> {method}
            </p>
          </div>
        </div>

        {/* Message of gratitude */}
        <div className="mt-4 space-y-2">
          <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed font-medium">
            Thank you for your trust and for supporting the TradeWhale team! <Heart size={10} className="inline text-rose-500 fill-rose-500 mx-0.5" /> Your premium Smart Money Concepts indicators, live multi-timeframe scanner, order flow tracking, and AI feedback loops are now fully unlocked.
          </p>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
            Your account credentials and database profiles have been synchronized.
          </p>
        </div>

        {/* Next step visual prompt */}
        <div className="mt-4 pt-3.5 border-t border-gray-100 dark:border-white/5 flex items-center justify-between text-xs font-bold">
          <span className="text-gray-500 dark:text-gray-400">Get started now</span>
          <button 
            onClick={onClose}
            className="flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 group transition-colors"
          >
            Open VIP Suite <ArrowRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}
